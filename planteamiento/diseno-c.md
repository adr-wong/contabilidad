# Documento de Diseño — Sistema Contable en C

> Basado en: `../Requisitos.txt`, `requisitos.md`, `validacion-requisitos.md`.
> Estado: propuesta. Resuelve (D-01) medio de persistencia y define la arquitectura técnica de implementación en C, incluyendo la separación núcleo ↔ interfaz (§2.1) para soportar CLI, TUI o GUI de forma intercambiable.

## 1. Objetivo y alcance técnico

Implementar el sistema contable descrito en `requisitos.md` como **un solo programa en C**, con:

- Binario único (o paquete mínimo) que incluya toda la lógica de negocio y la persistencia.
- **Sin servidor de base de datos externo**: los datos viven en un archivo integrado al programa.
- Cobertura de los módulos F-01…F-10, restricciones NF-01…NF-06, reglas R-01/R-02 y, si se confirman, los tentativos T-01…T-12.

### Restricción de empaquetado (requisito del usuario)

> *"Una solución ligera que pueda integrarse al programa para que todo sea un paquete."*

Esto descarta de entrada cualquier BD que requiera servicio instalado (PostgreSQL, MySQL/MariaDB, SQL Server, MongoDB…). Solo se evalúan opciones **embebidas** (corren dentro del mismo proceso).

## 2. Arquitectura general

Arquitectura **hexagonal (puertos y adaptadores)**: el núcleo expone una API de casos de uso; las interfaces (CLI/TUI/GUI) son adaptadores intercambiables que hablan exclusivamente con esa API.

```
   Adaptadores de interfaz (intercambiables)          │
   ┌──────────┬──────────┬──────────┐                 │
   │  ui/cli  │  ui/tui  │  ui/gui  │  … futuras      │
   └────┬─────┴────┬─────┴────┬─────┘                 │
        │          │          │  DTOs + códigos de error
   ┌────▼──────────▼──────────▼─────────────────────┐ │
   │  API del núcleo  (src/api/) — único contrato   │◄─┘
   │  casos de uso: registrar_asiento, balance, …   │
   ├────────────────────────────────────────────────┤
   │  Módulos de negocio                            │
   │  ├─ catálogo (F-01, NF-01, NF-02, R-01, T-08) │
   │  ├─ diario (F-02, T-04, T-05, T-07)           │
   │  ├─ mayor / cuentas T (F-03, F-04)            │
   │  ├─ estados: balance, resultados, flujo (F-05…F-07, T-10) │
   │  ├─ razones financieras (F-08, D-04)          │
   │  ├─ balanza y periodos (T-01, T-02, T-03)     │
   │  ├─ herramientas: sostenibilidad, intereses (F-09, F-10) │
   │  └─ usuarios/roles + bitácora (NF-06, T-06)   │
   ├────────────────────────────────────────────────┤
   │  Capa de acceso a datos (repositorios)         │
   │  API CRUD + transacciones + validaciones SQL   │
   ├────────────────────────────────────────────────┤
   │  Motor de persistencia embebido (ver §3)       │
   │  → SQLite (recomendado)                        │
   └────────────────────────────────────────────────┘
```

Principios:

1. **La UI no conoce negocio ni SQL**: los adaptadores solo incluyen `api.h`. Ninguna regla contable (NF-01, T-04…) se implementa en la interfaz — así CLI, TUI y GUI quedan garantizadas por la misma capa.
2. **Separar negocio de persistencia**: los módulos nunca llaman SQL directamente; pasan por una capa `repo_*` (p. ej. `repo_diario.c`). Esto permite cambiar de motor sin tocar la lógica contable.
3. **Reglas críticas en dos niveles**: validación en la capa de negocio *y* restricciones en el esquema (`FOREIGN KEY`, `CHECK`, `UNIQUE`) — defensa en profundidad para NF-01/NF-02/T-04.
4. **Todas las escrituras en transacción** (ACID): un asiento con sus líneas se inserta completo o no se inserta nada.
5. **Estado derivado = vistas/consultas, no tablas duplicadas** (NF-05): Libro Mayor, Cuentas T, Balanza y estados financieros se calculan desde Diario + Catálogo al momento de consultar → nunca datos obsoletos.

### 2.1 API del núcleo — contrato estándar UI ↔ lógica

**Objetivo (requisito del usuario):** que un negocio pueda usar el sistema con **cualquiera de las 3 interfaces (CLI, TUI, GUI)** sin que la lógica cambie. El contrato es único y estándar para todos los adaptadores.

