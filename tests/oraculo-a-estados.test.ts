/**
 * Oráculo Anexo A — secciones A.1, A.2 y A.3 (estados financieros).
 *
 * Los valores esperados son constantes literales tomadas de
 * `specs/anexo-A-valores-referencia.md` (Altamira 2024 y 2025), no derivadas
 * del motor ni de sus resultados. Se comparan a la precisión publicada:
 * montos al dólar (igualdad exacta) y porcentajes a 2 decimales.
 *
 * Año t = 2025; año t−1 = 2024; año t−2 = 2023.
 */

import { describe, expect, test } from "bun:test";
import { altamiraFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral, conciliarUtilidadesRetenidas } from "../src/domain/balance-general";
import { calcularFlujoEfectivo } from "../src/domain/flujo-efectivo";
import {
  calcularAnalisisHorizontalVertical,
  type AnalisisHorizontalVertical,
  type FilaAnalisis,
} from "../src/domain/horizontal-vertical";

const parametros: ParametrosEstadoResultados = {
  tasaIsr: altamiraFixture.parametros.tasaIsr,
  accionesT: altamiraFixture.parametros.accionesT,
  accionesT1: altamiraFixture.parametros.accionesT1,
};

const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
const estadoResultados = calcularEstadoResultados(porRubro, parametros);
const balanceGeneral = calcularBalanceGeneral(porRubro, estadoResultados);
const flujoEfectivo = calcularFlujoEfectivo(porRubro, estadoResultados);
const analisis: AnalisisHorizontalVertical = calcularAnalisisHorizontalVertical(
  altamiraFixture.cuentas,
  estadoResultados,
  balanceGeneral,
  { umbral: altamiraFixture.parametros.umbralAmarillo },
);

/** Compara una fracción con un porcentaje publicado a 2 decimales. */
function expectPct(actual: number | null, esperadoPct: number): void {
  if (actual === null) throw new Error("porcentaje inesperadamente N/D (null)");
  expect(Number((actual * 100).toFixed(2))).toBe(esperadoPct);
}

function buscarFila(seccion: "estadoResultados" | "balance", clave: string): FilaAnalisis {
  const fila = analisis[seccion].find((f) => f.clave === clave);
  if (!fila) throw new Error(`No se encontró la fila ${clave} en ${seccion}`);
  return fila;
}

// ---------------------------------------------------------------------------
// A.1 — Estado de resultados
// ---------------------------------------------------------------------------

interface FilaEstadoResultados {
  readonly clave: string;
  readonly nombre: string;
  readonly v2024: number;
  readonly v2025: number;
  readonly varAbs: number;
  readonly varPct: number;
  readonly vert2024: number;
  readonly vert2025: number;
}

