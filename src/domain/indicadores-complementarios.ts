/**
 * Módulo 7 — Indicadores complementarios (SPECS/05-indicadores-complementarios.md).
 *
 * Calcula los incisos a–g a partir de los módulos ya calculados (estado de
 * resultados, balance, flujo de efectivo, razones y Du Pont). No recalcula
 * ninguna línea ni saldo: consume únicamente los resultados ya agregados, de
 * modo que cada inciso reacciona en vivo cuando cambia una entrada (CA-7.2).
 *
 * Reglas por inciso (spec 05):
 * - a. Escudo fiscal de la depreciación (t): D&A, escudo = D&A × tasa ISR,
 *      UN sin esos gastos = UN + D&A × (1 − t), FO sin esos gastos = FO − escudo.
 * - b. Costo de intereses y arrendamientos después de impuestos (t): × (1 − t).
 * - c. Valor en libros por acción y P/U (t y t−1): capital contable ÷ acciones,
 *      UPA y DPA reutilizados del ER; P/U y precio/valor en libros quedan N/D
 *      sin precio de mercado.
 * - d. Conciliación de ventas por producto (t): unidades × precio, participación
 *      y diferencia contra las ventas brutas; tabla vacía → "sin datos".
 * - e. UN vs. flujo de operación (t y t−1) y el top 3 de partidas de capital de
 *      trabajo por valor absoluto (función de ranking, no se escriben).
 * - f. Du Pont descompuesto por sustitución secuencial (margen → rotación →
 *      endeudamiento, supuesto S8); la suma de efectos debe igualar ΔROE (CA-7.3).
 * - g. Costo de la política de crédito (t): (PPC real − PPC industria) × ventas
 *      diarias; 0 si el PPC real no excede al de industria, "sin referencia" si
 *      falta el promedio de industria.
 *
 * Cualquier denominador 0/ausente produce `null` (N/D), nunca Infinity ni NaN.
 */

import { saldoDeRubro, type RubroCodigo, type SaldoPorAnio } from "./rubros";
import type { EstadoResultados } from "./estado-resultados";
import type { BalanceGeneral } from "./balance-general";
import type { FlujoEfectivo, FlujoEfectivoAnual } from "./flujo-efectivo";
import type { PromedioIndustria, Razones } from "./razones";
import type { DuPont } from "./dupont";

// ---------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------

/** Un producto para la conciliación de ventas (inciso d). */
export interface Producto {
  readonly nombre: string;
  readonly unidades: number;
  readonly precio: number;
}

export interface ParametrosIndicadores {
  /** Tasa de ISR como fracción (0.25 = 25%). */
  readonly tasaIsr: number;
  /** Días del año (Altamira 360). */
  readonly diasAnio: number;
  /** Acciones en circulación de t. Nulas/ausentes anulan el valor en libros de t. */
  readonly accionesT: number | null;
  /** Acciones en circulación de t−1. Nulas/ausentes anulan el valor en libros de t−1. */
  readonly accionesT1: number | null;
  /** Precio de mercado por acción (entrada opcional E3); nulo = no provisto. */
  readonly precioMercado: number | null;
}

/** Todos los módulos ya calculados que consumen los incisos. */
export interface DatosIndicadores {
  readonly porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>;
  readonly estadoResultados: EstadoResultados;
  readonly balanceGeneral: BalanceGeneral;
  readonly flujoEfectivo: FlujoEfectivo;
  readonly razones: Razones;
  readonly dupont: DuPont;
  readonly parametros: ParametrosIndicadores;
  readonly productos: readonly Producto[];
  readonly industria: readonly PromedioIndustria[];
}

// ---------------------------------------------------------------------------
// Salida
// ---------------------------------------------------------------------------

/** a. Escudo fiscal de la depreciación (t). */
export interface EscudoFiscal {
  readonly gastoNoEfectivo: number;
  readonly escudoFiscal: number;
  readonly utilidadNetaSinGastos: number;
  readonly flujoOperacionSinGastos: number;
}

/** Una partida antes y después de impuestos (b). */
export interface CostoGasto {
  readonly antes: number;
  readonly despues: number;
}

