import { env } from '../config/environment.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { sendEmail, isMailConfigured } from '../utils/mailer.js';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * POST /api/v1/contact
 * Sends a user query directly to the SmartServe support inbox via HTTPS API or SMTP.
 */
export const submitContactQuery = async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim();
  const topic = String(req.body.topic || 'General Inquiry').trim();
  const message = String(req.body.message || '').trim();

  if (!isMailConfigured()) {
    console.warn('[CONTACT] Email delivery skipped: no email provider configured.');
    return sendError(
      res,
      'Email service is not configured on the server yet. Please configure BREVO_API_KEY (recommended on Render) or SMTP_USER/SMTP_PASS.',
      503
    );
  }

  try {
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeTopic = escapeHtml(topic);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br />');

    await sendEmail({
      fromName: 'SmartServe Support',
      to: env.mail.receiver,
      replyTo: { name, email },
      subject: `[SmartServe] ${topic} from ${name}`,
      text: `New query from SmartServe Contact Us page:\n\nName: ${name}\nEmail: ${email}\nTopic: ${topic}\n\nMessage:\n${message}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 10px; overflow: hidden;">
          <div style="background: #09090b; color: #ffffff; padding: 18px 24px;">
            <h2 style="margin: 0; font-size: 18px;">Smart<span style="color: #f59e0b;">Serve</span> — New Query</h2>
          </div>
          <div style="padding: 20px 24px; color: #18181b; line-height: 1.55;">
            <p style="margin: 0 0 8px;"><strong>Name:</strong> ${safeName}</p>
            <p style="margin: 0 0 8px;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color: #b45309;">${safeEmail}</a></p>
            <p style="margin: 0 0 14px;"><strong>Topic:</strong> ${safeTopic}</p>
            <div style="background: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px; padding: 14px 16px;">
              <strong style="display: block; margin-bottom: 6px;">Message:</strong>
              <p style="margin: 0;">${safeMessage}</p>
            </div>
            <p style="margin: 16px 0 0; font-size: 12px; color: #71717a;">
              Hit Reply to respond directly to ${safeName} (${safeEmail}).
            </p>
          </div>
        </div>
      `,
    });

    return sendSuccess(
      res,
      'Your query has been sent successfully! We will respond within 24–48 hours.',
      { sent: true }
    );
  } catch (err) {
    console.error('[CONTACT] Failed to send email:', err.message);
    return sendError(
      res,
      'Could not send your query right now. Please try again later or email us directly.',
      500
    );
  }
};
