-- Additive non-destructive index for email-only worker authentication lookups
CREATE INDEX `staff_users_email_idx` ON `staff_users`(`email`);
