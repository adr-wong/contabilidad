/**
 * Nombre visible de una validación.
 *
 * El identificador interno (`"VA-3"`) es el **contrato con el backend**: se
 * sigue usando tal cual para buscar, comparar y persistir datos. Lo que se
 * pinta en pantalla es la palabra completa: "Validación 3", nunca la sigla.
 *
 * Robustez ante identificadores fuera del contrato:
 *
 * - `VA-<n>` → "Validación <n>" (la serie normal del backend).
 * - Otra forma (por ejemplo `"ZZ-4"`) → "Validación (ZZ-4)": el paréntesis
 *   avisa de que no es un número de la serie y no se inventa una etiqueta.
 * - Identificador vacío → "Validación sin identificador".
 */

/** Prefijo interno de los identificadores de validación. */
const PREFIJO = "VA-";

/**
 * Etiqueta visible de una validación a partir de su identificador.
 *
 * @example
 * nombreValidacion("VA-3"); // "Validación 3"
 * nombreValidacion("ZZ-4"); // "Validación (ZZ-4)"
 * nombreValidacion(""); // "Validación sin identificador"
 */
export function nombreValidacion(id: string): string {
  const limpio = id.trim();
  if (limpio.length === 0) return "Validación sin identificador";
  if (limpio.startsWith(PREFIJO)) {
    const resto = limpio.slice(PREFIJO.length);
    return resto.length > 0 ? `Validación ${resto}` : "Validación sin identificador";
  }
  return `Validación (${limpio})`;
}
