/**
 * Módulo 6 — Análisis horizontal y vertical puro (SPECS/04-horizontal-vertical.md).
 *
 * Calcula, para cada cuenta y cada subtotal del estado de resultados y del
 * balance general, la variación horizontal (absoluta y porcentual t vs. t−1)
 * y el porcentaje vertical (% de ventas netas en el ER; % del activo total en
 * el balance) para ambos años, más la diferencia en puntos porcentuales.
 *
 * Reutiliza el estado de resultados (`calcularEstadoResultados`) y el balance
 * (`calcularBalanceGeneral`) ya calculados para los subtotales, y la
 * agregación por rubro (`agregarPorRubro`) más la naturaleza de cada cuenta
 * para el desglose por cuenta. No depende de nombres, números ni posiciones
 * de cuentas: solo del rubro asignado.
 *
 * Reglas (spec 04):
 * - Variación % = (t − t−1) ÷ |t−1|; si t−1 = 0, es N/D (`porcentual === null`).
 * - Resaltado automático cuando |variación %| > umbral (0.1 = 10%).
 * - Vertical: ER ÷ ventas netas del mismo año; balance ÷ activo total del
 *   mismo año (pasivos y capital también sobre activo total). Denominador 0
 *   ⇒ N/D (`null`).
 * - Los descuadres no son bloqueantes: se calcula igual aunque el balance
 *   tenga `diferencia ≠ 0`.
 */

import {
  agregarPorRubro,
  CATALOGO_RUBROS,
  esRubroValido,
  saldoAnioT,
  saldoDeRubro,
  type CuentaSaldos,
  type RubroCodigo,
} from "./rubros";
import type { EstadoResultados } from "./estado-resultados";
import type { BalanceAnual, BalanceGeneral } from "./balance-general";

/** Parámetros del análisis horizontal/vertical. */
export interface ParametrosHorizontalVertical {
  /** Umbral de resaltado como fracción (0.1 = 10%). */
  readonly umbral: number;
}

/** Variación horizontal de una fila (t vs. t−1). */
export interface VariacionHorizontal {
  /** t − (t−1), en unidades monetarias. */
  readonly absoluta: number;
  /** (t − t−1) ÷ |t−1| como fracción; `null` si t−1 = 0 (N/D). */
  readonly porcentual: number | null;
  /** `true` si `|porcentual| > umbral` (y no es N/D). */
  readonly resaltada: boolean;
}

/** Porcentaje vertical de una fila (participación sobre el denominador). */
export interface VariacionVertical {
  /** valor t ÷ denominador t, como fracción; `null` si el denominador es 0. */
  readonly t: number | null;
  /** valor t−1 ÷ denominador t−1; `null` si el denominador es 0. */
  readonly t1: number | null;
  /** `t − t1` en puntos porcentuales (fracción); `null` si alguno es N/D. */
  readonly diferenciaPuntos: number | null;
}

/** Fila del análisis horizontal/vertical (una cuenta o un subtotal). */
export interface FilaAnalisis {
  /** Identificador estable (clave lógica para subtotales, `cuenta:rubro:nombre` para cuentas). */
  readonly clave: string;
  readonly nombre: string;
  /** `true` para líneas agregadas/combinadas; `false` para cuentas individuales. */
  readonly esSubtotal: boolean;
  /** Rubro de origen; `null` en subtotales combinados (p. ej. "Ventas netas"). */
  readonly rubro: RubroCodigo | null;
  readonly valorT: number;
  readonly valorT1: number;
  readonly horizontal: VariacionHorizontal;
  readonly vertical: VariacionVertical;
}

export interface AnalisisHorizontalVertical {
  readonly estadoResultados: readonly FilaAnalisis[];
  readonly balance: readonly FilaAnalisis[];
}

