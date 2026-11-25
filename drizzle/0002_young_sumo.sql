CREATE TABLE `catalogo_cuentas` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`codigo` text NOT NULL,
	`nombre` text NOT NULL,
	`tipo` text NOT NULL,
	`naturaleza` text NOT NULL,
	`padre_id` integer,
	`circulante` text,
	`rubro` text,
	`contra` integer NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresa`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`empresa_id`,`padre_id`) REFERENCES `catalogo_cuentas`(`empresa_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "catalogo_id" CHECK("catalogo_cuentas"."id" BETWEEN 1 AND 9007199254740991),
	CONSTRAINT "catalogo_codigo" CHECK(length("catalogo_cuentas"."codigo") = 7 AND "catalogo_cuentas"."codigo" GLOB '[1-6]*' AND "catalogo_cuentas"."codigo" NOT GLOB '*[^0-9A-F]*'),
	CONSTRAINT "catalogo_nombre" CHECK(length(trim("catalogo_cuentas"."nombre")) BETWEEN 1 AND 150 AND "catalogo_cuentas"."nombre" = trim("catalogo_cuentas"."nombre")),
	CONSTRAINT "catalogo_tipo" CHECK(("catalogo_cuentas"."tipo" = 'A' AND substr("catalogo_cuentas"."codigo",1,1) = '1') OR ("catalogo_cuentas"."tipo" = 'P' AND substr("catalogo_cuentas"."codigo",1,1) = '2') OR ("catalogo_cuentas"."tipo" = 'C' AND substr("catalogo_cuentas"."codigo",1,1) = '3') OR ("catalogo_cuentas"."tipo" = 'I' AND substr("catalogo_cuentas"."codigo",1,1) = '4') OR ("catalogo_cuentas"."tipo" = 'K' AND substr("catalogo_cuentas"."codigo",1,1) = '5') OR ("catalogo_cuentas"."tipo" = 'G' AND substr("catalogo_cuentas"."codigo",1,1) = '6')),
	CONSTRAINT "catalogo_forma" CHECK("catalogo_cuentas"."naturaleza" IN ('D','A') AND ("catalogo_cuentas"."circulante" IS NULL OR "catalogo_cuentas"."circulante" IN ('corriente','no_corriente')) AND "catalogo_cuentas"."contra" IN (0,1)),
	CONSTRAINT "catalogo_clasificacion" CHECK(rubro IS NULL OR COALESCE(((rubro = 'efectivo' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'valores_negociables' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'clientes' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'inventarios' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'otros_activos_corriente' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'estimacion_incobrables' AND tipo = 'A' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 1) OR (rubro = 'activo_fijo' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'no_corriente' AND contra = 0) OR (rubro = 'depreciacion_acumulada' AND tipo = 'A' AND naturaleza = 'A' AND circulante IS 'no_corriente' AND contra = 1) OR (rubro = 'intangibles' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'no_corriente' AND contra = 0) OR (rubro = 'inversiones_largo_plazo' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'no_corriente' AND contra = 0) OR (rubro = 'otros_activos' AND tipo = 'A' AND naturaleza = 'D' AND circulante IS 'no_corriente' AND contra = 0) OR (rubro = 'amortizacion_acumulada' AND tipo = 'A' AND naturaleza = 'A' AND circulante IS 'no_corriente' AND contra = 1) OR (rubro = 'proveedores' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'gastos_acumulados' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'isr_por_pagar' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'documentos_por_pagar' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'porcion_corriente_deuda' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'dividendos_por_pagar' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'corriente' AND contra = 0) OR (rubro = 'deuda_largo_plazo' AND tipo = 'P' AND naturaleza = 'A' AND circulante IS 'no_corriente' AND contra = 0) OR (rubro = 'capital_social' AND tipo = 'C' AND naturaleza = 'A' AND circulante IS NULL AND contra = 0) OR (rubro = 'utilidades_retenidas' AND tipo = 'C' AND naturaleza = 'A' AND circulante IS NULL AND contra = 0) OR (rubro = 'dividendos' AND tipo = 'C' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'ventas' AND tipo = 'I' AND naturaleza = 'A' AND circulante IS NULL AND contra = 0) OR (rubro = 'ventas' AND tipo = 'I' AND naturaleza = 'D' AND circulante IS NULL AND contra = 1) OR (rubro = 'ingresos_financieros' AND tipo = 'I' AND naturaleza = 'A' AND circulante IS NULL AND contra = 0) OR (rubro = 'costo_ventas' AND tipo = 'K' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'gastos_operacion' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'gasto_depreciacion' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'gasto_amortizacion' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'cargos_fijos' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'gastos_financieros' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'perdidas_extraordinarias' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0) OR (rubro = 'impuestos' AND tipo = 'G' AND naturaleza = 'D' AND circulante IS NULL AND contra = 0)), 0))
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX `catalogo_empresa_id` ON `catalogo_cuentas` (`empresa_id`,`id`);--> statement-breakpoint
CREATE UNIQUE INDEX `catalogo_empresa_codigo` ON `catalogo_cuentas` (`empresa_id`,`codigo`);
--> statement-breakpoint
CREATE TRIGGER catalogo_padre_insert BEFORE INSERT ON catalogo_cuentas WHEN NEW.padre_id IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM catalogo_cuentas p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.padre_id AND p.tipo=NEW.tipo AND p.rubro IS NULL) THEN RAISE(ABORT,'catalogo_padre_invalido') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=NEW.empresa_id AND h.padre_id=NEW.padre_id AND h.codigo>=NEW.codigo) THEN RAISE(ABORT,'catalogo_orden') END;
END;
--> statement-breakpoint
CREATE TRIGGER catalogo_inmutable BEFORE UPDATE ON catalogo_cuentas WHEN NEW.id IS NOT OLD.id OR NEW.empresa_id IS NOT OLD.empresa_id OR NEW.codigo IS NOT OLD.codigo OR NEW.padre_id IS NOT OLD.padre_id BEGIN SELECT RAISE(ABORT,'catalogo_inmutable'); END;
--> statement-breakpoint
CREATE TRIGGER catalogo_grupo BEFORE UPDATE ON catalogo_cuentas WHEN EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=OLD.empresa_id AND h.padre_id=OLD.id) AND (NEW.tipo IS NOT OLD.tipo OR NEW.naturaleza IS NOT OLD.naturaleza OR NEW.circulante IS NOT OLD.circulante OR NEW.rubro IS NOT OLD.rubro OR NEW.contra IS NOT OLD.contra) BEGIN SELECT RAISE(ABORT,'catalogo_grupo'); END;
--> statement-breakpoint
CREATE TRIGGER catalogo_no_delete BEFORE DELETE ON catalogo_cuentas BEGIN SELECT RAISE(ABORT,'catalogo_no_delete'); END;
--> statement-breakpoint
PRAGMA user_version = 3;
