ALTER TABLE `items` ADD `customer` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `items` ADD `model` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `items_customer` ON `items` (`customer`);--> statement-breakpoint
CREATE INDEX `items_model` ON `items` (`model`);