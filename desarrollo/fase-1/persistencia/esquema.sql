PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS dataset (
    id INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL UNIQUE,
    fuente_pdf TEXT,
    anio_base INTEGER NOT NULL,
    creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS catalogo_cuentas (
    id INTEGER PRIMARY KEY,
    dataset_id INTEGER NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('A', 'P', 'C', 'I', 'K', 'G')),
    clasificacion TEXT NOT NULL CHECK (clasificacion IN (
        'circulante', 'fijo', 'otros_activos', 'pasivo_circulante',
        'largo_plazo', 'capital', 'ingreso', 'costo', 'gasto'
    )),
    naturaleza TEXT NOT NULL CHECK (naturaleza IN ('D', 'A')),
    contra INTEGER NOT NULL CHECK (contra IN (0, 1)),
    rubro TEXT,
    UNIQUE (dataset_id, nombre)
);

CREATE TABLE IF NOT EXISTS saldos (
    dataset_id INTEGER NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    anio INTEGER NOT NULL CHECK (anio IN (2023, 2024, 2025)),
    cuenta_id INTEGER NOT NULL REFERENCES catalogo_cuentas(id) ON DELETE CASCADE,
    debe INTEGER NOT NULL DEFAULT 0 CHECK (debe >= 0),
    haber INTEGER NOT NULL DEFAULT 0 CHECK (haber >= 0),
    PRIMARY KEY (dataset_id, anio, cuenta_id)
);

CREATE TABLE IF NOT EXISTS cierre (
    dataset_id INTEGER NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    anio INTEGER NOT NULL,
    utilidad_neta INTEGER NOT NULL,
    dividendos_decretados INTEGER NOT NULL,
    retenidas_inicial INTEGER NOT NULL,
    retenidas_final INTEGER NOT NULL,
    ok INTEGER NOT NULL CHECK (ok IN (0, 1)),
    PRIMARY KEY (dataset_id, anio)
);

CREATE TABLE IF NOT EXISTS resultado_estado (
    dataset_id INTEGER NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    anio INTEGER NOT NULL,
    clave TEXT NOT NULL,
    valor INTEGER NOT NULL,
    PRIMARY KEY (dataset_id, anio, clave)
);

CREATE TABLE IF NOT EXISTS balance_linea (
    dataset_id INTEGER NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    anio INTEGER NOT NULL,
    seccion TEXT NOT NULL CHECK (seccion IN (
        'circulante', 'fijo', 'otros_activos', 'pasivo_circulante',
        'largo_plazo', 'capital'
    )),
    clave TEXT NOT NULL,
    valor INTEGER NOT NULL,
    PRIMARY KEY (dataset_id, anio, seccion, clave)
);

CREATE TABLE IF NOT EXISTS validacion (
    id INTEGER PRIMARY KEY,
    dataset_id INTEGER NOT NULL REFERENCES dataset(id) ON DELETE CASCADE,
    codigo TEXT NOT NULL,
    esperado TEXT,
    obtenido TEXT,
    ok INTEGER NOT NULL CHECK (ok IN (0, 1))
);