-- =============================================================================
-- SmartServe Complete Schema + Catalog Seed Export (TiDB Cloud & MySQL 8 ready)
-- Contains ALL tables (structure + FKs) + 7 service_categories + 24 services.
-- Does NOT include user accounts or passwords (run seed:admin / seed:demo after).
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Table: users
CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password` varchar(255) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `role` enum('customer','provider','admin') NOT NULL DEFAULT 'customer',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `failed_login_attempts` int NOT NULL DEFAULT '0',
  `locked_until` timestamp NULL DEFAULT NULL,
  `token_version` int NOT NULL DEFAULT '0',
  `last_login_at` timestamp NULL DEFAULT NULL,
  `google_id` varchar(128) DEFAULT NULL,
  `auth_provider` enum('local','google') NOT NULL DEFAULT 'local',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_google_id` (`google_id`),
  KEY `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: customer_profiles
CREATE TABLE IF NOT EXISTS `customer_profiles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `avatar_url` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cp_user` (`user_id`),
  CONSTRAINT `fk_cp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: service_categories
CREATE TABLE IF NOT EXISTS `service_categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `description` text,
  `icon` varchar(50) NOT NULL DEFAULT 'Wrench',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cat_name` (`name`),
  UNIQUE KEY `uq_cat_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: services
CREATE TABLE IF NOT EXISTS `services` (
  `id` int NOT NULL AUTO_INCREMENT,
  `category_id` int NOT NULL,
  `name` varchar(150) NOT NULL,
  `description` text,
  `base_price` decimal(10,2) NOT NULL DEFAULT '0.00',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_svc_category` (`category_id`),
  CONSTRAINT `fk_svc_category` FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: provider_profiles
CREATE TABLE IF NOT EXISTS `provider_profiles` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `bio` text,
  `avatar_url` varchar(500) DEFAULT NULL,
  `experience_years` tinyint unsigned NOT NULL DEFAULT '0',
  `hourly_rate` decimal(10,2) NOT NULL DEFAULT '0.00',
  `city` varchar(100) NOT NULL,
  `state` varchar(100) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `is_available` tinyint(1) NOT NULL DEFAULT '1',
  `availability_note` varchar(255) DEFAULT NULL,
  `approval_status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  `approved_by` int DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `rejection_reason` text,
  `id_proof_url` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pp_user` (`user_id`),
  KEY `idx_pp_status` (`approval_status`),
  KEY `idx_pp_city` (`city`),
  KEY `idx_pp_available` (`is_available`),
  KEY `fk_pp_approved_by` (`approved_by`),
  CONSTRAINT `fk_pp_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_pp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: provider_services
CREATE TABLE IF NOT EXISTS `provider_services` (
  `id` int NOT NULL AUTO_INCREMENT,
  `provider_id` int NOT NULL,
  `service_id` int NOT NULL,
  `custom_price` decimal(10,2) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ps_provider_service` (`provider_id`,`service_id`),
  KEY `idx_ps_service` (`service_id`),
  CONSTRAINT `fk_ps_provider` FOREIGN KEY (`provider_id`) REFERENCES `provider_profiles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ps_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: addresses
CREATE TABLE IF NOT EXISTS `addresses` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `label` varchar(50) NOT NULL DEFAULT 'Home',
  `address_line` varchar(255) NOT NULL,
  `city` varchar(100) NOT NULL,
  `state` varchar(100) DEFAULT NULL,
  `pincode` varchar(10) NOT NULL,
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_addr_user` (`user_id`),
  CONSTRAINT `fk_addr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: bookings
CREATE TABLE IF NOT EXISTS `bookings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_reference` varchar(30) NOT NULL,
  `customer_id` int NOT NULL,
  `provider_id` int DEFAULT NULL,
  `service_id` int NOT NULL,
  `address_id` int NOT NULL,
  `address_snapshot` text NOT NULL,
  `city_snapshot` varchar(100) NOT NULL,
  `scheduled_date` date NOT NULL,
  `scheduled_time` time NOT NULL,
  `total_amount` decimal(10,2) NOT NULL DEFAULT '0.00',
  `payment_status` enum('pending','paid','refunded') NOT NULL DEFAULT 'pending',
  `status` enum('pending','accepted','in_progress','completed','cancelled') NOT NULL DEFAULT 'pending',
  `problem_description` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_booking_ref` (`booking_reference`),
  KEY `idx_bk_customer` (`customer_id`),
  KEY `idx_bk_provider` (`provider_id`),
  KEY `idx_bk_service` (`service_id`),
  KEY `idx_bk_status` (`status`),
  KEY `idx_bk_scheduled` (`scheduled_date`),
  KEY `fk_bk_address` (`address_id`),
  CONSTRAINT `fk_bk_address` FOREIGN KEY (`address_id`) REFERENCES `addresses` (`id`),
  CONSTRAINT `fk_bk_customer` FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bk_provider` FOREIGN KEY (`provider_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_bk_service` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: booking_status_history
CREATE TABLE IF NOT EXISTS `booking_status_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `status` enum('pending','accepted','in_progress','completed','cancelled') NOT NULL,
  `changed_by` int NOT NULL,
  `note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bsh_booking` (`booking_id`),
  KEY `fk_bsh_changed_by` (`changed_by`),
  CONSTRAINT `fk_bsh_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bsh_changed_by` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: ratings
