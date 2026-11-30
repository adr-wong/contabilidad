# Bitácora DESING-2 — paleta visible y rejilla de columnas

## Hecho
- Paleta de `DESING.md` visible: barra `top-nav-on-dark` (`--surface-dark` #0a0b0d con texto `--on-dark`), nav lateral en banda `--surface-soft` con el ítem activo en `--primary` #0052ff, encabezados de tabla en `--surface-strong`, tarjetas e indicadores sobre `--surface-soft`, acentos primarios en las tarjetas de acceso.
- Rejilla de 5.5 y 5.6: `table-layout: fixed` con anchos explícitos (22/19/9/9/9/10/10/12 % y 16/15/15/14/8/11/11/10 %).
- Cabeceras de texto alineadas con su contenido mediante la clase `texto` (29 en 9 tablas).

## Decisiones
- Causa raíz del descuadre: la regla de densidad aplicaba `display: inline` a `.reporte-tabla .numero`, y una celda `inline` sale de la rejilla, así que cabecera y cuerpo medían columnas distintas. Ahora las celdas conservan `display: table-cell`.
- Contraste en la barra oscura: `--semantic-down` da 3.66:1 sobre #0a0b0d, así que el estado de cuadre usa pastilla `--canvas` con textos semánticos oscurecidos.
- "Variación" de 5.3 no se marca como texto: cabecera y celdas ya están a la derecha.

## Verificación
Chrome headless (CDP, 1366×768): en `.hv-tabla` y `.razones-tabla` la cabecera y el cuerpo comparten la misma rejilla exacta (celdas `table-cell`). Colores: barra #0a0b0d, nav #f7f7f7, activo #0052ff, thead #eef0f3. `typecheck` 0 · `build:web` 0 · suite 915 pruebas, 0 fallos. Base SQLite íntegra.

## Siguiente
Commit y validación en proyector.
