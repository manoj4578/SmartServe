-- ==============================================================================
-- SmartServe Database Schema (MySQL)
-- Description: On-Demand Home Services Platform
-- Version: 2.0
-- Tables: users, customer_profiles, provider_profiles, services,
--         provider_services, addresses, bookings, booking_status_history,
--         ratings, chat_messages
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `smartserve_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `smartserve_db`;

-- ==============================================================================
-- 1. USERS
-- Central auth table. Supports customer | provider | admin roles.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `users` (
  `id`         INT          NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(100) NOT NULL,
  `email`      VARCHAR(150) NOT NULL,
  `password`   VARCHAR(255) NOT NULL,
  `phone`      VARCHAR(20)  NOT NULL,
  `role`       ENUM('customer', 'provider', 'admin') NOT NULL DEFAULT 'customer',
  `is_active`  BOOLEAN      NOT NULL DEFAULT TRUE,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE  KEY `uq_users_email` (`email`),
  INDEX   `idx_users_role`     (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 2. CUSTOMER PROFILES
-- Optional extended profile for customers (avatar, preferences, etc.)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `customer_profiles` (
  `id`         INT          NOT NULL AUTO_INCREMENT,
  `user_id`    INT          NOT NULL,
  `avatar_url` VARCHAR(500) NULL,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE  KEY `uq_cp_user`  (`user_id`),
  CONSTRAINT `fk_cp_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 3. SERVICE CATEGORIES
