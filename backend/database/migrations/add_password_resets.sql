-- ==============================================================================
-- Migration: Add password_resets table (Forgot / Reset Password)
-- Additive only: does NOT alter or drop users or any existing table.
-- Stores ONLY SHA-256 hashed reset tokens (never raw tokens).
-- ==============================================================================

CREATE TABLE IF NOT EXISTS `password_resets` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `user_id`     INT          NOT NULL,
  `token_hash`  CHAR(64)     NOT NULL,
  `expires_at`  DATETIME     NOT NULL,
  `used_at`     DATETIME     NULL,
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pr_token_hash` (`token_hash`),
  INDEX `idx_pr_user` (`user_id`),
  INDEX `idx_pr_expires` (`expires_at`),
  CONSTRAINT `fk_pr_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