const LINEAS_ESTADO_RESULTADOS: readonly FilaEstadoResultados[] = [
  // Partida, 2024, 2025, var. abs., var. %, % VN 2024, % VN 2025
  { clave: "ventasBrutas", nombre: "Ventas brutas", v2024: 8_750_000, v2025: 9_540_000, varAbs: 790_000, varPct: 9.03, vert2024: 102.04, vert2025: 102.46 },
  { clave: "devoluciones", nombre: "(-) Devoluciones y descuentos", v2024: 175_000, v2025: 229_000, varAbs: 54_000, varPct: 30.86, vert2024: 2.04, vert2025: 2.46 },
  { clave: "ventasNetas", nombre: "Ventas netas", v2024: 8_575_000, v2025: 9_311_000, varAbs: 736_000, varPct: 8.58, vert2024: 100.0, vert2025: 100.0 },
  { clave: "costoVentas", nombre: "Costo de ventas", v2024: 5_573_000, v2025: 6_271_000, varAbs: 698_000, varPct: 12.52, vert2024: 64.99, vert2025: 67.35 },
  { clave: "utilidadBruta", nombre: "Utilidad bruta", v2024: 3_002_000, v2025: 3_040_000, varAbs: 38_000, varPct: 1.27, vert2024: 35.01, vert2025: 32.65 },
  { clave: "gastosOperacion", nombre: "Total gastos de operación", v2024: 2_219_000, v2025: 2_522_000, varAbs: 303_000, varPct: 13.65, vert2024: 25.88, vert2025: 27.09 },
  { clave: "utilidadOperacion", nombre: "Utilidad de operación (UAII)", v2024: 783_000, v2025: 518_000, varAbs: -265_000, varPct: -33.84, vert2024: 9.13, vert2025: 5.56 },
  { clave: "ingresosFinancieros", nombre: "(+) Ingresos financieros", v2024: 18_000, v2025: 12_000, varAbs: -6_000, varPct: -33.33, vert2024: 0.21, vert2025: 0.13 },
  { clave: "gastosIntereses", nombre: "(-) Gastos por intereses", v2024: 165_000, v2025: 214_000, varAbs: 49_000, varPct: 29.7, vert2024: 1.92, vert2025: 2.3 },
  { clave: "perdidasExtraordinarias", nombre: "(-) Pérdidas extraordinarias", v2024: 25_000, v2025: 38_000, varAbs: 13_000, varPct: 52.0, vert2024: 0.29, vert2025: 0.41 },
  { clave: "utilidadAntesImpuestos", nombre: "Utilidad antes de impuestos", v2024: 611_000, v2025: 278_000, varAbs: -333_000, varPct: -54.5, vert2024: 7.13, vert2025: 2.99 },
  { clave: "isr", nombre: "ISR (25%)", v2024: 152_750, v2025: 69_500, varAbs: -83_250, varPct: -54.5, vert2024: 1.78, vert2025: 0.75 },
  { clave: "utilidadNeta", nombre: "Utilidad neta", v2024: 458_250, v2025: 208_500, varAbs: -249_750, varPct: -54.5, vert2024: 5.34, vert2025: 2.24 },
];

/** Filas del ER que son cuentas individuales (rubros ER-COSTO y ER-GOP). */
const CUENTAS_ESTADO_RESULTADOS: readonly FilaEstadoResultados[] = [
  { clave: "cuenta:ER-COSTO:Costo de materiales", nombre: "Costo de materiales", v2024: 3_430_000, v2025: 3_910_000, varAbs: 480_000, varPct: 13.99, vert2024: 40.0, vert2025: 41.99 },
  { clave: "cuenta:ER-COSTO:Mano de obra directa", nombre: "Mano de obra directa", v2024: 1_286_000, v2025: 1_415_000, varAbs: 129_000, varPct: 10.03, vert2024: 15.0, vert2025: 15.2 },
  { clave: "cuenta:ER-COSTO:Costos indirectos de fabricación", nombre: "Costos indirectos de fabricación", v2024: 857_000, v2025: 946_000, varAbs: 89_000, varPct: 10.39, vert2024: 9.99, vert2025: 10.16 },
  { clave: "cuenta:ER-GOP:Sueldos administrativos", nombre: "Sueldos administrativos", v2024: 520_000, v2025: 566_000, varAbs: 46_000, varPct: 8.85, vert2024: 6.06, vert2025: 6.08 },
  { clave: "cuenta:ER-GOP:Sueldos y comisiones de ventas", nombre: "Sueldos y comisiones de ventas", v2024: 430_000, v2025: 488_000, varAbs: 58_000, varPct: 13.49, vert2024: 5.01, vert2025: 5.24 },
  { clave: "cuenta:ER-GOP:Publicidad y mercadeo", nombre: "Publicidad y mercadeo", v2024: 172_000, v2025: 215_000, varAbs: 43_000, varPct: 25.0, vert2024: 2.01, vert2025: 2.31 },
  { clave: "cuenta:ER-GOP:Servicios públicos", nombre: "Servicios públicos", v2024: 118_000, v2025: 131_000, varAbs: 13_000, varPct: 11.02, vert2024: 1.38, vert2025: 1.41 },
  { clave: "cuenta:ER-GOP:Seguros", nombre: "Seguros", v2024: 64_000, v2025: 70_000, varAbs: 6_000, varPct: 9.38, vert2024: 0.75, vert2025: 0.75 },
  { clave: "cuenta:ER-GOP:Mantenimiento", nombre: "Mantenimiento", v2024: 86_000, v2025: 104_000, varAbs: 18_000, varPct: 20.93, vert2024: 1.0, vert2025: 1.12 },
  { clave: "cuenta:ER-GOP:Honorarios profesionales", nombre: "Honorarios profesionales", v2024: 52_000, v2025: 61_000, varAbs: 9_000, varPct: 17.31, vert2024: 0.61, vert2025: 0.66 },
  { clave: "cuenta:ER-GOP:Fletes y distribución", nombre: "Fletes y distribución", v2024: 215_000, v2025: 248_000, varAbs: 33_000, varPct: 15.35, vert2024: 2.51, vert2025: 2.66 },
  { clave: "cuenta:ER-GOP:Otros gastos generales", nombre: "Otros gastos generales", v2024: 48_000, v2025: 57_000, varAbs: 9_000, varPct: 18.75, vert2024: 0.56, vert2025: 0.61 },
];

