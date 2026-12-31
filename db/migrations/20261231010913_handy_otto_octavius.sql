CREATE INDEX `batches_created` ON `batches` (`created_at`);--> statement-breakpoint
CREATE INDEX `moves_batch` ON `moves` (`batch_key`);