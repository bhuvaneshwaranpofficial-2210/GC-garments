-- Stage 6 Master Implementation: SEO Slugs, Marketing Attribution, Persistent Commerce Carts, Newsletter Subscribers & Post-Delivery Review Invites

ALTER TABLE `products`
  ADD COLUMN IF NOT EXISTS `slug` VARCHAR(180) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS `products_slug_key` ON `products`(`slug`);

ALTER TABLE `commerce_orders`
  ADD COLUMN IF NOT EXISTS `attribution_source` VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS `attribution_medium` VARCHAR(64) NULL,
  ADD COLUMN IF NOT EXISTS `attribution_campaign` VARCHAR(120) NULL,
  ADD COLUMN IF NOT EXISTS `landing_page` VARCHAR(255) NULL;

CREATE TABLE IF NOT EXISTS `commerce_carts` (
  `cart_id` VARCHAR(64) NOT NULL,
  `customer_id` VARCHAR(64) NOT NULL,
  `customer_phone` VARCHAR(32) NOT NULL DEFAULT '',
  `items_json` JSON NOT NULL,
  `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `status` VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  `abandoned_reminder_sent_at` DATETIME(3) NULL,
  `reminder_count` INT NOT NULL DEFAULT 0,
  `attribution_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`cart_id`),
  UNIQUE INDEX `commerce_carts_customer_id_key`(`customer_id`),
  INDEX `commerce_carts_status_updated_at_idx`(`status`, `updated_at`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `newsletter_subscribers` (
  `subscriber_id` VARCHAR(64) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `status` VARCHAR(24) NOT NULL DEFAULT 'SUBSCRIBED',
  `source` VARCHAR(64) NOT NULL DEFAULT 'FOOTER',
  `consent_timestamp` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `unsubscribed_at` DATETIME(3) NULL,
  `unsubscribe_token` VARCHAR(64) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`subscriber_id`),
  UNIQUE INDEX `newsletter_subscribers_email_key`(`email`),
  UNIQUE INDEX `newsletter_subscribers_unsubscribe_token_key`(`unsubscribe_token`),
  INDEX `newsletter_subscribers_status_created_at_idx`(`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `post_delivery_review_invites` (
  `invite_id` VARCHAR(64) NOT NULL,
  `order_id` VARCHAR(64) NOT NULL,
  `customer_id` VARCHAR(64) NOT NULL DEFAULT '',
  `recipient_phone` VARCHAR(32) NOT NULL DEFAULT '',
  `channel` VARCHAR(24) NOT NULL DEFAULT 'WHATSAPP',
  `status` VARCHAR(24) NOT NULL DEFAULT 'SENT',
  `sent_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`invite_id`),
  UNIQUE INDEX `post_delivery_review_invites_order_id_key`(`order_id`),
  INDEX `post_delivery_review_invites_status_sent_at_idx`(`status`, `sent_at`)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