// Arrendamientos, depreciación y amortización aparecen como subtotales de su
// rubro en el ER (A.1); se prueban con las líneas de arriba en el bloque A.1.
const LINEAS_GASTO_INDIVIDUAL: readonly FilaEstadoResultados[] = [
  { clave: "ER-ARREND", nombre: "Arrendamientos", v2024: 144_000, v2025: 156_000, varAbs: 12_000, varPct: 8.33, vert2024: 1.68, vert2025: 1.68 },
  { clave: "ER-DEP", nombre: "Depreciación", v2024: 330_000, v2025: 382_000, varAbs: 52_000, varPct: 15.76, vert2024: 3.85, vert2025: 4.1 },
  { clave: "ER-AMORT", nombre: "Amortización de intangibles", v2024: 40_000, v2025: 44_000, varAbs: 4_000, varPct: 10.0, vert2024: 0.47, vert2025: 0.47 },
];

describe("A.1 Estado de resultados (Altamira 2024/2025)", () => {
  for (const fila of [...LINEAS_ESTADO_RESULTADOS, ...LINEAS_GASTO_INDIVIDUAL]) {
    test(`${fila.nombre}: importes, variación y % vertical`, () => {
      const analizada = buscarFila("estadoResultados", fila.clave);
      expect(analizada.valorT1).toBe(fila.v2024);
      expect(analizada.valorT).toBe(fila.v2025);
      expect(analizada.horizontal.absoluta).toBe(fila.varAbs);
      expectPct(analizada.horizontal.porcentual, fila.varPct);
      expectPct(analizada.vertical.t1, fila.vert2024);
      expectPct(analizada.vertical.t, fila.vert2025);
    });
  }

  for (const fila of CUENTAS_ESTADO_RESULTADOS) {
    test(`${fila.nombre}: importes, variación y % vertical`, () => {
      const analizada = buscarFila("estadoResultados", fila.clave);
      expect(analizada.valorT1).toBe(fila.v2024);
      expect(analizada.valorT).toBe(fila.v2025);
      expect(analizada.horizontal.absoluta).toBe(fila.varAbs);
      expectPct(analizada.horizontal.porcentual, fila.varPct);
      expectPct(analizada.vertical.t1, fila.vert2024);
      expectPct(analizada.vertical.t, fila.vert2025);
    });
  }

  test("los componentes del costo suman el costo de ventas de cada año", () => {
    // A.1: 40.00% + 15.00% + 9.99% = 64.99%; 41.99% + 15.20% + 10.16% = 67.35%.
    const costo2024 =
      buscarFila("estadoResultados", "cuenta:ER-COSTO:Costo de materiales").valorT1 +
      buscarFila("estadoResultados", "cuenta:ER-COSTO:Mano de obra directa").valorT1 +
      buscarFila("estadoResultados", "cuenta:ER-COSTO:Costos indirectos de fabricación").valorT1;
    const costo2025 =
      buscarFila("estadoResultados", "cuenta:ER-COSTO:Costo de materiales").valorT +
      buscarFila("estadoResultados", "cuenta:ER-COSTO:Mano de obra directa").valorT +
      buscarFila("estadoResultados", "cuenta:ER-COSTO:Costos indirectos de fabricación").valorT;
    expect(costo2024).toBe(5_573_000);
    expect(costo2025).toBe(6_271_000);
  });

  test("UPA y dividendos por acción publicados", () => {
    // 2024 = 2.2912 (se muestra 2.29); 2025 = 1.0425 (se muestra 1.04).
    expect(Number(estadoResultados.t1.utilidadPorAccion!.toFixed(2))).toBe(2.29);
    expect(Number(estadoResultados.t.utilidadPorAccion!.toFixed(2))).toBe(1.04);
    // Valor exacto de la división UN ÷ acciones (2.29125) para el año 2024.
    expect(estadoResultados.t1.utilidadPorAccion!).toBeCloseTo(2.29125, 6);
    expect(estadoResultados.t.utilidadPorAccion!).toBeCloseTo(1.0425, 6);
    expect(estadoResultados.t1.dividendosPorAccion!).toBeCloseTo(0.915, 4);
    expect(estadoResultados.t.dividendosPorAccion!).toBeCloseTo(0.415, 4);
  });
});

