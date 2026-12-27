import pool from '../config/db.js';

// ─────────────────────────────────────────────────────────────────────────────
// Re-evaluated, sustainable SmartServe Rewards & Retention Economics (1 pt = ₹1)
// Designed to prevent cashback arbitrage, review farming, and double-dipping:
//   - Earn 5% of cash payable amount (min 5 pts for ≥ ₹100, capped at 50 pts)
//   - +15 pts repeat booking bonus (same customer + same provider)
//   - +10 pts verified review bonus (ONLY if zero open suspicious flags)
//   - Redeem only with ≥ 50 pts balance on ≥ ₹250 bookings
//   - Max redemption: MIN(FLOOR(subtotal * 20%), 100 pts, balance)
//   - 0% platform fee on repeat clients (vs 10% standard discovery fee)
//   - 7-day re-service guarantee dynamically derived from completion timestamp
// ─────────────────────────────────────────────────────────────────────────────
export const REWARD_RULES = {
  EARN_PCT: 0.05,
  EARN_MIN_BOOKING: 100,
  EARN_MIN_PTS: 5,
  EARN_CAP: 50,
  REPEAT_BONUS_PTS: 15,
  REVIEW_BONUS_PTS: 10,
  MIN_REDEEM_BALANCE: 50,
  MIN_REDEEM_BOOKING: 250,
  MAX_REDEEM_PCT: 0.20,
  MAX_REDEEM_CAP: 100,
  WARRANTY_DAYS: 7,
  STANDARD_FEE_PCT: 10,
  REPEAT_FEE_PCT: 0,
};

export const getPublicRewardRules = () => ({
  earn_pct: Math.round(REWARD_RULES.EARN_PCT * 100),
  earn_min_booking: REWARD_RULES.EARN_MIN_BOOKING,
  earn_min_pts: REWARD_RULES.EARN_MIN_PTS,
  earn_cap: REWARD_RULES.EARN_CAP,
  repeat_bonus_points: REWARD_RULES.REPEAT_BONUS_PTS,
  review_bonus_points: REWARD_RULES.REVIEW_BONUS_PTS,
  min_redeem_balance: REWARD_RULES.MIN_REDEEM_BALANCE,
  min_redeem_booking: REWARD_RULES.MIN_REDEEM_BOOKING,
  max_redeem_pct: Math.round(REWARD_RULES.MAX_REDEEM_PCT * 100),
  max_redeem_cap: REWARD_RULES.MAX_REDEEM_CAP,
  warranty_days: REWARD_RULES.WARRANTY_DAYS,
  standard_fee_pct: REWARD_RULES.STANDARD_FEE_PCT,
  repeat_fee_pct: REWARD_RULES.REPEAT_FEE_PCT,
});

export const calculateBookingEarnPoints = (payableAmount) => {
  const amt = Number(payableAmount) || 0;
  if (amt < REWARD_RULES.EARN_MIN_BOOKING) return 0;
  const pctPoints = Math.floor(amt * REWARD_RULES.EARN_PCT);
  return Math.min(REWARD_RULES.EARN_CAP, Math.max(REWARD_RULES.EARN_MIN_PTS, pctPoints));
};

export const calculateMaxRedeemable = (subtotal, availableBalance) => {
  const sub = Number(subtotal) || 0;
  const bal = Math.max(0, Math.floor(Number(availableBalance) || 0));
  if (bal < REWARD_RULES.MIN_REDEEM_BALANCE) return 0;
  if (sub < REWARD_RULES.MIN_REDEEM_BOOKING) return 0;
  const pctCap = Math.floor(sub * REWARD_RULES.MAX_REDEEM_PCT);
  return Math.max(0, Math.min(pctCap, REWARD_RULES.MAX_REDEEM_CAP, bal));
};

export const getCustomerTier = (completedCount) => {
  const count = Math.max(0, Number(completedCount) || 0);
  if (count >= 10) return { name: 'Gold', next_tier: null, next_target: null, progress_pct: 100 };
  if (count >= 5) {
    return {
      name: 'Silver',
      next_tier: 'Gold',
      next_target: 10,
      progress_pct: Math.round(((count - 5) / 5) * 100),
    };
  }
  if (count >= 3) {
    return {
      name: 'Bronze',
      next_tier: 'Silver',
      next_target: 5,
      progress_pct: Math.round(((count - 3) / 2) * 100),
    };
  }
  return {
    name: 'Member',
    next_tier: 'Bronze',
    next_target: 3,
    progress_pct: Math.round((count / 3) * 100),
  };
};

