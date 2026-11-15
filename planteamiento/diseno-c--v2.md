# Documento de Diseño — Sistema Contable en C (v2)

> Basado en: `requisitos.md`, `validacion-requisitos.md` y la v1 de este documento.
> Estado: propuesta revisada. Incorpora buenas prácticas de (a) libros contables de partida doble, (b) SQLite embebido y (c) desarrollo de bibliotecas en C. Las fuentes están en §14 y se citan como `[S#]`.
> Convención: **[Fuente]** = práctica respaldada por documentación; **[Decisión]** = criterio propio del diseño, sujeto a revisión; **[Confirmar]** = depende de una respuesta del superior.
> Proyecto académico: **Parcial 3**.

---

## 0. Cambios respecto a la v1

| # | Cambio | Motivo |
|---|---|---|
| 1 | `CHECK` de R-01 reescrito sin cuantificadores | `GLOB` solo soporta `*`, `?` y clases `[...]`; `{6}` no funciona [S12] |
| 2 | Asientos con estado `borrador → registrado`; cuadre validado al registrar | Las líneas se insertan una a una; validar el cuadre por línea es imposible |
| 3 | Asientos registrados **inmutables**; corrección por reversión enlazada (`revierte_id`) | Práctica estándar de libros de partida doble [S7][S8][S10] |
| 4 | Tablas `STRICT` + inicialización de conexión centralizada | `foreign_keys`, `busy_timeout` se reinician por conexión; tipos laxos por defecto [S1][S2][S3] |
| 5 | FKs compuestas `(empresa_id, id)` | Garantiza NF-04: ninguna fila referencia datos de otra empresa |
| 6 | Un `.db` **por empresa**; ejercicios como filas de `periodos` | Elimina la contradicción de la v1 y habilita análisis horizontal (T-11) |
| 7 | Clasificación de cuentas (naturaleza, rubro, circulante, flujo) | Sin ella F-07 y F-08 no pueden derivarse del esquema |
| 8 | Contrato de API completo (sesión, errores, memoria, versionado) | Buenas prácticas de bibliotecas C [S13][S15] |
| 9 | Estrategia de respaldo correcta bajo WAL | Copiar solo el `.db` puede omitir transacciones confirmadas [S6] |
| 10 | Estrategia de pruebas, trazabilidad y criterios de salida por hito | La v1 no definía cómo se verifica cada requisito |
| 11 | Corregidos caracteres corruptos (`creditо`, `creditoo`) en el esquema | Bug invisible en la v1 |
| 12 | **Integración de requisitos del Parcial 3:** D-04 cerrado (13 razones + benchmark), F-07 método indirecto confirmado, nuevos F-11/F-12/F-13 (captura, pro-forma, sensibilidad), gráficos SVG, hitos M9/M10 | Se recibieron los requisitos formales; antes se planificaba sin ellos |

---

## 1. Objetivo y alcance técnico

Implementar el sistema de `requisitos.md` como **un programa en C (C11)** con:

- Un paquete mínimo: binario(s) + un archivo de datos `.db` por empresa.
- Sin servidor de base de datos: persistencia embebida (D-01 → SQLite).
- Cobertura de F-01…F-13, NF-01…NF-06, R-01/R-02 y, si se confirman, T-01…T-14.

**Fuera de alcance v1 (decisión explícita, no omisión) [Confirmar]:** cuentas por cobrar/pagar, inventarios, nómina, impuestos, conciliación bancaria, presupuestos, centros de costo, multimoneda.

---

## 2. Principios de diseño y su respaldo

| # | Principio | Aplicación concreta | Fuente |
|---|---|---|---|
| P1 | **Partida doble como invariante de base de datos**, no solo de la aplicación | Trigger de cuadre al registrar + validación previa en C | [S9] |
| P2 | **Inmutabilidad**: lo registrado no se actualiza ni se borra; se corrige con asientos nuevos | Triggers de bloqueo + `revierte_id` | [S7][S8][S10][S11] |
| P3 | **Los saldos se derivan, no se almacenan** | Mayor, Balanza y estados = consultas sobre las líneas (NF-05) | [S9][S10] |
| P4 | **Escritura atómica**: un asiento completo en una sola transacción | `BEGIN IMMEDIATE … COMMIT` | [S5][S9] |
| P5 | **Dinero en enteros**, nunca en punto flotante | `int64_t` en centavos | [S7] |
| P6 | **Defensa en profundidad**: regla en C **y** en el esquema | FK/CHECK para reglas de fila; triggers para reglas entre filas | [S12] |
| P7 | **Núcleo sin E/S de presentación**; interfaz intercambiable | Hexagonal; `api.h` única cabecera pública | [S13][S15] |
| P8 | **Esquema con versión** y migraciones solo hacia adelante | `PRAGMA user_version` | [S2][S5] |

Regla práctica para elegir mecanismo en SQLite [S12]: `CHECK` cuando la regla depende solo de la fila que se escribe; **trigger** cuando depende de otras filas u otras tablas.

---

## 3. Arquitectura

Hexagonal (puertos y adaptadores), sin cambios de fondo respecto a la v1:

```
 Adaptadores de interfaz:  ui/cli   ui/tui   ui/gui   (intercambiables)
              │ DTOs + ApiStatus
 ┌────────────▼────────────────────────────────────────────┐
 │ api/  — único contrato público (api.h)                  │
 │   autenticación + verificación de permisos              │
 ├─────────────────────────────────────────────────────────┤
 │ Negocio: catalogo · diario · periodos · reportes ·      │
 │          razones · herramientas · usuarios              │
 ├─────────────────────────────────────────────────────────┤
 │ repo/  — única capa que ve SQL (dueña de sqlite3_stmt)  │
 ├─────────────────────────────────────────────────────────┤
 │ SQLite embebido (amalgamación, versión fija)            │
 └─────────────────────────────────────────────────────────┘
```

Reglas: la UI no contiene reglas contables ni SQL; `api/` nunca imprime ni llama a la UI; los módulos de negocio no escriben SQL.

### 3.1 Contrato de la API (`src/api/api.h`)

Se mantienen las reglas de la v1 y se añaden las siguientes, basadas en prácticas de bibliotecas C [S13][S15]:

| Regla | Detalle |
|---|---|
| Tipos opacos | `ApiCtx` es opaco; los DTOs son structs planos. Los tipos abstractos se implementan con punteros opacos [S13] |
| Errores consistentes | **Toda** función pública devuelve `ApiStatus`; ninguna devuelve valores "especiales". Un único enum para toda la API [S13] |
| Detalle del error | `const ApiError *api_ultimo_error(ApiCtx*)` devuelve código + texto neutral en español + campo/registro afectado. Válido hasta la siguiente llamada |
| Propiedad de memoria | "Quien asigna, libera". Resultados de lista: `api_free_*` documentado por tipo. Buffers de entrada son del llamador |
| Versionado de DTOs | Primer campo de cada DTO de entrada: `uint32_t tam` (`sizeof`), para poder ampliar estructuras sin romper |
| Dinero | `typedef int64_t Centavos;` — único tipo para importes |
| Fechas | `char fecha[11]` ISO `YYYY-MM-DD`; se valida en C y en el esquema |
| Longitudes | Constantes públicas (`API_MAX_NOMBRE`, `API_MAX_DESC`); toda cadena de entrada se valida contra ellas |
| Hilos | `ApiCtx` no es seguro entre hilos; un contexto por hilo |
| Sesión y permisos | `api_login(ctx, usuario, clave)`; cada función `api_*` inicia con `api_requiere(ctx, PERM_x)` (NF-06) |
| Versión | `api_version()` y `api_schema_version(ctx)` |

**Superficie mínima de la API** (la v1 omitía varias áreas):

```c
/* Sesión */
ApiStatus api_open(const char *db_path, ApiCtx **out);
void      api_close(ApiCtx *ctx);
ApiStatus api_login(ApiCtx*, const char *usuario, const char *clave);
const ApiError *api_ultimo_error(ApiCtx*);

/* Catálogo (F-01, R-01, NF-01/02, T-08) */
ApiStatus api_cuenta_crear(ApiCtx*, const ApiCuentaIn*, int64_t *id);
ApiStatus api_cuenta_listar(ApiCtx*, ApiCuentaOut **arr, size_t *n);
void      api_free_cuentas(ApiCuentaOut *arr, size_t n);

/* Diario (F-02, T-04, T-05, T-07) */
ApiStatus api_asiento_crear_borrador(ApiCtx*, const ApiAsientoIn*, int64_t *id);
ApiStatus api_asiento_registrar(ApiCtx*, int64_t asiento_id);       /* valida cuadre */
ApiStatus api_asiento_revertir(ApiCtx*, int64_t asiento_id, const char *motivo, int64_t *id_rev);
ApiStatus api_asiento_listar(ApiCtx*, const ApiFiltro*, ApiAsientoOut **arr, size_t *n);

/* Periodos y apertura (T-02, T-03, T-05) */
ApiStatus api_periodo_crear(ApiCtx*, const ApiPeriodoIn*, int64_t *id);
ApiStatus api_saldos_iniciales_cargar(ApiCtx*, int64_t periodo_id, const ApiSaldoIn*, size_t n);
ApiStatus api_periodo_cerrar(ApiCtx*, int64_t periodo_id);          /* genera asiento de cierre */
ApiStatus api_periodo_reabrir(ApiCtx*, int64_t periodo_id, const char *motivo);

/* Reportes bajo demanda (F-03…F-08, T-01, T-11, T-12) — NF-05 */
ApiStatus api_mayor(ApiCtx*, int64_t cuenta_id, const ApiRango*, ApiMovOut **arr, size_t *n);
ApiStatus api_cuenta_t(ApiCtx*, int64_t cuenta_id, const ApiRango*, ApiCuentaTOut *out);
ApiStatus api_balanza(ApiCtx*, int64_t periodo_id, ApiBalanzaOut **out);
ApiStatus api_balance_general(ApiCtx*, const char *fecha, ApiBalanceOut **out);
ApiStatus api_estado_resultados(ApiCtx*, int64_t periodo_id, ApiEROut **out);
ApiStatus api_flujo_efectivo(ApiCtx*, int64_t periodo_id, ApiFlujoOut **out);
ApiStatus api_razones(ApiCtx*, int64_t periodo_id, ApiRazonOut **arr, size_t *n);
ApiStatus api_estado_cuadre(ApiCtx*, ApiCuadreOut *out);            /* NF-03: indicador global */

/* Usuarios, roles, bitácora (NF-06, T-06) */
ApiStatus api_rol_crear(ApiCtx*, const ApiRolIn*, int64_t *id);
ApiStatus api_usuario_crear(ApiCtx*, const ApiUsuarioIn*, int64_t *id);
ApiStatus api_bitacora_listar(ApiCtx*, const ApiFiltro*, ApiBitOut **arr, size_t *n);

/* Exportación (T-09) */
ApiStatus api_exportar(ApiCtx*, ApiReporteId, ApiFormato, const char *ruta_destino);

/* Herramientas independientes (F-09, F-10) — sin BD, sin sesión */
ApiStatus api_sostenibilidad(const ApiPlanIn*, ApiPlanOut *out);
ApiStatus api_intereses(const ApiInteresIn*, ApiInteresOut *out);

/* Captura de datos y supuestos (F-11, NF-03) */
ApiStatus api_datos_complementarios_guardar(ApiCtx*, const ApiDatosCompIn*);
ApiStatus api_datos_complementarios_obtener(ApiCtx*, ApiDatosCompOut *out);
ApiStatus api_supuestos_guardar(ApiCtx*, const ApiSupuestoIn *arr, size_t n);
ApiStatus api_supuestos_listar(ApiCtx*, const char *escenario, ApiSupuestoOut **arr, size_t *n);
ApiStatus api_captura_validar_balance(ApiCtx*, ApiCuadreOut *out);   /* A=P+C con alerta */

/* Proyección pro-forma I 2026 (F-12) */
ApiStatus api_proforma_generar(ApiCtx*, const ApiProformaIn*, ApiProformaOut *out);
/*   → ER pro-forma, BG pro-forma y RNF (ec. 4-1 [Confirmar]) a plena capacidad y con capacidad ociosa */

/* Análisis de sensibilidad (F-13) */
ApiStatus api_sensibilidad_calcular(ApiCtx*, const ApiSupuestoIn *overrides, size_t n,
                                    ApiSensibilidadOut *out);
/*   → utilidad neta, RNF, saldo de efectivo, ROE, razón circulante */
ApiStatus api_escenarios_comparar(ApiCtx*, ApiEscenarioOut **arr, size_t *n);
/*   → pesimista / base / optimista, en tabla */

/* Gráficos (T-11/T-12, F-13) — SVG generado en C, cero dependencias */
ApiStatus api_grafico_generar(ApiCtx*, ApiGraficoId, ApiRango, const char *ruta_destino);
```

