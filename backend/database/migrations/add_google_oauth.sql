-- ==============================================================================
-- Migration: Add Google OAuth 2.0 support (additive, zero data loss)
-- Allows first-time Google users to complete their mobile number right after login.
-- ==============================================================================

ALTER TABLE `users`
  MODIFY COLUMN `phone` VARCHAR(20) NULL DEFAULT NULL,
  ADD COLUMN `google_id` VARCHAR(128) NULL DEFAULT NULL,
  ADD COLUMN `auth_provider` ENUM('local', 'google') NOT NULL DEFAULT 'local',
  ADD UNIQUE KEY `uq_users_google_id` (`google_id`);
