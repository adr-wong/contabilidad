CREATE TABLE `linea_base_new` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`empresa_id` integer NOT NULL,
	`indicador` text NOT NULL,
	`valor` real,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `linea_base_new` (`id`, `empresa_id`, `indicador`, `valor`) SELECT `id`, `empresa_id`, `indicador`, `valor` FROM `linea_base`;
--> statement-breakpoint
DROP TABLE `linea_base`;
--> statement-breakpoint
ALTER TABLE `linea_base_new` RENAME TO `linea_base`;
--> statement-breakpoint
CREATE UNIQUE INDEX `linea_base_empresa_indicador_unique` ON `linea_base` (`empresa_id`,`indicador`);