**Reglas del contrato:**

| Regla | Detalle |
|---|---|
| Dirección | La UI llama a la API; la API **nunca** llama a la UI (sin callbacks de presentación, sin `printf` en `api/`) |
| Entradas | DTOs planos (`typedef struct { … } ApiAsientoIn;`) — solo tipos C estándar, punteros a buffers del llamador |
| Salidas | DTOs de salida + buffers del llamador o structs que la API llena; sin memoria que la UI deba liberar salvo `api_free_*` documentado |
| Errores | Un solo enum `ApiStatus` (p. ej. `API_OK`, `API_ERR_CUENTA_INEXISTENTE`, `API_ERR_DESCUADRE`, `API_ERR_PERIODO_CERRADO`, `API_ERR_PERMISO`, …). La UI traduce el código a su idioma visual; el mensaje humano opcional viene en `ApiError { codigo, detalle[] }` |
| Idioma | La API devuelve códigos + texto neutral en español; la UI decide formato (tabla, diálogo, color) |
| Sesión | Contexto opaque `ApiCtx*` (empresa activa, usuario, conexión BD) creado por `api_open()` / cerrado por `api_close()` |
| Stateless-ish | Cada caso de uso es una llamada; la UI no guarda estado contable entre llamadas (solo su propio estado de navegación) |

**Esqueleto del contrato (`src/api/api.h`):**

```c
typedef struct ApiCtx ApiCtx;              /* opaque */

typedef enum {
    API_OK = 0,
    API_ERR_CUENTA_INEXISTENTE,
    API_ERR_CUENTA_NO_IMPUTABLE,
    API_ERR_CODIGO_INVALIDO,
    API_ERR_DESCUADRE,
    API_ERR_PERIODO_CERRADO,
    API_ERR_DUPLICADO,
    API_ERR_PERMISO,
    API_ERR_VALIDACION,
    API_ERR_INTERNA
} ApiStatus;

ApiStatus api_open(const char *db_path, ApiCtx **out);
void      api_close(ApiCtx *ctx);

/* Catálogo (F-01) */
ApiStatus api_cuenta_crear(ApiCtx*, const ApiCuentaIn*, int64_t *id_out);
ApiStatus api_cuenta_listar(ApiCtx*, ApiCuentaOut **arr, size_t *n);

/* Diario (F-02, T-04) */
ApiStatus api_asiento_registrar(ApiCtx*, const ApiAsientoIn*, int64_t *id_out);
ApiStatus api_asiento_listar(ApiCtx*, const ApiFiltro*, ApiAsientoOut **arr, size_t *n);

/* Reportes (F-03…F-08, T-01) — todos bajo demanda (NF-05) */
ApiStatus api_mayor(ApiCtx*, int64_t cuenta_id, ApiMovOut **arr, size_t *n);
ApiStatus api_balanza(ApiCtx*, int64_t periodo_id, ApiBalanzaOut **out);
ApiStatus api_balance_general(ApiCtx*, int64_t fecha, ApiBalanceOut **out);
ApiStatus api_estado_resultados(ApiCtx*, int64_t periodo_id, ApiEROut **out);
ApiStatus api_razones(ApiCtx*, int64_t periodo_id, ApiRazonOut **arr, size_t *n);

/* Herramientas independientes (F-09, F-10) — sin BD */
ApiStatus api_sostenibilidad(const ApiPlanIn*, ApiPlanOut *out);
ApiStatus api_intereses(const ApiInteresIn*, ApiInteresOut *out);
```

**Patrón de adaptador (igual para las 3 UI):**

```
entrada UI ──► parseo/validación de forma ──► DTO ──► api_xxx() ──► ApiStatus + DTO salida
                                                                     │
presentación UI ◄── formato (tabla/dialogo/color) ◄── mapeo de error ◄┘
```

- **CLI**: `ui/cli/main.c` — argv/prompt → DTO → imprime tabla/texto.
- **TUI**: `ui/tui/` (ncurses) — formularios → DTO → paneles/tablas.
- **GUI**: `ui/gui/` (GTK u otra) — widgets → DTO → diálogos/ vistas.

**Qué NO vive en la API:** parsing de flags de línea, dibujo de pantallas, estilos, atajos de teclado. Eso es 100% de cada adaptador.

**Evolución del contrato:** `api.h` es la única cabecera pública entre núcleo y UI. Cambios en la UI no tocan `api/` ni negocio; cambiar de CLI a GUI (o agregar una 4.ª interfaz) no toca el núcleo.

