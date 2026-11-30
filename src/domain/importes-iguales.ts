/** Criterio proporcional común para conciliaciones con residuo IEEE 754. */
const TOLERANCIA_IMPORTES = 1e-12;

/** `true` si la diferencia es ≤ 1e-12 × máx(1, |a|, |b|). */
export function importesIguales(a: number, b: number): boolean {
  const escala = Math.max(Math.abs(a), Math.abs(b), 1);
  return Math.abs(a - b) <= TOLERANCIA_IMPORTES * escala;
}