-- Database-driven service types. NOT hard-coded in application.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `service_categories` (
  `id`          INT          NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(100) NOT NULL,
  `slug`        VARCHAR(100) NOT NULL,
  `description` TEXT         NULL,
  `icon`        VARCHAR(50)  NOT NULL DEFAULT 'Wrench',
  `is_active`   BOOLEAN      NOT NULL DEFAULT TRUE,
  `created_at`  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_cat_name` (`name`),
  UNIQUE KEY `uq_cat_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 4. SERVICES
-- Individual service offerings within a category (e.g. "Pipe Leak Fix" under Plumbing).
-- base_price is a suggested starting price; actual price is negotiated per booking.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `services` (
  `id`          INT            NOT NULL AUTO_INCREMENT,
  `category_id` INT            NOT NULL,
  `name`        VARCHAR(150)   NOT NULL,
  `description` TEXT           NULL,
  `base_price`  DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `is_active`   BOOLEAN        NOT NULL DEFAULT TRUE,
  `created_at`  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_svc_category` (`category_id`),
  CONSTRAINT `fk_svc_category`
    FOREIGN KEY (`category_id`) REFERENCES `service_categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 5. PROVIDER PROFILES
-- One-to-one with users (role = 'provider').
-- Stores verification, experience, hourly rate, and service area.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `provider_profiles` (
  `id`               INT            NOT NULL AUTO_INCREMENT,
  `user_id`          INT            NOT NULL,
  `bio`              TEXT           NULL,
  `avatar_url`       VARCHAR(500)   NULL,
  `experience_years` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `hourly_rate`      DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  -- Service location (provider operates from)
  `city`             VARCHAR(100)   NOT NULL,
  `state`            VARCHAR(100)   NULL,
  `pincode`          VARCHAR(10)    NULL,
  -- Availability
  `is_available`     BOOLEAN        NOT NULL DEFAULT TRUE,
  `availability_note` VARCHAR(255)  NULL,   -- e.g. "Mon–Sat, 9 AM – 6 PM"
  -- Admin approval workflow
  `approval_status`  ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  `approved_by`      INT            NULL,   -- FK → users (admin)
  `approved_at`      TIMESTAMP      NULL,
  `rejection_reason` TEXT           NULL,
  `id_proof_url`     VARCHAR(500)   NULL,   -- uploaded document for verification
  `created_at`       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE  KEY `uq_pp_user`        (`user_id`),
  INDEX   `idx_pp_status`         (`approval_status`),
  INDEX   `idx_pp_city`           (`city`),
  INDEX   `idx_pp_available`      (`is_available`),
  CONSTRAINT `fk_pp_user`
    FOREIGN KEY (`user_id`)    REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pp_approved_by`
    FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 6. PROVIDER SERVICES  (Junction: provider ↔ services)
-- A provider can offer multiple services; a service can be offered by many providers.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `provider_services` (
  `id`          INT            NOT NULL AUTO_INCREMENT,
  `provider_id` INT            NOT NULL,   -- FK → provider_profiles
  `service_id`  INT            NOT NULL,   -- FK → services
  `custom_price` DECIMAL(10, 2) NULL,      -- Override base_price if set
  `is_active`   BOOLEAN        NOT NULL DEFAULT TRUE,
  `created_at`  TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ps_provider_service` (`provider_id`, `service_id`),
  INDEX `idx_ps_service` (`service_id`),
  CONSTRAINT `fk_ps_provider`
    FOREIGN KEY (`provider_id`) REFERENCES `provider_profiles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ps_service`
    FOREIGN KEY (`service_id`)  REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 7. ADDRESSES
-- Customer saved addresses. Bookings reference one of these addresses.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `addresses` (
  `id`           INT          NOT NULL AUTO_INCREMENT,
  `user_id`      INT          NOT NULL,   -- owner (customer)
  `label`        VARCHAR(50)  NOT NULL DEFAULT 'Home',  -- Home | Work | Other
  `address_line` VARCHAR(255) NOT NULL,
  `city`         VARCHAR(100) NOT NULL,
  `state`        VARCHAR(100) NULL,
  `pincode`      VARCHAR(10)  NOT NULL,
  `is_default`   BOOLEAN      NOT NULL DEFAULT FALSE,
  `created_at`   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_addr_user` (`user_id`),
  CONSTRAINT `fk_addr_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 8. BOOKINGS
-- Core transaction: Customer → Provider → Service → Address
-- provider_id is NULL until a provider accepts / is assigned.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `bookings` (
  `id`                  INT            NOT NULL AUTO_INCREMENT,
  `booking_reference`   VARCHAR(30)    NOT NULL,
  `customer_id`         INT            NOT NULL,   -- FK → users (customer)
  `provider_id`         INT            NULL,        -- FK → users (provider), set on acceptance
  `service_id`          INT            NOT NULL,   -- FK → services
  `address_id`          INT            NOT NULL,   -- FK → addresses (snapshot stored below)
  -- Snapshot of address at booking time (in case address is later changed/deleted)
  `address_snapshot`    TEXT           NOT NULL,
  `city_snapshot`       VARCHAR(100)   NOT NULL,
  -- Schedule
  `scheduled_date`      DATE           NOT NULL,
  `scheduled_time`      TIME           NOT NULL,
  -- Financials
  `total_amount`        DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `payment_status`      ENUM('pending', 'paid', 'refunded') NOT NULL DEFAULT 'pending',
  -- Status (current; full history in booking_status_history)
  `status`              ENUM('pending','accepted','in_progress','completed','cancelled') NOT NULL DEFAULT 'pending',
  -- Extra
  `problem_description` TEXT           NULL,
  `created_at`          TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE  KEY `uq_booking_ref`      (`booking_reference`),
  INDEX   `idx_bk_customer`         (`customer_id`),
  INDEX   `idx_bk_provider`         (`provider_id`),
  INDEX   `idx_bk_service`          (`service_id`),
  INDEX   `idx_bk_status`           (`status`),
  INDEX   `idx_bk_scheduled`        (`scheduled_date`),
  CONSTRAINT `fk_bk_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `users`      (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bk_provider`
    FOREIGN KEY (`provider_id`) REFERENCES `users`      (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_bk_service`
    FOREIGN KEY (`service_id`)  REFERENCES `services`   (`id`),
  CONSTRAINT `fk_bk_address`
    FOREIGN KEY (`address_id`)  REFERENCES `addresses`  (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 9. BOOKING STATUS HISTORY
-- Audit log of every status change on a booking (who changed it, when, and why).
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `booking_status_history` (
  `id`         INT          NOT NULL AUTO_INCREMENT,
  `booking_id` INT          NOT NULL,
  `status`     ENUM('pending','accepted','in_progress','completed','cancelled') NOT NULL,
  `changed_by` INT          NOT NULL,   -- FK → users (whoever triggered the change)
  `note`       VARCHAR(255) NULL,       -- Optional reason / remark
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_bsh_booking` (`booking_id`),
  CONSTRAINT `fk_bsh_booking`
    FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bsh_changed_by`
    FOREIGN KEY (`changed_by`) REFERENCES `users`    (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 10. RATINGS
-- One rating per completed booking, left by the customer.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `ratings` (
  `id`          INT      NOT NULL AUTO_INCREMENT,
  `booking_id`  INT      NOT NULL,   -- 1-to-1; booking must be 'completed'
  `customer_id` INT      NOT NULL,
  `provider_id` INT      NOT NULL,
  `rating`      TINYINT  NOT NULL CHECK (`rating` BETWEEN 1 AND 5),
  `comment`     TEXT     NULL,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE  KEY `uq_rating_booking`  (`booking_id`),   -- one rating per booking
  INDEX   `idx_rating_provider`    (`provider_id`),
  CONSTRAINT `fk_rating_booking`
    FOREIGN KEY (`booking_id`)  REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rating_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `users`    (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rating_provider`
    FOREIGN KEY (`provider_id`) REFERENCES `users`    (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==============================================================================
-- 11. CHAT MESSAGES
-- Real-time messages between customer and provider on a booking thread.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS `chat_messages` (
  `id`         INT          NOT NULL AUTO_INCREMENT,
  `booking_id` INT          NOT NULL,   -- conversation is scoped to a booking
  `sender_id`  INT          NOT NULL,
  `message`    TEXT         NOT NULL,
  `is_read`    BOOLEAN      NOT NULL DEFAULT FALSE,
  `created_at` TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_chat_booking` (`booking_id`),
  INDEX `idx_chat_sender`  (`sender_id`),
  CONSTRAINT `fk_chat_booking`
    FOREIGN KEY (`booking_id`) REFERENCES `bookings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_sender`
    FOREIGN KEY (`sender_id`)  REFERENCES `users`    (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==============================================================================
-- SEED DATA
-- ==============================================================================

-- ── Service Categories ────────────────────────────────────────────────────────
INSERT INTO `service_categories` (`name`, `slug`, `description`, `icon`) VALUES
  ('Plumbing',        'plumbing',        'Pipe repairs, leaks, installations, and bathroom fittings.',                'Droplets'),
  ('Electrical',      'electrical',      'Wiring, lighting fixtures, circuit repairs, and electrical safety.',        'Zap'),
  ('AC Repair',       'ac-repair',       'Air conditioning servicing, gas refill, cooling repairs, installation.',   'Wind'),
  ('Cleaning',        'cleaning',        'Deep home cleaning, sofa sanitation, kitchen and bathroom scrubbing.',      'Sparkles'),
  ('Maid',            'maid',            'Housekeeping, daily household chores, and dusting assistance.',             'Home'),
  ('Carpentry',       'carpentry',       'Custom furniture repairs, door fittings, lock setup, and woodwork.',        'Hammer'),
  ('Appliance Repair','appliance-repair','Washing machine, refrigerator, microwave, and TV diagnostics.',             'Cpu')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`), `icon` = VALUES(`icon`);

-- ── Services (representative list per category) ───────────────────────────────
INSERT INTO `services` (`category_id`, `name`, `description`, `base_price`) VALUES
  -- Plumbing (category 1)
  (1, 'Pipe Leak Fix',           'Repair leaking or burst pipes.',                            299.00),
  (1, 'Tap/Faucet Installation', 'Install or replace taps and faucets.',                      199.00),
  (1, 'Bathroom Fitting',        'Full bathroom plumbing fixture installation.',               599.00),
  (1, 'Drain Unclogging',        'Clear blocked drains and sewage pipes.',                    249.00),
  -- Electrical (category 2)
  (2, 'Wiring & Rewiring',       'New wiring or rewiring of rooms.',                          499.00),
  (2, 'Fan Installation',        'Install ceiling or table fans.',                            149.00),
  (2, 'Switchboard Repair',      'Fix or replace electrical boards and switches.',            199.00),
  (2, 'MCB/Fuse Replacement',    'Replace tripped MCB or blown fuses.',                       149.00),
  -- AC Repair (category 3)
  (3, 'AC Service & Cleaning',   'Complete AC servicing with filter and coil cleaning.',      499.00),
  (3, 'Gas Refill (Recharge)',   'Refrigerant recharge for cooling efficiency.',              799.00),
  (3, 'AC Installation',         'Mount and install new air conditioner unit.',               999.00),
  (3, 'AC Repair',               'Diagnose and fix AC issues.',                               599.00),
  -- Cleaning (category 4)
  (4, 'Deep Home Cleaning',      'Full home deep clean including kitchen and bathrooms.',     999.00),
  (4, 'Sofa/Carpet Cleaning',    'Professional sofa and carpet sanitization.',                499.00),
  (4, 'Kitchen Deep Clean',      'Degrease and scrub kitchen surfaces and appliances.',       699.00),
  -- Maid (category 5)
  (5, 'Daily Housekeeping',      'Sweeping, mopping, and dusting on a daily basis.',          199.00),
  (5, 'Utensil Washing',         'Regular utensil cleaning assistance.',                      149.00),
  -- Carpentry (category 6)
  (6, 'Furniture Repair',        'Fix broken or wobbly furniture.',                           299.00),
  (6, 'Door/Window Fitting',     'Install or repair doors and window frames.',                399.00),
  (6, 'Lock Installation',       'Fit new locks, handles, and door hardware.',                249.00),
  -- Appliance Repair (category 7)
  (7, 'Washing Machine Repair',  'Diagnose and repair washing machine faults.',               499.00),
  (7, 'Refrigerator Repair',     'Fix cooling, compressor, or door seal issues.',             549.00),
  (7, 'Microwave Repair',        'Repair heating element, magnetron, or control panel.',      399.00),
  (7, 'TV Repair',               'Screen, power, and circuit board repair for TVs.',          449.00)
ON DUPLICATE KEY UPDATE `base_price` = VALUES(`base_price`);
