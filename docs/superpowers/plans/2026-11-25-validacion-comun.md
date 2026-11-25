# Validación común — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar el corte mínimo Id/Rango de SPEC-01 para reutilización en los módulos funcionales.
**Architecture:** Esquemas Zod compartidos, sin dependencia de React/BD; conservar validadores de fecha/centavos existentes. No calcula contabilidad en frontend.
**Tech Stack:** TypeScript strict, Zod, bun:test.
**Spec:** planteamiento/specs/01-fundaciones-contratos.md §2/§4 y aprobación del responsable para seguir los specs y comenzar tareas pequeñas.

## Global Constraints
- Id es entero seguro positivo; no coerción desde string ni aceptación de 0/negativos/fracciones.
- Rango es `{ desde: Fecha, hasta: Fecha }`, inclusivo, desde ≤ hasta; fechas canónicas existentes, sin campos desconocidos.
- No permisos, usuarios, SQL ni aritmética monetaria en esta tarea; no completar ni cerrar #2 por este corte.
- Tareas pequeñas primero DeepSeek; si falla por límite, Luna; tareas complejas Terra. Sin commit mientras falte identidad Git, sin push.

## Review Focus
- Límite superior de Id → aceptar MAX_SAFE_INTEGER, rechazar el siguiente.
- Fechas imposibles/no canónicas → rechazo por el validador existente.
- Rango invertido → error asociado a `hasta`; fechas iguales válidas.
- Propiedades desconocidas → rechazo, no eliminación silenciosa.
- Tipos incorrectos/null/valores no finitos → rechazo, no coerción.

### Task 1: esquemas Id y Rango

**Files:** Modify src/shared/validation.ts; tests/validation.test.ts. No tocar otros archivos de producto.
**Interfaces:** exportar `id`, `rango` y tipos `Id`, `Fecha`, `Centavos`, `Rango` inferidos con Zod. Mantener `fecha`/`centavos` y sus contratos actuales.

- [x] Añadir tests de Id (1/MAX_SAFE_INTEGER válidos; 0, -1, 1.5, unsafe, NaN, Infinity, '1', null inválidos), y Rango (mismo día/orden correcto válidos; invertido, campos extra, ausencia de campo, fecha imposible y fecha no canónica inválidos).
- [x] Ejecutar bun test tests/validation.test.ts y guardar RED antes de implementar: el reporte de Luna documenta export `id` ausente (fallo de módulo, no fallo conductual).
- [x] Implementar id entero seguro positivo y rango cerrado usando fecha; refinamiento desde ≤ hasta con path ['hasta']. Inferir los tipos exportados, sin duplicar tipos manualmente.
- [x] Ejecutar bun test y bun run typecheck; coordinador confirmó 15 pass/137 aserciones y tipos/build PASS.
- [x] Revisión acotada por coordinador/Luna: cumplimiento funcional y calidad aprobados, sin defectos; documentado avance de SPEC-01 mediante gh.
- [x] Corte incluido en el commit funcional de fundaciones y arranque web; identidad configurada solo en este repositorio con los datos del responsable.
