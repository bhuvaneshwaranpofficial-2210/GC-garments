-- CreateTable
CREATE TABLE `branches` (
    `branch_id` VARCHAR(32) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `address` TEXT NOT NULL DEFAULT '',
    `phone` VARCHAR(32) NOT NULL DEFAULT '',
    `manager_name` VARCHAR(120) NOT NULL DEFAULT '',
    `status` ENUM('ACTIVE', 'INACTIVE', 'PLANNED') NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `branches_status_idx`(`status`),
    PRIMARY KEY (`branch_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `code` VARCHAR(32) NOT NULL,
    `display_name` VARCHAR(80) NOT NULL,
    `description` VARCHAR(255) NOT NULL DEFAULT '',

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `code` VARCHAR(32) NOT NULL,
    `description` VARCHAR(255) NOT NULL DEFAULT '',

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `role_code` VARCHAR(32) NOT NULL,
    `permission_code` VARCHAR(32) NOT NULL,

    PRIMARY KEY (`role_code`, `permission_code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_users` (
    `user_id` VARCHAR(48) NOT NULL,
    `username` VARCHAR(80) NOT NULL,
    `full_name` VARCHAR(160) NOT NULL,
    `email` VARCHAR(160) NOT NULL DEFAULT '',
    `phone` VARCHAR(32) NOT NULL DEFAULT '',
    `password_hash` VARCHAR(255) NOT NULL,
    `role_code` VARCHAR(32) NOT NULL,
    `customer_id` VARCHAR(48) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `token_version` INTEGER NOT NULL DEFAULT 0,
    `last_login_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `staff_users_username_key`(`username`),
    INDEX `staff_users_phone_idx`(`phone`),
    INDEX `staff_users_role_code_idx`(`role_code`),
    INDEX `staff_users_customer_id_idx`(`customer_id`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_branch_access` (
    `user_id` VARCHAR(48) NOT NULL,
    `branch_id` VARCHAR(32) NOT NULL,

    PRIMARY KEY (`user_id`, `branch_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `activity_logs` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `actor_id` VARCHAR(48) NULL,
    `actor_name` VARCHAR(120) NOT NULL,
    `actor_role` VARCHAR(32) NOT NULL DEFAULT '',
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `entity_type` VARCHAR(48) NOT NULL,
    `entity_id` VARCHAR(64) NOT NULL,
    `action` VARCHAR(48) NOT NULL,
    `details_json` JSON NULL,
    `ip_address` VARCHAR(64) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `activity_logs_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    INDEX `activity_logs_branch_id_created_at_idx`(`branch_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customers` (
    `customer_id` VARCHAR(48) NOT NULL,
    `old_r_no` VARCHAR(48) NOT NULL DEFAULT '',
    `customer_name` VARCHAR(180) NOT NULL,
    `relationship_type` ENUM('W/O', 'D/O', 'S/O', 'None') NOT NULL DEFAULT 'None',
    `husband_name` VARCHAR(160) NOT NULL DEFAULT '',
    `father_name` VARCHAR(160) NOT NULL DEFAULT '',
    `primary_phone` VARCHAR(32) NOT NULL,
    `secondary_phone` VARCHAR(32) NOT NULL DEFAULT '',
    `additional_phones_json` JSON NULL,
    `measurement_unit` ENUM('in', 'cm') NOT NULL DEFAULT 'in',
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `customers_old_r_no_idx`(`old_r_no`),
    INDEX `customers_customer_name_idx`(`customer_name`),
    INDEX `customers_primary_phone_idx`(`primary_phone`),
    INDEX `customers_is_archived_idx`(`is_archived`),
    PRIMARY KEY (`customer_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_phones` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `customer_id` VARCHAR(48) NOT NULL,
    `slot_type` ENUM('PRIMARY', 'SECONDARY', 'ADDITIONAL') NOT NULL,
    `slot_order` TINYINT NOT NULL DEFAULT 1,
    `raw_phone` VARCHAR(32) NOT NULL,
    `normalized_10` VARCHAR(16) NOT NULL,

    INDEX `customer_phones_normalized_10_idx`(`normalized_10`),
    UNIQUE INDEX `customer_phones_customer_id_normalized_10_key`(`customer_id`, `normalized_10`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_addresses` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `customer_id` VARCHAR(48) NOT NULL,
    `label` VARCHAR(32) NOT NULL DEFAULT 'DEFAULT',
    `door_no` VARCHAR(64) NOT NULL DEFAULT '',
    `street` VARCHAR(180) NOT NULL DEFAULT '',
    `area_location` VARCHAR(180) NOT NULL DEFAULT '',
    `city` VARCHAR(100) NOT NULL DEFAULT '',
    `district` VARCHAR(100) NOT NULL DEFAULT '',
    `state` VARCHAR(100) NOT NULL DEFAULT '',
    `pin_code` VARCHAR(16) NOT NULL DEFAULT '',
    `full_address` TEXT NOT NULL DEFAULT '',
    `is_default` BOOLEAN NOT NULL DEFAULT true,

    INDEX `customer_addresses_customer_id_is_default_idx`(`customer_id`, `is_default`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_measurements` (
    `customer_id` VARCHAR(48) NOT NULL,
    `unit` ENUM('in', 'cm') NOT NULL DEFAULT 'in',
    `long_dress_json` JSON NOT NULL,
    `conversion_template_json` JSON NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`customer_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customer_history` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `customer_id` VARCHAR(48) NOT NULL,
    `action` VARCHAR(24) NOT NULL,
    `note` TEXT NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `customer_history_customer_id_created_at_idx`(`customer_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` VARCHAR(48) NOT NULL,
    `serial_number` VARCHAR(48) NOT NULL DEFAULT '',
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `idempotency_key` VARCHAR(120) NULL,
    `order_source` ENUM('ONLINE', 'OFFLINE') NOT NULL DEFAULT 'OFFLINE',
    `status` VARCHAR(32) NOT NULL DEFAULT 'NEW',
    `order_status` VARCHAR(32) NOT NULL DEFAULT 'CONFIRMED',
    `production_status` VARCHAR(32) NOT NULL DEFAULT 'AWAITING_CUTTING',
    `fulfillment_status` VARCHAR(32) NOT NULL DEFAULT 'NOT_READY',
    `current_step` TINYINT NOT NULL DEFAULT 1,
    `customer_id` VARCHAR(48) NULL,
    `raw_customer_id` VARCHAR(48) NOT NULL DEFAULT '',
    `old_r_no` VARCHAR(48) NOT NULL DEFAULT '',
    `bill_number` VARCHAR(48) NOT NULL,
    `order_date_str` VARCHAR(20) NOT NULL DEFAULT '',
    `due_date_str` VARCHAR(20) NOT NULL DEFAULT '',
    `customer_name_snap` VARCHAR(180) NOT NULL,
    `customer_phone_snap` VARCHAR(32) NOT NULL,
    `customer_address_snap` TEXT NOT NULL DEFAULT '',
    `customer_email_snap` VARCHAR(160) NOT NULL DEFAULT '',
    `customer_snapshot_json` JSON NULL,
    `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `stitching_charges` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `material_charges` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `design_charges` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `other_charges` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `discount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `grand_total` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `advance_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `amount_paid` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `balance_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `payment_method` VARCHAR(32) NOT NULL DEFAULT 'Cash',
    `payment_status` ENUM('PAID', 'PARTIAL', 'UNPAID') NOT NULL DEFAULT 'UNPAID',
    `priority` ENUM('Normal', 'Urgent', 'Express') NOT NULL DEFAULT 'Normal',
    `priority_surcharge` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `priority_snapshot_json` JSON NULL,
    `delivery_notes` TEXT NOT NULL DEFAULT '',
    `referral_id` VARCHAR(48) NOT NULL DEFAULT '',
    `referred_by` VARCHAR(120) NOT NULL DEFAULT '',
    `referral_notes` TEXT NOT NULL DEFAULT '',
    `cutting_is_noted` BOOLEAN NOT NULL DEFAULT false,
    `cutting_details_json` JSON NULL,
    `stitching_details_json` JSON NULL,
    `qc_details_json` JSON NULL,
    `dispatch_details_json` JSON NULL,
    `capacity_override_json` JSON NULL,
    `customization_snap_json` JSON NULL,
    `garment_quantities_json` JSON NULL,
    `production_milestones_json` JSON NULL,
    `notification_history_json` JSON NULL,
    `reference_images_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `orders_idempotency_key_key`(`idempotency_key`),
    INDEX `orders_branch_id_status_idx`(`branch_id`, `status`),
    INDEX `orders_customer_id_idx`(`customer_id`),
    INDEX `orders_raw_customer_id_idx`(`raw_customer_id`),
    INDEX `orders_bill_number_idx`(`bill_number`),
    INDEX `orders_customer_phone_snap_idx`(`customer_phone_snap`),
    INDEX `orders_order_source_created_at_idx`(`order_source`, `created_at`),
    INDEX `orders_order_date_str_idx`(`order_date_str`),
    INDEX `orders_due_date_str_idx`(`due_date_str`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `id` VARCHAR(64) NOT NULL,
    `order_id` VARCHAR(48) NOT NULL,
    `product_id` VARCHAR(48) NULL,
    `category` VARCHAR(80) NOT NULL DEFAULT '',
    `item_name` VARCHAR(180) NOT NULL,
    `description` TEXT NOT NULL DEFAULT '',
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `rate` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `amount` DECIMAL(12, 2) NOT NULL DEFAULT 0,

    INDEX `order_items_order_id_idx`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_garment_specs` (
    `id` VARCHAR(64) NOT NULL,
    `order_id` VARCHAR(48) NOT NULL,
    `garment_number` INTEGER NOT NULL,
    `category` VARCHAR(80) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `sleeve_type` VARCHAR(120) NOT NULL DEFAULT '',
    `garment_type` VARCHAR(120) NOT NULL DEFAULT '',
    `slit` VARCHAR(32) NOT NULL DEFAULT 'No',
    `zip` VARCHAR(32) NOT NULL DEFAULT 'No',
    `lining` VARCHAR(32) NOT NULL DEFAULT 'Yes',
    `neck_type` VARCHAR(64) NOT NULL DEFAULT 'Standard',
    `front_neck_design` VARCHAR(180) NOT NULL DEFAULT '',
    `back_neck_design` VARCHAR(180) NOT NULL DEFAULT '',
    `front_hook_or_back` VARCHAR(48) NOT NULL DEFAULT 'Front Hook',
    `neck_depth_notes` TEXT NOT NULL DEFAULT '',
    `fitting` VARCHAR(48) NOT NULL DEFAULT 'M+',
    `bottom_style` VARCHAR(64) NOT NULL DEFAULT 'Salwar',
    `regional_style` VARCHAR(64) NOT NULL DEFAULT '',
    `cutting_status` VARCHAR(32) NOT NULL DEFAULT 'Pending',
    `stitching_details_json` JSON NULL,
    `reference_images_json` JSON NULL,
    `customer_instructions` TEXT NOT NULL DEFAULT '',
    `tailor_instructions` TEXT NOT NULL DEFAULT '',
    `special_design_notes` TEXT NOT NULL DEFAULT '',

    INDEX `order_garment_specs_order_id_garment_number_idx`(`order_id`, `garment_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_garment_materials` (
    `id` VARCHAR(64) NOT NULL,
    `garment_spec_id` VARCHAR(64) NOT NULL,
    `category` VARCHAR(64) NOT NULL DEFAULT '',
    `name` VARCHAR(120) NOT NULL DEFAULT '',
    `quantity` VARCHAR(64) NOT NULL DEFAULT '',
    `source` VARCHAR(48) NOT NULL DEFAULT '',
    `received_status` VARCHAR(32) NOT NULL DEFAULT '',
    `notes` TEXT NOT NULL DEFAULT '',

    INDEX `order_garment_materials_garment_spec_id_idx`(`garment_spec_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `measurement_snapshots` (
    `order_id` VARCHAR(48) NOT NULL,
    `source_id` VARCHAR(64) NOT NULL DEFAULT '',
    `name` VARCHAR(160) NOT NULL DEFAULT '',
    `unit` ENUM('in', 'cm') NOT NULL DEFAULT 'in',
    `measured_date` VARCHAR(20) NOT NULL DEFAULT '',
    `shoulder` DECIMAL(6, 2) NULL,
    `chest` DECIMAL(6, 2) NULL,
    `bust` DECIMAL(6, 2) NULL,
    `upper_bust` DECIMAL(6, 2) NULL,
    `under_bust` DECIMAL(6, 2) NULL,
    `sh_lower_chest` DECIMAL(6, 2) NULL,
    `sh_upper_hip` DECIMAL(6, 2) NULL,
    `waist` DECIMAL(6, 2) NULL,
    `hip` DECIMAL(6, 2) NULL,
    `armhole` DECIMAL(6, 2) NULL,
    `sleeve_length` DECIMAL(6, 2) NULL,
    `sleeve_round` DECIMAL(6, 2) NULL,
    `bicep` DECIMAL(6, 2) NULL,
    `elbow` DECIMAL(6, 2) NULL,
    `wrist` DECIMAL(6, 2) NULL,
    `blouse_length` DECIMAL(6, 2) NULL,
    `top_length` DECIMAL(6, 2) NULL,
    `front_length` DECIMAL(6, 2) NULL,
    `back_length` DECIMAL(6, 2) NULL,
    `front_neck_depth` DECIMAL(6, 2) NULL,
    `back_neck_depth` DECIMAL(6, 2) NULL,
    `front_neck_width` DECIMAL(6, 2) NULL,
    `back_neck_width` DECIMAL(6, 2) NULL,
    `lower_waist` DECIMAL(6, 2) NULL,
    `lower_hip` DECIMAL(6, 2) NULL,
    `thigh` DECIMAL(6, 2) NULL,
    `knee` DECIMAL(6, 2) NULL,
    `calf` DECIMAL(6, 2) NULL,
    `ankle` DECIMAL(6, 2) NULL,
    `bottom_length` DECIMAL(6, 2) NULL,
    `inseam` DECIMAL(6, 2) NULL,
    `outseam` DECIMAL(6, 2) NULL,
    `crotch` DECIMAL(6, 2) NULL,
    `notes` TEXT NOT NULL DEFAULT '',
    `raw_measurements_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`order_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `measurement_custom_fields` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(48) NOT NULL,
    `field_key` VARCHAR(48) NOT NULL,
    `code` VARCHAR(24) NOT NULL DEFAULT '',
    `label` VARCHAR(120) NOT NULL,
    `value_str` VARCHAR(48) NOT NULL DEFAULT '',
    `note` VARCHAR(255) NOT NULL DEFAULT '',

    INDEX `measurement_custom_fields_order_id_idx`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_notes` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(48) NOT NULL,
    `note_type` VARCHAR(32) NOT NULL DEFAULT 'AMENDMENT',
    `author` VARCHAR(120) NOT NULL DEFAULT 'STAFF',
    `content` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_notes_order_id_created_at_idx`(`order_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_status_history` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(48) NOT NULL,
    `from_status` VARCHAR(40) NOT NULL,
    `to_status` VARCHAR(40) NOT NULL,
    `stage` VARCHAR(24) NOT NULL,
    `changed_by` VARCHAR(120) NOT NULL,
    `role` VARCHAR(32) NOT NULL DEFAULT '',
    `note` TEXT NOT NULL DEFAULT '',
    `changed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_status_history_order_id_changed_at_idx`(`order_id`, `changed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bottom_wear_records` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(48) NOT NULL,
    `bottom_type` VARCHAR(64) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `identification_color` VARCHAR(48) NOT NULL DEFAULT '',
    `measurements_json` JSON NULL,
    `converted_measurements_json` JSON NULL,

    INDEX `bottom_wear_records_order_id_idx`(`order_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `manual_conversions` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(48) NOT NULL,
    `conversion_type` VARCHAR(32) NOT NULL,
    `garment_key` VARCHAR(64) NOT NULL DEFAULT 'DEFAULT',
    `customer_id` VARCHAR(48) NOT NULL DEFAULT '',
    `customer_name` VARCHAR(180) NOT NULL DEFAULT '',
    `bill_number` VARCHAR(48) NOT NULL DEFAULT '',
    `unit` ENUM('in', 'cm') NOT NULL DEFAULT 'in',
    `worksheet_json` JSON NOT NULL,
    `updated_by` VARCHAR(120) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `manual_conversions_customer_id_idx`(`customer_id`),
    UNIQUE INDEX `manual_conversions_order_id_conversion_type_garment_key_key`(`order_id`, `conversion_type`, `garment_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `categories` (
    `id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `subtitle` VARCHAR(160) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL DEFAULT '',
    `banner_media_id` VARCHAR(48) NULL,
    `display_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `categories_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `collections` (
    `id` VARCHAR(48) NOT NULL,
    `slug` VARCHAR(64) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` TEXT NOT NULL DEFAULT '',
    `cover_media_id` VARCHAR(48) NULL,
    `display_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `collections_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `products` (
    `product_id` VARCHAR(48) NOT NULL,
    `sku` VARCHAR(64) NOT NULL,
    `name` VARCHAR(180) NOT NULL,
    `category_name` VARCHAR(80) NOT NULL,
    `category_id` VARCHAR(48) NULL,
    `collection_id` VARCHAR(48) NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `mrp` DECIMAL(12, 2) NULL,
    `cost_price` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `publication_status` ENUM('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'UNPUBLISHED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `availability` ENUM('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'MADE_TO_ORDER') NOT NULL DEFAULT 'MADE_TO_ORDER',
    `customizable` BOOLEAN NOT NULL DEFAULT true,
    `main_image` VARCHAR(255) NOT NULL DEFAULT '',
    `images_json` JSON NULL,
    `description` TEXT NOT NULL DEFAULT '',
    `fabric_note` TEXT NOT NULL DEFAULT '',
    `fabric` VARCHAR(80) NOT NULL DEFAULT '',
    `occasion` VARCHAR(80) NOT NULL DEFAULT '',
    `embellishment` VARCHAR(80) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `products_sku_key`(`sku`),
    INDEX `products_category_name_idx`(`category_name`),
    INDEX `products_publication_status_is_active_idx`(`publication_status`, `is_active`),
    PRIMARY KEY (`product_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_variants` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `product_id` VARCHAR(48) NOT NULL,
    `sku` VARCHAR(64) NOT NULL,
    `size` VARCHAR(32) NOT NULL,
    `color` VARCHAR(48) NOT NULL DEFAULT 'Standard',
    `stock` INTEGER NOT NULL DEFAULT 0,
    `availability` ENUM('IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'MADE_TO_ORDER') NOT NULL DEFAULT 'IN_STOCK',
    `price_adjustment` DECIMAL(10, 2) NOT NULL DEFAULT 0,

    INDEX `product_variants_sku_idx`(`sku`),
    UNIQUE INDEX `product_variants_product_id_sku_key`(`product_id`, `sku`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_gallery_images` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `product_id` VARCHAR(48) NOT NULL,
    `media_id` VARCHAR(48) NULL,
    `url` VARCHAR(255) NOT NULL,
    `angle` VARCHAR(16) NOT NULL DEFAULT 'front',
    `mime_type` VARCHAR(32) NOT NULL DEFAULT '',
    `size` INTEGER NOT NULL DEFAULT 0,
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `product_gallery_images_product_id_sort_order_idx`(`product_id`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_reviews` (
    `review_id` VARCHAR(48) NOT NULL,
    `product_id` VARCHAR(48) NOT NULL,
    `customer_id` VARCHAR(48) NOT NULL,
    `customer_display_name` VARCHAR(160) NOT NULL,
    `rating` TINYINT NOT NULL,
    `title` VARCHAR(180) NOT NULL DEFAULT '',
    `comment` TEXT NOT NULL,
    `verified_purchase` BOOLEAN NOT NULL DEFAULT false,
    `moderation_status` VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    `moderated_by` VARCHAR(80) NOT NULL DEFAULT '',
    `moderated_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `product_reviews_moderation_status_idx`(`moderation_status`),
    UNIQUE INDEX `product_reviews_product_id_customer_id_key`(`product_id`, `customer_id`),
    PRIMARY KEY (`review_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_items` (
    `item_id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `category` VARCHAR(80) NOT NULL,
    `unit` VARCHAR(32) NOT NULL,
    `quantity` DECIMAL(12, 3) NOT NULL DEFAULT 0,
    `min_stock` DECIMAL(12, 3) NOT NULL DEFAULT 10,
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `inventory_items_branch_id_category_is_archived_idx`(`branch_id`, `category`, `is_archived`),
    PRIMARY KEY (`item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_movements` (
    `movement_id` VARCHAR(64) NOT NULL,
    `item_id` VARCHAR(48) NOT NULL,
    `item_name` VARCHAR(160) NOT NULL,
    `type` VARCHAR(24) NOT NULL,
    `quantity` DECIMAL(12, 3) NOT NULL,
    `previous_quantity` DECIMAL(12, 3) NOT NULL,
    `new_quantity` DECIMAL(12, 3) NOT NULL,
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `recorded_by` VARCHAR(120) NOT NULL DEFAULT 'SYSTEM',
    `note` TEXT NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stock_movements_item_id_created_at_idx`(`item_id`, `created_at`),
    INDEX `stock_movements_branch_id_created_at_idx`(`branch_id`, `created_at`),
    PRIMARY KEY (`movement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `payment_id` VARCHAR(64) NOT NULL,
    `order_id` VARCHAR(48) NOT NULL,
    `customer_id` VARCHAR(48) NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `payment_type` VARCHAR(24) NOT NULL DEFAULT 'PARTIAL',
    `payment_method` VARCHAR(32) NOT NULL DEFAULT 'CASH',
    `provider` VARCHAR(32) NOT NULL DEFAULT 'MANUAL',
    `transaction_reference` VARCHAR(128) NULL,
    `idempotency_key` VARCHAR(120) NULL,
    `payment_date` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `payment_status` VARCHAR(24) NOT NULL DEFAULT 'VERIFIED',
    `received_by` VARCHAR(120) NOT NULL DEFAULT 'STAFF',
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `notes` TEXT NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payments_idempotency_key_key`(`idempotency_key`),
    INDEX `payments_order_id_idx`(`order_id`),
    INDEX `payments_branch_id_payment_date_idx`(`branch_id`, `payment_date`),
    UNIQUE INDEX `payments_provider_transaction_reference_key`(`provider`, `transaction_reference`),
    PRIMARY KEY (`payment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailors` (
    `id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `phone` VARCHAR(32) NOT NULL,
    `specialization` VARCHAR(160) NOT NULL,
    `experience_years` INTEGER NOT NULL DEFAULT 5,
    `default_piece_rate` DECIMAL(10, 2) NOT NULL DEFAULT 250,
    `availability` VARCHAR(24) NOT NULL DEFAULT 'Available',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `notes` TEXT NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `tailors_branch_id_active_idx`(`branch_id`, `active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `production_jobs` (
    `job_id` VARCHAR(64) NOT NULL,
    `order_id` VARCHAR(48) NOT NULL,
    `order_item_id` VARCHAR(64) NOT NULL,
    `customer_id` VARCHAR(48) NOT NULL,
    `customer_name` VARCHAR(180) NOT NULL,
    `garment_type` VARCHAR(120) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `measurement_snap_json` JSON NOT NULL,
    `conversion_inst_json` JSON NOT NULL,
    `bottom_wear_json` JSON NULL,
    `assigned_department` VARCHAR(24) NOT NULL DEFAULT 'CUTTING',
    `assigned_employee` VARCHAR(120) NOT NULL DEFAULT '',
    `priority` ENUM('Normal', 'Urgent', 'Express') NOT NULL DEFAULT 'Normal',
    `due_date` VARCHAR(20) NOT NULL DEFAULT '',
    `production_status` VARCHAR(32) NOT NULL DEFAULT 'AWAITING_CUTTING',
    `fulfillment_status` VARCHAR(32) NOT NULL DEFAULT 'NOT_READY',
    `rework_history_json` JSON NULL,
    `transition_history_json` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `production_jobs_order_id_idx`(`order_id`),
    INDEX `production_jobs_assigned_department_production_status_idx`(`assigned_department`, `production_status`),
    PRIMARY KEY (`job_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `production_milestones` (
    `order_id` VARCHAR(48) NOT NULL,
    `milestone_id` VARCHAR(48) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    `completed_by` VARCHAR(120) NOT NULL DEFAULT '',
    `completed_at` DATETIME(3) NULL,
    `notes` TEXT NOT NULL DEFAULT '',

    PRIMARY KEY (`order_id`, `milestone_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `checklist_templates` (
    `template_id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `department` VARCHAR(24) NOT NULL,
    `garment_categories_json` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `checklist_templates_department_is_active_idx`(`department`, `is_active`),
    PRIMARY KEY (`template_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `checklist_template_tasks` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `template_id` VARCHAR(48) NOT NULL,
    `task_id` VARCHAR(48) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `mandatory` BOOLEAN NOT NULL DEFAULT true,
    `order_index` INTEGER NOT NULL DEFAULT 0,

    UNIQUE INDEX `checklist_template_tasks_template_id_task_id_key`(`template_id`, `task_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_checklist_tasks` (
    `order_id` VARCHAR(48) NOT NULL,
    `task_id` VARCHAR(48) NOT NULL,
    `department` VARCHAR(24) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `mandatory` BOOLEAN NOT NULL DEFAULT true,
    `order_index` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    `completed_by` VARCHAR(120) NOT NULL DEFAULT '',
    `completed_at` DATETIME(3) NULL,
    `notes` TEXT NOT NULL DEFAULT '',
    `template_id` VARCHAR(48) NOT NULL DEFAULT '',
    `template_version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `order_checklist_tasks_department_status_idx`(`department`, `status`),
    PRIMARY KEY (`order_id`, `task_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `operational_alerts` (
    `alert_key` VARCHAR(80) NOT NULL,
    `order_id` VARCHAR(48) NOT NULL,
    `department` VARCHAR(32) NOT NULL DEFAULT 'OPERATIONS',
    `type` VARCHAR(32) NOT NULL DEFAULT 'OVERDUE_ORDER',
    `title` VARCHAR(180) NOT NULL,
    `reason` TEXT NOT NULL DEFAULT '',
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `operational_alerts_is_read_order_id_idx`(`is_read`, `order_id`),
    PRIMARY KEY (`alert_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_garments` (
    `garment_id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `category` VARCHAR(80) NOT NULL,
    `description` TEXT NOT NULL DEFAULT '',
    `image_url` VARCHAR(255) NOT NULL DEFAULT '',
    `base_price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `turnaround_days` INTEGER NOT NULL DEFAULT 7,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`garment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_fabrics` (
    `fabric_id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `code` VARCHAR(48) NOT NULL DEFAULT '',
    `category` VARCHAR(64) NOT NULL DEFAULT 'Silk',
    `image_url` VARCHAR(255) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL DEFAULT '',
    `colors_json` JSON NULL,
    `price_per_metre` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `default_metres` DECIMAL(6, 2) NOT NULL DEFAULT 2,
    `compatible_garments_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`fabric_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_designs` (
    `design_id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `code` VARCHAR(48) NOT NULL DEFAULT '',
    `design_category` VARCHAR(32) NOT NULL,
    `image_url` VARCHAR(255) NOT NULL DEFAULT '',
    `description` TEXT NOT NULL DEFAULT '',
    `additional_price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `compatible_garments_json` JSON NULL,
    `display_order` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`design_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_works` (
    `work_id` VARCHAR(48) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` TEXT NOT NULL DEFAULT '',
    `image_url` VARCHAR(255) NOT NULL DEFAULT '',
    `pricing_method` VARCHAR(24) NOT NULL DEFAULT 'FIXED',
    `price` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `compatible_garments_json` JSON NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`work_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tailoring_settings` (
    `key` VARCHAR(32) NOT NULL DEFAULT 'GLOBAL',
    `advance_percentage` INTEGER NOT NULL DEFAULT 50,
    `delivery_charge` DECIMAL(10, 2) NOT NULL DEFAULT 0,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `saved_designs` (
    `design_project_id` VARCHAR(64) NOT NULL,
    `customer_id` VARCHAR(48) NOT NULL,
    `title` VARCHAR(180) NOT NULL,
    `garment_id` VARCHAR(48) NOT NULL,
    `garment_name` VARCHAR(120) NOT NULL,
    `garment_category` VARCHAR(80) NOT NULL,
    `silhouette_view` VARCHAR(16) NOT NULL DEFAULT 'front',
    `silhouette_style` VARCHAR(64) NOT NULL DEFAULT 'Classic',
    `fabric_id` VARCHAR(48) NOT NULL DEFAULT '',
    `fabric_name` VARCHAR(120) NOT NULL DEFAULT '',
    `customer_provided_fabric` BOOLEAN NOT NULL DEFAULT false,
    `color_name` VARCHAR(64) NOT NULL DEFAULT 'Burgundy',
    `color_hex` VARCHAR(16) NOT NULL DEFAULT '#571B2A',
    `front_neck_id` VARCHAR(48) NOT NULL DEFAULT '',
    `front_neck_name` VARCHAR(120) NOT NULL DEFAULT '',
    `back_neck_id` VARCHAR(48) NOT NULL DEFAULT '',
    `back_neck_name` VARCHAR(120) NOT NULL DEFAULT '',
    `sleeve_id` VARCHAR(48) NOT NULL DEFAULT '',
    `sleeve_name` VARCHAR(120) NOT NULL DEFAULT '',
    `sleeve_length` VARCHAR(48) NOT NULL DEFAULT 'Elbow',
    `border_style` VARCHAR(64) NOT NULL DEFAULT 'None',
    `lining_option` VARCHAR(64) NOT NULL DEFAULT 'Cotton Lining',
    `work_ids_json` JSON NULL,
    `work_names_json` JSON NULL,
    `design_notes` TEXT NOT NULL DEFAULT '',
    `preview_config_json` JSON NULL,
    `quotation_snap_json` JSON NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `saved_designs_customer_id_status_idx`(`customer_id`, `status`),
    PRIMARY KEY (`design_project_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `design_approval_history` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `design_project_id` VARCHAR(64) NOT NULL,
    `action` VARCHAR(48) NOT NULL,
    `actor` VARCHAR(120) NOT NULL,
    `note` TEXT NOT NULL DEFAULT '',
    `timestamp_iso` VARCHAR(40) NOT NULL,

    INDEX `design_approval_history_design_project_id_idx`(`design_project_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `site_contents` (
    `key` VARCHAR(80) NOT NULL,
    `section` VARCHAR(32) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `subtitle` TEXT NOT NULL DEFAULT '',
    `body` TEXT NOT NULL DEFAULT '',
    `media_file_ids_json` JSON NULL,
    `seo_title` VARCHAR(180) NOT NULL DEFAULT '',
    `seo_description` VARCHAR(320) NOT NULL DEFAULT '',
    `data_json` JSON NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT true,
    `updated_by` VARCHAR(80) NOT NULL DEFAULT 'SYSTEM',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `site_contents_section_is_published_idx`(`section`, `is_published`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `enquiries` (
    `enquiry_id` VARCHAR(64) NOT NULL,
    `type` VARCHAR(24) NOT NULL DEFAULT 'CONTACT',
    `name` VARCHAR(160) NOT NULL,
    `organization` VARCHAR(160) NOT NULL DEFAULT '',
    `phone` VARCHAR(32) NOT NULL,
    `email` VARCHAR(160) NOT NULL DEFAULT '',
    `estimated_quantity` VARCHAR(48) NOT NULL DEFAULT '',
    `message` TEXT NOT NULL DEFAULT '',
    `status` VARCHAR(24) NOT NULL DEFAULT 'NEW',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `enquiries_type_status_idx`(`type`, `status`),
    PRIMARY KEY (`enquiry_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notification_logs` (
    `notification_id` VARCHAR(64) NOT NULL,
    `channel` VARCHAR(16) NOT NULL,
    `event_type` VARCHAR(48) NOT NULL,
    `order_id` VARCHAR(48) NOT NULL DEFAULT '',
    `customer_id` VARCHAR(48) NOT NULL DEFAULT '',
    `recipient` VARCHAR(64) NOT NULL,
    `template_name` VARCHAR(80) NOT NULL DEFAULT '',
    `message_body` TEXT NOT NULL,
    `idempotency_key` VARCHAR(120) NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    `provider_message_id` VARCHAR(128) NOT NULL DEFAULT '',
    `attempts` INTEGER NOT NULL DEFAULT 1,
    `last_error` TEXT NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `notification_logs_idempotency_key_key`(`idempotency_key`),
    INDEX `notification_logs_order_id_idx`(`order_id`),
    INDEX `notification_logs_status_created_at_idx`(`status`, `created_at`),
    PRIMARY KEY (`notification_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `media_assets` (
    `file_id` VARCHAR(64) NOT NULL,
    `file_key` VARCHAR(255) NOT NULL,
    `original_filename` VARCHAR(160) NOT NULL,
    `mime_type` VARCHAR(32) NOT NULL,
    `file_size` INTEGER NOT NULL,
    `checksum` CHAR(64) NOT NULL,
    `storage_type` VARCHAR(16) NOT NULL DEFAULT 'FILESYSTEM',
    `width` INTEGER NULL,
    `height` INTEGER NULL,
    `category` ENUM('ORDER_REFERENCE', 'CATALOG_PRODUCT', 'DESIGN_STUDIO', 'ATTACHMENT', 'HERO_BANNER', 'CATEGORY_BANNER', 'COLLECTION_COVER', 'PROMO_BANNER', 'EDITORIAL', 'BRAND_ASSET', 'INVENTORY_REFERENCE') NOT NULL DEFAULT 'ORDER_REFERENCE',
    `title` VARCHAR(200) NOT NULL DEFAULT '',
    `alt_text` VARCHAR(300) NOT NULL DEFAULT '',
    `notes` TEXT NOT NULL DEFAULT '',
    `tags_json` JSON NULL,
    `usage_refs_json` JSON NULL,
    `visibility` ENUM('PUBLIC', 'PRIVATE') NOT NULL DEFAULT 'PRIVATE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `branch_id` VARCHAR(32) NOT NULL DEFAULT 'BR-001',
    `uploaded_by` VARCHAR(120) NOT NULL DEFAULT 'SYSTEM',
    `legacy_order_id` VARCHAR(48) NOT NULL DEFAULT '',
    `legacy_customer_id` VARCHAR(48) NOT NULL DEFAULT '',
    `legacy_product_id` VARCHAR(48) NOT NULL DEFAULT '',
    `is_deleted` BOOLEAN NOT NULL DEFAULT false,
    `uploaded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `media_assets_file_key_key`(`file_key`),
    INDEX `media_assets_checksum_idx`(`checksum`),
    INDEX `media_assets_category_visibility_is_deleted_idx`(`category`, `visibility`, `is_deleted`),
    INDEX `media_assets_legacy_order_id_idx`(`legacy_order_id`),
    PRIMARY KEY (`file_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_reference_media` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `order_id` VARCHAR(48) NOT NULL,
    `garment_spec_id` VARCHAR(64) NULL,
    `media_id` VARCHAR(64) NOT NULL,
    `garment_type` VARCHAR(80) NOT NULL DEFAULT '',
    `title` VARCHAR(200) NOT NULL DEFAULT '',
    `notes` TEXT NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `order_reference_media_media_id_idx`(`media_id`),
    UNIQUE INDEX `order_reference_media_order_id_garment_spec_id_media_id_key`(`order_id`, `garment_spec_id`, `media_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `product_media` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `product_id` VARCHAR(48) NOT NULL,
    `media_id` VARCHAR(64) NOT NULL,
    `angle` VARCHAR(16) NOT NULL DEFAULT 'front',
    `is_primary` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NOT NULL DEFAULT 0,

    INDEX `product_media_media_id_idx`(`media_id`),
    UNIQUE INDEX `product_media_product_id_media_id_key`(`product_id`, `media_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `migration_ledger` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `run_id` VARCHAR(64) NOT NULL,
    `entity` VARCHAR(64) NOT NULL,
    `batch_index` INTEGER NOT NULL DEFAULT 0,
    `source_count` INTEGER NOT NULL DEFAULT 0,
    `migrated_count` INTEGER NOT NULL DEFAULT 0,
    `skipped_count` INTEGER NOT NULL DEFAULT 0,
    `error_count` INTEGER NOT NULL DEFAULT 0,
    `status` VARCHAR(24) NOT NULL DEFAULT 'STARTED',
    `checksum` VARCHAR(64) NOT NULL DEFAULT '',
    `details_json` JSON NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,

    INDEX `migration_ledger_entity_status_idx`(`entity`, `status`),
    UNIQUE INDEX `migration_ledger_run_id_entity_batch_index_key`(`run_id`, `entity`, `batch_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_code_fkey` FOREIGN KEY (`role_code`) REFERENCES `roles`(`code`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_code_fkey` FOREIGN KEY (`permission_code`) REFERENCES `permissions`(`code`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_users` ADD CONSTRAINT `staff_users_role_code_fkey` FOREIGN KEY (`role_code`) REFERENCES `roles`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_users` ADD CONSTRAINT `staff_users_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_branch_access` ADD CONSTRAINT `user_branch_access_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `staff_users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_branch_access` ADD CONSTRAINT `user_branch_access_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `activity_logs` ADD CONSTRAINT `activity_logs_actor_id_fkey` FOREIGN KEY (`actor_id`) REFERENCES `staff_users`(`user_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_phones` ADD CONSTRAINT `customer_phones_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_addresses` ADD CONSTRAINT `customer_addresses_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_measurements` ADD CONSTRAINT `customer_measurements_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_history` ADD CONSTRAINT `customer_history_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_garment_specs` ADD CONSTRAINT `order_garment_specs_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_garment_materials` ADD CONSTRAINT `order_garment_materials_garment_spec_id_fkey` FOREIGN KEY (`garment_spec_id`) REFERENCES `order_garment_specs`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `measurement_snapshots` ADD CONSTRAINT `measurement_snapshots_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `measurement_custom_fields` ADD CONSTRAINT `measurement_custom_fields_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `measurement_snapshots`(`order_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_notes` ADD CONSTRAINT `order_notes_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_status_history` ADD CONSTRAINT `order_status_history_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bottom_wear_records` ADD CONSTRAINT `bottom_wear_records_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `manual_conversions` ADD CONSTRAINT `manual_conversions_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `categories` ADD CONSTRAINT `categories_banner_media_id_fkey` FOREIGN KEY (`banner_media_id`) REFERENCES `media_assets`(`file_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `collections` ADD CONSTRAINT `collections_cover_media_id_fkey` FOREIGN KEY (`cover_media_id`) REFERENCES `media_assets`(`file_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `products` ADD CONSTRAINT `products_collection_id_fkey` FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_variants` ADD CONSTRAINT `product_variants_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_gallery_images` ADD CONSTRAINT `product_gallery_images_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_reviews` ADD CONSTRAINT `product_reviews_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_reviews` ADD CONSTRAINT `product_reviews_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_items` ADD CONSTRAINT `inventory_items_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_item_id_fkey` FOREIGN KEY (`item_id`) REFERENCES `inventory_items`(`item_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tailors` ADD CONSTRAINT `tailors_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `production_jobs` ADD CONSTRAINT `production_jobs_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `production_milestones` ADD CONSTRAINT `production_milestones_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `checklist_template_tasks` ADD CONSTRAINT `checklist_template_tasks_template_id_fkey` FOREIGN KEY (`template_id`) REFERENCES `checklist_templates`(`template_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_checklist_tasks` ADD CONSTRAINT `order_checklist_tasks_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `operational_alerts` ADD CONSTRAINT `operational_alerts_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `saved_designs` ADD CONSTRAINT `saved_designs_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`customer_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `design_approval_history` ADD CONSTRAINT `design_approval_history_design_project_id_fkey` FOREIGN KEY (`design_project_id`) REFERENCES `saved_designs`(`design_project_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `media_assets` ADD CONSTRAINT `media_assets_branch_id_fkey` FOREIGN KEY (`branch_id`) REFERENCES `branches`(`branch_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_reference_media` ADD CONSTRAINT `order_reference_media_order_id_fkey` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_reference_media` ADD CONSTRAINT `order_reference_media_garment_spec_id_fkey` FOREIGN KEY (`garment_spec_id`) REFERENCES `order_garment_specs`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_reference_media` ADD CONSTRAINT `order_reference_media_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media_assets`(`file_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_media` ADD CONSTRAINT `product_media_product_id_fkey` FOREIGN KEY (`product_id`) REFERENCES `products`(`product_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product_media` ADD CONSTRAINT `product_media_media_id_fkey` FOREIGN KEY (`media_id`) REFERENCES `media_assets`(`file_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
