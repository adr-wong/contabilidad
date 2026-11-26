CREATE TABLE `periodos` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`ejercicio` integer NOT NULL,
	`fecha_ini` text NOT NULL,
	`fecha_fin` text NOT NULL,
	`estado` text DEFAULT 'abierto' NOT NULL,
	FOREIGN KEY (`empresa_id`) REFERENCES `empresa`(`id`),
	CONSTRAINT `periodo_empresa_id` UNIQUE(`empresa_id`,`id`),
	CONSTRAINT `periodo_ejercicio` CHECK(`ejercicio` BETWEEN 1900 AND 9999),
	CONSTRAINT `periodo_fechas` CHECK(date(`fecha_ini`) IS NOT NULL AND date(`fecha_ini`)=`fecha_ini` AND date(`fecha_fin`) IS NOT NULL AND date(`fecha_fin`)=`fecha_fin` AND `fecha_ini`<=`fecha_fin` AND CAST(substr(`fecha_ini`,1,4) AS INTEGER)=`ejercicio` AND CAST(substr(`fecha_fin`,1,4) AS INTEGER)=`ejercicio`),
	CONSTRAINT `periodo_estado` CHECK(`estado` IN ('abierto','cerrado','referencia'))
) STRICT;
--> statement-breakpoint
CREATE TABLE `asientos` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`periodo_id` integer NOT NULL,
	`fecha` text NOT NULL,
	`tipo` text DEFAULT 'normal' NOT NULL,
	`estado` text DEFAULT 'borrador' NOT NULL,
	`numero` integer,
	`descripcion` text NOT NULL,
	`usuario_id` integer NOT NULL,
	`revierte_id` integer,
	FOREIGN KEY (`empresa_id`,`periodo_id`) REFERENCES `periodos`(`empresa_id`,`id`),
	FOREIGN KEY (`empresa_id`,`usuario_id`) REFERENCES `usuarios`(`empresa_id`,`id`),
	FOREIGN KEY (`empresa_id`,`revierte_id`) REFERENCES `asientos`(`empresa_id`,`id`),
	CONSTRAINT `asiento_empresa_id` UNIQUE(`empresa_id`,`id`),
	CONSTRAINT `asiento_estado` CHECK(`estado` IN ('borrador','registrado')),
	CONSTRAINT `asiento_tipo` CHECK(`tipo` IN ('normal','apertura','cierre','reversion')),
	CONSTRAINT `asiento_numero` CHECK((`estado`='borrador' AND `numero` IS NULL) OR (`estado`='registrado' AND `numero` BETWEEN 1 AND 9007199254740991)),
	CONSTRAINT `asiento_descripcion` CHECK(length(trim(`descripcion`)) BETWEEN 1 AND 500 AND `descripcion`=trim(`descripcion`)),
	CONSTRAINT `asiento_fecha` CHECK(date(`fecha`) IS NOT NULL AND date(`fecha`)=`fecha`)
) STRICT;
--> statement-breakpoint
CREATE UNIQUE INDEX `asiento_numero_empresa` ON `asientos` (`empresa_id`,`numero`) WHERE `numero` IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX `asiento_revierte_unico` ON `asientos` (`empresa_id`,`revierte_id`) WHERE `revierte_id` IS NOT NULL;
--> statement-breakpoint
CREATE TABLE `lineas_asiento` (
	`id` integer PRIMARY KEY NOT NULL,
	`empresa_id` integer NOT NULL,
	`asiento_id` integer NOT NULL,
	`cuenta_id` integer NOT NULL,
	`debito` integer NOT NULL,
	`credito` integer NOT NULL,
	`descripcion` text,
	FOREIGN KEY (`empresa_id`,`asiento_id`) REFERENCES `asientos`(`empresa_id`,`id`),
	FOREIGN KEY (`empresa_id`,`cuenta_id`) REFERENCES `catalogo_cuentas`(`empresa_id`,`id`),
	CONSTRAINT `linea_id` CHECK(`id` BETWEEN 1 AND 9007199254740991),
	CONSTRAINT `linea_monto` CHECK(`debito` BETWEEN 0 AND 9007199254740991 AND `credito` BETWEEN 0 AND 9007199254740991 AND ((`debito`>0 AND `credito`=0) OR (`credito`>0 AND `debito`=0))),
	CONSTRAINT `linea_descripcion` CHECK(`descripcion` IS NULL OR length(`descripcion`)<=500)
) STRICT;
--> statement-breakpoint
CREATE INDEX `lineas_asiento_padre` ON `lineas_asiento` (`empresa_id`,`asiento_id`);
--> statement-breakpoint
CREATE TRIGGER `asiento_insert_defensa` BEFORE INSERT ON `asientos` WHEN NEW.estado<>'borrador' BEGIN SELECT RAISE(ABORT,'asiento_solo_borrador'); END;
--> statement-breakpoint
CREATE TRIGGER `asiento_update_defensa` BEFORE UPDATE ON `asientos` BEGIN
	SELECT CASE WHEN OLD.estado='registrado' THEN RAISE(ABORT,'asiento_registrado_inmutable') END;
	SELECT CASE WHEN NEW.id IS NOT OLD.id OR NEW.empresa_id IS NOT OLD.empresa_id OR NEW.usuario_id IS NOT OLD.usuario_id OR NEW.tipo<>'normal' OR NEW.revierte_id IS NOT NULL THEN RAISE(ABORT,'asiento_cabecera_inmutable') END;
	SELECT CASE WHEN NEW.estado='registrado' AND ((SELECT count(*) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)<2 OR (SELECT coalesce(sum(debito),0) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)<>(SELECT coalesce(sum(credito),0) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)) THEN RAISE(ABORT,'asiento_desbalanceado') END;
	SELECT CASE WHEN NEW.estado='registrado' AND (NEW.numero IS NULL OR EXISTS(SELECT 1 FROM periodos p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.periodo_id AND (p.estado<>'abierto' OR NEW.fecha NOT BETWEEN p.fecha_ini AND p.fecha_fin))) THEN RAISE(ABORT,'asiento_periodo_invalido') END;
