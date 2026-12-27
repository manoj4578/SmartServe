USE smartserve_db;

-- 10. RATINGS (One rating per completed booking)
CREATE TABLE ratings (
  id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  customer_id INT NOT NULL,
  provider_id INT NOT NULL,
  rating TINYINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_rating_booking (booking_id),
  INDEX idx_rating_provider (provider_id),
  CONSTRAINT fk_rating_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
  CONSTRAINT fk_rating_customer
    FOREIGN KEY (customer_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_rating_provider
    FOREIGN KEY (provider_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. CHAT MESSAGES (Live customer-provider messaging)
CREATE TABLE chat_messages (
  id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  sender_id INT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_chat_booking (booking_id),
  INDEX idx_chat_sender (sender_id),
  CONSTRAINT fk_chat_booking
    FOREIGN KEY (booking_id) REFERENCES bookings (id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_sender
    FOREIGN KEY (sender_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==============================================================
-- DEFAULT SEED DATA (Service Categories & Live Services)
-- ==============================================================

INSERT INTO service_categories (id, name, slug, description, icon) VALUES
  (1, 'Plumbing',        'plumbing',        'Pipe repairs, leaks, installations, and bathroom fittings.',                'Droplets'),
  (2, 'Electrical',      'electrical',      'Wiring, lighting fixtures, circuit repairs, and electrical safety.',        'Zap'),
  (3, 'AC Repair',       'ac-repair',       'Air conditioning servicing, gas refill, cooling repairs, installation.',   'Wind'),
  (4, 'Cleaning',        'cleaning',        'Deep home cleaning, sofa sanitation, kitchen and bathroom scrubbing.',      'Sparkles'),
  (5, 'Maid',            'maid',            'Housekeeping, daily household chores, and dusting assistance.',             'Home'),
  (6, 'Carpentry',       'carpentry',       'Custom furniture repairs, door fittings, lock setup, and woodwork.',        'Hammer'),
  (7, 'Appliance Repair','appliance-repair','Washing machine, refrigerator, microwave, and TV diagnostics.',             'Cpu')
ON DUPLICATE KEY UPDATE description = VALUES(description), icon = VALUES(icon);

INSERT INTO services (category_id, name, description, base_price) VALUES
  (1, 'Pipe Leak Fix',           'Repair leaking or burst pipes.',                            299.00),
  (1, 'Tap/Faucet Installation', 'Install or replace taps and faucets.',                      199.00),
  (1, 'Bathroom Fitting',        'Full bathroom plumbing fixture installation.',               599.00),
  (1, 'Drain Unclogging',        'Clear blocked drains and sewage pipes.',                    249.00),
  (2, 'Wiring & Rewiring',       'New wiring or rewiring of rooms.',                          499.00),
  (2, 'Fan Installation',        'Install ceiling or table fans.',                            149.00),
  (2, 'Switchboard Repair',      'Fix or replace electrical boards and switches.',            199.00),
  (2, 'MCB/Fuse Replacement',    'Replace tripped MCB or blown fuses.',                       149.00),
  (3, 'AC Service & Cleaning',   'Complete AC servicing with filter and coil cleaning.',      499.00),
  (3, 'Gas Refill (Recharge)',   'Refrigerant recharge for cooling efficiency.',              799.00),
  (3, 'AC Installation',         'Mount and install new air conditioner unit.',               999.00),
  (3, 'AC Repair',               'Diagnose and fix AC issues.',                               599.00),
  (4, 'Deep Home Cleaning',      'Full home deep clean including kitchen and bathrooms.',     999.00),
  (4, 'Sofa/Carpet Cleaning',    'Professional sofa and carpet sanitization.',                499.00),
  (4, 'Kitchen Deep Clean',      'Degrease and scrub kitchen surfaces and appliances.',       699.00),
  (5, 'Daily Housekeeping',      'Sweeping, mopping, and dusting on a daily basis.',          199.00),
  (5, 'Utensil Washing',         'Regular utensil cleaning assistance.',                      149.00),
  (6, 'Furniture Repair',        'Fix broken or wobbly furniture.',                           299.00),
  (6, 'Door/Window Fitting',     'Install or repair doors and window frames.',                399.00),
  (6, 'Lock Installation',       'Fit new locks, handles, and door hardware.',                249.00),
  (7, 'Washing Machine Repair',  'Diagnose and repair washing machine faults.',               499.00),
  (7, 'Refrigerator Repair',     'Fix cooling, compressor, or door seal issues.',             549.00),
  (7, 'Microwave Repair',        'Repair heating element, magnetron, or control panel.',      399.00),
  (7, 'TV Repair',               'Screen, power, and circuit board repair for TVs.',          449.00)
ON DUPLICATE KEY UPDATE base_price = VALUES(base_price);