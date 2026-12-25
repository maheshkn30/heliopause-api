const Mailjet = require('node-mailjet')

const mailjet = Mailjet.apiConnect(process.env.MAILJET_APIKEY, process.env.MAILJET_SECRETKEY)

exports.sendEmail = async ({ to, toName, subject, html, text }) => {
  try {
    const result = await mailjet.post('send', { version: 'v3.1' }).request({
      Messages: [
        {
          From: {
            Email: process.env.MAIL_FROM_EMAIL,
            Name: process.env.MAIL_FROM_NAME,
          },
          To: [{ Email: to, Name: toName }],
          Subject: subject,
          TextPart: text,
          HTMLPart: html,
        },
      ],
    })

    const message = result.body.Messages[0]

    if (message.Status !== 'success') {
      throw new Error(JSON.stringify(message.Errors))
    }

    return message

  } catch (error) {
    console.error('Mailjet Error:', error.message)
    throw error
  }
}