-- ==============================================================================
-- Migration: Add review_flags table (Step 13 - Basic Suspicious Review Detection)
-- Additive only: does NOT alter or drop ratings or any existing table.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS `review_flags` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `rating_id`   INT          NOT NULL,
  `rule_code`   ENUM('repeated_text', 'rapid_customer_reviews', 'unusual_provider_activity') NOT NULL,
  `reason`      VARCHAR(255) NOT NULL,
  `status`      ENUM('open', 'reviewed', 'cleared', 'hidden') NOT NULL DEFAULT 'open',
  `reviewed_by` INT          NULL,
  `reviewed_at` TIMESTAMP    NULL,
  `admin_note`  VARCHAR(500) NULL,
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rf_rating_rule` (`rating_id`, `rule_code`),
  INDEX `idx_rf_status` (`status`),
  INDEX `idx_rf_rating` (`rating_id`),
  CONSTRAINT `fk_rf_rating`
    FOREIGN KEY (`rating_id`)   REFERENCES `ratings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rf_reviewed_by`
    FOREIGN KEY (`reviewed_by`) REFERENCES `users`   (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
