/**
 * Módulo 2 — Estado de resultados puro (SPECS/02-estados-financieros.md §1).
 *
 * Calcula el estado de resultados para el año t y t−1 a partir de los saldos
 * ya agregados por rubro (`agregarPorRubro`). No depende de nombres, números ni
 * posiciones de cuentas, ni del balance general o del flujo de efectivo.
 *
 * Líneas (misma fórmula para t y t−1):
 *   ventas brutas (ER-VENTAS) − devoluciones (ER-DEVOL) = ventas netas;
 *   − costo de ventas (Σ ER-COSTO) = utilidad bruta;
 *   − gastos de operación (Σ ER-GOP + ER-ARREND + ER-DEP + ER-AMORT) = UAII;
 *   + ingresos financieros (ER-INGFIN) − intereses (ER-INTERES) − pérdidas
 *   extraordinarias (ER-NOOP) = UAI;
 *   ISR = tasa × UAI (0 si UAI ≤ 0, supuesto S3); utilidad neta = UAI − ISR;
 *   UPA = UN ÷ acciones; dividendos por acción = Σ CAP-DIVDEC ÷ acciones.
 */

import { saldoDeRubro, type RubroCodigo, type SaldoPorAnio } from "./rubros";

/** Parámetros mínimos que requiere el estado de resultados. */
export interface ParametrosEstadoResultados {
  /** Tasa de ISR como fracción (0.25 = 25%). Nula o ausente se trata como 0. */
  readonly tasaIsr: number | null | undefined;
  /** Acciones en circulación del año t. Nulas, ausentes o ≤ 0 anulan UPA/DPA de t. */
  readonly accionesT: number | null | undefined;
  /** Acciones en circulación del año t−1. Nulas, ausentes o ≤ 0 anulan UPA/DPA de t−1. */
  readonly accionesT1: number | null | undefined;
}

/** Líneas del estado de resultados para un año. */
export interface LineaEstadoResultados {
  readonly ventasBrutas: number;
  readonly devoluciones: number;
  readonly ventasNetas: number;
  readonly costoVentas: number;
  readonly utilidadBruta: number;
  readonly gastosOperacion: number;
  readonly utilidadOperacion: number;
  readonly ingresosFinancieros: number;
  readonly gastosIntereses: number;
  readonly perdidasExtraordinarias: number;
  readonly utilidadAntesImpuestos: number;
  readonly isr: number;
  readonly utilidadNeta: number;
  /** Nulo si no hay acciones (denominador 0/ausente). Valor bruto, sin redondear. */
  readonly utilidadPorAccion: number | null;
  /** Nulo si no hay acciones (denominador 0/ausente). Valor bruto, sin redondear. */
  readonly dividendosPorAccion: number | null;
}

export interface EstadoResultados {
  readonly t: LineaEstadoResultados;
  readonly t1: LineaEstadoResultados;
}

/** Rubros que componen los gastos de operación (Σ en el orden del catálogo). */
const RUBROS_GASTOS_OPERACION: readonly RubroCodigo[] = [
  "ER-GOP",
  "ER-ARREND",
  "ER-DEP",
  "ER-AMORT",
];

/** Suma el saldo de un conjunto de rubros para un año dado. */
function sumaRubros(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  codigos: readonly RubroCodigo[],
  anio: "t" | "t1",
): number {
  let total = 0;
  for (const codigo of codigos) {
    total += saldoDeRubro(porRubro, codigo)[anio];
  }
  return total;
}

/** Calcula las líneas de un solo año a partir de los saldos por rubro. */
function calcularAnio(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  anio: "t" | "t1",
  tasaIsr: number,
  acciones: number | null,
): LineaEstadoResultados {
  const ventasBrutas = saldoDeRubro(porRubro, "ER-VENTAS")[anio];
  const devoluciones = saldoDeRubro(porRubro, "ER-DEVOL")[anio];
  const ventasNetas = ventasBrutas - devoluciones;
  const costoVentas = saldoDeRubro(porRubro, "ER-COSTO")[anio];
  const utilidadBruta = ventasNetas - costoVentas;
  const gastosOperacion = sumaRubros(porRubro, RUBROS_GASTOS_OPERACION, anio);
  const utilidadOperacion = utilidadBruta - gastosOperacion;
  const ingresosFinancieros = saldoDeRubro(porRubro, "ER-INGFIN")[anio];
  const gastosIntereses = saldoDeRubro(porRubro, "ER-INTERES")[anio];
  const perdidasExtraordinarias = saldoDeRubro(porRubro, "ER-NOOP")[anio];
  const utilidadAntesImpuestos =
    utilidadOperacion + ingresosFinancieros - gastosIntereses - perdidasExtraordinarias;

  // S3: si la UAI es ≤ 0 no se reconoce impuesto. El ISR se calcula como
  // tasa × UAI sin redondeo: el redondeo a dólares (o centavos) es
  // responsabilidad exclusiva de la capa de presentación.
  const isr = utilidadAntesImpuestos > 0 ? tasaIsr * utilidadAntesImpuestos : 0;
  const utilidadNeta = utilidadAntesImpuestos - isr;

  const conAcciones = acciones !== null && acciones !== undefined && acciones > 0;
  const utilidadPorAccion = conAcciones ? utilidadNeta / acciones : null;
  const dividendosPorAccion = conAcciones
    ? saldoDeRubro(porRubro, "CAP-DIVDEC")[anio] / acciones
    : null;

  return {
    ventasBrutas,
    devoluciones,
    ventasNetas,
    costoVentas,
    utilidadBruta,
    gastosOperacion,
    utilidadOperacion,
    ingresosFinancieros,
    gastosIntereses,
    perdidasExtraordinarias,
    utilidadAntesImpuestos,
    isr,
    utilidadNeta,
    utilidadPorAccion,
    dividendosPorAccion,
  };
}

/**
 * Estado de resultados para t y t−1 a partir de los saldos por rubro.
 *
 * @param porRubro resultado de `agregarPorRubro(...).porRubro`.
 * @param parametros tasa de ISR y acciones en circulación de cada año.
 */
export function calcularEstadoResultados(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  parametros: ParametrosEstadoResultados,
): EstadoResultados {
  const tasaIsr = parametros.tasaIsr ?? 0;
  return {
    t: calcularAnio(porRubro, "t", tasaIsr, parametros.accionesT ?? null),
    t1: calcularAnio(porRubro, "t1", tasaIsr, parametros.accionesT1 ?? null),
  };
}
