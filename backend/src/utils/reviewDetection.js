import pool from '../config/db.js';

/**
 * Normalize review text for exact deterministic comparison:
 * trim, lowercase, collapse internal whitespace.
 */
export const normalizeReviewText = (text) =>
  String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

/**
 * Rule-based suspicious review detection (NO AI / ML / external APIs).
 * Flags unusual activity for manual Admin inspection only — never deletes or hides reviews.
 *
 * Rules:
 *   1. repeated_text: Same customer submits identical normalized text within 30 days.
 *   2. rapid_customer_reviews: Customer submits 3 or more reviews within 24 hours.
 *   3. unusual_provider_activity: Provider receives 5 or more reviews within 1 hour.
 *
 * Note: A 1-star or 5-star rating alone is NEVER flagged.
 */
export const evaluateAndFlagReview = async (ratingId, executor = pool) => {
  const [rows] = await executor.query(
    `SELECT id, customer_id, provider_id, comment, created_at
     FROM ratings
     WHERE id = ?
     LIMIT 1`,
    [Number(ratingId)]
  );

  if (rows.length === 0) return [];
  const review = rows[0];
  const triggered = [];

  // Rule 1: Repeated identical normalized review text by same customer within 30 days
  const normalizedCurrent = normalizeReviewText(review.comment);
  if (normalizedCurrent.length > 0) {
    const [priorComments] = await executor.query(
      `SELECT id, comment
       FROM ratings
       WHERE customer_id = ?
         AND id != ?
         AND comment IS NOT NULL
         AND created_at >= DATE_SUB(?, INTERVAL 30 DAY)
         AND created_at <= ?`,
      [review.customer_id, review.id, review.created_at, review.created_at]
    );

    const hasExactMatch = priorComments.some(
      (row) => normalizeReviewText(row.comment) === normalizedCurrent
    );

    if (hasExactMatch) {
      triggered.push({
        rule_code: 'repeated_text',
        reason: 'Same customer submitted identical review text across multiple bookings within 30 days.',
      });
    }
  }

  // Rule 2: Rapid customer reviews (>= 3 reviews within 24 hours)
  const [[custCountRow]] = await executor.query(
    `SELECT COUNT(*) AS cnt
     FROM ratings
     WHERE customer_id = ?
       AND created_at >= DATE_SUB(?, INTERVAL 24 HOUR)
       AND created_at <= ?`,
    [review.customer_id, review.created_at, review.created_at]
  );

  const customer24hCount = Number(custCountRow?.cnt) || 0;
  if (customer24hCount >= 3) {
    triggered.push({
      rule_code: 'rapid_customer_reviews',
      reason: `Customer submitted ${customer24hCount} reviews within 24 hours.`,
    });
  }

  // Rule 3: Unusual provider review activity (>= 5 reviews within 1 hour)
  const [[provCountRow]] = await executor.query(
    `SELECT COUNT(*) AS cnt
     FROM ratings
     WHERE provider_id = ?
       AND created_at >= DATE_SUB(?, INTERVAL 1 HOUR)
       AND created_at <= ?`,
    [review.provider_id, review.created_at, review.created_at]
  );

  const provider1hCount = Number(provCountRow?.cnt) || 0;
  if (provider1hCount >= 5) {
    triggered.push({
      rule_code: 'unusual_provider_activity',
      reason: `Provider received ${provider1hCount} reviews within 1 hour.`,
    });
  }

  // Store triggered flags atomically — INSERT IGNORE respects UNIQUE(rating_id, rule_code)
  for (const flag of triggered) {
    await executor.query(
      `INSERT IGNORE INTO review_flags (rating_id, rule_code, reason, status)
       VALUES (?, ?, ?, 'open')`,
      [review.id, flag.rule_code, flag.reason]
    );
  }

  return triggered;
};
