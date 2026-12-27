import { Router } from 'express';
import { body } from 'express-validator';
import { validate } from '../middlewares/validate.middleware.js';
import { submitContactQuery } from '../controllers/contact.controller.js';

const router = Router();

/**
 * @route   POST /api/v1/contact
 * @desc    Send a Contact Us query directly via email (SMTP)
 * @access  Public
 */
router.post(
  '/',
  [
    body('name')
      .isString()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Please enter your name (2–100 characters).'),
    body('email')
      .isString()
      .trim()
      .isEmail()
      .withMessage('Please enter a valid email address.')
      .normalizeEmail(),
    body('topic')
      .optional()
      .isString()
      .trim()
      .isIn([
        'General Inquiry',
        'Customer Support',
        'Provider Verification',
        'Password Reset Help',
        'Feedback',
      ])
      .withMessage('Please select a valid topic.'),
    body('message')
      .isString()
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage('Please write a message between 10 and 2000 characters.'),
  ],
  validate,
  submitContactQuery
);

export default router;
