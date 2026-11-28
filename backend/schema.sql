-- ==============================================================================
-- FARM2HOME: MySQL 8 Production Database Schema
-- AI-Powered Farmer-to-Consumer Digital Marketplace
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `farm2home` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `farm2home`;

-- 1. USERS
CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `email` VARCHAR(255) NOT NULL UNIQUE,
    `phone` VARCHAR(30) NULL,
    `hashed_password` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `role` ENUM('ADMIN', 'SELLER', 'CONSUMER') NOT NULL DEFAULT 'CONSUMER',
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX `idx_users_email` (`email`),
    INDEX `idx_users_role` (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. SELLER PROFILES
CREATE TABLE IF NOT EXISTS `seller_profiles` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL UNIQUE,
    `farm_name` VARCHAR(200) NOT NULL,
    `farm_address` TEXT NOT NULL,
    `village_town` VARCHAR(100) NULL,
    `district` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `pin_code` VARCHAR(10) NOT NULL,
    `latitude` DOUBLE NOT NULL,
    `longitude` DOUBLE NOT NULL,
    `main_crops` VARCHAR(255) NULL,
    `bank_account_no` VARCHAR(50) NULL,
    `ifsc_code` VARCHAR(20) NULL,
    `verification_doc_url` VARCHAR(255) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED') NOT NULL DEFAULT 'PENDING',
    `admin_notes` TEXT NULL,
    `delivery_radius_km` DOUBLE NOT NULL DEFAULT 25.0,
    `daily_order_capacity` INT NOT NULL DEFAULT 50,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    INDEX `idx_seller_pin_code` (`pin_code`),
    INDEX `idx_seller_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. CONSUMER ADDRESSES
CREATE TABLE IF NOT EXISTS `consumer_addresses` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `label` VARCHAR(50) NOT NULL DEFAULT 'Home',
    `recipient_name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `house_building` VARCHAR(255) NOT NULL,
    `street` VARCHAR(255) NOT NULL,
    `area` VARCHAR(255) NULL,
    `landmark` VARCHAR(255) NULL,
    `city` VARCHAR(100) NOT NULL,
    `district` VARCHAR(100) NULL,
    `state` VARCHAR(100) NOT NULL,
    `pin_code` VARCHAR(10) NOT NULL,
    `latitude` DOUBLE NOT NULL,
    `longitude` DOUBLE NOT NULL,
    `is_default` BOOLEAN NOT NULL DEFAULT FALSE,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
    INDEX `idx_consumer_pin` (`pin_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. CATEGORIES
CREATE TABLE IF NOT EXISTS `categories` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(100) NOT NULL UNIQUE,
    `slug` VARCHAR(100) NOT NULL UNIQUE,
    `description` TEXT NULL,
    `image_url` VARCHAR(255) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. PRODUCTS
CREATE TABLE IF NOT EXISTS `products` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `seller_id` INT NOT NULL,
    `category_id` INT NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `unit` VARCHAR(20) NOT NULL DEFAULT 'kg',
    `price_per_unit` DOUBLE NOT NULL,
    `min_order_quantity` DOUBLE NOT NULL DEFAULT 1.0,
    `stock_quantity` DOUBLE NOT NULL DEFAULT 0.0,
    `harvest_date` DATE NULL,
    `shelf_life_days` INT NOT NULL DEFAULT 5,
    `quality_grade` VARCHAR(20) NOT NULL DEFAULT 'A',
    `is_available` BOOLEAN NOT NULL DEFAULT TRUE,
    `is_approved` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`seller_id`) REFERENCES `seller_profiles` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`),
    INDEX `idx_products_name` (`name`),
    INDEX `idx_products_category` (`category_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. PRODUCT IMAGES
CREATE TABLE IF NOT EXISTS `product_images` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` INT NOT NULL,
    `image_url` VARCHAR(255) NOT NULL,
    `is_primary` BOOLEAN NOT NULL DEFAULT FALSE,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. INVENTORY TRANSACTIONS
CREATE TABLE IF NOT EXISTS `inventory_transactions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` INT NOT NULL,
    `transaction_type` VARCHAR(50) NOT NULL,
    `quantity` DOUBLE NOT NULL,
    `balance_after` DOUBLE NOT NULL,
    `reference_order_id` INT NULL,
    `note` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. DELIVERY SLOTS
CREATE TABLE IF NOT EXISTS `delivery_slots` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `seller_id` INT NOT NULL,
    `day_of_week` INT NOT NULL DEFAULT -1,
    `start_time` VARCHAR(10) NOT NULL,
    `end_time` VARCHAR(10) NOT NULL,
    `slot_label` VARCHAR(50) NOT NULL,
    `max_capacity` INT NOT NULL DEFAULT 15,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (`seller_id`) REFERENCES `seller_profiles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. ORDERS
CREATE TABLE IF NOT EXISTS `orders` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_number` VARCHAR(50) NOT NULL UNIQUE,
    `consumer_id` INT NOT NULL,
    `seller_id` INT NOT NULL,
    `address_id` INT NOT NULL,
    `delivery_slot_id` INT NULL,
    `scheduled_delivery_date` VARCHAR(20) NOT NULL,
    `scheduled_delivery_time_slot` VARCHAR(50) NOT NULL,
    `status` VARCHAR(40) NOT NULL DEFAULT 'ORDER_PLACED',
    `subtotal` DOUBLE NOT NULL,
    `delivery_fee` DOUBLE NOT NULL DEFAULT 0.0,
    `platform_fee` DOUBLE NOT NULL DEFAULT 0.0,
    `total_amount` DOUBLE NOT NULL,
    `cancellation_reason` TEXT NULL,
    `rejected_reason` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`consumer_id`) REFERENCES `users` (`id`),
    FOREIGN KEY (`seller_id`) REFERENCES `seller_profiles` (`id`),
    FOREIGN KEY (`address_id`) REFERENCES `consumer_addresses` (`id`),
    FOREIGN KEY (`delivery_slot_id`) REFERENCES `delivery_slots` (`id`),
    INDEX `idx_order_number` (`order_number`),
    INDEX `idx_order_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. ORDER ITEMS
CREATE TABLE IF NOT EXISTS `order_items` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_id` INT NOT NULL,
    `product_id` INT NOT NULL,
    `product_name` VARCHAR(200) NOT NULL,
    `unit` VARCHAR(20) NOT NULL,
    `unit_price` DOUBLE NOT NULL,
    `quantity` DOUBLE NOT NULL,
    `total_price` DOUBLE NOT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. PAYMENTS
CREATE TABLE IF NOT EXISTS `payments` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_id` INT NOT NULL UNIQUE,
    `payment_method` VARCHAR(30) NOT NULL DEFAULT 'MOCK_TEST',
    `transaction_id` VARCHAR(100) UNIQUE,
    `razorpay_order_id` VARCHAR(100) NULL,
    `razorpay_payment_id` VARCHAR(100) NULL,
    `razorpay_signature` VARCHAR(255) NULL,
    `amount` DOUBLE NOT NULL,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
    `status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `failure_reason` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 12. DELIVERIES
CREATE TABLE IF NOT EXISTS `deliveries` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_id` INT NOT NULL UNIQUE,
    `tracking_number` VARCHAR(50) NOT NULL UNIQUE,
    `status` VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    `distance_km` DOUBLE NOT NULL DEFAULT 0.0,
    `estimated_delivery_time` VARCHAR(50) NULL,
    `actual_delivery_time` VARCHAR(50) NULL,
    `delivery_notes` TEXT NULL,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 13. REVIEWS
CREATE TABLE IF NOT EXISTS `reviews` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `order_id` INT NOT NULL UNIQUE,
    `consumer_id` INT NOT NULL,
    `seller_id` INT NOT NULL,
    `product_id` INT NULL,
    `overall_rating` INT NOT NULL,
    `freshness_rating` INT NOT NULL DEFAULT 5,
    `quality_rating` INT NOT NULL DEFAULT 5,
    `packaging_rating` INT NOT NULL DEFAULT 5,
    `communication_rating` INT NOT NULL DEFAULT 5,
    `comment` TEXT NULL,
    `review_image_url` VARCHAR(255) NULL,
    `is_reported` BOOLEAN NOT NULL DEFAULT FALSE,
    `report_reason` TEXT NULL,
    `is_hidden_by_admin` BOOLEAN NOT NULL DEFAULT FALSE,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`consumer_id`) REFERENCES `users` (`id`),
    FOREIGN KEY (`seller_id`) REFERENCES `seller_profiles` (`id`),
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 14. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS `notifications` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `message` TEXT NOT NULL,
    `notification_type` VARCHAR(50) NOT NULL DEFAULT 'ORDER',
    `is_read` BOOLEAN NOT NULL DEFAULT FALSE,
    `link_url` VARCHAR(255) NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 15. COMPLAINTS
CREATE TABLE IF NOT EXISTS `complaints` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `user_id` INT NOT NULL,
    `order_id` INT NULL,
    `subject` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    `admin_notes` TEXT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 16. REFUNDS
CREATE TABLE IF NOT EXISTS `refunds` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `payment_id` INT NOT NULL,
    `order_id` INT NOT NULL UNIQUE,
    `amount` DOUBLE NOT NULL,
    `reason` TEXT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'INITIATED',
    `transaction_ref` VARCHAR(100) NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`) ON DELETE CASCADE,
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 17. AI PREDICTIONS
CREATE TABLE IF NOT EXISTS `ai_predictions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `prediction_type` VARCHAR(50) NOT NULL,
    `input_payload` TEXT NULL,
    `output_result` TEXT NULL,
    `confidence_score` DOUBLE NULL,
    `product_id` INT NULL,
    `seller_id` INT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 18. PRODUCT PRICE HISTORY
CREATE TABLE IF NOT EXISTS `product_price_history` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `product_id` INT NOT NULL,
    `old_price` DOUBLE NOT NULL,
    `new_price` DOUBLE NOT NULL,
    `changed_by_user_id` INT NOT NULL,
    `reason` VARCHAR(255) NULL,
    `effective_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
