# Contabilidad

> **Proyecto académico para la evaluación «Parcial 3».**

Proyecto de sistema contable de partida doble en **TypeScript sobre Node.js**, con persistencia embebida en SQLite e interfaz web (React), para el caso **Industrias Plásticas Altamira, S.A.** Entrega prevista: **un ejecutable + un archivo `.db`**, sin servidor de base de datos ni instalación de runtime.

> **El stack está cerrado: no se implementa nada en C.** El lenguaje no es un requisito del enunciado; el diseño vigente es [`planteamiento/diseno-v3.md`](planteamiento/diseno-v3.md).

## Alcance

- **Libros:** Catálogo de cuentas, Libro Diario, Libro Mayor, Cuentas T.
- **Estados financieros:** Balance General (comparativo), Estado de Resultados (con ISR y utilidad por acción), Flujo de Efectivo (método indirecto y flujo libre), Razones Financieras (13 razones + DuPont + semáforo vs. industria).
- **Análisis:** Horizontal y vertical con gráficos SVG, proyección pro-forma 2026 (% de ventas, RNF) y análisis de sensibilidad con escenarios (pesimista, base, optimista).
- **Captura:** Formulario de cuentas 2024/2025, datos complementarios y supuestos de proyección, con validación de cuadre (Activos = Pasivos + Capital).
- **Herramientas:** Cálculo de sostenibilidad de un plan, Calculadora de intereses.
- **Arquitectura:** hexagonal — núcleo + contrato `core/api.ts` único; la interfaz web es un adaptador intercambiable.
- **Entregables:** aplicativo con menú principal, manual de máximo 3 páginas e informe ejecutivo de máximo 6 páginas, además de la sustentación.

## Estado

**Fase documental:** diseño vigente **v3.2** y **12 specs redactados para revisión y aprobación**. Todavía no se ha implementado la aplicación ni se han ejecutado pruebas de producto. Las verificaciones documentales y numéricas no equivalen a certificar software funcional.

La fuente normativa es `General_P3.md`; el diseño concreta la arquitectura y los specs definen contratos, pantallas, reglas y pruebas de aceptación. Los antecedentes no prevalecen sobre el enunciado del parcial.

| Documento | Contenido |
|---|---|
| [`General_P3.md`](planteamiento/General_P3.md) | **Enunciado normativo**, datos Altamira y entregables |
| [`diseno-v3.md`](planteamiento/diseno-v3.md) | **Diseño vigente v3.2** (TypeScript/Node + SQLite + React) |
| [`specs/README.md`](planteamiento/specs/README.md) | **Índice de los 12 specs**, dependencias, cobertura y decisiones propuestas |
| [`requisitos.md`](planteamiento/requisitos.md) | Requisitos funcionales y no funcionales de origen; consultar prioridades del diseño/specs |
| [`validacion-requisitos.md`](planteamiento/validacion-requisitos.md) | Antecedente de validación contra práctica contable |
| [`diseno-c--v2.md`](planteamiento/diseno-c--v2.md) | Diseño anterior (C11 + SQLite), **superado**; se conserva por trazabilidad |
| [`diseno-c.md`](planteamiento/diseno-c.md) | Diseño v1 (C11), **superado**; se conserva por trazabilidad |

**Reglas del caso:** USD, ISR 25 %, cobranza con 360 días, 50 cuentas 2025, reproducción exacta de 2024 y RNF financiado con documentos por pagar. Los specs separan pro-forma base exacta de sensibilidad y conservan visibles las interpretaciones académicas pendientes.

**Por aprobar antes de implementar:** las precisiones C-01…C-09 del índice de specs, incluidos contratos asíncronos, sesiones por petición y cierres activos. No se han incorporado silenciosamente al diseño v3.2.

> **Limpieza pendiente (no bloquea):** recuperar el `Requisitos.txt` original, antecedente volcado en `requisitos.md`. Esto no sustituye la autoridad de `General_P3.md`.

## Seguimiento del desarrollo

Rama documental: **`dev/specs-v3.2`**. Cada spec tiene una tarea en GitHub, con alcance, dependencias y criterios de terminado: **issues #2–#13**. Los enlaces individuales están en el [índice de specs](planteamiento/specs/README.md#9-seguimiento-en-github).

Las issues están creadas; su asociación al tablero de GitHub Projects está pendiente de habilitar el permiso `project` del token de `gh`. No se consideran tareas implementadas por existir en el seguimiento.

## Próximos pasos

1. Revisar y aprobar los 12 specs y sus precisiones, y sincronizar el diseño con lo aprobado.
2. Elaborar planes de implementación con archivos, pruebas y comandos, siguiendo las dependencias y M0…M10 del índice.
3. Construir M0 y verificar temprano persistencia, HTTP y empaquetado; después avanzar por cortes funcionales con interfaz desde M1.
4. Validar Altamira, exportaciones y restauración, y completar manual/informe antes de la entrega.
