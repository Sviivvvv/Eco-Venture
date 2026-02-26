
import nodemailer from 'nodemailer';

const toBool = (v) => String(v ?? '').toLowerCase() === 'true'; // turns env string into boolean

let transporter; // SMTP client 

// creates the SMTP client once and checks the connection
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 587),
      secure: toBool(process.env.SMTP_SECURE ?? (process.env.SMTP_PORT === '465')), // true for 465
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    // quick health check of SMTP settings
    transporter
      .verify()
      .then(() => console.log('[mailer] SMTP connection OK'))
      .catch((err) => console.error('[mailer] SMTP verify FAILED:', err.message));
  }
  return transporter;
}

// sends an email
export async function sendMail({ to, subject, html, text }) {
  const from = process.env.MAIL_FROM || process.env.SMTP_USER; // sender address
  const info = await getTransporter().sendMail({ from, to, subject, html, text });
  console.log('[mailer] sent', info.messageId, info.response);
  return info;
}

// builds a text fallback from html and sends
export async function sendReceipt({ to, subject, html }) {
  const text = html ? html.replace(/<[^>]+>/g, '') : undefined;
  return sendMail({ to, subject, html, text });
}
