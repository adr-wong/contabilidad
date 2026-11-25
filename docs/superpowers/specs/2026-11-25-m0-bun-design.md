# M0 — Base técnica Altamira

Diseño aprobado por el responsable en la conversación del 2026-11-25, junto con la instrucción de seguir los specs y gestionar sus issues.

## Intención y alcance
Construir una base local ejecutable y reproducible antes de implementar contabilidad. M0 corresponde parcialmente a SPEC-01 (#2) y al spike de SPEC-12 (#13); no completa ninguno de esos issues.

## Arquitectura y alternativas
Un paquete Bun, frontend React/Vite y backend Bun.serve; SQLite por bun:sqlite, CRUD/esquema/migraciones con Drizzle ORM/Kit, validación Zod. Se descartan monorepo y framework HTTP adicional por no aportar valor al corte mínimo. Node/SEA queda sustituido por la instrucción explícita del responsable: Bun y bun build --compile. No cambia el alcance financiero de General_P3_V2.

`src/core`, `src/db`, `src/server`, `src/shared`, `src/web`, `drizzle`, `tests` y `scripts` separan responsabilidades. No hay fórmulas financieras en React. Un proceso local, interfaz 127.0.0.1, recursos frontend embebidos sin CDN y base escribible fuera del ejecutable.

## Entregable
TypeScript strict, dependencias exactas y bun.lock; apertura SQLite, migraciones versionadas y guardas de identidad/versión; GET /api/v1/sistema; pantalla mínima que consulta estado real; compilación y ejecución Windows del binario con prueba de persistencia, recursos embebidos y migración sin depender del directorio del proyecto.

## Límites
No inventar usuarios, catálogo, asientos ni reportes para demostrar M0. No E2E pesada ni herramientas de pruebas distintas de bun:test. Los specs restantes se implementan por cortes posteriores; SPEC-10 es opcional. No cerrar #2 o #13 hasta completar todos sus criterios.

## Decisiones delegadas al constructor
Versiones exactas compatibles, estructura interna de scripts y solución de inclusión de assets/migraciones se verifican ejecutando, no suponiendo soporte. Cambios a contratos funcionales requieren revisión del coordinador.
