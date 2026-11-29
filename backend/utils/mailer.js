import nodemailer from 'nodemailer';

export function isEmailDeliveryConfigured() {
  const port = Number(process.env.SMTP_PORT || 587);
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    Number.isInteger(port) &&
    port > 0 &&
    port < 65536
  );
}

export async function sendPasswordResetEmail(email, resetUrl) {
  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'Reset your Snapgram password',
    text: `Use this link within 15 minutes to reset your Snapgram password: ${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Use this link within 15 minutes to reset your Snapgram password:</p><p><a href="${resetUrl}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`
  });
}
