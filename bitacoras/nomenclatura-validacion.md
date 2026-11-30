# Bitácora nomenclatura — "Validación" en vez de "VA"

## Hecho
- Sustituida la sigla por la palabra completa en toda la interfaz: `nombreValidacion(id)` (`src/web/nombre-validacion.ts`) devuelve "Validación N" para los ids de la serie, "Validación (ZZ-4)" para un id ajeno y "Validación sin identificador" para id vacío.
- Aplicado en el panel lateral, el banner de descuadre, el bloque de ISR (5.2), el control de cuadre (5.3), la nota de productos y las claves desconocidas (5.8), incluidos los `aria-label`.
- Pulido de copy: la Validación 9 no duplica la palabra ("Validación 9 · Cifras del periodo anterior"); en prosa el sustantivo va en minúscula; la nota de 5.3 dice "sin resultado de la validación".

## Decisiones
- Los ids internos `"VA-1".."VA-9"` son el contrato con el backend y no cambian: `src/api/**` y `src/domain/**` los siguen usando y `/api/empresas/:id/resultados` los devuelve tal cual.
- La sigla se mantiene en `SPECS/` y `AGENTS.md`: allí es nomenclatura técnica, no texto de pantalla.

## Verificación
Chrome headless (CDP, 1366×768): 0 apariciones de "VA" en el HTML de 4 pantallas. Exportaciones: 0 ocurrencias en html, csv, txt y svg (antes 15); `/resultados` conserva los 15 ids. `typecheck` 0 · `build:web` 0 · suite 928 pruebas / 5574 expect() / 60 archivos, 0 fallos.

## Siguiente
Commit y revisión del usuario.
