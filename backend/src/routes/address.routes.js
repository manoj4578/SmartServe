import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  getMyAddresses,
  getAddressById,
  createAddress,
  updateAddress,
  setDefaultAddress,
  deleteAddress,
} from '../controllers/address.controller.js';

const router = Router();

const ALLOWED_LABELS = ['Home', 'Work', 'Other'];

const idParamValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid address ID'),
  validate,
];

const createAddressValidation = [
  body('label')
    .optional({ checkFalsy: true })
    .isIn(ALLOWED_LABELS)
    .withMessage('Label must be Home, Work, or Other'),
  body('address_line')
    .trim()
    .notEmpty()
    .withMessage('Address line is required')
    .isLength({ max: 255 })
    .withMessage('Address line must be under 255 characters'),
  body('city')
    .trim()
    .notEmpty()
    .withMessage('City is required')
    .isLength({ max: 100 })
    .withMessage('City must be under 100 characters'),
  body('state')
    .optional({ checkFalsy: true })
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('State must be under 100 characters'),
  body('pincode')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Pincode must be exactly 6 digits'),
  body('is_default')
    .optional()
    .isBoolean()
    .withMessage('is_default must be a boolean'),
  validate,
];

const updateAddressValidation = [
  param('id').isInt({ min: 1 }).withMessage('Invalid address ID'),
  body('label')
    .optional({ checkFalsy: true })
    .isIn(ALLOWED_LABELS)
    .withMessage('Label must be Home, Work, or Other'),
  body('address_line')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Address line cannot be empty')
    .isLength({ max: 255 })
    .withMessage('Address line must be under 255 characters'),
  body('city')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('City cannot be empty')
    .isLength({ max: 100 })
    .withMessage('City must be under 100 characters'),
  body('state')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('State must be under 100 characters'),
  body('pincode')
    .optional()
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('Pincode must be exactly 6 digits'),
  body('is_default')
    .optional()
    .isBoolean()
    .withMessage('is_default must be a boolean'),
  validate,
];

// All address routes are strictly customer-only and JWT-protected
router.use(authenticateToken, authorizeRoles('customer'));

router.get('/', getMyAddresses);
router.get('/:id', idParamValidation, getAddressById);
router.post('/', createAddressValidation, createAddress);
router.put('/:id', updateAddressValidation, updateAddress);
router.patch('/:id/default', idParamValidation, setDefaultAddress);
router.delete('/:id', idParamValidation, deleteAddress);

export default router;
