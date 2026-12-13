const User = require("../models/User")
const mailSender = require("../utils/mailSender")
const bcrypt = require("bcrypt")
const crypto = require("crypto")
const { isValidEmail, isValidPassword } = require("../utils/validation")
exports.resetPasswordToken = async (req, res) => {
  try {
    const email = req.body?.email
    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      })
    }
    const user = await User.findOne({ email: email })
    if (!user) {
      return res.json({
        success: false,
        message: `This Email: ${email} is not Registered With Us Enter a Valid Email `,
      })
    }
    const token = crypto.randomBytes(20).toString("hex")

    await User.findOneAndUpdate(
      { email: email },
      {
        $set: {
          resetPasswordToken: token,
          resetPasswordExpires: Date.now() + 3600000,
        },
        // Invalidate reset tokens created before resetPasswordToken was added.
        $unset: { token: "" },
      },
      { new: true }
    )

    const frontendUrl =
      process.env.FRONTEND_URL || "https://gyansetu-edtech-project.vercel.app"
    const url = `${frontendUrl}/update-password/${token}`

    await mailSender(
      email,
      "Password Reset",
      `Your Link for email verification is ${url}. Please click this url to reset your password.`
    )

    res.json({
      success: true,
      message:
        "Email Sent Successfully, Please Check Your Email to Continue Further",
    })
  } catch (error) {
    console.error("Password reset email request failed:", error.message)
    return res.status(500).json({
      success: false,
      message: `Some Error in Sending the Reset Message`,
    })
  }
}

exports.resetPassword = async (req, res) => {
  try {
    const { password, confirmPassword, token } = req.body || {}

    if (
      !isValidPassword(password) ||
      typeof confirmPassword !== "string" ||
      typeof token !== "string" ||
      !/^[a-f\d]{40}$/i.test(token)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid reset token and password",
      })
    }

    if (confirmPassword !== password) {
      return res.status(400).json({
        success: false,
        message: "Password and Confirm Password Does not Match",
      })
    }
    const userDetails = await User.findOne({
      $or: [{ resetPasswordToken: token }, { token }],
    })
    if (!userDetails) {
      return res.json({
        success: false,
        message: "Token is Invalid",
      })
    }
    if (!(userDetails.resetPasswordExpires > Date.now())) {
      return res.status(403).json({
        success: false,
        message: `Token is Expired, Please Regenerate Your Token`,
      })
    }
    const encryptedPassword = await bcrypt.hash(password, 10)
    const tokenField =
      userDetails.resetPasswordToken === token
        ? "resetPasswordToken"
        : "token"
    const updatedUser = await User.findOneAndUpdate(
      {
        _id: userDetails._id,
        [tokenField]: token,
        resetPasswordExpires: { $gt: Date.now() },
      },
      {
        $set: { password: encryptedPassword },
        $unset: {
          resetPasswordToken: "",
          resetPasswordExpires: "",
          token: "",
        },
      },
      { new: true }
    )
    if (!updatedUser) {
      return res.status(403).json({
        success: false,
        message: "Token is Invalid or Expired",
      })
    }
    res.json({
      success: true,
      message: `Password Reset Successful`,
    })
  } catch (error) {
    console.error("Password reset failed")
    return res.status(500).json({
      success: false,
      message: `Some Error in Updating the Password`,
    })
  }
}
