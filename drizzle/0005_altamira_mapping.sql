CREATE TABLE altamira_mapeo (
  empresa_id INTEGER NOT NULL,
  ejercicio INTEGER NOT NULL CHECK (ejercicio IN (2024,2025)),
  fila_fuente TEXT NOT NULL,
  cuenta_id INTEGER NOT NULL,
  detalle_fuente TEXT NOT NULL CHECK (length(trim(detalle_fuente)) BETWEEN 1 AND 150),
  PRIMARY KEY (empresa_id, ejercicio, fila_fuente),
  FOREIGN KEY (empresa_id, cuenta_id) REFERENCES catalogo_cuentas(empresa_id, id)
) STRICT;
--> statement-breakpoint
PRAGMA user_version = 6;
