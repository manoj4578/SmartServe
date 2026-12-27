import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  getMyProfile,
  createOrUpdateProfile,
  updateMyServices,
  getProviderPublicProfile,
  getApprovedProviders,
  toggleAvailability,
} from '../controllers/provider.controller.js';

const router = Router();

// Validation rules
const profileValidation = [
  body('bio').optional({ nullable: true }).isString().trim().isLength({ max: 1000 }).withMessage('Bio must be under 1000 characters'),
  body('experience_years').optional({ nullable: true }).isInt({ min: 0, max: 60 }).withMessage('Experience must be between 0 and 60 years'),
  body('hourly_rate').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Hourly rate must be a non-negative number'),
  body('city').optional({ nullable: true }).isString().trim().isLength({ max: 100 }).withMessage('City must be under 100 characters'),
  body('state').optional({ nullable: true }).isString().trim().isLength({ max: 100 }).withMessage('State must be under 100 characters'),
  body('pincode')
    .optional({ checkFalsy: true })
    .matches(/^\d{6}$/)
    .withMessage('Pincode must be exactly 6 digits'),
  body('is_available').optional({ nullable: true }).isBoolean().withMessage('is_available must be a boolean'),
  body('availability_note').optional({ nullable: true }).isString().trim().isLength({ max: 255 }).withMessage('Availability note must be under 255 characters'),
  validate,
];

const servicesValidation = [
  body('serviceIds').isArray({ min: 1 }).withMessage('serviceIds must be a non-empty array'),
  body('serviceIds.*').isInt({ min: 1 }).withMessage('Each service ID must be a positive integer'),
  validate,
];

const idParamValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid provider ID'),
  validate,
];

const providerSearchValidation = [
  query('category').optional({ checkFalsy: true }).isString().trim().isLength({ max: 100 }).withMessage('Category filter must be under 100 characters'),
  query('city').optional({ checkFalsy: true }).isString().trim().isLength({ max: 100 }).withMessage('City filter must be under 100 characters'),
  query('state').optional({ checkFalsy: true }).isString().trim().isLength({ max: 100 }).withMessage('State filter must be under 100 characters'),
  query('pincode').optional({ checkFalsy: true }).matches(/^\d{6}$/).withMessage('Pincode filter must be exactly 6 digits'),
  query('search').optional({ checkFalsy: true }).isString().trim().isLength({ max: 100 }).withMessage('Search query must be under 100 characters'),
  query('serviceId').optional({ checkFalsy: true }).isInt({ min: 1 }).withMessage('serviceId must be a valid positive integer'),
  query('includeBusy').optional({ checkFalsy: true }).isIn(['true', 'false']).withMessage('includeBusy must be true or false'),
  validate,
];

// ─── Protected provider self-management routes ────────────────────────────────
// Placed first so static subpaths never collide with /:id
router.get('/provider/profile', authenticate, authorizeRoles('provider'), getMyProfile);
router.get('/me', authenticate, authorizeRoles('provider'), getMyProfile);

router.post('/provider/profile', authenticate, authorizeRoles('provider'), profileValidation, createOrUpdateProfile);
router.put('/provider/profile', authenticate, authorizeRoles('provider'), profileValidation, createOrUpdateProfile);
router.put('/provider/profile/services', authenticate, authorizeRoles('provider'), servicesValidation, updateMyServices);
router.patch('/provider/profile/availability', authenticate, authorizeRoles('provider'), toggleAvailability);

// ─── Public routes (no auth) ──────────────────────────────────────────────────
router.get('/', providerSearchValidation, getApprovedProviders);         // GET  /providers (Search / Directory)
router.get('/:id', idParamValidation, getProviderPublicProfile);  // GET  /providers/:id (Public Profile by users.id)

export default router;
