import fsp from 'fs/promises';
import path from 'path';
import pool from '../config/db.js';
import { getIO } from '../sockets/index.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  CHAT_UPLOAD_DIR,
  verifyImageMagicBytes,
  safeUnlink,
} from '../middlewares/upload.middleware.js';

const CHAT_VIEW_STATUSES = new Set(['accepted', 'in_progress', 'completed']);
const CHAT_SEND_STATUSES = new Set(['accepted', 'in_progress']);

const sanitizeHeaderFilename = (name = 'image') =>
  path.basename(String(name)).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'image';

/**
 * Fetch booking metadata & participant flags.
 * IMPORTANT: bookings.provider_id references users.id (NOT provider_profiles.id).
 */
const fetchBookingForChat = async (bookingId, executor = pool) => {
  const [rows] = await executor.query(
    `SELECT
       b.id,
       b.booking_reference,
       b.customer_id,
       b.provider_id,
       b.status,
       s.name AS service_name,
       c.name AS customer_name,
       p.name AS provider_name,
       EXISTS (
         SELECT 1 FROM booking_status_history h
         WHERE h.booking_id = b.id AND h.status = 'accepted'
       ) AS was_accepted
     FROM bookings b
     JOIN services s ON s.id = b.service_id
     JOIN users c ON c.id = b.customer_id
     LEFT JOIN users p ON p.id = b.provider_id
     WHERE b.id = ?`,
    [bookingId]
  );

  if (rows.length === 0) return null;
  const booking = rows[0];
  booking.was_accepted = Boolean(booking.was_accepted);
  return booking;
};

const evaluateChatAccess = (booking, userId) => {
  if (!booking) {
    return { allowed: false, statusCode: 404, message: 'Booking not found.' };
  }

  const isCustomer = Number(booking.customer_id) === Number(userId);
  const isProvider =
    booking.provider_id !== null && Number(booking.provider_id) === Number(userId);

  if (!isCustomer && !isProvider) {
    return {
      allowed: false,
      statusCode: 403,
      message: 'You are not authorized to access this booking conversation.',
    };
  }

  const canView =
    CHAT_VIEW_STATUSES.has(booking.status) ||
    (booking.status === 'cancelled' && booking.was_accepted);

  if (!canView) {
    return {
      allowed: false,
      statusCode: 403,
      message: 'Chat becomes available only after the provider accepts the booking.',
    };
  }

  const canSend = CHAT_SEND_STATUSES.has(booking.status);
  let blockedReason = null;
  if (!canSend) {
    if (booking.status === 'completed') {
      blockedReason = 'This booking is completed. Previous messages are read-only.';
    } else if (booking.status === 'cancelled') {
      blockedReason = 'This booking is cancelled. New messages cannot be sent.';
    } else {
      blockedReason = 'New messages are not allowed for the current booking status.';
    }
  }

  return {
    allowed: true,
    isCustomer,
    isProvider,
    canView,
    canSend,
    blockedReason,
  };
};

const formatAttachment = (bookingId, row) => ({
  id: row.id,
  message_id: row.message_id,
  booking_id: Number(bookingId),
  original_name: row.original_name,
  mime_type: row.mime_type,
  file_size: Number(row.file_size),
  created_at: row.created_at,
  url: `/chat/${bookingId}/attachments/${row.id}`,
});

/**
 * Middleware executed BEFORE Multer writes a file to disk on attachment upload.
 */
export const requireChatSendAccess = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const booking = await fetchBookingForChat(bookingId);
    const access = evaluateChatAccess(booking, req.user.id);

    if (!access.allowed) {
      return sendError(res, access.message, access.statusCode);
    }

    if (!access.canSend) {
      return sendError(res, access.blockedReason, 400);
    }

    req.chatBooking = booking;
    req.chatAccess = access;
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Safe socket broadcast helper — never fails the HTTP response if IO isn't ready.
 */
const emitChatMessage = (bookingId, messagePayload) => {
  try {
    const io = getIO();
    io.to(`booking:${Number(bookingId)}`).emit('new_chat_message', messagePayload);
  } catch (err) {
    console.warn('[CHAT] Socket broadcast skipped:', err.message);
  }
};

/**
 * GET /api/v1/chat/:bookingId/messages
 * Load chat metadata and message history (with attachments metadata).
 */