### 3.2 Compilación y estructura

Sin cambios respecto a la v1: un binario por interfaz (`contab-cli`, `contab-tui`, `contab-gui`) enlazando el mismo núcleo; pruebas contra `api/` sin UI. Estructura de directorios igual a la v1, añadiendo los módulos de negocio del Parcial 3 (`captura/`, `proyeccion/`, `sensibilidad/`, `graficos/`), `tests/golden/` (datasets de referencia, §10) y `tools/` (linter de ASCII para `schema.sql`, script de respaldo/restauración).

---

## 4. Persistencia (D-01): SQLite embebido

La decisión de la v1 se mantiene (SQLite por ser embebida, relacional y sin mantenimiento propio). Se añaden las prácticas operativas siguientes.

### 4.1 Una base de datos por empresa
Un archivo `.db` por empresa. Los ejercicios son filas de `periodos`, no archivos distintos, para permitir comparar periodos (T-11/T-12). Aun así, **todas las tablas llevan `empresa_id`** (NF-04) y las FKs son compuestas (§5).

### 4.2 Inicialización centralizada de conexión
Una única función `repo_conn_abrir()` es la **única** que llama a `sqlite3_open_v2`. Motivo: `foreign_keys` y `busy_timeout` son por conexión y se pierden si se omiten [S1][S3]; `journal_mode=WAL` persiste en el archivo [S4].

```sql
PRAGMA foreign_keys = ON;      -- por conexión; si el resultado no es 1, abortar
PRAGMA busy_timeout = 5000;    -- por conexión
PRAGMA journal_mode = WAL;     -- se guarda en el archivo
PRAGMA synchronous = FULL;     -- [Decisión] contabilidad: priorizar durabilidad sobre velocidad
PRAGMA application_id = <constante propia>;   -- identifica el archivo como de este programa
PRAGMA user_version = N;       -- versión de esquema (migraciones)
```
Tras abrir: verificar `PRAGMA foreign_keys` = 1 y `PRAGMA user_version` compatible; si no, `API_ERR_INTERNA`.

### 4.3 Tablas `STRICT`
Todas las tablas se declaran `STRICT` (SQLite ≥ 3.37) para que el motor imponga tipos; sin ello una columna `INTEGER` acepta texto [S1][S3][S4]. Consecuencia: fechas como `TEXT` ISO validadas con `CHECK (date(fecha)=fecha)`, y banderas como `INTEGER CHECK (x IN (0,1))`.

### 4.4 Transacciones
Escrituras con `BEGIN IMMEDIATE` (falla rápido si hay otro escritor; un `BEGIN` diferido puede dar `SQLITE_BUSY` a mitad de transacción) [S5]. Transacciones cortas. Sentencias siempre con `sqlite3_prepare_v2` + `sqlite3_bind_*`; nunca SQL concatenado.

