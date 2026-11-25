# Specs de desarrollo — Altamira

**Versión:** 1.2 · **Fecha:** 2026-11-25 · **Estado:** aprobados para iniciar desarrollo por el responsable; implementación en curso, sin aceptación integral.

**Decisión técnica posterior (2026-11-25):** por instrucción explícita del responsable, el runtime y empaquetado vigentes son Bun (`Bun.serve`, `bun:sqlite`, `bun build --compile`), con Drizzle ORM/Kit y Zod, React/Vite/Recharts, TypeScript estricto y `bun.lock`. Las menciones anteriores a Node/SEA/npm son antecedentes sustituidos, no alternativas implementables. Solo `bun:test` para pruebas unitarias y API esenciales; no se exige construir suites E2E pesadas. Se mantienen contratos financieros, integridad y verificaciones directas de persistencia/empaquetado. Plan inicial: [M0 Bun](../../docs/superpowers/plans/2026-11-25-m0-bun.md).

## 1. Propósito y autoridad

Concretar **[General_P3_V2.md](../General_P3_V2.md)** en doce contratos funcionales/técnicos construibles. Esta es la fuente normativa vigente: capítulos **2 y 3**, **siete módulos** y siete preguntas de análisis. [General_P3.md](../General_P3.md) es histórico. El [diseño v3.2](../diseno-v3.md) conserva arquitectura/modelo compatibles, pero sus disposiciones de capítulo 4, proyección/RNF/sensibilidad quedan superadas por V2. Los [requisitos históricos](../requisitos.md) complementan, no reintroducen automáticamente alcance retirado.

Estos archivos especifican comportamiento, contratos y aceptación; **no son planes de implementación ni evidencia de pruebas ejecutadas**. Las tablas de resultados son oráculos para pruebas futuras, nunca respuestas codificadas en producción. La aprobación de estos specs no implica autorizar programación automáticamente.

**Enfoque acordado:** doce documentos por módulos funcionales más este índice. Un documento monolítico dificultaría revisar contratos y responsabilidades; usar solo un documento por hito repetiría reglas que se desarrollan en varios hitos. Se conserva la correspondencia M0–M10 sin convertir los specs en listas de tareas de programación.

## 2. Inventario y responsabilidad

| Spec | Responsabilidad exclusiva | Dependencias |
|---|---|---|
| [01 Fundaciones](01-fundaciones-contratos.md) | Persistencia, tipos, HTTP, errores, reglas transversales | Ninguna |
| [02 Arranque y seguridad](02-arranque-seguridad.md) | Empresa, usuarios, roles, sesión y auditoría | 01 |
| [03 Catálogo](03-catalogo-cuentas.md) | Cuentas, jerarquía y clasificación | 01, sesión mínima 02 |
| [04 Diario y periodos](04-diario-libros-periodos.md) | Libro fuente, ciclos contables y libros derivados | 01–03 |
| [05 Captura Altamira](05-captura-altamira.md) | Entrada y conciliación del caso real | 01–04 |
| [06 Estados históricos](06-estados-financieros.md) | ER, BG, flujo y FCL | 03–05 |
| [07 Razones y análisis](07-razones-analisis.md) | Razones, DuPont, horizontal/vertical y sus SVG | 06 |
| [08 Indicadores complementarios](08-indicadores-complementarios.md) | Siete bloques a–g: escudo, gastos netos ISR, por acción/P-U, productos, UN/FEO, puente ROE y crédito | 05–07 |
| [09 Variaciones de entradas](09-variaciones-entrada.md) | Copias temporales, predicción y recálculo de cambios en vivo; alertas sin alterar el libro | 05–08 |
| [10 Herramientas](10-herramientas-independientes.md) | Extensión previa de VAN/TIR e intereses, no requisito del parcial V2 | Tipos de 01 |
| [11 Exportación y respaldos](11-exportacion-respaldos.md) | Archivos, impresión y recuperación | 01–02 y reportes disponibles |
| [12 Entrega](12-entrega-aceptacion.md) | Integración, empaquetado, aceptación, respuestas de §4 y documentos | 01–09, 11; 10 solo si se entrega la extensión |