### 2.2 Estrategia de compilación por interfaz

- Un **solo binario por interfaz** (`contab-cli`, `contab-tui`, `contab-gui`) que enlaza el mismo núcleo (`api` + negocio + `repo` + SQLite), o un binario con la interfaz elegida en runtime (`--ui=cli|tui|gui`).
- **Recomendación v1:** binarios separados por interfaz (menos acoplamiento, `main()` distinto); el paquete de negocio puede incluir cualquiera de los tres o todos.
- Los tests unitarios ejercitan `api/` directamente (sin UI) → el contrato se valida sin dependencia de ncurses/GTK.

### Estructura de directorios propuesta

```
Contabilidad/
├── planteamiento/          # documentos (este)
├── src/
│   ├── main_cli.c          # entrypoint CLI (o main_*.c por interfaz)
│   ├── main_tui.c
│   ├── main_gui.c
│   ├── api/                # contrato único UI ↔ núcleo (api.h + api_*.c)
│   ├── core/               # tipos, errores, utilidades hex, dinero
│   ├── catalogo/
│   ├── diario/
│   ├── mayor/
│   ├── reportes/           # balance, resultados, flujo, razones, balanza
│   ├── herramientas/       # sostenibilidad, intereses
│   ├── usuarios/           # roles, auth, bitácora
│   ├── repo/               # capa de acceso a datos (única que ve SQL)
│   └── ui/
│       ├── cli/            # adaptador CLI
│       ├── tui/            # adaptador TUI (ncurses) — opcional v1
│       └── gui/            # adaptador GUI (GTK) — opcional v1
├── third_party/
│   └── sqlite3.c/.h        # amalgamación de SQLite (ver §3)
├── schema.sql              # esquema canónico (ver §5)
├── tests/                  # tests de api/ y negocio (sin UI)
└── Makefile                # objetivos: contab-cli, contab-tui, contab-gui
```

## 3. ¿Dónde viven los datos? (D-01) — Comparación de opciones

### 3.1 Candidatas evaluadas

| Opción | Tipo | Embebida | SQL | Tamaño/integración | ACID | Veredicto para este sistema |
|---|---|---|---|---|---|---|
| **SQLite** | RDBMS relacional | Sí, en proceso | Sí (completo) | Amalgamación: **1 `sqlite3.c` + 1 `sqlite3.h`** (~8 MB código fuente, binario ~700 KB–1 MB estático); dominio público | Sí | ✅ **Recomendada** |
| **LMDB** | Key-value (B+tree mmap) | Sí | **No** | 2 archivos C; ~32 KB de código objeto | Sí (1 writer) | ⚠️ Posible solo si se modela todo como KV; sin joins ni integridad referencial |
| **Berkeley DB** | Key-value | Sí | No (tiene SQL en versión separada) | Licencia dual (Oracle); complejidad alta | Sí | ❌ Licencia y complejidad sin beneficio |
| **LevelDB / RocksDB** | Key-value LSM | Sí | No | C++ (RocksDB pesado, ~40+ parámetros de tuning); peor para consultas relacionales | Batch, no SQL | ❌ Sobre-ingeniería; orientado a escritura masiva |
| **Archivos planos (CSV/binarios propios)** | Custom | Sí | No | Cero dependencias | No (sin transacciones reales) | ❌ Reimplementarías una BD a mano: riesgo alto, viola "ligero" a largo plazo |
| **PostgreSQL / MySQL / etc.** | Servidor cliente-servidor | No | Sí | Servicio aparte + driver + instalación | Sí | ❌ Rompe el requisito de "un solo paquete" |
| **DuckDB** | OLAP embebido | Sí | Sí | Pensado para analítica, no transaccional | Sí | ❌ Orientado a escaneos analíticos, no a registro contable transaccional |

### 3.2 Detalle de las dos finalistas

**SQLite**

- **Modelo**: relacional completo — tablas, `FOREIGN KEY`, `CHECK`, `UNIQUE`, índices, vistas, triggers, transacciones, SQL con `JOIN`/`SUM`/`GROUP BY`.
- **Integración en C**: `#include "sqlite3.h"` + compilar `sqlite3.c`. Cero configuración, cero daemon, un archivo `.db` por empresa/ejercicio (formato cross-platform, recomendado por la Library of Congress como formato de archivo de aplicación).
- **Encaje con el dominio contable**: el sistema *es* relacional (cuentas ↔ asientos ↔ líneas ↔ periodos). Las consultas del Libro Mayor, Balanza y razones financieras son JOINs y agregaciones — exactamente lo que SQLite hace bien.
- **Rendimiento**: para la escala de una empresa (miles–millones de renglones) es más que suficiente; es más rápido que I/O directo a archivos en muchos casos (fuente: sqlite.org).
- **Calidad**: pruebas "aviation-grade", el motor de BD más desplegado del mundo.
- **Licencia**: dominio público → sin problemas de empaquetado.
- **Limitación conocida**: un solo escritor a la vez (irrelevante para app de escritorio de una empresa); sin control fino de memoria como LMDB.

