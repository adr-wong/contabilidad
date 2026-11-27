import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import {
  calcularBalanceGeneral,
  conciliarUtilidadesRetenidas,
} from "../src/domain/balance-general";

function erAltamira() {
  const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
  const parametros: ParametrosEstadoResultados = {
    tasaIsr: altamiraFixture.parametros.tasaIsr,
    accionesT: altamiraFixture.parametros.accionesT,
    accionesT1: altamiraFixture.parametros.accionesT1,
  };
  return { porRubro, er: calcularEstadoResultados(porRubro, parametros) };
}

function erGenerico() {
  const { porRubro } = agregarPorRubro(genericFixture.cuentas);
  const parametros: ParametrosEstadoResultados = {
    tasaIsr: genericFixture.parametros.tasaIsr,
    accionesT: genericFixture.parametros.accionesT,
    accionesT1: genericFixture.parametros.accionesT1,
  };
  return { porRubro, er: calcularEstadoResultados(porRubro, parametros) };
}

describe("balance general comparativo (módulo 3)", () => {
  test("reproduce Altamira 2025 (t) al dólar según el anexo A.2", () => {
    const { porRubro, er } = erAltamira();
    const { t } = calcularBalanceGeneral(porRubro, er);

    expect(t.caja).toBe(337_750);
    expect(t.valoresNegociables).toBe(60_000);
    expect(t.cuentasPorCobrarNetas).toBe(1_295_000);
    expect(t.inventarios).toBe(1_440_000);
    expect(t.otrosActivosCirculantes).toBe(72_000);
    expect(t.activosCirculantes).toBe(3_204_750);
    expect(t.activosFijosBrutos).toBe(6_785_000);
    expect(t.activosFijosNetos).toBe(4_123_000);
    expect(t.otrosActivos).toBe(466_000);
    expect(t.totalActivos).toBe(7_793_750);

    expect(t.cuentasPorPagar).toBe(780_000);
    expect(t.documentosPorPagar).toBe(520_000);
    expect(t.gastosAcumulados).toBe(214_000);
    expect(t.isrPorPagar).toBe(88_000);
    expect(t.porcionCorrienteDeudaLP).toBe(250_000);
    expect(t.dividendosPorPagar).toBe(40_000);
    expect(t.pasivosCirculantes).toBe(1_892_000);
    expect(t.deudaLargoPlazo).toBe(2_400_000);
    expect(t.totalPasivos).toBe(4_292_000);

    expect(t.capitalSocial).toBe(1_400_000);
    expect(t.utilidadesRetenidas).toBe(2_101_750);
    expect(t.totalCapital).toBe(3_501_750);
    expect(t.totalPasivosYCapital).toBe(7_793_750);
    expect(t.diferencia).toBe(0);
  });

  test("reproduce Altamira 2024 (t−1) al dólar sin rehacer el cierre", () => {
    const { porRubro, er } = erAltamira();
    const { t1 } = calcularBalanceGeneral(porRubro, er);

    expect(t1.activosCirculantes).toBe(2_805_250);
    expect(t1.activosFijosNetos).toBe(3_730_000);
    expect(t1.otrosActivos).toBe(450_000);
    expect(t1.totalActivos).toBe(6_985_250);
    expect(t1.pasivosCirculantes).toBe(1_559_000);
    expect(t1.totalPasivos).toBe(3_609_000);
    expect(t1.utilidadesRetenidas).toBe(1_976_250);
    expect(t1.totalCapital).toBe(3_376_250);
    expect(t1.totalPasivosYCapital).toBe(6_985_250);
    expect(t1.diferencia).toBe(0);
  });

  test("reproduce Altamira 2023 (t−2) al dólar", () => {
    const { porRubro, er } = erAltamira();
    const { t2 } = calcularBalanceGeneral(porRubro, er);

    expect(t2.activosCirculantes).toBe(2_541_000);
    expect(t2.activosFijosNetos).toBe(3_730_000);
    expect(t2.otrosActivos).toBe(460_000);
    expect(t2.totalActivos).toBe(6_731_000);
    expect(t2.pasivosCirculantes).toBe(1_430_000);
    expect(t2.totalPasivos).toBe(3_630_000);
    expect(t2.utilidadesRetenidas).toBe(1_701_000);
    expect(t2.totalCapital).toBe(3_101_000);
    expect(t2.totalPasivosYCapital).toBe(6_731_000);
    expect(t2.diferencia).toBe(0);
  });

  test("reproduce el caso genérico t y t−1 al dólar según el anexo E.2", () => {
    const { porRubro, er } = erGenerico();
    const { t, t1, t2 } = calcularBalanceGeneral(porRubro, er);

    expect(t.activosCirculantes).toBe(2_126_500);
    expect(t.activosFijosNetos).toBe(505_000);
    expect(t.totalActivos).toBe(2_631_500);
    expect(t.pasivosCirculantes).toBe(795_000);
    expect(t.totalPasivos).toBe(1_195_000);
    expect(t.utilidadesRetenidas).toBe(836_500);
    expect(t.totalCapital).toBe(1_436_500);
    expect(t.totalPasivosYCapital).toBe(2_631_500);
    expect(t.diferencia).toBe(0);

    expect(t1.activosCirculantes).toBe(1_608_900);
    expect(t1.activosFijosNetos).toBe(500_000);
    expect(t1.totalActivos).toBe(2_108_900);
    expect(t1.pasivosCirculantes).toBe(555_000);
    expect(t1.totalPasivos).toBe(855_000);
    expect(t1.utilidadesRetenidas).toBe(653_900);
    expect(t1.totalCapital).toBe(1_253_900);
    expect(t1.diferencia).toBe(0);

    expect(t2.totalActivos).toBe(1_873_000);
    expect(t2.diferencia).toBe(0);
  });

  test("no lanza y reporta la diferencia cuando el balance está descuadrado (CA-1.2)", () => {
    const { porRubro, er } = erAltamira();
    const descuadrado = {
      ...porRubro,
      "AC-CXC": { ...porRubro["AC-CXC"]!, t: 1_435_000 },
    };
    const { t } = calcularBalanceGeneral(descuadrado, er);

    // Cuentas por cobrar +100,000 sin contrapartida: activos suben 100,000.
    expect(t.cuentasPorCobrarNetas).toBe(1_395_000);
    expect(t.totalActivos).toBe(7_893_750);
    expect(t.totalPasivosYCapital).toBe(7_793_750);
    expect(t.diferencia).toBe(100_000);
  });
});

