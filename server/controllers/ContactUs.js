const { contactUsEmail } = require("../mail/templates/contactFormRes")
const mailSender = require("../utils/mailSender")
const { isValidEmail, isValidText } = require("../utils/validation")

exports.contactUsController = async (req, res) => {
  const { email, firstname, lastname, message, phoneNo, countrycode } =
    req.body || {}

  if (
    !isValidEmail(email) ||
    !isValidText(firstname, 80) ||
    (lastname !== undefined && lastname !== "" && !isValidText(lastname, 80)) ||
    !isValidText(message, 3000) ||
    typeof countrycode !== "string" ||
    countrycode.length > 8 ||
    !/^\+?\d{10,12}$/.test(String(phoneNo || ""))
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide valid contact details and a message",
    })
  }

  try {
    await mailSender(
      email,
      "Your Data send successfully",
      contactUsEmail(email, firstname, lastname, message, phoneNo, countrycode)
    )
    return res.json({
      success: true,
      message: "Email send successfully",
    })
  } catch {
    console.error("Contact request email failed")
    return res.json({
      success: false,
      message: "Something went wrong...",
    })
  }
}
