require("dotenv").config();

const { sendEmail } = require("../src/services/email.service");

const testEmail = async () => {
  const result = await sendEmail({
    to: process.env.SENDGRID_FROM_EMAIL,
    subject: "Hotel Reservation System - Test Email",
    text: "SendGrid email integration is working.",
    html: `
      <h2>Hotel Reservation System</h2>
      <p>SendGrid email integration is working successfully.</p>
    `,
  });

  console.log(result);
};

testEmail();