describe("conciliación de utilidades retenidas", () => {
  test("Altamira: 2024 y 2025 concilian con diferencia 0 (spec 02 §2)", () => {
    const { porRubro, er } = erAltamira();
    const { t, t1 } = conciliarUtilidadesRetenidas(porRubro, er);

    expect(t1.saldoInicial).toBe(1_701_000);
    expect(t1.utilidadNeta).toBe(458_250);
    expect(t1.dividendosDeclarados).toBe(183_000);
    expect(t1.saldoFinalCalculado).toBe(1_976_250);
    expect(t1.saldoEnBalance).toBe(1_976_250);
    expect(t1.diferencia).toBe(0);

    expect(t.saldoInicial).toBe(1_976_250);
    expect(t.utilidadNeta).toBe(208_500);
    expect(t.dividendosDeclarados).toBe(83_000);
    expect(t.saldoFinalCalculado).toBe(2_101_750);
    expect(t.saldoEnBalance).toBe(2_101_750);
    expect(t.diferencia).toBe(0);
  });

  test("caso genérico: conciliación t y t−1 con diferencia 0", () => {
    const { porRubro, er } = erGenerico();
    const { t, t1 } = conciliarUtilidadesRetenidas(porRubro, er);

    expect(t1.saldoInicial).toBe(420_000);
    expect(t1.utilidadNeta).toBe(263_900);
    expect(t1.dividendosDeclarados).toBe(30_000);
    expect(t1.saldoFinalCalculado).toBe(653_900);
    expect(t1.saldoEnBalance).toBe(653_900);
    expect(t1.diferencia).toBe(0);

    expect(t.saldoInicial).toBe(653_900);
    expect(t.utilidadNeta).toBe(222_600);
    expect(t.dividendosDeclarados).toBe(40_000);
    expect(t.saldoFinalCalculado).toBe(836_500);
    expect(t.saldoEnBalance).toBe(836_500);
    expect(t.diferencia).toBe(0);
  });

  test("detecta inconsistencia histórica: saldo inicial + UN − dividendos ≠ saldo en balance", () => {
    const { porRubro, er } = erAltamira();
    // Se rompe el saldo final t−1 almacenado (CAP-UR t1) sin tocar t−2 ni el ER.
    const inconsistente = {
      ...porRubro,
      "CAP-UR": { ...porRubro["CAP-UR"]!, t1: 2_000_000 },
    };
    const { t1 } = conciliarUtilidadesRetenidas(inconsistente, er);

    expect(t1.saldoFinalCalculado).toBe(1_976_250);
    expect(t1.saldoEnBalance).toBe(2_000_000);
    expect(t1.diferencia).toBe(-23_750);
  });
});

describe("supuesto S2 (ajuste de ISR por pagar)", () => {
  test("CA-2.3: intereses +50,000 y caja −50,000 dejan el balance cuadrado", () => {
    const { porRubro, er } = erAltamira();
    const modificado = {
      ...porRubro,
      "ER-INTERES": { ...porRubro["ER-INTERES"]!, t: 264_000 },
      "AC-CAJA": { ...porRubro["AC-CAJA"]!, t: 287_750 },
    };
    const erModificado = calcularEstadoResultados(modificado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const { t } = calcularBalanceGeneral(modificado, erModificado);

    // ISR calculado baja a 57,000; el rubro ER-ISR de la balanza sigue en 69,500.
    // La diferencia (−12,500) se lleva a PC-ISR: 88,000 − 12,500 = 75,500.
    expect(erModificado.t.isr).toBe(57_000);
    expect(t.isrPorPagar).toBe(75_500);
    expect(t.totalActivos).toBe(7_743_750);
    expect(t.totalPasivos).toBe(4_279_500);
    expect(t.utilidadesRetenidas).toBe(2_064_250);
    expect(t.totalCapital).toBe(3_464_250);
    expect(t.totalPasivosYCapital).toBe(7_743_750);
    expect(t.diferencia).toBe(0);
  });

  test("S2 no altera ISR por pagar de t−1 (cierre solo en t)", () => {
    const { porRubro, er } = erAltamira();
    const { t1 } = calcularBalanceGeneral(porRubro, er);
    expect(t1.isrPorPagar).toBe(110_000);
  });
});
