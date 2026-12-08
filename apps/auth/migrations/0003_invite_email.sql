ALTER TABLE `invite` ADD `email` text;--> statement-breakpoint
ALTER TABLE `invite` ADD `role` text DEFAULT 'member' NOT NULL;--> statement-breakpoint
ALTER TABLE `invite` ADD `created_at` integer;--> statement-breakpoint
ALTER TABLE `invite` ADD `revoked_at` integer;--> statement-breakpoint
CREATE INDEX `invite_email_idx` ON `invite` (`email`);--> statement-breakpoint
CREATE INDEX `invite_org_id_idx` ON `invite` (`org_id`);