END;
--> statement-breakpoint
CREATE TRIGGER `linea_insert_defensa` BEFORE INSERT ON `lineas_asiento` BEGIN
	SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM asientos a JOIN periodos p ON p.empresa_id=a.empresa_id AND p.id=a.periodo_id JOIN catalogo_cuentas c ON c.empresa_id=NEW.empresa_id AND c.id=NEW.cuenta_id WHERE a.empresa_id=NEW.empresa_id AND a.id=NEW.asiento_id AND a.estado='borrador' AND p.estado='abierto' AND c.rubro IS NOT NULL AND NOT EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=c.empresa_id AND h.padre_id=c.id)) THEN RAISE(ABORT,'linea_no_imputable') END;
END;
--> statement-breakpoint
CREATE TRIGGER `linea_update_defensa` BEFORE UPDATE ON `lineas_asiento` BEGIN
	SELECT CASE WHEN EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=OLD.empresa_id AND a.id=OLD.asiento_id AND a.estado='registrado') OR EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=NEW.empresa_id AND a.id=NEW.asiento_id AND a.estado='registrado') THEN RAISE(ABORT,'linea_registrada_inmutable') END;
	SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM asientos a JOIN periodos p ON p.empresa_id=a.empresa_id AND p.id=a.periodo_id JOIN catalogo_cuentas c ON c.empresa_id=NEW.empresa_id AND c.id=NEW.cuenta_id WHERE a.empresa_id=NEW.empresa_id AND a.id=NEW.asiento_id AND a.estado='borrador' AND p.estado='abierto' AND c.rubro IS NOT NULL AND NOT EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=c.empresa_id AND h.padre_id=c.id)) THEN RAISE(ABORT,'linea_no_imputable') END;
END;
--> statement-breakpoint
CREATE TRIGGER `linea_delete_defensa` BEFORE DELETE ON `lineas_asiento` WHEN EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=OLD.empresa_id AND a.id=OLD.asiento_id AND a.estado='registrado') BEGIN SELECT RAISE(ABORT,'linea_registrada_inmutable'); END;
--> statement-breakpoint
CREATE TRIGGER `asiento_no_delete` BEFORE DELETE ON `asientos` WHEN OLD.estado='registrado' BEGIN SELECT RAISE(ABORT,'asiento_registrado_inmutable'); END;
--> statement-breakpoint
CREATE TRIGGER `asiento_numero_consecutivo` BEFORE UPDATE OF estado ON asientos WHEN OLD.estado='borrador' AND NEW.estado='registrado' BEGIN
	SELECT CASE WHEN NEW.numero<>(SELECT coalesce(max(numero),0)+1 FROM asientos WHERE empresa_id=NEW.empresa_id AND estado='registrado' AND id<>NEW.id) THEN RAISE(ABORT,'asiento_numero_invalido') END;
END;
--> statement-breakpoint
CREATE TRIGGER `asiento_revision` AFTER UPDATE OF estado ON asientos WHEN OLD.estado='borrador' AND NEW.estado='registrado' BEGIN UPDATE empresa SET revision_libro=revision_libro+1 WHERE id=NEW.empresa_id; END;
--> statement-breakpoint
PRAGMA user_version = 4;
