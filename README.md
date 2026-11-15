# Contabilidad

> **Proyecto académico para la evaluación «Parcial 3».**

Sistema contable de partida doble escrito en C (C11), con persistencia embebida en SQLite (un paquete: binario + archivo `.db`, sin servidor).

## Alcance

- **Libros:** Catálogo de cuentas, Libro Diario, Libro Mayor, Cuentas T.
- **Estados financieros:** Balance General (comparativo), Estado de Resultados (con ISR y utilidad por acción), Flujo de Efectivo (método indirecto y flujo libre), Razones Financieras (13 razones + DuPont + semáforo vs. industria).
- **Análisis:** Horizontal y vertical con gráficos SVG, proyección pro-forma 2026 (% de ventas, RNF) y análisis de sensibilidad con escenarios (pesimista, base, optimista).
- **Captura:** Formulario de cuentas 2024/2025, datos complementarios y supuestos de proyección, con validación de cuadre (Activos = Pasivos + Capital).
- **Herramientas:** Cálculo de sostenibilidad de un plan, Calculadora de intereses.
- **Arquitectura:** hexagonal — núcleo + contrato `api/` único; interfaces CLI / TUI / GUI intercambiables.
- **Entregables:** aplicativo con menú principal y manual breve de uso.

## Estado

Fase de planeación: requisitos y diseño definidos en [`planteamiento/`](planteamiento/).

| Documento | Contenido |
|---|---|
| [`requisitos.md`](planteamiento/requisitos.md) | Requisitos funcionales y no funcionales |
| [`validacion-requisitos.md`](planteamiento/validacion-requisitos.md) | Validación vs. práctica contable estándar |
| [`diseno-c--v2.md`](planteamiento/diseno-c--v2.md) | Documento de diseño (versión vigente) |

**Decisiones cerradas:** D-04 (las 13 razones financieras con fórmulas y promedio de industria) y F-07 (método indirecto de flujo de efectivo).

## Próximos pasos

1. Resolver D-05, D-06 y confirmar la ecuación 4-1 del RNF con el libro de texto.
2. Esqueleto del proyecto: Makefile, SQLite amalgamación, `schema.sql`, `api.h`.
3. Iterar por hitos según el plan de construcción del diseño (incluye captura, proyección y sensibilidad).
