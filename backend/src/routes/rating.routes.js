import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createRating,
  getBookingReviewEligibility,
  getMyReviews,
  getProviderReviews,
} from '../controllers/rating.controller.js';

const router = Router();

/**
 * @route   GET /api/v1/ratings/provider/:providerId
 * @desc    Public rating summary, distribution, and written reviews for an approved provider
 * @access  Public
 */
router.get(
  '/provider/:providerId',
  [param('providerId').isInt({ min: 1 }).withMessage('Valid provider ID is required.')],
  validate,
  getProviderReviews
);

// Protected customer rating routes
router.use(authenticateToken);

/**
 * @route   GET /api/v1/ratings/my
 * @desc    Get logged-in customer's submitted reviews
 * @access  Private (customer)
 */
router.get('/my', authorizeRoles('customer'), getMyReviews);

/**
 * @route   GET /api/v1/ratings/booking/:bookingId/eligibility
 * @desc    Check if a booking is eligible for review by the logged-in customer
 * @access  Private (customer owner only)
 */
router.get(
  '/booking/:bookingId/eligibility',
  authorizeRoles('customer'),
  [param('bookingId').isInt({ min: 1 }).withMessage('Valid booking ID is required.')],
  validate,
  getBookingReviewEligibility
);

/**
 * @route   POST /api/v1/ratings
 * @desc    Submit a 1-5 star rating and optional comment for a completed booking
 * @access  Private (customer owner only)
 */
router.post(
  '/',
  authorizeRoles('customer'),
  [
    body('bookingId').isInt({ min: 1 }).withMessage('Valid bookingId is required.'),
    body('rating')
      .isInt({ min: 1, max: 5 })
      .withMessage('Rating must be a whole number between 1 and 5.'),
    body('comment')
      .optional({ nullable: true })
      .isString()
      .withMessage('Review comment must be text.')
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Review comment must be 1000 characters or fewer.'),
  ],
  validate,
  createRating
);

export default router;