export const getProviderMilestone = (completedCount) => {
  const count = Math.max(0, Number(completedCount) || 0);
  if (count >= 25) return { name: 'Master Pro', next_milestone: null, next_target: null, progress_pct: 100 };
  if (count >= 10) {
    return {
      name: 'Trusted Pro',
      next_milestone: 'Master Pro',
      next_target: 25,
      progress_pct: Math.round(((count - 10) / 15) * 100),
    };
  }
  if (count >= 5) {
    return {
      name: 'Rising Pro',
      next_milestone: 'Trusted Pro',
      next_target: 10,
      progress_pct: Math.round(((count - 5) / 5) * 100),
    };
  }
  return {
    name: 'New Verified Pro',
    next_milestone: 'Rising Pro',
    next_target: 5,
    progress_pct: Math.round((count / 5) * 100),
  };
};

export const getCustomerBalance = async (userId, executor = pool) => {
  const [rows] = await executor.query(
    'SELECT COALESCE(SUM(points), 0) AS balance FROM reward_transactions WHERE user_id = ?',
    [userId]
  );
  return Math.max(0, Number(rows[0]?.balance) || 0);
};

/**
 * Checks if customer previously completed at least one booking with this provider.
 * FK rule: both bookings.customer_id and bookings.provider_id reference users.id.
 */
export const isRepeatRelationship = async (
  customerId,
  providerUserId,
  excludeBookingId = null,
  executor = pool
) => {
  if (!customerId || !providerUserId) return false;
  let sql = `
    SELECT id FROM bookings
    WHERE customer_id = ? AND provider_id = ? AND status = 'completed'
  `;
  const params = [customerId, providerUserId];
  if (excludeBookingId) {
    sql += ' AND id <> ?';
    params.push(excludeBookingId);
  }
  sql += ' LIMIT 1';
  const [rows] = await executor.query(sql, params);
  return rows.length > 0;
};

/**
 * Compute 7-day re-service guarantee dynamically from completed status history.
 */
export const computeWarranty = (status, historyRows = [], fallbackUpdatedAt = null) => {
  if (status !== 'completed') {
    return { warranty_active: false, warranty_until: null };
  }
  const completedEntry = historyRows.find((h) => h.status === 'completed');
  const completedAtRaw = completedEntry?.created_at || fallbackUpdatedAt;
  if (!completedAtRaw) {
    return { warranty_active: false, warranty_until: null };
  }
  const completedAt = new Date(completedAtRaw);
  if (Number.isNaN(completedAt.getTime())) {
    return { warranty_active: false, warranty_until: null };
  }
  const until = new Date(completedAt.getTime() + REWARD_RULES.WARRANTY_DAYS * 24 * 60 * 60 * 1000);
  return {
    warranty_active: until.getTime() > Date.now(),
    warranty_until: until.toISOString(),
  };
};

/**
 * Refund redeemed points inside an open transaction if the booking used points.
 * Uses INSERT IGNORE with UNIQUE(booking_id, tx_type) to guarantee idempotency.
 */
export const refundRedeemedPointsIfAny = async (connection, bookingId, reasonLabel = 'Booking cancelled') => {
  const [redeemRows] = await connection.query(
    `SELECT user_id, points FROM reward_transactions
     WHERE booking_id = ? AND tx_type = 'redeem'
     LIMIT 1`,
    [bookingId]
  );

  if (redeemRows.length === 0) return 0;

  const refundPts = Math.abs(Number(redeemRows[0].points) || 0);
  if (refundPts <= 0) return 0;

  const [res] = await connection.query(
    `INSERT IGNORE INTO reward_transactions (user_id, booking_id, tx_type, points, description)
     VALUES (?, ?, 'cancel_refund', ?, ?)`,
    [
      redeemRows[0].user_id,
      bookingId,
      refundPts,
      `Refund of redeemed points (${reasonLabel})`,
    ]
  );

  return res.affectedRows > 0 ? refundPts : 0;
};