export const getChatMessages = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const booking = await fetchBookingForChat(bookingId);
    const access = evaluateChatAccess(booking, req.user.id);

    if (!access.allowed) {
      return sendError(res, access.message, access.statusCode);
    }

    const [messages] = await pool.query(
      `SELECT
         m.id,
         m.booking_id,
         m.sender_id,
         m.message,
         m.is_read,
         m.created_at,
         u.name AS sender_name,
         u.role AS sender_role
       FROM chat_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.booking_id = ?
       ORDER BY m.created_at ASC, m.id ASC`,
      [bookingId]
    );

    // Fetch attachments in a single batch query (avoid N+1)
    let attachmentsByMsg = new Map();
    if (messages.length > 0) {
      const [attachments] = await pool.query(
        `SELECT id, message_id, original_name, mime_type, file_size, created_at
         FROM chat_attachments
         WHERE booking_id = ?
         ORDER BY id ASC`,
        [bookingId]
      );

      for (const att of attachments) {
        const list = attachmentsByMsg.get(att.message_id) || [];
        list.push(formatAttachment(bookingId, att));
        attachmentsByMsg.set(att.message_id, list);
      }
    }

    // Mark incoming messages as read
    await pool.query(
      'UPDATE chat_messages SET is_read = TRUE WHERE booking_id = ? AND sender_id != ? AND is_read = FALSE',
      [bookingId, req.user.id]
    );

    const formattedMessages = messages.map((m) => ({
      id: m.id,
      booking_id: m.booking_id,
      sender_id: m.sender_id,
      sender_name: m.sender_name,
      sender_role: m.sender_role,
      message: m.message,
      is_read: Boolean(m.is_read),
      created_at: m.created_at,
      attachments: attachmentsByMsg.get(m.id) || [],
    }));

    const otherParticipant = access.isCustomer
      ? { id: booking.provider_id, name: booking.provider_name || 'Service Provider', role: 'provider' }
      : { id: booking.customer_id, name: booking.customer_name || 'Customer', role: 'customer' };

    return sendSuccess(res, 'Chat history retrieved successfully.', {
      booking: {
        id: booking.id,
        booking_reference: booking.booking_reference,
        service_name: booking.service_name,
        status: booking.status,
        can_send: access.canSend,
        blocked_reason: access.blockedReason,
        other_participant: otherParticipant,
      },
      messages: formattedMessages,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/chat/:bookingId/messages
 * Persist text message in MySQL, then broadcast via Socket.IO.
 */
export const sendChatMessage = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const trimmedMessage = String(req.body.message || '').trim();

    if (!trimmedMessage) {
      return sendError(res, 'Message cannot be empty.', 400);
    }

    const booking = await fetchBookingForChat(bookingId);
    const access = evaluateChatAccess(booking, req.user.id);

    if (!access.allowed) {
      return sendError(res, access.message, access.statusCode);
    }

    if (!access.canSend) {
      return sendError(res, access.blockedReason, 400);
    }

    const [result] = await pool.query(
      'INSERT INTO chat_messages (booking_id, sender_id, message) VALUES (?, ?, ?)',
      [bookingId, req.user.id, trimmedMessage]
    );

    const [rows] = await pool.query(
      `SELECT
         m.id, m.booking_id, m.sender_id, m.message, m.is_read, m.created_at,
         u.name AS sender_name, u.role AS sender_role
       FROM chat_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.id = ?`,
      [result.insertId]
    );

    const payload = {
      id: rows[0].id,
      booking_id: rows[0].booking_id,
      sender_id: rows[0].sender_id,
      sender_name: rows[0].sender_name,
      sender_role: rows[0].sender_role,
      message: rows[0].message,
      is_read: Boolean(rows[0].is_read),
      created_at: rows[0].created_at,
      attachments: [],
    };

    emitChatMessage(bookingId, payload);

    return sendSuccess(res, 'Message sent.', { message: payload }, 201);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/chat/:bookingId/attachments
 * Upload a validated image (JPEG/PNG/WebP <= 5 MB) linked to a chat message.
 * Transactionally inserts chat_messages + chat_attachments; deletes file on any failure.
 */
export const uploadChatAttachment = async (req, res, next) => {
  const file = req.file;
  const bookingId = Number(req.params.bookingId);
  const caption = String(req.body?.message || '').trim().slice(0, 2000);

  if (!file) {
    return sendError(res, 'Please select an image file to upload.', 400);
  }

  let connection;
  let committed = false;

  try {
    // Verify magic bytes match claimed image type
    const validSignature = await verifyImageMagicBytes(file.path, file.mimetype);
    if (!validSignature) {
      await safeUnlink(file.path);
      return sendError(
        res,
        'Uploaded file content is not a valid JPEG, PNG, or WebP image.',
        400
      );
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Re-verify booking ownership and status inside transaction
    const booking = await fetchBookingForChat(bookingId, connection);
    const access = evaluateChatAccess(booking, req.user.id);
    if (!access.allowed) {
      await connection.rollback();
      await safeUnlink(file.path);
      return sendError(res, access.message, access.statusCode);
    }
    if (!access.canSend) {
      await connection.rollback();
      await safeUnlink(file.path);
      return sendError(res, access.blockedReason, 400);
    }

    // Store empty string when image has no caption (chat_messages.message is NOT NULL)
    const [msgResult] = await connection.query(
      'INSERT INTO chat_messages (booking_id, sender_id, message) VALUES (?, ?, ?)',
      [bookingId, req.user.id, caption]
    );

    const safeOriginalName = path.basename(file.originalname || 'image').slice(0, 255);

    const [attResult] = await connection.query(
      `INSERT INTO chat_attachments
         (message_id, booking_id, uploaded_by, original_name, stored_name, mime_type, file_size)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        msgResult.insertId,
        bookingId,
        req.user.id,
        safeOriginalName,
        file.filename,
        file.mimetype,
        file.size,
      ]
    );

    const [msgRows] = await connection.query(
      `SELECT
         m.id, m.booking_id, m.sender_id, m.message, m.is_read, m.created_at,
         u.name AS sender_name, u.role AS sender_role
       FROM chat_messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.id = ?`,
      [msgResult.insertId]
    );

    const [attRows] = await connection.query(
      `SELECT id, message_id, original_name, mime_type, file_size, created_at
       FROM chat_attachments WHERE id = ?`,
      [attResult.insertId]
    );

    await connection.commit();
    committed = true;

    const payload = {
      id: msgRows[0].id,
      booking_id: msgRows[0].booking_id,
      sender_id: msgRows[0].sender_id,
      sender_name: msgRows[0].sender_name,
      sender_role: msgRows[0].sender_role,
      message: msgRows[0].message,
      is_read: Boolean(msgRows[0].is_read),
      created_at: msgRows[0].created_at,
      attachments: [formatAttachment(bookingId, attRows[0])],
    };

    emitChatMessage(bookingId, payload);

    return sendSuccess(res, 'Image shared successfully.', { message: payload }, 201);
  } catch (err) {
    if (connection && !committed) {
      try {
        await connection.rollback();
      } catch {
        // ignore rollback error
      }
    }
    if (!committed) {
      await safeUnlink(file.path);
    }
    next(err);
  } finally {
    if (connection) connection.release();
  }
};

/**
 * GET /api/v1/chat/:bookingId/attachments/:attachmentId
 * Authenticated attachment download/preview endpoint — NEVER publicly accessible.
 */
export const getChatAttachment = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const attachmentId = Number(req.params.attachmentId);

    const booking = await fetchBookingForChat(bookingId);
    const access = evaluateChatAccess(booking, req.user.id);

    if (!access.allowed) {
      return sendError(res, access.message, access.statusCode);
    }

    const [rows] = await pool.query(
      `SELECT id, booking_id, original_name, stored_name, mime_type, file_size
       FROM chat_attachments
       WHERE id = ? AND booking_id = ?`,
      [attachmentId, bookingId]
    );

    if (rows.length === 0) {
      return sendError(res, 'Attachment not found.', 404);
    }

    const att = rows[0];
    const resolvedPath = path.resolve(CHAT_UPLOAD_DIR, path.basename(att.stored_name));

    // Guard against path traversal
    if (!resolvedPath.startsWith(CHAT_UPLOAD_DIR + path.sep)) {
      return sendError(res, 'Invalid attachment path.', 400);
    }

    try {
      await fsp.access(resolvedPath);
    } catch {
      return sendError(res, 'Attachment file is no longer available.', 404);
    }

    res.setHeader('Content-Type', att.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${sanitizeHeaderFilename(att.original_name)}"`
    );

    return res.sendFile(resolvedPath);
  } catch (err) {
    next(err);
  }
};