/**
 * Variación horizontal pura de una fila.
 *
 * `porcentual = (valorT − valorT1) ÷ |valorT1|`, o `null` si `valorT1 === 0`.
 * `resaltada` es `true` cuando la variación (en valor absoluto) excede el
 * umbral; nunca se resalta una variación N/D.
 */
export function calcularVariacionHorizontal(
  valorT: number,
  valorT1: number,
  umbral: number,
): VariacionHorizontal {
  const absoluta = valorT - valorT1;
  const porcentual = valorT1 === 0 ? null : absoluta / Math.abs(valorT1);
  const resaltada = porcentual !== null && Math.abs(porcentual) > umbral;
  return { absoluta, porcentual, resaltada };
}

/**
 * Porcentaje vertical puro de una fila sobre su denominador (cada año con el
 * denominador del mismo año). Denominador 0 ⇒ `null` (N/D); si alguno es N/D,
 * la diferencia en puntos porcentuales también lo es.
 */
export function calcularVariacionVertical(
  valorT: number,
  valorT1: number,
  denominadorT: number,
  denominadorT1: number,
): VariacionVertical {
  const t = denominadorT === 0 ? null : valorT / denominadorT;
  const t1 = denominadorT1 === 0 ? null : valorT1 / denominadorT1;
  const diferenciaPuntos = t === null || t1 === null ? null : t - t1;
  return { t, t1, diferenciaPuntos };
}

/** Agrupa las cuentas con rubro válido por código de rubro. */
function agruparCuentasPorRubro(
  cuentas: readonly CuentaSaldos[],
): ReadonlyMap<RubroCodigo, readonly CuentaSaldos[]> {
  const mapa = new Map<RubroCodigo, CuentaSaldos[]>();
  for (const cuenta of cuentas) {
    if (!esRubroValido(cuenta.rubro)) continue;
    const lista = mapa.get(cuenta.rubro);
    if (lista) lista.push(cuenta);
    else mapa.set(cuenta.rubro, [cuenta]);
  }
  return mapa;
}

/**
 * Estado de resultados en filas de análisis: desglose por cuenta del costo de
 * ventas y de los gastos de operación, más los subtotales del ER ya calculado.
 */
