const express = require("express")
const router = express.Router()
const { contactUsController } = require("../controllers/ContactUs")
const rateLimit = require("../middleware/rateLimit")

router.post(
  "/contact",
  rateLimit({ windowMs: 10 * 60 * 1000, max: 5 }),
  contactUsController
)

module.exports = router
