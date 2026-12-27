-- ==============================================================================
-- Migration: Add reward_transactions table (Anti-leakage Rewards & Loyalty Ledger)
-- Additive only: does NOT alter or drop bookings, ratings, or any existing table.
-- Important FK rules:
--   reward_transactions.user_id    -> users.id (customers)
--   reward_transactions.booking_id -> bookings.id (nullable for future promos)
--   UNIQUE KEY uq_rt_booking_type prevents double-awarding or double-refunding
-- ==============================================================================

CREATE TABLE IF NOT EXISTS `reward_transactions` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `user_id`     INT          NOT NULL,
  `booking_id`  INT          NULL,
  `tx_type`     ENUM('booking_earn', 'repeat_bonus', 'review_earn', 'redeem', 'cancel_refund') NOT NULL,
  `points`      INT          NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rt_booking_type` (`booking_id`, `tx_type`),
  INDEX `idx_rt_user_created` (`user_id`, `created_at`),
  INDEX `idx_rt_booking` (`booking_id`),
  CONSTRAINT `fk_rt_user`
    FOREIGN KEY (`user_id`)    REFERENCES `users`    (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rt_booking`
    FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