**LMDB (alternativa)**

- Extremadamente ligero y rápido en lecturas (mmap, zero-copy), transacciones ACID, binario minúsculo.
- **Problema**: es key-value puro — **no tiene SQL, joins, foreign keys ni esquema declarativo**. Todo lo relacional (integridad del catálogo, agregaciones por cuenta, reportes) habría que reconstruirlo a mano en C. Eso *aumenta* el esfuerzo y el riesgo de bugs contables, no lo reduce.
- Benchmark comparativo (LumosQL, 2026): LMDB gana en accesos por clave; SQLite gana en actualizaciones sin índice y operaciones de esquema — el patrón contable (reportes con agregación) favorece a SQLite.

### 3.3 Decisión

> **D-01 propuesto: SQLite, embebido mediante amalgamación, un archivo `.db` por base de datos contable.**

Justificación en una línea: es la única opción que es a la vez *embebida* (un paquete), *relacional* (integridad y reportes) y *sin mantenimiento propio* (no reimplementar una BD).

### 3.4 Estrategia de empaquetado

- Compilar SQLite estático dentro del binario (`third_party/sqlite3.c`).
- Artefacto final: **un ejecutable + el archivo de datos `.db`** (más plantillas/documentos si aplica).
- `PRAGMA foreign_keys = ON` en cada conexión (SQLite lo desactiva por defecto).
- Modo WAL (`PRAGMA journal_mode=WAL`) para durabilidad ante corte de luz con buena performance.
- Backup: copia del archivo `.db` vía `VACUUM INTO` o API `sqlite3_backup` (consistente, sin parar el programa).

## 4. Modelo de datos (esquema lógico)

### 4.1 Entidades principales

```
empresa ─┬─ catalogo_cuentas ─── (auto-relación padre/hijo)
         ├─ periodos ─────────── (estado abierto/cerrado)
         ├─ asientos ──┬─ asiento_lineas ──► catalogo_cuentas
         │             └─ (encabezado: fecha, tipo, estado)
         ├─ saldos_iniciales ──► catalogo_cuentas
         ├─ usuarios ─── roles ── permisos
         └─ bitacora
```

### 4.2 Tablas (versión resumida — el detalle vive en `schema.sql`)

| Tabla | Columnas clave | Restricciones (defienden requisitos) |
|---|---|---|
| `empresa` | `id`, `nombre`, `rfc`, … | Base para NF-04 (multiempresa futuro: todo lleva `empresa_id`) |
| `catalogo_cuentas` | `id`, `empresa_id`, `codigo` (7 hex), `nombre`, `tipo` (A/P/C/I/G), `padre_id`, `es_hoja`, `orden` | `UNIQUE(empresa_id, codigo)`; `CHECK(codigo GLOB '[1-6][0-9A-F]{6}')` → **R-01**; sin insertar "en medio": **NF-02** se implementa con `orden` monótono (solo append + renumeración controlada, ver §6) |
| `periodos` | `id`, `empresa_id`, `ejercicio`, `fecha_ini/fin`, `estado` (abierto/cerrado) | **T-02**: `CHECK(estado IN ('abierto','cerrado'))`; triggers que bloquean escritura en periodos cerrados |
| `asientos` | `id`, `empresa_id`, `periodo_id`, `fecha`, `numero`, `tipo` (apertura/ajuste/cierre/normal), `descripcion`, `usuario_id` | **T-04**: el cuadre débito=crédito se valida en app + trigger; **T-06**: `usuario_id` + bitácora |
| `asiento_lineas` | `id`, `asiento_id`, `cuenta_id`, `debito`, `creditо`, `descripcion` | `FOREIGN KEY(cuenta_id) → catalogo_cuentas` → **NF-01/T-08** (solo cuentas del catálogo; solo hojas si `es_hoja=1`); `CHECK(debito>=0 AND credito>=0)`; `CHECK((debito>0) <> (credito>0))` |
| `saldos_iniciales` | `periodo_id`, `cuenta_id`, `debito`, `credito` | **T-03** |
| `usuarios` / `roles` | auth + niveles | **NF-06** |
| `bitacora` | `usuario_id`, `accion`, `tabla`, `registro_id`, `fecha`, `datos_prev/nuevos` | **T-06**: solo INSERT, sin UPDATE/DELETE |