function construirFilasEstadoResultados(
  cuentasPorRubro: ReadonlyMap<RubroCodigo, readonly CuentaSaldos[]>,
  porRubro: ReturnType<typeof agregarPorRubro>["porRubro"],
  er: EstadoResultados,
  parametros: ParametrosHorizontalVertical,
): FilaAnalisis[] {
  const filas: FilaAnalisis[] = [];
  const denomT = er.t.ventasNetas;
  const denomT1 = er.t1.ventasNetas;

  const fila = (
    clave: string,
    nombre: string,
    esSubtotal: boolean,
    rubro: RubroCodigo | null,
    valorT: number,
    valorT1: number,
  ): void => {
    filas.push({
      clave,
      nombre,
      esSubtotal,
      rubro,
      valorT,
      valorT1,
      horizontal: calcularVariacionHorizontal(valorT, valorT1, parametros.umbral),
      vertical: calcularVariacionVertical(valorT, valorT1, denomT, denomT1),
    });
  };

  // Emite una fila por cada cuenta; el subtotal del rubro se conserva aparte.
  const desglose = (rubro: RubroCodigo): void => {
    const cuentas = cuentasPorRubro.get(rubro) ?? [];
    for (const cuenta of cuentas) {
      fila(
        `cuenta:${rubro}:${cuenta.nombre ?? ""}`,
        cuenta.nombre ?? rubro,
        false,
        rubro,
        saldoAnioT(rubro, cuenta.debeT, cuenta.haberT),
        cuenta.saldoT1,
      );
    }
  };

  // 1. Ventas brutas y devoluciones.
  const lineasVentas: ReadonlyArray<{
    rubro: RubroCodigo;
    campo: "ventasBrutas" | "devoluciones";
    nombre: string;
  }> = [
    { rubro: "ER-VENTAS", campo: "ventasBrutas", nombre: "Ventas brutas" },
    { rubro: "ER-DEVOL", campo: "devoluciones", nombre: "Devoluciones y descuentos" },
  ];
  for (const { rubro, campo, nombre } of lineasVentas) {
    desglose(rubro);
    fila(campo, nombre, true, rubro, er.t[campo], er.t1[campo]);
  }

  // 2. Ventas netas.
  fila("ventasNetas", "Ventas netas", true, null, er.t.ventasNetas, er.t1.ventasNetas);

  // 3. Costo de ventas (desglose + subtotal).
  desglose("ER-COSTO");
  fila("costoVentas", "Costo de ventas", true, "ER-COSTO", er.t.costoVentas, er.t1.costoVentas);
  fila("utilidadBruta", "Utilidad bruta", true, null, er.t.utilidadBruta, er.t1.utilidadBruta);

  // 4. Gastos de operación: desglose de ER-GOP (siempre, una línea por cuenta),
  //    más las líneas de arrendamientos, depreciación y amortización.
  const cuentasGop = cuentasPorRubro.get("ER-GOP") ?? [];
  for (const cuenta of cuentasGop) {
    fila(
      `cuenta:ER-GOP:${cuenta.nombre ?? ""}`,
      cuenta.nombre ?? "ER-GOP",
      false,
      "ER-GOP",
      saldoAnioT("ER-GOP", cuenta.debeT, cuenta.haberT),
      cuenta.saldoT1,
    );
  }
  const lineasGasto: ReadonlyArray<{ rubro: RubroCodigo; nombre: string }> = [
    { rubro: "ER-ARREND", nombre: "Arrendamientos" },
    { rubro: "ER-DEP", nombre: "Depreciación" },
    { rubro: "ER-AMORT", nombre: "Amortización" },
  ];
  for (const { rubro, nombre } of lineasGasto) {
    desglose(rubro);
    fila(rubro, nombre, true, rubro, saldoDeRubro(porRubro, rubro).t, saldoDeRubro(porRubro, rubro).t1);
  }
  fila(
    "gastosOperacion",
    "Total gastos de operación",
    true,
    null,
    er.t.gastosOperacion,
    er.t1.gastosOperacion,
  );
  fila(
    "utilidadOperacion",
    "Utilidad de operación (UAII)",
    true,
    null,
    er.t.utilidadOperacion,
    er.t1.utilidadOperacion,
  );

  // 5. Ingresos financieros, intereses y pérdidas extraordinarias.
  const lineasAbajoUaii: ReadonlyArray<{
    rubro: RubroCodigo;
    campo: "ingresosFinancieros" | "gastosIntereses" | "perdidasExtraordinarias";
    nombre: string;
  }> = [
    { rubro: "ER-INGFIN", campo: "ingresosFinancieros", nombre: "Ingresos financieros" },
    { rubro: "ER-INTERES", campo: "gastosIntereses", nombre: "Gastos por intereses" },
    { rubro: "ER-NOOP", campo: "perdidasExtraordinarias", nombre: "Pérdidas extraordinarias" },
  ];
  for (const { rubro, campo, nombre } of lineasAbajoUaii) {
    desglose(rubro);
    fila(campo, nombre, true, rubro, er.t[campo], er.t1[campo]);
  }

  // 6. UAI, ISR y utilidad neta.
  fila(
    "utilidadAntesImpuestos",
    "Utilidad antes de impuestos",
    true,
    null,
    er.t.utilidadAntesImpuestos,
    er.t1.utilidadAntesImpuestos,
  );
  fila("isr", "ISR", true, null, er.t.isr, er.t1.isr);
  fila("utilidadNeta", "Utilidad neta", true, null, er.t.utilidadNeta, er.t1.utilidadNeta);

  return filas;
}

