import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import pool from '../config/db.js';
import { env } from '../config/environment.js';
import { generateToken } from '../utils/token.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { verifyGoogleIdToken } from '../utils/googleAuth.js';
import {
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_SEC,
  LOGIN_MAX_FAILURES,
  LOGIN_LOCK_MINUTES,
  normalizeIndianPhone,
  generateNumericOtp,
  hashOtp,
  safeHashEqual,
  sendVerificationOtpEmail,
} from '../utils/authSecurity.js';

const issueEmailOtp = async (executor, userId, email) => {
  await executor.query(
    "UPDATE verification_otps SET used_at = NOW() WHERE user_id = ? AND purpose = 'email_verify' AND used_at IS NULL",
    [userId]
  );
  const otp = generateNumericOtp();
  const otpHash = hashOtp(userId, otp);
  await executor.query(
    `INSERT INTO verification_otps (user_id, email, purpose, otp_hash, expires_at)
     VALUES (?, ?, 'email_verify', ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
    [userId, email, otpHash, OTP_EXPIRY_MINUTES]
  );
  return otp;
};

const hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sendResetEmail = async ({ to, name, resetUrl }) => {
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
  const safeUrl = escapeHtml(resetUrl);

  await transporter.sendMail({
    from: `"SmartServe" <${env.mail.user}>`,
    to,
    subject: 'Reset your SmartServe password',
    text: `Hi ${name || 'there'},\n\nWe received a request to reset your SmartServe password.\n\nUse this link (valid for 15 minutes):\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 10px; overflow: hidden;">
        <div style="background: #09090b; color: #ffffff; padding: 18px 24px;">
          <h2 style="margin: 0; font-size: 18px;">Smart<span style="color: #f59e0b;">Serve</span> — Password Reset</h2>
        </div>
        <div style="padding: 22px 24px; color: #18181b; line-height: 1.55;">
          <p style="margin: 0 0 12px;">Hi <strong>${safeName}</strong>,</p>
          <p style="margin: 0 0 16px;">We received a request to reset your SmartServe account password. Click the button below to choose a new password:</p>
          <p style="margin: 0 0 18px; text-align: center;">
            <a href="${safeUrl}" style="display: inline-block; background: #d97706; color: #ffffff; text-decoration: none; font-weight: 700; padding: 11px 24px; border-radius: 8px;">Reset Password</a>
          </p>
          <p style="margin: 0 0 10px; font-size: 13px; color: #52525b;">This link is valid for <strong>15 minutes</strong> and can only be used once.</p>
          <p style="margin: 0; font-size: 12px; color: #71717a;">If you did not request a password reset, you can safely ignore this email.</p>
        </div>
      </div>
    `,
  });
};

/**
 * Register a new Customer
 */
export const registerCustomer = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const { name, email, password } = req.body;
    const phone = normalizeIndianPhone(req.body.phone);

    // Check if email already exists
    const [existing] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      await connection.rollback();
      return sendError(res, 'An account with this email address already exists.', 409);
    }

    // Check duplicate normalized phone number
    const [existingPhone] = await connection.query(
      'SELECT id FROM users WHERE phone = ? LIMIT 1',
      [phone]
    );
    if (existingPhone.length > 0) {
      await connection.rollback();
      return sendError(res, 'An account with this mobile number already exists.', 409);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await connection.query(
      `INSERT INTO users (name, email, password, phone, role, is_active, email_verified_at)
       VALUES (?, ?, ?, ?, 'customer', TRUE, NULL)`,
      [name, email, hashedPassword, phone]
    );

    const customerUserId = result.insertId;

    await connection.query(
      `INSERT INTO customer_profiles (user_id) VALUES (?)`,
      [customerUserId]
    );

    const otp = await issueEmailOtp(connection, customerUserId, email);
    await connection.commit();

    let emailSent = true;
    try {
      await sendVerificationOtpEmail({ to: email, name, otp });
    } catch (mailErr) {
      emailSent = false;
      console.error('[REGISTER OTP] Email send warning:', mailErr.message);
    }

    return sendSuccess(
      res,
      emailSent
        ? 'Account created! Please enter the 6-digit OTP sent to your email to verify.'
        : 'Account created! We could not send the OTP right now — please tap Resend OTP.',
      {
        requiresVerification: true,
        email,
        role: 'customer',
        emailSent,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
      },
      201
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * Register a new Service Provider
 * Note: Must be approved by an Admin before becoming active for bookings.
 * Role is ALWAYS set to 'provider' server-side — never trusted from client.
 */
export const registerProvider = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const {
      name,
      email,
      password,
      categoryId,
      experienceYears = 0,
      hourlyRate = 0,
      bio = '',
      city = '',
      state = '',
      pincode = '',
    } = req.body;
    const phone = normalizeIndianPhone(req.body.phone);

    // Check existing email
    const [existing] = await connection.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      await connection.rollback();
      return sendError(res, 'An account with this email address already exists.', 409);
    }

    // Check duplicate normalized phone
    const [existingPhone] = await connection.query(
      'SELECT id FROM users WHERE phone = ? LIMIT 1',
      [phone]
    );
    if (existingPhone.length > 0) {
      await connection.rollback();
      return sendError(res, 'An account with this mobile number already exists.', 409);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Role is ALWAYS hardcoded to 'provider' — never from req.body
    const [userResult] = await connection.query(
      `INSERT INTO users (name, email, password, phone, role, is_active, email_verified_at)
       VALUES (?, ?, ?, ?, 'provider', TRUE, NULL)`,
      [name, email, hashedPassword, phone]
    );

    const providerUserId = userResult.insertId;

    // Create provider profile — approval_status defaults to 'pending' in schema
    const [profileResult] = await connection.query(
      `INSERT INTO provider_profiles
         (user_id, bio, experience_years, hourly_rate, city, state, pincode, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [providerUserId, bio, experienceYears, hourlyRate, city || 'Not specified', state, pincode]
    );

    // If a primary category was chosen at registration, link its active services via provider_services
    if (categoryId) {
      const [categoryServices] = await connection.query(
        `SELECT s.id
         FROM services s
         JOIN service_categories sc ON sc.id = s.category_id
         WHERE s.category_id = ? AND s.is_active = TRUE AND sc.is_active = TRUE`,
        [Number(categoryId)]
      );
      if (categoryServices.length > 0) {
        const values = categoryServices.map((s) => [profileResult.insertId, s.id]);
        await connection.query(
          'INSERT IGNORE INTO provider_services (provider_id, service_id) VALUES ?',
          [values]
        );
      }
    }

    const otp = await issueEmailOtp(connection, providerUserId, email);
    await connection.commit();

    let emailSent = true;
    try {
      await sendVerificationOtpEmail({ to: email, name, otp });
    } catch (mailErr) {
      emailSent = false;
      console.error('[PROVIDER OTP] Email send warning:', mailErr.message);
    }

    // Do NOT issue a JWT on signup — verify email OTP first, then Admin approves profile.
    return sendSuccess(
      res,
      emailSent
        ? 'Application submitted! Verify your email with the 6-digit OTP we just sent.'
        : 'Application submitted! We could not send the OTP right now — please tap Resend OTP.',
      {
        requiresVerification: true,
        email,
        role: 'provider',
        emailSent,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        notice: 'After email verification, an Administrator will review and approve your profile before you can accept bookings.',
      },
      201
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * Universal Login for Customer, Service Provider, and Admin
 * Note: Admin does not have a public register endpoint; admin accounts are seeded.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const [users] = await pool.query(
      `SELECT id, name, email, password, phone, role, is_active,
              email_verified_at, failed_login_attempts, locked_until, token_version, created_at
       FROM users WHERE email = ?`,
      [email]
    );

    if (users.length === 0) {
      return sendError(res, 'Invalid email or password credentials.', 401);
    }

    const user = users[0];

    if (!user.is_active) {
      return sendError(res, 'Your account is deactivated. Please contact support.', 403);
    }

    // Account lockout guard after repeated failed passwords
    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      const minsLeft = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
      return sendError(
        res,
        `Too many failed attempts. Your account is temporarily locked. Try again in ${minsLeft} minute${minsLeft === 1 ? '' : 's'}.`,
        423
      );
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const nextFailures = Number(user.failed_login_attempts || 0) + 1;
      if (nextFailures >= LOGIN_MAX_FAILURES) {
        await pool.query(
          `UPDATE users
           SET failed_login_attempts = ?, locked_until = DATE_ADD(NOW(), INTERVAL ? MINUTE)
           WHERE id = ?`,
          [nextFailures, LOGIN_LOCK_MINUTES, user.id]
        );
        return sendError(
          res,
          `Too many failed login attempts. Account locked for ${LOGIN_LOCK_MINUTES} minutes for security.`,
          423
        );
      }
      await pool.query(
        'UPDATE users SET failed_login_attempts = ? WHERE id = ?',
        [nextFailures, user.id]
      );
      return sendError(res, 'Invalid email or password credentials.', 401);
    }

    // Reset failure counter & update last_login_at
    await pool.query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?',
      [user.id]
    );

    // Block login until email OTP is verified
    if (!user.email_verified_at) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email address with the 6-digit OTP before signing in.',
        requiresVerification: true,
        email: user.email,
      });
    }

    let providerProfile = null;
    if (user.role === 'provider') {
      const [profiles] = await pool.query(
        `SELECT pp.id, pp.experience_years, pp.hourly_rate,
                pp.city, pp.state, pp.is_available,
                pp.approval_status, pp.rejection_reason, pp.bio
         FROM provider_profiles pp
         WHERE pp.user_id = ?`,
        [user.id]
      );
      if (profiles.length > 0) {
        providerProfile = profiles[0];
      }
    }

    const userPayload = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      emailVerified: true,
      approvalStatus: providerProfile ? providerProfile.approval_status : null,
      providerProfile: providerProfile || undefined,
    };

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      tv: Number(user.token_version || 0),
    });

    return sendSuccess(res, `Welcome back, ${user.name}!`, {
      user: userPayload,
      token,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/verify-email
 * Verifies 6-digit SHA-256 hashed OTP (5m expiry, max 5 attempts, single-use).
 * Customers are automatically signed in after verification.
 */
export const verifyEmailOtp = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();

    await connection.beginTransaction();

    const [users] = await connection.query(
      'SELECT id, name, email, phone, role, is_active, email_verified_at, token_version FROM users WHERE email = ? LIMIT 1 FOR UPDATE',
      [email]
    );

    if (users.length === 0) {
      await connection.rollback();
      return sendError(res, 'No account found for this email address.', 404);
    }

    const user = users[0];
    if (user.email_verified_at) {
      await connection.rollback();
      return sendSuccess(res, 'Your email is already verified. You can sign in now.', {
        alreadyVerified: true,
        role: user.role,
      });
    }

    const [otpRows] = await connection.query(
      `SELECT id, otp_hash, attempts, expires_at
       FROM verification_otps
       WHERE user_id = ? AND purpose = 'email_verify' AND used_at IS NULL
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [user.id]
    );

    if (otpRows.length === 0) {
      await connection.rollback();
      return sendError(res, 'No active verification code found. Please tap Resend OTP.', 400);
    }

    const record = otpRows[0];

    if (Number(record.attempts) >= OTP_MAX_ATTEMPTS) {
      await connection.query('UPDATE verification_otps SET used_at = NOW() WHERE id = ?', [record.id]);
      await connection.commit();
      return sendError(res, 'Too many incorrect attempts. Please request a new OTP.', 429);
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await connection.query('UPDATE verification_otps SET used_at = NOW() WHERE id = ?', [record.id]);
      await connection.commit();
      return sendError(res, 'This OTP has expired. Please request a new code.', 400);
    }

    const expectedHash = hashOtp(user.id, otp);
    if (!safeHashEqual(expectedHash, record.otp_hash)) {
      const nextAttempts = Number(record.attempts) + 1;
      await connection.query(
        'UPDATE verification_otps SET attempts = ?, used_at = CASE WHEN ? >= ? THEN NOW() ELSE NULL END WHERE id = ?',
        [nextAttempts, nextAttempts, OTP_MAX_ATTEMPTS, record.id]
      );
      await connection.commit();
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts);
      return sendError(
        res,
        remaining > 0
          ? `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Please request a new OTP.',
        400
      );
    }

    // Mark OTP used & user email verified
    await connection.query(
      "UPDATE verification_otps SET used_at = NOW() WHERE user_id = ? AND purpose = 'email_verify' AND used_at IS NULL",
      [user.id]
    );
    await connection.query(
      'UPDATE users SET email_verified_at = NOW(), last_login_at = NOW() WHERE id = ?',
      [user.id]
    );

    await connection.commit();

    if (user.role === 'customer') {
      const userPayload = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        emailVerified: true,
      };
      const token = generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        tv: Number(user.token_version || 0),
      });
      return sendSuccess(res, 'Email verified successfully! Welcome to SmartServe.', {
        verified: true,
        role: 'customer',
        user: userPayload,
        token,
      });
    }

    return sendSuccess(res, 'Email verified! Your provider profile is now pending Admin approval.', {
      verified: true,
      role: user.role,
      requiresApproval: user.role === 'provider',
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * POST /api/v1/auth/resend-otp
 * Resends a fresh 6-digit verification OTP with a 60-second cooldown.
 */
export const resendVerificationOtp = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    const [users] = await pool.query(
      'SELECT id, name, email, email_verified_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (users.length === 0 || users[0].email_verified_at) {
      return sendSuccess(res, 'If an unverified account exists for this email, a new OTP has been sent.', {
        sent: true,
        cooldownSeconds: OTP_RESEND_COOLDOWN_SEC,
      });
    }

    const user = users[0];

    const [recent] = await pool.query(
      `SELECT created_at FROM verification_otps
       WHERE user_id = ? AND purpose = 'email_verify'
       ORDER BY id DESC LIMIT 1`,
      [user.id]
    );

    if (recent.length > 0) {
      const elapsedSec = (Date.now() - new Date(recent[0].created_at).getTime()) / 1000;
      if (elapsedSec < OTP_RESEND_COOLDOWN_SEC) {
        const wait = Math.ceil(OTP_RESEND_COOLDOWN_SEC - elapsedSec);
        return sendError(res, `Please wait ${wait} seconds before requesting another OTP.`, 429);
      }
    }

    const connection = await pool.getConnection();
    let otp;
    try {
      await connection.beginTransaction();
      otp = await issueEmailOtp(connection, user.id, user.email);
      await connection.commit();
    } catch (e) {
      await connection.rollback();
      throw e;
    } finally {
      connection.release();
    }

    await sendVerificationOtpEmail({ to: user.email, name: user.name, otp });

    return sendSuccess(res, 'A new 6-digit verification code has been sent to your email.', {
      sent: true,
      cooldownSeconds: OTP_RESEND_COOLDOWN_SEC,
    });
  } catch (error) {
    console.error('[RESEND OTP] Error:', error.message);
    return sendError(res, 'Could not send OTP right now. Please try again shortly.', 500);
  }
};

