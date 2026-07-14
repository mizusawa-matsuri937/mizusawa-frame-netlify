CREATE TABLE `media_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`created_by` text NOT NULL,
	`type` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`album` text DEFAULT '新作' NOT NULL,
	`place` text NOT NULL,
	`longitude` real NOT NULL,
	`latitude` real NOT NULL,
	`categories` text NOT NULL,
	`moods` text NOT NULL,
	`object_key` text NOT NULL,
	`preview_640_key` text NOT NULL,
	`preview_1280_key` text NOT NULL,
	`blur_key` text NOT NULL,
	`poster_key` text,
	`mime_type` text NOT NULL,
	`original_name` text NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`duration` real,
	`palette` text NOT NULL,
	`exif` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`published_at` text,
	CONSTRAINT "media_assets_type_check" CHECK("media_assets"."type" in ('photo', 'video')),
	CONSTRAINT "media_assets_status_check" CHECK("media_assets"."status" in ('draft', 'published'))
);
--> statement-breakpoint
CREATE INDEX `media_assets_status_date_idx` ON `media_assets` (`status`,`date`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_assets_object_key_idx` ON `media_assets` (`object_key`);--> statement-breakpoint
CREATE TABLE `media_reactions` (
	`media_id` text NOT NULL,
	`user_key` text NOT NULL,
	`rating` integer,
	`favorite` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	PRIMARY KEY(`media_id`, `user_key`),
	CONSTRAINT "media_reactions_rating_check" CHECK("media_reactions"."rating" is null or ("media_reactions"."rating" >= 1 and "media_reactions"."rating" <= 5))
);
--> statement-breakpoint
CREATE INDEX `media_reactions_media_idx` ON `media_reactions` (`media_id`);--> statement-breakpoint
CREATE INDEX `media_reactions_user_favorite_idx` ON `media_reactions` (`user_key`,`favorite`);