/** Líneas del balance en su orden de presentación (reutiliza `BalanceGeneral`). */
const LINEAS_BALANCE: ReadonlyArray<{
  clave: string;
  nombre: string;
  rubro: RubroCodigo | null;
  campo: keyof BalanceAnual;
}> = [
  { clave: "caja", nombre: "Caja y bancos", rubro: "AC-CAJA", campo: "caja" },
  { clave: "valoresNegociables", nombre: "Valores negociables", rubro: "AC-VALNEG", campo: "valoresNegociables" },
  { clave: "cuentasPorCobrarNetas", nombre: "Cuentas por cobrar netas", rubro: null, campo: "cuentasPorCobrarNetas" },
  { clave: "inventarios", nombre: "Inventarios", rubro: "AC-INV", campo: "inventarios" },
  { clave: "otrosActivosCirculantes", nombre: "Otros activos circulantes", rubro: "AC-OTROS", campo: "otrosActivosCirculantes" },
  { clave: "activosCirculantes", nombre: "Total activos circulantes", rubro: null, campo: "activosCirculantes" },
  { clave: "activosFijosBrutos", nombre: "Activos fijos brutos", rubro: "AF-BRUTO", campo: "activosFijosBrutos" },
  { clave: "depreciacionAcumulada", nombre: "Depreciación acumulada", rubro: "AF-DEPACUM", campo: "depreciacionAcumulada" },
  { clave: "activosFijosNetos", nombre: "Activos fijos netos", rubro: null, campo: "activosFijosNetos" },
  { clave: "intangiblesBrutos", nombre: "Activos intangibles brutos", rubro: "OA-INTANG", campo: "intangiblesBrutos" },
  { clave: "amortizacionAcumulada", nombre: "Amortización acumulada", rubro: "OA-AMORTACUM", campo: "amortizacionAcumulada" },
  { clave: "inversionesLargoPlazo", nombre: "Inversiones a largo plazo", rubro: "OA-INVLP", campo: "inversionesLargoPlazo" },
  { clave: "otrosActivosNoCirculantes", nombre: "Otros activos no circulantes", rubro: "OA-OTROS", campo: "otrosActivosNoCirculantes" },
  { clave: "otrosActivos", nombre: "Total otros activos (neto)", rubro: null, campo: "otrosActivos" },
  { clave: "totalActivos", nombre: "Total activos", rubro: null, campo: "totalActivos" },
  { clave: "cuentasPorPagar", nombre: "Cuentas por pagar", rubro: "PC-CXP", campo: "cuentasPorPagar" },
  { clave: "documentosPorPagar", nombre: "Documentos por pagar", rubro: "PC-DOCS", campo: "documentosPorPagar" },
  { clave: "gastosAcumulados", nombre: "Gastos acumulados", rubro: "PC-GASTACUM", campo: "gastosAcumulados" },
  { clave: "isrPorPagar", nombre: "ISR por pagar", rubro: "PC-ISR", campo: "isrPorPagar" },
  { clave: "porcionCorrienteDeudaLP", nombre: "Porción corriente deuda LP", rubro: "PC-PORCLP", campo: "porcionCorrienteDeudaLP" },
  { clave: "dividendosPorPagar", nombre: "Dividendos por pagar", rubro: "PC-DIVPAGAR", campo: "dividendosPorPagar" },
  { clave: "otrosPasivosCirculantes", nombre: "Otros pasivos circulantes", rubro: "PC-OTROS", campo: "otrosPasivosCirculantes" },
  { clave: "pasivosCirculantes", nombre: "Total pasivos circulantes", rubro: null, campo: "pasivosCirculantes" },
  { clave: "deudaLargoPlazo", nombre: "Deuda a largo plazo", rubro: "PLP-DEUDA", campo: "deudaLargoPlazo" },
  { clave: "otrosPasivosLargoPlazo", nombre: "Otros pasivos a largo plazo", rubro: "PLP-OTROS", campo: "otrosPasivosLargoPlazo" },
  { clave: "pasivosLargoPlazo", nombre: "Total pasivos a largo plazo", rubro: null, campo: "pasivosLargoPlazo" },
  { clave: "totalPasivos", nombre: "Total pasivos", rubro: null, campo: "totalPasivos" },
  { clave: "capitalSocial", nombre: "Capital social", rubro: "CAP-SOCIAL", campo: "capitalSocial" },
  { clave: "utilidadesRetenidas", nombre: "Utilidades retenidas", rubro: "CAP-UR", campo: "utilidadesRetenidas" },
  { clave: "totalCapital", nombre: "Total capital contable", rubro: null, campo: "totalCapital" },
  { clave: "totalPasivosYCapital", nombre: "Total pasivos y capital", rubro: null, campo: "totalPasivosYCapital" },
];

