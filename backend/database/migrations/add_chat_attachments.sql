-- ==============================================================================
-- Migration: Add chat_attachments table (Step 10 - Real-Time Chat & Image Sharing)
-- Additive only: does NOT alter or drop any existing table.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS `chat_attachments` (
  `id`            INT          NOT NULL AUTO_INCREMENT,
  `message_id`    INT          NOT NULL,
  `booking_id`    INT          NOT NULL,
  `uploaded_by`   INT          NOT NULL,
  `original_name` VARCHAR(255) NOT NULL,
  `stored_name`   VARCHAR(255) NOT NULL,
  `mime_type`     VARCHAR(50)  NOT NULL,
  `file_size`     INT UNSIGNED NOT NULL,
  `created_at`    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_chat_att_stored_name` (`stored_name`),
  INDEX `idx_chat_att_message` (`message_id`),
  INDEX `idx_chat_att_booking` (`booking_id`),
  INDEX `idx_chat_att_uploader` (`uploaded_by`),
  CONSTRAINT `fk_chat_att_message`
    FOREIGN KEY (`message_id`)  REFERENCES `chat_messages` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_att_booking`
    FOREIGN KEY (`booking_id`)  REFERENCES `bookings`      (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_att_uploader`
    FOREIGN KEY (`uploaded_by`) REFERENCES `users`         (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
