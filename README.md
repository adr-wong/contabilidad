# Altamira — arranque y sesión

Prototipo técnico local con configuración inicial de empresa y administrador, inicio y cierre de sesión y panel inicial web. Todavía no implementa contabilidad ni catálogo y no completa SPEC-01, SPEC-02 ni SPEC-12.

Requiere Bun 1.4.4 para desarrollo: `bun install --frozen-lockfile`, `bun run dev`. Vite sirve la interfaz y reenvía la API al servidor local en el puerto 3210. Para validar: `bun run typecheck`, `bun test`, `bun run build`, `bun run package`, `bun run smoke:package`. `bun run db:generate` genera migraciones Drizzle Kit.

`src/server/assets.ts` contiene recursos generados y no se versiona; `dev`, `typecheck` y `package` lo generan automáticamente.

En Windows, `build/altamira.exe --db "C:\ruta con espacios\datos.db" --port 0` inicia el ejecutable autónomo y muestra la URL local. `--port 0` selecciona puerto libre; por defecto es 3210. Si se omite `--db`, los datos se guardan en `~/.altamira/altamira.db`, nunca en el directorio actual. El frontend y la migración están embebidos; los datos quedan fuera del binario. Ctrl+C detiene el servidor.

Las tablas de aplicación son STRICT y el esquema actual es v2. El historial interno `__drizzle_migrations` es STRICT y el runner valida los metadatos de Drizzle en una transacción. La actualización de v1 a v2 crea previamente un respaldo consistente que incluye WAL; las migraciones posteriores requieren su propio diseño. No se garantiza exclusión de múltiples instancias sobre el mismo archivo. El binario Windows se probó en M0, no tras este corte.

## Contexto y documentación normativa

Proyecto académico de contabilidad de partida doble para **Industrias Plásticas Altamira, S.A.**, evaluación «Parcial 3». La fuente vigente es [General_P3_V2](planteamiento/General_P3_V2.md): capítulos 2 y 3, siete módulos. Los [12 specs](planteamiento/specs/README.md) fijan contratos, dependencias y aceptación; el [diseño v3.2](planteamiento/diseno-v3.md) y los [requisitos originales](planteamiento/requisitos.md) solo complementan lo compatible. Las referencias anteriores a Node/SEA quedan sustituidas por Bun según instrucción del responsable del 2026-11-25.

**Alcance previsto, todavía no implementado:** catálogo, diario, mayor/cuentas T, balanza y periodos; captura Altamira 2024/2025; estados históricos, flujo indirecto/libre, 13 razones y DuPont, análisis horizontal/vertical con dos gráficos; siete bloques de indicadores complementarios, cambios de entradas con vista previa, administración avanzada de usuarios y auditoría, y exportación HTML/CSV/TXT/SVG con respaldo/restauración de usuario. SPEC-10 es una extensión opcional. Proyección/RNF/sensibilidad no pertenece al parcial V2.

**Reglas del caso:** USD, ISR 25 %, cobranza de 360 días, 50 cuentas de 2025 y reproducción exacta de 2024. P/U es nulo sin cotización por ejercicio; no se inventa precio de mercado ni contrapartidas automáticas ante un descuadre. React no implementa fórmulas financieras.

**Entrega final:** ejecutable local con base externa, manual de máximo 3 páginas, informe de máximo 6 con respuestas a las siete preguntas normativas y sustentación. Un smoke técnico no acredita esa entrega ni un entorno limpio sin runtime.

## Seguimiento y siguientes cortes

Ver [progreso y evidencia](docs/progress.md), [plan M0](docs/superpowers/plans/2026-11-25-m0-bun.md) e [issues por spec](planteamiento/specs/README.md#9-seguimiento-en-github). Se cerrarán solo con sus criterios completos. M1 continúa con catálogo y diario/libros, conforme al orden M0–M10 del índice. Los documentos históricos se conservan; no representan alcance vigente.
