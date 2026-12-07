-- Complete Customer Authentication System: ExternalAuthAccount & PasswordResetSession

CREATE TABLE IF NOT EXISTS `external_auth_accounts` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `customer_id` VARCHAR(64) NOT NULL,
  `provider` VARCHAR(24) NOT NULL,
  `provider_user_id` VARCHAR(128) NOT NULL,
  `email` VARCHAR(160) NULL,
  `email_verified` BOOLEAN NOT NULL DEFAULT false,
  `linked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `external_auth_accounts_provider_provider_user_id_key`(`provider`, `provider_user_id`),
  INDEX `external_auth_accounts_customer_id_idx`(`customer_id`),
  CONSTRAINT `external_auth_accounts_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `commerce_customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `password_reset_sessions` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `token_hash` VARCHAR(128) NOT NULL,
  `customer_id` VARCHAR(64) NOT NULL,
  `channel` VARCHAR(24) NOT NULL,
  `identifier` VARCHAR(160) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `consumed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `password_reset_sessions_token_hash_key`(`token_hash`),
  INDEX `password_reset_sessions_customer_id_idx`(`customer_id`),
  INDEX `password_reset_sessions_expires_at_idx`(`expires_at`),
  CONSTRAINT `password_reset_sessions_customer_id_fkey` FOREIGN KEY (`customer_id`) REFERENCES `commerce_customers`(`customer_id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
