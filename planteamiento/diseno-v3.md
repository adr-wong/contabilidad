# Documento de Diseño — Sistema Contable (v3)

> **Actualización de alcance — 2026-11-24:** la norma vigente es [`General_P3_V2.md`](General_P3_V2.md) y su adaptación está en los [specs v1.1](specs/README.md). Se conservan arquitectura/modelo compatibles de este documento v3.2; sus disposiciones de capítulo 4 (proyección, RNF, supuestos y sensibilidad), hitos y pruebas asociadas quedan **superadas**, no obligatorias. V2 exige indicadores complementarios a–g y cambios de entradas en vivo. El texto siguiente se conserva como antecedente, no como fuente para reintroducir alcance retirado.

> Referencias históricas de esta versión v3.2: `General_P3.md` y `requisitos.md`; los diseños C y `validacion-requisitos.md` están disponibles en el [historial de Git](https://github.com/adr-wong/contabilidad/tree/c36951d6026b5be4eeafa64bdd2efb3dfb87f37f/planteamiento), fuera del contenido versionado de esta rama. Para el alcance vigente prevalecen General_P3_V2 y los specs indicados arriba.
> Estado: **vigente (v3.2), corregido contra General_P3**. **El stack está decidido: TypeScript sobre Node + SQLite embebido + React. No se implementa nada en C.** El enunciado admite expresamente soluciones web. La conformidad de la implementación se comprobará con §10; este documento no certifica software construido.
> Convención: **[Fuente]** = práctica respaldada por documentación; **[Decisión]** = criterio propio del diseño; **[Provisional]** = valor por defecto vigente, con una verificación pendiente y un radio de impacto acotado (§12.2).
> Proyecto académico: **Parcial 3**. Fecha de cierre del diseño: 2026-11-22.
> Nota de higiene documental: el `Requisitos.txt` original no está versionado; su contenido está volcado en `requisitos.md`. Recuperarlo es limpieza, **no un bloqueo**, y no sustituye la autoridad de `General_P3.md`.

---

## 0. Cambios respecto a la v2

| # | Cambio | Motivo |
|---|---|---|
| 1 | **Stack C11 → TypeScript sobre Node 24/26 LTS**, front React + Vite | El lenguaje **no era requisito del enunciado**: era una decisión del equipo. El núcleo difícil (modelo de datos, invariantes, reglas de derivación) es SQL y modelado contable, no C: se porta 1:1 |
| 2 | **Una sola interfaz: web** (en lugar de CLI + TUI + GUI) | El front de escritorio no era necesario; con React el coste de la interfaz cae y el paquete sigue siendo un ejecutable |
| 3 | `api.h` (ABI C) → **`api.ts`** (módulo TypeScript) | Mismo papel: único contrato entre el núcleo y la interfaz |
| 4 | `ApiStatus` + `api_ultimo_error()` → **`Result<T, ApiError>`** discriminado | En TS el compilador **obliga** a manejar el error; la v2 ya pedía "revisar todo valor de retorno" y en C eso es disciplina, aquí es mecanismo |
| 5 | `int64_t` centavos → **`number` en centavos** con invariante de entero seguro | `node:sqlite` con `readBigInts:false` lanza `ERR_OUT_OF_RANGE` al leer un `INTEGER` fuera de 2^53 ⇒ guardián de desbordamiento **gratis**. Techo: 2^53 centavos ≈ **$90 mil millones** |
| 6 | Argon2id vendorizado → **`crypto.scrypt`** (stdlib de Node) | Se elimina el problema de licencia y de código vendored. `scrypt` es un KDF aceptable para contraseñas (alternativa moderna a Argon2id) |
| 7 | ASan/UBSan/Valgrind/clang-tidy → **Vitest + fast-check + ESLint + `tsc --strict`** | fast-check genera asientos aleatorios válidos y verifica ΣD=ΣC: implementa el nivel 4 de §10.1 mejor que el generador manual de la v2 |
| 8 | Makefile + binario enlazado → **binario único Node SEA** (`node --build-sea`, `useVfs`) | Requisito de entrega: el profesor no instala nada. El build de React queda embebido en el VFS del ejecutable |
| 9 | `sqlite3_open_v2` + PRAGMAs → **`node:sqlite`** (`Database`) | Sin dependencias nativas, sin compilar SQLite. `enableForeignKeyConstraints` y `defensive` vienen por defecto |
| 10 | `sqlite3_backup` → **`sqlite.backup()`** (API nativa de `node:sqlite`) y `VACUUM INTO` | Respaldo en caliente sin dependencia externa |
| 11 | **Se agrega `trg_asiento_borrador_ins`**: la v2 permitía insertar un asiento ya "registrado", saltándose la validación de cuadre | Corrección de un hueco real de la v2 (§5.4): el trigger de cuadre era `BEFORE UPDATE` y no cubría el `INSERT` |
| 12 | `PRAGMA user_version` **solo al crear/migrar**, nunca en cada apertura | En la v2 estaba en la secuencia de apertura y sobrescribía la versión de esquema, rompiendo §4.7 |
| 13 | **Se completa la superficie de API**: comparativos (F-05/F-08), análisis horizontal/vertical (T-11/T-12), escritura de la captura (F-11), edición de benchmark, listados, gestión de borradores | La v2 describía requisitos sin función que los expusiera (§3.1 vs. §7) |
| 14 | **DDL completo**: `empresa`, `saldos_iniciales`, `usuarios`, `roles`, `usuario_rol`, `rol_permiso`, `permisos`, `bitacora` | La v2 los referenciaba (triggers, API, diagrama) sin definirlos |
| 15 | **Índices de reporte declarados** | SQLite **no** indexa solo las columnas hijas de FK; sin ellos, Mayor/Balanza/Flujo hacen escaneo completo |
| 16 | **Hitos reordenados**: el front entra en M1; F-11/F-12 se adelantan a M5 y F-13 a M7 | En la v2 los entregables del Parcial 3 quedaban al final (M9/M10), detrás de 8 hitos: riesgo de calendario |
| 17 | ISR 25 % **deja de estar hardcodeado** y pasa a `supuestos` | La v2 lo fijaba en §7 y en un criterio de aceptación,Having ya una tabla de supuestos |
| 18 | **`Requisitos.txt` debe versionarse** (limpieza, no bloqueo) | Antecedente volcado en `requisitos.md`; para el Parcial 3 prevalece `General_P3.md` |
| 19 | **Se elimina la columna `flujo`** | El bucket del flujo de efectivo se deriva del `rubro`: dos mecanismos para lo mismo se contradecían, y `flujo` nullable rompía en silencio la identidad `FEO+FEF+FINF = Δcaja` |
| 20 | **Catálogo cerrado de `rubro`**, ampliado en v3.2 para clasificar las 50 cuentas reales (§5.2.1) | Se distinguen cuentas contra, partidas no operativas y pasivos operativos/financieros |
| 21 | **Método indirecto (§7.1), ecuación 4-1 y siete variables de sensibilidad (§7.2)** según `General_P3.md` | La proyección separa partidas fijas y variables y financia el RNF con documentos por pagar |
| 22 | **Capital contable unificado** (cuentas tipo C excluyendo dividendos − dividendos + utilidad del periodo) (§7.3) | Evita doble resta de dividendos y unifica el ROE directo con DuPont |
| 23 | **Política de redondeo y comparación explícita** (§7.4) | Decide si el golden es un conjunto de números exactos o un conjunto de tolerancias |
| 24 | **Semáforo con banda del 10 % y polaridad por razón** (§5.2.2) | "Rojo/verde" sin banda ni polaridad era incuestionable |
| 25 | **Triggers de inmutabilidad de `codigo`/`padre_id` y de orden entre hermanas** | La v2 exigía NF-02 en §5.6 y en la matriz, pero no lo implementaba en el DDL |
| 26 | **Un asiento de apertura y uno de cierre por periodo; fecha del asiento dentro de su periodo** | Sin ellos: doble conteo de saldos iniciales, doble cierre y Mayor ≠ Balanza |
| 27 | **Cuentas contra netadas por convenio de `rubro`; `dividendos` como cuenta de capital** (§7.4) | Sin neteo, los totales del activo, el ROA y la rotación salen mal |
| 28 | **Superficie de API completada** (roles y permisos, respaldo, apertura de periodo, arranque, `periodoAbrir`) y **DTO definidos** (§3.2) | La v2 tenía requisitos sin función que los expusiera y funciones sin comportamiento definido |
| 29 | **El núcleo devuelve bytes/texto; quien escribe en disco es `server/`** | `core/` no conoce `fs`: el respaldo y la exportación se contradecían con la regla de capas |
| 30 | **`enTransaccion` reentrante con contador de profundidad** (§4.4) | `periodoCerrar` compone crear+registrar; con transacciones no reentrantes se anidaban mal |
| 31 | **Sesión por cookie `HttpOnly` + `SameSite=Strict`, servidor en `127.0.0.1`, comprobación de `Origin`** (§3.2) | El diseño no decía dónde vive la sesión entre peticiones HTTP |
| 32 | **Golden de reglas, escala y caso real Altamira** (§10.1) | Las invariantes complementan, pero no reemplazan, la reproducción exacta de 2024 y la validación de las 50 cuentas 2025 |
| 33 | **Config SEA corregida** (`vfsArchive` obligatorio) y **Node ≥ 26.9 fijado para el build** (§3.4) | Sin `vfsArchive` el build de React no entra en el ejecutable: el spike de M0 no habría servido nada |

---

## 1. Objetivo y alcance técnico

Implementar el caso **Industrias Plásticas Altamira, S.A. de `General_P3.md`**, conservando las funciones contables adicionales de `requisitos.md`, como **una aplicación de escritorio web local**: un proceso Node.js que sirve una interfaz React y habla con una base SQLite embebida, sin servidor de base de datos.

- **Paquete de entrega:** un ejecutable (Node SEA) + un archivo `.db` por empresa. Sin instalación de runtime, sin dependencias nativas.
- Cobertura: F-01…F-13, NF-01…NF-06, R-01/R-02 y **T-01…T-14**. T-10 (Estado de Cambios en Patrimonio) se entrega como **extensión documentada**, no en v1 (§12.1).
- La interfaz es un **adaptador intercambiable** sobre `api.ts`; el núcleo no sabe que React existe.
- Datos del caso: **USD (US$), 200,000 acciones, ISR 25 % y año comercial de 360 días para cobranza**. Los resultados se calculan; los valores de referencia no se incrustan como respuestas en el aplicativo.
- Entrega académica: aplicativo con menú, **manual de máximo 3 páginas**, **informe ejecutivo de máximo 6 páginas** y sustentación de máximo 10 minutos, más 7 minutos de preguntas (§11.1).
- Se implementan los **ocho módulos enumerados** en `General_P3.md` (el encabezado dice siete). Pro-forma II solo se menciona como contexto y no se incorpora como obligación.

**Fuera de alcance v1 (decisión explícita, no omisión) [Decisión]:** los **módulos** de cuentas por cobrar/pagar, valuación de inventarios, nómina, liquidación de impuestos, conciliación bancaria, presupuestos, centros de costo y multimoneda. **No** quedan fuera las *cuentas*: `clientes`, `inventarios` e `impuestos` existen en el catálogo porque las razones 4, 5, 6 y 10 y el Estado de Resultados las necesitan.

---

## 2. Principios de diseño y su respaldo

| # | Principio | Aplicación concreta |
|---|---|---|
| P1 | **Partida doble como invariante de base de datos**, no solo de la aplicación | Trigger de cuadre al registrar + validación previa en TS |
| P2 | **Inmutabilidad**: lo registrado no se actualiza ni se borra; se corrige con asientos nuevos | Triggers de bloqueo + `revierte_id` |
| P3 | **Los saldos se derivan, no se almacenan** | Mayor, Balanza y estados = consultas sobre las líneas (NF-05) |
| P4 | **Escritura atómica**: un asiento completo en una sola transacción | `BEGIN IMMEDIATE … COMMIT` |
| P5 | **Dinero en enteros**, nunca en punto flotante | Centavos en `number` con invariante `Number.isSafeInteger` (P5-bis) |
| P6 | **Defensa en profundidad**: regla en TS **y** en el esquema | FK/CHECK para reglas de fila; triggers para reglas entre filas |
| P7 | **Núcleo sin E/S de presentación**; interfaz intercambiable | Hexagonal; `api.ts` única superficie pública |
| P8 | **Esquema con versión** y migraciones solo hacia adelante | `PRAGMA user_version` |
| P9 | **Los tipos son la primera línea de defensa** | `strict` + `noUncheckedIndexedAccess`; el error de dominio es `Result`, no excepción |

Regla práctica para elegir mecanismo en SQLite [S12]: `CHECK` cuando la regla depende solo de la fila que se escribe; **trigger** cuando depende de otras filas u otras tablas.

### 2.1 Límite del rango numérico (P5-bis) [Decisión]

Los importes se transportan como **`number` de centavos**, nunca como decimal ni como `bigint`.

- Motivo: `bigint` no es serializable por `JSON` y poisoned la ergonomía del front. `number` es exacto para enteros hasta 2^53.
- Techo operativo: 2^53 centavos ≈ **$90 000 000 000**. Suficiente con holgura para una entidad real y para el golden del parcial.
- Guardia: `node:sqlite` con `readBigInts:false` lanza `ERR_OUT_OF_RANGE` al leer un `INTEGER` fuera del rango seguro ⇒ **el desbordamiento se detecta en la lectura, sin código propio**.
- Guardia propia: toda suma/resta de importes pasa por `assertMoneda()`, que verifica `Number.isSafeInteger` y lanza `ApiError` de tipo `DESBORDAMIENTO`.
- Si en el futuro se necesita más rango: cambiar a `bigint` + serialización como decimal en cadena es un cambio local (una sola función de serialización).

---

## 3. Arquitectura

Hexagonal (puertos y adaptadores). El cambio respecto a la v2 es **qué ocupa cada capa**, no la forma:

```
┌──────────────────────────────────────────────────────────────┐
│  Adaptador de interfaz:  web/  (React + Vite)                │
│         │  HTTP + JSON  (/api/v1/*)                          │
│  ┌──────▼───────────────────────────────────────────────────┐ │
│  │  server/  — rutas HTTP, validación de entrada (Zod),     │ │
│  │            traducción DTO ⇄ JSON                        │ │
│  ├─────────────────────────────────────────────────────────┤ │
│  │  core/  — ÚNICO contrato público (core/api.ts)          │ │
│  │    autenticación + verificación de permisos             │ │
│  ├─────────────────────────────────────────────────────────┤ │
│  │  Negocio: catálogo · diario · periodos · reportes ·      │ │
│  │          razones · herramientas · usuarios · proyeccion  │ │
│  ├─────────────────────────────────────────────────────────┤ │
│  │  repo/  — única capa que ve SQL                         │ │
│  ├─────────────────────────────────────────────────────────┤ │
│  │  SQLite embebido (node:sqlite)  →  archivo .db          │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

Reglas:

1. `core/` **no importa** nada de `server/` ni de `web/`. No conoce HTTP, ni React, ni `fs`.
2. `core/` no escribe SQL: solo `repo/`.
3. `server/` no contiene reglas contables: traduce y delega.
4. `web/` no contiene reglas contables ni SQL: solo presentación y validación de forma.
5. `core/` no imprime nada (`console.log` prohibido por lint en `core/` y `repo/`).

### 3.1 Estructura de carpetas

```
contabilidad/
├── planteamiento/            # documentos (este)
├── src/
│   ├── core/                 # núcleo, sin E/S de presentación
│   │   ├── api.ts            # ← contrato público único
│   │   ├── errores.ts         # Result<T, ApiError>, códigos
│   │   ├── dinero.ts          # assertMoneda, formateo
│   │   ├── dominio/
│   │   │   ├── catalogo/      # F-01, NF-01, NF-02, R-01, T-08
│   │   │   ├── diario/        # F-02, T-04, T-05, T-07
│   │   │   ├── periodos/      # T-02, T-03
│   │   │   ├── reportes/      # balance, resultados, flujo, balanza, razones
│   │   │   ├── proyeccion/    # F-12, F-13
│   │   │   ├── graficos/      # SVG sin dependencias
│   │   │   ├── herramientas/  # F-09, F-10 (sin BD)
│   │   │   └── usuarios/      # NF-06, T-06
│   │   └── repo/              # única capa con SQL
│   ├── server/
│   │   ├── main.ts            # bootstrap: abrir BD, montar rutas, abrir navegador
│   │   ├── rutas/             # /api/v1/*
│   │   └── esquema.ts         # esquemas Zod de entrada/salida
│   └── web/                   # React + Vite (app de navegador)
├── db/
│   ├── migraciones/           # 001_init.sql ← fuente de verdad del esquema
│   ├── schema.sql             # volcado de referencia, generado (npm run schema:dump)
├── tests/
│   ├── unit/  api/  bd/  propiedades/  golden/
└── package.json
```

### 3.2 El contrato público (`src/core/api.ts`)

Sustituye a `api.h`. Mismas reglas, mejor ejecutadas por el sistema de tipos.

```ts
// src/core/errores.ts
export type CodigoError =
  | 'OK'
  | 'CUENTA_INEXISTENTE' | 'CUENTA_NO_IMPUTABLE' | 'CODIGO_INVALIDO'
  | 'DESCUADRE' | 'PERIODO_CERRADO' | 'DUPLICADO' | 'PERMISO'
  | 'VALIDACION' | 'DESBORDAMIENTO' | 'NO_ENCONTRADO' | 'SUPUESTOS_FALTANTES' | 'INTERNA';

export interface ApiError {
  codigo: CodigoError;
  mensaje: string;      // texto neutral en español
  campo?: string;       // campo afectado
  registro?: number;    // id del registro afectado
}

export type Resultado<T> =
  | { ok: true; valor: T }
  | { ok: false; error: ApiError };
```

| Regla | Detalle |
|---|---|
| Errores consistentes | **Toda** función pública devuelve `Resultado<T>`. No hay "valores especiales" ni excepciones para errores de dominio |
| Tipos opacos | El contexto es una clase con campos privados; los DTO son interfaces planas |
| Detalle del error | Código + mensaje neutral + campo/registro afectado, en el mismo objeto que el resultado |
| Memoria | Las listas se devuelven como `readonly T[]`; no hay `api_free_*` que llamar (el GC de Node hace ese trabajo) |
| Versionado de DTOs | Primer campo de cada DTO de entrada: `tam: number` (byteSize), para poder ampliar estructuras |
| Dinero | `type Centavos = number` — único tipo para importes, con invariante de entero seguro |
| Fechas | `string` ISO `YYYY-MM-DD`; se valida en TS y en el esquema |
| Longitudes | Constantes públicas (`API_MAX_NOMBRE`, `API_MAX_DESC`); toda cadena se valida contra ellas |
| Sesión y permisos | `api.login(ctx, usuario, clave)`; cada función empieza por `api.requiere(ctx, 'permiso')` (NF-06) |
| Versión | `api.version()` y `api.schemaVersion(ctx)` |

**Superficie de `api.ts` (completa — cierra los huecos de la v2):**

```ts
/* Sesión y contexto */
export function open(rutaDb: string): Resultado<Ctx>;
export function close(ctx: Ctx): void;
export function login(ctx: Ctx, usuario: string, clave: string): Resultado<Sesion>;
export function logout(ctx: Ctx): Resultado<void>;
export function sesionActual(ctx: Ctx): Resultado<Sesion>;
export function requiere(ctx: Ctx, permiso: Permiso): Resultado<void>;  /* helper de NF-06 */
export function version(): string;
export function schemaVersion(ctx: Ctx): number;

/* Empresa y primer arranque (bootstrap de un .db nuevo) */
export function primerArranque(ctx: Ctx): Resultado<PrimerArranqueOut>;  /* ¿falta empresa o admin? */
export function empresaConfigurar(ctx: Ctx, in: EmpresaIn): Resultado<void>;
export function adminCrear(ctx: Ctx, in: UsuarioIn): Resultado<number>;

/* Catálogo (F-01, R-01, NF-01/02, T-08) */
export function cuentaCrear(ctx, in: CuentaIn): Resultado<number>;
export function cuentaActualizar(ctx, id: number, cambios: CuentaCambios): Resultado<void>;
export function cuentaListar(ctx, filtro?: FiltroCatalogo): Resultado<readonly CuentaOut[]>;
export function cuentaObtener(ctx, id: number): Resultado<CuentaOut>;

/* Diario (F-02, T-04, T-05, T-07) */
export function asientoCrearBorrador(ctx, in: AsientoIn): Resultado<number>;
export function asientoBorradorActualizar(ctx, id: number, in: AsientoIn): Resultado<void>;
export function asientoBorradorDescartar(ctx, id: number): Resultado<void>;
export function asientoRegistrar(ctx, id: number): Resultado<number>;       /* valida cuadre */
export function asientoRevertir(ctx, id: number, motivo: string): Resultado<number>;
export function asientoListar(ctx, filtro: FiltroAsiento): Resultado<readonly AsientoOut[]>;

/* Periodos y apertura (T-02, T-03, T-05) */
export function periodoCrear(ctx, in: PeriodoIn): Resultado<number>;
export function periodoListar(ctx): Resultado<readonly PeriodoOut[]>;
export function saldosInicialesCargar(ctx, periodoId: number, saldos: readonly SaldoIn[]): Resultado<void>;
export function periodoAbrir(ctx, periodoId: number): Resultado<number>;       /* genera el asiento de apertura */
export function periodoCerrar(ctx, periodoId: number): Resultado<number>;     /* genera asiento de cierre */
export function periodoReabrir(ctx, periodoId: number, motivo: string): Resultado<void>;

/* Reportes bajo demanda (F-03…F-08, T-01, T-11, T-12) — NF-05 */
export function mayor(ctx, cuentaId: number, rango: Rango): Resultado<readonly MovOut[]>;
export function cuentaT(ctx, cuentaId: number, rango: Rango): Resultado<CuentaTOut>;
export function balanza(ctx, periodoId: number): Resultado<BalanzaOut>;
export function balanceGeneral(ctx, fecha: string): Resultado<BalanceOut>;
export function balanceComparativo(ctx, periodoA: number, periodoB: number): Resultado<BalanceComparativoOut>;
export function estadoResultados(ctx, periodoId: number): Resultado<EROut>;
export function flujoEfectivo(ctx, periodoId: number): Resultado<FlujoOut>;
export function razones(ctx, periodoId: number): Resultado<readonly RazonOut[]>;
export function razonesComparativas(ctx, periodoA: number, periodoB: number): Resultado<readonly RazonComparativaOut[]>;
export function analisisHorizontal(ctx, periodoA: number, periodoB: number): Resultado<HorizontalOut>;
export function analisisVertical(ctx, periodoA: number, periodoB: number): Resultado<VerticalOut>;
export function estadoCuadre(ctx): Resultado<CuadreOut>;                      /* NF-03 */

/* Usuarios, roles, permisos, bitácora (NF-06, T-06) */
export function rolCrear(ctx, in: RolIn): Resultado<number>;              /* RolIn lleva permisos[] */
export function rolListar(ctx): Resultado<readonly RolOut[]>;
export function rolPermisosAsignar(ctx, rolId: number, permisos: readonly Permiso[]): Resultado<void>;
export function usuarioCrear(ctx, in: UsuarioIn): Resultado<number>;       /* UsuarioIn lleva roles[] */
export function usuarioListar(ctx): Resultado<readonly UsuarioOut[]>;
export function usuarioActivar(ctx, usuarioId: number, activo: boolean): Resultado<void>;
export function usuarioRolAsignar(ctx, usuarioId: number, rolId: number): Resultado<void>;
export function usuarioRolQuitar(ctx, usuarioId: number, rolId: number): Resultado<void>;
export function permisosListar(ctx): Resultado<readonly Permiso[]>;
export function bitacoraListar(ctx, filtro: FiltroBitacora): Resultado<readonly BitOut[]>;

/* Exportación (T-09) y respaldo (§4.6).
   El núcleo devuelve BYTES o texto; quien los escribe en disco es `server/`.
   `core/` no conoce el sistema de archivos: el único acceso a `fs` está en
   `repo/` (respaldo) y en `server/` (entrega de archivos al navegador). */
export function exportar(ctx, reporte: ReporteId, formato: Formato, params: ExportParams): Resultado<Uint8Array>;
export function respaldoCrear(ctx, destino: string): Resultado<string>;   /* escribe vía repo/ */
export function respaldoVerificar(ctx, ruta: string): Resultado<VerificacionRespaldo>;

/* Herramientas independientes (F-09, F-10) — sin BD, sin sesión */
export function sostenibilidad(in: PlanIn): Resultado<PlanOut>;
export function intereses(in: InteresIn): Resultado<InteresOut>;

/* Captura de datos y supuestos (F-11, NF-03) */
export function datosComplementariosGuardar(ctx, in: DatosCompIn): Resultado<void>;
export function datosComplementariosObtener(ctx): Resultado<DatosCompOut>;
export function supuestosGuardar(ctx, supuestos: readonly SupuestoIn[]): Resultado<void>;
export function supuestosListar(ctx, escenario: Escenario): Resultado<readonly SupuestoOut[]>;
export function capturaValidarBalance(ctx): Resultado<CuadreOut>;
export function capturaCargarCuentas(ctx, periodoId: number, saldos: readonly SaldoIn[]): Resultado<void>;

/* Proyección pro-forma I 2026 (F-12) */
export function proformaGenerar(ctx, in: ProformaIn): Resultado<ProformaOut>;
/*   → ER, BG y RNF (ecuación 4-1, §7.2) a plena capacidad y con capacidad ociosa;
     documentos por pagar es la cuenta de ajuste, nunca caja. */

/* Análisis de sensibilidad (F-13) */
export function sensibilidadCalcular(ctx, overrides: readonly SupuestoIn[]): Resultado<SensibilidadOut>;
export function escenariosComparar(ctx): Resultado<readonly EscenarioOut[]>;
export function sensibilidadUnivariable(ctx): Resultado<readonly ImpactoSupuestoOut[]>;

/* Gráficos (T-11/T-12, F-13) — SVG generado en el núcleo, cero dependencias.
   Devuelve el SVG como texto; `server/` lo sirve como archivo. */
export function graficoGenerar(ctx, id: GraficoId, params: GraficoParams): Resultado<string>;

/* Benchmark de industria (F-08) */
export function benchmarkListar(ctx): Resultado<readonly BenchmarkOut[]>;
export function benchmarkActualizar(ctx, valores: readonly BenchmarkIn[]): Resultado<void>;
```

**Tipos de apoyo (los que la superficie usa y que conviene fijar antes de implementar)**

```ts
export interface Rango { desde: string; hasta: string; }   // fechas ISO, ambas inclusivas
export type GraficoId = 'balance_horizontal' | 'balance_vertical' | 'razones' | 'sensibilidad' | 'tornado_un' | 'tornado_rnf' | 'flujo';
export type ReporteId = 'diario' | 'mayor' | 'balanza' | 'balance' | 'resultados' | 'flujo' | 'razones';
export type Formato  = 'csv' | 'html' | 'svg' | 'txt';
export interface ExportParams  { periodoId?: number; fecha?: string; periodoB?: number; }
export interface GraficoParams { periodoId?: number; rango?: Rango; periodoB?: number; overrides?: readonly SupuestoIn[]; }
export interface IndicadoresProyeccion {
  utilidadNeta: Centavos; margenUtilidad: number; rnf: Centavos;
  documentosPorPagar: Centavos; saldoEfectivo: Centavos;
  roe: number | null; razonCirculante: number | null; deudasActivos: number | null;
}
export interface ImpactoSupuestoOut {
  clave: string;
  valorBase: number; valorPesimista: number; valorOptimista: number;
  deltaUnPesimista: Centavos; deltaUnOptimista: Centavos;
  deltaRnfPesimista: Centavos; deltaRnfOptimista: Centavos;
}
```

`ProformaIn` identifica el periodo base 2025, el modo (`porcentaje_ventas` o `sensibilidad`) y la fracción de activos fijos que crece. `ProformaOut` incluye ER, BG, descomposición del RNF y `IndicadoresProyeccion`; `SensibilidadOut` y cada `EscenarioOut` incluyen los mismos ocho indicadores, supuestos efectivos y modo. `SupuestoIn/Out` distingue tasas/días/veces (`valor`) de importes fijos (`importeCentavos`); exactamente uno está presente y el dinero se valida como entero seguro. El panel recalcula al cambiar un campo válido, sin guardar ni registrar asientos: una proyección no altera el libro histórico. Las respuestas obsoletas no sustituyen el último cálculo solicitado.

**Notas de diseño de la superficie**

- `balanceGeneral` (una fecha) y `balanceComparativo` (dos periodos) coexisten: el comparativo es un requisito propio de F-05 y **no es derivable** de dos llamadas sueltas, porque la conciliación de retenidas (`saldo24 + UN25 − div25 = saldo25`) necesita leer las tres cifras de forma consistente.
- Lo mismo para `razones` vs. `razonesComparativas` (F-08 pide 2024 **y** 2025 con semáforo y comentario), y para `analisisHorizontal` / `analisisVertical`, que **requieren dos periodos** (T-12 dice "para ambos años").
- `capturaCargarCuentas` es la **ruta de escritura de F-11**. En el **primer periodo**: carga `saldos_iniciales` y `periodoAbrir` genera el asiento de apertura. En periodos posteriores: los saldos capturados son **objetivo**, así que la función calcula la diferencia contra el libro y la postea como **asiento resumen `tipo='ajuste'`**; el libro queda exactamente en los saldos capturados y nunca se crea una segunda apertura. `capturaValidarBalance` reutiliza la misma regla que `estadoCuadre`.
- `benchmarkActualizar` existe porque el diseño declara el benchmark "editable" (§5.3).
- **Sesión:** `Ctx` es **por proceso** (contiene la conexión SQLite y el estado de sesión en memoria). `login` devuelve un `Sesion` con un token opaco; `server/` lo transporta en una **cookie `HttpOnly` + `SameSite=Strict`** y el servidor lo adjunta a cada llamada. El servidor **escucha solo en `127.0.0.1`** y rechaza peticiones con `Origin` distinto al propio. Cada función de negocio llama a `requiere(ctx, permiso)` antes de hacer nada.
- **Primer arranque:** un `.db` nuevo nace con `empresa` y `admin` sin configurar; el front detecta `primerArranque` y muestra el asistente de creación (empresa + usuario admin). **No hay credenciales por defecto.**

### 3.3 Frontera HTTP/JSON

El adaptador web no habla `api.ts` directamente: habla HTTP. Esto añade **un segundo contrato** y hay que gestionarlo bien.

| Aspecto | Decisión |
|---|---|
| Rutas | `/api/v1/<recurso>`; el prefijo de versión permite evolves sin romper clientes |
| Formato | JSON. El dinero **no** se serializa como número decimal: viaja como **entero de centavos** (`12345` = $123.45) y el front formatea con `core/dinero.ts` (importado, no reimplementado) |
| Errores | El servidor traduce `ApiError` → `{ codigo, mensaje, campo?, registro? }` con el **mismo `codigo`** que usa el núcleo. El front mapea `codigo` → mensaje y severidad visual |
| Validación de entrada | **Zod** en `server/esquema.ts`, antes de llamar al núcleo. El núcleo valida de nuevo (P6): dos capas, como en la v2 |
| Concurrencia | Un solo proceso Node ⇒ una sola conexión SQLite ⇒ **no hay problema de escritura concurrente**. `timeout: 5000` sigue configurándose por si el `.db` se abre con otro proceso |

**El front nunca calcula nada contable.** Formatea importes con `core/dinero.ts`, muestra los indicadores que el núcleo devuelve, y nothing más. Esto es lo que hace que el golden sea verificable: si el front dijera "ROE = 12%", la prueba golden no podría detectar el error.

### 3.4 Compilación y empaquetado

**Desarrollo:** `npm run dev` levanta Vite (front, con HMR) y el servidor de API con recarga. Dos procesos en desarrollo, uno en producción.

**Producción — binario único:**

```
web/dist/  ──zip──►  assets.zip
                          │
server/main.ts ──bundle──► dist/main.cjs
                          │
                    sea-config.json
                          │
        node --build-sea sea-config.json  ──►  contab.exe   (Windows)
                                              contab      (Linux/macOS)
```

```jsonc
// sea-config.json
{
  "main": "dist/main.cjs",
  "output": "contab.exe",          // en Windows la extensión .exe es obligatoria
  "useVfs": true,                  // Node ≥ 26.9: el build de React vive en el VFS
  "vfsArchive": "assets.zip",      // ← el ZIP con el build; incompatible con "assets"
  "useCodeCache": false,           // incompatible con useVfs
  "disableExperimentalSEAWarning": true
}
```

> `useVfs` y `vfsArchive` son las dos piezas: `useVfs` monta el sistema de archivos virtual y `vfsArchive` le dice **qué** montar. Sin `vfsArchive`, el ZIP no entra en el ejecutable y el spike de M0 no sirve nada. Los dos campos son obligatorios y **mutuamente excluyentes** con `assets`.

**Layout dentro del VFS [Decisión]:** el ZIP contiene el build de Vite en la raíz (`index.html`, `assets/*`), y con `useVfs` el script principal se monta **en la raíz del VFS**, así que `__dirname` apunta al interior del VFS y el servidor sirve los estáticos con `node:fs` desde `__dirname`. En desarrollo (fuera del SEA) el servidor usa `web/dist` del disco; en producción usa `__dirname`. Una variable de entorno (`CONTAB_STATIC_DIR`) permite forzar la ruta en pruebas.

Con `useVfs: true`, el ejecutable monta un **sistema de archivos virtual de solo lectura** con el build de React y el servidor lo sirve con `node:fs` desde `__dirname`. Resultado: **un `.exe` + un `.db`**.

- **Límites de `useVfs`:** requiere Node **≥ 26.9**; no se puede combinar con `useSnapshot`/`useCodeCache`; los addons nativos no se pueden cargar desde el VFS (aquí no hay ninguno: `node:sqlite` es builtin). ⇒ **La cadena de build se fija en Node ≥ 26.9**; en desarrollo se puede usar 24.x porque el VFS solo importa en el empaquetado.
- **Plataformas:** la documentación de Node prueba SEA en Windows, Linux y macOS **arm64**; **macOS x64 no está cubierto** por sus pruebas ⇒ la entrega se prueba en Windows y Linux, y macOS queda como "no verificado" salvo que se construya en esa máquina.
- **Plan B si `useVfs` no está disponible:** declarar el build como `assets` en la config SEA y servirlo por rutas explícitas con `sea.getAsset()`, o simplemente distribuir la carpeta `dist/` junto al ejecutable (rompe "un archivo", pero no la funcionalidad).
- **Tamaño esperado:** el binario de Node dominates (~110 MB) más el build de React. No es un problema para un parcial, pero conviene saberlo antes de que el profesor lo pregunte.
- **Firmado:** en Windows el binario sin firmar dispara SmartScreen. Se puede firmar (opcional) o documentar el aviso.

---

## 4. Persistencia (D-01): SQLite embebido

Decisión heredada de la v2 y **sin cambios de fondo**: SQLite por ser embebida, relacional y sin mantenimiento propio.

### 4.1 Una base de datos por empresa

Un archivo `.db` por empresa. Los ejercicios son filas de `periodos`, no archivos distintos, para permitir comparar periodos (T-11/T-12). Aun así, **todas las tablas llevan `empresa_id`** (NF-04) y las FKs son compuestas (§5).

### 4.2 Inicialización centralizada de conexión

Una única función `repo.conectar()` es la **única** que abre la base. Motivo: `foreign_keys` y `busy_timeout` son por conexión y se pierden si se omiten [S1][S3]; `journal_mode=WAL` persiste en el archivo [S4].

```ts
// src/core/repo/conexion.ts — única función que abre la base
const db = new Database(rutaDb, {
  enableForeignKeyConstraints: true,   // default true [S9]
  timeout: 5000,                       // busy_timeout [S1]
  defensive: true,                     // default true: bloquea SQL que corrompe el archivo [S9]
  readBigInts: false,                  // ERR_OUT_OF_RANGE si un INTEGER sale de 2^53 (P5-bis)
  allowExtension: false,               // sin carga de extensiones
});
db.exec('PRAGMA journal_mode = WAL');   // persiste en el archivo [S4]
db.exec('PRAGMA synchronous = FULL');   // [Decisión] contabilidad: durability > velocidad
db.exec('PRAGMA application_id = ' + APPLICATION_ID);  // identifica el archivo como de este programa
// PRAGMA user_version: SOLO al crear o al migrar. NUNCA en la apertura.
```

Tras abrir: verificar `PRAGMA foreign_keys` = 1 y `PRAGMA user_version` compatible; si no, `ApiError` `INTERNA`.

> **Corrección respecto a la v2:** `PRAGMA user_version = N` estaba en la secuencia de apertura. Como `user_version` es el mecanismo de versionado de §4.7, reescribirlo en cada apertura borraría la versión real del esquema y toda migración futura se revertiría silenciosamente. Ahora solo se escribe dentro de la transacción de creación/migración.

### 4.2.1 Semilla de un `.db` nuevo [Decisión]

| Objeto | Quién lo crea | Contenido |
|---|---|---|
| `permisos` | Migración `001_init.sql` | Catálogo **global** de códigos (`asiento.registrar`, `periodo.cerrar`, `reporte.ver`, `usuario.admin`…). Es tabla de referencia: no lleva `empresa_id` |
| `benchmark_industria` | `empresaConfigurar`, después de crear la empresa | Los 13 promedios de `General_P3.md` §3; editables después con `benchmarkActualizar` |
| `empresa` | Asistente de primer arranque (`empresaConfigurar`) | Nombre, moneda, ejercicio inicial |
| Rol `admin` y sus permisos | `empresaConfigurar`, en la misma transacción | Todos los permisos de gestión; el rol no es eliminable |
| Usuario admin | Asistente (`adminCrear`) | Contraseña con `scrypt`; **sin credenciales por defecto** |
| `supuestos` | Carga del caso Altamira, confirmada desde F-11 | Valores editables de `General_P3.md` §4.1 y §5, diferenciando base exacta y escenarios redondeados (§7.2). Si faltan claves, `proformaGenerar` devuelve `SUPUESTOS_FALTANTES` con la lista exacta |

`primerArranque(ctx)` devuelve qué falta (`necesitaEmpresa`, `necesitaAdmin`) y el front muestra el asistente antes de cualquier otra pantalla.

### 4.3 Tablas `STRICT`

Todas las tablas se declaran `STRICT` (SQLite ≥ 3.37) para que el motor imponga tipos [S1][S3][S4]. Consecuencia: fechas como `TEXT` ISO validadas con `CHECK (date(fecha)=fecha)`, y banderas como `INTEGER CHECK (x IN (0,1))`.

### 4.4 Transacciones

Escrituras con `BEGIN IMMEDIATE` (falla rápido si hay otro escritor; un `BEGIN` diferido puede dar `SQLITE_BUSY` a mitad de transacción) [S5]. Transacciones cortas. Sentencias siempre con `prepare()` + parámetros; nunca SQL concatenado.

```ts
// Reentrante: las operaciones compuestas (cerrar un periodo = crear el asiento
// de cierre + registrarlo; abrir un periodo = generar el asiento de apertura)
// llaman a funciones que también quieren su propia transacción.
export function enTransaccion<T>(ctx: Ctx, fn: () => T): T {
  const db = ctx.db;
  if (ctx.profundidadTx > 0) {          // ya estamos dentro de una transacción
    ctx.profundidadTx++;
    try { return fn(); }
    finally { ctx.profundidadTx--; }    // el rollback lo hace el nivel externo
  }
  db.exec('BEGIN IMMEDIATE');
  ctx.profundidadTx = 1;
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    ctx.profundidadTx = 0;
  }
}
```

Las transacciones internas **no hacen COMMIT**: se unen a la externa. Así, un cierre de periodo que falla a mitad no deja el asiento de cierre a medio postear.

### 4.5 Versión de SQLite

`node:sqlite` incluye su propia versión de SQLite, fijada por la versión de Node. **No se compila SQLite a mano**: eso elimina todo el §4.5 de la v2 (amalgamación, opciones de compilación, el defecto de "WAL reset").

- El **bug de "WAL reset"** citado en la v2 §4.5 es real (documentado en `sqlite.org/wal.html` §11: afecta de 3.7.0 a 3.51.2, corregido en 3.51.3) [S6]. Con Node 26 se usa una versión ya corregida ⇒ **riesgo eliminado**, sin acción.
- Riesgo residual: `node:sqlite` está en estado *release candidate* (estabilidad 1.2) [S9]. **Plan B:** `better-sqlite3`, que distribuye binarios precompilados para Windows/Linux/macOS. La capa `repo/` es la única que importa el driver, así que cambiar es local.

### 4.6 Respaldo y restauración

En modo WAL una transacción confirmada puede existir solo en `*-wal`; **copiar únicamente el `.db` con la aplicación abierta puede omitir datos** [S6]. Estrategia:

1. Respaldo en caliente con `sqlite.backup(db, ruta)` (API nativa de `node:sqlite`) [S9]; `VACUUM INTO 'copia.db'` como alternativa compacta [S5][S6].
2. Tras cada respaldo: `PRAGMA integrity_check` y `PRAGMA foreign_key_check` sobre la copia.
3. Probar la restauración periódicamente (un respaldo no probado no cuenta) [S6].
4. Documentar que en ejecución existirán archivos auxiliares `-wal` y `-shm` junto al `.db`.

### 4.7 Migraciones

`PRAGMA user_version` + un script por versión, **solo hacia adelante** [S2][S5]. SQLite no permite `DROP CONSTRAINT`; cambiar un `CHECK` implica reconstruir la tabla [S12], así que los cambios de reglas deben planificarse como migraciones.

```
db/migraciones/001_init.sql     ← FUENTE DE VERDAD del esquema
db/schema.sql                   ← volcado de referencia, GENERADO (npm run schema:dump)
```

**Regla anti-drift:** `001_init.sql` es el que se edita a mano; `schema.sql` se **genera** desde la base migrada con `npm run schema:dump`, y la CI **verifica que no difieren**. Así no hay dos verdades. La migración se aplica dentro de una transacción: `PRAGMA user_version` se lee al abrir; si es menor que la versión del código, se aplican los scripts pendientes en orden y se actualiza `user_version` al final.

---

## 5. Modelo de datos v3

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

### 5.2 Clasificación de cuentas

| Atributo | Valores | Para qué sirve |
|---|---|---|
| `tipo` | A, P, C, I, K (costos), G | Estructura de estados. Mapa del primer dígito: 1=A, 2=P, 3=C, 4=I, 5=K, 6=G **[Provisional]** |
| `naturaleza` | D (deudora), A (acreedora) | Cálculo del saldo; detección de saldos anómalos (D-03) |
| `circulante` | corriente / no_corriente / NULL | Razones de liquidez y presentación del Balance |
| `rubro` | **catálogo cerrado** (§5.2.1) | Clasifica la cuenta para el Balance, el Estado de Resultados, el Flujo y las 13 razones |
| `contra` | 0/1 | Cuentas regularizadoras (p. ej. depreciación acumulada) |

> **v3: se elimina la columna `flujo`.** En la v2 coexistían dos mecanismos para decidir el bucket del flujo de efectivo: la columna `flujo` por cuenta y el `rubro`. Eso es una contradicción esperando a ocurrir (una cuenta puede tener `flujo='inversion'` y `rubro='clientes'`), y además `flujo` era nullable, de modo que un movimiento en una cuenta sin clasificar rompía en silencio la identidad `FEO + FEF + FINF = ΔCaja`. **Una sola fuente de verdad: el `rubro`**, cuyo catálogo cerrado (§5.2.1) ya dice el bucket de cada cuenta. La columna `flujo` no desaparece del modelo conceptual: queda como **dato derivado** que el front puede mostrar ("esta cuenta es de inversión"), calculado a partir del `rubro`.

### 5.2.1 Catálogo cerrado de `rubro` [Decisión]

Es la pieza que hace derivables los estados y las razones: **cada rubro sabe a qué línea de cada reporte pertenece**. Si un rubro no está en esta lista, la cuenta es de agrupación y **no admite movimientos** (T-08).

| `rubro` | Balance | Estado de Resultados | Flujo (indirecto) | Entrada de razones |
|---|---|---|---|---|
| `efectivo` | Activo circulante | — | `efectivo` | Cambio en caja y bancos |
| `valores_negociables` | Activo circulante | — | `inversion` | Liquidez; no es efectivo |
| `clientes` | Activo circulante bruto | — | `operacion` | 4 y 5, neto de estimación |
| `estimacion_incobrables` | Resta de clientes | — | `operacion`, neteada con clientes | CxC netas |
| `inventarios` | Activo circulante | — | `operacion` | 6 y 10 |
| `otros_activos_corriente` | Anticipos | — | `operacion` | Activo espontáneo |
| `activo_fijo` | Activo fijo (bruto) | — | `inversion` | 7 (rot. AF) |
| `depreciacion_acumulada` | **resta** de activo fijo | — | `operacion` (suma en el indirecto) | Activos fijos **netos** |
| `intangibles` | Otros activos brutos | — | `inversion` | — |
| `amortizacion_acumulada` | Resta de intangibles | — | `operacion` (ajuste no monetario) | Total activo neto |
| `inversiones_largo_plazo` | Otros activos | — | `inversion` | — |
| `otros_activos` | Otros activos adicionales | — | `inversion` | No usado en las 50 cuentas |
| `proveedores` | Pasivo circulante | — | `operacion` | 9, 10, 11 |
| `gastos_acumulados` | Pasivo circulante | — | `operacion` | Pasivo espontáneo |
| `isr_por_pagar` | Pasivo circulante | — | `operacion` | No espontáneo en la proyección |
| `documentos_por_pagar` | Pasivo circulante | — | `financiamiento` | Ajuste de RNF |
| `porcion_corriente_deuda` | Pasivo circulante | — | `financiamiento` junto con deuda LP | Excluir reclasificaciones no monetarias |
| `dividendos_por_pagar` | Pasivo circulante | — | `financiamiento`, al determinar dividendos pagados | No espontáneo |
| `deuda_largo_plazo` | Pasivo no corriente | — | `financiamiento` | 11 |
| `capital_social` | Capital | — | `financiamiento` | 3 (ROE) |
| `utilidades_retenidas` | Capital | — | `financiamiento` (0 en el periodo: el cierre se excluye) | 3 (ROE) |
| `dividendos` | **resta** de capital | — | `financiamiento` | Conciliación F-05 |
| `ventas` | — | Ventas brutas menos devoluciones | — (vía UN) | 1, 4, 5, 6, 7, 8 |
| `costo_ventas` | — | Costo de ventas | — (vía UN) | No es numerador de la razón 6 en este caso |
| `gastos_operacion` | — | Gastos operativos variables | — (vía UN) | UAII |
| `gasto_depreciacion` | — | Gasto operativo fijo | Ajuste no monetario en FEO | UAII |
| `gasto_amortizacion` | — | Gasto operativo fijo | Ajuste no monetario en FEO | UAII |
| `cargos_fijos` | — | Gastos de operación (parte) | — (vía UN) | 13 (cobertura) |
| `gastos_financieros` | — | Gastos financieros (**entre UAII y UAI**) | — (vía UN) | 12 (EBIT/intereses) |
| `ingresos_financieros` | — | Ingreso después de UAII | — (vía UN) | No es venta ni reduce intereses de razón 12 |
| `perdidas_extraordinarias` | — | Pérdida después de UAII | — (vía UN) | No es gasto operativo |
| `impuestos` | — | ISR | — (vía UN) | — |

**Reglas de presentación que se derivan de la tabla**

1. **Cuentas contra (`contra = 1`):** depreciación acumulada resta de activo fijo; amortización acumulada resta de intangibles; estimación de incobrables resta de clientes; devoluciones y descuentos restan de ventas brutas. Se netean una sola vez. Las contra de activo son acreedoras y las devoluciones son deudoras. No se mezclan ingresos financieros con ventas ni pérdidas extraordinarias con gastos operativos.
2. **`dividendos`:** es `tipo = 'C'` con `naturaleza = 'D'` (saldo deudor) y se presenta **restando del capital contable** mientras el periodo está abierto. En el **asiento de cierre** se cancela contra `utilidades_retenidas` (débito a retenidas, crédito a dividendos), de modo que la conciliación `saldo24 + UN25 − div25 = saldo25` se cumple sobre la propia cuenta de retenidas.
3. **UAII = EBIT:** los gastos financieros (`gastos_financieros`) están **debajo** de la UAII, así que `UAII = EBIT`. Esto es lo que hace que la razón 12 (EBIT / intereses pagados) sea calculable.
4. **`cargos_fijos`:** subconjunto de `gastos_operacion` usado solo por la razón 13; se cuenta por separado dentro de los gastos de operación.

**Clasificación exhaustiva de las 50 cuentas de `General_P3.md` §2.** Los números identifican sus filas, no códigos del catálogo. Las agrupaciones conservan el detalle individual para captura y análisis horizontal:

| Filas | Rubro | Particularidad |
|---|---|---|
| 1 | `intangibles` | Bruto |
| 2 | `amortizacion_acumulada` | Contra de activo |
| 3 | `cargos_fijos` | Solo arrendamientos |
| 4, 41 | `deuda_largo_plazo` | Bonos y préstamo LP |
| 5 | `efectivo` | Único efectivo del caso |
| 6, 7 | `capital_social` | Capital común y prima, sin perder sus renglones |
| 8, 9, 34 | `costo_ventas` | Tres componentes del costo |
| 10 | `clientes` | CxC brutas |
| 11 | `proveedores` | Espontáneo |
| 12 | `depreciacion_acumulada` | Contra de activo |
| 13 | `ventas` | Contra de ingreso, naturaleza D |
| 14 | `dividendos` | Capital deudor |
| 15 | `dividendos_por_pagar` | Separar declarado de pagado |
| 16 | `documentos_por_pagar` | Deuda bancaria CP |
| 17, 18, 36, 37, 47 | `activo_fijo` | Bruto |
| 19 | `estimacion_incobrables` | Contra de clientes |
| 20, 26, 35, 38, 42, 43, 44, 45, 46 | `gastos_operacion` | Variables para pro-forma I |
| 21 | `gasto_amortizacion` | Fijo |
| 22 | `gasto_depreciacion` | Fijo |
| 23 | `gastos_acumulados` | Espontáneo |
| 24 | `otros_activos_corriente` | Anticipos |
| 25 | `gastos_financieros` | Intereses, fijos |
| 27 | `impuestos` | Gasto ISR, no pasivo |
| 28 | `isr_por_pagar` | Pasivo, no gasto |
| 29 | `ingresos_financieros` | Fijo |
| 30, 31, 32 | `inventarios` | Tres componentes |
| 33 | `inversiones_largo_plazo` | Inversión |
| 39 | `perdidas_extraordinarias` | No operativo |
| 40 | `porcion_corriente_deuda` | Deuda financiera CP |
| 48 | `utilidades_retenidas` | Saldo inicial antes del cierre |
| 49 | `valores_negociables` | Inversión, no caja |
| 50 | `ventas` | Ingreso acreedor bruto |

Las mismas reglas clasifican las cuentas homólogas de 2024/2023. Cada cuenta imputable requiere rubro; la API valida coherencia entre rubro, tipo, naturaleza, circulante y contra. El DDL y sus pruebas deben reflejar estas reglas antes de M0.

### 5.2.2 Semáforo de las razones (F-08) [Decisión]

Regla verificable, con tolerancia relativa del 10 % sobre el benchmark:

```
d = (valor − benchmark) / |benchmark|

polaridad "mayor es mejor":   verde si d > +0.10   ·   amarillo si |d| ≤ 0.10   ·   rojo si d < −0.10
polaridad "menor es mejor":   verde si d < −0.10   ·   amarillo si |d| ≤ 0.10   ·   rojo si d > +0.10
```

Polaridad de cada razón: **mayor es mejor** en las 13 salvo la **5** (periodo promedio de cobranza) y la **11** (deudas a activos totales), donde **menor es mejor**.

> **Nota de legibilidad [Decisión]:** `tipo` usa `'A'` para Activo y `naturaleza` usa `'A'` para Acreedora. Son columnas distintas, pero la colisión invita a errores al escribir SQL a mano. Se mantiene por compatibilidad con la v2 y se mitiga con `ck_tipo_prefijo` + nombres explícitos en el código (`TIPO.ACTIVO`, `NATURALEZA.ACREEDORA`).

### 5.3 Esquema

> El DDL canónico vive en `db/migraciones/001_init.sql` (§4.7). Este apartado es la referencia de diseño; el archivo manda.

```sql
CREATE TABLE empresa (
  id         INTEGER PRIMARY KEY,
  nombre     TEXT    NOT NULL,
  moneda     TEXT    NOT NULL DEFAULT 'USD' CHECK (moneda = 'USD'),
  rfc        TEXT,
  UNIQUE (id)
) STRICT;

CREATE TABLE catalogo_cuentas (
  id          INTEGER PRIMARY KEY,
  empresa_id  INTEGER NOT NULL REFERENCES empresa(id),
  codigo      TEXT    NOT NULL,
  nombre      TEXT    NOT NULL,
  tipo        TEXT    NOT NULL CHECK (tipo IN ('A','P','C','I','K','G')),
  naturaleza  TEXT    NOT NULL CHECK (naturaleza IN ('D','A')),
  padre_id    INTEGER,
  circulante  TEXT    CHECK (circulante IN ('corriente','no_corriente')),
  rubro       TEXT    CHECK (rubro IN (                 -- catálogo cerrado, §5.2.1
                 'efectivo','valores_negociables','clientes','estimacion_incobrables',
                 'inventarios','otros_activos_corriente',
                 'activo_fijo','depreciacion_acumulada','intangibles',
                 'amortizacion_acumulada','inversiones_largo_plazo','otros_activos',
                 'proveedores','gastos_acumulados','isr_por_pagar',
                 'documentos_por_pagar','porcion_corriente_deuda','dividendos_por_pagar','deuda_largo_plazo',
                 'capital_social','utilidades_retenidas','dividendos',
                 'ventas','costo_ventas','gastos_operacion','cargos_fijos',
                 'gasto_depreciacion','gasto_amortizacion','gastos_financieros',
                 'ingresos_financieros','perdidas_extraordinarias','impuestos')),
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
    WHEN '4' THEN 'I' WHEN '5' THEN 'K' WHEN '6' THEN 'G' ELSE tipo END)
) STRICT;
```

Notas: `GLOB` distingue mayúsculas, y el **núcleo rechaza los códigos en minúsculas** en lugar de normalizarlos (el criterio de aceptación de R-01 dice "rechaza minúsculas"). En una FK compuesta con `padre_id` nulo la restricción no se evalúa, lo que permite las cuentas raíz. El `ELSE tipo` del `ck_tipo_prefijo` hace explícito el caso no cubierto: sin él, un prefijo fuera de 1-6 devolvería `NULL` y **un `CHECK` con `NULL` no viola** [S12], dejando la regla sin efecto.

```sql
CREATE TABLE periodos (
  id INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  ejercicio  INTEGER NOT NULL,
  fecha_ini  TEXT NOT NULL CHECK (date(fecha_ini) = fecha_ini),
  fecha_fin  TEXT NOT NULL CHECK (date(fecha_fin) = fecha_fin),
  estado     TEXT NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','cerrado')),
  UNIQUE (empresa_id, id),
  UNIQUE (empresa_id, ejercicio),                -- un solo periodo por ejercicio
  CHECK (fecha_fin >= fecha_ini)
) STRICT;
-- No traslape de periodos de una empresa: trigger BEFORE INSERT y BEFORE UPDATE.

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
  FOREIGN KEY (empresa_id, revierte_id) REFERENCES asientos (empresa_id, id),
  FOREIGN KEY (empresa_id, usuario_id)  REFERENCES usuarios (empresa_id, id)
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
  FOREIGN KEY (empresa_id, cuenta_id)  REFERENCES catalogo_cuentas (empresa_id, id)
) STRICT;

CREATE TABLE saldos_iniciales (
  id INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  periodo_id INTEGER NOT NULL,
  cuenta_id  INTEGER NOT NULL,
  debito     INTEGER NOT NULL DEFAULT 0 CHECK (debito  >= 0),
  credito    INTEGER NOT NULL DEFAULT 0 CHECK (credito >= 0),
  UNIQUE (empresa_id, id),
  UNIQUE (empresa_id, periodo_id, cuenta_id),
  FOREIGN KEY (empresa_id, periodo_id) REFERENCES periodos (empresa_id, id),
  FOREIGN KEY (empresa_id, cuenta_id)  REFERENCES catalogo_cuentas (empresa_id, id)
) STRICT;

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
  valor      REAL,               -- tasas, días o veces; nunca dinero
  importe_centavos INTEGER,      -- supuesto monetario fijo de proyección, entero seguro en la API
  CHECK ((valor IS NOT NULL) <> (importe_centavos IS NOT NULL)),
  PRIMARY KEY (empresa_id, escenario, clave)
) STRICT;

-- F-08: promedio de la industria (semilla con las 13 razones de requisitos §2.1; editable)
CREATE TABLE benchmark_industria (
  empresa_id  INTEGER NOT NULL REFERENCES empresa(id),
  clave_razon TEXT    NOT NULL,  -- 'margen_utilidad','roa','roe', … (catálogo de las 13)
  valor       REAL    NOT NULL,
  PRIMARY KEY (empresa_id, clave_razon)
) STRICT;

-- NF-06 / T-06: usuarios, roles, permisos y bitácora
CREATE TABLE usuarios (
  id         INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  usuario    TEXT    NOT NULL,
  hash       TEXT    NOT NULL,           -- scrypt: salt$hash (ver §8)
  activo     INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  UNIQUE (empresa_id, usuario),
  UNIQUE (empresa_id, id)
) STRICT;

CREATE TABLE roles (
  id         INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  nombre     TEXT    NOT NULL,
  UNIQUE (empresa_id, nombre),
  UNIQUE (empresa_id, id)
) STRICT;

CREATE TABLE permisos (
  clave      TEXT PRIMARY KEY          -- 'asiento.registrar','periodo.cerrar',…
) STRICT;

CREATE TABLE rol_permiso (
  empresa_id  INTEGER NOT NULL REFERENCES empresa(id),
  rol_id      INTEGER NOT NULL,
  permiso_clave TEXT NOT NULL REFERENCES permisos(clave),
  FOREIGN KEY (empresa_id, rol_id) REFERENCES roles (empresa_id, id),
  PRIMARY KEY (empresa_id, rol_id, permiso_clave)
) STRICT;

CREATE TABLE usuario_rol (
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  usuario_id INTEGER NOT NULL,
  rol_id     INTEGER NOT NULL,
  FOREIGN KEY (empresa_id, usuario_id) REFERENCES usuarios (empresa_id, id),
  FOREIGN KEY (empresa_id, rol_id)     REFERENCES roles (empresa_id, id),
  PRIMARY KEY (empresa_id, usuario_id, rol_id)
) STRICT;

CREATE TABLE bitacora (
  id         INTEGER PRIMARY KEY,
  empresa_id INTEGER NOT NULL REFERENCES empresa(id),
  usuario_id INTEGER NOT NULL,
  accion     TEXT    NOT NULL,          -- 'crear','modificar','eliminar','login',…
  tabla      TEXT    NOT NULL,
  registro_id INTEGER,
  datos      TEXT,                      -- JSON con el estado previo/nuevo
  creado_en  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  FOREIGN KEY (empresa_id, usuario_id) REFERENCES usuarios (empresa_id, id)
) STRICT;
```

**Notas del esquema**

- **Regla de simetría:** toda tabla que sea *destino* de una FK compuesta lleva `UNIQUE (empresa_id, id)`. `permisos` es la única excepción: es catálogo **global de referencia** (los códigos de permiso son los mismos para todas las empresas) y por eso no lleva `empresa_id`.
- **Se eliminó la columna `flujo`** (§5.2): el bucket del flujo de efectivo se deriva del `rubro`, para no tener dos mecanismos que puedan contradecirse.
- **Saldos iniciales:** una fila por `(empresa, periodo, cuenta)` y **solo se usan en el primer periodo** de la empresa. `capturaCargarCuentas` los borra y reinserta dentro de una única transacción; por eso no hace falta un trigger de `UPDATE` sobre esa tabla. Para periodos posteriores los saldos son **objetivo**: la captura calcula la diferencia contra el libro y la postea como asiento resumen (§3.2), sin crear una segunda apertura.
- **Correlativo `asientos.numero`:** lo asigna la aplicación dentro de la transacción de registro (`MAX(numero)+1` por empresa). `UNIQUE (empresa_id, numero)` detecta colisiones; "sin huecos" es una garantía de la aplicación, no del esquema.

### 5.4 Índices de reporte

SQLite **no** crea índices automáticamente sobre las columnas hijas de una FK [S9]. Sin estos índices, Mayor, Cuenta T, Balanza y Flujo hacen escaneo completo de `asiento_lineas`.

```sql
CREATE INDEX ix_lineas_asiento   ON asiento_lineas (asiento_id);
CREATE INDEX ix_lineas_cuenta    ON asiento_lineas (cuenta_id);
CREATE INDEX ix_asientos_periodo ON asientos (periodo_id, fecha);
CREATE INDEX ix_asientos_fecha   ON asientos (fecha);
```

Las consultas multiempresa siempre filtran por `empresa_id`, que es la columna líder de los `UNIQUE (empresa_id, …)`, así que el índice único de `saldos_iniciales (empresa_id, periodo_id, cuenta_id)` ya cubre las búsquedas por periodo: **no hace falta un índice adicional**.

### 5.5 Triggers esenciales (reglas entre filas)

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

-- v3 (nuevo): un asiento solo puede NACER como borrador.
-- Sin este trigger, un INSERT con estado='registrado' evita la validación de
-- cuadre y de periodo cerrado (que solo viven en BEFORE UPDATE) y crea un
-- asiento "registrado" con cero líneas. Contradice P1, T-04 y NF-03.
CREATE TRIGGER trg_asiento_borrador_ins
BEFORE INSERT ON asientos
WHEN NEW.estado <> 'borrador'
BEGIN SELECT RAISE(ABORT, 'ASIENTO_DEBE_NACER_BORRADOR'); END;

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

-- v3 (nuevo): el mismo control en UPDATE. Los borradores son mutables, así que
-- sin este trigger una línea de borrador podría cambiar su cuenta_id a una
-- cuenta padre y quedar imputando sobre una cuenta de agrupación, saltándose
-- la regla de T-08.
CREATE TRIGGER trg_linea_imputable_upd BEFORE UPDATE ON asiento_lineas
WHEN NEW.cuenta_id <> OLD.cuenta_id
 AND EXISTS (SELECT 1 FROM catalogo_cuentas WHERE padre_id = NEW.cuenta_id)
BEGIN SELECT RAISE(ABORT, 'CUENTA_NO_IMPUTABLE'); END;

-- T-08 (recíproca): no colgar una subcuenta de una cuenta que ya tiene movimientos.
CREATE TRIGGER trg_cuenta_hijo_con_movs BEFORE INSERT ON catalogo_cuentas
WHEN NEW.padre_id IS NOT NULL
 AND EXISTS (SELECT 1 FROM asiento_lineas WHERE cuenta_id = NEW.padre_id)
BEGIN SELECT RAISE(ABORT, 'PADRE_CON_MOVIMIENTOS'); END;

-- v3 (nuevo): los saldos iniciales también son movimientos → solo cuentas hoja.
CREATE TRIGGER trg_saldo_imputable BEFORE INSERT ON saldos_iniciales
WHEN EXISTS (SELECT 1 FROM catalogo_cuentas WHERE padre_id = NEW.cuenta_id)
BEGIN SELECT RAISE(ABORT, 'CUENTA_NO_IMPUTABLE'); END;

-- No traslape de periodos de una empresa.
CREATE TRIGGER trg_periodo_no_traslape_ins BEFORE INSERT ON periodos
WHEN EXISTS (
  SELECT 1 FROM periodos p
  WHERE p.empresa_id = NEW.empresa_id
    AND NEW.fecha_ini <= p.fecha_fin AND NEW.fecha_fin >= p.fecha_ini)
BEGIN SELECT RAISE(ABORT, 'PERIODO_TRASLAPADO'); END;

CREATE TRIGGER trg_periodo_no_traslape_upd BEFORE UPDATE ON periodos
WHEN EXISTS (
  SELECT 1 FROM periodos p
  WHERE p.empresa_id = NEW.empresa_id AND p.id <> NEW.id
    AND NEW.fecha_ini <= p.fecha_fin AND NEW.fecha_fin >= p.fecha_ini)
BEGIN SELECT RAISE(ABORT, 'PERIODO_TRASLAPADO'); END;

-- v3 (nuevos): reglas que la v2 exigía en §5.6/§10.2 pero no Implementing en el DDL.

-- NF-02 (1): el código y el padre de una cuenta son inmutables.
CREATE TRIGGER trg_cuenta_codigo_inmutable BEFORE UPDATE OF codigo, padre_id ON catalogo_cuentas
BEGIN SELECT RAISE(ABORT, 'CODIGO_O_PADRE_INMUTABLE'); END;

-- NF-02 (2): una cuenta nueva bajo un padre recibe un código mayor que el de
-- sus hermanas. Los códigos son de longitud fija y en mayúsculas, así que la
-- comparación textual es válida.
CREATE TRIGGER trg_cuenta_codigo_orden BEFORE INSERT ON catalogo_cuentas
WHEN NEW.padre_id IS NOT NULL
 AND EXISTS (
   SELECT 1 FROM catalogo_cuentas h
   WHERE h.padre_id = NEW.padre_id AND h.codigo > NEW.codigo)
BEGIN SELECT RAISE(ABORT, 'CODIGO_MENOR_QUE_HERMANA'); END;

-- T-08 (recíproca, segunda mitad): un padre que tiene saldos iniciales
-- tampoco puede recibir una subcuenta.
CREATE TRIGGER trg_cuenta_hijo_con_saldos BEFORE INSERT ON catalogo_cuentas
WHEN NEW.padre_id IS NOT NULL
 AND EXISTS (SELECT 1 FROM saldos_iniciales WHERE cuenta_id = NEW.padre_id)
BEGIN SELECT RAISE(ABORT, 'PADRE_CON_MOVIMIENTOS'); END;

-- Un solo asiento de cierre por periodo: cerrar dos veces duplicaría el
-- traslado de utilidades.
CREATE UNIQUE INDEX ux_asiento_cierre_periodo
  ON asientos (empresa_id, periodo_id) WHERE tipo = 'cierre';

-- Un solo asiento de apertura por EMPRESA (no por periodo): se postea cuando
-- se inicia el libro, en el primer periodo. Un segundo asiento de apertura
-- duplicaría los saldos, porque los periodos siguientes heredan el saldo final
-- del anterior (ver §6: fuente única = el libro).
CREATE UNIQUE INDEX ux_asiento_apertura_empresa
  ON asientos (empresa_id) WHERE tipo = 'apertura';

-- La fecha del asiento cae dentro de su periodo. Sin esto, el Mayor (que
-- filtra por rango de fechas) y la Balanza (que filtra por periodo_id)
-- podrían dar saldos distintos para la misma cuenta.
CREATE TRIGGER trg_asiento_fecha_en_periodo BEFORE INSERT ON asientos
WHEN NOT EXISTS (
  SELECT 1 FROM periodos p
  WHERE p.id = NEW.periodo_id
    AND NEW.fecha BETWEEN p.fecha_ini AND p.fecha_fin)
BEGIN SELECT RAISE(ABORT, 'FECHA_FUERA_DEL_PERIODO'); END;

-- Bitácora solo-inserción.
CREATE TRIGGER trg_bitacora_upd BEFORE UPDATE ON bitacora
BEGIN SELECT RAISE(ABORT, 'BITACORA_INMUTABLE'); END;
CREATE TRIGGER trg_bitacora_del BEFORE DELETE ON bitacora
BEGIN SELECT RAISE(ABORT, 'BITACORA_INMUTABLE'); END;
```

La capa `repo/` traduce los mensajes de `RAISE` a `ApiError`. La hoja se **deriva** (no existe `es_hoja` almacenado): evita desincronización.

> **Limitación conocida y documentada [Fuente]:** `PRAGMA ignore_check_constraints=ON` desactiva los `CHECK`, y un `DROP TABLE`/`DROP TRIGGER` desde `sqlite3` los elimina [S12]. Quien tenga acceso de escritura al archivo `.db` puede saltarse la defensa en profundidad. La mitigación es la misma que en roles (§8): la integridad fuerte es *dentro* de la aplicación.

### 5.6 NF-02 — interpretación adoptada [Decisión]

"No insertar en medio" se define con **dos** reglas, ambas implementadas como triggers (§5.5):

1. El `codigo` y el `padre_id` de una cuenta son **inmutables** tras crearla (`trg_cuenta_codigo_inmutable`).
2. Una cuenta nueva bajo un padre recibe un código **mayor** que el máximo de sus hermanas (`trg_cuenta_codigo_orden`). La comparación textual es válida porque los códigos son de longitud fija y mayúsculas.

Así la numeración existente nunca se altera. **Si el profesor objeta la regla 2**, basta con eliminar `trg_cuenta_codigo_orden`: es un trigger aislado, sin migración de datos (radio de impacto: una línea).

### 5.7 Bitácora

La capa `repo/` registra cada alta/modificación/borrado relevante (catálogo, periodos, usuarios, roles, cierres/reaperturas) **en la misma transacción** que el cambio. Como los asientos son inmutables, el propio libro es la traza de los movimientos; la bitácora cubre el resto. *Opcional:* encadenar un hash con el registro previo para que la manipulación sea detectable [S8].

---

## 6. Corrección, ajustes y cierre (D-02, T-05, T-07)

- **Corrección** **[Decisión]**: no se edita un asiento registrado. Se genera un asiento de **reversión** (mismas líneas con débito/crédito invertidos, `revierte_id` apuntando al original) y, si procede, un asiento nuevo correcto. Original, reversión y corrección permanecen visibles y enlazados [S8][S10]. Un asiento solo puede revertirse una vez (índice único parcial).
- **Compatibilidad con NF-05**: la reversión es un asiento más; al registrarse, todo lo derivado (Mayor, Balanza, estados) se actualiza automáticamente porque se calcula bajo demanda.
- **Ajustes** (T-05): asientos `tipo='ajuste'` dentro del periodo abierto.
- **Apertura** (T-03): `periodoAbrir(ctx, periodoId)` genera **un asiento `tipo='apertura'`** a partir de `saldos_iniciales` y lo registra (debe cuadrar como cualquier asiento). Solo es válido para el **primer periodo** de la empresa.
  - **Regla de fuente única [Decisión]:** el **libro es la única fuente de verdad**. `saldos_iniciales` es una **tabla de entrada**: se lee al abrir el periodo y después queda inerte. Ningún reporte la suma. El "saldo inicial" de la Balanza se calcula como el `SUM` de movimientos de los periodos **anteriores** (incluido el asiento de apertura). Así es **estructuralmente imposible** contar los saldos dos veces, que es el riesgo real de tener la tabla y el asiento.
  - Solo puede haber **un asiento de apertura por empresa**, en su primer periodo (`ux_asiento_apertura_empresa`). Un segundo asiento de apertura duplicaría los saldos: los periodos siguientes heredan el saldo final del anterior.
- **Cierre** (T-02/T-05) [S8]: (1) calcular la utilidad del periodo; (2) generar el asiento `tipo='cierre'` que lleva ingresos, costos y gastos a cero, traslada el resultado a la cuenta `utilidades_retenidas` del patrimonio y **cancela los dividendos declarados contra retenidas**; (3) marcar el periodo `cerrado`. Solo puede haber un asiento de cierre por periodo (`ux_asiento_cierre_periodo`). El asiento de cierre es además la **fuente del Estado de Resultados reconstruido** de un periodo cerrado (§7).
- **Reapertura** [Decisión]: `periodoReabrir` **revierte el asiento de cierre** (crea un asiento `tipo='reversion'` con `revierte_id` apuntando al de cierre) y después reabre el periodo. No borra ni edita nada, y el Estado de Resultados del periodo vuelve a ser calculable sin el asiento de cierre (que los reportes excluyen por definición).
- **Regla de cuadre en periodo cerrado [Decisión]:** `estadoCuadre` evalúa `A = P + C + U` donde `U` es la utilidad **del periodo en curso**. En un periodo **cerrado**, la utilidad ya está transferida al capital, así que `U = 0` y la comprobación es `A = P + C`. El indicador debe distinguir ambos casos; de lo contrario marcaría "descuadre" un balance correcto.

---

## 7. Reportes y reglas de cálculo

| Reporte | Regla de derivación |
|---|---|
| Libro Mayor / Cuenta T | `SUM(debito)`, `SUM(credito)` por cuenta; saldo según `naturaleza`. Solo asientos `registrado`; el saldo inicial es el acumulado hasta `desde − 1` |
| Balanza (T-01) | Saldo inicial (movimientos de periodos anteriores) + movimientos del periodo + saldo final por cuenta; **total débitos = total créditos** o se marca descuadre |
| Balance General (F-05) | Activos circulantes, activos fijos netos, otros activos, pasivos circulantes, pasivos LP y capital. Se netean todas las contra de §5.2.1. **CC = cuentas C excluyendo dividendos − dividendos + UN si está abierto**; cerrado, UN ya está en retenidas. Comparativo 2024/2025 y conciliación `retenidas24 + UN25 − dividendos25 = retenidas25`; si 2025 sigue abierto, la retenida final calculada se marca «sin cerrar» y se distingue del saldo registrado |
| Estado de Resultados (F-06, R-02) | Ventas brutas − devoluciones = ventas netas; menos costo = utilidad bruta; menos gastos operativos (incluye depreciación, amortización y arrendamientos) = **UAII**; más ingresos financieros − intereses − pérdidas extraordinarias = **UAI**; menos **ISR 25 %** = UN; **UPA = UN / 200,000**. El histórico usa el ISR contabilizado y valida su coincidencia con la tasa; cambiar un supuesto de proyección no modifica 2024/2025. Si está cerrado, se reconstruye desde el cierre |
| Flujo de Efectivo (F-07) | **Método indirecto confirmado**; ver la derivación explícita de §7.1; concilia con el cambio en Caja y bancos; calcula además **flujo de efectivo libre** |
| Razones (F-08) | Las 13 de `General_P3.md` §3 para ambos años, según §7.3.1; benchmark, semáforo, DuPont y comentario por categoría |
| Análisis horizontal (T-11) | **Cada cuenta individual** y subtotales: `2025 − 2024` y `(2025 − 2024) / 2024`; conserva correspondencia de cuentas y no se limita a rubros. Para resultados se usan saldos anteriores al cierre; base cero devuelve porcentaje `null` con advertencia, no infinito |
| Análisis vertical (T-12) | Cada partida del Balance / **activo total neto**, y cada partida del ER / **ventas netas**, para ambos años; no confundir con ingresos totales. Al menos dos gráficos entre los análisis horizontal y vertical |
| NF-03 descuadres | `estadoCuadre` evalúa: ΣD=ΣC global, A=P+C+U, balanza equilibrada; la UI lo muestra siempre en un indicador visible. `capturaValidarBalance` reutiliza la misma regla |
| Captura (F-11) | Saldos objetivo 2024/2025 + `datos_complementarios` + `supuestos`; en el primer periodo genera la apertura, en los posteriores postea la diferencia como asiento resumen (§3.2); alerta si A≠P+C |
| Pro-forma I (F-12) | §7.2 separa fijos/variables; calcula ER y BG 2026, RNF a plena capacidad y capacidad ociosa; **documentos por pagar financia el RNF** y caja escala con ventas |
| Sensibilidad (F-13) | Las siete variables y tres escenarios de `General_P3.md` §5; ocho indicadores de `IndicadoresProyeccion`, tabla, gráfico y análisis univariable de impactos en UN/RNF (§7.2.1) |
| Gráficos (T-11/12, F-13) | Módulo `graficos/`: genera **SVG** (barras, líneas, pastel) sin dependencias externas; `graficoGenerar` devuelve el SVG como texto y `server/` lo sirve como archivo |

**Convenciones de signo [Decisión]** (para que todos los reportes hablen el mismo idioma):

- `variacion(cuenta)` = variación del **saldo natural** de la cuenta en el periodo: en cuentas deudoras (naturaleza D) sube con los débitos; en acreedoras (naturaleza A) sube con los créditos. Las cuentas `contra` (p. ej. depreciación acumulada) son acreedoras.
- **Tratamiento del asiento de cierre:** es un asiento real del periodo y se **incluye** en Mayor, Balanza y Balance (deja las cuentas de resultado en cero y traslada la utilidad a retenidas). Se **excluye** del Estado de Flujo de Efectivo (no mueve efectivo) y del cálculo de la utilidad del periodo. El ER de un periodo cerrado se reconstruye desde sus líneas (párrafos siguientes).
- El "saldo inicial" de un periodo es **la suma de las variaciones de los periodos anteriores** (fuente única = el libro, §6). Nunca se suman `saldos_iniciales` además del asiento de apertura.

**Estado de Resultados de un periodo cerrado [Decisión].** El asiento de cierre lleva a cero las cuentas de resultado, así que sumar sus movimientos devolvería cero. Por eso, para un periodo cerrado, el ER se **reconstruye desde las líneas del asiento `tipo='cierre'`**: cada línea de una cuenta de ingreso, costo o gasto contiene exactamente el saldo que esa cuenta tenía al cierre. El resultado es idéntico al del periodo antes de cerrar, y es lo que permite que F-08 calcule razones de 2024 y 2025 aunque ambos periodos estén cerrados. Para un periodo abierto, el ER se calcula sumando los movimientos de las cuentas de resultado (no hay asiento de cierre).

**Balance de un periodo cerrado [Decisión].** El Balance **sí incluye** el asiento de cierre: por eso verifica `A = P + C`, sin sumar `U` (que ya está en retenidas). En un periodo abierto no hay cierre y el Balance añade `U` para verificar `A = P + C + U`.

### 7.1 Flujo de Efectivo — derivación explícita del método indirecto

Se comparan saldos de fin de año y se toma UN del ER. Para Altamira no hubo bajas ni ventas de activos fijos/intangibles en 2025: el aumento de su costo bruto son compras. No se confunden valores negociables con efectivo ni pasivos operativos con deuda financiera. `Δ` es saldo final menos inicial, neteando las contra correspondientes:

```
FEO = UN
    + gasto_depreciacion + gasto_amortizacion
    − Δ(clientes − estimacion_incobrables) − Δ(inventarios) − Δ(anticipos)
    + Δ(proveedores) + Δ(gastos_acumulados) + Δ(isr_por_pagar)

FEF = − compras_activo_fijo − compras_intangibles
    − Δ(valores_negociables) − Δ(inversiones_largo_plazo)

dividendos_pagados = dividendos_declarados − Δ(dividendos_por_pagar)
FINF = Δ(documentos_por_pagar)
     + Δ(deuda_largo_plazo + porcion_corriente_deuda)
     + aportes_netos_de_capital − dividendos_pagados

IDENTIDAD (se verifica en el golden, al centavo):
      FEO + FEF + FINF  =  Δ(caja_y_bancos)
```

- Depreciación y amortización se ajustan **una sola vez**, desde el gasto; la variación de sus acumuladas sirve de control para este caso, no de segundo ajuste. CxC netas ya incorpora la estimación; no volver a sumarla.
- La suma de deuda LP y su porción corriente elimina reclasificaciones internas no monetarias. La variación de retenidas no es financiamiento: proviene del cierre de UN y dividendos. Se excluyen cierre y sus efectos no monetarios del cálculo de flujos.
- **Flujo de efectivo libre del caso** = `FEO − compras_activo_fijo − dividendos_pagados`, conforme a `General_P3.md` §1.3. Las compras de intangibles se muestran en inversión, sin añadirlas silenciosamente a esta definición específica de FCL.
- Se verifica **cada actividad y renglón**, además de la identidad. Una reclasificación incorrecta puede conservar el cambio total de caja y aun así incumplir el enunciado.
- Fuera de las condiciones de Altamira (bajas, ventas o adquisiciones no monetarias), no se presume que variación bruta = compras: se requieren ajustes documentados antes de emitir el reporte.

### 7.2 Proyección pro-forma I y RNF — parametrización

**Fuente cerrada:** `General_P3.md` §4.1 contiene la ecuación 4-1 y las reglas; no queda pendiente cotejar otra fórmula. Se distinguen dos modos: **porcentaje de ventas base exacto** (§4.1) y **sensibilidad** (§5). No se sustituyen porcentajes históricos exactos por porcentajes redondeados sin identificar el modo.

| Clave | Unidad | Significado |
|---|---|---|
| `crec_ventas` | ratio | Base exacta 0.12 |
| `pct_costo_ventas` | ratio | Base exacta: costo 2025 / ventas netas 2025 |
| `pct_gastos_operacion_variables` | ratio | Base exacta: gastos operativos 2025 menos depreciación, amortización y arrendamientos, dividido entre ventas netas 2025 |
| `dias_cobranza` | días | Sensibilidad: CxC netas proyectadas = `ventas₁ × días / 360` |
| `rotacion_inventario` | veces | Sensibilidad: inventario proyectado = `ventas₁ / rotación`; ventas netas según nota de §3 del enunciado |
| `payout` | ratio | Base exacta 0.40 |
| `pct_af_crecen` | ratio | 1 a plena capacidad; 0 con capacidad ociosa; escenarios de §7.2.1 permiten fracción intermedia |
| `tasa_isr` | ratio | 0.25 en el caso; editable para proyección, no modifica el histórico |

Depreciación, amortización, arrendamientos, intereses e ingresos financieros se inicializan con sus importes de 2025 como **campos editables de proyección en centavos**; pérdidas extraordinarias se inicializan en cero. Las siete primeras claves cubren las siete variables exigidas. No se incluyen tasas de capex/depreciación ni días de pago que sustituyan las reglas del caso.

**Estado de resultados pro-forma** (en este orden, cada paso redondeado a centavos):

```
ventas₁       = S₀ × (1 + crec_ventas)
costo_ventas₁ = pct_costo_ventas × ventas₁
utilidad_bruta = ventas₁ − costo_ventas₁
gastos_variables₁ = pct_gastos_operacion_variables × ventas₁
gastos_op₁    = gastos_variables₁ + depreciacion₀ + amortizacion₀ + arrendamientos₀
UAII (EBIT)   = utilidad_bruta − gastos_op₁
UAI           = UAII + ingresos_financieros₀ − intereses₀ − perdidas_extraordinarias₁
ISR           = redondear(UAI × tasa_isr)
UN            = UAI − ISR
dividendos₁    = redondear(payout × UN)
retenidas₁    = retenidas_finales₂₀₂₅ + UN − dividendos₁
UPA₁          = UN / acciones_en_circulacion
```

**Balance pro-forma base exacto:** caja, CxC netas, inventarios y anticipos crecen con ventas; AF **netos** crecen en la fracción `pct_af_crecen`; proveedores y gastos acumulados crecen con ventas. Valores negociables, intangibles netos, inversiones LP, ISR por pagar, dividendos por pagar, porción corriente, deuda LP y capital aportado quedan sin cambio. Retenidas se actualiza con la fórmula anterior. Se presenta AF neto proyectado sin inventar compras ni un movimiento de depreciación histórica; no se aplica además una segunda deducción de depreciación a ese saldo neto.

**RNF (ecuación 4-1):** `S₀` son ventas netas 2025; `S₁` ventas netas 2026; `ΔS = S₁ − S₀`; `M = UN₁ / S₁` y `d = payout`.

```
RNF = ΔA − ΔL − M · S₁ · (1 − d)

A* = caja₀ + CxC_netas₀ + inventarios₀ + anticipos₀ + pct_af_crecen · AF_netos₀
L* = proveedores₀ + gastos_acumulados₀
ΔA = (A* / S₀) · ΔS
ΔL = (L* / S₀) · ΔS
documentos_por_pagar₁ = documentos_por_pagar₀ + RNF
```

- Se entregan **dos balances y RNF**, con `pct_af_crecen = 1` y `0`. No se usa activo total ni todo el pasivo corriente en los coeficientes. **Caja nunca es residual**: su saldo proyectado es el histórico multiplicado por `1 + crec_ventas`.
- El RNF registrado en el DTO es centavos enteros: se redondean las partidas proyectadas y se calcula el financiamiento residual. Debe coincidir con la ecuación dentro de la tolerancia de redondeo de §7.4 y cumplir **exactamente** `Δdocumentos = RNF` y `A₁ = P₁ + C₁`. Se devuelve el cálculo teórico y la diferencia de redondeo; no se oculta mediante caja.
- Si RNF negativo implica documentos por pagar negativos, se muestra advertencia de excedente y financiación no factible bajo esa única cuenta; no se reasigna a caja ni se presenta como deuda válida sin advertencia.

### 7.2.1 Sensibilidad y análisis de una variable a la vez

Se precargan **exactamente** los valores editables de `General_P3.md` §5:

| Variable / clave | Pesimista | Base | Optimista |
|---|---:|---:|---:|
| Crecimiento / `crec_ventas` | 6 % | 12 % | 18 % |
| Costo / `pct_costo_ventas` | 70.0 % | 67.4 % | 65.0 % |
| Gasto operativo variable / `pct_gastos_operacion_variables` | 22.0 % | 20.8 % | 19.5 % |
| Cobranza / `dias_cobranza` | 60 | 50 | 45 |
| Inventario / `rotacion_inventario` | 5.5 | 6.5 | 7.0 |
| Dividendos / `payout` | 50 % | 40 % | 30 % |
| AF que crecen / `pct_af_crecen` | 100 % | 50 % | 0 % |

El modo sensibilidad sustituye CxC netas e inventarios por los objetivos de días/rotación; las demás reglas, incluidas partidas fijas y caja proporcional a ventas, se mantienen. **No se trata como idéntico al modo base exacto:** 67.4 % y 20.8 % son valores de la tabla, no los cocientes históricos sin redondear.

**Conciliación del RNF al cambiar niveles de CxC/inventario [Decisión de modelado]:** aplicar la ecuación solo con los coeficientes históricos y además sustituir esos saldos deja de cuadrar el balance. Por ello se muestran el RNF histórico de ecuación 4-1 y los ajustes de política:

```
ajuste_CxC = CxC_objetivo₁ − CxC₀ · (1 + crecimiento)
ajuste_inv = inventario_objetivo₁ − inventario₀ · (1 + crecimiento)
RNF_financiable = RNF_histórico_4_1 + ajuste_CxC + ajuste_inv
```

El RNF de sensibilidad se expresa también mediante ecuación 4-1 con coeficiente efectivo: para `ΔS ≠ 0`, `A_efectivo = A* + (ajuste_CxC + ajuste_inv) · S₀ / ΔS`. Se rotulan **coeficiente histórico**, **ajustes** y **coeficiente efectivo**, sin presentar este último como saldo histórico. Con crecimiento cero se usa directamente `ΔA − ΔL − UN · (1 − d)`, evitando dividir por cero. El RNF financiable es el ajuste exacto de documentos por pagar. Esta extensión algebraica mantiene el balance y hace visibles los efectos de cobranza/inventarios; su interpretación docente se registra en §12.2, sin ocultar la distinción entre RNF histórico y ajustado.

Cada escenario devuelve **UN, margen de utilidad, RNF (con su descomposición), documentos por pagar, saldo de efectivo, ROE, razón circulante y deudas/activos**. Tabla y gráfico comparan los tres escenarios; los ocho indicadores se actualizan al editar un supuesto válido. No se fuerza un orden de resultados si el usuario cambia los valores.

`sensibilidadUnivariable` parte del escenario **base de sensibilidad**: cambia cada una de las siete variables al valor pesimista y luego al optimista, manteniendo las otras seis y las partidas fijas en base. Devuelve los cambios de UN/RNF respecto a base; ordena por máximo impacto absoluto e identifica por separado la variable dominante en UN y en RNF (incluye empates). Se presentan **dos gráficos de tornado**, uno para UN y otro para RNF, además del gráfico comparativo de escenarios.

### 7.3 Capital contable, ROE y DuPont (unificación)

Una sola definición, para que el ROE de la tabla de razones y el del DuPont **coincidan exactamente**:

```
capital_contable = (cuentas tipo 'C' EXCLUYENDO rubro dividendos − dividendos)
                 + (utilidad del periodo, si el periodo está abierto)

ROE = UN / capital_contable
ROA = UN / activos_totales
DuPont:  ROA = margen × rotación_de_activos
         ROE = ROA ÷ (1 − D/A)        con D/A = pasivos_totales / activos_totales
```

Como `1 − D/A = (A − P)/A = capital_contable / A`, se cumple `ROE = UN / capital_contable` **exactamente**, en cualquier estado del periodo. La prueba golden lo verifica con tolerancia `1e-9` sobre el valor sin redondear.

La suma de capital en todos los reportes excluye primero la cuenta dividendos y luego la resta una sola vez; no se resta de nuevo un saldo ya neteado por naturaleza.

### 7.3.1 Las 13 razones y sus benchmarks del caso

Se usan **saldos netos de fin de año**, no promedios. `VN` = ventas netas, `UN` = utilidad neta, `AT` = activo total neto, `CC` = capital contable final, `PT` = pasivo total, `AC/PC` = activo/pasivo circulante, `CxC` = clientes menos estimación, `AFN` = activos fijos netos e `Inv` = los tres inventarios.

| # | Razón | Fórmula | Benchmark |
|---|---|---|---:|
| 1 | Margen de utilidad | UN / VN | 4.5 % |
| 2 | ROA | UN / AT | 5.5 % |
| 3 | ROE | UN / CC | 11.5 % |
| 4 | Rotación de CxC | VN / CxC | 8.0 |
| 5 | Periodo promedio de cobranza | 360 × CxC / VN | 45 días |
| 6 | Rotación del inventario | **VN / Inv** | 7.0 |
| 7 | Rotación de AF | VN / AFN | 2.4 |
| 8 | Rotación de AT | VN / AT | 1.25 |
| 9 | Razón circulante | AC / PC | 1.9 |
| 10 | Razón rápida | (AC − Inv) / PC | 1.1 |
| 11 | Deudas / activos | PT / AT | 50 % |
| 12 | Rotación del interés ganado | UAII / gasto por intereses | 4.5 |
| 13 | Cobertura de cargos fijos | (UAII + arrendamientos) / (intereses + arrendamientos) | 3.0 |

La razón 6 sigue **literalmente** la nota de `General_P3.md` §3 (ventas netas como numerador), aun cuando otras convenciones usan costo de ventas. La 12 es cobertura de intereses, no se sustituye por ventas/intereses ni se netean ingresos financieros. En la 13, arrendamientos es el único cargo fijo adicional a intereses. El comentario interpreta rentabilidad, actividad, liquidez y endeudamiento/cobertura para ambos años, sin limitarse al color.

Divisor cero devuelve `null` con explicación «no calculable», sin infinito ni un semáforo engañoso; valores negativos conservan advertencia. DuPont usa valores sin redondear y las mismas bases de AT, PT y CC.

### 7.4 Política de redondeo y comparación

| Magnitud | Cálculo | Presentación | Criterio golden |
|---|---|---|---|
| Importes (saldos, UN, ISR) | Centavos enteros | 2 decimales | **Exacto** al centavo |
| ISR | `redondear(UAI × tasa)`, media aritmética | 2 decimales | Exacto |
| RNF | Teórico sin redondeos intermedios; financiable en centavos tras redondear cada partida del BG | 2 decimales | Residual y cambio de documentos **exactos**; diferencia con el teórico ≤ número de partidas redondeadas × 0.5 centavo, redondeada hacia arriba, más 1 centavo |
| Razones | Valor crudo sin redondear | % o "veces" con 2 decimales | **Tolerancia relativa `1e-9`** sobre el valor crudo |
| Análisis horizontal (variación %) | `number` | 2 decimales | Exacto al centavo del importe; tolerancia `1e-9` en el % |

El golden guarda **valores crudos** de razones y RNF teórico y **centavos enteros** de importes financiables en los `.json` de referencia. La prueba verifica también el ajuste de redondeo identificado; jamás usa tolerancia para admitir un balance descuadrado. Los importes fuente del caso, expresados en dólares, se convierten a centavos al ingresar. UPA se presenta a dos decimales, conservando su cociente crudo para comparación.

**D-03 (saldos negativos) [Decisión v1]:** no se reclasifican ni se ocultan; se presentan tal cual y se marcan con una advertencia `saldo_anomalo` (saldo contrario a la naturaleza). La reclasificación por presentación (p. ej. sobregiro) queda como decisión pendiente.

**Dividendos [Decisión]:** se modelan con `rubro='dividendos'`, `tipo='C'`, `naturaleza='D'` (saldo deudor), en un asiento `tipo='ajuste'`. Se presentan **restando del capital contable** mientras el periodo está abierto; el asiento de cierre los **cancela contra utilidades retenidas**, que es lo que hace que la conciliación de F-05 se cumpla sobre la cuenta de retenidas. La conciliación toma `dividendos25` de los **movimientos del periodo excluyendo el cierre** (las declaraciones), que coinciden exactamente con la línea de dividendos del asiento de cierre.

**Herramientas F-09/F-10:** usan `number` para tasas y devuelven importes redondeados a centavos con la política de este apartado. Su definición completa está en §7.5.

### 7.5 Herramientas independientes F-09 y F-10 [Provisional]

Son funciones **puras**: sin base de datos, sin sesión, sin acceso al libro. No alteran el golden, no tocan el esquema y se pueden implementar en paralelo desde M0. Por eso son la pieza con menor riesgo de acoplamiento: si el libro de texto define otra cosa, el cambio se limita a `core/dominio/herramientas/` y a sus pruebas.

**F-09 — Sostenibilidad de un plan.** Evalúa un proyecto de inversión por flujo de caja descontado.

```ts
export interface PlanIn {
  inversionInicial: number;        // centavos, > 0
  flujos: readonly number[];       // flujo neto de cada periodo, centavos; longitud = n.º de periodos
  tasaDescuento: number;           // tasa por periodo (ej. 0.12); la función no la anualiza
}
export interface PlanOut {
  van: number;                              // centavos (puede ser negativo)
  tir: number | null;                       // tasa por periodo; null si no hay cambio de signo
  indiceRentabilidad: number | null;        // (VAN + I₀) / I₀
  periodoRecuperacion: number | null;       // periodos (simple)
  periodoRecuperacionDescontado: number | null;
  sostenible: boolean;                      // VAN > 0 y (TIR es null o TIR > tasaDescuento)
}
```

```
VAN = −I₀ + Σₜ Fₜ / (1 + k)ᵗ
TIR = la tasa i tal que VAN(i) = 0     (bisección, tolerancia 1e−9, máx. 200 iteraciones)
```

**F-10 — Calculadora de intereses con periodos variables.** Convierte una tasa expresada para un **periodo contable** al rendimiento de un **periodo objetivo** que no tiene por qué ser múltiplo.

```ts
export interface InteresIn {
  capital: number;                 // centavos
  tasaEsperada: number;            // tasa del periodo contable (ej. 0.015 = 1.5 %)
  periodoContableDias?: number;    // por defecto 360; configurable en esta herramienta independiente
  periodoObjetivoDias: number;     // horizonte a calcular (ej. 45)
  capitalizacion: 'simple' | 'compuesta';
}
export interface InteresOut {
  interesSimple: number;
  interesCompuesto: number;
  montoFinal: number;              // capital + interés según `capitalizacion`
  tasaVerdadera: number;           // tasa efectiva del periodo objetivo
  diferenciaTasas: number;         // tasaVerdadera − tasaEsperada
  formula: string;                 // fórmula aplicada, para el reporte
}
```

```
r = periodoObjetivoDias / periodoContableDias

simple:     I = C · i · r                 tasaVerdadera = i · r
compuesta:  I = C · [(1 + i)ʳ − 1]        tasaVerdadera = (1 + i)ʳ − 1
```

> **Por qué esta interpretación:** "tasa esperada" es la tasa pactada para el periodo contable; "tasa verdadera" es la que efectivamente se aplica al periodo objetivo. Cuando `r = 1` ambas coinciden; la diferencia mide el efecto de un horizonte que no es múltiplo del periodo contable. Si el profesor define "sostenibilidad" o "tasa verdadera" de otra forma, **ninguna tabla, ningún reporte contable y ningún número del golden dependen de este módulo**.

---

## 8. Seguridad y roles (NF-06)

- Permisos como códigos (`asiento.registrar`, `asiento.revertir`, `periodo.cerrar`, `periodo.reabrir`, `catalogo.editar`, `reporte.ver`, `usuario.admin`…). Rol `admin` no eliminable; no se puede quitar al último admin. El admin crea roles asignando permisos.
- La verificación ocurre en `core/` antes del negocio (`api.requiere(ctx, permiso)`).
- Contraseñas: **`crypto.scrypt`** (stdlib de Node) con sal de 16 bytes por usuario y comparación en tiempo constante (`timingSafeEqual`). Formato almacenado: `scrypt$<sal-hex>$<hash-hex>`. Nunca texto plano.
- **Limitación documentada:** los roles se aplican en la aplicación; quien tenga acceso directo al archivo `.db` puede eludirlos (y saltarse los `CHECK`/`TRIGGER`, §5.5). El cifrado del archivo queda fuera de v1.

---

## 9. Calidad del código

| Antes (v2, C) | Ahora (v3, TypeScript) |
|---|---|
| `-Wall -Wextra -Wpedantic -Wconversion -Werror` | `tsc --strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` + `noImplicitOverride` |
| ASan + UBSan en cada ejecución | — (reemplazado por tipos) |
| Valgrind nocturno | — |
| clang-tidy / cppcheck bloqueante | **ESLint** (reglas de `strict`, `no-floating-promises`, `no-unsafe-*`) + **Prettier** |
| Reglas CERT C (MEM, INT, STR/ARR, EXP34) | Reglas equivalentes: **`assertMoneda()`** en toda aritmética de importes; **sin `any` implícito**; **`Result<T>` en vez de excepciones** para errores de dominio; **`noUncheckedIndexedAccess`** (equivale a EXP34: acceso a índice siempre comprobado) |
| Revisión obligatoria de cambios en `schema.sql`, triggers y `api.h` | Ídem: `schema.sql`, triggers y `core/api.ts` |
| Linter de ASCII sobre `schema.sql` | Ídem (evita caracteres corruptos como los de la v1) |
| — | **Vitest** (unitarias y de API), **fast-check** (propiedades), **Playwright** (smoke del front) |

Reglas propias:
- `core/` y `repo/` no pueden importar de `server/` ni de `web/` (se verifica con `eslint-plugin-boundaries` o una regla de importación por tsconfig).
- Prohibido `console.*` en `core/` y `repo/`.
- Prohibido SQL concatenado: todas las consultas usan `prepare()` con parámetros.
- Toda función pública de `core/api.ts` devuelve `Resultado<T>` y tiene prueba.

---

## 10. Estrategia de pruebas y trazabilidad

### 10.1 Niveles

1. **Unitarias** de utilidades (`core/dinero.ts`, `core/fechas.ts`, aritmética de proyección).
2. **De API**: cada caso de uso contra una BD temporal (`:memory:` o archivo de prueba), sin servidor ni front.
3. **De defensa en BD**: pruebas que escriben **SQL directo** (saltándose la API) y verifican que el esquema rechaza la violación. Demuestra la defensa en profundidad (P6).
4. **De propiedades** (fast-check): generar asientos aleatorios válidos y comprobar siempre ΣD=ΣC, A=P+C+U y que *registrar + revertir* deja los saldos como al inicio.
5. **Dataset de referencia ("golden"), en tres capas:**
   - **Núcleo — verificación de reglas:** casos pequeños calculados a mano, ampliados hasta cubrir todos los rubros usados; no se presume que 12–15 cuentas basten para verificar todas las clasificaciones del caso.
   - **Escala — verificación de volumen:** ~50 cuentas y 40+ asientos, con datos complementarios, supuestos, pro-forma I (RNF a plena y a capacidad ociosa), 3 escenarios de sensibilidad y conciliación de retenidas. Se verifica por **invariantes** (ΣD=ΣC, A=P+C+U, `FEO+FEF+FINF = Δcaja`) y de forma cruzada contra la capa núcleo.
   - **Altamira — aceptación académica obligatoria:** reproduce cada renglón y total de ER/BG/flujo 2024 de `General_P3.md` §1; carga exactamente sus 50 cuentas 2025, no un conjunto sintético parecido; verifica clasificación, cierre, razones, proyección y sensibilidad con referencias calculadas independientemente del motor. El BG 2023 es la apertura histórica, sin inventar un ER 2023. Para 2024 se capturan ingresos, costos, gastos y dividendos declarados junto con saldos de balance **antes del cierre**, preservando retenidas iniciales de 2023; cerrar produce el BG 2024 publicado. No se ingresa ese BG ya cerrado y luego se vuelve a sumar la UN 2024.
   - El flujo 2024 debe reproducir FEO **US$734,250**, inversión **−US$330,000**, financiamiento **−US$277,000**, cambio de caja **US$127,250** y FCL **US$227,250**, además del detalle. ER 2024: UN **US$458,250** y UPA presentada **US$2.29**; BG: AT = P + C = **US$6,985,250**. Estos son oráculos de prueba, no resultados codificados en producción.
   - Referencias 2025 calculadas desde las 50 cuentas: balanza **US$20,116,250 por lado**; ventas netas **US$9,311,000**, costo **US$6,271,000**, gasto operativo **US$2,522,000**, UAII **US$518,000**, UAI **US$278,000**, ISR **US$69,500**, UN **US$208,500**; retenidas finales **US$2,101,750**, AT **US$7,793,750**. Flujo: FEO **US$194,500**, inversión **−US$775,000**, financiamiento **US$481,000**, dividendos pagados **US$89,000**, cambio de caja **−US$99,500** y FCL **−US$669,500**. Se contrastan también el detalle y las 13 razones, no solo estos totales.
   - Los SVG generados deben ser **XML bien formado** (se validan con un parser XML, no con un `includes`).
   - Los valores de referencia se guardan **sin redondear** (§7.4) en `tests/golden/esperado/*.json`.
   - **El golden deja 2024 y 2025 cerrados:** así la conciliación de retenidas de F-05 se verifica literalmente y el ER de ambos años se reconstruye desde sus asientos de cierre (§7).
6. **Respaldo/restauración**: respaldar, restaurar, `integrity_check` y `foreign_key_check`.
7. **De contrato HTTP**: cada ruta `/api/v1/*` tiene prueba de esquema Zod (entrada inválida → 400 con código de error del núcleo).
8. **Smoke del front** (Playwright): cargar cada pantalla principal contra el golden y verificar que los importes mostrados coinciden.

### 10.2 Trazabilidad (requisito → mecanismo → prueba)

| Requisito | Mecanismo | Prueba (criterio de aceptación) |
|---|---|---|
| F-01 | Catálogo + `ck_codigo` + derivación de hoja | Cuenta raíz y sus dos subcuentas: la raíz no admite movimientos, las hijas sí |
| F-02 | `asientos` + `asiento_lineas` + `trg_asiento_borrador_ins` | Todo asiento nace como borrador; registrarlo exige cuadre; un asiento insertado ya "registrado" se rechaza |
| F-03 | Mayor por `SUM` sobre líneas registradas | Mayor del golden: total débitos = total créditos y el saldo final coincide con la Balanza |
| F-04 | Cuenta T | La Cuenta T del golden muestra los mismos movimientos y saldo que el Mayor |
| R-01 | `ck_codigo` + validación TS | Rechaza `0000000`, `7000000`, `100000`, `1000000G` y **minúsculas** (no se normalizan: el `GLOB` es sensible a mayúsculas y el núcleo rechaza antes de llegar al esquema); acepta `1000000`, `3D40000` |
| NF-01 | FK compuesta + validación TS | Asiento con cuenta inexistente → `CUENTA_INEXISTENTE`, nada se escribe |
| NF-02 | Triggers de inmutabilidad de código/padre | Cambiar `codigo` o `padre_id` → error; hija con código menor que su hermana → error |
| NF-03 | `estadoCuadre` | Con datos forzados descuadrados, el indicador marca error; en periodo cerrado, `U = 0` y no marca falso descuadre |
| NF-04 | `empresa_id` + FK compuestas | Línea de empresa A apuntando a cuenta de empresa B → rechazo en SQL directo |
| NF-05 | Derivación bajo demanda | Revertir un asiento cambia Mayor, Balanza y Balance sin pasos adicionales |
| NF-06 | Permisos en `core/` | Usuario sin `periodo.cerrar` → `PERMISO` |
| T-01 | Balanza | Total débitos = total créditos sobre el golden |
| T-02 | Triggers de periodo | Registrar en periodo cerrado → `PERIODO_CERRADO`; periodos traslapados → rechazo |
| T-03 | Saldos iniciales y asiento de apertura | La apertura del primer periodo se genera desde `saldos_iniciales` y cuadra; un segundo asiento de apertura (otro periodo) → rechazo; la Balanza del segundo periodo no duplica saldos |
| T-04 | Triggers de registro | Asiento con ΣD≠ΣC → `DESCUADRE`; asiento de una sola línea → rechazo; **asiento insertado ya 'registrado' → rechazo** (nuevo) |
| T-05 | Ajustes y cierre | El cierre deja ingresos y gastos en cero, traslada el resultado a retenidas y cancela dividendos; el ER reconstruido desde el cierre coincide con el calculado antes de cerrar |
| T-06 | Bitácora solo-inserción | `UPDATE`/`DELETE` sobre `bitacora` → error |
| T-07 | Reversión | Reversión invierte exactamente al original; segunda reversión → rechazo |
| T-08 | Triggers de imputabilidad | Asiento en cuenta con hijas → `CUENTA_NO_IMPUTABLE`; saldo inicial en cuenta padre → rechazo (nuevo) |
| T-09 | Exportación | Exportar Balance produce un archivo legible y con los importes del golden |
| T-10 | Fuera de v1 (extensión documentada) | No se implementa. El manual declara que el set mínimo entregado es Balance + Resultados + Flujo, y deja el Estado de Cambios en Patrimonio como extensión |
| T-11 | `analisisHorizontal` | Cada cuenta 2025 vs. 2024, incluso resultados antes de cierre; base cero explicada; variación absoluta y % verificadas |
| T-12 | `analisisVertical` | Cada partida sobre ventas netas o activo total neto, ambos años; al menos dos gráficos entre T-11 y T-12 |
| Gráficos (T-11/T-12, F-13) | `graficoGenerar` | El SVG es **XML bien formado** (validado con un parser XML, no con `includes`) y contiene las series esperadas |
| Respaldo (§4.6) | `respaldoCrear` + `respaldoVerificar` | Tras respaldar y restaurar, `integrity_check` y `foreign_key_check` no reportan nada |
| T-13 | Manual de uso | Máximo 3 páginas; cubre captura, ejecución, escenarios y alertas del caso |
| Entregable académico | Informe ejecutivo | Máximo 6 páginas; diagnóstico de Altamira y recomendaciones sustentados en resultados reproducibles |
| Sustentación | Guion y ensayo | Máximo 10 minutos de exposición y 7 de preguntas; todos pueden cambiar supuestos y explicar resultados en vivo |
| Validación Altamira | Golden real 2023/2024/2025 | Reproduce exactamente los estados 2024 y procesa las 50 cuentas 2025 con datos fuente intactos |
| T-14 | Menú principal | Navegación completa desde el menú |
| R-02 | Estado de Resultados | Utilidad del dataset golden coincide con el cálculo manual |
| F-05 (retenidas) | Conciliación en Balance | `saldo24 + UN25 − dividendos25 = saldo25` sobre el golden con ambos periodos cerrados; con 2025 abierto se muestra la forma pro-forma marcada «sin cerrar»; si se fuerza un valor, la conciliación marca error |
| F-06 (ISR/UPA) | ER con ISR y UPA | UN del golden = UAI × (1 − tasa ISR); UPA = UN ÷ acciones |
| F-07 (FCL) | Flujo indirecto | Cada actividad concuerda con la referencia; caja concilia; FCL = FEO − compras AF − dividendos pagados; en 2024 da US$227,250 |
| F-08 (DuPont/semáforo) | `razones` + `razonesComparativas` | Las 13 fórmulas y benchmarks de §7.3.1 para ambos años, CxC netas, 360 días y saldos finales; DuPont con tolerancia `1e-9`; semáforo y comentarios por categoría |
| F-09 | `sostenibilidad` (§7.5) | VAN, TIR, payback e índice de rentabilidad del plan calculados a mano coinciden; un plan con VAN < 0 devuelve `sostenible = false` |
| F-10 | `intereses` (§7.5) | Interés simple y compuesto de un periodo objetivo no múltiplo coinciden con la fórmula manual; con `r = 1`, tasa verdadera = tasa esperada |
| F-11 | `capturaValidarBalance` / `capturaCargarCuentas` | Balance desbalanceado → alerta visible; corregido → OK; en un periodo posterior, el libro queda exactamente en los saldos capturados y la Balanza coincide |
| F-12 | `proformaGenerar` | Dos RNF y balances (AF 100 % y 0 %); fijos constantes, pérdidas cero, ISR 25 %, caja proporcional; ecuación 4-1 y ajuste exacto de documentos; BG cuadra al centavo |
| F-13 | `sensibilidadCalcular` / `escenariosComparar` / `sensibilidadUnivariable` | Siete variables con valores de §7.2.1, ocho indicadores, tabla y gráfico; RNF histórico/ajustado conciliados; 14 perturbaciones univariables, ranking UN/RNF y dos tornados; actualización en vivo |
| Contrato HTTP | Zod + traducción de `ApiError` | Entrada inválida → 400 con `codigo` del núcleo; error de dominio → código HTTP correcto |
| Empaquetado | SEA | El `.exe` generado arranca, crea el `.db` y sirve la UI sin Node instalado |

---

## 11. Plan de construcción con criterios de salida

| Hito | Contenido | Criterio de salida |
|---|---|---|
| **M0** | Fundaciones: repo Node/TS, `package.json`, `db/migraciones/001_init.sql` completo (con los triggers corregidos), `npm run schema:dump`, `repo.conectar()`, `core/api.ts` mínimo, **servidor HTTP con una ruta y su esquema Zod**, front React vacío, CI verde. **Spike de empaquetado**: `node --build-sea` con `useVfs` sirviendo un `index.html` de prueba | CI verde; la BD se crea con `user_version`; `foreign_keys`=1 verificado; `tsc --strict` sin errores; `schema.sql` no difiere del volcado; la ruta responde 400 con `codigo` ante entrada inválida; **el `.exe` del spike arranca y sirve una página sin Node instalado** |
| **M1 — corte vertical** | Catálogo + R-01 + NF-01/02 + T-08 + **creación del primer periodo** (obligatoria: `asientos.periodo_id` es `NOT NULL`) + **asistente de primer arranque** (`primerArranque`, `empresaConfigurar`, `adminCrear`) + **sesión mínima** (login de un admin; el catálogo de roles llega en M4) + borrador/registro de asiento + Mayor + Balanza, **con pantalla**: **menú principal (T-14)**, catálogo, alta de asiento, Mayor. Golden pequeño | Golden pequeño reproducido de punta a punta **en el navegador**; navegación completa desde el menú; un `.db` nuevo se configura desde cero; pruebas de defensa en BD verdes |
| **M2** | Periodos (fase completa): saldos iniciales, asiento de apertura, ajustes, reversión, cierre y reapertura (T-02/03/05/07) + pantallas de periodo y asiento | Ciclo completo apertura → asientos → cierre sobre el golden; la reapertura revierte el cierre |
| **M3** | Balance comparativo 2024/2025, conciliación de retenidas, ER con ISR y UPA, indicador de descuadre (F-05/06, R-02, NF-03) + **export HTML**; carga real de Altamira | ER/BG 2024 reproducidos exactamente; las 50 cuentas 2025 clasificadas según §5.2.1; cierre y retenidas comprobados; export abre en el navegador |
| **M4** | Usuarios, roles, permisos, login, bitácora (NF-06, T-06) | Matriz de permisos probada; bitácora inmutable |
| **M5** | Flujo indirecto + FCL del caso, captura y pro-forma I con RNF a plena capacidad y ociosa | Flujo 2024 coincide renglón a renglón; flujo 2025 concilia; FCL descuenta dividendos pagados; fijos constantes y ajuste en documentos; ambos balances proyectados cuadran |
| **M6** | Razones financieras: 13 + benchmark editable + DuPont + semáforo + comentario (F-08) | 13 razones + DuPont del golden verificados; semáforo correcto |
| **M7 — Parcial 3** | Siete variables, tres escenarios, ocho indicadores, tabla/gráfico y análisis univariable con tornados; horizontal por cuenta y vertical por partida, ambos años | Valores de §7.2.1 reproducidos; 14 perturbaciones verificadas y variable dominante identificada; **≥5 SVG válidos** (2 de análisis, 1 de escenarios, 2 tornados) |
| **M8** | Exportación (T-09), respaldo/restauración, **herramientas F-09/F-10** (sin BD, paralelizables desde M0) | Restauración probada; casos de §7.5 contra cálculo manual |
| **M9** | **Empaquetado final**: binario único (SEA + VFS) con el build de React real embebido, apertura automática del navegador, página de ayuda | El `.exe` generado arranca, crea el `.db`, sirve la UI completa y funciona sin Node instalado |
| **M10** | Manual de uso, informe ejecutivo, menú y preparación de sustentación; caso Altamira reproducible | Manual ≤3 páginas; informe ≤6 con diagnóstico y recomendaciones; navegación completa; ensayo ≤10 minutos y cambios de supuestos por cualquier integrante |

> El front entra en M1 y el análisis evaluable en M5/M7. Manual e informe se redactan incrementalmente desde M3, no se empiezan al llegar a M10. El calendario debe permitir entregar todo antes del **30 de noviembre de 2026, 18:00**; los hitos no eliminan por sí solos el riesgo de plazo.

Cada hito deja un binario funcional y su conjunto de pruebas en verde antes de continuar.

**Definición de terminado de cada hito:** (1) el binario arranca y la pantalla del hito funciona en el navegador; (2) las pruebas del hito están en verde y **las anteriores siguen verdes**; (3) toda función nueva de `api.ts` tiene su prueba (§9); (4) si el hito cambió el esquema, hay migración y `schema.sql` regenerado.

### 11.1 Entrega y sustentación académica

- **Aplicativo funcional** con menú principal y datos reproducibles de Altamira. No se entrega solo el diseño ni se sustituyen fórmulas por resultados digitados.
- **Manual breve, máximo 3 páginas:** arranque, captura/validaciones, navegación, generación de estados, edición de supuestos y lectura de escenarios/alertas.
- **Informe ejecutivo, máximo 6 páginas:** diagnóstico 2025 frente a 2024 e industria, liquidez/cobranza/inventarios, rentabilidad y endeudamiento, flujo/FCL, necesidad de fondos 2026 y recomendaciones concretas a gerencia. Sus cifras se generan con el aplicativo; no se redactan conclusiones definitivas antes de validar los cálculos.
- **Grupo de 3–4 integrantes:** todos dominan captura, fórmulas y escenarios; ensayo de exposición ≤10 minutos y preguntas ≤7 minutos con cambios de supuestos en vivo. La solución y el informe deben ser propios; aplicaciones idénticas entre grupos reciben cero según el enunciado.
- **Documentación:** lunes 30 de noviembre de 2026 antes de las 18:00. Sustentación del segundo bloque: confirmar con el profesor; el enunciado dice «jueves 3 de noviembre de 2026», fecha incompatible con el calendario. No se corrige la fuente ni se presume una nueva fecha oficial.

---

## 12. Cierre del diseño: decisiones y verificaciones

La v3.2 reemplaza las reglas financieras incompatibles de v3.1 por las de `General_P3.md`. Stack y arquitectura se mantienen. Se puede construir con las decisiones explícitas de este documento, pero **no se declara conformidad total hasta superar la aceptación de Altamira**; las interpretaciones pendientes están identificadas en §12.2.

### 12.1 Decisiones cerradas

| # | Tema | Decisión vigente | Si el profesor dice otra cosa |
|---|---|---|---|
| 1 | **Lenguaje y arquitectura** | TypeScript/Node 24/26 + SQLite embebido (`node:sqlite`) + React; entrega en un ejecutable + `.db` | No aplica: el lenguaje no es requisito del enunciado (confirmado por el equipo) |
| 2 | **Longitud del código (R-01)** | **7 dígitos** hexadecimales. `3D4000` es una errata del enunciado (le falta un dígito); `1000000` es el ejemplo correcto | Cambiar `ck_codigo` ⇒ reconstruir `catalogo_cuentas` (migración) y recalcular el golden |
| 3 | **Mapa dígito → tipo** | `1=A, 2=P, 3=C, 4=I, 5=K(costos), 6=G(gastos)` — el de la v2 | Cambiar `ck_tipo_prefijo` ⇒ reconstruir tabla + golden. **Cotejar con el plan de cuentas del curso antes de M0** |
| 4 | **Catálogo de `rubro`** | Catálogo ampliado de §5.2.1 y mapeo exhaustivo de las 50 cuentas, con `CHECK` alineado | Si ya hay BD creada, ampliar el CHECK exige migración con reconstrucción; antes de M0 se actualiza 001_init.sql |
| 5 | **NF-02** | Inmutabilidad de `codigo`/`padre_id` **y** orden entre hermanas (§5.6) | Quitar la regla 2 = eliminar un trigger |
| 6 | **Corrección de asientos (D-02/T-07)** | Reversión; nunca edición | Cambio localizado en `diario/` |
| 7 | **Saldos negativos (D-03)** | Se presentan tal cual, con advertencia `saldo_anomalo`; no se reclasifican | Cambio de presentación, sin tocar datos |
| 8 | **Moneda y decimales** | **USD (US$)**, centavos enteros, 2 decimales; cobranza con **360 días** | Exigencias explícitas del caso; multimoneda fuera de alcance |
| 9 | **F-09 / F-10 (D-05/D-06)** | Definición provisional de §7.5 (VAN/TIR/payback; tasa efectiva del periodo objetivo) | Módulo aislado: se cambia sin tocar BD ni golden |
| 10 | **Alcance tentativo (T-01…T-14)** | Todos en alcance **salvo T-10**, que queda como extensión documentada | Añadir T-10 = un reporte derivable más; no cambia el modelo |
| 11 | **Marco contable** | Estructura NIIF-consistente; notas y Estado de Cambios fuera de v1 | Si el curso exige notas, se añaden como texto del manual |
| 12 | **Fuera de alcance** | Módulos de CxC/CxP, inventarios, nómina, impuestos, conciliación, presupuestos, centros de costo, multimoneda. Las **cuentas** `clientes`/`inventarios`/`impuestos` sí existen | — |
| 13 | **Ecuación 4-1 (D-07)** | Fórmula explícita de `General_P3.md` §4.1; A/L espontáneos restringidos, fijos constantes y ajuste en documentos | En sensibilidad se transparentan los ajustes de nivel y el coeficiente efectivo (§7.2.1); nunca se cambia caja para ocultarlos |
| 14 | **Semáforo (F-08)** | Tres estados con banda del ±10 % y polaridad por razón (§5.2.2) | Ajustar dos constantes |
| 15 | **Asiento de cierre** | Cierra ingresos, costos y gastos y cancela dividendos contra retenidas; el ER del periodo cerrado se reconstruye desde el cierre (§7) | Cambio localizado en el cierre y en el ER; el resto de reportes no se toca |

### 12.2 Verificaciones que sí conviene hacer (no bloquean)

| Prioridad | Verificación | Dónde | Coste si sale distinto |
|---|---|---|---|
| **Alta** | Mirar el **plan de cuentas del curso**: longitud del código y si costos van en el 5 o en el 6 | 5 minutos con el profesor o el material del curso | Migración + golden. Hacerlo **antes de M0** |
| **Media** | Confirmar el tratamiento docente del RNF al cambiar niveles de cobranza/inventarios; la ecuación en sí ya está fijada | Profesor; mostrar la conciliación histórica/ajustada de §7.2.1 | Ajustar la interpretación de sensibilidad y sus referencias; no alterar la pro-forma base exacta |
| **Media** | Confirmar si la base de sensibilidad debe usar porcentajes redondeados o históricos exactos | §4.1 frente a §5 del enunciado | Por defecto son modos distintos y rotulados: exactos en pro-forma base, tabla publicada en sensibilidad |
| **Media** | Aclarar la nota de rotación de inventarios si el curso espera costo de ventas | Profesor; §3 del enunciado | Por defecto se usa ventas netas literalmente; un cambio autorizado afecta razón 6, inventario objetivo, RNF y referencias |
| **Alta** | Confirmar la fecha de sustentación del segundo bloque | Profesor; datos generales del enunciado | Solo calendario; no se cambia la fecha fuente sin confirmación |
| **Baja** | Definición de "sostenibilidad" y "tasa verdadera" del libro | Ídem | Un módulo aislado (`herramientas/`) y sus pruebas |

Lenguaje, interfaz, empaquetado, persistencia y sesión no se reabren con esta corrección. Las ambigüedades académicas anteriores quedan visibles, no se presentan como requisitos ya confirmados.

**Cerradas además en la v3** (con criterio propio): D-04 (13 razones + benchmark), F-07 (método indirecto, parametrizado en §7.1), dividendos (cuenta `rubro='dividendos'`, §7.4), ISR (supuesto configurable con valor por defecto 25 %), bucket del flujo de efectivo (derivado del `rubro`, §5.2), capital contable y ROE/DuPont unificados (§7.3), política de redondeo (§7.4) y arranque de un `.db` nuevo (§3.2).

---

## 13. Riesgos

| Riesgo | Mitigación |
|---|---|
| Definiciones accesorias D-05/D-06 o interpretaciones de sensibilidad distintas de las adoptadas | Herramientas aisladas (§7.5) y modos de proyección rotulados (§7.2). La ecuación 4-1 ya está dada por el enunciado; cualquier cambio de sensibilidad actualiza sus referencias y no se disfraza como mero redondeo |
| `node:sqlite` en estado *release candidate* | La capa `repo/` es la única que importa el driver; plan B: `better-sqlite3` (binarios precompilados). El API usado (`prepare`, `exec`, `backup`) es estable |
| `useVfs` (SEA) es *early development* y requiere Node ≥ 26.9 | Plan B: servir el build con `sea.getAsset()` por rutas explícitas, o distribuir la carpeta `dist/` junto al ejecutable |
| El binario único pesa ~110 MB | Aceptable; si molesta, entregar también la variante `npm start` |
| SmartScreen bloquea el `.exe` sin firmar | Firmar (opcional) o documentar el aviso; entregar también la variante con Node |
| Desbordamiento o redondeo en dinero | Centavos enteros + `assertMoneda()` + `ERR_OUT_OF_RANGE` de `node:sqlite` + propiedades en pruebas (§2.1) |
| Reglas cambiantes en `CHECK` (no se pueden alterar) | Migraciones con reconstrucción de tabla; reglas inciertas como triggers |
| Triggers difíciles de depurar | Mensajes `RAISE` estandarizados + una prueba por trigger (§10.2) |
| Respaldo corrupto o incompleto bajo WAL | API `sqlite.backup()` + verificación + restauración de prueba [S6] |
| Evasión de roles y de `CHECK` editando el `.db` | Limitación documentada (§5.5, §8); cifrado fuera de v1 |
| El front calcula algo por su cuenta y el golden no lo detecta | Regla: el front no calcula nada contable; todo se formatea con `core/dinero.ts` (§3.3) |
| Crecimiento del esquema | `user_version` + migraciones hacia adelante |
| Equivalencia de `bigint`/`number` al cruzar la frontera JSON | Contrato explícito: centavos como entero, nunca decimal (§3.3) |

---

## 14. Referencias

**Fuente normativa académica**
- `planteamiento/General_P3.md`: caso Altamira, estados 2023/2024, 50 cuentas 2025, 13 benchmarks, pro-forma I, escenarios y entregables. Prevalece sobre los antecedentes y sobre fórmulas genéricas de las fuentes siguientes.

**Node.js**
- [S9] `node:sqlite` (`Database`, `prepare`, `backup`, `enableDefensive`, `setAuthorizer`) — https://nodejs.org/api/sqlite.html
- [S10] Single Executable Applications (`--build-sea`, `useVfs`, `sea.getAsset`) — https://nodejs.org/api/single-executable-applications.html
- `crypto.scrypt` — https://nodejs.org/api/crypto.html

**SQLite y persistencia**
- [S1] Convenciones SQLite (PRAGMAs, STRICT, claves foráneas) — https://www.sqlite.org/pragma.html
- [S2] `PRAGMA user_version` y versionado de esquema — https://www.sqlite.org/pragma.html#pragma_user_version
- [S3] Modo WAL — https://www.sqlite.org/wal.html
- [S4] `PRAGMA foreign_keys` (por conexión) — https://www.sqlite.org/pragma.html#pragma_foreign_keys
- [S5] Transacciones y `BEGIN IMMEDIATE` — https://www.sqlite.org/lang_transaction.html
- [S6] **El bug de "WAL reset"** (affecta 3.7.0–3.51.2; corregido en 3.51.3) — https://www.sqlite.org/wal.html#walreset
- [S12] `CHECK` vs. triggers; `GLOB` no soporta cuantificadores `{n}`; un `CHECK` con expresión `NULL` no viola — https://www.sqlite.org/lang_createtable.html#ckconst · https://www.sqlite.org/lang_expr.html
- Respaldo — https://www.sqlite.org/backup.html · `VACUUM INTO` — https://www.sqlite.org/lang_vacuum.html

**Libros contables de partida doble**
- [S7] Diseño de libro contable inmutable — https://dodopayments.com/blogs/payment-ledger-design
- [S8] Libro mayor: asientos de reversión/corrección, cierre de periodo — https://www.techinterview.org/post/3233469735/lld-ledger-system/ y https://www.techinterview.org/post/3233471081/lld-ledger-service/
- [S10b] Libro de partida doble para ingenieros — https://www.youngju.dev/blog/2026-07-01-double-entry-ledger.en
- [S11] Trampas comunes al construir un libro contable — https://medium.com/slope-stories/solving-the-five-most-common-pitfalls-from-building-a-payments-ledger-0afe1a6eceae

**Desarrollo de interfaces y contratos**
- [S13] SEI CERT API03-C (interfaces consistentes) y API04-C (manejo consistente de errores) — https://wiki.sei.cmu.edu/confluence/spaces/c/pages/87152287/ y https://wiki.sei.cmu.edu/confluence/spaces/c/pages/87152244/
- [S14] SEI CERT C Coding Standard (referencia histórica; los principios se mantienen en TS) — https://abougouffa.github.io/awesome-coding-standards/sei-cert-c-2016.pdf

> Nota sobre las fuentes: [S7], [S8], [S10b] y [S11] son artículos técnicos y guías de la comunidad, no normas. Los puntos críticos (comportamiento de `GLOB`, `PRAGMA`s, versionado, WAL) se citan contra la documentación oficial de SQLite en [S1]–[S6] y [S12].

---

## 15. Control de cambios del documento

| Versión | Fecha | Cambio |
|---|---|---|
| v3.0 | 2026-11-22 | Port del diseño C11 a TypeScript/Node + React; esquema, triggers y reglas de reporte trasladados; superficie de API completada |
| v3.1 | 2026-11-22 | **Cierre del diseño.** §12 pasa de preguntas abiertas a 15 decisiones + 3 verificaciones con coste acotado; se fija la definición de F-09/F-10 (§7.5); se alinean hitos, matriz de trazabilidad y definición de terminado; se cierra el tratamiento del cierre y de los dividendos; se confirma que **no se implementa nada en C** |
| v3.2 | 2026-11-22 | **Corrección contra General_P3.md:** prioridad normativa; USD y 360 días; mapeo de 50 cuentas y contra; ER no operativo; flujo/FCL del caso; pro-forma con fijos constantes, espontáneos restringidos y ajuste en documentos; siete variables, ocho indicadores, escenarios y tornados; distinción de base exacta/sensibilidad; golden real Altamira; manual ≤3 páginas, informe ≤6 y sustentación; ambigüedades explícitas. No cambia el stack ni implementa código |

**Aprobación:** el diseño se considera aprobado cuando el responsable del proyecto lo marca como vigente. A partir de ahí, todo cambio de alcance se registra en esta tabla y, si toca el esquema, exige migración (§4.7).
