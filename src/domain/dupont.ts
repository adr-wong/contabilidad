/**
 * Módulo 5 (continuación) — Du Pont puro (SPECS/03-razones-y-dupont.md §4).
 *
 * Descompone el ROE en margen × rotación × apalancamiento reutilizando las
 * razones ya calculadas por `calcularRazones` (margen de utilidad, rotación de
 * activos totales, deudas/activos y ROE directo). No recalcula ningún saldo:
 * consume únicamente el resultado de `razones.ts`.
 *
 * Reglas (spec 03 §4):
 * - Margen = UN ÷ VN; rotación = VN ÷ AT; ROA = margen × rotación.
 * - Multiplicador de apalancamiento = 1 ÷ (1 − D/A); ROE = ROA ÷ (1 − D/A).
 * - Control: el ROE de Du Pont debe igualar al ROE directo (razón 3).
 * - Cualquier denominador 0 (o capital contable no positivo) produce `null`
 *   (N/D), nunca Infinity ni NaN.
 */

import type { Razones } from "./razones";

/** Du Pont de un solo año. */
export interface DupontAnual {
  /** Margen de utilidad (UN ÷ VN). Nulo si VN = 0. */
  readonly margen: number | null;
  /** Rotación de activos totales (VN ÷ AT). Nulo si AT = 0. */
  readonly rotacionActivos: number | null;
  /** ROA = margen × rotación. Nulo si alguno de los dos es N/D. */
  readonly roa: number | null;
  /** Deudas a activos totales (D/A). Nulo si AT = 0. */
  readonly deudasActivos: number | null;
  /** Participación del capital sobre activos = 1 − D/A; conserva cero y negativos. */
  readonly participacionCapital: number | null;
  /** Multiplicador de apalancamiento = 1 ÷ (1 − D/A). Nulo si N/D o D/A ≥ 1. */
  readonly multiplicador: number | null;
  /** ROE de Du Pont = ROA ÷ (1 − D/A). Nulo si N/D o capital contable no positivo. */
  readonly roe: number | null;
  /** ROE directo (razón 3). */
  readonly roeDirecto: number | null;
  /** `true` si el ROE de Du Pont coincide con el ROE directo (dentro de tolerancia). */
  readonly coincide: boolean;
}

export interface DuPont {
  readonly t: DupontAnual;
  readonly t1: DupontAnual;
}

/** Tolerancia relativa para el control ROE Du Pont == ROE directo. */
const EPSILON = 1e-9;

function casiIguales(a: number, b: number): boolean {
  const escala = Math.max(1, Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= EPSILON * escala;
}

function calcularAnio(razones: Razones, anio: "t" | "t1"): DupontAnual {
  const margen = razones.porCodigo.margenUtilidad[anio].valor;
  const rotacionActivos = razones.porCodigo.rotacionActivosTotales[anio].valor;
  const deudasActivos = razones.porCodigo.deudasActivos[anio].valor;
  const roeDirecto = razones.porCodigo.roe[anio].valor;

  const roa = margen !== null && rotacionActivos !== null ? margen * rotacionActivos : null;

  // Participación del capital sobre los activos = 1 − D/A. 0 (o negativa)
  // significa capital contable no positivo: no hay apalancamiento definido.
  const patrimonio = deudasActivos !== null ? 1 - deudasActivos : null;

  let multiplicador: number | null = null;
  let roe: number | null = null;
  if (patrimonio !== null && patrimonio > 0) {
    multiplicador = 1 / patrimonio;
    if (roa !== null) roe = roa / patrimonio;
  }

  const coincide = roe !== null && roeDirecto !== null && casiIguales(roe, roeDirecto);

  return {
    margen,
    rotacionActivos,
    roa,
    deudasActivos,
    participacionCapital: patrimonio,
    multiplicador,
    roe,
    roeDirecto,
    coincide,
  };
}

/**
 * Du Pont para t y t−1 a partir de las razones ya calculadas.
 *
 * @param razones resultado de `calcularRazones` (mismo juego de datos).
 */
export function calcularDuPont(razones: Razones): DuPont {
  return { t: calcularAnio(razones, "t"), t1: calcularAnio(razones, "t1") };
}
