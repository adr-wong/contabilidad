/**
 * Módulo 4 — Flujo de efectivo, método indirecto, conciliación de caja y
 * flujo de efectivo libre (SPECS/02-estados-financieros.md §3).
 *
 * Calcula el flujo de t (balance t vs. t−1) y t−1 (balance t−1 vs. t−2)
 * sumando por rubro (catálogo del spec 01 §3), a partir de los saldos ya
 * agregados (`agregarPorRubro`) y del estado de resultados ya calculado.
 * No depende de nombres, números ni posiciones de cuentas.
 *
 * Reutiliza el balance calculado por `calcularBalanceGeneral`, de modo que el
 * "ISR por pagar" de t ya incorpora el ajuste del supuesto S2; así el flujo
 * concilia con el cambio de caja incluso cuando se modifica una cuenta de
 * resultados (CA-2.3). Los descuadres se reportan en `diferencia` sin lanzar
 * excepciones: son no bloqueantes (VA-2/VA-3/VA-4).
 *
 * Convención de signos: cada línea de operación/inversión/financiamiento
 * almacena su aporte con signo (negativo = salida, positivo = entrada); la
 * suma de las líneas de una sección es el flujo neto de esa sección.
 */

import { saldoDeRubro, type RubroCodigo, type SaldoPorAnio } from "./rubros";
import type { EstadoResultados } from "./estado-resultados";
import { calcularBalanceGeneral, type BalanceAnual } from "./balance-general";
import { importesIguales } from "./importes-iguales";

/** Criterio común para la conciliación entre flujo neto y cambio en caja. */
export function conciliacionDeEfectivoCumple(
  variacionNeta: number,
  cambioCaja: number,
): boolean {
  return importesIguales(variacionNeta, cambioCaja);
}

/** Flujo de efectivo de un solo año (t o t−1). */
export interface FlujoEfectivoAnual {
  // Operación
  readonly utilidadNeta: number;
  readonly depreciacion: number;
  readonly amortizacion: number;
  /** −(CxC netas₁ − CxC netas₀). */
  readonly deltaCuentasPorCobrarNetas: number;
  /** −(Inventarios₁ − Inventarios₀). */
  readonly deltaInventarios: number;
  /** −(Otros activos circulantes₁ − Otros activos circulantes₀). */
  readonly deltaOtrosActivosCirculantes: number;
  /** +(CxP proveedores₁ − CxP proveedores₀). */
  readonly deltaCuentasPorPagar: number;
  /** +(Gastos acumulados₁ − Gastos acumulados₀). */
  readonly deltaGastosAcumulados: number;
  /** +(ISR por pagar₁ − ISR por pagar₀), con ajuste S2 en t. */
  readonly deltaIsrPorPagar: number;
  /** +(Otros pasivos circulantes₁ − Otros pasivos circulantes₀). */
  readonly deltaOtrosPasivosCirculantes: number;
  readonly flujoOperacion: number;
  // Inversión
  /** −(AF bruto₁ − AF bruto₀). */
  readonly compraActivosFijos: number;
  /** −(Intangibles brutos₁ − Intangibles brutos₀). */
  readonly compraIntangibles: number;
  /** −(Valores negociables₁ − Valores negociables₀). */
  readonly variacionValoresNegociables: number;
  /** −(Inversiones LP₁ − Inversiones LP₀). */
  readonly variacionInversionesLargoPlazo: number;
  /** −(Otros activos no circulantes₁ − Otros activos no circulantes₀). */
  readonly variacionOtrosActivosNoCirculantes: number;
  /**
   * Baja/venta de activos (S14): (Δ dep. acum. − gasto por depreciación) +
   * (Δ amort. acum. − gasto por amortización). 0 cuando no hubo bajas.
   */
  readonly ajusteBajas: number;
  readonly flujoInversion: number;
  // Financiamiento
  /** +(Documentos por pagar₁ − Documentos por pagar₀). */
  readonly deltaDocumentosPorPagar: number;
  /** +Δ(Deuda LP + porción corriente) (supuesto S5). */
  readonly deltaDeudaLargoPlazoMasPorcion: number;
  /** +(Otros pasivos LP₁ − Otros pasivos LP₀). */
  readonly deltaOtrosPasivosLargoPlazo: number;
  /** +(Capital social₁ − Capital social₀). */
  readonly deltaCapitalSocial: number;
  /** −(Div. por pagar₀ + declarados − Div. por pagar₁) (supuesto S9). */
  readonly dividendosPagados: number;
  readonly flujoFinanciamiento: number;
  // Conciliación de caja
  readonly variacionNetaEfectivo: number;
  readonly cajaInicio: number;
  readonly cajaFin: number;
  /** Caja fin − Caja inicio (cambio en Caja y bancos del balance). */
  readonly cambioCaja: number;
  /** variacionNetaEfectivo − cambioCaja; 0 con datos consistentes. */
  readonly diferencia: number;
  /** Veredicto proporcional de conciliación; no bloquea el resto del flujo. */
  readonly conciliacionCumple: boolean;
  // Flujo de efectivo libre
  readonly flujoEfectivoLibre: number;
}

