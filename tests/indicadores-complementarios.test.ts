import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import { calcularFlujoEfectivo } from "../src/domain/flujo-efectivo";
import { calcularRazones, type ParametrosRazones } from "../src/domain/razones";
import { calcularDuPont } from "../src/domain/dupont";
import {
  calcularIndicadoresComplementarios,
  type IndicadoresComplementarios,
  type Producto,
} from "../src/domain/indicadores-complementarios";

function paramsEr(fixture: CasoFixture): ParametrosEstadoResultados {
  return {
    tasaIsr: fixture.parametros.tasaIsr,
    accionesT: fixture.parametros.accionesT,
    accionesT1: fixture.parametros.accionesT1,
  };
}

function paramsRazones(fixture: CasoFixture): ParametrosRazones {
  return {
    diasAnio: fixture.parametros.diasAnio,
    umbralAmarillo: fixture.parametros.umbralAmarillo,
  };
}

function productos(fixture: CasoFixture): Producto[] {
  return fixture.productos.map((p) => ({
    nombre: p.nombre,
    unidades: p.unidadesT,
    precio: p.precioT,
  }));
}

/** Corre el pipeline completo (rubros → ER → balance → flujo → razones → Du Pont) y
 *  calcula los indicadores complementarios para un fixture. */
function calcular(fixture: CasoFixture): IndicadoresComplementarios {
  const { porRubro } = agregarPorRubro(fixture.cuentas);
  const er = calcularEstadoResultados(porRubro, paramsEr(fixture));
  const balance = calcularBalanceGeneral(porRubro, er);
  const flujo = calcularFlujoEfectivo(porRubro, er);
  const razones = calcularRazones(porRubro, er, balance, fixture.industria, paramsRazones(fixture));
  const dupont = calcularDuPont(razones);

  return calcularIndicadoresComplementarios({
    porRubro,
    estadoResultados: er,
    balanceGeneral: balance,
    flujoEfectivo: flujo,
    razones,
    dupont,
    parametros: {
      tasaIsr: fixture.parametros.tasaIsr,
      diasAnio: fixture.parametros.diasAnio,
      accionesT: fixture.parametros.accionesT,
      accionesT1: fixture.parametros.accionesT1,
      precioMercado: fixture.parametros.precioMercado,
    },
    productos: productos(fixture),
    industria: fixture.industria,
  });
}

/** Extrae un valor no nulo (falla si es N/D). */
function num(v: number | null): number {
  expect(v).not.toBeNull();
  return v as number;
}

