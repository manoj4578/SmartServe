import { Router } from 'express';
import { param, body } from 'express-validator';
import { authenticateToken } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { uploadSingleChatImage } from '../middlewares/upload.middleware.js';
import {
  requireChatSendAccess,
  getChatMessages,
  sendChatMessage,
  uploadChatAttachment,
  getChatAttachment,
} from '../controllers/chat.controller.js';

const router = Router();

// All chat routes require authentication
router.use(authenticateToken);

const validateBookingId = [
  param('bookingId').isInt({ min: 1 }).withMessage('Valid booking ID is required.'),
];

/**
 * @route   GET /api/v1/chat/:bookingId/messages
 * @desc    Fetch chat details and message history for a booking
 * @access  Private (assigned customer or provider only)
 */
router.get('/:bookingId/messages', validateBookingId, validate, getChatMessages);

/**
 * @route   POST /api/v1/chat/:bookingId/messages
 * @desc    Send a text message in a booking chat
 * @access  Private (assigned customer or provider, accepted/in_progress only)
 */
router.post(
  '/:bookingId/messages',
  [
    ...validateBookingId,
    body('message')
      .isString()
      .withMessage('Message must be text.')
      .trim()
      .isLength({ min: 1, max: 2000 })
      .withMessage('Message must be between 1 and 2000 characters.'),
  ],
  validate,
  sendChatMessage
);

/**
 * @route   POST /api/v1/chat/:bookingId/attachments
 * @desc    Upload and share an image (JPEG/PNG/WebP <= 5 MB) in booking chat
 * @access  Private (assigned customer or provider, accepted/in_progress only)
 */
router.post(
  '/:bookingId/attachments',
  validateBookingId,
  validate,
  requireChatSendAccess,
  uploadSingleChatImage,
  uploadChatAttachment
);

/**
 * @route   GET /api/v1/chat/:bookingId/attachments/:attachmentId
 * @desc    Retrieve a chat image attachment securely
 * @access  Private (assigned customer or provider only)
 */
router.get(
  '/:bookingId/attachments/:attachmentId',
  [
    ...validateBookingId,
    param('attachmentId').isInt({ min: 1 }).withMessage('Valid attachment ID is required.'),
  ],
  validate,
  getChatAttachment
);

export default router;
