import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import { evaluateAndFlagReview } from '../utils/reviewDetection.js';
import { REWARD_RULES } from '../utils/rewards.js';

/**
 * Check review eligibility & existing review for a booking.
 * IMPORTANT: ratings.customer_id, ratings.provider_id, and bookings.provider_id all reference users.id.
 */
const fetchBookingReviewState = async (bookingId, executor = pool) => {
  const [rows] = await executor.query(
    `SELECT
       b.id,
       b.booking_reference,
       b.customer_id,
       b.provider_id,
       b.status,
       s.name AS service_name,
       p.name AS provider_name
     FROM bookings b
     JOIN services s ON s.id = b.service_id
     LEFT JOIN users p ON p.id = b.provider_id
     WHERE b.id = ?`,
    [bookingId]
  );

  if (rows.length === 0) return { booking: null, existingReview: null };

  const [reviewRows] = await executor.query(
    `SELECT r.id, r.booking_id, r.rating, r.comment, r.created_at,
            u.name AS provider_name, s.name AS service_name, b.booking_reference
     FROM ratings r
     JOIN bookings b ON b.id = r.booking_id
     JOIN services s ON s.id = b.service_id
     JOIN users u ON u.id = r.provider_id
     WHERE r.booking_id = ?
     LIMIT 1`,
    [bookingId]
  );

  return {
    booking: rows[0],
    existingReview: reviewRows[0] || null,
  };
};

/**
 * POST /api/v1/ratings
 * Customer submits a 1-5 star rating and optional comment for a completed booking.
 * Ignores any untrusted customer_id / provider_id in request body.
 */
export const createRating = async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const customerId = req.user.id;
    const bookingId = Number(req.body.bookingId);
    const rating = Number(req.body.rating);
    const rawComment = req.body.comment;
    const comment =
      typeof rawComment === 'string' && rawComment.trim().length > 0
        ? rawComment.trim()
        : null;

    await connection.beginTransaction();

    // Lock booking row to prevent concurrent duplicate submissions
    const [bookingRows] = await connection.query(
      `SELECT id, customer_id, provider_id, status
       FROM bookings
       WHERE id = ?
       FOR UPDATE`,
      [bookingId]
    );

    if (bookingRows.length === 0) {
      await connection.rollback();
      return sendError(res, 'Booking not found.', 404);
    }

    const booking = bookingRows[0];

    if (Number(booking.customer_id) !== Number(customerId)) {
      await connection.rollback();
      return sendError(res, 'Access denied. Only the customer who owns this booking can submit a review.', 403);
    }

    if (!booking.provider_id) {
      await connection.rollback();
      return sendError(res, 'This booking has no assigned service provider to review.', 400);
    }

    if (Number(booking.provider_id) === Number(customerId)) {
      await connection.rollback();
      return sendError(res, 'You cannot rate yourself.', 403);
    }

    if (booking.status !== 'completed') {
      await connection.rollback();
      return sendError(
        res,
        `Only completed bookings can be reviewed (current status: "${booking.status}").`,
        400
      );
    }

    // Check existing review inside transaction (UNIQUE constraint on booking_id also guards DB)
    const [existing] = await connection.query(
      'SELECT id FROM ratings WHERE booking_id = ? LIMIT 1',
      [bookingId]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return sendError(res, 'You have already submitted a review for this booking.', 409);
    }

    const [insertRes] = await connection.query(
      `INSERT INTO ratings (booking_id, customer_id, provider_id, rating, comment)
       VALUES (?, ?, ?, ?, ?)`,
      [bookingId, customerId, booking.provider_id, rating, comment]
    );

    const [savedRows] = await connection.query(
      `SELECT r.id, r.booking_id, r.rating, r.comment, r.created_at,
              b.booking_reference, s.name AS service_name, u.name AS provider_name
       FROM ratings r
       JOIN bookings b ON b.id = r.booking_id
       JOIN services s ON s.id = b.service_id
       JOIN users u ON u.id = r.provider_id
       WHERE r.id = ?`,
      [insertRes.insertId]
    );

    await connection.commit();

    // Run rule-based suspicious review detection AFTER commit so normal submission never fails
    let reviewBonusAwarded = 0;
    let reviewBonusNote = null;
    try {
      await evaluateAndFlagReview(insertRes.insertId);

      // Award +10 pts ONLY when the review has zero open suspicious-review flags (anti-farming)
      const [flagRows] = await pool.query(
        `SELECT COUNT(*) AS open_flags
         FROM review_flags
         WHERE rating_id = ? AND status = 'open'`,
        [insertRes.insertId]
      );
      const openFlags = Number(flagRows[0]?.open_flags) || 0;

      if (openFlags === 0) {
        const [rewRes] = await pool.query(
          `INSERT IGNORE INTO reward_transactions (user_id, booking_id, tx_type, points, description)
           VALUES (?, ?, 'review_earn', ?, ?)`,
          [
            customerId,
            bookingId,
            REWARD_RULES.REVIEW_BONUS_PTS,
            `Verified review bonus for booking ${savedRows[0]?.booking_reference || `#${bookingId}`}`,
          ]
        );
        if (rewRes.affectedRows > 0) {
          reviewBonusAwarded = REWARD_RULES.REVIEW_BONUS_PTS;
          reviewBonusNote = `+${reviewBonusAwarded} SmartServe reward points earned!`;
        }
      } else {
        reviewBonusNote = 'Review saved. Reward points are held while the review is under routine check.';
      }
    } catch (detectErr) {
      console.warn('[REVIEW DETECTION] Evaluation warning:', detectErr.message);
    }

    return sendSuccess(
      res,
      'Thank you! Your rating and review have been submitted.',
      {
        review: savedRows[0],
        review_bonus_awarded: reviewBonusAwarded,
        review_bonus_note: reviewBonusNote,
      },
      201
    );
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return sendError(res, 'You have already submitted a review for this booking.', 409);
    }
    next(err);
  } finally {
    connection.release();
  }
};