/**
 * Get current authenticated user profile
 */
export const getCurrentUser = async (req, res, next) => {
  try {
    const user = { ...req.user };

    if (user.role === 'provider') {
      const [profiles] = await pool.query(
        `SELECT pp.id, pp.experience_years, pp.hourly_rate,
                pp.city, pp.state, pp.is_available, pp.availability_note,
                pp.approval_status, pp.rejection_reason, pp.bio
         FROM provider_profiles pp
         WHERE pp.user_id = ?`,
        [user.id]
      );
      if (profiles.length > 0) {
        user.providerProfile = profiles[0];
        user.approvalStatus = profiles[0].approval_status;
      }
    }

    return sendSuccess(res, 'Profile retrieved successfully', { user });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/forgot-password
 * Sends a single-use, 15-minute password reset link via Gmail SMTP.
 * Always responds generically to prevent email enumeration.
 */
export const forgotPassword = async (req, res, next) => {
  const genericMsg = 'If an account exists for this email, a password reset link has been sent.';
  try {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!env.mail.user || !env.mail.pass) {
      return sendError(
        res,
        'Password reset email service is not configured on the server yet.',
        503
      );
    }

    const [users] = await pool.query(
      'SELECT id, name, email, is_active FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (users.length === 0 || !users[0].is_active) {
      return sendSuccess(res, genericMsg, { requested: true });
    }

    const user = users[0];
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Invalidate any previous unused reset links for this user
      await connection.query(
        'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
        [user.id]
      );

      await connection.query(
        `INSERT INTO password_resets (user_id, token_hash, expires_at)
         VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
        [user.id, tokenHash]
      );

      await connection.commit();
    } catch (dbErr) {
      await connection.rollback();
      throw dbErr;
    } finally {
      connection.release();
    }

    const resetUrl = `${env.clientUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    await sendResetEmail({ to: user.email, name: user.name, resetUrl });

    return sendSuccess(res, genericMsg, { requested: true });
  } catch (error) {
    console.error('[FORGOT PASSWORD] Error:', error.message);
    return sendError(
      res,
      'Could not send the password reset email right now. Please try again shortly.',
      500
    );
  }
};

/**
 * POST /api/v1/auth/reset-password
 * Validates single-use hashed token & expiry, updates password with bcrypt, and marks token used.
 */
export const resetPassword = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const rawToken = String(req.body.token || '').trim();
    const newPassword = String(req.body.password || '');

    if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
      return sendError(res, 'Invalid or malformed password reset link.', 400);
    }

    const tokenHash = hashResetToken(rawToken);

    await connection.beginTransaction();

    const [rows] = await connection.query(
      `SELECT id, user_id, expires_at, used_at
       FROM password_resets
       WHERE token_hash = ?
       LIMIT 1
       FOR UPDATE`,
      [tokenHash]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Invalid or expired password reset link.', 400);
    }

    const record = rows[0];
    if (record.used_at !== null) {
      await connection.rollback();
      return sendError(res, 'This password reset link has already been used. Please request a new one.', 400);
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await connection.rollback();
      return sendError(res, 'This password reset link has expired. Please request a new one.', 400);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await connection.query(
      `UPDATE users
       SET password = ?, token_version = token_version + 1,
           failed_login_attempts = 0, locked_until = NULL, updated_at = NOW()
       WHERE id = ?`,
      [passwordHash, record.user_id]
    );

    // Mark this and any other open tokens for this user as used
    await connection.query(
      'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL',
      [record.user_id]
    );

    await connection.commit();
    return sendSuccess(res, 'Password reset successfully! You can now sign in with your new password.', {
      reset: true,
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

/**
 * POST /api/v1/auth/google
 * Official Google OAuth 2.0 ID-token sign-in & registration.
 * - Blocks Admin accounts (password login only for Admin).
 * - Links safely to existing accounts only when Google confirms email_verified === true.
 * - New Google users get email_verified_at = NOW() automatically and skip Email OTP.
 */
export const googleSignIn = async (req, res, next) => {
  try {
    const credential = String(req.body.credential || '').trim();
    const requestedRole = req.body.role === 'provider' ? 'provider' : 'customer';

    if (!env.google.clientId) {
      return sendError(
        res,
        'Google Sign-In is not configured yet. Please add GOOGLE_CLIENT_ID to backend/.env.',
        503
      );
    }

    let profile;
    try {
      profile = await verifyGoogleIdToken(credential, env.google.clientId);
    } catch (verifyErr) {
      return sendError(res, verifyErr.message || 'Invalid Google sign-in token.', 401);
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Lookup by google_id first, then by verified email for safe account linking
      const [existing] = await connection.query(
        `SELECT id, name, email, phone, role, is_active, google_id,
                email_verified_at, token_version
         FROM users
         WHERE google_id = ? OR email = ?
         ORDER BY (google_id = ?) DESC
         LIMIT 1
         FOR UPDATE`,
        [profile.googleId, profile.email, profile.googleId]
      );

      let user;
      let isNewUser = false;

      if (existing.length > 0) {
        user = existing[0];

        if (!user.is_active) {
          await connection.rollback();
          return sendError(res, 'Your account is deactivated. Please contact support.', 403);
        }

        // Security: Admin accounts MUST use email + password, never Google OAuth
        if (user.role === 'admin') {
          await connection.rollback();
          return sendError(res, 'Admin accounts must sign in using email and password.', 403);
        }

        // Link google_id & ensure email marked verified, clear any lockout counters
        await connection.query(
          `UPDATE users
           SET google_id = COALESCE(google_id, ?),
               email_verified_at = COALESCE(email_verified_at, NOW()),
               failed_login_attempts = 0,
               locked_until = NULL,
               last_login_at = NOW()
           WHERE id = ?`,
          [profile.googleId, user.id]
        );
      } else {
        isNewUser = true;
        // Generate unguessable random password hash so local password login cannot be guessed
        const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

        const [insertRes] = await connection.query(
          `INSERT INTO users
             (name, email, password, phone, role, is_active, google_id, auth_provider, email_verified_at, last_login_at)
           VALUES (?, ?, ?, NULL, ?, TRUE, ?, 'google', NOW(), NOW())`,
          [profile.name, profile.email, randomHash, requestedRole, profile.googleId]
        );

        const newUserId = insertRes.insertId;

        if (requestedRole === 'customer') {
          await connection.query(
            'INSERT INTO customer_profiles (user_id) VALUES (?)',
            [newUserId]
          );
        } else {
          await connection.query(
            `INSERT INTO provider_profiles (user_id, city, avatar_url, approval_status)
             VALUES (?, 'Not specified', ?, 'pending')`,
            [newUserId, profile.picture]
          );
        }

        user = {
          id: newUserId,
          name: profile.name,
          email: profile.email,
          phone: null,
          role: requestedRole,
          token_version: 0,
        };
      }

      let providerProfile = null;
      if (user.role === 'provider') {
        const [ppRows] = await connection.query(
          `SELECT id, experience_years, hourly_rate, city, state, is_available,
                  approval_status, rejection_reason, bio
           FROM provider_profiles
           WHERE user_id = ?`,
          [user.id]
        );
        if (ppRows.length > 0) providerProfile = ppRows[0];
      }

      await connection.commit();

      const token = generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        tv: Number(user.token_version || 0),
      });

      const userPayload = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || null,
        role: user.role,
        emailVerified: true,
        needsPhoneCompletion: !user.phone,
        approvalStatus: providerProfile ? providerProfile.approval_status : null,
        providerProfile: providerProfile || undefined,
      };

      return sendSuccess(
        res,
        isNewUser ? `Welcome to SmartServe, ${user.name}!` : `Welcome back, ${user.name}!`,
        {
          user: userPayload,
          token,
          isNewUser,
          needsPhoneCompletion: !user.phone,
        }
      );
    } catch (dbErr) {
      await connection.rollback();
      throw dbErr;
    } finally {
      connection.release();
    }
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/auth/complete-phone
 * Lets Google OAuth users add/update their unique 10-digit Indian mobile number after login.
 */
export const completePhone = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const phone = normalizeIndianPhone(req.body.phone);

    const [dup] = await pool.query(
      'SELECT id FROM users WHERE phone = ? AND id <> ? LIMIT 1',
      [phone, userId]
    );
    if (dup.length > 0) {
      return sendError(res, 'This mobile number is already registered with another account.', 409);
    }

    await pool.query(
      'UPDATE users SET phone = ?, updated_at = NOW() WHERE id = ?',
      [phone, userId]
    );

    const [rows] = await pool.query(
      'SELECT id, name, email, phone, role, email_verified_at FROM users WHERE id = ? LIMIT 1',
      [userId]
    );

    const u = rows[0];
    return sendSuccess(res, 'Mobile number saved successfully!', {
      user: {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        emailVerified: Boolean(u.email_verified_at),
        needsPhoneCompletion: false,
      },
    });
  } catch (error) {
    next(error);
  }
};

