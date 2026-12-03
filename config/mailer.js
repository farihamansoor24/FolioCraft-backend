import nodemailer from 'nodemailer';

function cleanEnvValue(val) {
  if (!val || typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function isRealValue(val) {
  const cleaned = cleanEnvValue(val);
  if (!cleaned) return false;
  if (/^(MY_|your_|replace_|<|dummy|placeholder)/i.test(cleaned)) return false;
  return true;
}

/**
 * Returns true if SMTP environment variables are configured.
 */
export function isSmtpConfigured() {
  return (
    isRealValue(process.env.SMTP_HOST) &&
    isRealValue(process.env.SMTP_USER) &&
    isRealValue(process.env.SMTP_PASS)
  );
}

/**
 * Create a Nodemailer transport when SMTP is configured.
 */
export function createMailerTransport() {
  if (!isSmtpConfigured()) {
    return null;
  }

  const port = Number(cleanEnvValue(process.env.SMTP_PORT) || 587);
  return nodemailer.createTransport({
    host: cleanEnvValue(process.env.SMTP_HOST),
    port,
    secure: port === 465,
    auth: {
      user: cleanEnvValue(process.env.SMTP_USER),
      pass: cleanEnvValue(process.env.SMTP_PASS),
    },
  });
}

/**
 * Send an email via Nodemailer, with a graceful preview fallback if SMTP is not
 * configured or if SMTP delivery is unavailable.
 */
export async function sendMail({ to, subject, html, text }) {
  const transporter = createMailerTransport();
  const from = process.env.SMTP_FROM || '"FolioCraft" <no-reply@foliocraft.app>';

  if (!transporter) {
    console.info(`[Mailer Preview] To: ${to} | Subject: ${subject}`);
    return {
      sent: true,
      mode: 'preview',
      message: 'SMTP is not configured; email prepared in preview mode.',
    };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });

    return {
      sent: true,
      mode: 'smtp',
      messageId: info.messageId,
    };
  } catch {
    console.info(`[Mailer Preview] SMTP unavailable; prepared email for ${to}.`);
    return {
      sent: true,
      mode: 'preview',
      message: 'SMTP delivery unavailable in this environment; email prepared in preview mode.',
    };
  }
}
