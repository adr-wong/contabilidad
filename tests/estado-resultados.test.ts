import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";

const parametrosAltamira: ParametrosEstadoResultados = {
  tasaIsr: altamiraFixture.parametros.tasaIsr,
  accionesT: altamiraFixture.parametros.accionesT,
  accionesT1: altamiraFixture.parametros.accionesT1,
};

const parametrosGenerico: ParametrosEstadoResultados = {
  tasaIsr: genericFixture.parametros.tasaIsr,
  accionesT: genericFixture.parametros.accionesT,
  accionesT1: genericFixture.parametros.accionesT1,
};

describe("estado de resultados puro (módulo 2)", () => {
  test("reproduce Altamira 2025 (t) al dólar según el anexo A", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const { t } = calcularEstadoResultados(porRubro, parametrosAltamira);

    expect(t.ventasBrutas).toBe(9_540_000);
    expect(t.devoluciones).toBe(229_000);
    expect(t.ventasNetas).toBe(9_311_000);
    expect(t.costoVentas).toBe(6_271_000);
    expect(t.utilidadBruta).toBe(3_040_000);
    expect(t.gastosOperacion).toBe(2_522_000);
    expect(t.utilidadOperacion).toBe(518_000);
    expect(t.ingresosFinancieros).toBe(12_000);
    expect(t.gastosIntereses).toBe(214_000);
    expect(t.perdidasExtraordinarias).toBe(38_000);
    expect(t.utilidadAntesImpuestos).toBe(278_000);
    expect(t.isr).toBe(69_500);
    expect(t.utilidadNeta).toBe(208_500);
    expect(t.utilidadPorAccion).toBeCloseTo(1.0425, 6);
    expect(t.dividendosPorAccion).toBeCloseTo(0.415, 6);
  });

  test("reproduce Altamira 2024 (t−1) al dólar según el anexo A", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const { t1 } = calcularEstadoResultados(porRubro, parametrosAltamira);

    expect(t1.ventasBrutas).toBe(8_750_000);
    expect(t1.devoluciones).toBe(175_000);
    expect(t1.ventasNetas).toBe(8_575_000);
    expect(t1.costoVentas).toBe(5_573_000);
    expect(t1.utilidadBruta).toBe(3_002_000);
    expect(t1.gastosOperacion).toBe(2_219_000);
    expect(t1.utilidadOperacion).toBe(783_000);
    expect(t1.ingresosFinancieros).toBe(18_000);
    expect(t1.gastosIntereses).toBe(165_000);
    expect(t1.perdidasExtraordinarias).toBe(25_000);
    expect(t1.utilidadAntesImpuestos).toBe(611_000);
    expect(t1.isr).toBe(152_750);
    expect(t1.utilidadNeta).toBe(458_250);
    expect(t1.utilidadPorAccion).toBeCloseTo(2.29125, 6);
    expect(t1.dividendosPorAccion).toBeCloseTo(0.915, 6);
  });

  test("reproduce el caso genérico t y t−1 al dólar según el anexo E", () => {
    const { porRubro } = agregarPorRubro(genericFixture.cuentas);
    const { t, t1 } = calcularEstadoResultados(porRubro, parametrosGenerico);

    expect(t.ventasNetas).toBe(4_116_000);
    expect(t.costoVentas).toBe(2_730_000);
    expect(t.utilidadBruta).toBe(1_386_000);
    expect(t.gastosOperacion).toBe(1_005_000);
    expect(t.utilidadOperacion).toBe(381_000);
    expect(t.utilidadAntesImpuestos).toBe(318_000);
    expect(t.isr).toBe(95_400);
    expect(t.utilidadNeta).toBe(222_600);
    expect(t.utilidadPorAccion).toBeCloseTo(3.71, 5);
    expect(t.dividendosPorAccion).toBeCloseTo(0.6667, 4);

    expect(t1.ventasNetas).toBe(3_740_000);
    expect(t1.costoVentas).toBe(2_394_000);
    expect(t1.utilidadBruta).toBe(1_346_000);
    expect(t1.gastosOperacion).toBe(935_000);
    expect(t1.utilidadOperacion).toBe(411_000);
    expect(t1.utilidadAntesImpuestos).toBe(377_000);
    expect(t1.isr).toBe(113_100);
    expect(t1.utilidadNeta).toBe(263_900);
    expect(t1.utilidadPorAccion).toBeCloseTo(4.3983, 4);
    expect(t1.dividendosPorAccion).toBeCloseTo(0.5, 6);
  });

  test("CA-2.3: al cambiar gastos por intereses 2025 a 264,000 el ER se recalcula", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = {
      ...porRubro,
      "ER-INTERES": { ...porRubro["ER-INTERES"]!, t: 264_000 },
    };
    const { t } = calcularEstadoResultados(modificado, parametrosAltamira);

    expect(t.utilidadAntesImpuestos).toBe(228_000);
    expect(t.isr).toBe(57_000);
    expect(t.utilidadNeta).toBe(171_000);
    expect(t.utilidadPorAccion).toBeCloseTo(0.855, 6);
  });

  test("ISR = tasa × UAI, y cuando la UAI es ≤ 0 el ISR es 0 (supuesto S3)", () => {
    const porRubro = {
      "ER-VENTAS": { t: 1_000, t1: 1_000, t2: 0 },
      "ER-COSTO": { t: 1_400, t1: 1_400, t2: 0 },
    };
    const { t } = calcularEstadoResultados(porRubro, {
      tasaIsr: 0.3,
      accionesT: 100,
      accionesT1: 100,
    });

    // ventas netas 1000 − costo 1400 = utilidad bruta −400 → UAI negativa
    expect(t.utilidadAntesImpuestos).toBeLessThan(0);
    expect(t.isr).toBe(0);
    expect(t.utilidadNeta).toBe(t.utilidadAntesImpuestos);
  });

  test("el ISR no se redondea a entero: 278,001 × 0.25 = 69,500.25", () => {
    const porRubro = { "ER-VENTAS": { t: 278_001, t1: 0, t2: 0 } };
    const { t } = calcularEstadoResultados(porRubro, {
      tasaIsr: 0.25,
      accionesT: 1,
      accionesT1: 1,
    });

    expect(t.utilidadAntesImpuestos).toBe(278_001);
    expect(t.isr).toBe(69_500.25);
    expect(t.utilidadNeta).toBe(208_500.75);
  });

  test("sin denominador (acciones 0 o ausentes) UPA y dividendos por acción son nulos", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);

    const sinAcciones = calcularEstadoResultados(porRubro, {
      tasaIsr: 0.25,
      accionesT: 0,
      accionesT1: 0,
    });
    expect(sinAcciones.t.utilidadPorAccion).toBeNull();
    expect(sinAcciones.t.dividendosPorAccion).toBeNull();
    expect(sinAcciones.t1.utilidadPorAccion).toBeNull();
    expect(sinAcciones.t1.dividendosPorAccion).toBeNull();

    const accionesAusentes = calcularEstadoResultados(porRubro, {
      tasaIsr: 0.25,
      accionesT: null,
      accionesT1: undefined,
    });
    expect(accionesAusentes.t.utilidadPorAccion).toBeNull();
    expect(accionesAusentes.t1.dividendosPorAccion).toBeNull();
  });

  test("tasa de ISR ausente se trata como 0 y no divide en acciones", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const { t } = calcularEstadoResultados(porRubro, {
      tasaIsr: null,
      accionesT: 200_000,
      accionesT1: 200_000,
    });
    expect(t.isr).toBe(0);
    expect(t.utilidadNeta).toBe(t.utilidadAntesImpuestos);
    expect(t.utilidadPorAccion).toBeCloseTo(1.39, 2);
  });

  test("un rubro ausente suma 0 y la línea correspondiente no rompe el cálculo", () => {
    const porRubro = {
      "ER-VENTAS": { t: 5_000, t1: 0, t2: 0 },
    };
    const { t } = calcularEstadoResultados(porRubro, {
      tasaIsr: 0.25,
      accionesT: 1,
      accionesT1: 1,
    });
    expect(t.ventasNetas).toBe(5_000);
    expect(t.costoVentas).toBe(0);
    expect(t.utilidadBruta).toBe(5_000);
    expect(t.gastosOperacion).toBe(0);
    expect(t.utilidadNeta).toBe(3_750);
  });
});