No existe un módulo web con fórmulas propias: cada spec describe conjuntamente núcleo, contrato HTTP y pantalla. Los tipos comunes pertenecen a 01; cada DTO específico pertenece al spec que lo produce. Dos gráficos obligatorios: 07; indicadores nuevos: 08; transporte/descarga: 11; ejecución empaquetada: 12. 09 soporta las reglas de sustentación, no constituye un octavo módulo académico.

**Histórico no implementable en V2:** [08 proyección v1](archivo/08-proyeccion-rnf-v1.md) y [09 sensibilidad v1](archivo/09-sensibilidad-escenarios-v1.md). Se archivan, no se pierden ni se mezclan sus pruebas/rutas con la aceptación vigente.

## 3. Orden y correspondencia con hitos

| Hito actualizado para V2 | Specs utilizados / entrega verificable |
|---|---|
| M0 | 01 y spike mínimo de 12: conexión, migración, HTTP y ejecutable |
| M1 | Sesión/empresa de 02 + 03 + parte de 04: catálogo, asiento, Mayor/Balanza y menú |
| M2 | Completar 04: apertura, ajustes, reversión y ciclos de cierre/reapertura |
| M3 | 05 + ER/BG de 06 + HTML de 11: caso real y retenidas |
| M4 | Completar 02: administración y bitácora |
| M5 | Completar captura/datos por ejercicio 05 y flujo/FCL de 06 |
| M6 | Razones de 07 |
| M7 | Análisis de 07, indicadores complementarios 08 y variaciones de entrada 09 |
| M8 | Completar 11; 10 solo como extensión sin retrasar el parcial |
| M9 | Empaquetado de 12 |
| M10 | Aceptación y documentos de 12, redactados incrementalmente desde M3 |

Los specs no obligan a terminar toda la administración de usuarios antes del corte M1: primero se entrega bootstrap/login/admin mínimo. Las dependencias son de comportamiento, no una secuencia que retrase los **siete módulos evaluados**. La tabla sustituye las tareas de capítulo 4 de M5/M7 del diseño anterior.

## 4. Matriz de cobertura

| Requisito | Spec propietario |
|---|---|
| General_P3_V2 módulo 1; captura y NF-03 | 05 |
| General_P3_V2 módulos 2–4; F-05/06/07; R-02 | 06 |
| General_P3_V2 módulos 5–6; F-08; T-11/12 | 07 |
| General_P3_V2 módulo 7 a–g | 08, datos de 05 |
| Regla de cambios de entradas y explicación antes de calcular | 09 y ensayo de 12 |
| General_P3_V2 §4, preguntas 1–7 e informe | Matriz pregunta/evidencia de 12 |
| F-12/F-13 antiguos, capítulo 4 | Retirados; archivos históricos, no obligaciones activas |
| F-01; R-01; NF-01/02; T-08 | 03 y defensas 04 |
| F-02/03/04; NF-05; T-01/02/03/04/05/07 | 04 |
| NF-04 y calidad/datos numéricos | 01 |
| NF-06; T-06 | 02 |
| F-09/10 previos, fuera del parcial V2 | 10 como extensión identificada |
| T-09; respaldo/restauración | 11 |
| T-13/14; aplicativo, manual, informe y sustentación | 12 |
| T-10 | Extensión excluida, documentada en 12 |

## 5. Precisiones respecto a v3.2, para aprobación conjunta

No se incorporan silenciosamente a `diseno-v3.md`. Antes de programar, sincronizar el diseño con las decisiones de specs que el responsable apruebe:

| ID | Precisión propuesta | Motivo y contrato propietario |
|---|---|---|
| C-01 | `Promise<Resultado<T>>` para login, altas admin/usuario y respaldo; consultas y escrituras contables síncronas | Scrypt se calcula antes de la transacción y sus condiciones se revalidan dentro; 01/02/11 |
| C-02 | DTO JSON versionado por `/api/v1`, sin `tam: byteSize` | JSON no es una estructura binaria de ABI C; no existe tamaño estable por DTO TypeScript. Retirar `tam` al aprobar, no inventarle semántica; 01 |
| C-03 | Un cierre **activo** por periodo y múltiples ciclos históricos; cuenta retenidas explícita y fecha opcional en reversión normal | El índice perpetuo impide recerrar; no elegir cuenta/fecha arbitrarias. ER usa cierre activo; 04 |
| C-04 | Identidad de sesión por petición, no un usuario mutable global de proceso | Evita que dos navegadores compartan identidad accidentalmente; 01/02 |
| C-05 | DDL y API reales comprobados en M0 contra la versión fijada de Node | Los fragmentos de diseño no sustituyen comprobar nombres/opciones del driver, transacciones y SEA; 01/12 |
| C-06 | Previsualización explícita de captura y guardia de revisión al aplicarla | Validar solo el libro persistido no valida entradas aún no aplicadas; `capturaPrevisualizar` y `versionLibro`, 05 |
| C-07 | Datos complementarios por ejercicio y cotización opcional; se retira persistencia de supuestos 2026 | Evita sobrescribir 2024 al editar 2025 y permite P/U sin inventar precio; 05/08 |
| C-08 | DTO comparativo de razones e indicadores complementarios exportables | Concreta DuPont/comentarios y ReporteId vigente; 07/08/11 |
| C-09 | Transición terminal explícita a periodo histórico `referencia` | Permite cargar BG 2023 sin inventar ER/cierre vacío y cerrar 2024 con antecedente válido; API/guardas en 04 |
| C-10 | Métodos explícitos para a–g, puente ROE por sustitución encadenada y precio de mercado nullable | V2 añade cálculos y una cotización no suministrada; no se confunde valor nominal con mercado; 08 |
| C-11 | Evaluación temporal, sin contrapartidas ni propagación entre años automáticas; override analítico permitido al lector, persistencia protegida | V2 pide cambios en vivo sin anular integridad; continuidad 2024→2025 explícita, ajustes relacionados voluntarios y permisos separados; 09 |

Estas precisiones no cambian TypeScript/Node + SQLite + React ni las fórmulas normativas. El estado «para aprobación» permite revisarlas antes de convertirlas en código.

## 6. Interpretaciones académicas visibles

| ID | Decisión vigente en los specs | Confirmación pendiente / impacto |
|---|---|---|
| A-01 | USD, ISR 25 %, cobranza 360 días, saldos finales y CxC netas | Requisitos explícitos, no provisionales |
| A-02 | Rotación de inventario = ventas netas / inventario | Nota literal de V2 §3; una aclaración afectaría 07 y comparativos de 09 |
| A-03 / A-04 | Retiradas las interpretaciones de RNF y bases de sensibilidad | Eran exclusivas de General_P3 v1; no bloquean la entrega V2 |
| A-05 | Códigos de siete caracteres y mapa 1=A, 2=P, 3=C, 4=I, 5=K, 6=G | Confirmar catálogo del curso antes de migración inicial; 03 |
| A-06 | Herramientas accesorias según definición provisional del diseño | No condicionan estados Altamira; 10 |
| A-07 | Entrega 2026-11-30 antes de 18:00 | Confirmar sustentación del segundo bloque; fecha fuente contradictoria, 12 |
| A-08 | P/U null hasta aportar cotización por ejercicio; fórmula y entrada disponibles | El enunciado no da precio de mercado; no completar con nominal/libros |
| A-09 | Puente ROE con orden margen → rotación → deuda; análisis fiscal manteniendo capital de trabajo | Decisiones metodológicas explícitas en 08; identificar su alcance, no atribuirlas al profesor |

Ninguna pro-forma, RNF, sensibilidad de crecimiento, tres escenarios ni tornado forman parte del parcial V2. Notas NIIF completas, módulos operativos de inventarios/CxC/CxP, nómina y multimoneda tampoco se añaden por inferencia. Cambios en vivo de cuentas históricas sí son obligatorios como soporte de sustentación.

## 7. Lista de control de redacción

- [x] Doce specs activos y un índice, dos specs antiguos archivados, sin código de producto.
- [x] Propietario único por contrato y dependencias entre módulos.
- [x] Reglas, entradas/salidas, pantallas y aceptación con resultados concretos.
- [x] Datos fuente y decisiones pendientes separados de resultados calculados.
- [x] Revisión de construcción, coherencia de V2 y nuevas referencias numéricas cerrada; continuidad entre años y permisos de overrides temporales explícitos.
- [x] Aprobación del responsable para seguir los specs e iniciar desarrollo (2026-11-25), con sustitución técnica Bun indicada arriba; no constituye aceptación de la aplicación ni confirmación académica de A-05/A-07.
- [x] Plan inicial M0 redactado; los cortes siguientes tendrán sus propios planes según avance.

