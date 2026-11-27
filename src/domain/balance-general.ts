/**
 * Módulo 3 — Balance general comparativo y conciliación de utilidades
 * retenidas (SPECS/02-estados-financieros.md §2 y SPECS/01-captura-y-mapeo.md §5).
 *
 * Calcula el balance para los años t, t−1 y t−2 a partir de los saldos ya
 * agregados por rubro (`agregarPorRubro`) y del estado de resultados ya
 * calculado. No depende de nombres, números ni posiciones de cuentas.
 *
 * Cierre contable (solo en t, spec 01 §5):
 *   utilidades retenidas t = CAP-UR(t) + utilidad neta(t) − CAP-DIVDEC(t).
 * En t−1 y t−2 el balance usa el saldo almacenado de `CAP-UR` tal cual (es el
 * saldo final ya cerrado de esos ejercicios); no se rehace el cierre.
 *
 * Supuesto S2 (solo en t): el ISR por pagar del balance se ajusta con la
 * diferencia entre el ISR calculado (tasa × UAI) y el rubro `ER-ISR` de la
 * balanza, para que el balance siga cuadrado cuando cambia una cuenta de
 * resultados. t−1 y t−2 no se ajustan.
 *
 * Los descuadres no son bloqueantes: se reportan en `diferencia`
 * (activos − pasivos y capital) sin lanzar excepciones (VA-2/VA-3/VA-4).
 */

import { saldoDeRubro, type RubroCodigo, type SaldoPorAnio } from "./rubros";
import type { EstadoResultados } from "./estado-resultados";

/** Balance de un solo año (t, t−1 o t−2). */
export interface BalanceAnual {
  // Activos circulantes
  readonly caja: number;
  readonly valoresNegociables: number;
  readonly cuentasPorCobrarNetas: number;
  readonly inventarios: number;
  readonly otrosActivosCirculantes: number;
  readonly activosCirculantes: number;
  // Activos fijos
  readonly activosFijosBrutos: number;
  readonly depreciacionAcumulada: number;
  readonly activosFijosNetos: number;
  // Otros activos
  readonly intangiblesBrutos: number;
  readonly amortizacionAcumulada: number;
  readonly inversionesLargoPlazo: number;
  readonly otrosActivosNoCirculantes: number;
  readonly otrosActivos: number;
  readonly totalActivos: number;
  // Pasivos circulantes
  readonly cuentasPorPagar: number;
  readonly documentosPorPagar: number;
  readonly gastosAcumulados: number;
  /** Con ajuste S2 solo en t; en t−1/t−2 es el saldo almacenado. */
  readonly isrPorPagar: number;
  readonly porcionCorrienteDeudaLP: number;
  readonly dividendosPorPagar: number;
  readonly otrosPasivosCirculantes: number;
  readonly pasivosCirculantes: number;
  // Pasivos a largo plazo
  readonly deudaLargoPlazo: number;
  readonly otrosPasivosLargoPlazo: number;
  readonly pasivosLargoPlazo: number;
  readonly totalPasivos: number;
  // Capital contable
  readonly capitalSocial: number;
  /** Cerrada solo en t; saldo almacenado en t−1/t−2. */
  readonly utilidadesRetenidas: number;
  readonly totalCapital: number;
  readonly totalPasivosYCapital: number;
  /** totalActivos − totalPasivosYCapital (VA-2/VA-3/VA-4). */
  readonly diferencia: number;
}

export interface BalanceGeneral {
  readonly t: BalanceAnual;
  readonly t1: BalanceAnual;
  readonly t2: BalanceAnual;
}

/** Una fila de la conciliación de utilidades retenidas (t o t−1). */
export interface ConciliacionUR {
  readonly saldoInicial: number;
  readonly utilidadNeta: number;
  readonly dividendosDeclarados: number;
  readonly saldoFinalCalculado: number;
  readonly saldoEnBalance: number;
  /** saldoFinalCalculado − saldoEnBalance; 0 con datos consistentes. */
  readonly diferencia: number;
}

export interface ConciliacionUtilidadesRetenidas {
  readonly t: ConciliacionUR;
  readonly t1: ConciliacionUR;
}

type Anio = "t" | "t1" | "t2";

