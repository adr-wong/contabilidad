CREATE TABLE saldos_iniciales (
  id INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL,
  periodo_id INTEGER NOT NULL,
  cuenta_id INTEGER NOT NULL,
  debito INTEGER NOT NULL DEFAULT 0 CHECK(debito BETWEEN 0 AND 9007199254740991),
  credito INTEGER NOT NULL DEFAULT 0 CHECK(credito BETWEEN 0 AND 9007199254740991),
  UNIQUE(empresa_id, id),
  UNIQUE(empresa_id, periodo_id, cuenta_id),
  FOREIGN KEY(empresa_id, periodo_id) REFERENCES periodos(empresa_id, id),
  FOREIGN KEY(empresa_id, cuenta_id) REFERENCES catalogo_cuentas(empresa_id, id),
  CHECK((debito=0 OR credito=0))
) STRICT;
--> statement-breakpoint
CREATE TRIGGER saldo_inicial_insert_defensa BEFORE INSERT ON saldos_iniciales BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM periodos p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.periodo_id AND p.estado='abierto' AND p.fecha_ini=(SELECT min(fecha_ini) FROM periodos WHERE empresa_id=NEW.empresa_id)) THEN RAISE(ABORT,'saldo_inicial_periodo_invalido') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=NEW.empresa_id AND a.tipo='apertura' AND a.estado='registrado') THEN RAISE(ABORT,'saldo_inicial_inmutable') END;
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM catalogo_cuentas c WHERE c.empresa_id=NEW.empresa_id AND c.id=NEW.cuenta_id AND c.rubro IS NOT NULL AND NOT EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=c.empresa_id AND h.padre_id=c.id)) THEN RAISE(ABORT,'CUENTA_NO_IMPUTABLE') END;
END;
--> statement-breakpoint
CREATE TRIGGER saldo_inicial_update_defensa BEFORE UPDATE ON saldos_iniciales BEGIN SELECT RAISE(ABORT,'saldo_inicial_actualizacion_prohibida'); END;
--> statement-breakpoint
CREATE TRIGGER saldo_inicial_delete_defensa BEFORE DELETE ON saldos_iniciales WHEN EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=OLD.empresa_id AND a.tipo='apertura' AND a.estado='registrado') BEGIN SELECT RAISE(ABORT,'saldo_inicial_inmutable'); END;
--> statement-breakpoint
CREATE TRIGGER catalogo_uso_hija_saldos BEFORE INSERT ON catalogo_cuentas WHEN NEW.padre_id IS NOT NULL AND EXISTS(SELECT 1 FROM saldos_iniciales s WHERE s.empresa_id=NEW.empresa_id AND s.cuenta_id=NEW.padre_id) BEGIN SELECT RAISE(ABORT,'catalogo_cuenta_usada_hija'); END;
--> statement-breakpoint
CREATE TRIGGER catalogo_uso_clasificacion_saldos BEFORE UPDATE OF tipo,naturaleza,circulante,rubro,contra ON catalogo_cuentas WHEN (NEW.tipo IS NOT OLD.tipo OR NEW.naturaleza IS NOT OLD.naturaleza OR NEW.circulante IS NOT OLD.circulante OR NEW.rubro IS NOT OLD.rubro OR NEW.contra IS NOT OLD.contra) AND EXISTS(SELECT 1 FROM saldos_iniciales s WHERE s.empresa_id=OLD.empresa_id AND s.cuenta_id=OLD.id) BEGIN SELECT RAISE(ABORT,'catalogo_cuenta_usada_clasificacion'); END;
--> statement-breakpoint
CREATE TRIGGER asiento_apertura_antes BEFORE UPDATE OF estado ON asientos WHEN OLD.estado='borrador' AND NEW.estado='registrado' AND NEW.tipo='apertura' BEGIN
  SELECT CASE WHEN NEW.periodo_id<>(SELECT p.id FROM periodos p WHERE p.empresa_id=NEW.empresa_id ORDER BY p.fecha_ini,p.id LIMIT 1) THEN RAISE(ABORT,'apertura_no_primer_periodo') END;
  SELECT CASE WHEN NEW.fecha<>(SELECT fecha_ini FROM periodos WHERE empresa_id=NEW.empresa_id AND id=NEW.periodo_id) THEN RAISE(ABORT,'apertura_fecha_invalida') END;
  SELECT CASE WHEN EXISTS(SELECT 1 FROM asientos WHERE empresa_id=NEW.empresa_id AND tipo='apertura' AND estado='registrado') THEN RAISE(ABORT,'apertura_duplicada') END;
  SELECT CASE WHEN (SELECT count(*) FROM lineas_asiento WHERE empresa_id=NEW.empresa_id AND asiento_id=NEW.id)<>(SELECT count(*) FROM saldos_iniciales WHERE empresa_id=NEW.empresa_id AND periodo_id=NEW.periodo_id AND (debito<>0 OR credito<>0)) OR EXISTS(SELECT 1 FROM lineas_asiento l WHERE l.empresa_id=NEW.empresa_id AND l.asiento_id=NEW.id GROUP BY l.cuenta_id HAVING count(*)<>1 OR NOT EXISTS(SELECT 1 FROM saldos_iniciales s WHERE s.empresa_id=NEW.empresa_id AND s.periodo_id=NEW.periodo_id AND s.cuenta_id=l.cuenta_id) OR sum(l.debito)<>(SELECT s.debito FROM saldos_iniciales s WHERE s.empresa_id=NEW.empresa_id AND s.periodo_id=NEW.periodo_id AND s.cuenta_id=l.cuenta_id) OR sum(l.credito)<>(SELECT s.credito FROM saldos_iniciales s WHERE s.empresa_id=NEW.empresa_id AND s.periodo_id=NEW.periodo_id AND s.cuenta_id=l.cuenta_id)) OR EXISTS(SELECT 1 FROM saldos_iniciales s WHERE s.empresa_id=NEW.empresa_id AND s.periodo_id=NEW.periodo_id AND (s.debito<>0 OR s.credito<>0) AND NOT EXISTS(SELECT 1 FROM lineas_asiento l WHERE l.empresa_id=NEW.empresa_id AND l.asiento_id=NEW.id AND l.cuenta_id=s.cuenta_id)) THEN RAISE(ABORT,'apertura_lineas_invalidas') END;
