import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularFlujoEfectivo, conciliacionDeEfectivoCumple } from "../src/domain/flujo-efectivo";

function flujoAltamira() {
  const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
  const parametros: ParametrosEstadoResultados = {
    tasaIsr: altamiraFixture.parametros.tasaIsr,
    accionesT: altamiraFixture.parametros.accionesT,
    accionesT1: altamiraFixture.parametros.accionesT1,
  };
  return { porRubro, flujo: calcularFlujoEfectivo(porRubro, calcularEstadoResultados(porRubro, parametros)) };
}

function flujoGenerico() {
  const { porRubro } = agregarPorRubro(genericFixture.cuentas);
  const parametros: ParametrosEstadoResultados = {
    tasaIsr: genericFixture.parametros.tasaIsr,
    accionesT: genericFixture.parametros.accionesT,
    accionesT1: genericFixture.parametros.accionesT1,
  };
  return { porRubro, flujo: calcularFlujoEfectivo(porRubro, calcularEstadoResultados(porRubro, parametros)) };
}

describe("flujo de efectivo indirecto (módulo 4)", () => {
  test("reproduce Altamira 2025 (t) al dólar según el anexo A.3", () => {
    const { flujo } = flujoAltamira();
    const { t } = flujo;

    expect(t.utilidadNeta).toBe(208_500);
    expect(t.depreciacion).toBe(382_000);
    expect(t.amortizacion).toBe(44_000);
    expect(t.deltaCuentasPorCobrarNetas).toBe(-267_000);
    expect(t.deltaInventarios).toBe(-285_000);
    expect(t.deltaOtrosActivosCirculantes).toBe(-7_000);
    expect(t.deltaCuentasPorPagar).toBe(125_000);
    expect(t.deltaGastosAcumulados).toBe(16_000);
    expect(t.deltaIsrPorPagar).toBe(-22_000);
    expect(t.deltaOtrosPasivosCirculantes).toBe(0);
    expect(t.flujoOperacion).toBe(194_500);

    expect(t.compraActivosFijos).toBe(-775_000);
    expect(t.compraIntangibles).toBe(-60_000);
    expect(t.variacionValoresNegociables).toBe(60_000);
    expect(t.variacionInversionesLargoPlazo).toBe(0);
    expect(t.variacionOtrosActivosNoCirculantes).toBe(0);
    expect(t.ajusteBajas).toBe(0);
    expect(t.flujoInversion).toBe(-775_000);

    expect(t.deltaDocumentosPorPagar).toBe(170_000);
    expect(t.deltaDeudaLargoPlazoMasPorcion).toBe(400_000);
    expect(t.deltaOtrosPasivosLargoPlazo).toBe(0);
    expect(t.deltaCapitalSocial).toBe(0);
    expect(t.dividendosPagados).toBe(-89_000);
    expect(t.flujoFinanciamiento).toBe(481_000);

    expect(t.variacionNetaEfectivo).toBe(-99_500);
    expect(t.cajaInicio).toBe(437_250);
    expect(t.cajaFin).toBe(337_750);
    expect(t.cambioCaja).toBe(-99_500);
    expect(t.diferencia).toBe(0);
    expect(t.conciliacionCumple).toBe(true);
    expect(t.flujoEfectivoLibre).toBe(-669_500);
  });

  test("reproduce Altamira 2024 (t−1) al dólar según el anexo A.3", () => {
    const { flujo } = flujoAltamira();
    const { t1 } = flujo;

    expect(t1.utilidadNeta).toBe(458_250);
    expect(t1.depreciacion).toBe(330_000);
    expect(t1.amortizacion).toBe(40_000);
    expect(t1.deltaCuentasPorCobrarNetas).toBe(-77_000);
    expect(t1.deltaInventarios).toBe(-85_000);
    expect(t1.deltaOtrosActivosCirculantes).toBe(-5_000);
    expect(t1.deltaCuentasPorPagar).toBe(45_000);
    expect(t1.deltaGastosAcumulados).toBe(13_000);
    expect(t1.deltaIsrPorPagar).toBe(15_000);
    expect(t1.flujoOperacion).toBe(734_250);

    expect(t1.compraActivosFijos).toBe(-330_000);
    expect(t1.compraIntangibles).toBe(-30_000);
    expect(t1.variacionValoresNegociables).toBe(30_000);
    expect(t1.ajusteBajas).toBe(0);
    expect(t1.flujoInversion).toBe(-330_000);

    expect(t1.deltaDocumentosPorPagar).toBe(50_000);
    expect(t1.deltaDeudaLargoPlazoMasPorcion).toBe(-150_000);
    expect(t1.dividendosPagados).toBe(-177_000);
    expect(t1.flujoFinanciamiento).toBe(-277_000);

    expect(t1.variacionNetaEfectivo).toBe(127_250);
    expect(t1.cajaInicio).toBe(310_000);
    expect(t1.cajaFin).toBe(437_250);
    expect(t1.cambioCaja).toBe(127_250);
    expect(t1.diferencia).toBe(0);
    expect(t1.conciliacionCumple).toBe(true);
    expect(t1.flujoEfectivoLibre).toBe(227_250);
  });

  test("reproduce el caso genérico t y t−1 al dólar según el anexo E.2", () => {
    const { flujo } = flujoGenerico();
    const { t, t1 } = flujo;

    expect(t.utilidadNeta).toBe(222_600);
    expect(t.depreciacion).toBe(95_000);
    expect(t.deltaCuentasPorCobrarNetas).toBe(-136_000);
    expect(t.deltaInventarios).toBe(-120_000);
    expect(t.deltaOtrosActivosCirculantes).toBe(-4_000);
    expect(t.deltaCuentasPorPagar).toBe(75_000);
    expect(t.deltaGastosAcumulados).toBe(3_000);
    expect(t.deltaIsrPorPagar).toBe(5_000);
    expect(t.deltaOtrosPasivosCirculantes).toBe(7_000);
    expect(t.flujoOperacion).toBe(147_600);
    expect(t.flujoInversion).toBe(-100_000);
    expect(t.flujoFinanciamiento).toBe(210_000);
    expect(t.variacionNetaEfectivo).toBe(257_600);
    expect(t.cambioCaja).toBe(257_600);
    expect(t.dividendosPagados).toBe(-40_000);
    expect(t.diferencia).toBe(0);
    expect(t.flujoEfectivoLibre).toBe(7_600);

    expect(t1.utilidadNeta).toBe(263_900);
    expect(t1.depreciacion).toBe(85_000);
    expect(t1.deltaCuentasPorCobrarNetas).toBe(-38_000);
    expect(t1.deltaInventarios).toBe(-20_000);
    expect(t1.deltaOtrosActivosCirculantes).toBe(-2_000);
    expect(t1.deltaCuentasPorPagar).toBe(30_000);
    expect(t1.deltaGastosAcumulados).toBe(2_000);
    expect(t1.deltaIsrPorPagar).toBe(5_000);
    expect(t1.deltaOtrosPasivosCirculantes).toBe(15_000);
    expect(t1.flujoOperacion).toBe(340_900);
    expect(t1.flujoInversion).toBe(-160_000);
    expect(t1.flujoFinanciamiento).toBe(-80_000);
    expect(t1.variacionNetaEfectivo).toBe(100_900);
    expect(t1.cambioCaja).toBe(100_900);
    expect(t1.dividendosPagados).toBe(-30_000);
    expect(t1.diferencia).toBe(0);
    expect(t1.flujoEfectivoLibre).toBe(150_900);
  });

  test("CA-2.3: intereses +50,000 con caja −50,000 mantienen la conciliación en 0 (supuesto S2)", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = {
      ...porRubro,
      "ER-INTERES": { ...porRubro["ER-INTERES"]!, t: 264_000 },
      "AC-CAJA": { ...porRubro["AC-CAJA"]!, t: 287_750 },
    };
    const er = calcularEstadoResultados(modificado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const { t } = calcularFlujoEfectivo(modificado, er);

    expect(er.t.utilidadNeta).toBe(171_000);
    // ISR por pagar ajustado por S2: 88,000 + (57,000 − 69,500) = 75,500.
    expect(t.deltaIsrPorPagar).toBe(-34_500);
    expect(t.flujoOperacion).toBe(144_500);
    expect(t.flujoInversion).toBe(-775_000);
    expect(t.flujoFinanciamiento).toBe(481_000);
    expect(t.variacionNetaEfectivo).toBe(-149_500);
    expect(t.cambioCaja).toBe(-149_500);
    expect(t.diferencia).toBe(0);
  });

  test("no lanza y reporta la diferencia cuando el balance está descuadrado (no bloqueante)", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const descuadrado = {
      ...porRubro,
      "AC-CXC": { ...porRubro["AC-CXC"]!, t: 1_435_000 },
    };
    const er = calcularEstadoResultados(descuadrado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const { t } = calcularFlujoEfectivo(descuadrado, er);

    // CxC +100,000 sin contrapartida: la operación baja 100,000 y la
    // conciliación contra el cambio de caja queda descuadrada en −100,000.
    expect(t.deltaCuentasPorCobrarNetas).toBe(-367_000);
    expect(t.flujoOperacion).toBe(94_500);
    expect(t.variacionNetaEfectivo).toBe(-199_500);
    expect(t.cambioCaja).toBe(-99_500);
    expect(t.diferencia).toBe(-100_000);
    expect(t.conciliacionCumple).toBe(false);
  });

  test("veredicto proporcional acepta residuo de suma a gran escala y rechaza 1e-7", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const base = calcularFlujoEfectivo(porRubro, calcularEstadoResultados(porRubro, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    }));
    expect(base.t.conciliacionCumple).toBe(true);
    expect(base.t1.conciliacionCumple).toBe(true);
    expect(conciliacionDeEfectivoCumple(1e9 + 0.0005, 1e9)).toBe(true);
    expect(conciliacionDeEfectivoCumple(1 + 1e-7, 1)).toBe(false);
    expect(conciliacionDeEfectivoCumple(1 + 1e-14, 1)).toBe(true);
  });

  test("S14: una baja de activos se refleja como ajuste en inversión y el flujo concilia", () => {
    const porRubro = {
      "AC-CAJA": { t: 70, t1: 0, t2: 0 },
      "AF-BRUTO": { t: 0, t1: 100, t2: 100 },
      "AF-DEPACUM": { t: 0, t1: 20, t2: 20 },
      "CAP-SOCIAL": { t: 80, t1: 80, t2: 80 },
      "CAP-UR": { t: 0, t1: 0, t2: 0 },
      "ER-VENTAS": { t: 0, t1: 0, t2: 0 },
      "ER-DEP": { t: 10, t1: 0, t2: 0 },
    };
    const er = calcularEstadoResultados(porRubro, {
      tasaIsr: 0,
      accionesT: 1,
      accionesT1: 1,
    });
    const { t } = calcularFlujoEfectivo(porRubro, er);

    // Δ dep. acum. (−20) ≠ gasto por depreciación (+10): ajuste por baja = −30.
    expect(t.ajusteBajas).toBe(-30);
    expect(t.compraActivosFijos).toBe(100);
    expect(t.flujoInversion).toBe(70);
    expect(t.variacionNetaEfectivo).toBe(70);
    expect(t.cambioCaja).toBe(70);
    expect(t.diferencia).toBe(0);
  });
});