/** Calcula el balance de un solo año. */
function calcularAnio(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  anio: Anio,
  estadoResultados: EstadoResultados,
): BalanceAnual {
  const r = (codigo: RubroCodigo): number => saldoDeRubro(porRubro, codigo)[anio];

  const caja = r("AC-CAJA");
  const valoresNegociables = r("AC-VALNEG");
  const cuentasPorCobrarNetas = r("AC-CXC") - r("AC-ESTIM");
  const inventarios = r("AC-INV");
  const otrosActivosCirculantes = r("AC-OTROS");
  const activosCirculantes =
    caja + valoresNegociables + cuentasPorCobrarNetas + inventarios + otrosActivosCirculantes;

  const activosFijosBrutos = r("AF-BRUTO");
  const depreciacionAcumulada = r("AF-DEPACUM");
  const activosFijosNetos = activosFijosBrutos - depreciacionAcumulada;

  const intangiblesBrutos = r("OA-INTANG");
  const amortizacionAcumulada = r("OA-AMORTACUM");
  const inversionesLargoPlazo = r("OA-INVLP");
  const otrosActivosNoCirculantes = r("OA-OTROS");
  const otrosActivos =
    intangiblesBrutos - amortizacionAcumulada + inversionesLargoPlazo + otrosActivosNoCirculantes;

  const totalActivos = activosCirculantes + activosFijosNetos + otrosActivos;

  const cuentasPorPagar = r("PC-CXP");
  const documentosPorPagar = r("PC-DOCS");
  const gastosAcumulados = r("PC-GASTACUM");
  // S2: solo en t, la diferencia entre el ISR calculado y el de la balanza se
  // lleva a "ISR por pagar" para mantener cuadrado el balance.
  let isrPorPagar = r("PC-ISR");
  if (anio === "t") {
    isrPorPagar += estadoResultados.t.isr - r("ER-ISR");
  }
  const porcionCorrienteDeudaLP = r("PC-PORCLP");
  const dividendosPorPagar = r("PC-DIVPAGAR");
  const otrosPasivosCirculantes = r("PC-OTROS");
  const pasivosCirculantes =
    cuentasPorPagar +
    documentosPorPagar +
    gastosAcumulados +
    isrPorPagar +
    porcionCorrienteDeudaLP +
    dividendosPorPagar +
    otrosPasivosCirculantes;

  const deudaLargoPlazo = r("PLP-DEUDA");
  const otrosPasivosLargoPlazo = r("PLP-OTROS");
  const pasivosLargoPlazo = deudaLargoPlazo + otrosPasivosLargoPlazo;
  const totalPasivos = pasivosCirculantes + pasivosLargoPlazo;

  const capitalSocial = r("CAP-SOCIAL");
  // Cierre solo en t: en t−1 y t−2 el saldo de CAP-UR ya es el final.
  const utilidadesRetenidas =
    anio === "t"
      ? r("CAP-UR") + estadoResultados.t.utilidadNeta - r("CAP-DIVDEC")
      : r("CAP-UR");
  const totalCapital = capitalSocial + utilidadesRetenidas;

  const totalPasivosYCapital = totalPasivos + totalCapital;
  const diferencia = totalActivos - totalPasivosYCapital;

  return {
    caja,
    valoresNegociables,
    cuentasPorCobrarNetas,
    inventarios,
    otrosActivosCirculantes,
    activosCirculantes,
    activosFijosBrutos,
    depreciacionAcumulada,
    activosFijosNetos,
    intangiblesBrutos,
    amortizacionAcumulada,
    inversionesLargoPlazo,
    otrosActivosNoCirculantes,
    otrosActivos,
    totalActivos,
    cuentasPorPagar,
    documentosPorPagar,
    gastosAcumulados,
    isrPorPagar,
    porcionCorrienteDeudaLP,
    dividendosPorPagar,
    otrosPasivosCirculantes,
    pasivosCirculantes,
    deudaLargoPlazo,
    otrosPasivosLargoPlazo,
    pasivosLargoPlazo,
    totalPasivos,
    capitalSocial,
    utilidadesRetenidas,
    totalCapital,
    totalPasivosYCapital,
    diferencia,
  };
}

/**
 * Balance general comparativo (t, t−1 y t−2) a partir de los saldos por rubro
 * y del estado de resultados ya calculado.
 *
 * @param porRubro resultado de `agregarPorRubro(...).porRubro`.
 * @param estadoResultados estado de resultados del mismo juego de datos (se
 *   usan utilidad neta t/t−1 e ISR calculado t para el cierre y S2).
 */
export function calcularBalanceGeneral(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  estadoResultados: EstadoResultados,
): BalanceGeneral {
  return {
    t: calcularAnio(porRubro, "t", estadoResultados),
    t1: calcularAnio(porRubro, "t1", estadoResultados),
    t2: calcularAnio(porRubro, "t2", estadoResultados),
  };
}

/**
 * Conciliación de utilidades retenidas (spec 02 §2), con una fila por año:
 *
 * - t:  saldo inicial = CAP-UR(t), utilidad neta t, dividendos CAP-DIVDEC(t);
 *       el saldo final calculado coincide por definición con el que se usa en
 *       el balance (cierre de t), por lo que la diferencia es 0.
 * - t−1: saldo inicial = CAP-UR(t2), utilidad neta t−1, dividendos
 *       CAP-DIVDEC(t1); se compara contra el saldo en balance CAP-UR(t1).
 */
export function conciliarUtilidadesRetenidas(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  estadoResultados: EstadoResultados,
): ConciliacionUtilidadesRetenidas {
  const capUr = saldoDeRubro(porRubro, "CAP-UR");
  const divDec = saldoDeRubro(porRubro, "CAP-DIVDEC");

  const tSaldoInicial = capUr.t;
  const tSaldoFinal = tSaldoInicial + estadoResultados.t.utilidadNeta - divDec.t;

  const t1SaldoInicial = capUr.t2;
  const t1SaldoFinal =
    t1SaldoInicial + estadoResultados.t1.utilidadNeta - divDec.t1;

  return {
    t: {
      saldoInicial: tSaldoInicial,
      utilidadNeta: estadoResultados.t.utilidadNeta,
      dividendosDeclarados: divDec.t,
      saldoFinalCalculado: tSaldoFinal,
      saldoEnBalance: tSaldoFinal,
      diferencia: 0,
    },
    t1: {
      saldoInicial: t1SaldoInicial,
      utilidadNeta: estadoResultados.t1.utilidadNeta,
      dividendosDeclarados: divDec.t1,
      saldoFinalCalculado: t1SaldoFinal,
      saldoEnBalance: capUr.t1,
      diferencia: t1SaldoFinal - capUr.t1,
    },
  };
}