### 4.3 Notas de diseño

- **Dinero**: enteros en centavos (`INTEGER`) o `INTEGER` con moneda explícita — nunca `REAL`/`FLOAT` (errores de redondeo contable). Verificar convención de decimales por moneda al iniciar.
- **Código hex de cuenta**: validar en C (lectura de 7 dígitos `[1-6][0-9A-F]{6}`) y en `CHECK` de SQLite.
- **NF-05 (datos en vivo)**: no se materializan saldos en tablas derivadas; Mayor/Balanza = consultas SQL agregadas. Si en el futuro hay problemas de rendimiento, se materializan *vistas indexadas* o cache con invalidación — no en la v1.
- **NF-04 (multiempresa)**: `empresa_id` en todas las tablas desde el día 1; el programa maneja una empresa activa por sesión.

## 5. Mapeo requisitos → diseño

| Requisito | Dónde se resuelve |
|---|---|
| F-01 Catálogo | Tabla `catalogo_cuentas` + CRUD en `catalogo/` + validación R-01 |
| F-02 Diario | `asientos` + `asiento_lineas` en transacción |
| F-03/F-04 Mayor / Cuentas T | Consultas SQL agregadas por `cuenta_id` |
| F-05…F-07 Estados | Módulos `reportes/` sobre vistas de saldos por periodo |
| F-08 13 razones | `reportes/razones.c` — **pendiente D-04** (fórmulas exactas) |
| F-09/F-10 Herramientas | Módulos puros sin BD (cálculo numérico en memoria) — **D-05/D-06 pendientes** |
| NF-01 Integridad catálogo | FK + validación previa + trigger |
| NF-02 Sin insertar en medio | `orden` incremental; INSERT solo al final de la rama; renumeración explícita si se permite reordenar |
| NF-03 Descuadres visibles | Balanza (T-01) + indicador global en UI + rechazo en T-04 |
| NF-04 Multiempresa | `empresa_id` en todas las tablas |
| NF-05 Datos en vivo | Cálculo derivado bajo demanda (sin tablas espejo) |
| NF-06 Roles | `usuarios`/`roles` + verificación de permisos en `api/` (antes de llegar al negocio) |
| T-02/T-05 Periodos y cierre | Tabla `periodos`; triggers bloquean asientos en periodos cerrados; asientos tipo `cierre` |
| T-06 Bitácora | Tabla append-only + hooks en capa `repo/` |
| T-09 Exportación | Servicio en `api/` (`api_exportar_*`) que genera CSV/texto; cada UI solo lo invoca y muestra/guarda |

## 6. Reglas críticas — mecanismos de imposición

| Regla | Imposición en BD | Imposición en C |
|---|---|---|
| R-01 código hex 7 dígitos, inicia 1–6 | `CHECK(codigo GLOB '[1-6][0-9A-F]{6}')` | Parser dedicado `core/hex.c` con mensajes claros |
| NF-01 cuentas solo del catálogo | `FOREIGN KEY` en `asiento_lineas.cuenta_id` | Validación antes de `prepare` + prueba unitaria |
| T-08 solo hojas imputables | `CHECK`/vista `cuentas_imputables` (`es_hoja=1`) | Rechazo con mensaje "cuenta de agrupación" |
| T-04 cuadre por asiento | Trigger que suma `debito`/`creditoo` por `asiento_id` y aborta si difieren | Cálculo previo + rechazo antes de la transacción |
| NF-02 sin insertar en medio | Índice `orden` + lógica de asignación solo-append | UI no ofrece "insertar aquí"; solo "agregar subcuenta al final" |
| Periodos cerrados (T-02) | Trigger sobre `asientos` con `periodo.estado='cerrado'` | Checks de UX antes de enviar |
| Bitácora inmutable | Sin `UPDATE`/`DELETE` permitidos (sin permiso + triggers) | Solo INSERT desde `repo/bitacora.c` |

> Nota: los `CHECK`/triggers de SQLite exigen `PRAGMA foreign_keys=ON` y probar con `sqlite3_compileoption_used`. Alternativa: hacer las validaciones fuertes en C y usar la BD solo con FK + índices (menos magia, más explícito). **Recomendación v1: FK + validaciones en C; triggers solo para T-04 y periodo cerrado.**

