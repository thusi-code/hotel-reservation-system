const sgMail = require("../config/sendgrid");

const sendEmail = async ({ to, subject, text, html }) => {
  if (process.env.EMAIL_ENABLED !== "true") {
    return { success: false, disabled: true };
  }

  try {
    await sgMail.send({
      to,
      from: {
        email: process.env.SENDGRID_FROM_EMAIL,
        name: process.env.SENDGRID_FROM_NAME,
      },
      subject,
      text,
      html,
    });

    console.log("Email sent successfully");

    return { success: true };
  } catch (error) {
    console.error("Email sending failed:", error.code);
    console.error("Error details:", error.response?.body);

    return { success: false };
  }
};

module.exports = { sendEmail };