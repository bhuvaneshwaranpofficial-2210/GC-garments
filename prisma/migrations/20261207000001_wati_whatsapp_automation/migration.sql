-- Stage 6 WATI WhatsApp Automation: Additive Outbox Extensions & Customer Consent Registry

ALTER TABLE `notification_logs`
  ADD COLUMN IF NOT EXISTS `provider` VARCHAR(24) NOT NULL DEFAULT 'META',
  ADD COLUMN IF NOT EXISTS `parameter_snapshot_json` JSON NULL,
  ADD COLUMN IF NOT EXISTS `webhook_event_id` VARCHAR(128) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `next_retry_at` DATETIME(3) NULL,
  ADD COLUMN IF NOT EXISTS `failure_category` VARCHAR(40) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS `delivered_at` DATETIME(3) NULL,
  ADD COLUMN IF NOT EXISTS `read_at` DATETIME(3) NULL;

CREATE INDEX IF NOT EXISTS `notification_logs_provider_message_id_idx` ON `notification_logs`(`provider_message_id`);
CREATE INDEX IF NOT EXISTS `notification_logs_webhook_event_id_idx` ON `notification_logs`(`webhook_event_id`);

CREATE TABLE IF NOT EXISTS `whatsapp_consents` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `normalized_phone` VARCHAR(24) NOT NULL,
  `whatsapp_number` VARCHAR(32) NOT NULL,
  `customer_id` VARCHAR(48) NULL,
  `commerce_customer_id` VARCHAR(64) NULL,
  `transactional_opt_in` BOOLEAN NOT NULL DEFAULT false,
  `marketing_opt_in` BOOLEAN NOT NULL DEFAULT false,
  `consent_timestamp` DATETIME(3) NULL,
  `consent_source` VARCHAR(48) NOT NULL DEFAULT '',
  `consent_policy_version` VARCHAR(24) NOT NULL DEFAULT 'v1.0',
  `opt_out_timestamp` DATETIME(3) NULL,
  `opt_out_source` VARCHAR(48) NOT NULL DEFAULT '',
  `last_consent_update` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `audit_history_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `whatsapp_consents_normalized_phone_key`(`normalized_phone`),
  INDEX `whatsapp_consents_customer_id_idx`(`customer_id`),
  INDEX `whatsapp_consents_commerce_customer_id_idx`(`commerce_customer_id`),
  INDEX `whatsapp_consents_transactional_opt_in_opt_out_timestamp_idx`(`transactional_opt_in`, `opt_out_timestamp`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
