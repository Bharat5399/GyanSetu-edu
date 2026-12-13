const https = require("https")

const mailSender = async (email, title, body) => {
  const data = JSON.stringify({
    sender: { name: "GyanSetu", email: process.env.BREVO_SENDER_EMAIL },
    to: [{ email: email }],
    subject: title,
    htmlContent: body,
  })

  const options = {
    hostname: "api.brevo.com",
    path: "/v3/smtp/email",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": process.env.BREVO_API_KEY,
      "Content-Length": Buffer.byteLength(data),
    },
  }

  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let responseBody = ""
      res.on("data", (chunk) => (responseBody += chunk))
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(JSON.parse(responseBody))
        } else {
          reject(
            new Error(
              `Brevo error ${res.statusCode}: ${responseBody.slice(0, 300)}`
            )
          )
        }
      })
    })

    req.on("error", (error) => {
      reject(new Error(`Email delivery failed: ${error.message}`))
    })

    req.write(data)
    req.end()
  })
}
module.exports = mailSender
