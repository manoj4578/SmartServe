import crypto from 'crypto';
import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  REWARD_RULES,
  getCustomerBalance,
  calculateBookingEarnPoints,
  calculateMaxRedeemable,
  isRepeatRelationship,
  computeWarranty,
  refundRedeemedPointsIfAny,
} from '../utils/rewards.js';

const REJECTED_MARKER = 'Rejected by provider';
const COMPLETION_REQUEST_MARKER = 'Completion requested by provider';
const CUSTOMER_CANCEL_MARKER = 'Cancelled by customer';

const generateBookingRef = () =>
  `SS${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

const normalizeTime = (timeStr) => {
  const trimmed = String(timeStr || '').trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  return null;
};

const isPastDateTime = (dateStr, timeStr) => {
  const target = new Date(`${dateStr}T${timeStr}`);
  if (Number.isNaN(target.getTime())) return true;
  // Allow same-day bookings slightly in the future (compare date >= today or timestamp > now - 5m)
  return target.getTime() < Date.now() - 5 * 60 * 1000;
};

const deriveDisplayMeta = (booking, historyRows = []) => {
  const isRejected =
    booking.status === 'cancelled' &&
    historyRows.some(
      (h) => h.status === 'cancelled' && String(h.note || '').startsWith(REJECTED_MARKER)
    );

  const completionRequested =
    booking.status === 'in_progress' &&
    historyRows.some(
      (h) => h.status === 'in_progress' && String(h.note || '').startsWith(COMPLETION_REQUEST_MARKER)
    );

  let displayStatus = booking.status;
  if (isRejected) displayStatus = 'rejected';
  else if (completionRequested) displayStatus = 'completion_requested';

  return {
    is_rejected: isRejected,
    completion_requested: completionRequested,
    display_status: displayStatus,
  };
};

// Fetch derived flags, reward totals, repeat status & warranty in batch queries (no N+1)
const attachDerivedFlags = async (bookings) => {
  if (!bookings.length) return [];
  const ids = bookings.map((b) => b.id);

  const [[historyRows], [rewardRows], [repeatRows]] = await Promise.all([
    pool.query(
      `SELECT booking_id, status, note, created_at
       FROM booking_status_history
       WHERE booking_id IN (?)`,
      [ids]
    ),
    pool.query(
      `SELECT booking_id, tx_type, points
       FROM reward_transactions
       WHERE booking_id IN (?)`,
      [ids]
    ),
    pool.query(
      `SELECT b.id,
              EXISTS(
                SELECT 1 FROM bookings prev
                WHERE prev.customer_id = b.customer_id
                  AND prev.provider_id = b.provider_id
                  AND prev.status = 'completed'
                  AND prev.id <> b.id
                  AND (prev.created_at < b.created_at OR (prev.created_at = b.created_at AND prev.id < b.id))
              ) AS is_repeat
       FROM bookings b
       WHERE b.id IN (?)`,
      [ids]
    ),
  ]);

  const historyByBooking = new Map();
  for (const h of historyRows) {
    if (!historyByBooking.has(h.booking_id)) {
      historyByBooking.set(h.booking_id, []);
    }
    historyByBooking.get(h.booking_id).push(h);
  }

  const rewardsByBooking = new Map();
  for (const r of rewardRows) {
    if (!rewardsByBooking.has(r.booking_id)) {
      rewardsByBooking.set(r.booking_id, { discount: 0, earned: 0, refunded: 0, hasRepeatBonus: false });
    }
    const entry = rewardsByBooking.get(r.booking_id);
    const pts = Number(r.points) || 0;
    if (r.tx_type === 'redeem') entry.discount += Math.abs(pts);
    else if (r.tx_type === 'cancel_refund') entry.refunded += pts;
    else if (['booking_earn', 'repeat_bonus', 'review_earn'].includes(r.tx_type)) {
      entry.earned += pts;
      if (r.tx_type === 'repeat_bonus') entry.hasRepeatBonus = true;
    }
  }

  const repeatByBooking = new Map();
  for (const row of repeatRows) {
    repeatByBooking.set(row.id, Boolean(row.is_repeat));
  }

  return bookings.map((b) => {
    const hRows = historyByBooking.get(b.id) || [];
    const rw = rewardsByBooking.get(b.id) || { discount: 0, earned: 0, refunded: 0, hasRepeatBonus: false };
    const isRepeat = Boolean(repeatByBooking.get(b.id)) || rw.hasRepeatBonus;
    const totalAmount = Number(b.total_amount);
    const warranty = computeWarranty(b.status, hRows, b.updated_at);

    return {
      ...b,
      total_amount: totalAmount,
      subtotal: Number((totalAmount + rw.discount).toFixed(2)),
      discount_applied: rw.discount,
      points_earned: rw.earned,
      points_refunded: rw.refunded,
      is_repeat_booking: isRepeat,
      platform_fee_pct: isRepeat ? REWARD_RULES.REPEAT_FEE_PCT : REWARD_RULES.STANDARD_FEE_PCT,
      ...warranty,
      ...deriveDisplayMeta(b, hRows),
    };
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. POST /api/v1/bookings — Customer creates a new booking
// ─────────────────────────────────────────────────────────────────────────────
export const createBooking = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const customerId = req.user.id;
    const {
      providerId,
      serviceId,
      addressId,
      scheduledDate,
      scheduledTime,
      problemDescription = '',
      redeemPoints = 0,
    } = req.body;

    const requestedRedeem = Math.max(0, Math.floor(Number(redeemPoints) || 0));

    const normalizedTime = normalizeTime(scheduledTime);
    if (!normalizedTime) {
      return sendError(res, 'Scheduled time must be in HH:MM or HH:MM:SS format.', 400);
    }

    if (isPastDateTime(scheduledDate, normalizedTime)) {
      return sendError(res, 'Please select a valid future date and time.', 400);
    }

    await connection.beginTransaction();

    // 1. Verify provider is approved & active, service is active, AND provider offers service.
    //    Resolve authoritative server-side price (COALESCE custom_price, base_price).
    //    FK rule: provider_services.provider_id -> provider_profiles.id
    const [offerRows] = await connection.query(
      `SELECT
         pp.id AS provider_profile_id,
         pp.user_id AS provider_user_id,
         pp.is_available,
         u.name AS provider_name,
         s.id AS service_id,
         s.name AS service_name,
         COALESCE(ps.custom_price, s.base_price) AS resolved_price
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       JOIN provider_services ps ON ps.provider_id = pp.id AND ps.is_active = TRUE
       JOIN services s ON s.id = ps.service_id AND s.is_active = TRUE
       JOIN service_categories sc ON sc.id = s.category_id AND sc.is_active = TRUE
       WHERE pp.user_id = ?
         AND pp.approval_status = 'approved'
         AND u.is_active = TRUE
         AND s.id = ?
       LIMIT 1`,
      [Number(providerId), Number(serviceId)]
    );

    if (offerRows.length === 0) {
      await connection.rollback();
      return sendError(
        res,
        'Selected provider is unavailable, unapproved, or does not offer this service.',
        400
      );
    }

    const offer = offerRows[0];

    // 2. Verify selected address belongs strictly to logged-in customer
    const [addressRows] = await connection.query(
      `SELECT id, label, address_line, city, state, pincode
       FROM addresses
       WHERE id = ? AND user_id = ?
       LIMIT 1`,
      [Number(addressId), customerId]
    );

    if (addressRows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Selected address was not found in your account.', 404);
    }

    const addr = addressRows[0];
    const addressSnapshot = [
      addr.label ? `${addr.label}: ${addr.address_line}` : addr.address_line,
      addr.city,
      addr.state,
      addr.pincode,
    ]
      .filter(Boolean)
      .join(', ');

    const bookingReference = generateBookingRef();
    const subtotal = Number(offer.resolved_price);

    // 3. Server-side reward redemption guard (lock customer user row against double-spend race)
    let appliedDiscount = 0;
    if (requestedRedeem > 0) {
      await connection.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [customerId]);
      const availableBalance = await getCustomerBalance(customerId, connection);
      const maxRedeem = calculateMaxRedeemable(subtotal, availableBalance);

      if (availableBalance < REWARD_RULES.MIN_REDEEM_BALANCE) {
        await connection.rollback();
        return sendError(
          res,
          `Minimum ${REWARD_RULES.MIN_REDEEM_BALANCE} SmartServe points required to redeem (current balance: ${availableBalance}).`,
          400
        );
      }
      if (subtotal < REWARD_RULES.MIN_REDEEM_BOOKING) {
        await connection.rollback();
        return sendError(
          res,
          `Points can only be redeemed on bookings of ₹${REWARD_RULES.MIN_REDEEM_BOOKING} or more.`,
          400
        );
      }
      if (requestedRedeem > maxRedeem) {
        await connection.rollback();
        return sendError(
          res,
          `Maximum redeemable points for this booking is ${maxRedeem} pts (${Math.round(REWARD_RULES.MAX_REDEEM_PCT * 100)}% up to ₹${REWARD_RULES.MAX_REDEEM_CAP}).`,
          400
        );
      }
      appliedDiscount = requestedRedeem;
    }

    const totalAmount = Math.max(0, subtotal - appliedDiscount).toFixed(2);
    const isRepeatBooking = await isRepeatRelationship(customerId, offer.provider_user_id, null, connection);
    const platformFeePct = isRepeatBooking ? REWARD_RULES.REPEAT_FEE_PCT : REWARD_RULES.STANDARD_FEE_PCT;

    // 4. Insert booking — FK rule: bookings.provider_id -> users.id
    const [insertRes] = await connection.query(
      `INSERT INTO bookings (
         booking_reference, customer_id, provider_id, service_id, address_id,
         address_snapshot, city_snapshot, scheduled_date, scheduled_time,
         total_amount, payment_status, status, problem_description
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?)`,
      [
        bookingReference,
        customerId,
        offer.provider_user_id,
        offer.service_id,
        addr.id,
        addressSnapshot,
        addr.city,
        scheduledDate,
        normalizedTime,
        totalAmount,
        problemDescription ? problemDescription.trim() : null,
      ]
    );

    const bookingId = insertRes.insertId;

    // 5. Record redeemed points atomically inside the same transaction
    if (appliedDiscount > 0) {
      await connection.query(
        `INSERT INTO reward_transactions (user_id, booking_id, tx_type, points, description)
         VALUES (?, ?, 'redeem', ?, ?)`,
        [
          customerId,
          bookingId,
          -appliedDiscount,
          `Redeemed ${appliedDiscount} pts on booking ${bookingReference}`,
        ]
      );
    }

    // 6. Record initial history entry
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'pending', ?, ?)`,
      [bookingId, customerId, 'Booking created by customer']
    );

    await connection.commit();

    return sendSuccess(
      res,
      'Booking created successfully!',
      {
        booking: {
          id: bookingId,
          booking_reference: bookingReference,
          customer_id: customerId,
          provider_id: offer.provider_user_id,
          provider_name: offer.provider_name,
          service_id: offer.service_id,
          service_name: offer.service_name,
          address_snapshot: addressSnapshot,
          city_snapshot: addr.city,
          scheduled_date: scheduledDate,
          scheduled_time: normalizedTime,
          subtotal: Number(subtotal.toFixed(2)),
          discount_applied: appliedDiscount,
          total_amount: Number(totalAmount),
          is_repeat_booking: isRepeatBooking,
          platform_fee_pct: platformFeePct,
          payment_status: 'pending',
          status: 'pending',
          display_status: 'pending',
          is_rejected: false,
          completion_requested: false,
          problem_description: problemDescription ? problemDescription.trim() : null,
        },
      },
      201
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. GET /api/v1/bookings/my — Logged-in customer's bookings
// ─────────────────────────────────────────────────────────────────────────────
export const getMyBookings = async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = `
      SELECT
        b.id, b.booking_reference, b.customer_id, b.provider_id, b.service_id, b.address_id,
        b.address_snapshot,
        b.city_snapshot, b.scheduled_date, b.scheduled_time,
        b.total_amount, b.payment_status, b.status, b.problem_description,
        b.created_at, b.updated_at,
        s.name AS service_name,
        sc.name AS category_name,
        prov.name AS provider_name,
        pp.city AS provider_city,
        pp.state AS provider_state
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      LEFT JOIN service_categories sc ON sc.id = s.category_id
      LEFT JOIN users prov ON prov.id = b.provider_id
      LEFT JOIN provider_profiles pp ON pp.user_id = b.provider_id
      WHERE b.customer_id = ?
    `;
    const params = [req.user.id];

    if (status) {
      query += ' AND b.status = ?';
      params.push(status);
    }

    query += ' ORDER BY b.created_at DESC';

    const [rows] = await pool.query(query, params);
    const bookings = await attachDerivedFlags(rows);

    return sendSuccess(res, 'Customer bookings retrieved successfully', {
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. GET /api/v1/bookings/provider — Logged-in provider's assigned bookings
// ─────────────────────────────────────────────────────────────────────────────
export const getProviderBookings = async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = `
      SELECT
        b.id, b.booking_reference, b.customer_id, b.provider_id, b.service_id, b.address_id,
        CASE
          WHEN b.status IN ('accepted', 'in_progress', 'completed') THEN b.address_snapshot
          ELSE CONCAT(b.city_snapshot, ' (approximate service area)')
        END AS address_snapshot,
        b.city_snapshot, b.scheduled_date, b.scheduled_time,
        b.total_amount, b.payment_status, b.status, b.problem_description,
        b.created_at, b.updated_at,
        s.name AS service_name,
        sc.name AS category_name,
        cust.name AS customer_name,
        CASE
          WHEN b.status IN ('accepted', 'in_progress') THEN cust.phone
          ELSE NULL
        END AS customer_phone
      FROM bookings b
      JOIN services s ON s.id = b.service_id
      LEFT JOIN service_categories sc ON sc.id = s.category_id
      JOIN users cust ON cust.id = b.customer_id
      WHERE b.provider_id = ?
    `;
    const params = [req.user.id];

    if (status) {
      query += ' AND b.status = ?';
      params.push(status);
    }

    query += ' ORDER BY b.created_at DESC';

    const [rows] = await pool.query(query, params);
    const bookings = await attachDerivedFlags(rows);

    return sendSuccess(res, 'Provider bookings retrieved successfully', {
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 4. GET /api/v1/bookings/:id — Booking details + history (strict ownership)
// ─────────────────────────────────────────────────────────────────────────────
export const getBookingById = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.id);
    const user = req.user;

    // 1. Fetch ONLY non-sensitive booking metadata first (strict DB-level privacy)
    const [rows] = await pool.query(
      `SELECT
         b.id, b.booking_reference, b.customer_id, b.provider_id, b.service_id, b.address_id,
         b.city_snapshot, b.scheduled_date, b.scheduled_time,
         b.total_amount, b.payment_status, b.status, b.problem_description,
         b.created_at, b.updated_at,
         s.name AS service_name,
         s.description AS service_description,
         sc.name AS category_name,
         cust.name AS customer_name,
         prov.name AS provider_name,
         pp.city AS provider_city,
         pp.state AS provider_state,
         pp.experience_years AS provider_experience
       FROM bookings b
       JOIN services s ON s.id = b.service_id
       LEFT JOIN service_categories sc ON sc.id = s.category_id
       JOIN users cust ON cust.id = b.customer_id
       LEFT JOIN users prov ON prov.id = b.provider_id
       LEFT JOIN provider_profiles pp ON pp.user_id = b.provider_id
       WHERE b.id = ?
       LIMIT 1`,
      [bookingId]
    );

    if (rows.length === 0) {
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    const isOwnerCustomer = user.role === 'customer' && booking.customer_id === user.id;
    const isAssignedProvider = user.role === 'provider' && booking.provider_id === user.id;
    const isAdmin = user.role === 'admin';

    if (!isOwnerCustomer && !isAssignedProvider && !isAdmin) {
      return sendError(res, 'Access denied. You cannot view this booking.', 403);
    }

    const [history] = await pool.query(
      `SELECT h.id, h.booking_id, h.status, h.changed_by, h.note, h.created_at,
              u.name AS changed_by_name, u.role AS changed_by_role
       FROM booking_status_history h
       JOIN users u ON u.id = h.changed_by
       WHERE h.booking_id = ?
       ORDER BY h.created_at ASC, h.id ASC`,
      [bookingId]
    );

    const meta = deriveDisplayMeta(booking, history);
    const warranty = computeWarranty(booking.status, history, booking.updated_at);

    // Fetch reward ledger entries & repeat status for this booking (single lightweight query each)
    const [rewardRows] = await pool.query(
      `SELECT id, tx_type, points, description, created_at
       FROM reward_transactions
       WHERE booking_id = ?
       ORDER BY created_at ASC, id ASC`,
      [bookingId]
    );

    let discountApplied = 0;
    let pointsEarned = 0;
    let pointsRefunded = 0;
    let hasRepeatBonus = false;
    for (const r of rewardRows) {
      const pts = Number(r.points) || 0;
      if (r.tx_type === 'redeem') discountApplied += Math.abs(pts);
      else if (r.tx_type === 'cancel_refund') pointsRefunded += pts;
      else if (['booking_earn', 'repeat_bonus', 'review_earn'].includes(r.tx_type)) {
        pointsEarned += pts;
        if (r.tx_type === 'repeat_bonus') hasRepeatBonus = true;
      }
    }

    const [repeatCheckRows] = await pool.query(
      `SELECT id FROM bookings
       WHERE customer_id = ? AND provider_id = ? AND status = 'completed' AND id <> ?
         AND (created_at < ? OR (created_at = ? AND id < ?))
       LIMIT 1`,
      [
        booking.customer_id,
        booking.provider_id,
        bookingId,
        booking.created_at,
        booking.created_at,
        bookingId,
      ]
    );
    const isRepeatBooking = repeatCheckRows.length > 0 || hasRepeatBonus;
    const platformFeePct = isRepeatBooking ? REWARD_RULES.REPEAT_FEE_PCT : REWARD_RULES.STANDARD_FEE_PCT;

    // 2. Step 11 status-based access matrix
    const isActiveSharing = ['accepted', 'in_progress'].includes(booking.status);
    const isHistoricalAddressAllowed = ['accepted', 'in_progress', 'completed'].includes(booking.status);

    const allowExactAddress =
      isOwnerCustomer || isAdmin || (isAssignedProvider && isHistoricalAddressAllowed);
    const allowCustomerPhone = isAdmin || (isAssignedProvider && isActiveSharing);
    const allowProviderPhone = isAdmin || (isOwnerCustomer && isActiveSharing);

    // 3. Query sensitive address snapshot / phone numbers ONLY when explicitly permitted
    let addressSnapshot = `${booking.city_snapshot} (approximate service area)`;
    let customerPhone = null;
    let providerPhone = null;

    if (allowExactAddress) {
      // Uses booking-time snapshot ONLY — later profile address edits never alter past bookings
      const [addrRows] = await pool.query(
        'SELECT address_snapshot FROM bookings WHERE id = ? LIMIT 1',
        [bookingId]
      );
      if (addrRows.length > 0) {
        addressSnapshot = addrRows[0].address_snapshot;
      }
    }

    if (allowCustomerPhone) {
      const [custRows] = await pool.query(
        'SELECT phone FROM users WHERE id = ? LIMIT 1',
        [booking.customer_id]
      );
      if (custRows.length > 0) {
        customerPhone = custRows[0].phone;
      }
    }

    if (allowProviderPhone && booking.provider_id) {
      const [provRows] = await pool.query(
        'SELECT phone FROM users WHERE id = ? LIMIT 1',
        [booking.provider_id]
      );
      if (provRows.length > 0) {
        providerPhone = provRows[0].phone;
      }
    }

    // Clear status-based privacy explanation for the UI
    let privacyMessage = null;
    if (!isAdmin) {
      if (booking.status === 'pending') {
        privacyMessage = isAssignedProvider
          ? 'Contact details and full service address will be available after you accept this booking.'
          : 'Provider contact details will be available after booking acceptance.';
      } else if (booking.status === 'completed') {
        privacyMessage = 'Contact details are restricted after booking completion.';
      } else if (booking.status === 'cancelled') {
        privacyMessage = meta.is_rejected
          ? 'Contact details and exact address are hidden for rejected bookings.'
          : 'Contact details and exact address are hidden for cancelled bookings.';
      }
    }

    const sanitized = {
      ...booking,
      total_amount: Number(booking.total_amount),
      subtotal: Number((Number(booking.total_amount) + discountApplied).toFixed(2)),
      discount_applied: discountApplied,
      points_earned: pointsEarned,
      points_refunded: pointsRefunded,
      is_repeat_booking: isRepeatBooking,
      platform_fee_pct: platformFeePct,
      ...warranty,
      reward_transactions: isOwnerCustomer || isAdmin ? rewardRows : [],
      address_snapshot: addressSnapshot,
      customer_phone: customerPhone,
      provider_phone: providerPhone,
      contact_access: {
        exact_address_visible: allowExactAddress,
        contact_visible: isAdmin || isActiveSharing,
        message: privacyMessage,
      },
      ...meta,
      status_history: history,
    };

    return sendSuccess(res, 'Booking details retrieved successfully', { booking: sanitized });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 5. PATCH /api/v1/bookings/:id/accept — Provider accepts pending booking
// ─────────────────────────────────────────────────────────────────────────────
export const acceptBooking = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const bookingId = Number(req.params.id);
    const providerId = req.user.id;
    const note = req.body?.note ? String(req.body.note).trim() : '';

    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, provider_id, status FROM bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    if (booking.provider_id !== providerId) {
      await connection.rollback();
      return sendError(res, 'Access denied. This booking is not assigned to you.', 403);
    }

    if (booking.status !== 'pending') {
      await connection.rollback();
      return sendError(res, `Cannot accept booking with status "${booking.status}".`, 409);
    }

    await connection.query(
      `UPDATE bookings SET status = 'accepted', updated_at = NOW() WHERE id = ?`,
      [bookingId]
    );

    const historyNote = note ? `Accepted by provider: ${note}` : 'Accepted by provider';
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'accepted', ?, ?)`,
      [bookingId, providerId, historyNote]
    );

    await connection.commit();
    return sendSuccess(res, 'Booking accepted successfully', {
      id: bookingId,
      status: 'accepted',
      display_status: 'accepted',
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 6. PATCH /api/v1/bookings/:id/reject — Provider rejects pending booking
//    Stored as status='cancelled' with 'Rejected by provider' in history
// ─────────────────────────────────────────────────────────────────────────────
export const rejectBooking = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const bookingId = Number(req.params.id);
    const providerId = req.user.id;
    const reason = req.body?.reason ? String(req.body.reason).trim() : '';

    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, provider_id, status FROM bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    if (booking.provider_id !== providerId) {
      await connection.rollback();
      return sendError(res, 'Access denied. This booking is not assigned to you.', 403);
    }

    if (booking.status !== 'pending') {
      await connection.rollback();
      return sendError(res, `Cannot reject booking with status "${booking.status}".`, 409);
    }

    await connection.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = ?`,
      [bookingId]
    );

    const historyNote = reason ? `${REJECTED_MARKER}: ${reason}` : REJECTED_MARKER;
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'cancelled', ?, ?)`,
      [bookingId, providerId, historyNote]
    );

    const pointsRefunded = await refundRedeemedPointsIfAny(connection, bookingId, 'Rejected by provider');

    await connection.commit();
    return sendSuccess(res, 'Booking rejected', {
      id: bookingId,
      status: 'cancelled',
      display_status: 'rejected',
      is_rejected: true,
      points_refunded: pointsRefunded,
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 7. PATCH /api/v1/bookings/:id/status — Provider updates accepted -> in_progress
// ─────────────────────────────────────────────────────────────────────────────
export const updateBookingStatus = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const bookingId = Number(req.params.id);
    const providerId = req.user.id;
    const { status: nextStatus, note = '' } = req.body;

    // Only accepted -> in_progress is permitted here; completion requires customer confirmation
    if (nextStatus !== 'in_progress') {
      return sendError(
        res,
        'Only transitioning to "in_progress" is allowed via this endpoint. Use accept, reject, request-completion, confirm-completion, or cancel endpoints.',
        400
      );
    }

    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, provider_id, status FROM bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    if (booking.provider_id !== providerId) {
      await connection.rollback();
      return sendError(res, 'Access denied. This booking is not assigned to you.', 403);
    }

    if (booking.status !== 'accepted') {
      await connection.rollback();
      return sendError(
        res,
        `Invalid transition: cannot move from "${booking.status}" to "in_progress".`,
        409
      );
    }

    await connection.query(
      `UPDATE bookings SET status = 'in_progress', updated_at = NOW() WHERE id = ?`,
      [bookingId]
    );

    const historyNote = note.trim() ? `Service started: ${note.trim()}` : 'Service started by provider';
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'in_progress', ?, ?)`,
      [bookingId, providerId, historyNote]
    );

    await connection.commit();
    return sendSuccess(res, 'Booking marked as in progress', {
      id: bookingId,
      status: 'in_progress',
      display_status: 'in_progress',
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 8. POST /api/v1/bookings/:id/request-completion
//    Provider keeps status='in_progress' and records completion request in history
// ─────────────────────────────────────────────────────────────────────────────
export const requestCompletion = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const bookingId = Number(req.params.id);
    const providerId = req.user.id;
    const note = req.body?.note ? String(req.body.note).trim() : '';

    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, provider_id, status FROM bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    if (booking.provider_id !== providerId) {
      await connection.rollback();
      return sendError(res, 'Access denied. This booking is not assigned to you.', 403);
    }

    if (booking.status !== 'in_progress') {
      await connection.rollback();
      return sendError(
        res,
        `Completion can only be requested when booking is "in_progress" (current: "${booking.status}").`,
        409
      );
    }

    const [existingReq] = await connection.query(
      `SELECT id FROM booking_status_history
       WHERE booking_id = ? AND status = 'in_progress' AND note LIKE ?
       LIMIT 1`,
      [bookingId, `${COMPLETION_REQUEST_MARKER}%`]
    );

    if (existingReq.length > 0) {
      await connection.rollback();
      return sendError(res, 'Completion has already been requested for this booking.', 409);
    }

    const historyNote = note ? `${COMPLETION_REQUEST_MARKER}: ${note}` : COMPLETION_REQUEST_MARKER;
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'in_progress', ?, ?)`,
      [bookingId, providerId, historyNote]
    );

    await connection.query('UPDATE bookings SET updated_at = NOW() WHERE id = ?', [bookingId]);

    await connection.commit();
    return sendSuccess(res, 'Completion requested. Waiting for customer confirmation.', {
      id: bookingId,
      status: 'in_progress',
      display_status: 'completion_requested',
      completion_requested: true,
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 9. POST /api/v1/bookings/:id/confirm-completion
//    Only customer confirmation moves completion-requested booking to 'completed'
// ─────────────────────────────────────────────────────────────────────────────
export const confirmCompletion = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const bookingId = Number(req.params.id);
    const customerId = req.user.id;
    const note = req.body?.note ? String(req.body.note).trim() : '';

    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, booking_reference, customer_id, provider_id, total_amount, status FROM bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    if (booking.customer_id !== customerId) {
      await connection.rollback();
      return sendError(res, 'Access denied. Only the booking customer can confirm completion.', 403);
    }

    if (booking.status !== 'in_progress') {
      await connection.rollback();
      return sendError(
        res,
        `Cannot confirm completion when booking status is "${booking.status}".`,
        409
      );
    }

    const [reqRows] = await connection.query(
      `SELECT id FROM booking_status_history
       WHERE booking_id = ? AND status = 'in_progress' AND note LIKE ?
       LIMIT 1`,
      [bookingId, `${COMPLETION_REQUEST_MARKER}%`]
    );

    if (reqRows.length === 0) {
      await connection.rollback();
      return sendError(
        res,
        'The service provider has not requested completion yet.',
        409
      );
    }

    await connection.query(
      `UPDATE bookings SET status = 'completed', updated_at = NOW() WHERE id = ?`,
      [bookingId]
    );

    const historyNote = note ? `Completion confirmed by customer: ${note}` : 'Completion confirmed by customer';
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'completed', ?, ?)`,
      [bookingId, customerId, historyNote]
    );

    // Award sustainable booking completion points (5% of cash payable, min 5 for >=100, cap 50)
    let bookingEarnPts = 0;
    let repeatBonusPts = 0;
    const baseEarn = calculateBookingEarnPoints(booking.total_amount);
    if (baseEarn > 0) {
      const [earnRes] = await connection.query(
        `INSERT IGNORE INTO reward_transactions (user_id, booking_id, tx_type, points, description)
         VALUES (?, ?, 'booking_earn', ?, ?)`,
        [
          customerId,
          bookingId,
          baseEarn,
          `5% reward for completing booking ${booking.booking_reference}`,
        ]
      );
      if (earnRes.affectedRows > 0) bookingEarnPts = baseEarn;
    }

    // Award repeat-booking bonus when customer previously completed a job with this provider
    const isRepeat = await isRepeatRelationship(customerId, booking.provider_id, bookingId, connection);
    if (isRepeat) {
      const [repRes] = await connection.query(
        `INSERT IGNORE INTO reward_transactions (user_id, booking_id, tx_type, points, description)
         VALUES (?, ?, 'repeat_bonus', ?, ?)`,
        [
          customerId,
          bookingId,
          REWARD_RULES.REPEAT_BONUS_PTS,
          `Repeat booking bonus on ${booking.booking_reference}`,
        ]
      );
      if (repRes.affectedRows > 0) repeatBonusPts = REWARD_RULES.REPEAT_BONUS_PTS;
    }

    const warrantyUntil = new Date(
      Date.now() + REWARD_RULES.WARRANTY_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    await connection.commit();
    return sendSuccess(res, 'Booking marked as completed!', {
      id: bookingId,
      status: 'completed',
      display_status: 'completed',
      points_earned: bookingEarnPts + repeatBonusPts,
      booking_earn_points: bookingEarnPts,
      repeat_bonus_awarded: repeatBonusPts,
      is_repeat_booking: isRepeat,
      warranty_until: warrantyUntil,
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// 10. PATCH /api/v1/bookings/:id/cancel — Customer cancels eligible booking
//     Permitted stages: 'pending' or 'accepted'
// ─────────────────────────────────────────────────────────────────────────────
export const cancelBooking = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const bookingId = Number(req.params.id);
    const customerId = req.user.id;
    const reason = req.body?.reason ? String(req.body.reason).trim() : '';

    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT id, booking_reference, customer_id, provider_id, total_amount, status FROM bookings WHERE id = ? FOR UPDATE',
      [bookingId]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = rows[0];
    if (booking.customer_id !== customerId) {
      await connection.rollback();
      return sendError(res, 'Access denied. Only the booking customer can cancel this booking.', 403);
    }

    if (!['pending', 'accepted'].includes(booking.status)) {
      await connection.rollback();
      return sendError(
        res,
        `Cannot cancel booking once status is "${booking.status}".`,
        409
      );
    }

    await connection.query(
      `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = ?`,
      [bookingId]
    );

    const historyNote = reason ? `${CUSTOMER_CANCEL_MARKER}: ${reason}` : CUSTOMER_CANCEL_MARKER;
    await connection.query(
      `INSERT INTO booking_status_history (booking_id, status, changed_by, note)
       VALUES (?, 'cancelled', ?, ?)`,
      [bookingId, customerId, historyNote]
    );

    const pointsRefunded = await refundRedeemedPointsIfAny(connection, bookingId, 'Cancelled by customer');

    await connection.commit();
    return sendSuccess(res, 'Booking cancelled successfully', {
      id: bookingId,
      status: 'cancelled',
      display_status: 'cancelled',
      is_rejected: false,
      points_refunded: pointsRefunded,
    });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
};
