const mongoose = require("mongoose")
const Section = require("../models/Section")
const SubSection = require("../models/Subsection")
const CourseProgress = require("../models/CourseProgress")
const Course = require("../models/Course")

exports.updateCourseProgress = async (req, res) => {
  const { courseId, subsectionId } = req.body
  const userId = req.user.id

  if (!courseId || !subsectionId) {
    return res.status(400).json({
      success: false,
      message: "Course ID and subsection ID are required",
    })
  }

  try {
    // Only enrolled students can update progress for this course.
    const course = await Course.findOne(
      { _id: courseId, studentsEnroled: userId },
      { courseContent: 1 }
    )
    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Enrolled course not found",
      })
    }

    // Ensure the requested lesson is part of one of this course's sections.
    const section = await Section.findOne({
      _id: { $in: course.courseContent },
      subSection: subsectionId,
    })
    const subsection = await SubSection.findById(subsectionId)
    if (!section || !subsection) {
      return res.status(404).json({
        success: false,
        message: "Subsection does not belong to this course",
      })
    }

    // Find the course progress document for the user and course
    let courseProgress = await CourseProgress.findOne({
      courseID: courseId,
      userId: userId,
    })

    if (!courseProgress) {
      // If course progress doesn't exist, create a new one
      return res.status(404).json({
        success: false,
        message: "Course progress Does Not Exist",
      })
    } else {
      // If course progress exists, check if the subsection is already completed
      if (
        courseProgress.completedVideos.some(
          (completedId) => String(completedId) === String(subsectionId)
        )
      ) {
        return res
          .status(400)
          .json({ success: false, message: "Subsection already completed" })
      }

      // Push the subsection into the completedVideos array
      courseProgress.completedVideos.push(subsectionId)
    }

    // Save the updated course progress
    await courseProgress.save()

    return res.status(200).json({ message: "Course progress updated" })
  } catch (error) {
    console.error("Course progress update failed")
    return res.status(500).json({ error: "Internal server error" })
  }
}
