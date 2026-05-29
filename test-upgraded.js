require('dotenv').config();
const twilio = require('twilio');

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const message = "Transit update: Sun sextile Pluto activating your natal chart. Strong clarity for business decisions today.";

async function send() {
  try {
    await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: process.env.YOUR_PHONE_NUMBER
    });
    console.log('✓ Full astrology SMS sent!');
  } catch (e) {
    console.log('✗ Error:', e.message);
  }
}

send();
