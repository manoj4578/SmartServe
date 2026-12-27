import { Router } from 'express';
import { body } from 'express-validator';
import {
  registerCustomer,
  registerProvider,
  login,
  googleSignIn,
  completePhone,
  verifyEmailOtp,
  resendVerificationOtp,
  getCurrentUser,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import {
  createRateLimiter,
  normalizeIndianPhone,
  isValidIndianPhone,
  isDisposableEmail,
  isStrongPassword,
} from '../utils/authSecurity.js';

const router = Router();

// Rate limiters (brute-force & spam protection)
const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many registration attempts. Please try again in 15 minutes.',
});
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many login attempts. Please wait a few minutes and try again.',
});
const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many OTP attempts. Please try again later.',
});
const resendLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 6,
  message: 'Too many OTP resend requests. Please wait before trying again.',
});
const resetLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many password reset requests. Please try again later.',
});

const strongEmailRule = body('email')
  .isEmail()
  .normalizeEmail()
  .withMessage('Valid email address is required')
  .custom((val) => {
    if (isDisposableEmail(val)) {
      throw new Error('Temporary or disposable email addresses are not allowed.');
    }
    return true;
  });

const indianPhoneRule = body('phone')
  .trim()
  .notEmpty()
  .withMessage('Phone number is required')
  .customSanitizer((val) => normalizeIndianPhone(val))
  .custom((val) => {
    if (!isValidIndianPhone(val)) {
      throw new Error('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
    }
    return true;
  });

const strongPasswordRule = body('password')
  .custom((val) => {
    if (!isStrongPassword(val)) {
      throw new Error('Password must be 8+ characters with uppercase, lowercase, number, and symbol.');
    }
    return true;
  });

// Validation Rules
const customerRegisterValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be between 2 and 100 characters'),
  strongEmailRule,
  strongPasswordRule,
  indianPhoneRule,
  validate,
];

const providerRegisterValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be between 2 and 100 characters'),
  strongEmailRule,
  strongPasswordRule,
  indianPhoneRule,
  body('city').trim().notEmpty().withMessage('Operating city is required'),
  body('categoryId')
    .optional({ checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage('Category ID must be a valid positive integer'),
  body('pincode')
    .optional({ checkFalsy: true })
    .isLength({ min: 6, max: 6 })
    .withMessage('Pincode must be exactly 6 digits')
    .isNumeric()
    .withMessage('Pincode must contain only numbers'),
  body('experienceYears')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Experience years must be a non-negative number'),
  body('hourlyRate')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Hourly rate must be a valid amount'),
  validate,
];

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
];

const verifyOtpValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  body('otp')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Please enter the 6-digit verification code'),
  validate,
];

const resendOtpValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  validate,
];

const forgotPasswordValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  validate,
];

const resetPasswordValidation = [
  body('token').isString().trim().notEmpty().withMessage('Reset token is required'),
  strongPasswordRule,
  validate,
];

const googleAuthValidation = [
  body('credential').isString().trim().notEmpty().withMessage('Google sign-in credential is required'),
  body('role').optional().isIn(['customer', 'provider']).withMessage('Invalid role for Google sign-in'),
  validate,
];

const completePhoneValidation = [
  indianPhoneRule,
  validate,
];

// Routes
router.post('/register/customer', registerLimiter, customerRegisterValidation, registerCustomer);
router.post('/register/provider', registerLimiter, providerRegisterValidation, registerProvider);
router.post('/verify-email', otpLimiter, verifyOtpValidation, verifyEmailOtp);
router.post('/resend-otp', resendLimiter, resendOtpValidation, resendVerificationOtp);
router.post('/login', loginLimiter, loginValidation, login);
router.post('/google', loginLimiter, googleAuthValidation, googleSignIn);
router.patch('/complete-phone', authenticateToken, completePhoneValidation, completePhone);
router.post('/forgot-password', resetLimiter, forgotPasswordValidation, forgotPassword);
router.post('/reset-password', resetLimiter, resetPasswordValidation, resetPassword);
router.get('/me', authenticateToken, getCurrentUser);

export default router;

