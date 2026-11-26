ALTER TABLE periodos ADD COLUMN cierre_activo_id INTEGER;
--> statement-breakpoint
DROP TRIGGER asiento_update_defensa;
--> statement-breakpoint
CREATE TRIGGER asiento_update_defensa BEFORE UPDATE ON asientos BEGIN
  SELECT CASE WHEN OLD.estado='registrado' THEN RAISE(ABORT,'asiento_registrado_inmutable') END;
  SELECT CASE WHEN NEW.id IS NOT OLD.id OR NEW.empresa_id IS NOT OLD.empresa_id OR NEW.usuario_id IS NOT OLD.usuario_id OR NEW.tipo NOT IN ('normal','apertura','cierre','reversion') THEN RAISE(ABORT,'asiento_cabecera_inmutable') END;
  SELECT CASE WHEN NEW.tipo IS NOT OLD.tipo OR NEW.revierte_id IS NOT OLD.revierte_id THEN RAISE(ABORT,'asiento_tipo_inmutable') END;
  SELECT CASE WHEN NEW.estado='registrado' AND ((NEW.tipo IN ('normal','reversion') AND (SELECT count(*) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)<2) OR (NEW.tipo<>'apertura' AND (SELECT count(*) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)=0) OR (SELECT coalesce(sum(debito),0) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)<>(SELECT coalesce(sum(credito),0) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)) THEN RAISE(ABORT,'asiento_desbalanceado') END;
  SELECT CASE WHEN NEW.estado='registrado' AND (NEW.numero IS NULL OR EXISTS(SELECT 1 FROM periodos p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.periodo_id AND ((p.estado<>'abierto' AND NOT(NEW.tipo='reversion' AND p.estado='cerrado' AND NEW.revierte_id=p.cierre_activo_id)) OR NEW.fecha NOT BETWEEN p.fecha_ini AND p.fecha_fin))) THEN RAISE(ABORT,'asiento_periodo_invalido') END;
  SELECT CASE WHEN NEW.estado='registrado' AND NEW.tipo='reversion' AND (NEW.revierte_id IS NULL OR NOT EXISTS(SELECT 1 FROM asientos o WHERE o.empresa_id=NEW.empresa_id AND o.id=NEW.revierte_id AND o.estado='registrado' AND o.tipo IN ('normal','cierre') AND o.periodo_id=NEW.periodo_id) OR EXISTS(SELECT 1 FROM asientos r WHERE r.empresa_id=NEW.empresa_id AND r.revierte_id=NEW.revierte_id AND r.tipo='reversion' AND r.estado='registrado') OR (SELECT count(*) FROM lineas_asiento WHERE empresa_id=NEW.empresa_id AND asiento_id=NEW.id)<>(SELECT count(*) FROM lineas_asiento WHERE empresa_id=NEW.empresa_id AND asiento_id=NEW.revierte_id) OR EXISTS(SELECT 1 FROM lineas_asiento o WHERE o.empresa_id=NEW.empresa_id AND o.asiento_id=NEW.revierte_id AND (SELECT count(*) FROM lineas_asiento r WHERE r.empresa_id=NEW.empresa_id AND r.asiento_id=NEW.id AND r.cuenta_id=o.cuenta_id AND r.debito=o.credito AND r.credito=o.debito AND r.descripcion IS o.descripcion)<>(SELECT count(*) FROM lineas_asiento x WHERE x.empresa_id=NEW.empresa_id AND x.asiento_id=NEW.revierte_id AND x.cuenta_id=o.cuenta_id AND x.debito=o.debito AND x.credito=o.credito AND x.descripcion IS o.descripcion))) THEN RAISE(ABORT,'reversion_invalida') END;
  SELECT CASE WHEN NEW.estado='registrado' AND NEW.tipo='cierre' AND (EXISTS(SELECT 1 FROM asientos WHERE empresa_id=NEW.empresa_id AND periodo_id=NEW.periodo_id AND estado='borrador' AND id<>NEW.id) OR EXISTS(SELECT 1 FROM lineas_asiento l JOIN catalogo_cuentas c ON c.empresa_id=l.empresa_id AND c.id=l.cuenta_id WHERE l.empresa_id=NEW.empresa_id AND l.asiento_id=NEW.id AND NOT(c.tipo IN ('I','K','G') OR (c.tipo='C' AND c.rubro IN ('dividendos','utilidades_retenidas'))))) THEN RAISE(ABORT,'cierre_invalido') END;
  SELECT CASE WHEN NEW.estado='registrado' AND NEW.tipo='reversion' AND (SELECT tipo FROM asientos WHERE empresa_id=NEW.empresa_id AND id=NEW.revierte_id)='cierre' AND NOT EXISTS(SELECT 1 FROM periodos WHERE empresa_id=NEW.empresa_id AND id=NEW.periodo_id AND ((estado='cerrado' AND cierre_activo_id=NEW.revierte_id) OR (estado='abierto' AND cierre_activo_id IS NULL))) THEN RAISE(ABORT,'cierre_no_activo') END;
