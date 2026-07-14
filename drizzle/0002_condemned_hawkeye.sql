CREATE TABLE `upload_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`created_by` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`metadata` text NOT NULL,
	`files` text NOT NULL,
	`expires_at` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "upload_sessions_state_check" CHECK("upload_sessions"."state" in ('pending', 'completed', 'cancelled'))
);
--> statement-breakpoint
CREATE INDEX `upload_sessions_expiry_idx` ON `upload_sessions` (`state`,`expires_at`);--> statement-breakpoint
CREATE INDEX `upload_sessions_owner_idx` ON `upload_sessions` (`created_by`,`created_at`);