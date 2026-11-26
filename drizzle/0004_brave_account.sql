CREATE TRIGGER catalogo_uso_hija BEFORE INSERT ON catalogo_cuentas WHEN NEW.padre_id IS NOT NULL AND EXISTS(SELECT 1 FROM lineas_asiento l WHERE l.empresa_id=NEW.empresa_id AND l.cuenta_id=NEW.padre_id) BEGIN SELECT RAISE(ABORT,'catalogo_cuenta_usada_hija'); END;
--> statement-breakpoint
CREATE TRIGGER catalogo_uso_clasificacion BEFORE UPDATE OF tipo,naturaleza,circulante,rubro,contra ON catalogo_cuentas WHEN (NEW.tipo IS NOT OLD.tipo OR NEW.naturaleza IS NOT OLD.naturaleza OR NEW.circulante IS NOT OLD.circulante OR NEW.rubro IS NOT OLD.rubro OR NEW.contra IS NOT OLD.contra) AND EXISTS(SELECT 1 FROM lineas_asiento l WHERE l.empresa_id=OLD.empresa_id AND l.cuenta_id=OLD.id) BEGIN SELECT RAISE(ABORT,'catalogo_cuenta_usada_clasificacion'); END;
--> statement-breakpoint
PRAGMA user_version = 5;