END;
--> statement-breakpoint
CREATE TRIGGER cierre_pointer_defensa BEFORE UPDATE OF cierre_activo_id,estado ON periodos BEGIN
  SELECT CASE WHEN NEW.cierre_activo_id IS NOT OLD.cierre_activo_id AND NOT(OLD.estado='abierto' AND NEW.estado='cerrado') AND NOT(OLD.estado='cerrado' AND NEW.estado='abierto' AND NEW.cierre_activo_id IS NULL) THEN RAISE(ABORT,'cierre_pointer_transicion_invalida') END;
  SELECT CASE WHEN NEW.cierre_activo_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=NEW.empresa_id AND a.id=NEW.cierre_activo_id AND a.periodo_id=NEW.id AND a.tipo='cierre' AND a.estado='registrado') THEN RAISE(ABORT,'cierre_pointer_invalido') END;
  SELECT CASE WHEN NEW.estado='cerrado' AND (NEW.cierre_activo_id IS NULL OR NOT EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=NEW.empresa_id AND a.id=NEW.cierre_activo_id AND a.periodo_id=NEW.id AND a.tipo='cierre' AND a.estado='registrado')) THEN RAISE(ABORT,'periodo_sin_cierre') END;
  SELECT CASE WHEN NEW.estado='abierto' AND OLD.estado='cerrado' AND (NEW.cierre_activo_id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM asientos r WHERE r.empresa_id=OLD.empresa_id AND r.periodo_id=OLD.id AND r.tipo='reversion' AND r.estado='registrado' AND r.revierte_id=OLD.cierre_activo_id)) THEN RAISE(ABORT,'reapertura_sin_reversion') END;
END;
--> statement-breakpoint
CREATE TRIGGER cierre_insert_defensa BEFORE INSERT ON asientos WHEN NEW.tipo='cierre' BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM periodos p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.periodo_id AND p.estado='abierto' AND p.cierre_activo_id IS NULL AND NOT EXISTS(SELECT 1 FROM periodos anteriores WHERE anteriores.empresa_id=p.empresa_id AND anteriores.fecha_ini<p.fecha_ini AND anteriores.estado NOT IN ('cerrado','referencia'))) THEN RAISE(ABORT,'cierre_periodo_invalido') END;
END;
--> statement-breakpoint
CREATE TRIGGER asiento_insert_tipo_defensa BEFORE INSERT ON asientos WHEN NEW.tipo IN ('cierre','reversion') AND NEW.estado<>'borrador' BEGIN SELECT RAISE(ABORT,'asiento_tipo_no_insertable'); END;
--> statement-breakpoint
DROP TRIGGER linea_insert_defensa;
--> statement-breakpoint
CREATE TRIGGER linea_insert_defensa BEFORE INSERT ON lineas_asiento BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM asientos a JOIN periodos p ON p.empresa_id=a.empresa_id AND p.id=a.periodo_id JOIN catalogo_cuentas c ON c.empresa_id=NEW.empresa_id AND c.id=NEW.cuenta_id WHERE a.empresa_id=NEW.empresa_id AND a.id=NEW.asiento_id AND a.estado='borrador' AND (p.estado='abierto' OR (a.tipo='reversion' AND p.estado='cerrado' AND a.revierte_id=p.cierre_activo_id)) AND c.rubro IS NOT NULL AND NOT EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=c.empresa_id AND h.padre_id=c.id)) THEN RAISE(ABORT,'linea_no_imputable') END;
END;
--> statement-breakpoint
PRAGMA user_version = 9;
