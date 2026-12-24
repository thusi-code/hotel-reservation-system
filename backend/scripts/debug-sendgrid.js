require("dotenv").config();

const sgMail = require("@sendgrid/mail");

const apiKey = process.env.SENDGRID_API_KEY || "";
const senderEmail = process.env.SENDGRID_FROM_EMAIL;

console.log("========== SENDGRID DEBUG ==========");

console.log("API Key Exists:", !!apiKey);
console.log("API Key Prefix Valid:", apiKey.startsWith("SG."));
console.log("API Key Length:", apiKey.length);
console.log("Extra Whitespace:", apiKey !== apiKey.trim());
console.log("Sender Email:", senderEmail);
console.log("Email Enabled:", process.env.EMAIL_ENABLED);

sgMail.setApiKey(apiKey);

const debugEmail = async () => {
  try {
    console.log("\nSending request to SendGrid...");

    const [response] = await sgMail.send({
      to: senderEmail,
      from: senderEmail,
      subject: "SendGrid Debug Test",
      text: "Testing SendGrid API connection.",
    });

    console.log("Status Code:", response.statusCode);
    console.log("Email Request Accepted: true");

  } catch (error) {
    console.log("\n========== ERROR DETAILS ==========");

    console.log("Error Name:", error.name);
    console.log("Error Code:", error.code);
    console.log("Error Message:", error.message);

    console.log(
      "Response Body:",
      JSON.stringify(error.response?.body, null, 2)
    );

    console.log("Email Request Accepted: false");
  }
};

debugEmail();