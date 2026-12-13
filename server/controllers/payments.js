const { instance } = require("../config/razorpay")
const Course = require("../models/Course")
const crypto = require("crypto")
const User = require("../models/User")
const mailSender = require("../utils/mailSender")
const mongoose = require("mongoose")
const Order = require("../models/Order")
const {
  courseEnrollmentEmail,
} = require("../mail/templates/courseEnrollmentEmail")
const { paymentSuccessEmail } = require("../mail/templates/paymentSuccessEmail")
const CourseProgress = require("../models/CourseProgress")
const { isValidObjectId } = require("../utils/validation")

// Capture the payment and initiate the Razorpay order
exports.capturePayment = async (req, res) => {
  const courses = req.body?.courses
  const userId = req.user.id
  if (
    !Array.isArray(courses) ||
    courses.length === 0 ||
    courses.length > 20 ||
    courses.some((courseId) => !isValidObjectId(courseId)) ||
    new Set(courses).size !== courses.length
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide between 1 and 20 unique valid course IDs",
    })
  }

  let total_amount = 0

  for (const course_id of courses) {
    let course
    try {
      // Find the course by its ID
      course = await Course.findById(course_id)

      // If the course is not found, return an error
      if (!course || course.status !== "Published") {
        return res
          .status(200)
          .json({ success: false, message: "Could not find the Course" })
      }

      if (!Number.isFinite(course.price) || course.price < 0) {
        return res.status(400).json({
          success: false,
          message: "Course price is invalid",
        })
      }

      // Check if the user is already enrolled in the course
      const uid = new mongoose.Types.ObjectId(userId)
      if (course.studentsEnroled.includes(uid)) {
        return res
          .status(200)
          .json({ success: false, message: "Student is already Enrolled" })
      }

      // Add the price of the course to the total amount
      total_amount += course.price
    } catch (error) {
      console.error("Course lookup failed during payment capture")
      return res
        .status(500)
        .json({ success: false, message: "Could not validate course" })
    }
  }

  // ── NEW: Free course — enroll directly, skip Razorpay entirely ──
  if (total_amount === 0) {
    try {
      await enrollStudents(courses, userId)
      return res.status(200).json({
        success: true,
        free: true,
        message: "Enrolled successfully for free",
      })
    } catch (error) {
      console.error("Free course enrollment failed")
      return res
        .status(500)
        .json({ success: false, message: "Could not enroll in free course." })
    }
  }
  // ──────────────────────────────────────────────────────────────

  const options = {
    amount: total_amount * 100,
    currency: "INR",
    receipt: Math.random(Date.now()).toString(),
    notes: {
      userId: String(userId),
      courses: courses.join(","),
    },
  }

  try {
    // Initiate the payment using Razorpay
    const paymentResponse = await instance.orders.create(options)
    res.json({
      success: true,
      data: paymentResponse,
    })
  } catch (error) {
    console.error("Payment order creation failed")
    res
      .status(500)
      .json({ success: false, message: "Could not initiate order." })
  }
}

// verify the payment
exports.verifyPayment = async (req, res) => {
  const razorpay_order_id = req.body?.razorpay_order_id
  const razorpay_payment_id = req.body?.razorpay_payment_id
  const razorpay_signature = req.body?.razorpay_signature
  const courses = req.body?.courses

  const userId = req.user.id

  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    typeof razorpay_signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(razorpay_signature) ||
    !Array.isArray(courses) ||
    courses.length === 0 ||
    courses.length > 20 ||
    courses.some((courseId) => !isValidObjectId(courseId)) ||
    new Set(courses).size !== courses.length ||
    !userId
  ) {
    return res.status(200).json({ success: false, message: "Payment Failed" })
  }

  const body = razorpay_order_id + "|" + razorpay_payment_id

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_SECRET)
    .update(body.toString())
    .digest("hex")

  const signaturesMatch =
    expectedSignature.length === razorpay_signature.length &&
    crypto.timingSafeEqual(
      Buffer.from(expectedSignature),
      Buffer.from(razorpay_signature)
    )

  if (!signaturesMatch) {
    return res.status(200).json({ success: false, message: "Payment Failed" })
  }

  try {
    // The signature validates the order/payment pair. Verify the server-created
    // order notes as well so a valid payment cannot enroll another user's courses.
    const order = await instance.orders.fetch(razorpay_order_id)
    const orderedCourses = order.notes?.courses?.split(",") ?? []
    const requestedCourses = courses.map(String)

    if (
      order.notes?.userId !== String(userId) ||
      JSON.stringify([...orderedCourses].sort()) !==
        JSON.stringify([...requestedCourses].sort()) ||
      order.status !== "paid" ||
      order.amount_paid !== order.amount
    ) {
      return res.status(200).json({ success: false, message: "Payment Failed" })
    }

    const matchedCourses = await Course.find({
      _id: { $in: requestedCourses },
    }).select("_id studentsEnroled")
    if (matchedCourses.length !== requestedCourses.length) {
      return res
        .status(400)
        .json({ success: false, message: "Course not found" })
    }

    if (
      matchedCourses.some((course) =>
        course.studentsEnroled.some(
          (studentId) => String(studentId) === String(userId)
        )
      )
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Student is already Enrolled" })
    }

    await enrollStudents(courses, userId)
    return res.status(200).json({ success: true, message: "Payment Verified" })
  } catch (error) {
    console.error("Payment verification failed")
    return res
      .status(500)
      .json({ success: false, message: "Payment verification failed" })
  }
}

