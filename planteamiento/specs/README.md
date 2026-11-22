# Specs de desarrollo — Altamira

**Versión:** 1.0 · **Fecha:** 2026-11-22 · **Estado:** redactados para revisión y aprobación; no implementados.

## 1. Propósito y autoridad

Convertir el [diseño v3.2](../diseno-v3.md) en doce contratos funcionales/técnicos construibles. Fuente normativa: [General_P3.md](../General_P3.md). Los [requisitos históricos](../requisitos.md) complementan, pero no sustituyen, el caso del parcial. En contradicciones prevalece General_P3; no se altera el enunciado para acomodar el software.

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
| [08 Proyección](08-proyeccion-rnf.md) | ER/BG 2026 y RNF base exacto | 05–06 |
| [09 Sensibilidad](09-sensibilidad-escenarios.md) | Escenarios, políticas y análisis univariable | 07–08 |
| [10 Herramientas](10-herramientas-independientes.md) | VAN/TIR e intereses, sin libro | Tipos de 01 |
| [11 Exportación y respaldos](11-exportacion-respaldos.md) | Archivos, impresión y recuperación | 01–02 y reportes disponibles |
| [12 Entrega](12-entrega-aceptacion.md) | Integración, empaquetado, aceptación y documentos | Todos |

No existe un módulo web con fórmulas propias: cada spec describe conjuntamente núcleo, contrato HTTP y pantalla. Los tipos comunes pertenecen a 01; cada DTO específico pertenece al spec que lo produce. Gráficos financieros: 07/09; transporte/descarga: 11; ejecución empaquetada: 12.

## 3. Orden y correspondencia con hitos

| Hito del diseño | Specs utilizados / entrega verificable |
|---|---|
| M0 | 01 y spike mínimo de 12: conexión, migración, HTTP y ejecutable |
| M1 | Sesión/empresa de 02 + 03 + parte de 04: catálogo, asiento, Mayor/Balanza y menú |
| M2 | Completar 04: apertura, ajustes, reversión y ciclos de cierre/reapertura |
| M3 | 05 + ER/BG de 06 + HTML de 11: caso real y retenidas |
| M4 | Completar 02: administración y bitácora |
| M5 | Completar captura 05, flujo/FCL de 06 y proyección 08 |
| M6 | Razones de 07 |
| M7 | Análisis de 07 y sensibilidad 09 |
| M8 | 10 y completar 11 |
| M9 | Empaquetado de 12 |
| M10 | Aceptación y documentos de 12, redactados incrementalmente desde M3 |

Los specs no obligan a terminar toda la administración de usuarios antes del corte M1: primero se entrega bootstrap/login/admin mínimo. Las dependencias son de comportamiento, no una secuencia que retrase los ocho módulos evaluados.

## 4. Matriz de cobertura

| Requisito | Spec propietario |
|---|---|
| General, módulo 1; F-11; NF-03 captura | 05 |
| General, módulos 2–4; F-05/06/07; R-02 | 06 |
| General, módulos 5–6; F-08; T-11/12 | 07 |
| General, módulo 7; F-12 | 08 |
| General, módulo 8 y §5; F-13 | 09 |
| F-01; R-01; NF-01/02; T-08 | 03 y defensas 04 |
| F-02/03/04; NF-05; T-01/02/03/04/05/07 | 04 |
| NF-04 y calidad/datos numéricos | 01 |
| NF-06; T-06 | 02 |
| F-09/10 | 10 |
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
| C-07 | Datos complementarios/supuestos por periodo base y modo; parámetros de ejercicio explícitos | Evita sobrescribir histórico o mezclar base exacta y sensibilidad; refina tablas/DTO abreviados del diseño, 05/09 |
| C-08 | DTO comparativo de razones agregado y exportación de todos los reportes académicos | Concreta DuPont/comentarios y amplía ReporteId para comparativos/proyecciones; 07/11 |
| C-09 | Transición terminal explícita a periodo histórico `referencia` | Permite cargar BG 2023 sin inventar ER/cierre vacío y cerrar 2024 con antecedente válido; API/guardas en 04 |

Estas precisiones no cambian TypeScript/Node + SQLite + React ni las fórmulas normativas. El estado «para aprobación» permite revisarlas antes de convertirlas en código.

## 6. Interpretaciones académicas visibles

