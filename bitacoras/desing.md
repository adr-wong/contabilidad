# Bitácora DESING — sistema de diseño aplicado al frontend

## Hecho
- `src/web/styles.css` reescrito con los tokens de `DESING.md` en `:root`: color, tipografía, espaciado 4px, radios y una sombra (`--shadow-soft`, solo hover); CTA en píldora, inputs radio 12px, tarjetas radio 24px, tablas con encabezado `--surface-soft`, banner plano, semáforos solo texto, badges en pastilla.
- Markup aditivo (`boton-*`, `badge`, `cifra`, `numero`) en menú, panel VA, Du Pont, indicadores y tablas; ajustes de 5.1 preservados.

## Decisiones
- Sin @import/CDN/fuentes externas: stacks del sistema (Inter/JetBrains Mono).
- Accesible: `--semantic-up/down` no llegan a 4.5:1 → se añaden `--semantic-up-text`, `--semantic-down-text`, `--warning-text` y `--muted` a `#616875`.
- Sin pérdida de selectores (278 previos, 402 en total); años quemados eliminados (fórmulas Du Pont y `ROE` derivan de `anioT`).

## Verificación
- `typecheck` 0 · `build:web` 0 · suite 915 pruebas / 5455 expect() / 59 archivos, 0 fallos (incluye `tests/web-diseno.test.tsx`). Auditoría: 0 hex previos, 0 recursos externos, 0 años quemados. Base sin modificar.
- Bug de scroll infinito hacia arriba: `.barra` usaba `min-height: var(--altura-cabecera)`, variable medida sobre esa cabecera → realimentación (20.000→84.000 px en 10 s). Fix: `min-height: 64px`. Verificado con Chrome headless (CDP, 1366×768): cabecera 205,5 px y `scrollHeight` estables.

## Siguiente
Validación visual en proyector y commit.