/**
 * Balance general en filas de análisis: cada línea del `BalanceGeneral` con su
 * variación horizontal (t vs. t−1) y su porcentaje vertical (÷ activo total).
 */
function construirFilasBalance(
  cuentasPorRubro: ReadonlyMap<RubroCodigo, readonly CuentaSaldos[]>,
  bg: BalanceGeneral,
  parametros: ParametrosHorizontalVertical,
): FilaAnalisis[] {
  const denomT = bg.t.totalActivos;
  const denomT1 = bg.t1.totalActivos;

  const filas: FilaAnalisis[] = [];
  for (const { codigo, esResta } of CATALOGO_RUBROS) {
    if (codigo.startsWith("ER-") || codigo === "CAP-DIVDEC") continue;
    for (const cuenta of cuentasPorRubro.get(codigo) ?? []) {
      const signo = esResta ? -1 : 1;
      const valorT = signo * saldoAnioT(codigo, cuenta.debeT, cuenta.haberT);
      const valorT1 = signo * cuenta.saldoT1;
      filas.push({
        clave: `cuenta:${codigo}:${cuenta.nombre ?? ""}`,
        nombre: cuenta.nombre ?? codigo,
        esSubtotal: false,
        rubro: codigo,
        valorT,
        valorT1,
        horizontal: calcularVariacionHorizontal(valorT, valorT1, parametros.umbral),
        vertical: calcularVariacionVertical(valorT, valorT1, denomT, denomT1),
      });
    }
  }
  filas.push(...LINEAS_BALANCE.map(({ clave, nombre, rubro, campo }) => {
    const valorT = bg.t[campo];
    const valorT1 = bg.t1[campo];
    return {
      clave,
      nombre,
      esSubtotal: true,
      rubro,
      valorT,
      valorT1,
      horizontal: calcularVariacionHorizontal(valorT, valorT1, parametros.umbral),
      vertical: calcularVariacionVertical(valorT, valorT1, denomT, denomT1),
    };
  }));
  return filas;
}

/**
 * Análisis horizontal y vertical completo (ER y balance).
 *
 * @param cuentas cuentas del juego de datos (para el desglose por rubro).
 * @param estadoResultados estado de resultados ya calculado del mismo juego.
 * @param balanceGeneral balance general ya calculado del mismo juego.
 * @param parametros umbral de resaltado (fracción, 0.1 = 10%).
 */
export function calcularAnalisisHorizontalVertical(
  cuentas: readonly CuentaSaldos[],
  estadoResultados: EstadoResultados,
  balanceGeneral: BalanceGeneral,
  parametros: ParametrosHorizontalVertical,
): AnalisisHorizontalVertical {
  const cuentasPorRubro = agruparCuentasPorRubro(cuentas);
  const { porRubro } = agregarPorRubro(cuentas);

  return {
    estadoResultados: construirFilasEstadoResultados(
      cuentasPorRubro,
      porRubro,
      estadoResultados,
      parametros,
    ),
    balance: construirFilasBalance(cuentasPorRubro, balanceGeneral, parametros),
  };
}
