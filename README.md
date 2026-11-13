# Contabilidad

Sistema contable de partida doble escrito en C (C11), con persistencia embebida en SQLite (un paquete: binario + archivo `.db`, sin servidor).

## Alcance

- **Libros:** Catálogo de cuentas, Libro Diario, Libro Mayor, Cuentas T.
- **Estados financieros:** Balance General, Estado de Resultados, Flujo de Efectivo, Razones Financieras.
- **Herramientas:** Cálculo de sostenibilidad de un plan, Calculadora de intereses.
- **Arquitectura:** hexagonal — núcleo + contrato `api/` único; interfaces CLI / TUI / GUI intercambiables.

## Estado

Fase de planeación: requisitos y diseño definidos en [`planteamiento/`](planteamiento/).

| Documento | Contenido |
|---|---|
| [`requisitos.md`](planteamiento/requisitos.md) | Requisitos funcionales y no funcionales |
| [`validacion-requisitos.md`](planteamiento/validacion-requisitos.md) | Validación vs. práctica contable estándar |
| [`diseno-c--v2.md`](planteamiento/diseno-c--v2.md) | Documento de diseño (versión vigente) |

## Próximos pasos

1. Cerrar decisiones abiertas (D-04…D-06, DT-01…DT-07).
2. Esqueleto del proyecto: Makefile, SQLite amalgamación, `schema.sql`, `api.h`.
3. Iterar por hitos según el plan de construcción del diseño.
