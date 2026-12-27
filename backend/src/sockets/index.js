import { Server } from 'socket.io';
import { verifyJwtToken } from '../utils/token.js';
import { env } from '../config/environment.js';
import { corsOriginHandler } from '../utils/cors.js';
import pool from '../config/db.js';

let ioInstance = null;

const CHAT_VIEW_STATUSES = new Set(['accepted', 'in_progress', 'completed']);

/**
 * Verify that an authenticated user is a booking participant and chat is unlocked
 * (accepted, in_progress, completed, or previously accepted before cancellation).
 */
export const verifyBookingChatParticipant = async (bookingId, userId) => {
  const numericId = Number(bookingId);
  if (!Number.isInteger(numericId) || numericId <= 0 || !userId) {
    return { allowed: false, reason: 'Invalid booking ID.' };
  }

  const [rows] = await pool.query(
    `SELECT
       b.id,
       b.customer_id,
       b.provider_id,
       b.status,
       EXISTS (
         SELECT 1 FROM booking_status_history h
         WHERE h.booking_id = b.id AND h.status = 'accepted'
       ) AS was_accepted
     FROM bookings b
     WHERE b.id = ?`,
    [numericId]
  );

  if (rows.length === 0) {
    return { allowed: false, reason: 'Booking not found.' };
  }

  const booking = rows[0];
  const isParticipant =
    Number(booking.customer_id) === Number(userId) ||
    (booking.provider_id !== null && Number(booking.provider_id) === Number(userId));

  if (!isParticipant) {
    return { allowed: false, reason: 'You are not authorized to access this booking chat.' };
  }

  const canView =
    CHAT_VIEW_STATUSES.has(booking.status) ||
    (booking.status === 'cancelled' && Boolean(booking.was_accepted));

  if (!canView) {
    return {
      allowed: false,
      reason: 'Chat becomes available only after the provider accepts the booking.',
    };
  }

  return { allowed: true, booking };
};

/**
 * Initialize Socket.IO with CORS and JWT authentication
 * @param {import('http').Server} httpServer
 */
export const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOriginHandler,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
  });

  // Socket Authentication Middleware
  ioInstance.use(async (socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(' ')[1];

    if (!token) {
      // Allow anonymous socket for general public health pings only;
      // booking rooms and chat events strictly require socket.user.
      return next();
    }

    try {
      const decoded = verifyJwtToken(token);
      const [rows] = await pool.query(
        'SELECT id, name, email, role, is_active FROM users WHERE id = ?',
        [decoded.id]
      );

      if (rows.length > 0 && rows[0].is_active) {
        socket.user = {
          id: rows[0].id,
          name: rows[0].name,
          email: rows[0].email,
          role: rows[0].role,
        };
      }
    } catch (err) {
      console.warn(`[SOCKET] Authentication warning: ${err.message}`);
    }

    return next();
  });

  ioInstance.on('connection', (socket) => {
    console.log(
      `[SOCKET] Client connected: ${socket.id} (User: ${socket.user?.email || 'Guest'})`
    );

    // Join user-specific and role-specific rooms
    if (socket.user) {
      const { id, role } = socket.user;
      socket.join(`user:${id}`);
      socket.join(`role:${role}`);
      console.log(`[SOCKET] Socket ${socket.id} joined rooms: user:${id}, role:${role}`);
    }

    // Join a specific booking chat room (strictly authenticated + participant check)
    socket.on('join_booking_room', async (bookingId, ack) => {
      const respond = (payload) => {
        if (typeof ack === 'function') ack(payload);
      };

      if (!socket.user?.id) {
        const payload = {
          ok: false,
          bookingId,
          message: 'Authentication required to join booking chat.',
        };
        socket.emit('chat_error', payload);
        return respond(payload);
      }

      try {
        const check = await verifyBookingChatParticipant(bookingId, socket.user.id);
        if (!check.allowed) {
          const payload = { ok: false, bookingId, message: check.reason };
          socket.emit('chat_error', payload);
          return respond(payload);
        }

        const room = `booking:${Number(bookingId)}`;
        socket.join(room);
        socket.data.authorizedRooms = socket.data.authorizedRooms || new Set();
        socket.data.authorizedRooms.add(room);

        console.log(`[SOCKET] Socket ${socket.id} (${socket.user.email}) joined ${room}`);
        const payload = { ok: true, bookingId: Number(bookingId), room };
        socket.emit('joined_booking_room', payload);
        return respond(payload);
      } catch (err) {
        console.error('[SOCKET] Error verifying booking room access:', err.message);
        const payload = { ok: false, bookingId, message: 'Failed to verify booking chat access.' };
        socket.emit('chat_error', payload);
        return respond(payload);
      }
    });

    // Leave a booking room
    socket.on('leave_booking_room', (bookingId) => {
      const numericId = Number(bookingId);
      if (!Number.isInteger(numericId) || numericId <= 0) return;
      const room = `booking:${numericId}`;
      socket.leave(room);
      if (socket.data.authorizedRooms) {
        socket.data.authorizedRooms.delete(room);
      }
      console.log(`[SOCKET] Socket ${socket.id} left ${room}`);
    });

    // Optional lightweight typing indicators scoped to authorized rooms only
    socket.on('typing_start', ({ bookingId } = {}) => {
      const room = `booking:${Number(bookingId)}`;
      if (!socket.user?.id || !socket.data.authorizedRooms?.has(room)) return;
      socket.to(room).emit('user_typing', {
        bookingId: Number(bookingId),
        userId: socket.user.id,
        name: socket.user.name,
        isTyping: true,
      });
    });

    socket.on('typing_stop', ({ bookingId } = {}) => {
      const room = `booking:${Number(bookingId)}`;
      if (!socket.user?.id || !socket.data.authorizedRooms?.has(room)) return;
      socket.to(room).emit('user_typing', {
        bookingId: Number(bookingId),
        userId: socket.user.id,
        name: socket.user.name,
        isTyping: false,
      });
    });

    // Handle incoming client message/status ping
    socket.on('client_ping', (data) => {
      socket.emit('server_pong', {
        timestamp: new Date().toISOString(),
        received: data,
      });
    });

    socket.on('disconnect', (reason) => {
      console.log(`[SOCKET] Client disconnected: ${socket.id} (${reason})`);
    });
  });

  return ioInstance;
};

/**
 * Access the active Socket.IO server instance
 */
export const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.io has not been initialized. Call initSocket first.');
  }
  return ioInstance;
};