CREATE TABLE IF NOT EXISTS `ratings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `customer_id` int NOT NULL,
  `provider_id` int NOT NULL,
  `rating` tinyint NOT NULL,
  `comment` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rating_booking` (`booking_id`),
  KEY `idx_rating_provider` (`provider_id`),
  KEY `fk_rating_customer` (`customer_id`),
  CONSTRAINT `fk_rating_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rating_customer` FOREIGN KEY (`customer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rating_provider` FOREIGN KEY (`provider_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ratings_chk_1` CHECK ((`rating` between 1 and 5))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: review_flags
CREATE TABLE IF NOT EXISTS `review_flags` (
  `id` int NOT NULL AUTO_INCREMENT,
  `rating_id` int NOT NULL,
  `rule_code` enum('repeated_text','rapid_customer_reviews','unusual_provider_activity') COLLATE utf8mb4_unicode_ci NOT NULL,
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('open','reviewed','cleared','hidden') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'open',
  `reviewed_by` int DEFAULT NULL,
  `reviewed_at` timestamp NULL DEFAULT NULL,
  `admin_note` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rf_rating_rule` (`rating_id`,`rule_code`),
  KEY `idx_rf_status` (`status`),
  KEY `idx_rf_rating` (`rating_id`),
  KEY `fk_rf_reviewed_by` (`reviewed_by`),
  CONSTRAINT `fk_rf_rating` FOREIGN KEY (`rating_id`) REFERENCES `ratings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rf_reviewed_by` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: chat_messages
CREATE TABLE IF NOT EXISTS `chat_messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `booking_id` int NOT NULL,
  `sender_id` int NOT NULL,
  `message` text NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_chat_booking` (`booking_id`),
  KEY `idx_chat_sender` (`sender_id`),
  CONSTRAINT `fk_chat_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: chat_attachments
CREATE TABLE IF NOT EXISTS `chat_attachments` (
  `id` int NOT NULL AUTO_INCREMENT,
  `message_id` int NOT NULL,
  `booking_id` int NOT NULL,
  `uploaded_by` int NOT NULL,
  `original_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_size` int unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_chat_att_stored_name` (`stored_name`),
  KEY `idx_chat_att_message` (`message_id`),
  KEY `idx_chat_att_booking` (`booking_id`),
  KEY `idx_chat_att_uploader` (`uploaded_by`),
  CONSTRAINT `fk_chat_att_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_att_message` FOREIGN KEY (`message_id`) REFERENCES `chat_messages` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_att_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: password_resets
CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `token_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pr_token_hash` (`token_hash`),
  KEY `idx_pr_user` (`user_id`),
  KEY `idx_pr_expires` (`expires_at`),
  CONSTRAINT `fk_pr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: verification_otps
CREATE TABLE IF NOT EXISTS `verification_otps` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `purpose` enum('email_verify') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'email_verify',
  `otp_hash` char(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `expires_at` timestamp NOT NULL,
  `used_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_votp_user` (`user_id`),
  KEY `idx_votp_email` (`email`),
  CONSTRAINT `fk_votp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Table: reward_transactions
CREATE TABLE IF NOT EXISTS `reward_transactions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `booking_id` int DEFAULT NULL,
  `tx_type` enum('booking_earn','repeat_bonus','review_earn','redeem','cancel_refund') COLLATE utf8mb4_unicode_ci NOT NULL,
  `points` int NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rt_booking_type` (`booking_id`,`tx_type`),
  KEY `idx_rt_user_created` (`user_id`,`created_at`),
  KEY `idx_rt_booking` (`booking_id`),
  CONSTRAINT `fk_rt_booking` FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rt_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed: service_categories
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (1, 'Plumbing', 'plumbing', 'Pipe repairs, leaks, installations, and bathroom fittings.', 'Droplets', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (2, 'Electrical', 'electrical', 'Wiring, lighting fixtures, circuit repairs, and electrical safety.', 'Zap', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (3, 'AC Repair', 'ac-repair', 'Air conditioning servicing, gas refill, cooling repairs, installation.', 'Wind', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (4, 'Cleaning', 'cleaning', 'Deep home cleaning, sofa sanitation, kitchen and bathroom scrubbing.', 'Sparkles', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (5, 'Maid', 'maid', 'Housekeeping, daily household chores, and dusting assistance.', 'Home', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (6, 'Carpentry', 'carpentry', 'Custom furniture repairs, door fittings, lock setup, and woodwork.', 'Hammer', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);
INSERT INTO `service_categories` (id, name, slug, description, icon, is_active) VALUES (7, 'Appliance Repair', 'appliance-repair', 'Washing machine, refrigerator, microwave, and TV diagnostics.', 'Cpu', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), icon=VALUES(icon), is_active=VALUES(is_active);

-- Seed: services
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (1, 1, 'Pipe Leak Fix', 'Repair leaking or burst pipes.', '299.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (2, 1, 'Tap/Faucet Installation', 'Install or replace taps and faucets.', '199.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (3, 1, 'Bathroom Fitting', 'Full bathroom plumbing fixture installation.', '599.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (4, 1, 'Drain Unclogging', 'Clear blocked drains and sewage pipes.', '249.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (5, 2, 'Wiring & Rewiring', 'New wiring or rewiring of rooms.', '499.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (6, 2, 'Fan Installation', 'Install ceiling or table fans.', '149.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (7, 2, 'Switchboard Repair', 'Fix or replace electrical boards and switches.', '199.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (8, 2, 'MCB/Fuse Replacement', 'Replace tripped MCB or blown fuses.', '149.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (9, 3, 'AC Service & Cleaning', 'Complete AC servicing with filter and coil cleaning.', '499.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (10, 3, 'Gas Refill (Recharge)', 'Refrigerant recharge for cooling efficiency.', '799.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (11, 3, 'AC Installation', 'Mount and install new air conditioner unit.', '999.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (12, 3, 'AC Repair', 'Diagnose and fix AC issues.', '599.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (13, 4, 'Deep Home Cleaning', 'Full home deep clean including kitchen and bathrooms.', '999.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (14, 4, 'Sofa/Carpet Cleaning', 'Professional sofa and carpet sanitization.', '499.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (15, 4, 'Kitchen Deep Clean', 'Degrease and scrub kitchen surfaces and appliances.', '699.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (16, 5, 'Daily Housekeeping', 'Sweeping, mopping, and dusting on a daily basis.', '199.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (17, 5, 'Utensil Washing', 'Regular utensil cleaning assistance.', '149.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (18, 6, 'Furniture Repair', 'Fix broken or wobbly furniture.', '299.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (19, 6, 'Door/Window Fitting', 'Install or repair doors and window frames.', '399.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (20, 6, 'Lock Installation', 'Fit new locks, handles, and door hardware.', '249.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (21, 7, 'Washing Machine Repair', 'Diagnose and repair washing machine faults.', '499.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (22, 7, 'Refrigerator Repair', 'Fix cooling, compressor, or door seal issues.', '549.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (23, 7, 'Microwave Repair', 'Repair heating element, magnetron, or control panel.', '399.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);
INSERT INTO `services` (id, category_id, name, description, base_price, is_active) VALUES (24, 7, 'TV Repair', 'Screen, power, and circuit board repair for TVs.', '449.00', 1) ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description), base_price=VALUES(base_price), is_active=VALUES(is_active);

SET FOREIGN_KEY_CHECKS = 1;