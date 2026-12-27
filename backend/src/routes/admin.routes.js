import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  getAdminStats,
  getPendingProviders,
  getApprovedProviders,
  approveProvider,
  rejectProvider,
  getRegisteredCustomers,
  getAdminCategories,
  createCategory,
  toggleCategoryStatus,
  getAdminBookings,
  getReviewFlags,
  decideReviewFlag,
} from '../controllers/admin.controller.js';

const router = Router();

// Validation rules
const idParamValidation = [
  param('id').isInt({ min: 1 }).withMessage('ID must be a valid positive integer'),
  validate,
];

const rejectValidation = [
  param('id').isInt({ min: 1 }).withMessage('Provider profile ID must be a valid positive integer'),
  body('reason').optional({ checkFalsy: true }).isString().trim().isLength({ max: 500 }).withMessage('Rejection reason must be under 500 characters'),
  validate,
];

const createCategoryValidation = [
  body('name').trim().notEmpty().withMessage('Category name is required').isLength({ max: 100 }).withMessage('Category name must be under 100 characters'),
  body('description').optional({ nullable: true }).isString().trim().isLength({ max: 500 }).withMessage('Description must be under 500 characters'),
  body('icon').optional({ checkFalsy: true }).isString().trim().isLength({ max: 50 }).withMessage('Icon name must be under 50 characters'),
  body('slug').optional({ checkFalsy: true }).isString().trim().isLength({ max: 100 }).withMessage('Slug must be under 100 characters'),
  validate,
];

// Protect ALL admin routes with JWT Auth + Admin Role Check
router.use(authenticateToken, authorizeRoles('admin'));

// 1. Overview counts
router.get('/stats', getAdminStats);

// 2. Provider Approvals Workflow
router.get('/providers/pending', getPendingProviders);
router.get('/providers/approved', getApprovedProviders);
router.patch('/providers/:id/approve', idParamValidation, approveProvider);
router.patch('/providers/:id/reject', rejectValidation, rejectProvider);

// 3. Customers
router.get('/customers', getRegisteredCustomers);

// 4. Categories Management
router.get('/categories', getAdminCategories);
router.post('/categories', createCategoryValidation, createCategory);
router.patch('/categories/:id/toggle', idParamValidation, toggleCategoryStatus);

const reviewDecisionValidation = [
  param('id').isInt({ min: 1 }).withMessage('Flag ID must be a valid positive integer'),
  body('status')
    .isIn(['reviewed', 'cleared', 'hidden'])
    .withMessage('Decision status must be reviewed, cleared, or hidden'),
  body('admin_note')
    .optional({ nullable: true, checkFalsy: true })
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Admin note must be under 500 characters'),
  validate,
];

// 5. Basic Bookings
router.get('/bookings', getAdminBookings);

// 6. Suspicious Review Flags Moderation (Step 13)
router.get('/review-flags', getReviewFlags);
router.patch('/review-flags/:id/decision', reviewDecisionValidation, decideReviewFlag);

export default router;

