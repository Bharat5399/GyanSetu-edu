// Import the required modules
const express = require("express")
const router = express.Router()
const {
  capturePayment,
  verifyPayment,
  sendPaymentSuccessEmail,
} = require("../controllers/payments")
const { auth, isInstructor, isStudent, isAdmin } = require("../middleware/auth")
const rateLimit = require("../middleware/rateLimit")
const paymentRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 })
router.post(
  "/capturePayment",
  paymentRateLimit,
  auth,
  isStudent,
  capturePayment
)
router.post("/verifyPayment", paymentRateLimit, auth, isStudent, verifyPayment)
router.post(
  "/sendPaymentSuccessEmail",
  paymentRateLimit,
  auth,
  isStudent,
  sendPaymentSuccessEmail
)

module.exports = router
