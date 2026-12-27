import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { authorizeRoles, ensureProviderApproved } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createBooking,
  getMyBookings,
  getProviderBookings,
  getBookingById,
  acceptBooking,
  rejectBooking,
  updateBookingStatus,
  requestCompletion,
  confirmCompletion,
  cancelBooking,
} from '../controllers/booking.controller.js';

const router = Router();

const VALID_STATUSES = ['pending', 'accepted', 'in_progress', 'completed', 'cancelled'];

const idParamValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid booking ID'),
  validate,
];

const statusQueryValidation = [
  query('status')
    .optional({ checkFalsy: true })
    .isIn(VALID_STATUSES)
    .withMessage('Invalid status filter'),
  validate,
];

const createBookingValidation = [
  body('providerId').isInt({ min: 1 }).withMessage('Valid providerId is required'),
  body('serviceId').isInt({ min: 1 }).withMessage('Valid serviceId is required'),
  body('addressId').isInt({ min: 1 }).withMessage('Valid addressId is required'),
  body('scheduledDate')
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('scheduledDate must be in YYYY-MM-DD format'),
  body('scheduledTime')
    .matches(/^\d{2}:\d{2}(:\d{2})?$/)
    .withMessage('scheduledTime must be in HH:MM format'),
  body('problemDescription')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Problem description must be under 1000 characters'),
  body('redeemPoints')
    .optional({ nullable: true })
    .isInt({ min: 0, max: 100000 })
    .withMessage('redeemPoints must be a non-negative integer'),
  validate,
];

const noteValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid booking ID'),
  body('note').optional({ nullable: true }).isString().trim().isLength({ max: 200 }).withMessage('Note must be under 200 characters'),
  validate,
];

const reasonValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid booking ID'),
  body('reason').optional({ nullable: true }).isString().trim().isLength({ max: 200 }).withMessage('Reason must be under 200 characters'),
  validate,
];

const updateStatusValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid booking ID'),
  body('status').isIn(VALID_STATUSES).withMessage('Invalid booking status'),
  body('note').optional({ nullable: true }).isString().trim().isLength({ max: 200 }).withMessage('Note must be under 200 characters'),
  validate,
];

// All booking routes require valid JWT authentication
router.use(authenticateToken);

// Static routes placed BEFORE /:id
router.post('/', authorizeRoles('customer'), createBookingValidation, createBooking);
router.get('/my', authorizeRoles('customer'), statusQueryValidation, getMyBookings);
router.get('/provider', authorizeRoles('provider'), ensureProviderApproved, statusQueryValidation, getProviderBookings);

// Booking detail (customer owner, assigned provider, or admin)
router.get('/:id', idParamValidation, getBookingById);

// Provider workflow actions
router.patch('/:id/accept', authorizeRoles('provider'), ensureProviderApproved, noteValidation, acceptBooking);
router.patch('/:id/reject', authorizeRoles('provider'), ensureProviderApproved, reasonValidation, rejectBooking);
router.patch('/:id/status', authorizeRoles('provider'), ensureProviderApproved, updateStatusValidation, updateBookingStatus);
router.post('/:id/request-completion', authorizeRoles('provider'), ensureProviderApproved, noteValidation, requestCompletion);

// Customer workflow actions
router.post('/:id/confirm-completion', authorizeRoles('customer'), noteValidation, confirmCompletion);
router.patch('/:id/cancel', authorizeRoles('customer'), reasonValidation, cancelBooking);

export default router;
