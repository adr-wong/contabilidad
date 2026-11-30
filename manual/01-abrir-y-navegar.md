# 1. Cómo abrir y navegar

## Abrir

- **Entrega (sin instalar nada raro):** ejecutar `dist/analisis-financiero`
  (`.exe` en Windows), generado con `bun run build`. Crea su base
  `data/analisis-financiero.sqlite` junto al ejecutable. Funciona sin internet.
- **Desde el código:** `bun install` (una vez) y después `bun run start`.
  Abrir `http://127.0.0.1:3000`. En desarrollo: `bun run dev`.
- Puerto distinto con la variable `PORT`; base en otra ruta con `DATABASE_PATH`.
- El aplicativo es autocontenido: sin CDN, sin fuentes ni iconos externos.

## Navegar

- **Barra superior fija:** nombre de la empresa · "2025 vs. 2024" · selector de
  empresa · indicador de cuadre (`✓ Balance cuadra` o `✗ Descuadre de US$ X`).
- **Menú lateral** con las 10 pantallas: Menú, Captura, Estado de resultados,
  Balance general, Flujo de efectivo, Razones y Du Pont, Horizontal/vertical,
  Indicadores complementarios, Prueba de validación t−1, Antes vs. después.
- **Menú principal:** 4 tarjetas de resumen con ⓘ (fórmula al pasar el cursor),
  accesos rápidos, acciones de datos y el bloque *Datos del grupo*
  (Grupo e Integrantes; se guardan solo en ese navegador).
- Pensado para 1366×768 y 1920×1080 (proyector). Las tablas anchas usan
  scroll horizontal propio.
- *Verificado:* 1366×768 en navegador. *Pendiente:* 1920×1080 y el proyector real.
