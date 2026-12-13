// Import the required modules
const express = require("express")
const router = express.Router()

// Import the required controllers and middleware functions
const {
  login,
  signup,
  sendotp,
  changePassword,
} = require("../controllers/Auth")
const {
  resetPasswordToken,
  resetPassword,
} = require("../controllers/resetPassword")

const { auth } = require("../middleware/auth")
const rateLimit = require("../middleware/rateLimit")

// Routes for Login, Signup, and Authentication

// ********************************************************************************************************
//                                      Authentication routes
// ********************************************************************************************************

// Route for user login
router.post(
  "/login",
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }),
  login
)

// Route for user signup
router.post(
  "/signup",
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }),
  signup
)

// Route for sending OTP to the user's email
router.post(
  "/sendotp",
  rateLimit({ windowMs: 15 * 60 * 1000, max: 5 }),
  sendotp
)

// Route for Changing the password
router.post("/changepassword", auth, changePassword)

// ********************************************************************************************************
//                                      Reset Password
// ********************************************************************************************************

// Route for generating a reset password token
router.post(
  "/reset-password-token",
  rateLimit({ windowMs: 60 * 60 * 1000, max: 3 }),
  resetPasswordToken
)

// Route for resetting user's password after verification
router.post(
  "/reset-password",
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }),
  resetPassword
)

// Export the router for use in the main application
module.exports = router
