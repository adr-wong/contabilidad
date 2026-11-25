CREATE TABLE `bitacora` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`usuario_id` integer NOT NULL,
	`accion` text NOT NULL,
	`tabla` text NOT NULL,
	`registro_id` integer,
	`datos` text NOT NULL,
	`creado_en` text NOT NULL,
	FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuarios`(`empresa_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bitacora_json" CHECK(json_valid("bitacora"."datos") AND json_type("bitacora"."datos") = 'object')
) STRICT;
--> statement-breakpoint
CREATE TABLE `empresa` (
	`id` integer PRIMARY KEY NOT NULL,
	`nombre` text NOT NULL,
	`moneda` text NOT NULL,
	`ejercicio_inicial` integer NOT NULL,
	`revision_libro` integer DEFAULT 0 NOT NULL,
	CONSTRAINT "empresa_id" CHECK("empresa"."id" = 1),
	CONSTRAINT "empresa_nombre" CHECK(length(trim("empresa"."nombre")) BETWEEN 1 AND 150 AND "empresa"."nombre" = trim("empresa"."nombre")),
	CONSTRAINT "empresa_moneda" CHECK("empresa"."moneda" = 'USD'),
	CONSTRAINT "empresa_ejercicio" CHECK("empresa"."ejercicio_inicial" BETWEEN 1900 AND 9999),
	CONSTRAINT "empresa_revision" CHECK("empresa"."revision_libro" >= 0)
) STRICT;
--> statement-breakpoint
CREATE TABLE `permisos` (
	`clave` text PRIMARY KEY NOT NULL
) STRICT;
--> statement-breakpoint
CREATE TABLE `rol_permiso` (
	`empresa_id` integer NOT NULL,
	`rol_id` integer NOT NULL,
	`permiso_clave` text NOT NULL,
	PRIMARY KEY(`empresa_id`, `rol_id`, `permiso_clave`),
	FOREIGN KEY (`permiso_clave`) REFERENCES `permisos`(`clave`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`empresa_id`,`rol_id`) REFERENCES `roles`(`empresa_id`,`id`) ON UPDATE no action ON DELETE no action
) STRICT;
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`nombre` text NOT NULL,
	`reservado` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresa`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "rol_reservado" CHECK("roles"."reservado" IN (0,1))
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX `roles_empresa_id` ON `roles` (`empresa_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `roles_empresa_nombre` ON `roles` (`empresa_id`,`nombre`);--> statement-breakpoint
CREATE TABLE `usuario_rol` (
	`empresa_id` integer NOT NULL,
	`usuario_id` integer NOT NULL,
	`rol_id` integer NOT NULL,
	PRIMARY KEY(`empresa_id`, `usuario_id`, `rol_id`),
	FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuarios`(`empresa_id`,`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`empresa_id`,`rol_id`) REFERENCES `roles`(`empresa_id`,`id`) ON UPDATE no action ON DELETE no action
) STRICT;
--> statement-breakpoint
CREATE TABLE `usuarios` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`usuario` text NOT NULL,
	`hash` text NOT NULL,
	`activo` integer DEFAULT 1 NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresa`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "usuario_forma" CHECK(length("usuarios"."usuario") BETWEEN 3 AND 50 AND "usuarios"."usuario" = lower("usuarios"."usuario") AND "usuarios"."usuario" NOT GLOB '*[^a-z0-9._-]*'),
	CONSTRAINT "usuario_activo" CHECK("usuarios"."activo" IN (0,1))
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_empresa_id` ON `usuarios` (`empresa_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `usuarios_empresa_usuario` ON `usuarios` (`empresa_id`,`usuario`);
--> statement-breakpoint
CREATE TRIGGER bitacora_no_update BEFORE UPDATE ON bitacora BEGIN SELECT RAISE(ABORT, 'bitacora inmutable'); END;
--> statement-breakpoint
CREATE TRIGGER bitacora_no_delete BEFORE DELETE ON bitacora BEGIN SELECT RAISE(ABORT, 'bitacora inmutable'); END;
--> statement-breakpoint
PRAGMA user_version = 2;