/**
 * GET /api/v1/ratings/booking/:bookingId/eligibility
 * Checks whether the logged-in customer can review a specific booking.
 */
export const getBookingReviewEligibility = async (req, res, next) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const { booking, existingReview } = await fetchBookingReviewState(bookingId);

    if (!booking) {
      return sendError(res, 'Booking not found.', 404);
    }

    if (Number(booking.customer_id) !== Number(req.user.id)) {
      return sendError(res, 'Access denied. You cannot check review eligibility for this booking.', 403);
    }

    if (existingReview) {
      return sendSuccess(res, 'Review already submitted for this booking.', {
        booking_id: booking.id,
        eligible: false,
        reason: 'You have already submitted a review for this booking.',
        existing_review: existingReview,
      });
    }

    if (!booking.provider_id) {
      return sendSuccess(res, 'Booking cannot be reviewed.', {
        booking_id: booking.id,
        eligible: false,
        reason: 'No service provider is assigned to this booking.',
        existing_review: null,
      });
    }

    if (booking.status !== 'completed') {
      return sendSuccess(res, 'Booking is not yet eligible for review.', {
        booking_id: booking.id,
        eligible: false,
        reason: 'Reviews can only be submitted after the booking is completed.',
        existing_review: null,
      });
    }

    return sendSuccess(res, 'Booking is eligible for review.', {
      booking_id: booking.id,
      eligible: true,
      reason: null,
      existing_review: null,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/ratings/my
 * Retrieves all reviews submitted by the logged-in customer.
 */
export const getMyReviews = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         r.id,
         r.booking_id,
         r.rating,
         r.comment,
         r.created_at,
         b.booking_reference,
         s.name AS service_name,
         p.id AS provider_id,
         p.name AS provider_name
       FROM ratings r
       JOIN bookings b ON b.id = r.booking_id
       JOIN services s ON s.id = b.service_id
       JOIN users p ON p.id = r.provider_id
       WHERE r.customer_id = ?
       ORDER BY r.created_at DESC, r.id DESC`,
      [req.user.id]
    );

    return sendSuccess(res, 'Customer reviews retrieved successfully.', {
      count: rows.length,
      reviews: rows,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/ratings/provider/:providerId
 * Public endpoint returning dynamic SQL rating summary, 1-5 distribution, and written reviews
 * for an approved, active provider. Hides all private customer info.
 */
export const getProviderReviews = async (req, res, next) => {
  try {
    const providerUserId = Number(req.params.providerId);

    // Ensure provider is approved & active (matches public profile visibility rule)
    const [provRows] = await pool.query(
      `SELECT pp.user_id, u.name
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       WHERE pp.user_id = ? AND pp.approval_status = 'approved' AND u.is_active = TRUE
       LIMIT 1`,
      [providerUserId]
    );

    if (provRows.length === 0) {
      return sendError(res, 'Provider not found or not yet approved.', 404);
    }

    // Dynamic SQL aggregate for average rating & 1–5 star distribution
    const [aggRows] = await pool.query(
      `SELECT
         COUNT(*) AS total_reviews,
         ROUND(AVG(rating), 2) AS average_rating,
         SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS star_5,
         SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS star_4,
         SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS star_3,
         SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS star_2,
         SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS star_1
       FROM ratings
       WHERE provider_id = ? AND rating BETWEEN 1 AND 5
         AND NOT EXISTS (
           SELECT 1 FROM review_flags rf
           WHERE rf.rating_id = ratings.id AND rf.status = 'hidden'
         )`,
      [providerUserId]
    );

    const agg = aggRows[0] || {};
    const totalReviews = Number(agg.total_reviews) || 0;

    // Written reviews (customer_name ONLY — no email, phone, or address)
    const [reviews] = await pool.query(
      `SELECT
         r.id,
         r.rating,
         r.comment,
         r.created_at,
         u.name AS customer_name,
         s.name AS service_name
       FROM ratings r
       JOIN users u ON u.id = r.customer_id
       JOIN bookings b ON b.id = r.booking_id
       JOIN services s ON s.id = b.service_id
       WHERE r.provider_id = ? AND r.rating BETWEEN 1 AND 5
         AND NOT EXISTS (
           SELECT 1 FROM review_flags rf
           WHERE rf.rating_id = r.id AND rf.status = 'hidden'
         )
       ORDER BY r.created_at DESC, r.id DESC`,
      [providerUserId]
    );

    return sendSuccess(res, 'Provider reviews retrieved successfully.', {
      provider_id: providerUserId,
      provider_name: provRows[0].name,
      summary: {
        average_rating: totalReviews > 0 && agg.average_rating !== null ? Number(agg.average_rating) : null,
        total_reviews: totalReviews,
        distribution: {
          5: Number(agg.star_5) || 0,
          4: Number(agg.star_4) || 0,
          3: Number(agg.star_3) || 0,
          2: Number(agg.star_2) || 0,
          1: Number(agg.star_1) || 0,
        },
      },
      reviews,
    });
  } catch (err) {
    next(err);
  }
};