export interface FlujoEfectivo {
  readonly t: FlujoEfectivoAnual;
  readonly t1: FlujoEfectivoAnual;
}

/** Negación de un delta con cero canónico (evita el −0 de IEEE 754). */
function negarDelta(delta: number): number {
  return delta === 0 ? 0 : -delta;
}

/**
 * Calcula el flujo de un solo año a partir de dos balances consecutivos
 * (actual vs. anterior) y de las partidas del estado de resultados del año.
 */
function calcularAnio(
  actual: BalanceAnual,
  anterior: BalanceAnual,
  utilidadNeta: number,
  gastoDepreciacion: number,
  gastoAmortizacion: number,
  dividendosDeclarados: number,
): FlujoEfectivoAnual {
  // Operación
  const depreciacion = gastoDepreciacion;
  const amortizacion = gastoAmortizacion;
  const deltaCuentasPorCobrarNetas =
    negarDelta(actual.cuentasPorCobrarNetas - anterior.cuentasPorCobrarNetas);
  const deltaInventarios = negarDelta(actual.inventarios - anterior.inventarios);
  const deltaOtrosActivosCirculantes =
    negarDelta(actual.otrosActivosCirculantes - anterior.otrosActivosCirculantes);
  const deltaCuentasPorPagar = actual.cuentasPorPagar - anterior.cuentasPorPagar;
  const deltaGastosAcumulados = actual.gastosAcumulados - anterior.gastosAcumulados;
  const deltaIsrPorPagar = actual.isrPorPagar - anterior.isrPorPagar;
  const deltaOtrosPasivosCirculantes =
    actual.otrosPasivosCirculantes - anterior.otrosPasivosCirculantes;

  const flujoOperacion =
    utilidadNeta +
    depreciacion +
    amortizacion +
    deltaCuentasPorCobrarNetas +
    deltaInventarios +
    deltaOtrosActivosCirculantes +
    deltaCuentasPorPagar +
    deltaGastosAcumulados +
    deltaIsrPorPagar +
    deltaOtrosPasivosCirculantes;

  // Inversión
  const compraActivosFijos = negarDelta(actual.activosFijosBrutos - anterior.activosFijosBrutos);
  const compraIntangibles = negarDelta(actual.intangiblesBrutos - anterior.intangiblesBrutos);
  const variacionValoresNegociables =
    negarDelta(actual.valoresNegociables - anterior.valoresNegociables);
  const variacionInversionesLargoPlazo =
    negarDelta(actual.inversionesLargoPlazo - anterior.inversionesLargoPlazo);
  const variacionOtrosActivosNoCirculantes =
    negarDelta(actual.otrosActivosNoCirculantes - anterior.otrosActivosNoCirculantes);

  // S14: si Δ depreciación acumulada ≠ gasto por depreciación (o lo mismo en
  // amortización) hubo bajas; la diferencia reconcilia el flujo.
  const ajusteBajas =
    actual.depreciacionAcumulada - anterior.depreciacionAcumulada - gastoDepreciacion +
    (actual.amortizacionAcumulada - anterior.amortizacionAcumulada - gastoAmortizacion);

  const flujoInversion =
    compraActivosFijos +
    compraIntangibles +
    variacionValoresNegociables +
    variacionInversionesLargoPlazo +
    variacionOtrosActivosNoCirculantes +
    ajusteBajas;

  // Financiamiento
  const deltaDocumentosPorPagar = actual.documentosPorPagar - anterior.documentosPorPagar;
  // S5: el préstamo bancario se mide incluyendo la porción corriente.
  const deltaDeudaLargoPlazoMasPorcion =
    actual.deudaLargoPlazo +
    actual.porcionCorrienteDeudaLP -
    (anterior.deudaLargoPlazo + anterior.porcionCorrienteDeudaLP);
  const deltaOtrosPasivosLargoPlazo =
    actual.otrosPasivosLargoPlazo - anterior.otrosPasivosLargoPlazo;
  const deltaCapitalSocial = actual.capitalSocial - anterior.capitalSocial;
  // S9: dividendos pagados = div. por pagar inicio + declarados − div. por pagar fin.
  const dividendosPagadosPositivo =
    anterior.dividendosPorPagar + dividendosDeclarados - actual.dividendosPorPagar;
  const dividendosPagados = negarDelta(dividendosPagadosPositivo);

  const flujoFinanciamiento =
    deltaDocumentosPorPagar +
    deltaDeudaLargoPlazoMasPorcion +
    deltaOtrosPasivosLargoPlazo +
    deltaCapitalSocial +
    dividendosPagados;

  // Conciliación de caja
  const variacionNetaEfectivo = flujoOperacion + flujoInversion + flujoFinanciamiento;
  const cajaInicio = anterior.caja;
  const cajaFin = actual.caja;
  const cambioCaja = cajaFin - cajaInicio;
  const diferencia = variacionNetaEfectivo - cambioCaja;

  // S10: FEL = flujo de operación − Δ AF-BRUTO − dividendos pagados
  // (la compra de intangibles no se resta).
  const deltaActivosFijosBrutos = actual.activosFijosBrutos - anterior.activosFijosBrutos;
  const flujoEfectivoLibre = flujoOperacion - deltaActivosFijosBrutos - dividendosPagadosPositivo;

  return {
    utilidadNeta,
    depreciacion,
    amortizacion,
    deltaCuentasPorCobrarNetas,
    deltaInventarios,
    deltaOtrosActivosCirculantes,
    deltaCuentasPorPagar,
    deltaGastosAcumulados,
    deltaIsrPorPagar,
    deltaOtrosPasivosCirculantes,
    flujoOperacion,
    compraActivosFijos,
    compraIntangibles,
    variacionValoresNegociables,
    variacionInversionesLargoPlazo,
    variacionOtrosActivosNoCirculantes,
    ajusteBajas,
    flujoInversion,
    deltaDocumentosPorPagar,
    deltaDeudaLargoPlazoMasPorcion,
    deltaOtrosPasivosLargoPlazo,
    deltaCapitalSocial,
    dividendosPagados,
    flujoFinanciamiento,
    variacionNetaEfectivo,
    cajaInicio,
    cajaFin,
    cambioCaja,
    diferencia,
    conciliacionCumple: conciliacionDeEfectivoCumple(variacionNetaEfectivo, cambioCaja),
    flujoEfectivoLibre,
  };
}

/**
 * Flujo de efectivo indirecto para t y t−1, con conciliación de caja y FEL.
 *
 * @param porRubro resultado de `agregarPorRubro(...).porRubro`.
 * @param estadoResultados estado de resultados del mismo juego de datos.
 */
export function calcularFlujoEfectivo(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  estadoResultados: EstadoResultados,
): FlujoEfectivo {
  const balance = calcularBalanceGeneral(porRubro, estadoResultados);
  const gastoDepreciacion = saldoDeRubro(porRubro, "ER-DEP");
  const gastoAmortizacion = saldoDeRubro(porRubro, "ER-AMORT");
  const dividendosDeclarados = saldoDeRubro(porRubro, "CAP-DIVDEC");

  return {
    t: calcularAnio(
      balance.t,
      balance.t1,
      estadoResultados.t.utilidadNeta,
      gastoDepreciacion.t,
      gastoAmortizacion.t,
      dividendosDeclarados.t,
    ),
    t1: calcularAnio(
      balance.t1,
      balance.t2,
      estadoResultados.t1.utilidadNeta,
      gastoDepreciacion.t1,
      gastoAmortizacion.t1,
      dividendosDeclarados.t1,
    ),
  };
}
