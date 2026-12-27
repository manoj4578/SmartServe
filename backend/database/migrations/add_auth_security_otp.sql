-- ==============================================================================
-- Migration: Auth Security Hardening & Email OTP Verification (Option A)
-- Additive only: preserves ALL existing users, demo accounts, and admin data.
-- Existing accounts are backfilled as verified so nobody gets locked out.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS `verification_otps` (
  `id`         INT           NOT NULL AUTO_INCREMENT,
  `user_id`    INT           NOT NULL,
  `email`      VARCHAR(255)  NOT NULL,
  `purpose`    ENUM('email_verify') NOT NULL DEFAULT 'email_verify',
  `otp_hash`   CHAR(64)      NOT NULL,
  `attempts`   INT           NOT NULL DEFAULT 0,
  `expires_at` TIMESTAMP     NOT NULL,
  `used_at`    TIMESTAMP     NULL DEFAULT NULL,
  `created_at` TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_votp_user` (`user_id`),
  INDEX `idx_votp_email` (`email`),
  CONSTRAINT `fk_votp_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Note: The following ALTER statements are applied idempotently via
-- backend migration runner so re-running never fails with duplicate columns:
--   ALTER TABLE `users` ADD COLUMN `email_verified_at`     TIMESTAMP NULL DEFAULT NULL;
--   ALTER TABLE `users` ADD COLUMN `failed_login_attempts` INT       NOT NULL DEFAULT 0;
--   ALTER TABLE `users` ADD COLUMN `locked_until`          TIMESTAMP NULL DEFAULT NULL;
--   ALTER TABLE `users` ADD COLUMN `token_version`         INT       NOT NULL DEFAULT 0;
--   ALTER TABLE `users` ADD COLUMN `last_login_at`         TIMESTAMP NULL DEFAULT NULL;
--   UPDATE `users` SET `email_verified_at` = `created_at` WHERE `email_verified_at` IS NULL;