// ---------------------------------------------------------------------------
// A.2 — Balance general
// ---------------------------------------------------------------------------

interface FilaBalance {
  readonly clave: string;
  readonly nombre: string;
  readonly campo: keyof typeof balanceGeneral.t;
  readonly v2023: number;
  readonly v2024: number;
  readonly v2025: number;
  readonly varAbs: number;
  readonly varPct: number;
  readonly at2024: number;
  readonly at2025: number;
}

const LINEAS_BALANCE: readonly FilaBalance[] = [
  // Partida, 2023, 2024, 2025, var. abs. 25-24, var. %, % AT 2024, % AT 2025
  { clave: "caja", nombre: "Caja y bancos", campo: "caja", v2023: 310_000, v2024: 437_250, v2025: 337_750, varAbs: -99_500, varPct: -22.76, at2024: 6.26, at2025: 4.33 },
  { clave: "valoresNegociables", nombre: "Valores negociables", campo: "valoresNegociables", v2023: 150_000, v2024: 120_000, v2025: 60_000, varAbs: -60_000, varPct: -50.0, at2024: 1.72, at2025: 0.77 },
  { clave: "cuentasPorCobrarNetas", nombre: "Cuentas por cobrar netas", campo: "cuentasPorCobrarNetas", v2023: 951_000, v2024: 1_028_000, v2025: 1_295_000, varAbs: 267_000, varPct: 25.97, at2024: 14.72, at2025: 16.62 },
  { clave: "inventarios", nombre: "Inventarios (3 cuentas)", campo: "inventarios", v2023: 1_070_000, v2024: 1_155_000, v2025: 1_440_000, varAbs: 285_000, varPct: 24.68, at2024: 16.53, at2025: 18.48 },
  { clave: "otrosActivosCirculantes", nombre: "Gastos pagados por anticipado", campo: "otrosActivosCirculantes", v2023: 60_000, v2024: 65_000, v2025: 72_000, varAbs: 7_000, varPct: 10.77, at2024: 0.93, at2025: 0.92 },
  { clave: "activosCirculantes", nombre: "Total activos circulantes", campo: "activosCirculantes", v2023: 2_541_000, v2024: 2_805_250, v2025: 3_204_750, varAbs: 399_500, varPct: 14.24, at2024: 40.16, at2025: 41.12 },
  { clave: "activosFijosBrutos", nombre: "Activos fijos brutos", campo: "activosFijosBrutos", v2023: 5_680_000, v2024: 6_010_000, v2025: 6_785_000, varAbs: 775_000, varPct: 12.9, at2024: 86.04, at2025: 87.06 },
  { clave: "activosFijosNetos", nombre: "Activos fijos netos", campo: "activosFijosNetos", v2023: 3_730_000, v2024: 3_730_000, v2025: 4_123_000, varAbs: 393_000, varPct: 10.54, at2024: 53.4, at2025: 52.9 },
  { clave: "intangiblesBrutos", nombre: "Activos intangibles brutos", campo: "intangiblesBrutos", v2023: 320_000, v2024: 350_000, v2025: 410_000, varAbs: 60_000, varPct: 17.14, at2024: 5.01, at2025: 5.26 },
  { clave: "inversionesLargoPlazo", nombre: "Inversiones a largo plazo", campo: "inversionesLargoPlazo", v2023: 250_000, v2024: 250_000, v2025: 250_000, varAbs: 0, varPct: 0.0, at2024: 3.58, at2025: 3.21 },
  { clave: "otrosActivos", nombre: "Total otros activos (neto)", campo: "otrosActivos", v2023: 460_000, v2024: 450_000, v2025: 466_000, varAbs: 16_000, varPct: 3.56, at2024: 6.44, at2025: 5.98 },
  { clave: "totalActivos", nombre: "Total activos", campo: "totalActivos", v2023: 6_731_000, v2024: 6_985_250, v2025: 7_793_750, varAbs: 808_500, varPct: 11.57, at2024: 100.0, at2025: 100.0 },
  { clave: "cuentasPorPagar", nombre: "Cuentas por pagar a proveedores", campo: "cuentasPorPagar", v2023: 610_000, v2024: 655_000, v2025: 780_000, varAbs: 125_000, varPct: 19.08, at2024: 9.38, at2025: 10.01 },
  { clave: "documentosPorPagar", nombre: "Documentos por pagar", campo: "documentosPorPagar", v2023: 300_000, v2024: 350_000, v2025: 520_000, varAbs: 170_000, varPct: 48.57, at2024: 5.01, at2025: 6.67 },
  { clave: "gastosAcumulados", nombre: "Gastos acumulados por pagar", campo: "gastosAcumulados", v2023: 185_000, v2024: 198_000, v2025: 214_000, varAbs: 16_000, varPct: 8.08, at2024: 2.83, at2025: 2.75 },
  { clave: "isrPorPagar", nombre: "ISR por pagar", campo: "isrPorPagar", v2023: 95_000, v2024: 110_000, v2025: 88_000, varAbs: -22_000, varPct: -20.0, at2024: 1.57, at2025: 1.13 },
  { clave: "porcionCorrienteDeudaLP", nombre: "Porción corriente deuda LP", campo: "porcionCorrienteDeudaLP", v2023: 200_000, v2024: 200_000, v2025: 250_000, varAbs: 50_000, varPct: 25.0, at2024: 2.86, at2025: 3.21 },
  { clave: "dividendosPorPagar", nombre: "Dividendos por pagar", campo: "dividendosPorPagar", v2023: 40_000, v2024: 46_000, v2025: 40_000, varAbs: -6_000, varPct: -13.04, at2024: 0.66, at2025: 0.51 },
  { clave: "pasivosCirculantes", nombre: "Total pasivos circulantes", campo: "pasivosCirculantes", v2023: 1_430_000, v2024: 1_559_000, v2025: 1_892_000, varAbs: 333_000, varPct: 21.36, at2024: 22.32, at2025: 24.28 },
  { clave: "totalPasivos", nombre: "Total pasivos", campo: "totalPasivos", v2023: 3_630_000, v2024: 3_609_000, v2025: 4_292_000, varAbs: 683_000, varPct: 18.92, at2024: 51.67, at2025: 55.07 },
  { clave: "utilidadesRetenidas", nombre: "Utilidades retenidas", campo: "utilidadesRetenidas", v2023: 1_701_000, v2024: 1_976_250, v2025: 2_101_750, varAbs: 125_500, varPct: 6.35, at2024: 28.29, at2025: 26.97 },
  { clave: "totalCapital", nombre: "Total capital contable", campo: "totalCapital", v2023: 3_101_000, v2024: 3_376_250, v2025: 3_501_750, varAbs: 125_500, varPct: 3.72, at2024: 48.33, at2025: 44.93 },
  { clave: "totalPasivosYCapital", nombre: "Total pasivos y capital", campo: "totalPasivosYCapital", v2023: 6_731_000, v2024: 6_985_250, v2025: 7_793_750, varAbs: 808_500, varPct: 11.57, at2024: 100.0, at2025: 100.0 },
];

