import pool from '../config/db.js';
import { sendSuccess, sendError } from '../utils/apiResponse.js';
import {
  REWARD_RULES,
  getPublicRewardRules,
  getCustomerBalance,
  getCustomerTier,
  getProviderMilestone,
  isRepeatRelationship,
  calculateBookingEarnPoints,
  calculateMaxRedeemable,
} from '../utils/rewards.js';

/**
 * GET /api/v1/rewards/my
 * Customer's reward balance, lifetime stats, loyalty tier, rules, and recent ledger entries.
 */
export const getMyRewards = async (req, res, next) => {
  try {
    const customerId = req.user.id;

    const [aggRows] = await pool.query(
      `SELECT
         COALESCE(SUM(points), 0) AS balance,
         COALESCE(SUM(CASE WHEN tx_type IN ('booking_earn', 'repeat_bonus', 'review_earn') THEN points ELSE 0 END), 0) AS lifetime_earned,
         COALESCE(SUM(CASE WHEN tx_type = 'redeem' THEN ABS(points) ELSE 0 END), 0) AS lifetime_redeemed_gross,
         COALESCE(SUM(CASE WHEN tx_type = 'cancel_refund' THEN points ELSE 0 END), 0) AS lifetime_refunded
       FROM reward_transactions
       WHERE user_id = ?`,
      [customerId]
    );

    const [completedRows] = await pool.query(
      `SELECT COUNT(*) AS completed_count
       FROM bookings
       WHERE customer_id = ? AND status = 'completed'`,
      [customerId]
    );

    const [transactions] = await pool.query(
      `SELECT
         rt.id,
         rt.booking_id,
         rt.tx_type,
         rt.points,
         rt.description,
         rt.created_at,
         b.booking_reference,
         s.name AS service_name
       FROM reward_transactions rt
       LEFT JOIN bookings b ON b.id = rt.booking_id
       LEFT JOIN services s ON s.id = b.service_id
       WHERE rt.user_id = ?
       ORDER BY rt.created_at DESC, rt.id DESC
       LIMIT 25`,
      [customerId]
    );

    const agg = aggRows[0] || {};
    const balance = Math.max(0, Number(agg.balance) || 0);
    const lifetimeEarned = Number(agg.lifetime_earned) || 0;
    const lifetimeRedeemed = Math.max(
      0,
      (Number(agg.lifetime_redeemed_gross) || 0) - (Number(agg.lifetime_refunded) || 0)
    );
    const completedBookings = Number(completedRows[0]?.completed_count) || 0;

    return sendSuccess(res, 'Customer rewards fetched successfully', {
      balance,
      lifetime_earned: lifetimeEarned,
      lifetime_redeemed: lifetimeRedeemed,
      completed_bookings: completedBookings,
      tier: getCustomerTier(completedBookings),
      rules: getPublicRewardRules(),
      transactions,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/rewards/booking-preview?providerId=&serviceId=
 * Gives customer a server-authoritative preview of repeat bonus, 0% repeat fee status,
 * max redeemable points, and estimated earning points for the selected provider+service.
 */
export const getBookingPreview = async (req, res, next) => {
  try {
    const customerId = req.user.id;
    const providerId = Number(req.query.providerId);
    const serviceId = Number(req.query.serviceId);

    const [offerRows] = await pool.query(
      `SELECT
         pp.user_id AS provider_user_id,
         s.id AS service_id,
         s.name AS service_name,
         COALESCE(ps.custom_price, s.base_price) AS base_price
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
      [providerId, serviceId]
    );

    if (offerRows.length === 0) {
      return sendError(res, 'Selected provider does not currently offer this service.', 404);
    }

    const offer = offerRows[0];
    const basePrice = Number(offer.base_price);
    const availableBalance = await getCustomerBalance(customerId);
    const isRepeat = await isRepeatRelationship(customerId, offer.provider_user_id);
    const maxRedeemable = calculateMaxRedeemable(basePrice, availableBalance);
    const estimatedEarn = calculateBookingEarnPoints(basePrice);
    const repeatBonus = isRepeat ? REWARD_RULES.REPEAT_BONUS_PTS : 0;

    return sendSuccess(res, 'Booking reward preview calculated', {
      base_price: basePrice,
      available_balance: availableBalance,
      max_redeemable_points: maxRedeemable,
      estimated_earn_points: estimatedEarn,
      repeat_bonus_points: repeatBonus,
      is_repeat_booking: isRepeat,
      platform_fee_pct: isRepeat ? REWARD_RULES.REPEAT_FEE_PCT : REWARD_RULES.STANDARD_FEE_PCT,
      rules: getPublicRewardRules(),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/rewards/provider-summary
 * Gives provider documented on-platform earnings, 0% repeat-client savings, milestone badge,
 * and live 100-pt deterministic ranking breakdown explaining why staying on-platform helps.
 */
export const getProviderSummary = async (req, res, next) => {
  try {
    const providerUserId = req.user.id;

    const [profileRows] = await pool.query(
      `SELECT pp.is_available, pp.approval_status
       FROM provider_profiles pp
       WHERE pp.user_id = ?
       LIMIT 1`,
      [providerUserId]
    );

    if (profileRows.length === 0) {
      return sendError(res, 'Provider profile not found.', 404);
    }

    const isAvailable = Boolean(profileRows[0].is_available);

    // Fetch completed bookings in chronological order to identify repeat vs first-time clients accurately
    const [completedRows] = await pool.query(
      `SELECT b.id, b.customer_id, b.total_amount,
              COALESCE(ABS(rt.points), 0) AS discount_applied
       FROM bookings b
       LEFT JOIN reward_transactions rt
         ON rt.booking_id = b.id AND rt.tx_type = 'redeem'
       WHERE b.provider_id = ? AND b.status = 'completed'
       ORDER BY b.created_at ASC, b.id ASC`,
      [providerUserId]
    );

    const seenCustomers = new Set();
    const repeatCustomers = new Set();
    let grossEarnings = 0;
    let repeatCompletedJobs = 0;
    let estimatedFeeSaved = 0;

    for (const row of completedRows) {
      const subtotal = Number(row.total_amount) + Number(row.discount_applied || 0);
      grossEarnings += subtotal;
      if (seenCustomers.has(row.customer_id)) {
        repeatCompletedJobs += 1;
        repeatCustomers.add(row.customer_id);
        // Provider pays 0% on repeat clients instead of 10% standard discovery fee
        estimatedFeeSaved += subtotal * (REWARD_RULES.STANDARD_FEE_PCT / 100);
      } else {
        seenCustomers.add(row.customer_id);
      }
    }

    const [ratingRows] = await pool.query(
      `SELECT
         COUNT(*) AS total_ratings,
         AVG(rating) AS raw_avg_rating,
         ROUND(AVG(rating), 2) AS avg_rating
       FROM ratings
       WHERE provider_id = ? AND rating BETWEEN 1 AND 5
         AND NOT EXISTS (
           SELECT 1 FROM review_flags rf
           WHERE rf.rating_id = ratings.id AND rf.status = 'hidden'
         )`,
      [providerUserId]
    );

    const completedJobs = completedRows.length;
    const totalRatings = Number(ratingRows[0]?.total_ratings) || 0;
    const rawAvg = Number(ratingRows[0]?.raw_avg_rating) || 0;
    const avgRating = totalRatings > 0 && ratingRows[0]?.avg_rating !== null
      ? Number(ratingRows[0].avg_rating)
      : null;

    const availabilityScore = isAvailable ? 30 : 0;
    const ratingScore = totalRatings > 0 ? Number(((rawAvg / 5) * 40).toFixed(2)) : 0;
    const completedScore = Math.min(completedJobs, 20);
    const reviewsScore = Math.min(totalRatings, 10);
    const rankingScore = Number(
      (availabilityScore + ratingScore + completedScore + reviewsScore).toFixed(2)
    );

    return sendSuccess(res, 'Provider retention summary fetched', {
      completed_jobs: completedJobs,
      unique_clients: seenCustomers.size,
      repeat_clients_count: repeatCustomers.size,
      repeat_completed_jobs: repeatCompletedJobs,
      gross_earnings: Number(grossEarnings.toFixed(2)),
      estimated_fee_saved: Number(estimatedFeeSaved.toFixed(2)),
      milestone: getProviderMilestone(completedJobs),
      is_available: isAvailable,
      avg_rating: avgRating,
      total_ratings: totalRatings,
      ranking_score: rankingScore,
      ranking_breakdown: {
        availability: availabilityScore,
        rating: ratingScore,
        completed_bookings: completedScore,
        reviews: reviewsScore,
      },
      rules: getPublicRewardRules(),
    });
  } catch (err) {
    next(err);
  }
};
