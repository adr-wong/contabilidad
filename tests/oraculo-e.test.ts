/**
 * Oráculo Anexo E — caso de prueba genérico "Comercial Ejemplo, S.A.".
 *
 * Los valores esperados son constantes literales tomadas de
 * `specs/anexo-E-caso-prueba-generico.md` (§E.2–E.4), no derivadas del motor
 * ni de los resultados que este produce. Se comparan a la precisión publicada:
 * montos al dólar (igualdad exacta), porcentajes a 2 decimales y UPA/DPA a 4
 * decimales donde el anexo los publica así.
 *
 * Año t = 2025; año t−1 = 2024; año t−2 = 2023 (balance de apertura).
 */

import { describe, expect, test } from "bun:test";
import { genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type EstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import {
  calcularBalanceGeneral,
  conciliarUtilidadesRetenidas,
  type BalanceGeneral,
} from "../src/domain/balance-general";
import { calcularFlujoEfectivo, type FlujoEfectivo } from "../src/domain/flujo-efectivo";
import {
  calcularRazones,
  type CodigoRazon,
  type ColorSemaforo,
  type ParametrosRazones,
  type Razones,
} from "../src/domain/razones";
import { calcularDuPont, type DuPont } from "../src/domain/dupont";
import {
  calcularIndicadoresComplementarios,
  type IndicadoresComplementarios,
  type Producto,
} from "../src/domain/indicadores-complementarios";
import {
  alertaDe,
  alertas,
  validarVA1,
  validarVA6,
  validarVA7,
  validarVA8,
  type ResultadoValidacion,
} from "../src/domain/validaciones";
import {
  alertaDeBalance,
  alertasBalance,
  validarBalanceGeneral,
} from "../src/domain/validaciones-balance";
import { alertaDeVA9, validarVA9 } from "../src/domain/validaciones-t1";

// ---------------------------------------------------------------------------
// Pipeline del motor con el fixture genérico (mismas APIs que producción)
// ---------------------------------------------------------------------------

const parametrosEr: ParametrosEstadoResultados = {
  tasaIsr: genericFixture.parametros.tasaIsr,
  accionesT: genericFixture.parametros.accionesT,
  accionesT1: genericFixture.parametros.accionesT1,
};

const parametrosRazones: ParametrosRazones = {
  diasAnio: genericFixture.parametros.diasAnio,
  umbralAmarillo: genericFixture.parametros.umbralAmarillo,
};

const { porRubro, sinClasificar } = agregarPorRubro(genericFixture.cuentas);
const estadoResultados: EstadoResultados = calcularEstadoResultados(porRubro, parametrosEr);
const balanceGeneral: BalanceGeneral = calcularBalanceGeneral(porRubro, estadoResultados);
const flujoEfectivo: FlujoEfectivo = calcularFlujoEfectivo(porRubro, estadoResultados);
const razones: Razones = calcularRazones(
  porRubro,
  estadoResultados,
  balanceGeneral,
  genericFixture.industria,
  parametrosRazones,
);
const dupont: DuPont = calcularDuPont(razones);

const productos: Producto[] = genericFixture.productos.map((p) => ({
  nombre: p.nombre,
  unidades: p.unidadesT,
  precio: p.precioT,
}));

const indicadores: IndicadoresComplementarios = calcularIndicadoresComplementarios({
  porRubro,
  estadoResultados,
  balanceGeneral,
  flujoEfectivo,
  razones,
  dupont,
  parametros: {
    tasaIsr: genericFixture.parametros.tasaIsr,
    diasAnio: genericFixture.parametros.diasAnio,
    accionesT: genericFixture.parametros.accionesT,
    accionesT1: genericFixture.parametros.accionesT1,
    precioMercado: genericFixture.parametros.precioMercado,
  },
  productos,
  industria: genericFixture.industria,
});

const conciliacion = conciliarUtilidadesRetenidas(porRubro, estadoResultados);

// ---------------------------------------------------------------------------
// Helpers: igualdad exacta al dólar y redondeo exacto a precisión publicada
// ---------------------------------------------------------------------------

/** Redondea a los decimales publicados; falla si el motor devolvió N/D. */
function redondear(actual: number | null, decimales: number, etiqueta: string): number {
  if (actual === null) throw new Error(`${etiqueta}: el motor devolvió N/D (null)`);
  return Number(actual.toFixed(decimales));
}

/** Monto publicado al dólar: igualdad exacta, sin tolerancias. */
function expectDolares(actual: number | null, esperado: number, etiqueta: string): void {
  if (actual === null) throw new Error(`${etiqueta}: monto inesperadamente N/D (null)`);
  expect(actual, etiqueta).toBe(esperado);
}

/**
 * Monto derivado de un porcentaje (p. ej. × 0.7) publicado al dólar: se
 * redondea a la precisión publicada (0 decimales) y se exige igualdad exacta.
 */
function expectDolaresRedondeados(actual: number | null, esperado: number, etiqueta: string): void {
  if (actual === null) throw new Error(`${etiqueta}: monto inesperadamente N/D (null)`);
  expect(Number(actual.toFixed(0)), etiqueta).toBe(esperado);
}

/** Compara una fracción del motor con un porcentaje publicado a 2 decimales. */
function expectPct(actual: number | null, esperadoPct: number, etiqueta: string): void {
  if (actual === null) throw new Error(`${etiqueta}: porcentaje inesperadamente N/D (null)`);
  expect(redondear(actual * 100, 2, etiqueta), etiqueta).toBe(esperadoPct);
}

/** Compara un número del motor a los decimales publicados (redondeo exacto). */
function expectDecimal(
  actual: number | null,
  esperado: number,
  decimales: number,
  etiqueta: string,
): void {
  expect(redondear(actual, decimales, etiqueta), etiqueta).toBe(esperado);
}

/** Puntos porcentuales publicados: el motor entrega fracción, el anexo p.p. */
function expectPuntosPorcentuales(
  actual: number | null,
  esperadoPp: number,
  etiqueta: string,
): void {
  if (actual === null) throw new Error(`${etiqueta}: efecto inesperadamente N/D (null)`);
  expect(redondear(actual * 100, 2, etiqueta), etiqueta).toBe(esperadoPp);
}

interface FilaDolares {
  readonly etiqueta: string;
  readonly t1: number;
  readonly t: number;
  readonly actualT1: number;
  readonly actualT: number;
}

function probarFilas(filas: readonly FilaDolares[]): void {
  for (const fila of filas) {
    test(`${fila.etiqueta}: t−1 y t al dólar`, () => {
      expectDolares(fila.actualT1, fila.t1, `${fila.etiqueta} t−1`);
      expectDolares(fila.actualT, fila.t, `${fila.etiqueta} t`);
    });
  }
}

// ---------------------------------------------------------------------------
// E.1 — Genericidad: 27 cuentas, 3 productos, ISR 30%, PC-OTROS operativo
// ---------------------------------------------------------------------------

describe("E.1 Caso genérico: estructura distinta a Altamira", () => {
  test("27 cuentas, 3 productos, 13 promedios de industria e ISR 30%", () => {
    expect(genericFixture.cuentas).toHaveLength(27);
    expect(genericFixture.productos).toHaveLength(3);
    expect(genericFixture.industria).toHaveLength(13);
    expect(genericFixture.parametros.tasaIsr).toBe(0.3);
    expect(genericFixture.parametros.accionesT).toBe(60_000);
    expect(genericFixture.parametros.accionesT1).toBe(60_000);
    expect(genericFixture.parametros.precioMercado).toBeNull();
  });

  test("ventas por producto concilian con las ventas brutas (3 productos)", () => {
    expect(indicadores.d.hayProductos).toBe(true);
    expect(indicadores.d.productos).toHaveLength(3);
    expect(indicadores.d.productos.map((p) => [p.nombre, p.ventas])).toEqual([
      ["Línea A", 1_800_000],
      ["Línea B", 1_440_000],
      ["Línea C", 960_000],
    ]);
    expect(indicadores.d.totalVentas).toBe(4_200_000);
    expect(indicadores.d.ventasBrutas).toBe(4_200_000);
    expect(indicadores.d.diferencia).toBe(0);
    expectPct(indicadores.d.productos[0]!.participacion, 42.86, "participación Línea A");
    expectPct(indicadores.d.productos[1]!.participacion, 34.29, "participación Línea B");
    expectPct(indicadores.d.productos[2]!.participacion, 22.86, "participación Línea C");
  });

  test("ISR calculado al 30% y conciliado con la balanza", () => {
    expect(estadoResultados.t1.isr).toBe(113_100);
    expect(estadoResultados.t.isr).toBe(95_400);
    expect(estadoResultados.t1.isr).toBeCloseTo(0.3 * 377_000, 10);
    expect(estadoResultados.t.isr).toBeCloseTo(0.3 * 318_000, 10);
  });

  test("PC-OTROS (anticipos de clientes) es operativo en balance y flujo", () => {
    // Es la única cuenta de ese rubro: 22,000 (t), 15,000 (t−1), 0 (t−2).
    expect(balanceGeneral.t.otrosPasivosCirculantes).toBe(22_000);
    expect(balanceGeneral.t1.otrosPasivosCirculantes).toBe(15_000);
    expect(balanceGeneral.t2.otrosPasivosCirculantes).toBe(0);

    // Aporte al flujo indirecto: +7,000 en t y +15,000 en t−1.
    expect(flujoEfectivo.t.deltaOtrosPasivosCirculantes).toBe(7_000);
    expect(flujoEfectivo.t1.deltaOtrosPasivosCirculantes).toBe(15_000);

    // Forma parte de los pasivos circulantes publicados en E.2.
    expect(balanceGeneral.t.pasivosCirculantes).toBe(795_000);
    expect(balanceGeneral.t1.pasivosCirculantes).toBe(555_000);
  });
});

// ---------------------------------------------------------------------------
// E.2 — Estados financieros y flujo de efectivo
// ---------------------------------------------------------------------------

describe("E.2 Estado de resultados (2024/2025)", () => {
  probarFilas([
    { etiqueta: "Ventas netas", t1: 3_740_000, t: 4_116_000, actualT1: estadoResultados.t1.ventasNetas, actualT: estadoResultados.t.ventasNetas },
    { etiqueta: "Costo de ventas", t1: 2_394_000, t: 2_730_000, actualT1: estadoResultados.t1.costoVentas, actualT: estadoResultados.t.costoVentas },
    { etiqueta: "Utilidad bruta", t1: 1_346_000, t: 1_386_000, actualT1: estadoResultados.t1.utilidadBruta, actualT: estadoResultados.t.utilidadBruta },
    { etiqueta: "Gastos de operación", t1: 935_000, t: 1_005_000, actualT1: estadoResultados.t1.gastosOperacion, actualT: estadoResultados.t.gastosOperacion },
    { etiqueta: "UAII", t1: 411_000, t: 381_000, actualT1: estadoResultados.t1.utilidadOperacion, actualT: estadoResultados.t.utilidadOperacion },
    { etiqueta: "UAI", t1: 377_000, t: 318_000, actualT1: estadoResultados.t1.utilidadAntesImpuestos, actualT: estadoResultados.t.utilidadAntesImpuestos },
    { etiqueta: "ISR (30%)", t1: 113_100, t: 95_400, actualT1: estadoResultados.t1.isr, actualT: estadoResultados.t.isr },
    { etiqueta: "Utilidad neta", t1: 263_900, t: 222_600, actualT1: estadoResultados.t1.utilidadNeta, actualT: estadoResultados.t.utilidadNeta },
  ]);

  test("UPA publicada a 4 decimales", () => {
    expectDecimal(estadoResultados.t1.utilidadPorAccion, 4.3983, 4, "UPA 2024");
    expectDecimal(estadoResultados.t.utilidadPorAccion, 3.71, 4, "UPA 2025");
  });
});

describe("E.2 Balance general (2024/2025 y apertura 2023)", () => {
  probarFilas([
    { etiqueta: "Activos circulantes", t1: 1_608_900, t: 2_126_500, actualT1: balanceGeneral.t1.activosCirculantes, actualT: balanceGeneral.t.activosCirculantes },
    { etiqueta: "Activos fijos netos", t1: 500_000, t: 505_000, actualT1: balanceGeneral.t1.activosFijosNetos, actualT: balanceGeneral.t.activosFijosNetos },
    { etiqueta: "Total activos", t1: 2_108_900, t: 2_631_500, actualT1: balanceGeneral.t1.totalActivos, actualT: balanceGeneral.t.totalActivos },
    { etiqueta: "Pasivos circulantes", t1: 555_000, t: 795_000, actualT1: balanceGeneral.t1.pasivosCirculantes, actualT: balanceGeneral.t.pasivosCirculantes },
    { etiqueta: "Total pasivos", t1: 855_000, t: 1_195_000, actualT1: balanceGeneral.t1.totalPasivos, actualT: balanceGeneral.t.totalPasivos },
    { etiqueta: "Utilidades retenidas (cerradas)", t1: 653_900, t: 836_500, actualT1: balanceGeneral.t1.utilidadesRetenidas, actualT: balanceGeneral.t.utilidadesRetenidas },
    { etiqueta: "Capital contable", t1: 1_253_900, t: 1_436_500, actualT1: balanceGeneral.t1.totalCapital, actualT: balanceGeneral.t.totalCapital },
  ]);

  test("total de activos t−2 (balance de apertura) = 1,873,000", () => {
    expect(balanceGeneral.t2.totalActivos).toBe(1_873_000);
  });

  test("conciliación de utilidades retenidas en t y t−1", () => {
    expect(conciliacion.t1.saldoInicial).toBe(420_000);
    expect(conciliacion.t1.utilidadNeta).toBe(263_900);
    expect(conciliacion.t1.dividendosDeclarados).toBe(30_000);
    expect(conciliacion.t1.saldoFinalCalculado).toBe(653_900);
    expect(conciliacion.t1.saldoEnBalance).toBe(653_900);
    expect(conciliacion.t1.diferencia).toBe(0);

    expect(conciliacion.t.saldoInicial).toBe(653_900);
    expect(conciliacion.t.utilidadNeta).toBe(222_600);
    expect(conciliacion.t.dividendosDeclarados).toBe(40_000);
    expect(conciliacion.t.saldoFinalCalculado).toBe(836_500);
    expect(conciliacion.t.saldoEnBalance).toBe(836_500);
    expect(conciliacion.t.diferencia).toBe(0);
  });
});

describe("E.2 Flujo de efectivo indirecto (2024/2025)", () => {
  probarFilas([
    { etiqueta: "Flujo neto de operación", t1: 340_900, t: 147_600, actualT1: flujoEfectivo.t1.flujoOperacion, actualT: flujoEfectivo.t.flujoOperacion },
    { etiqueta: "Flujo neto de inversión", t1: -160_000, t: -100_000, actualT1: flujoEfectivo.t1.flujoInversion, actualT: flujoEfectivo.t.flujoInversion },
    { etiqueta: "Flujo neto de financiamiento", t1: -80_000, t: 210_000, actualT1: flujoEfectivo.t1.flujoFinanciamiento, actualT: flujoEfectivo.t.flujoFinanciamiento },
    { etiqueta: "Variación neta de efectivo", t1: 100_900, t: 257_600, actualT1: flujoEfectivo.t1.variacionNetaEfectivo, actualT: flujoEfectivo.t.variacionNetaEfectivo },
    { etiqueta: "Cambio en Bancos (balance)", t1: 100_900, t: 257_600, actualT1: flujoEfectivo.t1.cambioCaja, actualT: flujoEfectivo.t.cambioCaja },
    // E.2 publica el importe pagado como magnitud positiva; el motor lo expone
    // firmado (salida de efectivo → negativo). Se compara la magnitud, pero el
    // signo se verifica aparte en la prueba "dividendos firmados".
    { etiqueta: "Dividendos pagados (importe pagado)", t1: 30_000, t: 40_000, actualT1: -flujoEfectivo.t1.dividendosPagados, actualT: -flujoEfectivo.t.dividendosPagados },
    { etiqueta: "Flujo de efectivo libre", t1: 150_900, t: 7_600, actualT1: flujoEfectivo.t1.flujoEfectivoLibre, actualT: flujoEfectivo.t.flujoEfectivoLibre },
  ]);

  test("conciliación de caja: diferencia 0 en ambos periodos", () => {
    expect(flujoEfectivo.t1.diferencia).toBe(0);
    expect(flujoEfectivo.t.diferencia).toBe(0);
    expect(flujoEfectivo.t1.cajaInicio).toBe(512_000);
    expect(flujoEfectivo.t1.cajaFin).toBe(612_900);
    expect(flujoEfectivo.t.cajaInicio).toBe(612_900);
    expect(flujoEfectivo.t.cajaFin).toBe(870_500);
  });

  test("dividendos pagados firmados y composición del financiamiento", () => {
    // Convención de signo (spec 02 §3): dividendos pagados = −(div. por pagar₀
    // + declarados − div. por pagar₁), es decir, salida de efectivo negativa.
    // E.2 solo publica el importe (30,000 / 40,000); aquí se fija el signo para
    // que un motor que devolviera +30,000/+40,000 NO pase inadvertido.
    expect(flujoEfectivo.t1.dividendosPagados).toBe(-30_000);
    expect(flujoEfectivo.t.dividendosPagados).toBe(-40_000);
    expect(-flujoEfectivo.t1.dividendosPagados).toBe(30_000);
    expect(-flujoEfectivo.t.dividendosPagados).toBe(40_000);

    // El caso genérico no tiene dividendos por pagar: lo pagado iguala lo
    // declarado en el ER (CAP-DIVDEC) en cada año.
    expect(flujoEfectivo.t1.dividendosPagados).toBe(
      -conciliacion.t1.dividendosDeclarados,
    );
    expect(flujoEfectivo.t.dividendosPagados).toBe(-conciliacion.t.dividendosDeclarados);

    // Composición del financiamiento publicada en E.2:
    // t−1: Δ PC-DOCS 0 + Δ préstamo LP (incl. porción corriente) −50,000
    //      + dividendos −30,000 = −80,000.
    // t:   Δ PC-DOCS +150,000 + Δ préstamo LP +100,000
    //      + dividendos −40,000 = +210,000.
    expect(flujoEfectivo.t1.deltaDocumentosPorPagar).toBe(0);
    expect(flujoEfectivo.t1.deltaDeudaLargoPlazoMasPorcion).toBe(-50_000);
    expect(flujoEfectivo.t1.flujoFinanciamiento).toBe(-80_000);

    expect(flujoEfectivo.t.deltaDocumentosPorPagar).toBe(150_000);
    expect(flujoEfectivo.t.deltaDeudaLargoPlazoMasPorcion).toBe(100_000);
    expect(flujoEfectivo.t.flujoFinanciamiento).toBe(210_000);

    // La sección de financiamiento es exactamente la suma de sus partidas.
    expect(
      flujoEfectivo.t1.deltaDocumentosPorPagar +
        flujoEfectivo.t1.deltaDeudaLargoPlazoMasPorcion +
        flujoEfectivo.t1.deltaOtrosPasivosLargoPlazo +
        flujoEfectivo.t1.deltaCapitalSocial +
        flujoEfectivo.t1.dividendosPagados,
    ).toBe(flujoEfectivo.t1.flujoFinanciamiento);
    expect(
      flujoEfectivo.t.deltaDocumentosPorPagar +
        flujoEfectivo.t.deltaDeudaLargoPlazoMasPorcion +
        flujoEfectivo.t.deltaOtrosPasivosLargoPlazo +
        flujoEfectivo.t.deltaCapitalSocial +
        flujoEfectivo.t.dividendosPagados,
    ).toBe(flujoEfectivo.t.flujoFinanciamiento);

    // Variación neta = operación + inversión + financiamiento (E.2).
    for (const anio of [flujoEfectivo.t1, flujoEfectivo.t]) {
      expect(
        anio.flujoOperacion + anio.flujoInversion + anio.flujoFinanciamiento,
      ).toBe(anio.variacionNetaEfectivo);
    }
  });
});

// ---------------------------------------------------------------------------
// E.3 — 13 razones, industria y semáforo
// ---------------------------------------------------------------------------

interface FilaRazonE {
  readonly numero: number;
  readonly codigo: CodigoRazon;
  readonly industria: number | null;
  readonly v2024: number;
  readonly v2025: number;
  readonly sem2024: ColorSemaforo;
  readonly sem2025: ColorSemaforo;
  readonly esPorcentaje: boolean;
}

const FILAS_E3: readonly FilaRazonE[] = [
  { numero: 1, codigo: "margenUtilidad", industria: 0.05, v2024: 7.06, v2025: 5.41, sem2024: "verde", sem2025: "verde", esPorcentaje: true },
  { numero: 2, codigo: "roa", industria: null, v2024: 12.51, v2025: 8.46, sem2024: "gris", sem2025: "gris", esPorcentaje: true },
  { numero: 3, codigo: "roe", industria: 0.15, v2024: 21.05, v2025: 15.5, sem2024: "verde", sem2025: "verde", esPorcentaje: true },
  { numero: 4, codigo: "rotacionCxc", industria: 8, v2024: 8.2, v2025: 6.95, sem2024: "verde", sem2025: "rojo", esPorcentaje: false },
  { numero: 5, codigo: "periodoPromedioCobranza", industria: 45, v2024: 43.89, v2025: 51.78, sem2024: "verde", sem2025: "rojo", esPorcentaje: false },
  { numero: 6, codigo: "rotacionInventario", industria: 5, v2024: 7.19, v2025: 6.43, sem2024: "verde", sem2025: "verde", esPorcentaje: false },
  { numero: 7, codigo: "rotacionActivosFijos", industria: null, v2024: 7.48, v2025: 8.15, sem2024: "gris", sem2025: "gris", esPorcentaje: false },
  { numero: 8, codigo: "rotacionActivosTotales", industria: 1.8, v2024: 1.77, v2025: 1.56, sem2024: "amarillo", sem2025: "rojo", esPorcentaje: false },
  { numero: 9, codigo: "razonCirculante", industria: 1.5, v2024: 2.9, v2025: 2.67, sem2024: "verde", sem2025: "verde", esPorcentaje: false },
  { numero: 10, codigo: "razonRapida", industria: 0.8, v2024: 1.96, v2025: 1.87, sem2024: "verde", sem2025: "verde", esPorcentaje: false },
  { numero: 11, codigo: "deudasActivos", industria: 0.55, v2024: 40.54, v2025: 45.41, sem2024: "verde", sem2025: "verde", esPorcentaje: true },
  { numero: 12, codigo: "interesGanado", industria: 5, v2024: 10.28, v2025: 5.29, sem2024: "verde", sem2025: "verde", esPorcentaje: false },
  { numero: 13, codigo: "coberturaCargosFijos", industria: 2, v2024: 2.69, v2025: 2.23, sem2024: "verde", sem2025: "verde", esPorcentaje: false },
];

describe("E.3 Las 13 razones y el semáforo contra la industria", () => {
  test("catálogo completo en el orden publicado", () => {
    expect(razones.razones).toHaveLength(13);
    expect(razones.razones.map((r) => r.numero)).toEqual(FILAS_E3.map((f) => f.numero));
    expect(razones.razones.map((r) => r.codigo)).toEqual(FILAS_E3.map((f) => f.codigo));
  });

  test("promedios de industria, con ROA y rotación de AF vacíos", () => {
    const enFixture = new Map<string, number | null>(
      genericFixture.industria.map((i) => [i.indicador, i.valor]),
    );
    for (const fila of FILAS_E3) {
      expect(enFixture.get(fila.codigo), `${fila.codigo} industria`).toBe(fila.industria);
    }
    expect(enFixture.get("roa")).toBeNull();
    expect(enFixture.get("rotacionActivosFijos")).toBeNull();
  });

  for (const fila of FILAS_E3) {
    test(`#${fila.numero} ${fila.codigo}: valores 2024/2025, industria y semáforo`, () => {
      const r = razones.porCodigo[fila.codigo];
      if (fila.esPorcentaje) {
        expectPct(r.t1.valor, fila.v2024, `${fila.codigo} 2024`);
        expectPct(r.t.valor, fila.v2025, `${fila.codigo} 2025`);
      } else {
        expectDecimal(r.t1.valor, fila.v2024, 2, `${fila.codigo} 2024`);
        expectDecimal(r.t.valor, fila.v2025, 2, `${fila.codigo} 2025`);
      }
      expect(r.t1.semaforo, `${fila.codigo} semáforo 2024`).toBe(fila.sem2024);
      expect(r.t.semaforo, `${fila.codigo} semáforo 2025`).toBe(fila.sem2025);
    });
  }

  test("ROA y rotación de AF se calculan pero quedan 'sin referencia' (gris)", () => {
    for (const codigo of ["roa", "rotacionActivosFijos"] as const) {
      const r = razones.porCodigo[codigo];
      expect(r.t1.valor).not.toBeNull();
      expect(r.t.valor).not.toBeNull();
      expect(r.t1.semaforo).toBe("gris");
      expect(r.t.semaforo).toBe("gris");
    }
  });
});

// ---------------------------------------------------------------------------
// E.4 — Du Pont descompuesto y complementarios
// ---------------------------------------------------------------------------

describe("E.4 Du Pont descompuesto", () => {
  test("ΔROE y efectos secuenciales en p.p.", () => {
    const { f } = indicadores;
    expectPuntosPorcentuales(f.efectoMargen, -4.92, "efecto margen");
    expectPuntosPorcentuales(f.efectoRotacion, -1.9, "efecto rotación");
    expectPuntosPorcentuales(f.efectoEndeudamiento, 1.27, "efecto endeudamiento");
    expectPuntosPorcentuales(f.deltaRoe, -5.55, "ΔROE");
    expectPuntosPorcentuales(f.deltaRoeDirecto, -5.55, "ΔROE directo");
    expect(f.coincide).toBe(true);
  });

  test("Du Pont reproduce ROA y ROE publicados en E.3", () => {
    expectPct(dupont.t1.roa, 12.51, "ROA Du Pont 2024");
    expectPct(dupont.t.roa, 8.46, "ROA Du Pont 2025");
    expectPct(dupont.t1.roe, 21.05, "ROE Du Pont 2024");
    expectPct(dupont.t.roe, 15.5, "ROE Du Pont 2025");
    expect(dupont.t1.coincide).toBe(true);
    expect(dupont.t.coincide).toBe(true);
  });
});

describe("E.4 Indicadores complementarios (t)", () => {
  test("a. escudo fiscal de la depreciación: 95,000 × 30% = 28,500", () => {
    expect(indicadores.a.gastoNoEfectivo).toBe(95_000);
    expect(indicadores.a.escudoFiscal).toBe(28_500);
    // UN + D&A × (1 − 30%) = 222,600 + 66,500; FO − escudo = 147,600 − 28,500.
    expect(indicadores.a.utilidadNetaSinGastos).toBe(289_100);
    expect(indicadores.a.flujoOperacionSinGastos).toBe(119_100);
  });

  test("b. intereses + arrendamientos antes/después de ISR: 252,000 / 176,400", () => {
    expectDolaresRedondeados(indicadores.b.total.antes, 252_000, "total antes");
    expectDolaresRedondeados(indicadores.b.total.despues, 176_400, "total después");
    expectDolaresRedondeados(indicadores.b.intereses.antes, 72_000, "intereses antes");
    expectDolaresRedondeados(indicadores.b.intereses.despues, 50_400, "intereses después");
    expectDolaresRedondeados(indicadores.b.arrendamientos.antes, 180_000, "arrendamientos antes");
    expectDolaresRedondeados(indicadores.b.arrendamientos.despues, 126_000, "arrendamientos después");
  });

  test("c. valor en libros por acción, UPA y DPA a 4 decimales", () => {
    expectDecimal(indicadores.c.t1.valorEnLibrosPorAccion, 20.9, 2, "valor libros 2024");
    expectDecimal(indicadores.c.t.valorEnLibrosPorAccion, 23.94, 2, "valor libros 2025");

    expectDecimal(indicadores.c.t1.utilidadPorAccion, 4.3983, 4, "UPA 2024");
    expectDecimal(indicadores.c.t.utilidadPorAccion, 3.71, 4, "UPA 2025");

    expectDecimal(indicadores.c.t1.dividendoPorAccion, 0.5, 4, "DPA 2024");
    expectDecimal(indicadores.c.t.dividendoPorAccion, 0.6667, 4, "DPA 2025");

    // Sin precio de mercado: P/U y precio/valor en libros N/D.
    expect(indicadores.c.t1.precioUtilidad).toBeNull();
    expect(indicadores.c.t.precioUtilidad).toBeNull();
    expect(indicadores.c.t1.precioValorEnLibros).toBeNull();
    expect(indicadores.c.t.precioValorEnLibros).toBeNull();
  });

  test("e. FO − UN (t) = (75,000) y top 3 de capital de trabajo", () => {
    expect(indicadores.e.t.diferencia).toBe(-75_000);
    expect(indicadores.e.t.top3CapitalTrabajo.map((p) => [p.concepto, p.valor])).toEqual([
      ["Cuentas por cobrar", -136_000],
      ["Inventarios", -120_000],
      ["Cuentas por pagar", 75_000],
    ]);
    // Control t−1: 340,900 − 263,900 = 77,000.
    expect(indicadores.e.t1.diferencia).toBe(77_000);
  });

  test("g. efectivo inmovilizado: (51.78 − 45) × ventas diarias = 77,500", () => {
    expectDecimal(indicadores.g.ventasDiarias, 11_433.33, 2, "ventas diarias 2025");
    expectDecimal(indicadores.g.ppcReal, 51.78, 2, "PPC 2025");
    expect(indicadores.g.ppcIndustria).toBe(45);
    expect(indicadores.g.estado).toBe("calculado");
    expect(indicadores.g.efectivoInmovilizado).toBe(77_500);
  });
});

// ---------------------------------------------------------------------------
// Validaciones no bloqueantes con el caso genérico
// ---------------------------------------------------------------------------

describe("Validaciones con el caso genérico", () => {
  const resultadosEntrada: readonly ResultadoValidacion[] = [
    validarVA1(genericFixture.cuentas),
    validarVA6(genericFixture.productos, genericFixture.cuentas),
    validarVA7(genericFixture.cuentas),
    validarVA8(genericFixture.cuentas),
  ];
  const resultadosBalance = validarBalanceGeneral(porRubro, estadoResultados, balanceGeneral);

  test("VA-1: Σ debe = Σ haber = 7,090,900", () => {
    const va1 = validarVA1(genericFixture.cuentas);
    expect(va1.totalDebe).toBe(7_090_900);
    expect(va1.totalHaber).toBe(7_090_900);
    expect(va1.diferencia).toBe(0);
    expect(va1.cumple).toBe(true);
  });

  test("VA-2 a VA-5: balance cuadrado en t, t−1 y t−2 e ISR conciliado", () => {
    expect(resultadosBalance.map((r) => [r.id, r.cumple])).toEqual([
      ["VA-2", true],
      ["VA-3", true],
      ["VA-4", true],
      ["VA-5", true],
    ]);
    expect(balanceGeneral.t.diferencia).toBe(0);
    expect(balanceGeneral.t1.diferencia).toBe(0);
    expect(balanceGeneral.t2.diferencia).toBe(0);
  });

  test("VA-6, VA-7 y VA-8 en verde; ninguna alerta no bloqueante", () => {
    expect(validarVA6(genericFixture.productos, genericFixture.cuentas).cumple).toBe(true);
    expect(validarVA7(genericFixture.cuentas).cumple).toBe(true);
    expect(sinClasificar).toHaveLength(0);
    expect(validarVA8(genericFixture.cuentas).cumple).toBe(true);
    expect(alertas(resultadosEntrada)).toHaveLength(0);
    expect(alertasBalance(resultadosBalance)).toHaveLength(0);
  });

  test("VA-9 no aplica sin cifras publicadas E7 y no emite alerta", () => {
    const va9 = validarVA9(
      genericFixture.parametros.cifrasPublicadasT1,
      estadoResultados,
      balanceGeneral,
      flujoEfectivo,
    );
    expect(va9.aplica).toBe(false);
    expect(va9.cumple).toBe(true);
    expect(va9.numeroDiferencias).toBe(0);
    expect(alertaDeVA9(va9)).toBeNull();
  });

  test("las validaciones no bloquean: un descuadre reporta alerta sin lanzar", () => {
    // Copia local: no modifica el fixture compartido ni los datos de entrada.
    const descuadradas = genericFixture.cuentas.map((cuenta, indice) =>
      indice === 0 ? { ...cuenta, haberT: cuenta.haberT + 1_000 } : cuenta,
    );
    const va1 = validarVA1(descuadradas);
    expect(va1.cumple).toBe(false);
    expect(va1.diferencia).toBe(-1_000);
    expect(alertaDe(va1)?.nivel).toBe("alerta");
    // El motor sigue calculando estados con los datos descuadrados.
    const { porRubro: rubrosDescuadrados } = agregarPorRubro(descuadradas);
    expect(() =>
      calcularEstadoResultados(rubrosDescuadrados, parametrosEr),
    ).not.toThrow();
  });
});