describe("A.2 Balance general (Altamira 2023/2024/2025)", () => {
  for (const fila of LINEAS_BALANCE) {
    test(`${fila.nombre}: importes, variación y % del activo total`, () => {
      expect(balanceGeneral.t2[fila.campo]).toBe(fila.v2023);
      expect(balanceGeneral.t1[fila.campo]).toBe(fila.v2024);
      expect(balanceGeneral.t[fila.campo]).toBe(fila.v2025);

      const analizada = buscarFila("balance", fila.clave);
      expect(analizada.valorT1).toBe(fila.v2024);
      expect(analizada.valorT).toBe(fila.v2025);
      expect(analizada.horizontal.absoluta).toBe(fila.varAbs);
      expectPct(analizada.horizontal.porcentual, fila.varPct);
      expectPct(analizada.vertical.t1, fila.at2024);
      expectPct(analizada.vertical.t, fila.at2025);
    });
  }

  test("Préstamo bancario LP: 1,400,000 / 1,250,000 / 1,600,000 (bonos de 800,000 aparte)", () => {
    // A.2 muestra solo el préstamo; los bonos (800,000 constantes) entran en el
    // total de pasivos y en la línea de deuda LP del balance calculado.
    const prestamo = altamiraFixture.cuentas.find(
      (cuenta) => cuenta.nombre === "Préstamo bancario a largo plazo",
    );
    expect(prestamo?.saldoT2).toBe(1_400_000);

    const analizada = buscarFila(
      "balance",
      "cuenta:PLP-DEUDA:Préstamo bancario a largo plazo",
    );
    expect(analizada.valorT1).toBe(1_250_000);
    expect(analizada.valorT).toBe(1_600_000);
    expect(analizada.horizontal.absoluta).toBe(350_000);
    expectPct(analizada.horizontal.porcentual, 28.0);
    expectPct(analizada.vertical.t1, 17.89);
    expectPct(analizada.vertical.t, 20.53);

    // Deuda LP total = préstamo + bonos 800,000.
    expect(balanceGeneral.t2.deudaLargoPlazo).toBe(2_200_000);
    expect(balanceGeneral.t1.deudaLargoPlazo).toBe(2_050_000);
    expect(balanceGeneral.t.deudaLargoPlazo).toBe(2_400_000);
  });

  test("conciliación de utilidades retenidas 2024 y 2025", () => {
    const { t, t1 } = conciliarUtilidadesRetenidas(porRubro, estadoResultados);

    // 2024: 1,701,000 + 458,250 − 183,000 = 1,976,250.
    expect(t1.saldoInicial).toBe(1_701_000);
    expect(t1.utilidadNeta).toBe(458_250);
    expect(t1.dividendosDeclarados).toBe(183_000);
    expect(t1.saldoFinalCalculado).toBe(1_976_250);
    expect(t1.saldoEnBalance).toBe(1_976_250);
    expect(t1.diferencia).toBe(0);

    // 2025: 1,976,250 + 208,500 − 83,000 = 2,101,750.
    expect(t.saldoInicial).toBe(1_976_250);
    expect(t.utilidadNeta).toBe(208_500);
    expect(t.dividendosDeclarados).toBe(83_000);
    expect(t.saldoFinalCalculado).toBe(2_101_750);
    expect(t.saldoEnBalance).toBe(2_101_750);
    expect(t.diferencia).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// A.3 — Flujo de efectivo indirecto
// ---------------------------------------------------------------------------

interface FilaFlujo {
  readonly campo: keyof typeof flujoEfectivo.t;
  readonly nombre: string;
  readonly v2024: number;
  readonly v2025: number;
}

const LINEAS_FLUJO: readonly FilaFlujo[] = [
  { campo: "utilidadNeta", nombre: "Utilidad neta", v2024: 458_250, v2025: 208_500 },
  { campo: "depreciacion", nombre: "(+) Depreciación", v2024: 330_000, v2025: 382_000 },
  { campo: "amortizacion", nombre: "(+) Amortización", v2024: 40_000, v2025: 44_000 },
  { campo: "deltaCuentasPorCobrarNetas", nombre: "Δ CxC neta", v2024: -77_000, v2025: -267_000 },
  { campo: "deltaInventarios", nombre: "Δ Inventarios", v2024: -85_000, v2025: -285_000 },
  { campo: "deltaOtrosActivosCirculantes", nombre: "Δ Pagados anticipado", v2024: -5_000, v2025: -7_000 },
  { campo: "deltaCuentasPorPagar", nombre: "Δ CxP", v2024: 45_000, v2025: 125_000 },
  { campo: "deltaGastosAcumulados", nombre: "Δ Gastos acumulados", v2024: 13_000, v2025: 16_000 },
  { campo: "deltaIsrPorPagar", nombre: "Δ ISR por pagar", v2024: 15_000, v2025: -22_000 },
  { campo: "flujoOperacion", nombre: "Flujo neto de operación", v2024: 734_250, v2025: 194_500 },
  { campo: "compraActivosFijos", nombre: "Compra de activos fijos", v2024: -330_000, v2025: -775_000 },
  { campo: "compraIntangibles", nombre: "Compra de intangibles", v2024: -30_000, v2025: -60_000 },
  { campo: "variacionValoresNegociables", nombre: "Venta de valores negociables", v2024: 30_000, v2025: 60_000 },
  { campo: "variacionInversionesLargoPlazo", nombre: "Δ Inversiones LP", v2024: 0, v2025: 0 },
  { campo: "flujoInversion", nombre: "Flujo neto de inversión", v2024: -330_000, v2025: -775_000 },
  { campo: "deltaDocumentosPorPagar", nombre: "Δ Documentos por pagar", v2024: 50_000, v2025: 170_000 },
  { campo: "deltaDeudaLargoPlazoMasPorcion", nombre: "Δ Deuda bancaria LP (incl. porción corriente)", v2024: -150_000, v2025: 400_000 },
  { campo: "dividendosPagados", nombre: "Dividendos pagados", v2024: -177_000, v2025: -89_000 },
  { campo: "flujoFinanciamiento", nombre: "Flujo neto de financiamiento", v2024: -277_000, v2025: 481_000 },
  { campo: "variacionNetaEfectivo", nombre: "Variación neta de efectivo", v2024: 127_250, v2025: -99_500 },
  { campo: "cajaInicio", nombre: "Caja inicial", v2024: 310_000, v2025: 437_250 },
  { campo: "cajaFin", nombre: "Caja final", v2024: 437_250, v2025: 337_750 },
  { campo: "cambioCaja", nombre: "Cambio en Caja y bancos (balance)", v2024: 127_250, v2025: -99_500 },
  { campo: "diferencia", nombre: "Conciliación de caja (debe ser 0)", v2024: 0, v2025: 0 },
  { campo: "flujoEfectivoLibre", nombre: "Flujo de efectivo libre (FEL)", v2024: 227_250, v2025: -669_500 },
];

describe("A.3 Flujo de efectivo indirecto (Altamira 2024/2025)", () => {
  for (const fila of LINEAS_FLUJO) {
    test(`${fila.nombre}: 2024 y 2025`, () => {
      expect(flujoEfectivo.t1[fila.campo]).toBe(fila.v2024);
      expect(flujoEfectivo.t[fila.campo]).toBe(fila.v2025);
    });
  }

  test("Δ Bonos = 0 y la variación de deuda LP incluye préstamo y porción corriente", () => {
    const bonos = altamiraFixture.cuentas.find((cuenta) => cuenta.nombre === "Bonos por pagar");
    expect(bonos?.saldoT2).toBe(800_000);
    expect(bonos?.saldoT1).toBe(800_000);
    expect(bonos?.haberT).toBe(800_000);

    // 2024: Δ préstamo LP (1,250,000 − 1,400,000) + Δ porción (0) + Δ bonos (0).
    expect(flujoEfectivo.t1.deltaDeudaLargoPlazoMasPorcion).toBe(-150_000);
    // 2025: Δ préstamo LP (1,600,000 − 1,250,000) + Δ porción (250,000 − 200,000) + Δ bonos (0).
    expect(flujoEfectivo.t.deltaDeudaLargoPlazoMasPorcion).toBe(400_000);
  });

  test("las secciones suman a la variación neta y esta concilia con el cambio de caja", () => {
    for (const anio of [flujoEfectivo.t1, flujoEfectivo.t]) {
      expect(anio.flujoOperacion + anio.flujoInversion + anio.flujoFinanciamiento).toBe(
        anio.variacionNetaEfectivo,
      );
      expect(anio.variacionNetaEfectivo).toBe(anio.cambioCaja);
      expect(anio.diferencia).toBe(0);
    }
  });

  test("FEL = flujo de operación − compra de AF bruto − dividendos pagados", () => {
    // 2024: 734,250 − 330,000 − 177,000 = 227,250.
    expect(flujoEfectivo.t1.flujoOperacion - 330_000 - 177_000).toBe(227_250);
    // 2025: 194,500 − 775,000 − 89,000 = −669,500.
    expect(flujoEfectivo.t.flujoOperacion - 775_000 - 89_000).toBe(-669_500);
  });
});
