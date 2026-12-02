-- MariaDB 11.8 InnoDB FULLTEXT search indexes for high-speed ERP & Media search
ALTER TABLE `customers` ADD FULLTEXT INDEX `ft_customers_search` (`customer_id`, `old_r_no`, `customer_name`, `primary_phone`);
ALTER TABLE `orders` ADD FULLTEXT INDEX `ft_orders_search` (`id`, `bill_number`, `customer_name_snap`, `customer_phone_snap`);
ALTER TABLE `media_assets` ADD FULLTEXT INDEX `ft_media_search` (`title`, `alt_text`, `original_filename`, `file_id`);
