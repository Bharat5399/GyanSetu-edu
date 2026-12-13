const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

exports.isValidEmail = (value) =>
  typeof value === "string" &&
  value.length <= 254 &&
  emailPattern.test(value)

exports.isValidText = (value, maxLength) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  value.length <= maxLength

exports.isValidPassword = (value) =>
  typeof value === "string" && value.length >= 8 && value.length <= 128

exports.isValidObjectId = (value) =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value)