/** b. Costo de los gastos después de impuestos (t). */
export interface CostoGastosDespuesImpuestos {
  readonly intereses: CostoGasto;
  readonly arrendamientos: CostoGasto;
  readonly total: CostoGasto;
}

/** c. Valor en libros por acción y P/U de un año. */
export interface ValorLibrosAccion {
  readonly valorEnLibrosPorAccion: number | null;
  readonly utilidadPorAccion: number | null;
  readonly dividendoPorAccion: number | null;
  readonly razonPagoDividendos: number | null;
  readonly precioUtilidad: number | null;
  readonly precioValorEnLibros: number | null;
}

/** Una fila de la conciliación de ventas por producto (d). */
export interface VentasPorProducto {
  readonly nombre: string;
  readonly unidades: number;
  readonly precio: number;
  readonly ventas: number;
  readonly participacion: number | null;
}

/** d. Conciliación de ventas por producto (t). */
export interface ConciliacionVentasProducto {
  readonly hayProductos: boolean;
  readonly productos: readonly VentasPorProducto[];
  readonly totalVentas: number;
  readonly ventasBrutas: number;
  readonly diferencia: number;
}

/** Una partida de capital de trabajo con su aporte al flujo (e). */
export interface PartidaCapitalTrabajo {
  readonly concepto: string;
  readonly valor: number;
}

/** e. UN vs. flujo de operación de un año (t o t−1). */
export interface UtilidadVsFlujo {
  readonly utilidadNeta: number;
  readonly flujoOperacion: number;
  readonly diferencia: number;
  readonly gastosNoEfectivo: number;
  readonly capitalTrabajoNeto: number;
  readonly top3CapitalTrabajo: readonly PartidaCapitalTrabajo[];
}

/** f. Du Pont descompuesto (sustitución secuencial t vs. t−1). */
export interface DupontDescompuesto {
  readonly efectoMargen: number | null;
  readonly efectoRotacion: number | null;
  readonly efectoEndeudamiento: number | null;
  /** Suma de los tres efectos (debe igualar ΔROE directo). */
  readonly deltaRoe: number | null;
  /** ROE t − ROE t−1 (control). */
  readonly deltaRoeDirecto: number | null;
  /** `true` si la suma de efectos coincide con ΔROE directo (CA-7.3). */
  readonly coincide: boolean;
  /** efecto ÷ ΔROE (aporte relativo de cada efecto). */
  readonly porcentajeMargen: number | null;
  readonly porcentajeRotacion: number | null;
  readonly porcentajeEndeudamiento: number | null;
}

export type EstadoCostoCredito = "calculado" | "sinCosto" | "sinReferencia" | "sinDato";

/** g. Costo de la política de crédito (t). */
export interface CostoPoliticaCredito {
  readonly ventasDiarias: number | null;
  readonly ppcReal: number | null;
  readonly ppcIndustria: number | null;
  readonly efectivoInmovilizado: number | null;
  readonly estado: EstadoCostoCredito;
}