describe("indicadores complementarios (módulo 7): Altamira, anexo A.6", () => {
  test("a. escudo fiscal de la depreciación 2025", () => {
    const { a } = calcular(altamiraFixture);
    expect(a.gastoNoEfectivo).toBe(426_000);
    expect(a.escudoFiscal).toBe(106_500);
    expect(a.utilidadNetaSinGastos).toBe(528_000);
    expect(a.flujoOperacionSinGastos).toBe(88_000);
  });

  test("b. costo de intereses y arrendamientos después de impuestos", () => {
    const { b } = calcular(altamiraFixture);
    expect(b.intereses.antes).toBe(214_000);
    expect(b.intereses.despues).toBe(160_500);
    expect(b.arrendamientos.antes).toBe(156_000);
    expect(b.arrendamientos.despues).toBe(117_000);
    expect(b.total.antes).toBe(370_000);
    expect(b.total.despues).toBe(277_500);
  });

  test("c. valor en libros por acción, UPA, DPA y razón de pago", () => {
    const { c } = calcular(altamiraFixture);
    expect(num(c.t1.valorEnLibrosPorAccion)).toBeCloseTo(16.8813, 4);
    // Se conserva el cociente sin redondear; 17.51 es solo la presentación publicada.
    expect(num(c.t.valorEnLibrosPorAccion)).toBe(17.50875);
    expect(num(c.t1.utilidadPorAccion)).toBe(2.29125);
    expect(num(c.t.utilidadPorAccion)).toBeCloseTo(1.0425, 4);
    expect(num(c.t1.dividendoPorAccion)).toBeCloseTo(0.915, 4);
    expect(num(c.t.dividendoPorAccion)).toBeCloseTo(0.415, 4);
    expect(num(c.t1.razonPagoDividendos)).toBeCloseTo(0.3993, 4);
    expect(num(c.t.razonPagoDividendos)).toBeCloseTo(0.3981, 4);
    // Sin precio de mercado → P/U y precio/valor en libros quedan N/D.
    expect(c.t.precioUtilidad).toBeNull();
    expect(c.t.precioValorEnLibros).toBeNull();
    expect(c.t1.precioUtilidad).toBeNull();
    expect(c.t1.precioValorEnLibros).toBeNull();
  });

  test("d. conciliación de ventas por producto", () => {
    const { d } = calcular(altamiraFixture);
    expect(d.hayProductos).toBe(true);
    expect(d.productos).toHaveLength(2);
    expect(d.totalVentas).toBe(9_540_000);
    expect(d.ventasBrutas).toBe(9_540_000);
    expect(d.diferencia).toBe(0);

    expect(d.productos[0]!.nombre).toBe("Garrafones 5 gal");
    expect(d.productos[0]!.ventas).toBe(5_220_000);
    expect(num(d.productos[0]!.participacion)).toBeCloseTo(0.5472, 4);
    expect(d.productos[1]!.nombre).toBe("Cubetas industriales");
    expect(d.productos[1]!.ventas).toBe(4_320_000);
    expect(num(d.productos[1]!.participacion)).toBeCloseTo(0.4528, 4);
  });

  test("e. utilidad neta vs. flujo de operación y top 3 de capital de trabajo", () => {
    const { e } = calcular(altamiraFixture);

    // 2025 (t)
    expect(e.t.utilidadNeta).toBe(208_500);
    expect(e.t.flujoOperacion).toBe(194_500);
    expect(e.t.diferencia).toBe(-14_000);
    expect(e.t.gastosNoEfectivo).toBe(426_000);
    expect(e.t.capitalTrabajoNeto).toBe(-440_000);
    expect(e.t.top3CapitalTrabajo.map((p) => [p.concepto, p.valor])).toEqual([
      ["Inventarios", -285_000],
      ["Cuentas por cobrar", -267_000],
      ["Cuentas por pagar", 125_000],
    ]);

    // 2024 (t−1)
    expect(e.t1.diferencia).toBe(276_000);
    expect(e.t1.gastosNoEfectivo).toBe(370_000);
    expect(e.t1.capitalTrabajoNeto).toBe(-94_000);
    expect(e.t1.top3CapitalTrabajo.map((p) => [p.concepto, p.valor])).toEqual([
      ["Inventarios", -85_000],
      ["Cuentas por cobrar", -77_000],
      ["Cuentas por pagar", 45_000],
    ]);
  });

  test("f. Du Pont descompuesto por sustitución secuencial", () => {
    const { f } = calcular(altamiraFixture);
    expect(num(f.efectoMargen)).toBeCloseTo(-0.0789, 3);
    expect(num(f.efectoRotacion)).toBeCloseTo(-0.0015, 3);
    expect(num(f.efectoEndeudamiento)).toBeCloseTo(0.0042, 3);
    expect(num(f.deltaRoe)).toBeCloseTo(-0.0762, 3);
    expect(num(f.deltaRoeDirecto)).toBeCloseTo(-0.0762, 3);
    expect(f.coincide).toBe(true);
    expect(num(f.porcentajeMargen)).toBeCloseTo(1.035, 3);
    expect(num(f.porcentajeRotacion)).toBeCloseTo(0.02, 3);
    expect(num(f.porcentajeEndeudamiento)).toBeCloseTo(-0.055, 3);
  });

  test("g. costo de la política de crédito", () => {
    const { g } = calcular(altamiraFixture);
    expect(num(g.ventasDiarias)).toBeCloseTo(25_863.89, 2);
    expect(num(g.ppcReal)).toBeCloseTo(50.07, 2);
    expect(num(g.ppcIndustria)).toBe(45);
    expect(g.estado).toBe("calculado");
    expect(num(g.efectivoInmovilizado)).toBeCloseTo(131_125, 2);
  });
});