### 4.5 Versión de SQLite y opciones de compilación
- Fijar una versión de la amalgamación en `third_party/` y registrarla en el repositorio.
- Una fuente [S6] indica que existe un defecto histórico de "WAL reset" corregido en versiones recientes (3.51.3 o posteriores, o backports como 3.50.7 / 3.44.6). **[Confirmar en sqlite.org/wal.html#walreset]** antes de fijar la versión.
- Revisar en la documentación de SQLite las opciones de compilación recomendadas (p. ej. desactivar cadenas con comillas dobles como identificadores y activar claves foráneas por defecto) y registrar las elegidas en el `Makefile`.

### 4.6 Respaldo y restauración
En modo WAL una transacción confirmada puede existir solo en `*-wal`; **copiar únicamente el `.db` con la aplicación abierta puede omitir datos** [S6]. Estrategia:
1. Respaldo en caliente con la API de respaldo de SQLite (`sqlite3_backup_init/step/finish`); `VACUUM INTO` como alternativa compacta [S5][S6].
2. Tras cada respaldo: `PRAGMA integrity_check` y `PRAGMA foreign_key_check` sobre la copia.
3. Probar la restauración periódicamente (un respaldo no probado no cuenta) [S6].
4. Documentar que en ejecución existirán archivos auxiliares `-wal` y `-shm` junto al `.db` (el paquete es "un ejecutable + un `.db`" solo con la aplicación cerrada).

### 4.7 Migraciones
`PRAGMA user_version` + un script por versión, **solo hacia adelante** [S2][S5]. SQLite no permite `DROP CONSTRAINT`; cambiar un `CHECK` implica reconstruir la tabla [S12], así que los cambios de reglas deben planificarse como migraciones.

---

## 5. Modelo de datos v2

### 5.1 Entidades

```
empresa ─┬─ catalogo_cuentas (auto-relación padre/hijo)
         ├─ periodos
         ├─ asientos ── asiento_lineas ──► catalogo_cuentas
         │     └─ revierte_id (auto-relación)
         ├─ saldos_iniciales ──► catalogo_cuentas
         ├─ datos_complementarios          (F-11: acciones, capacidad, …)
         ├─ supuestos (por escenario)      (F-11/F-12/F-13)
         ├─ benchmark_industria            (F-08: promedio de las 13 razones)
         ├─ usuarios ── usuario_rol ── roles ── rol_permiso ── permisos
         └─ bitacora (solo inserción)
```

### 5.2 Clasificación de cuentas (nuevo; habilita F-05…F-08)

| Atributo | Valores | Para qué sirve |
|---|---|---|
| `tipo` | A, P, C, I, K (costos), G | Estructura de estados. Mapa propuesto del primer dígito del código: 1=A, 2=P, 3=C, 4=I, 5=K, 6=G **[Confirmar]** |
| `naturaleza` | D (deudora), A (acreedora) | Cálculo del saldo; detección de saldos anómalos (D-03) |
| `circulante` | corriente / no_corriente / NULL | Razones de liquidez y presentación del Balance |
| `rubro` | lista controlada (efectivo, clientes, inventarios, activo fijo, proveedores, capital social, utilidades retenidas, ventas, costo de ventas, intereses, …) | Razones financieras (las 13 de `requisitos.md` §2.1, D-04 cerrado) |
| `flujo` | operacion / inversion / financiamiento / efectivo / NULL | Estado de Flujo de Efectivo — **método indirecto confirmado** (F-07) |
| `contra` | 0/1 | Cuentas regularizadoras (p. ej. depreciación acumulada) |

### 5.3 Esquema esencial (el detalle completo vive en `schema.sql`)

```sql
CREATE TABLE catalogo_cuentas (
  id          INTEGER PRIMARY KEY,
  empresa_id  INTEGER NOT NULL REFERENCES empresa(id),
  codigo      TEXT    NOT NULL,
  nombre      TEXT    NOT NULL,
  tipo        TEXT    NOT NULL CHECK (tipo IN ('A','P','C','I','K','G')),
  naturaleza  TEXT    NOT NULL CHECK (naturaleza IN ('D','A')),
  padre_id    INTEGER,
  circulante  TEXT    CHECK (circulante IN ('corriente','no_corriente')),
  rubro       TEXT,
  flujo       TEXT    CHECK (flujo IN ('operacion','inversion','financiamiento','efectivo')),
  contra      INTEGER NOT NULL DEFAULT 0 CHECK (contra IN (0,1)),
  UNIQUE (empresa_id, codigo),
  UNIQUE (empresa_id, id),                                   -- destino de FKs compuestas
  FOREIGN KEY (empresa_id, padre_id) REFERENCES catalogo_cuentas (empresa_id, id),
  -- R-01: 7 caracteres, primer dígito 1-6, resto hexadecimal en MAYÚSCULA
  CONSTRAINT ck_codigo CHECK (
    length(codigo) = 7 AND
    codigo GLOB '[1-6][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F][0-9A-F]'),
  -- Coherencia tipo/primer dígito (solo si se confirma el mapa de §5.2)
  CONSTRAINT ck_tipo_prefijo CHECK (tipo = CASE substr(codigo,1,1)
    WHEN '1' THEN 'A' WHEN '2' THEN 'P' WHEN '3' THEN 'C'
    WHEN '4' THEN 'I' WHEN '5' THEN 'K' WHEN '6' THEN 'G' END)
) STRICT;
```
Notas: `GLOB` distingue mayúsculas, por eso el código se normaliza a mayúsculas en C antes de guardar. En una FK compuesta con `padre_id` nulo la restricción no se evalúa, lo que permite las cuentas raíz.

```sql
CREATE TABLE periodos (
  id INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  ejercicio  INTEGER NOT NULL,
  fecha_ini  TEXT NOT NULL CHECK (date(fecha_ini) = fecha_ini),
  fecha_fin  TEXT NOT NULL CHECK (date(fecha_fin) = fecha_fin),
  estado     TEXT NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','cerrado')),
  UNIQUE (empresa_id, id),
  CHECK (fecha_fin >= fecha_ini)
) STRICT;
-- No traslape de periodos de una empresa: trigger BEFORE INSERT (regla entre filas).

CREATE TABLE asientos (
  id INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL,
  periodo_id INTEGER NOT NULL,
  numero     INTEGER,                         -- correlativo sin huecos, asignado al registrar
  fecha      TEXT NOT NULL CHECK (date(fecha) = fecha),
  tipo       TEXT NOT NULL CHECK (tipo IN ('apertura','normal','ajuste','cierre','reversion')),
  estado     TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','registrado')),
  revierte_id INTEGER,
  descripcion TEXT NOT NULL,
  usuario_id INTEGER NOT NULL,
  creado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE (empresa_id, id),
  UNIQUE (empresa_id, numero),
  CHECK (estado = 'borrador' OR numero IS NOT NULL),
  FOREIGN KEY (empresa_id, periodo_id)  REFERENCES periodos (empresa_id, id),
  FOREIGN KEY (empresa_id, revierte_id) REFERENCES asientos (empresa_id, id)
) STRICT;
CREATE UNIQUE INDEX ux_asiento_revierte ON asientos (revierte_id) WHERE revierte_id IS NOT NULL;

CREATE TABLE asiento_lineas (
  id INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL,
  asiento_id INTEGER NOT NULL,
  cuenta_id  INTEGER NOT NULL,
  debito     INTEGER NOT NULL DEFAULT 0 CHECK (debito  >= 0),
  credito    INTEGER NOT NULL DEFAULT 0 CHECK (credito >= 0),
  descripcion TEXT,
  CHECK ((debito > 0) <> (credito > 0)),        -- exactamente uno de los dos lados
  FOREIGN KEY (empresa_id, asiento_id) REFERENCES asientos (empresa_id, id),
  FOREIGN KEY (empresa_id, cuenta_id)  REFERENCES catalogo_cuentas (empresa_id, id)  -- NF-01 + NF-04
) STRICT;
```

Tablas del Parcial 3 (F-11…F-13):

```sql
-- F-11: datos complementarios de la entidad (una fila por empresa)
CREATE TABLE datos_complementarios (
  empresa_id             INTEGER PRIMARY KEY REFERENCES empresa(id),
  acciones_en_circulacion INTEGER,          -- para utilidad por acción (F-06)
  capacidad_plena_ventas  INTEGER,          -- centavos; capacidad a plena carga (F-12)
  ventas_actuales         INTEGER,          -- centavos; base de la proyección
  CHECK (acciones_en_circulacion IS NULL OR acciones_en_circulacion > 0),
  CHECK (capacidad_plena_ventas  IS NULL OR capacidad_plena_ventas  >= 0),
  CHECK (ventas_actuales         IS NULL OR ventas_actuales         >= 0)
) STRICT;

-- F-11/F-12/F-13: supuestos de proyección y sensibilidad, por escenario
CREATE TABLE supuestos (
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  escenario  TEXT    NOT NULL CHECK (escenario IN ('pesimista','base','optimista','personalizado')),
  clave      TEXT    NOT NULL,   -- 'crec_ventas','pct_costo_ventas','dias_cobranza','payout', …
  valor      REAL    NOT NULL,   -- tasas/porcentajes; solo para supuestos, nunca saldos (§7)
  PRIMARY KEY (empresa_id, escenario, clave)
) STRICT;

-- F-08: promedio de la industria (semilla con las 13 razones de requisitos §2.1; editable)
CREATE TABLE benchmark_industria (
  empresa_id  INTEGER NOT NULL REFERENCES empresa(id),
  clave_razon TEXT    NOT NULL,  -- 'margen_utilidad','roa','roe', … (catálogo de las 13)
  valor       REAL    NOT NULL,
  PRIMARY KEY (empresa_id, clave_razon)
) STRICT;
```
Notas: los importes contables siguen en `int64_t` centavos; `REAL` se usa solo para tasas/porcentajes de supuestos y benchmarks (misma política que las herramientas F-09/F-10, §7). `benchmark_industria` se siembra al crear la empresa con los promedios de `requisitos.md` §2.1.

### 5.4 Triggers esenciales (reglas entre filas)

```sql
-- T-04: el cuadre se valida AL REGISTRAR, no por línea.
CREATE TRIGGER trg_asiento_registrar
BEFORE UPDATE OF estado ON asientos
WHEN OLD.estado = 'borrador' AND NEW.estado = 'registrado'
BEGIN
  SELECT RAISE(ABORT, 'ASIENTO_DESCUADRADO')
  WHERE (SELECT COUNT(*) FROM asiento_lineas WHERE asiento_id = NEW.id) < 2
     OR (SELECT COALESCE(SUM(debito),0) - COALESCE(SUM(credito),0)
           FROM asiento_lineas WHERE asiento_id = NEW.id) <> 0;
  SELECT RAISE(ABORT, 'PERIODO_CERRADO')
  WHERE (SELECT estado FROM periodos WHERE id = NEW.periodo_id) = 'cerrado';
END;

-- P2: lo registrado no se modifica ni se borra.
CREATE TRIGGER trg_asiento_inmutable_upd BEFORE UPDATE ON asientos
WHEN OLD.estado = 'registrado'
BEGIN SELECT RAISE(ABORT, 'ASIENTO_INMUTABLE'); END;

CREATE TRIGGER trg_asiento_inmutable_del BEFORE DELETE ON asientos
WHEN OLD.estado = 'registrado'
BEGIN SELECT RAISE(ABORT, 'ASIENTO_INMUTABLE'); END;

CREATE TRIGGER trg_lineas_inmutables_ins BEFORE INSERT ON asiento_lineas
WHEN (SELECT estado FROM asientos WHERE id = NEW.asiento_id) = 'registrado'
BEGIN SELECT RAISE(ABORT, 'ASIENTO_INMUTABLE'); END;
-- (análogos BEFORE UPDATE / BEFORE DELETE sobre asiento_lineas)

-- T-08: solo cuentas hoja reciben movimientos.
CREATE TRIGGER trg_linea_imputable BEFORE INSERT ON asiento_lineas
WHEN EXISTS (SELECT 1 FROM catalogo_cuentas WHERE padre_id = NEW.cuenta_id)
BEGIN SELECT RAISE(ABORT, 'CUENTA_NO_IMPUTABLE'); END;

-- T-08 (recíproca): no colgar una subcuenta de una cuenta que ya tiene movimientos.
CREATE TRIGGER trg_cuenta_hijo_con_movs BEFORE INSERT ON catalogo_cuentas
WHEN NEW.padre_id IS NOT NULL
 AND EXISTS (SELECT 1 FROM asiento_lineas WHERE cuenta_id = NEW.padre_id)
BEGIN SELECT RAISE(ABORT, 'PADRE_CON_MOVIMIENTOS'); END;

-- Bitácora solo-inserción.
CREATE TRIGGER trg_bitacora_upd BEFORE UPDATE ON bitacora
BEGIN SELECT RAISE(ABORT, 'BITACORA_INMUTABLE'); END;
CREATE TRIGGER trg_bitacora_del BEFORE DELETE ON bitacora
BEGIN SELECT RAISE(ABORT, 'BITACORA_INMUTABLE'); END;
```
La capa `repo/` traduce los mensajes de `RAISE` a `ApiStatus`. La hoja se **deriva** (no existe `es_hoja` almacenado): evita desincronización.

### 5.5 NF-02 — interpretación propuesta **[Confirmar]**
"No insertar en medio" se define como: (1) el `codigo` y el `padre_id` de una cuenta son **inmutables** tras crearla (trigger `BEFORE UPDATE OF codigo, padre_id`); (2) una cuenta nueva bajo un padre recibe un código **mayor** que el máximo de sus hermanas (comparación textual válida porque los códigos son de longitud fija y mayúsculas). Así la numeración existente nunca se altera. Sin la confirmación del superior se implementa solo (1).

### 5.6 Bitácora
La capa `repo/` registra cada alta/modificación/borrado relevante (catálogo, periodos, usuarios, roles, cierres/reaperturas) **en la misma transacción** que el cambio. Como los asientos son inmutables, el propio libro es la traza de los movimientos; la bitácora cubre el resto. *Opcional:* encadenar un hash con el registro previo para que la manipulación sea detectable [S8].

---

## 6. Corrección, ajustes y cierre (D-02, T-05, T-07)

- **Corrección** **[Decisión, Confirmar]**: no se edita un asiento registrado. Se genera un asiento de **reversión** (mismas líneas con débito/crédito invertidos, `revierte_id` apuntando al original) y, si procede, un asiento nuevo correcto. Original, reversión y corrección permanecen visibles y enlazados [S8][S10]. Un asiento solo puede revertirse una vez (índice único parcial).
- **Compatibilidad con NF-05**: la reversión es un asiento más; al registrarse, todo lo derivado (Mayor, Balanza, estados) se actualiza automáticamente porque se calcula bajo demanda. Para el usuario, "corregir" sigue siendo una sola acción.
- **Ajustes** (T-05): asientos `tipo='ajuste'` dentro del periodo abierto.
- **Apertura** (T-03): asiento `tipo='apertura'` generado desde `saldos_iniciales`; debe cuadrar como cualquier asiento.
- **Cierre** (T-02/T-05) [S8]: (1) calcular la utilidad del periodo; (2) generar el asiento `tipo='cierre'` que lleva ingresos, costos y gastos a cero y traslada el resultado a la cuenta de utilidades del patrimonio; (3) marcar el periodo `cerrado`. La reapertura exige permiso especial, motivo y queda en bitácora.

---

## 7. Reportes y reglas de cálculo

| Reporte | Regla de derivación |
|---|---|
| Libro Mayor / Cuenta T | `SUM(debito)`, `SUM(credito)` por cuenta; saldo según `naturaleza`. Solo asientos `registrado` |
| Balanza (T-01) | Saldo inicial + movimientos + saldo final por cuenta; **total débitos = total créditos** o se marca descuadre |
| Balance General (F-05) | Agrupa por `tipo`, `circulante`, `contra`. Mientras el periodo esté abierto incluye la **utilidad del periodo** para que *Activo = Pasivo + Capital + Utilidad*. Presentación **comparativa 2024/2025**; conciliación de retenidas: `saldo24 + UN25 − dividendos25 = saldo25` |
| Estado de Resultados (F-06, R-02) | Estructura fija: Ventas netas → Costo de ventas → Utilidad bruta → Gastos de operación → UAII → UAI → **ISR (25 %)** → Utilidad neta → **UPA** (UN ÷ acciones de `datos_complementarios`). Excluye asientos de cierre |
| Flujo de Efectivo (F-07) | **Método indirecto confirmado** (op/inversión/financiamiento vía `flujo`); concilia con el cambio en Caja y bancos; calcula además **flujo de efectivo libre** |
| Razones (F-08) | Las 13 de `requisitos.md` §2.1 para 2024 y 2025 sobre `rubro`/`circulante`; comparación vs `benchmark_industria` con **semáforo**; **DuPont** (ROA = margen × rotación; ROE = ROA ÷ (1 − D/A)); comentario por categoría |
| NF-03 descuadres | `api_estado_cuadre` evalúa: ΣD=ΣC global, A=P+C+U, balanza equilibrada; la UI lo muestra siempre en un indicador visible. `api_captura_validar_balance` reutiliza la misma regla en el formulario F-11 |
| Captura (F-11) | Cuentas 2024/2025 + `datos_complementarios` + `supuestos`; alerta si A≠P+C |
| Pro-forma I (F-12) | Método % de ventas: ventas₂₅ × (1+g) → costos/gastos por supuestos → ISR → UN → UPA; BG pro-forma por % ventas; **RNF = [ec. 4-1 del libro, Confirmar]** — estándar provisoria: `(A/S)ΔS − (L/S)ΔS − M·S₁·(1−d)`, calculada **a plena capacidad y con capacidad ociosa** (si `ventas_actuales < capacidad_plena_ventas`, los activos fijos no crecen en proporción) |
| Sensibilidad (F-13) | Reejecuta la proyección con `overrides` de ≥6 supuestos; devuelve UN, RNF, saldo de efectivo, ROE y razón circulante. `api_escenarios_comparar` corre pesimista/base/optimista |
| Gráficos (T-11/12, F-13) | Módulo `graficos/` en C: genera **SVG** (barras, líneas, pastel) sin dependencias externas; rutas vía `api_grafico_generar` |

**D-03 (saldos negativos) [Decisión v1]:** no se reclasifican ni se ocultan; se presentan tal cual y se marcan con una advertencia `saldo_anomalo` (saldo contrario a la naturaleza). La reclasificación por presentación (p. ej. sobregiro) queda como decisión pendiente.

**Dinero y tasas:** importes en `int64_t` centavos con verificación de desbordamiento en sumas. Las herramientas F-09/F-10 usan `double` para tasas y devuelven importes redondeados a centavos con una política documentada **[Confirmar]**. Nunca se usa `double` para saldos contables [S7].

---

## 8. Seguridad y roles (NF-06)

- Permisos como códigos (`asiento.registrar`, `asiento.revertir`, `periodo.cerrar`, `periodo.reabrir`, `catalogo.editar`, `reporte.ver`, `usuario.admin`…). Rol `admin` no eliminable; no se puede quitar al último admin. El admin crea roles asignando permisos.
- La verificación ocurre en `api/` antes del negocio.
- Contraseñas: hash con Argon2id (o scrypt) con sal por usuario; nunca texto plano. Vendorizar una implementación pequeña **[Verificar licencia]**.
- **Limitación documentada:** los roles se aplican en la aplicación; quien tenga acceso directo al archivo `.db` puede eludirlos. El cifrado del archivo queda fuera de v1.

---

## 9. Calidad del código en C

Basado en SEI CERT C [S14] y recomendaciones de interfaces [S13]:

- Compilar con `-std=c11 -Wall -Wextra -Wpedantic -Wconversion -Werror`.
- CI con **ASan + UBSan** en cada ejecución de pruebas; Valgrind en ejecución nocturna.
- Análisis estático (clang-tidy / cppcheck) como paso bloqueante.
- Reglas CERT prioritarias: MEM (propiedad y liberación), INT (desbordamiento al sumar centavos), STR/ARR (longitudes de buffers), EXP34 (punteros nulos) y revisión de **todo valor de retorno** (API04-C).
- Propiedad de `sqlite3_stmt` exclusivamente en `repo_*`; cada `prepare` con su `finalize`.
- Convención de nombres con prefijo por módulo (`api_`, `repo_`, `cat_`, `dia_`) y de errores única (`ApiStatus`).
- Revisión de código obligatoria en cambios a `schema.sql`, triggers y `api.h`.
- Linter de ASCII sobre `schema.sql` y fuentes (previene caracteres corruptos como los de la v1).

---

## 10. Estrategia de pruebas y trazabilidad

### 10.1 Niveles
1. **Unitarias** de utilidades (`core/hex.c`, dinero, fechas).
2. **De API**: cada caso de uso contra una BD temporal (sin UI).
3. **De defensa en BD**: pruebas que escriben **SQL directo** (saltándose la API) y verifican que el esquema rechaza la violación. Demuestra la defensa en profundidad (P6).
4. **De propiedades**: generar asientos aleatorios válidos y comprobar siempre ΣD=ΣC, A=P+C+U y que *registrar + revertir* deja los saldos como al inicio.
5. **Dataset de referencia ("golden")**: una empresa de ejemplo con catálogo y asientos cuyo Balance, Resultados, Balanza y Flujo se calculan a mano; se compara la salida del sistema en cada cambio. **Ampliado (Parcial 3):** 50 cuentas + datos complementarios + supuestos; pro-forma I con RNF a plena y a capacidad ociosa; 3 escenarios de sensibilidad; conciliación de retenidas; SVG generado con estructura XML válida — todo verificado contra cálculo manual.
6. **Respaldo/restauración**: respaldar, restaurar, `integrity_check` y `foreign_key_check`.

### 10.2 Trazabilidad (requisito → mecanismo → prueba)

| Requisito | Mecanismo | Prueba (criterio de aceptación) |
|---|---|---|
| R-01 | `ck_codigo` + `core/hex.c` | Rechaza `0000000`, `7000000`, `100000`, `1000000G`, minúsculas; acepta `1000000`, `3D40000` |
| NF-01 | FK compuesta + validación C | Asiento con cuenta inexistente → `API_ERR_CUENTA_INEXISTENTE`, nada se escribe |
| NF-02 | Triggers de inmutabilidad de código/padre | Cambiar `codigo` o `padre_id` → error; hija con código menor que su hermana → error |
| NF-03 | `api_estado_cuadre` | Con datos forzados descuadrados, el indicador marca error |
| NF-04 | `empresa_id` + FK compuestas | Línea de empresa A apuntando a cuenta de empresa B → rechazo en SQL directo |
| NF-05 | Derivación bajo demanda | Revertir un asiento cambia Mayor, Balanza y Balance sin pasos adicionales |
| NF-06 | Permisos en `api/` | Usuario sin `periodo.cerrar` → `API_ERR_PERMISO` |
| T-04 | Trigger de registro | Asiento con ΣD≠ΣC → `API_ERR_DESCUADRE`; asiento de una sola línea → rechazo |
| T-02 | Triggers de periodo | Registrar en periodo cerrado → `API_ERR_PERIODO_CERRADO` |
| T-06 | Bitácora solo-inserción | `UPDATE`/`DELETE` sobre `bitacora` → error |
| T-07 | Reversión | Reversión invierte exactamente al original; segunda reversión → rechazo |
| T-08 | Triggers de imputabilidad | Asiento en cuenta con hijas → `API_ERR_CUENTA_NO_IMPUTABLE` |
| R-02 | Estado de Resultados | Utilidad del dataset golden coincide con el cálculo manual |
| F-05 (retenidas) | Conciliación en Balance | `saldo24 + UN25 − div25 = saldo25` sobre el golden; si se fuerza un valor, la conciliación marca error |
| F-06 (ISR/UPA) | ER con ISR y UPA | UN del golden = UAI × (1 − 0.25); UPA = UN ÷ acciones |
| F-07 (FCL) | Flujo indirecto | Flujo del golden concilia con el cambio en Caja; FCL coincide con el manual |
| F-08 (DuPont/semáforo) | `api_razones` ampliada | ROA/ROE del golden = DuPont; semáforo rojo/verde según benchmark |
| F-11 | `api_captura_validar_balance` | Balance desbalanceado → alerta visible; corregido → OK |
| F-12 | `api_proforma_generar` | RNF del golden (plena y ociosa) coincide con la fórmula manual; ec. 4-1 **[Confirmar]** |
| F-13 | `api_sensibilidad_calcular` / `api_escenarios_comparar` | Overrides de supuestos cambian los 5 KPIs; 3 escenarios ordenados pesimista ≤ base ≤ optimista en utilidad |
| T-11/12 + F-13 | `api_grafico_generar` | SVG generado es XML bien formado y contiene las series esperadas |

---

## 11. Plan de construcción con criterios de salida

| Hito | Contenido | Criterio de salida |
|---|---|---|
| **M0** | Resolver con el superior las preguntas de §12; fijar versión de SQLite; esqueleto (Makefile, CI, linters, `repo_conn_abrir`, `schema.sql` v1, `api_open/close`) | CI verde; BD se crea con `user_version`; `foreign_keys`=1 verificado |
| **M1 — corte vertical** | Catálogo + R-01 + NF-01/02 + T-08 + borrador/registro de asiento + Mayor + Balanza, con CLI mínima | Dataset golden pequeño reproducido de punta a punta; pruebas de defensa en BD verdes |
| **M2** | Periodos, saldos iniciales, apertura, ajustes, reversión, cierre (T-02/03/05/07) | Ciclo completo apertura → asientos → cierre sobre el golden |
| **M3** | Balance, Resultados, utilidad, indicador de descuadre (F-05/06, R-02, NF-03); comparativo 2024/2025, conciliación de retenidas, ISR y UPA | Estados del golden coinciden con el cálculo manual |
| **M4** | Usuarios, roles, permisos, bitácora (NF-06, T-06) | Matriz de permisos probada; bitácora inmutable |
| **M5** | Flujo de Efectivo **indirecto** + FCL y Razones con benchmark/DuPont/semáforo (F-07/08) | Flujo concilia con caja; 13 razones + DuPont del golden verificados |
| **M6** | Herramientas F-09/F-10 (sin BD; paralelizable desde M0) | Pruebas numéricas contra casos calculados a mano |
| **M7** | Exportación (T-09), análisis horizontal/vertical (T-11/12) con **gráficos SVG**, respaldo/restauración | Restauración probada; ≥2 SVG válidos del golden |
| **M8** | Adaptador TUI/GUI según necesidad | Sin cambios en `api/` ni negocio |
| **M9 — Parcial 3** | Captura F-11 (datos complementarios, supuestos, alerta A=P+C), proyección F-12 (pro-forma I + RNF plena/ociosa) y sensibilidad F-13 (≥6 supuestos, 3 escenarios + gráfico) | Golden de proyección/sensibilidad reproducido; escenarios y SVG verificados |
| **M10 — Parcial 3** | Menú principal (T-14) y manual breve de uso (T-13) | Navegación completa desde el menú; manual cubre los flujos del golden |

Cada hito deja un binario funcional y su conjunto de pruebas en verde antes de continuar.

---

## 12. Preguntas cerradas para el superior (desbloquean el diseño)

1. **R-01:** ¿el código es de 7 dígitos? (el ejemplo `3D4000` tiene 6).
2. ¿El primer dígito determina el tipo de cuenta (1=Activo … 6=Gastos)? ¿Los costos van en el 5?
3. **NF-02:** ¿se acepta la interpretación de §5.5 (códigos inmutables + nuevos códigos siempre mayores a los de sus hermanas)?
4. **D-02/T-07:** ¿corrección por reversión (recomendado) o edición directa con bitácora?
5. **D-03:** ¿cómo se presentan activos/pasivos/capital con saldo negativo?
6. ~~**D-04:** lista exacta de las 13 razones con sus fórmulas.~~ **Cerrado** — `requisitos.md` §2.1 (13 razones + promedio de industria).
7. ~~**F-07:** ¿método indirecto o directo?~~ **Cerrado** — **indirecto** (requisito Parcial 3).
8. Moneda única y número de decimales; política de redondeo en intereses.
9. **D-05/D-06:** variables de sostenibilidad y definición de "tasa esperada" / "tasa verdadera".
10. ¿Se confirman T-01…T-14? ¿Cuáles son obligatorias para v1?
11. Marco contable aplicable (NIIF/local) y si se requiere Estado de Cambios en Patrimonio y Notas (T-10).
12. Plataforma objetivo (Linux/Windows/macOS) e idioma de la interfaz.
13. Confirmación explícita de lo **fuera de alcance** (§1).
14. **Ecuación 4-1 del RNF (D-07):** **[Confirmar — recordatorio]** buscar la ecuación exacta en el libro de texto; hasta entonces rige la fórmula estándar provisoria de §7.

---

## 13. Riesgos

| Riesgo | Mitigación |
|---|---|
| D-04 cerrado; D-05/D-06 y ec. 4-1 (D-07) sin definir | F-08 desbloqueado; D-05/D-06 bloquean parte de F-10; la ec. 4-1 usa fórmula estándar provisoria hasta confirmar |
| Desbordamiento o redondeo en dinero | `int64_t` centavos, comprobación de desbordamiento, propiedades en pruebas |
| Reglas cambiantes en `CHECK` (no se pueden alterar) | Migraciones con reconstrucción de tabla; reglas inciertas como triggers |
| Triggers difíciles de depurar | Mensajes `RAISE` estandarizados + una prueba por trigger (§10.2) |
| Respaldo corrupto o incompleto bajo WAL | API de respaldo + verificación + restauración de prueba [S6] |
| Defecto del motor en la versión elegida | Fijar versión actual y revisar notas de SQLite antes de cada actualización |
| Evasión de roles editando el `.db` | Limitación documentada; cifrado fuera de v1 |
| Fugas/errores de memoria en C | Propiedad explícita, ASan/UBSan, Valgrind, reglas CERT |
| Crecimiento del esquema | `user_version` + migraciones hacia adelante |

---

## 14. Referencias

SQLite y persistencia
- [S1] Convenciones SQLite (PRAGMAs, STRICT, claves foráneas) — https://www.claudepluginhub.com/skills/jsamuelsen11-ccfg-sqlite-plugins-ccfg-sqlite/sqlite-conventions
- [S2] SQLite PRAGMA cheatsheet (claves foráneas, `user_version`) — https://cj.rs/blog/sqlite-pragma-cheatsheet-for-performance-and-consistency
- [S3] Propuesta de "ediciones" de SQLite: alcance de cada ajuste (conexión/archivo/tabla) — https://braindetox.kr/en/posts/sqlite_editions_proposal_2026.html
- [S4] Guía de desarrollo SQLite (WAL persistente, `foreign_keys` por conexión) — https://www.skills.lc/AnExiledDev/CodeForge/anexileddev-codeforge-devcontainer-plugins-devs-marketplace-plugins-codedirective-skills-skills-sqlite-skill-md
- [S5] Patrones embebidos (BEGIN IMMEDIATE, respaldo, VACUUM INTO, migraciones) — https://www.claudepluginhub.com/skills/jsamuelsen11-ccfg-sqlite-plugins-ccfg-sqlite/embedded-patterns
- [S6] Respaldo de SQLite en modo WAL — https://oneuptime.com/blog/post/2026-09-08-back-up-wal-mode-sqlite-safely/view
- Documentación oficial a consultar: https://www.sqlite.org/wal.html · https://www.sqlite.org/backup.html · https://www.sqlite.org/lang_vacuum.html
- [S12] CHECK vs. triggers y reconstrucción de tablas — https://coddy.tech/docs/he/sqlite/check-constraints ; sintaxis de `GLOB` — https://docs.turso.tech/sql-reference/expressions (contrastar con https://www.sqlite.org/lang_expr.html)

Libros contables de partida doble
- [S7] Diseño de libro contable inmutable — https://dodopayments.com/blogs/payment-ledger-design
- [S8] Libro mayor: asientos de reversión/corrección, cierre de periodo — https://www.techinterview.org/post/3233469735/lld-ledger-system/ y https://www.techinterview.org/post/3233471081/lld-ledger-service/
- [S9] Arquitectura de libros: invariantes en la BD, saldos derivados — https://trio.dev/?p=40450
- [S10] Libro de partida doble para ingenieros — https://www.youngju.dev/blog/2026-07-01-double-entry-ledger.en
- [S11] Trampas comunes al construir un libro contable — https://medium.com/slope-stories/solving-the-five-most-common-pitfalls-from-building-a-payments-ledger-0afe1a6eceae

Desarrollo en C
- [S13] SEI CERT API03-C (interfaces consistentes, tipos opacos) y API04-C (manejo consistente de errores) — https://wiki.sei.cmu.edu/confluence/spaces/c/pages/87152287/API03-C.+Create+consistent+interfaces+and+capabilities+across+related+functions · https://wiki.sei.cmu.edu/confluence/spaces/c/pages/87152244/API04-C.+Provide+a+consistent+and+usable+error-checking+mechanism
- [S14] SEI CERT C Coding Standard — https://abougouffa.github.io/awesome-coding-standards/sei-cert-c-2016.pdf
- [S15] Patrón de punteros opacos en C — https://community.memfault.com/t/practical-design-patterns-opaque-pointers-and-objects-in-c-interrupt/402

> Nota sobre las fuentes: varias son artículos técnicos y guías de la comunidad, no normas. Los puntos críticos (comportamiento de `GLOB`, versión de SQLite, opciones de compilación, licencias) deben contrastarse con la documentación oficial antes de fijarse.
