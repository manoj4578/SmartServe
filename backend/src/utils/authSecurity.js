import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { env } from '../config/environment.js';
import { sendError } from './apiResponse.js';

// Common disposable / throwaway email domains blocked at registration
const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  'guerrillamail.net',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'mohmal.com',
]);

export const OTP_EXPIRY_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SEC = 60;
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_LOCK_MINUTES = 15;

/**
 * Normalize Indian mobile number: strips spaces, hyphens, parentheses, and leading +91 / 91 / 0
 */
export const normalizeIndianPhone = (raw) => {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
};

export const isValidIndianPhone = (phone) => /^[6-9]\d{9}$/.test(normalizeIndianPhone(phone));

export const isDisposableEmail = (email) => {
  const parts = String(email || '').trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  return DISPOSABLE_DOMAINS.has(parts[1]);
};

export const isStrongPassword = (password) => {
  const p = String(password || '');
  return (
    p.length >= 8 &&
    /[A-Z]/.test(p) &&
    /[a-z]/.test(p) &&
    /\d/.test(p) &&
    /[^A-Za-z0-9]/.test(p)
  );
};

export const generateNumericOtp = () => String(crypto.randomInt(100000, 1000000));

export const hashOtp = (userId, otp) =>
  crypto.createHash('sha256').update(`${userId}:${String(otp).trim()}`).digest('hex');

export const safeHashEqual = (hexA, hexB) => {
  try {
    const a = Buffer.from(String(hexA), 'hex');
    const b = Buffer.from(String(hexB), 'hex');
    if (a.length !== b.length || a.length === 0) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Send 6-digit email verification OTP via configured Gmail SMTP (Nodemailer)
 */
export const sendVerificationOtpEmail = async ({ to, name, otp }) => {
  if (!env.mail.user || !env.mail.pass) {
    throw new Error('MAIL_NOT_CONFIGURED');
  }

  const transporter = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.secure,
    auth: {
      user: env.mail.user,
      pass: env.mail.pass,
    },
  });

  const safeName = escapeHtml(name || 'there');
  const safeOtp = escapeHtml(otp);

  await transporter.sendMail({
    from: `"SmartServe" <${env.mail.user}>`,
    to,
    subject: `${otp} is your SmartServe verification code`,
    text: `Hi ${name || 'there'},\n\nYour SmartServe email verification code is: ${otp}\n\nThis code is valid for ${OTP_EXPIRY_MINUTES} minutes. Do not share it with anyone.\n\nIf you did not create a SmartServe account, please ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 10px; overflow: hidden;">
        <div style="background: #09090b; color: #ffffff; padding: 18px 24px;">
          <h2 style="margin: 0; font-size: 18px;">Smart<span style="color: #f59e0b;">Serve</span> — Email Verification</h2>
        </div>
        <div style="padding: 24px; color: #18181b; line-height: 1.55;">
          <p style="margin: 0 0 12px;">Hi <strong>${safeName}</strong>,</p>
          <p style="margin: 0 0 16px;">Enter this 6-digit verification code to activate your SmartServe account:</p>
          <div style="margin: 0 auto 18px; text-align: center; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 10px; padding: 16px;">
            <span style="font-family: Consolas, monospace; font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #09090b;">${safeOtp}</span>
          </div>
          <p style="margin: 0 0 8px; font-size: 13px; color: #52525b;">This code expires in <strong>${OTP_EXPIRY_MINUTES} minutes</strong> and can only be used once.</p>
          <p style="margin: 0; font-size: 12px; color: #71717a;">Never share this OTP with anyone. If you did not sign up for SmartServe, you can safely ignore this email.</p>
        </div>
      </div>
    `,
  });
};

/**
 * Lightweight zero-dependency sliding-window rate limiter middleware.
 */
export const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 20, message = 'Too many requests. Please try again later.' } = {}) => {
  const hits = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  if (cleanup.unref) cleanup.unref();

  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const fresh = (hits.get(key) || []).filter((t) => now - t < windowMs);

    if (fresh.length >= max) {
      const retrySec = Math.ceil((windowMs - (now - fresh[0])) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retrySec)));
      return sendError(res, message, 429);
    }

    fresh.push(now);
    hits.set(key, fresh);
    next();
  };
};