| ID | Decisión vigente en los specs | Confirmación pendiente / impacto |
|---|---|---|
| A-01 | USD, ISR 25 %, cobranza 360 días, saldos finales y CxC netas | Requisitos explícitos, no provisionales |
| A-02 | Rotación de inventario = ventas netas / inventario | Nota literal de General §3; una aclaración docente afectaría 07–09 y referencias |
| A-03 | Base exacta de §4.1 separada de base redondeada de §5 | Confirmar solo si el profesor exige una única base; 08/09 |
| A-04 | RNF histórico más ajustes de políticas en sensibilidad, ambos visibles | Interpretación docente pendiente; coeficiente efectivo no se presenta como saldo histórico; 09 |
| A-05 | Códigos de siete caracteres y mapa 1=A, 2=P, 3=C, 4=I, 5=K, 6=G | Confirmar catálogo del curso antes de migración inicial; 03 |
| A-06 | Herramientas accesorias según definición provisional del diseño | No condicionan estados Altamira; 10 |
| A-07 | Entrega 2026-11-30 antes de 18:00 | Confirmar sustentación del segundo bloque; fecha fuente contradictoria, 12 |

Pro-forma II, notas NIIF completas, módulos operativos de inventarios/CxC/CxP, nómina y multimoneda no se añaden por inferencia.

## 7. Lista de control de redacción

- [x] Doce specs y un índice, sin código de producto.
- [x] Propietario único por contrato y dependencias entre módulos.
- [x] Reglas, entradas/salidas, pantallas y aceptación con resultados concretos.
- [x] Datos fuente y decisiones pendientes separados de resultados calculados.
- [x] Revisión de construcción y consistencia documental cerrada; se concretaron referencia histórica, alcance de supuestos, altas asíncronas, destino de retenidas, fecha de reversión y exportaciones comparativas.
- [ ] Aprobación del responsable, incluidas C-01…C-09.
- [ ] Planes de implementación posteriores; no se redactan ni ejecutan en esta etapa.

## 8. Verificación documental realizada

Se comprobaron los 13 archivos, numeración 01–12, enlaces locales, cierre de bloques Markdown y secciones de contratos/pantallas/aceptación. Las tablas de sensibilidad y RNF exacto se cotejaron mediante 25 comparaciones numéricas independientes, leyendo las 50 filas fuente de General_P3. La revisión de construcción no dejó preguntas importantes fuera de las propuestas/ambigüedades ya registradas. Esta evidencia verifica documentos y oráculos, **no pruebas de una aplicación todavía no implementada**.

## 9. Seguimiento en GitHub

Rama documental: `dev/specs-v3.2`. Una issue por spec, con dependencias y lista de aceptación. Crear una tarea no aprueba automáticamente las precisiones C-01…C-09 ni significa que su implementación esté terminada.

| Spec | Tarea |
|---|---|
| 01 Fundaciones | [#2](https://github.com/adr-wong/contabilidad/issues/2) |
| 02 Arranque y seguridad | [#3](https://github.com/adr-wong/contabilidad/issues/3) |
| 03 Catálogo | [#4](https://github.com/adr-wong/contabilidad/issues/4) |
| 04 Diario y periodos | [#5](https://github.com/adr-wong/contabilidad/issues/5) |
| 05 Captura Altamira | [#6](https://github.com/adr-wong/contabilidad/issues/6) |
| 06 Estados históricos | [#7](https://github.com/adr-wong/contabilidad/issues/7) |
| 07 Razones y análisis | [#8](https://github.com/adr-wong/contabilidad/issues/8) |
| 08 Proyección | [#9](https://github.com/adr-wong/contabilidad/issues/9) |
| 09 Sensibilidad | [#10](https://github.com/adr-wong/contabilidad/issues/10) |
| 10 Herramientas | [#11](https://github.com/adr-wong/contabilidad/issues/11) |
| 11 Exportación y respaldos | [#12](https://github.com/adr-wong/contabilidad/issues/12) |
| 12 Entrega | [#13](https://github.com/adr-wong/contabilidad/issues/13) |

**Tablero:** asociación pendiente por falta del permiso `project` en el token de GitHub CLI. Tras autorizarlo, añadir estas issues al proyecto existente del repositorio; no crear un tablero nuevo sin confirmar su necesidad.
