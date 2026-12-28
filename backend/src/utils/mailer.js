import nodemailer from 'nodemailer';
import { env } from '../config/environment.js';

const DEFAULT_HTTP_TIMEOUT_MS = 10000;
const SMTP_CONNECT_TIMEOUT_MS = 8000;
const SMTP_GREETING_TIMEOUT_MS = 8000;
const SMTP_SOCKET_TIMEOUT_MS = 10000;

export const getMailTransportName = () => {
  if (env.mail.brevoApiKey) return 'brevo';
  if (env.mail.resendApiKey) return 'resend';
  if (env.mail.user && env.mail.pass) return 'smtp';
  return 'none';
};

export const isMailConfigured = () => getMailTransportName() !== 'none';

const resolveSenderEmail = () => env.mail.fromEmail || env.mail.user || '';

/**
 * Send email via Brevo Transactional HTTPS API (port 443 — works on Render Free Tier)
 * Supports sending to any recipient using a verified sender email (no custom domain required).
 */
const sendViaBrevo = async ({ to, subject, text, html, fromName, replyTo }) => {
  const senderEmail = resolveSenderEmail();
  if (!senderEmail) {
    throw new Error('MAIL_FROM_EMAIL (or SMTP_USER) is required when using BREVO_API_KEY.');
  }

  const payload = {
    sender: { name: fromName || env.mail.fromName || 'SmartServe', email: senderEmail },
    to: [{ email: to }],
    subject,
    textContent: text,
    htmlContent: html,
  };

  if (replyTo?.email) {
    payload.replyTo = {
      email: replyTo.email,
      ...(replyTo.name ? { name: replyTo.name } : {}),
    };
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.mail.brevoApiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Brevo API error (${res.status}): ${errBody.slice(0, 240)}`);
  }
};

/**
 * Send email via Resend HTTPS API (port 443 — works on Render Free Tier)
 */
const sendViaResend = async ({ to, subject, text, html, fromName, replyTo }) => {
  const senderEmail = resolveSenderEmail() || 'onboarding@resend.dev';
  const payload = {
    from: `${fromName || env.mail.fromName || 'SmartServe'} <${senderEmail}>`,
    to: [to],
    subject,
    text,
    html,
  };

  if (replyTo?.email) {
    payload.reply_to = replyTo.email;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.mail.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(DEFAULT_HTTP_TIMEOUT_MS),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Resend API error (${res.status}): ${errBody.slice(0, 240)}`);
  }
};

/**
 * Send email via SMTP (Nodemailer) with strict timeouts so blocked hosts fail fast
 * instead of hanging requests until the client times out.
 */
const sendViaSmtp = async ({ to, subject, text, html, fromName, replyTo }) => {
  const transporter = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.secure,
    connectionTimeout: SMTP_CONNECT_TIMEOUT_MS,
    greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
    socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
    auth: {
      user: env.mail.user,
      pass: env.mail.pass,
    },
  });

  await transporter.sendMail({
    from: `"${fromName || env.mail.fromName || 'SmartServe'}" <${env.mail.user}>`,
    to,
    ...(replyTo?.email
      ? { replyTo: replyTo.name ? `"${replyTo.name}" <${replyTo.email}>` : replyTo.email }
      : {}),
    subject,
    text,
    html,
  });
};

/**
 * Unified email sender for OTP verification, Password Reset, and Contact Us.
 * Priority: Brevo HTTPS API -> Resend HTTPS API -> SMTP (with fail-fast timeouts).
 */
export const sendEmail = async (options) => {
  const transport = getMailTransportName();
  if (transport === 'brevo') return sendViaBrevo(options);
  if (transport === 'resend') return sendViaResend(options);
  if (transport === 'smtp') return sendViaSmtp(options);
  throw new Error('MAIL_NOT_CONFIGURED');
};
