CREATE TABLE `media_series` (
	`id` text PRIMARY KEY NOT NULL,
	`album_key` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`cover_media_id` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "media_series_status_check" CHECK("media_series"."status" in ('draft', 'published'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_series_album_key_idx` ON `media_series` (`album_key`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_series_slug_idx` ON `media_series` (`slug`);--> statement-breakpoint
CREATE INDEX `media_series_status_sort_idx` ON `media_series` (`status`,`sort_order`);