END;
--> statement-breakpoint
CREATE UNIQUE INDEX apertura_unica_empresa ON asientos(empresa_id) WHERE tipo='apertura' AND estado='registrado';
--> statement-breakpoint
DROP TRIGGER asiento_update_defensa;
--> statement-breakpoint
CREATE TRIGGER asiento_update_defensa BEFORE UPDATE ON asientos BEGIN
  SELECT CASE WHEN OLD.estado='registrado' THEN RAISE(ABORT,'asiento_registrado_inmutable') END;
  SELECT CASE WHEN NEW.id IS NOT OLD.id OR NEW.empresa_id IS NOT OLD.empresa_id OR NEW.usuario_id IS NOT OLD.usuario_id OR (NEW.tipo<>'normal' AND NEW.tipo<>'apertura') OR NEW.revierte_id IS NOT NULL THEN RAISE(ABORT,'asiento_cabecera_inmutable') END;
  SELECT CASE WHEN NEW.tipo IS NOT OLD.tipo THEN RAISE(ABORT,'asiento_tipo_inmutable') END;
  SELECT CASE WHEN NEW.estado='registrado' AND ((NEW.tipo='normal' AND (SELECT count(*) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)<2) OR (SELECT coalesce(sum(debito),0) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)<>(SELECT coalesce(sum(credito),0) FROM lineas_asiento WHERE empresa_id=OLD.empresa_id AND asiento_id=OLD.id)) THEN RAISE(ABORT,'asiento_desbalanceado') END;
  SELECT CASE WHEN NEW.estado='registrado' AND (NEW.numero IS NULL OR EXISTS(SELECT 1 FROM periodos p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.periodo_id AND (p.estado<>'abierto' OR NEW.fecha NOT BETWEEN p.fecha_ini AND p.fecha_fin))) THEN RAISE(ABORT,'asiento_periodo_invalido') END;
END;
--> statement-breakpoint
PRAGMA user_version = 7;
