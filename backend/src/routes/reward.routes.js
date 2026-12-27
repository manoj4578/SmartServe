import { Router } from 'express';
import { query } from 'express-validator';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { authorizeRoles, ensureProviderApproved } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  getMyRewards,
  getBookingPreview,
  getProviderSummary,
} from '../controllers/reward.controller.js';

const router = Router();

router.use(authenticateToken);

router.get('/my', authorizeRoles('customer'), getMyRewards);

router.get(
  '/booking-preview',
  authorizeRoles('customer'),
  [
    query('providerId').isInt({ min: 1 }).withMessage('Valid providerId is required'),
    query('serviceId').isInt({ min: 1 }).withMessage('Valid serviceId is required'),
    validate,
  ],
  getBookingPreview
);

router.get(
  '/provider-summary',
  authorizeRoles('provider'),
  ensureProviderApproved,
  getProviderSummary
);

export default router;