// Send Payment Success Email
exports.sendPaymentSuccessEmail = async (req, res) => {
  const { orderId, paymentId, amount } = req.body || {}

  const userId = req.user.id

  if (
    typeof orderId !== "string" ||
    orderId.length > 128 ||
    typeof paymentId !== "string" ||
    paymentId.length > 128 ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !userId
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Please provide all the details" })
  }

  try {
    const enrolledStudent = await User.findById(userId)

    await mailSender(
      enrolledStudent.email,
      `Payment Received`,
      paymentSuccessEmail(
        `${enrolledStudent.firstName} ${enrolledStudent.lastName}`,
        amount / 100,
        orderId,
        paymentId
      )
    )
    return res.status(200).json({ success: true, message: "Email sent" })
  } catch (error) {
    console.error("Payment confirmation email failed")
    return res
      .status(400)
      .json({ success: false, message: "Could not send email" })
  }
}

// enroll the student in the courses
const enrollStudents = async (courses, userId) => {
  if (!courses || !userId) {
    throw new Error("Please provide course IDs and user ID")
  }

  const session = await mongoose.startSession()
  const enrollments = []
  try {
    await session.withTransaction(async () => {
      // withTransaction may retry the callback, so only keep notification data
      // from the successful attempt.
      enrollments.length = 0

      for (const courseId of courses) {
        const enrolledCourse = await Course.findOneAndUpdate(
          { _id: courseId, studentsEnroled: { $ne: userId } },
          { $addToSet: { studentsEnroled: userId } },
          { new: true, session }
        )

        if (!enrolledCourse) {
          throw new Error("Course not found or student already enrolled")
        }

        const courseProgress = new CourseProgress({
          courseID: courseId,
          userId,
          completedVideos: [],
        })
        await courseProgress.save({ session })

        const enrolledStudent = await User.findByIdAndUpdate(
          userId,
          {
            $addToSet: {
              courses: courseId,
              courseProgress: courseProgress._id,
            },
          },
          { new: true, session }
        )
        if (!enrolledStudent) {
          throw new Error("Student not found")
        }

        await Order.create(
          [
            {
              student: userId,
              course: enrolledCourse._id,
              instructor: enrolledCourse.instructor,
              amount: enrolledCourse.price || 0,
            },
          ],
          { session }
        )

        enrollments.push({ enrolledCourse, enrolledStudent })
      }
    })
  } catch (error) {
    console.error("Enrollment transaction failed")
    throw error
  } finally {
    await session.endSession()
  }

  // Email is a notification; send it only after the database transaction commits.
  for (const { enrolledCourse, enrolledStudent } of enrollments) {
    try {
      await mailSender(
        enrolledStudent.email,
        `Successfully Enrolled into ${enrolledCourse.courseName}`,
        courseEnrollmentEmail(
          enrolledCourse.courseName,
          `${enrolledStudent.firstName} ${enrolledStudent.lastName}`
        )
      )
    } catch (emailError) {
      console.error("Enrollment email delivery failed")
    }
  }
}
