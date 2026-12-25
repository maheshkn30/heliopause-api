const { Resend } = require('resend')

const resend = new Resend(process.env.RESEND_API_KEY)

async function sendEmail({ to, subject, html }) {
  try {
    const { data, error } = await resend.emails.send({
      from: 'Heliopause <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
    })

    if (error) {
      console.error('Resend error:', error)
      return { success: false, error }
    }

    return {
      success: true,
      emailId: data.id,
    }
  } catch (err) {
    console.error('Email failed:', err)
    return { success: false, error: err.message }
  }
}

module.exports = { sendEmail }

// * Not using this function for now, but keeping it for future reference