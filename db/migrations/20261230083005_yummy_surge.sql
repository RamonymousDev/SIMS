CREATE TABLE `batches` (
	`key` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`payload` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`part_no` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`unit` text DEFAULT 'pcs' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`min_qty` real DEFAULT 0 NOT NULL,
	CONSTRAINT "items_category_valid" CHECK("items"."category" IN ('FG', 'HW', 'RM', 'SP')),
	CONSTRAINT "items_min_qty_non_negative" CHECK("items"."min_qty" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `items_part_no_unique` ON `items` (`part_no`);--> statement-breakpoint
CREATE TABLE `moves` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`item_id` integer NOT NULL,
	`type` text NOT NULL,
	`qty` real NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`balance` real NOT NULL,
	`batch_key` text NOT NULL,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`batch_key`) REFERENCES `batches`(`key`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "moves_type_valid" CHECK("moves"."type" IN ('masuk', 'keluar', 'opname')),
	CONSTRAINT "moves_balance_non_negative" CHECK("moves"."balance" >= 0)
);
--> statement-breakpoint
CREATE INDEX `moves_item` ON `moves` (`item_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sessions_user` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires` ON `sessions` (`expires`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text NOT NULL,
	`hash` text NOT NULL,
	`role` text NOT NULL,
	`categories` text DEFAULT '' NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	CONSTRAINT "users_role_valid" CHECK("users"."role" IN ('SuperAdmin', 'Manager', 'Leader', 'Staff')),
	CONSTRAINT "users_active_boolean" CHECK("users"."active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);