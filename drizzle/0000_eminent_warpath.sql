CREATE TABLE `cuentas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`empresa_id` integer NOT NULL,
	`nombre` text NOT NULL,
	`rubro` text,
	`debe_t` real DEFAULT 0 NOT NULL,
	`haber_t` real DEFAULT 0 NOT NULL,
	`saldo_t1` real DEFAULT 0 NOT NULL,
	`saldo_t2` real DEFAULT 0 NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `empresas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nombre` text NOT NULL,
	`anio_t` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `industria` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`empresa_id` integer NOT NULL,
	`indicador` text NOT NULL,
	`valor` real,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `linea_base` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`empresa_id` integer NOT NULL,
	`indicador` text NOT NULL,
	`valor` real NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `linea_base_empresa_indicador_unique` ON `linea_base` (`empresa_id`,`indicador`);
--> statement-breakpoint
CREATE TABLE `parametros` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`empresa_id` integer NOT NULL,
	`tasa_isr` real,
	`dias_anio` real,
	`acciones_t` real,
	`acciones_t1` real,
	`valor_nominal` real,
	`precio_mercado` real,
	`umbral_amarillo` real,
	`cifras_publicadas_t1` text,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresas`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `parametros_empresa_id_unique` ON `parametros` (`empresa_id`);--> statement-breakpoint
CREATE TABLE `productos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`empresa_id` integer NOT NULL,
	`nombre` text NOT NULL,
	`unidades_t` real DEFAULT 0 NOT NULL,
	`precio_t` real DEFAULT 0 NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresas`(`id`) ON UPDATE no action ON DELETE cascade
);