## 8. Verificación documental realizada

La verificación v1 cotejó 25 valores de proyección/sensibilidad; queda como antecedente, no como evidencia de V2. El 2026-11-24 se comprobaron **12 specs activos + índice, 2 archivos históricos preservados, 34 enlaces locales, siete bloques a–g y siete preguntas del informe**. Se verificaron **46 resultados numéricos** de indicadores y cambios de entradas, incluidos cierre del puente ROE y continuidad. Se compararon las **50 cuentas 2025 y 84 filas financieras 2024** entre V1/V2: sus cifras no cambian; diferencias de escape Markdown no son cambios de valores. Revisión de construcción sin preguntas importantes pendientes fuera de decisiones ya registradas. Esto verifica documentos y oráculos, **no una aplicación todavía no implementada**.

## 9. Seguimiento en GitHub

Rama documental: `dev/specs-v3.2`. **Seguimiento actualizado el 2026-11-24:** las 12 issues #2–#13 ya reflejan General_P3_V2 y los specs v1.1, con dependencias y criterios de aceptación revisados. #9/#10 sustituyen sus alcances anteriores; #11 es extensión opcional y no bloquea la aceptación. Todas siguen abiertas, sin declarar implementación completada ni aprobación automática de C-01…C-11.

Adaptación documental publicada en `115bb67`. La [issue de revisión #1](https://github.com/adr-wong/contabilidad/issues/1#issuecomment-7152377707) recibió una nota con norma/contratos vigentes, preservando la descripción histórica de su autor.

| Spec | Tarea |
|---|---|
| 01 Fundaciones | [#2](https://github.com/adr-wong/contabilidad/issues/2) |
| 02 Arranque y seguridad | [#3](https://github.com/adr-wong/contabilidad/issues/3) |
| 03 Catálogo | [#4](https://github.com/adr-wong/contabilidad/issues/4) |
| 04 Diario y periodos | [#5](https://github.com/adr-wong/contabilidad/issues/5) |
| 05 Captura Altamira | [#6](https://github.com/adr-wong/contabilidad/issues/6) |
| 06 Estados históricos | [#7](https://github.com/adr-wong/contabilidad/issues/7) |
| 07 Razones y análisis | [#8](https://github.com/adr-wong/contabilidad/issues/8) |
| 08 Indicadores complementarios | [#9 actualizado a V2](https://github.com/adr-wong/contabilidad/issues/9) |
| 09 Variaciones de entrada | [#10 actualizado a V2](https://github.com/adr-wong/contabilidad/issues/10) |
| 10 Herramientas, extensión opcional | [#11 fuera del parcial V2](https://github.com/adr-wong/contabilidad/issues/11) |
| 11 Exportación y respaldos | [#12](https://github.com/adr-wong/contabilidad/issues/12) |
| 12 Entrega | [#13](https://github.com/adr-wong/contabilidad/issues/13) |

**Tablero:** asociación pendiente por falta del permiso `project` en el token de GitHub CLI. Tras autorizarlo, añadir estas issues al proyecto existente del repositorio; no crear un tablero nuevo sin confirmar su necesidad.

## 10. Cambios de alcance v1.1

2026-11-24: General_P3_V2 reemplaza la norma; las 50 cuentas 2025 no cambian. Se conservan captura, ER/BG/flujo, razones y análisis. Se retiran capítulo 4 y sus datos/rutas/pruebas activas, se archivan los contratos antiguos 08/09 y se sustituyen por indicadores a–g y evaluación de cambios. Se añaden cotización opcional y productos por ejercicio, descomposición ROE/UN-FEO, exportación y aceptación nuevas, y matriz de las siete preguntas del informe. No se altera el stack. Por solicitud posterior del responsable se publica la documentación y se actualizan las issues (§9); esto no autoriza ni certifica la implementación.