describe("indicadores complementarios (módulo 7): caso genérico, anexo E.4", () => {
  test("reproduce los complementarios del caso genérico (ISR 30%, 3 productos)", () => {
    const r = calcular(genericFixture);

    // a. D&A 95,000 × 30%
    expect(r.a.gastoNoEfectivo).toBe(95_000);
    expect(r.a.escudoFiscal).toBe(28_500);

    // b. intereses + arrendamientos 252,000 → 176,400
    expect(r.b.total.antes).toBe(252_000);
    expect(r.b.total.despues).toBe(176_400);

    // c. valor en libros y DPA
    expect(num(r.c.t1.valorEnLibrosPorAccion)).toBeCloseTo(20.8983, 4);
    expect(num(r.c.t.valorEnLibrosPorAccion)).toBeCloseTo(23.9417, 4);
    expect(num(r.c.t1.dividendoPorAccion)).toBeCloseTo(0.5, 4);
    expect(num(r.c.t.dividendoPorAccion)).toBeCloseTo(0.6667, 4);

    // e. FO − UN (t) = −75,000; top 3 = CxC, Inventarios, CxP
    expect(r.e.t.diferencia).toBe(-75_000);
    expect(r.e.t.top3CapitalTrabajo.map((p) => [p.concepto, p.valor])).toEqual([
      ["Cuentas por cobrar", -136_000],
      ["Inventarios", -120_000],
      ["Cuentas por pagar", 75_000],
    ]);

    // f. ΔROE = −5.55 p.p.
    expect(num(r.f.efectoMargen)).toBeCloseTo(-0.0492, 3);
    expect(num(r.f.efectoRotacion)).toBeCloseTo(-0.019, 3);
    expect(num(r.f.efectoEndeudamiento)).toBeCloseTo(0.0127, 3);
    expect(num(r.f.deltaRoe)).toBeCloseTo(-0.0555, 3);
    expect(r.f.coincide).toBe(true);

    // g. efectivo inmovilizado = 77,500
    expect(r.g.estado).toBe("calculado");
    expect(num(r.g.efectivoInmovilizado)).toBeCloseTo(77_500, 2);
  });
});