## 7. Decisiones técnicas abiertas (complementan D-01…D-06)

| # | Tema | Opciones | Recomendación preliminar |
|---|---|---|---|
| DT-01 | Interfaz | CLI / TUI (ncurses) / GUI (GTK) — **las 3 soportadas vía `api/` (§2.1)** | **Núcleo + API primero; adaptador CLI como primero.** TUI y GUI se agregan después sin tocar negocio (binarios separados `contab-cli`/`contab-tui`/`contab-gui`) |
| DT-02 | Manejo de dinero | centavos `int64` vs decimal embebido | `int64_t` en centavos |
| DT-03 | Corrección de asientos (T-07) | edición directa vs reversión | **Reversión/asiento de corrección** (auditoría limpia; coherente con T-06) |
| DT-04 | Cierre de ejercicio | traslado a resultado + periodo cerrado | Sí, tipo de asiento `cierre` automático con revisión previa |
| DT-05 | Esquema vs migraciones | esquema único v1 vs versionado | Esquema único v1 + `PRAGMA user_version` para futuras migraciones |
| DT-06 | Passwords (NF-06) | hash bcrypt/scrypt/argon2 | scrypt o argon2 vía librería pequeña; nunca texto plano |
| DT-07 | Exportación (T-09) | CSV / texto fijo / PDF | CSV + texto fijo primero |

## 8. Plan de construcción sugerido (orden incremental)

1. **Esqueleto**: Makefile, `third_party/sqlite3`, apertura de BD, `schema.sql` con `PRAGMA user_version`, **`api.h` mínimo (open/close + estado de error)**.
2. **Catálogo** (F-01 + R-01 + NF-01 + NF-02 + T-08): prueba de las reglas críticas desde el día 1; primer caso de uso completo en `api/`.
3. **Diario** (F-02 + T-04): transacciones, cuadre por asiento, periodos (T-02/T-03).
4. **Mayor + Cuentas T + Balanza** (F-03, F-04, T-01): primeras consultas agregadas → valida NF-05.
5. **Estados financieros** (F-05…F-07) + utilidad (R-02).
6. **Razones financieras** (F-08) cuando llegue D-04.
7. **Usuarios, roles, bitácora** (NF-06, T-06).
8. **Herramientas independientes** (F-09, F-10) — sin BD, paralelizable en cualquier momento.
9. **Exportación** (T-09) y pulido de descuadres visibles (NF-03).
10. **Adaptador CLI** completo (o se integra incrementalmente desde el paso 2); **TUI/GUI** cuando se necesiten — solo agregan `src/ui/tui` o `src/ui/gui` + un `main_*.c`, sin tocar `api/` ni negocio.

Cada paso deja un binario funcional y testeable.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| D-04/D-05/D-06 sin definir (fórmulas) | Bloquean F-08 y parte de F-10; el resto avanza |
| Bugs de redondeo en dinero | Enteros centavos + tests de propiedades (débitos=créditos en todo momento) |
| SQL injection / manejo de entradas | Solo prepared statements; nunca concatenar SQL |
| SQLite y multi-hilo futuro | Un `sqlite3*` por conexión; modo WAL; app de escritorio = un proceso |
| C y memoria | Reglas: ownership claro por módulo, `repo_*` como único dueño de `sqlite3_stmt`, tests con ASan/Valgrind |
| Crecer el esquema | `PRAGMA user_version` + script de migración por versión |

## 10. Resumen de decisiones

| Decisión | Resolución |
|---|---|
| Lenguaje | C (C11 recomendado) |
| **D-01 Persistencia** | **SQLite embebido (amalgamación), archivo `.db` único por empresa/ejercicio; un binario = un paquete** |
| Alternativa descartada | LMDB (sin SQL/relacional), RocksDB/LevelDB (pesados, C++), BDs de servidor (rompen "un solo paquete"), archivos planos (reimplementar BD a mano) |
| **Interfaz (DT-01)** | **Hexagonal: contrato único `src/api/api.h` entre núcleo y UI; CLI/TUI/GUI como adaptadores intercambiables (§2.1). Negocio usa el sistema con cualquiera de las 3 sin cambiar la lógica** |
| Datos derivados | Consultas bajo demanda (NF-05), sin duplicación |
| Multiempresa | `empresa_id` desde el esquema v1 (NF-04) |
| Reglas críticas | FK + validación en C (+ triggers mínimos) |