export interface IndicadoresComplementarios {
  readonly a: EscudoFiscal;
  readonly b: CostoGastosDespuesImpuestos;
  readonly c: { readonly t: ValorLibrosAccion; readonly t1: ValorLibrosAccion };
  readonly d: ConciliacionVentasProducto;
  readonly e: { readonly t: UtilidadVsFlujo; readonly t1: UtilidadVsFlujo };
  readonly f: DupontDescompuesto;
  readonly g: CostoPoliticaCredito;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** División con denominador 0 → N/D (`null`) en vez de Infinity/NaN. */
function div(numerador: number, denominador: number): number | null {
  return denominador === 0 ? null : numerador / denominador;
}

/** Tolerancia relativa para el control suma de efectos == ΔROE. */
const EPSILON = 1e-9;

function casiIguales(a: number, b: number): boolean {
  const escala = Math.max(1, Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= EPSILON * escala;
}

/** Partidas de capital de trabajo del flujo indirecto, en orden de presentación. */
const PARTIDAS_CAPITAL_TRABAJO: readonly {
  concepto: string;
  valor: (f: FlujoEfectivoAnual) => number;
}[] = [
  { concepto: "Cuentas por cobrar", valor: (f) => f.deltaCuentasPorCobrarNetas },
  { concepto: "Inventarios", valor: (f) => f.deltaInventarios },
  { concepto: "Otros activos circulantes", valor: (f) => f.deltaOtrosActivosCirculantes },
  { concepto: "Cuentas por pagar", valor: (f) => f.deltaCuentasPorPagar },
  { concepto: "Gastos acumulados", valor: (f) => f.deltaGastosAcumulados },
  { concepto: "ISR por pagar", valor: (f) => f.deltaIsrPorPagar },
  { concepto: "Otros pasivos circulantes", valor: (f) => f.deltaOtrosPasivosCirculantes },
];

// ---------------------------------------------------------------------------
// a. Escudo fiscal de la depreciación (t)
// ---------------------------------------------------------------------------

function calcularEscudoFiscal(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  er: EstadoResultados,
  flujo: FlujoEfectivo,
  tasaIsr: number,
): EscudoFiscal {
  const gastoNoEfectivo = saldoDeRubro(porRubro, "ER-DEP").t + saldoDeRubro(porRubro, "ER-AMORT").t;
  const escudoFiscal = gastoNoEfectivo * tasaIsr;
  const utilidadNetaSinGastos = er.t.utilidadNeta + gastoNoEfectivo * (1 - tasaIsr);
  const flujoOperacionSinGastos = flujo.t.flujoOperacion - escudoFiscal;

  return { gastoNoEfectivo, escudoFiscal, utilidadNetaSinGastos, flujoOperacionSinGastos };
}

// ---------------------------------------------------------------------------
// b. Costo de los gastos después de impuestos (t)
// ---------------------------------------------------------------------------

function calcularCostoGastos(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  tasaIsr: number,
): CostoGastosDespuesImpuestos {
  const factor = 1 - tasaIsr;
  const intereses = saldoDeRubro(porRubro, "ER-INTERES").t;
  const arrendamientos = saldoDeRubro(porRubro, "ER-ARREND").t;

  return {
    intereses: { antes: intereses, despues: intereses * factor },
    arrendamientos: { antes: arrendamientos, despues: arrendamientos * factor },
    total: {
      antes: intereses + arrendamientos,
      despues: (intereses + arrendamientos) * factor,
    },
  };
}

// ---------------------------------------------------------------------------
// c. Valor en libros por acción y P/U (t o t−1)
// ---------------------------------------------------------------------------

function calcularValorLibrosAccion(
  anio: "t" | "t1",
  balance: BalanceGeneral,
  er: EstadoResultados,
  acciones: number | null,
  precioMercado: number | null,
): ValorLibrosAccion {
  const conAcciones = acciones !== null && acciones > 0;
  const valorEnLibrosPorAccion = conAcciones ? div(balance[anio].totalCapital, acciones) : null;

  const utilidadPorAccion = er[anio].utilidadPorAccion;
  const dividendoPorAccion = er[anio].dividendosPorAccion;

  const razonPagoDividendos =
    dividendoPorAccion !== null && utilidadPorAccion !== null
      ? div(dividendoPorAccion, utilidadPorAccion)
      : null;

  const precioUtilidad =
    precioMercado !== null && utilidadPorAccion !== null ? div(precioMercado, utilidadPorAccion) : null;
  const precioValorEnLibros =
    precioMercado !== null && valorEnLibrosPorAccion !== null
      ? div(precioMercado, valorEnLibrosPorAccion)
      : null;

  return {
    valorEnLibrosPorAccion,
    utilidadPorAccion,
    dividendoPorAccion,
    razonPagoDividendos,
    precioUtilidad,
    precioValorEnLibros,
  };
}

// ---------------------------------------------------------------------------
// d. Conciliación de ventas por producto (t)
// ---------------------------------------------------------------------------

function calcularConciliacionVentas(
  productos: readonly Producto[],
  ventasBrutas: number,
): ConciliacionVentasProducto {
  const filas = productos.map((p) => ({
    nombre: p.nombre,
    unidades: p.unidades,
    precio: p.precio,
    ventas: p.unidades * p.precio,
    participacion: null as number | null,
  }));

  const totalVentas = filas.reduce((acumulado, f) => acumulado + f.ventas, 0);
  const conVentas = totalVentas !== 0;
  const conParticipacion = filas.map((f) => ({
    ...f,
    participacion: conVentas ? f.ventas / totalVentas : null,
  }));

  return {
    hayProductos: productos.length > 0,
    productos: conParticipacion,
    totalVentas,
    ventasBrutas,
    diferencia: totalVentas - ventasBrutas,
  };
}

// ---------------------------------------------------------------------------
// e. UN vs. flujo de operación (t o t−1)
// ---------------------------------------------------------------------------

function calcularTop3CapitalTrabajo(flujo: FlujoEfectivoAnual): PartidaCapitalTrabajo[] {
  return PARTIDAS_CAPITAL_TRABAJO.map(({ concepto, valor }) => ({ concepto, valor: valor(flujo) }))
    .filter((partida) => partida.valor !== 0)
    .sort((x, y) => Math.abs(y.valor) - Math.abs(x.valor))
    .slice(0, 3);
}

function calcularUtilidadVsFlujo(
  anio: "t" | "t1",
  er: EstadoResultados,
  flujo: FlujoEfectivo,
  gastosNoEfectivo: number,
): UtilidadVsFlujo {
  const utilidadNeta = er[anio].utilidadNeta;
  const flujoOperacion = flujo[anio].flujoOperacion;
  const diferencia = flujoOperacion - utilidadNeta;

  return {
    utilidadNeta,
    flujoOperacion,
    diferencia,
    gastosNoEfectivo,
    capitalTrabajoNeto: diferencia - gastosNoEfectivo,
    top3CapitalTrabajo: calcularTop3CapitalTrabajo(flujo[anio]),
  };
}

// ---------------------------------------------------------------------------
// f. Du Pont descompuesto (sustitución secuencial)
// ---------------------------------------------------------------------------

function calcularDupontDescompuesto(dupont: DuPont): DupontDescompuesto {
  const margenT = dupont.t.margen;
  const margenT1 = dupont.t1.margen;
  const rotacionT = dupont.t.rotacionActivos;
  const rotacionT1 = dupont.t1.rotacionActivos;
  const multiplicadorT = dupont.t.multiplicador;
  const multiplicadorT1 = dupont.t1.multiplicador;

  const dMargen = margenT !== null && margenT1 !== null ? margenT - margenT1 : null;
  const dRotacion = rotacionT !== null && rotacionT1 !== null ? rotacionT - rotacionT1 : null;
  const dMultiplicador =
    multiplicadorT !== null && multiplicadorT1 !== null ? multiplicadorT - multiplicadorT1 : null;

  const efectoMargen =
    dMargen !== null && rotacionT1 !== null && multiplicadorT1 !== null
      ? dMargen * rotacionT1 * multiplicadorT1
      : null;
  const efectoRotacion =
    margenT !== null && dRotacion !== null && multiplicadorT1 !== null
      ? margenT * dRotacion * multiplicadorT1
      : null;
  const efectoEndeudamiento =
    margenT !== null && rotacionT !== null && dMultiplicador !== null
      ? margenT * rotacionT * dMultiplicador
      : null;

  const deltaRoe =
    efectoMargen !== null && efectoRotacion !== null && efectoEndeudamiento !== null
      ? efectoMargen + efectoRotacion + efectoEndeudamiento
      : null;

  const roeT = dupont.t.roe;
  const roeT1 = dupont.t1.roe;
  const deltaRoeDirecto = roeT !== null && roeT1 !== null ? roeT - roeT1 : null;

  const coincide = deltaRoe !== null && deltaRoeDirecto !== null && casiIguales(deltaRoe, deltaRoeDirecto);

  const porcentaje = (efecto: number | null): number | null =>
    efecto !== null && deltaRoe !== null ? div(efecto, deltaRoe) : null;

  return {
    efectoMargen,
    efectoRotacion,
    efectoEndeudamiento,
    deltaRoe,
    deltaRoeDirecto,
    coincide,
    porcentajeMargen: porcentaje(efectoMargen),
    porcentajeRotacion: porcentaje(efectoRotacion),
    porcentajeEndeudamiento: porcentaje(efectoEndeudamiento),
  };
}

// ---------------------------------------------------------------------------
// g. Costo de la política de crédito (t)
// ---------------------------------------------------------------------------

function calcularCostoPoliticaCredito(
  er: EstadoResultados,
  razones: Razones,
  industria: readonly PromedioIndustria[],
  diasAnio: number,
): CostoPoliticaCredito {
  const ppcReal = razones.porCodigo.periodoPromedioCobranza.t.valor;
  const ppcIndustria =
    industria.find((i) => i.indicador === "periodoPromedioCobranza")?.valor ?? null;
  const ventasDiarias = diasAnio > 0 ? div(er.t.ventasNetas, diasAnio) : null;

  if (ppcReal === null) {
    return { ventasDiarias, ppcReal, ppcIndustria, efectivoInmovilizado: null, estado: "sinDato" };
  }
  if (ppcIndustria === null) {
    return { ventasDiarias, ppcReal, ppcIndustria, efectivoInmovilizado: null, estado: "sinReferencia" };
  }
  if (ppcReal <= ppcIndustria) {
    return { ventasDiarias, ppcReal, ppcIndustria, efectivoInmovilizado: 0, estado: "sinCosto" };
  }

  const efectivoInmovilizado =
    ventasDiarias !== null ? (ppcReal - ppcIndustria) * ventasDiarias : null;
  return { ventasDiarias, ppcReal, ppcIndustria, efectivoInmovilizado, estado: "calculado" };
}

// ---------------------------------------------------------------------------
// Principal
// ---------------------------------------------------------------------------

/**
 * Calcula los 7 indicadores complementarios (incisos a–g) reutilizando los
 * módulos 2–5 ya calculados.
 *
 * @param datos los módulos ya calculados del mismo juego de datos, más los
 *   parámetros (tasa de ISR, días, acciones, precio de mercado), los productos
 *   y los promedios de industria.
 */
export function calcularIndicadoresComplementarios(
  datos: DatosIndicadores,
): IndicadoresComplementarios {
  const {
    porRubro,
    estadoResultados,
    balanceGeneral,
    flujoEfectivo,
    razones,
    dupont,
    parametros,
    productos,
    industria,
  } = datos;

  const gastoNoEfectivoT = saldoDeRubro(porRubro, "ER-DEP").t + saldoDeRubro(porRubro, "ER-AMORT").t;
  const gastoNoEfectivoT1 =
    saldoDeRubro(porRubro, "ER-DEP").t1 + saldoDeRubro(porRubro, "ER-AMORT").t1;

  return {
    a: calcularEscudoFiscal(porRubro, estadoResultados, flujoEfectivo, parametros.tasaIsr),
    b: calcularCostoGastos(porRubro, parametros.tasaIsr),
    c: {
      t: calcularValorLibrosAccion(
        "t",
        balanceGeneral,
        estadoResultados,
        parametros.accionesT,
        parametros.precioMercado,
      ),
      t1: calcularValorLibrosAccion(
        "t1",
        balanceGeneral,
        estadoResultados,
        parametros.accionesT1,
        parametros.precioMercado,
      ),
    },
    d: calcularConciliacionVentas(productos, saldoDeRubro(porRubro, "ER-VENTAS").t),
    e: {
      t: calcularUtilidadVsFlujo("t", estadoResultados, flujoEfectivo, gastoNoEfectivoT),
      t1: calcularUtilidadVsFlujo("t1", estadoResultados, flujoEfectivo, gastoNoEfectivoT1),
    },
    f: calcularDupontDescompuesto(dupont),
    g: calcularCostoPoliticaCredito(estadoResultados, razones, industria, parametros.diasAnio),
  };
}