describe("indicadores complementarios (módulo 7): casos límite", () => {
  test("datos vacíos → N/D sin lanzar excepción", () => {
    const porRubro = {};
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0.25, accionesT: null, accionesT1: null });
    const balance = calcularBalanceGeneral(porRubro, er);
    const flujo = calcularFlujoEfectivo(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, [], { diasAnio: 360, umbralAmarillo: 0.1 });
    const dupont = calcularDuPont(razones);

    const r = calcularIndicadoresComplementarios({
      porRubro,
      estadoResultados: er,
      balanceGeneral: balance,
      flujoEfectivo: flujo,
      razones,
      dupont,
      parametros: { tasaIsr: 0.25, diasAnio: 360, accionesT: null, accionesT1: null, precioMercado: null },
      productos: [],
      industria: [],
    });

    expect(r.a.gastoNoEfectivo).toBe(0);
    expect(r.a.escudoFiscal).toBe(0);
    expect(r.b.total.antes).toBe(0);
    expect(r.c.t.valorEnLibrosPorAccion).toBeNull();
    expect(r.c.t.utilidadPorAccion).toBeNull();
    expect(r.c.t.razonPagoDividendos).toBeNull();
    expect(r.d.hayProductos).toBe(false);
    expect(r.d.productos).toHaveLength(0);
    expect(r.d.diferencia).toBe(0);
    expect(r.e.t.top3CapitalTrabajo).toHaveLength(0);
    expect(r.f.efectoMargen).toBeNull();
    expect(r.f.deltaRoe).toBeNull();
    expect(r.f.coincide).toBe(false);
    expect(r.g.estado).toBe("sinDato");
    expect(r.g.efectivoInmovilizado).toBeNull();
  });

  test("productos vacíos → d sin datos y diferencia 0 (VA-6 no se evalúa)", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const er = calcularEstadoResultados(porRubro, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(porRubro, er);
    const flujo = calcularFlujoEfectivo(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, altamiraFixture.industria, paramsRazones(altamiraFixture));
    const dupont = calcularDuPont(razones);

    const r = calcularIndicadoresComplementarios({
      porRubro,
      estadoResultados: er,
      balanceGeneral: balance,
      flujoEfectivo: flujo,
      razones,
      dupont,
      parametros: {
        tasaIsr: altamiraFixture.parametros.tasaIsr,
        diasAnio: altamiraFixture.parametros.diasAnio,
        accionesT: altamiraFixture.parametros.accionesT,
        accionesT1: altamiraFixture.parametros.accionesT1,
        precioMercado: altamiraFixture.parametros.precioMercado,
      },
      productos: [],
      industria: altamiraFixture.industria,
    });

    expect(r.d.hayProductos).toBe(false);
    expect(r.d.productos).toHaveLength(0);
    expect(r.d.totalVentas).toBe(0);
    expect(r.d.ventasBrutas).toBe(9_540_000);
    expect(r.d.diferencia).toBe(-9_540_000);
  });

  test("PPC real ≤ industria → sin costo adicional y efectivo 0", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const er = calcularEstadoResultados(porRubro, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(porRubro, er);
    const flujo = calcularFlujoEfectivo(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, altamiraFixture.industria, paramsRazones(altamiraFixture));
    const dupont = calcularDuPont(razones);

    // Industria con PPC mayor que el real (50.07) → sin costo.
    const industria = altamiraFixture.industria.map((i) =>
      i.indicador === "periodoPromedioCobranza" ? { ...i, valor: 60 } : i,
    );

    const r = calcularIndicadoresComplementarios({
      porRubro,
      estadoResultados: er,
      balanceGeneral: balance,
      flujoEfectivo: flujo,
      razones,
      dupont,
      parametros: {
        tasaIsr: altamiraFixture.parametros.tasaIsr,
        diasAnio: altamiraFixture.parametros.diasAnio,
        accionesT: altamiraFixture.parametros.accionesT,
        accionesT1: altamiraFixture.parametros.accionesT1,
        precioMercado: altamiraFixture.parametros.precioMercado,
      },
      productos: productos(altamiraFixture),
      industria,
    });

    expect(r.g.estado).toBe("sinCosto");
    expect(r.g.efectivoInmovilizado).toBe(0);
  });

  test("PPC industria vacío → sin referencia", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const er = calcularEstadoResultados(porRubro, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(porRubro, er);
    const flujo = calcularFlujoEfectivo(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, altamiraFixture.industria, paramsRazones(altamiraFixture));
    const dupont = calcularDuPont(razones);

    const industria = altamiraFixture.industria.map((i) =>
      i.indicador === "periodoPromedioCobranza" ? { ...i, valor: null } : i,
    );

    const r = calcularIndicadoresComplementarios({
      porRubro,
      estadoResultados: er,
      balanceGeneral: balance,
      flujoEfectivo: flujo,
      razones,
      dupont,
      parametros: {
        tasaIsr: altamiraFixture.parametros.tasaIsr,
        diasAnio: altamiraFixture.parametros.diasAnio,
        accionesT: altamiraFixture.parametros.accionesT,
        accionesT1: altamiraFixture.parametros.accionesT1,
        precioMercado: altamiraFixture.parametros.precioMercado,
      },
      productos: productos(altamiraFixture),
      industria,
    });

    expect(r.g.estado).toBe("sinReferencia");
    expect(r.g.efectivoInmovilizado).toBeNull();
  });

  test("con precio de mercado se calculan P/U y precio/valor en libros", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const er = calcularEstadoResultados(porRubro, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(porRubro, er);
    const flujo = calcularFlujoEfectivo(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, altamiraFixture.industria, paramsRazones(altamiraFixture));
    const dupont = calcularDuPont(razones);

    const r = calcularIndicadoresComplementarios({
      porRubro,
      estadoResultados: er,
      balanceGeneral: balance,
      flujoEfectivo: flujo,
      razones,
      dupont,
      parametros: {
        tasaIsr: altamiraFixture.parametros.tasaIsr,
        diasAnio: altamiraFixture.parametros.diasAnio,
        accionesT: altamiraFixture.parametros.accionesT,
        accionesT1: altamiraFixture.parametros.accionesT1,
        precioMercado: 20,
      },
      productos: productos(altamiraFixture),
      industria: altamiraFixture.industria,
    });

    // P/U t = 20 ÷ 1.0425 ≈ 19.18
    expect(num(r.c.t.precioUtilidad)).toBeCloseTo(19.1847, 4);
    // precio/valor en libros t = 20 ÷ 17.50875 ≈ 1.1423
    expect(num(r.c.t.precioValorEnLibros)).toBeCloseTo(1.1423, 4);
  });
});
