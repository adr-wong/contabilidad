import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro, type CuentaSaldos } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type EstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral, type BalanceGeneral } from "../src/domain/balance-general";
import {
  calcularAnalisisHorizontalVertical,
  calcularVariacionHorizontal,
  calcularVariacionVertical,
  type FilaAnalisis,
  type ParametrosHorizontalVertical,
} from "../src/domain/horizontal-vertical";

function paramsEr(fixture: CasoFixture): ParametrosEstadoResultados {
  return {
    tasaIsr: fixture.parametros.tasaIsr,
    accionesT: fixture.parametros.accionesT,
    accionesT1: fixture.parametros.accionesT1,
  };
}

/** ER + balance + cuentas ya calculados para un fixture. */
function pipeline(fixture: CasoFixture): {
  cuentas: CuentaSaldos[];
  er: EstadoResultados;
  bg: BalanceGeneral;
} {
  const cuentas = fixture.cuentas;
  const { porRubro } = agregarPorRubro(cuentas);
  const er = calcularEstadoResultados(porRubro, paramsEr(fixture));
  const bg = calcularBalanceGeneral(porRubro, er);
  return { cuentas, er, bg };
}

const PARAMETROS: ParametrosHorizontalVertical = { umbral: 0.1 };

/** Busca una fila por clave (subtotales) o por nombre (cuentas). */
function filaPor(filas: readonly FilaAnalisis[], clave: string): FilaAnalisis {
  const f = filas.find((r) => r.clave === clave);
  if (!f) throw new Error(`fila no encontrada: ${clave}`);
  return f;
}

function filaPorNombre(filas: readonly FilaAnalisis[], nombre: string): FilaAnalisis {
  const f = filas.find((r) => r.nombre === nombre);
  if (!f) throw new Error(`fila no encontrada por nombre: ${nombre}`);
  return f;
}

describe("variación horizontal (primitiva)", () => {
  test("calcula absoluta, porcentual y resaltado para un aumento", () => {
    const v = calcularVariacionHorizontal(100, 80, 0.1);
    expect(v.absoluta).toBe(20);
    expect(v.porcentual).toBeCloseTo(0.25, 10);
    expect(v.resaltada).toBe(true);
  });

  test("calcula una disminución con porcentual negativo", () => {
    const v = calcularVariacionHorizontal(80, 100, 0.1);
    expect(v.absoluta).toBe(-20);
    expect(v.porcentual).toBeCloseTo(-0.2, 10);
    expect(v.resaltada).toBe(true);
  });

  test("base cero (t−1 = 0) da N/D (porcentual nulo) y no resalta", () => {
    const v = calcularVariacionHorizontal(100, 0, 0.1);
    expect(v.absoluta).toBe(100);
    expect(v.porcentual).toBeNull();
    expect(v.resaltada).toBe(false);
  });

  test("base cero con aumento negativo también es N/D", () => {
    const v = calcularVariacionHorizontal(-100, 0, 0.1);
    expect(v.porcentual).toBeNull();
    expect(v.resaltada).toBe(false);
  });

  test("ambos años en cero no generan N/D ni resaltado", () => {
    const v = calcularVariacionHorizontal(0, 0, 0.1);
    expect(v.absoluta).toBe(0);
    expect(v.porcentual).toBeNull();
    expect(v.resaltada).toBe(false);
  });

  test("el umbral es estricto: variación exacta de 10% no resalta", () => {
    const v = calcularVariacionHorizontal(110, 100, 0.1);
    expect(v.porcentual).toBeCloseTo(0.1, 10);
    expect(v.resaltada).toBe(false);
  });
});

describe("variación vertical (primitiva)", () => {
  test("porcentajes sobre el denominador y diferencia en puntos", () => {
    const v = calcularVariacionVertical(50, 40, 100, 100);
    expect(v.t).toBeCloseTo(0.5, 10);
    expect(v.t1).toBeCloseTo(0.4, 10);
    expect(v.diferenciaPuntos).toBeCloseTo(0.1, 10);
  });

  test("denominador t en cero anula ese año y la diferencia", () => {
    const v = calcularVariacionVertical(50, 40, 0, 100);
    expect(v.t).toBeNull();
    expect(v.t1).toBeCloseTo(0.4, 10);
    expect(v.diferenciaPuntos).toBeNull();
  });

  test("ambos denominadores en cero dejan todo N/D", () => {
    const v = calcularVariacionVertical(50, 40, 0, 0);
    expect(v.t).toBeNull();
    expect(v.t1).toBeNull();
    expect(v.diferenciaPuntos).toBeNull();
  });
});

describe("análisis horizontal y vertical del estado de resultados (Altamira, anexo A.1)", () => {
  const { cuentas, er, bg } = pipeline(altamiraFixture);
  const { estadoResultados } = calcularAnalisisHorizontalVertical(cuentas, er, bg, PARAMETROS);

  test("ventas netas: var 8.58% y vertical 100%", () => {
    const f = filaPor(estadoResultados, "ventasNetas");
    expect(f.valorT).toBe(9_311_000);
    expect(f.valorT1).toBe(8_575_000);
    expect(f.horizontal.absoluta).toBe(736_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.085831, 5);
    expect(f.horizontal.resaltada).toBe(false);
    expect(f.vertical.t).toBeCloseTo(1.0, 10);
    expect(f.vertical.t1).toBeCloseTo(1.0, 10);
  });

  test("utilidad neta: var −54.50% (resaltada) y %VN 2.24%", () => {
    const f = filaPor(estadoResultados, "utilidadNeta");
    expect(f.valorT).toBe(208_500);
    expect(f.valorT1).toBe(458_250);
    expect(f.horizontal.porcentual).toBeCloseTo(-0.545008, 5);
    expect(f.horizontal.resaltada).toBe(true);
    expect(f.vertical.t).toBeCloseTo(0.022393, 5);
    expect(f.vertical.t1).toBeCloseTo(0.05344, 5);
  });

  test("costo de ventas: var 12.52% y %VN 67.35%", () => {
    const f = filaPor(estadoResultados, "costoVentas");
    expect(f.valorT).toBe(6_271_000);
    expect(f.valorT1).toBe(5_573_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.125246, 5);
    expect(f.horizontal.resaltada).toBe(true);
    expect(f.vertical.t).toBeCloseTo(0.673504, 5);
    expect(f.vertical.t1).toBeCloseTo(0.649913, 5);
  });

  test("gastos de operación: var 13.65% y %VN 27.09%", () => {
    const f = filaPor(estadoResultados, "gastosOperacion");
    expect(f.valorT).toBe(2_522_000);
    expect(f.valorT1).toBe(2_219_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.136548, 5);
    expect(f.vertical.t).toBeCloseTo(0.270862, 5);
    expect(f.vertical.t1).toBeCloseTo(0.258776, 5);
  });

  test("utilidad de operación (UAII): var −33.84%", () => {
    const f = filaPor(estadoResultados, "utilidadOperacion");
    expect(f.valorT).toBe(518_000);
    expect(f.valorT1).toBe(783_000);
    expect(f.horizontal.porcentual).toBeCloseTo(-0.338442, 5);
  });

  test("gastos por intereses: var +29.70%", () => {
    const f = filaPor(estadoResultados, "gastosIntereses");
    expect(f.valorT).toBe(214_000);
    expect(f.valorT1).toBe(165_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.29697, 5);
    expect(f.vertical.t).toBeCloseTo(0.022985, 5);
  });

  test("ISR: var −54.50% (igual que la utilidad neta)", () => {
    const f = filaPor(estadoResultados, "isr");
    expect(f.valorT).toBe(69_500);
    expect(f.valorT1).toBe(152_750);
    expect(f.horizontal.porcentual).toBeCloseTo(-0.545008, 5);
  });

  test("desglose por rubro: cuenta 'Costo de materiales' con var 13.99% y %VN 41.99%", () => {
    const f = filaPorNombre(estadoResultados, "Costo de materiales");
    expect(f.esSubtotal).toBe(false);
    expect(f.rubro).toBe("ER-COSTO");
    expect(f.valorT).toBe(3_910_000);
    expect(f.valorT1).toBe(3_430_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.139942, 5);
    expect(f.vertical.t).toBeCloseTo(0.419934, 5);
    expect(f.vertical.t1).toBeCloseTo(0.4, 5);
  });

  test("desglose de ER-COSTO expone las 3 cuentas de costo", () => {
    const nombres = estadoResultados
      .filter((f) => f.rubro === "ER-COSTO" && !f.esSubtotal)
      .map((f) => f.nombre)
      .sort();
    expect(nombres).toEqual(
      ["Costo de materiales", "Costos indirectos de fabricación", "Mano de obra directa"].sort(),
    );
  });
});

describe("análisis horizontal y vertical del balance (Altamira, anexo A.2)", () => {
  const { cuentas, er, bg } = pipeline(altamiraFixture);
  const { balance } = calcularAnalisisHorizontalVertical(cuentas, er, bg, PARAMETROS);

  test("total activos: var 11.57% y vertical 100%", () => {
    const f = filaPor(balance, "totalActivos");
    expect(f.valorT).toBe(7_793_750);
    expect(f.valorT1).toBe(6_985_250);
    expect(f.horizontal.porcentual).toBeCloseTo(0.115744, 5);
    expect(f.vertical.t).toBeCloseTo(1.0, 10);
    expect(f.vertical.t1).toBeCloseTo(1.0, 10);
  });

  test("cuentas por cobrar netas: var 25.97% y %AT 16.62%", () => {
    const f = filaPor(balance, "cuentasPorCobrarNetas");
    expect(f.valorT).toBe(1_295_000);
    expect(f.valorT1).toBe(1_028_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.259728, 5);
    expect(f.vertical.t).toBeCloseTo(0.166159, 5);
    expect(f.vertical.t1).toBeCloseTo(0.147168, 5);
  });

  test("inventarios: var 24.68% y %AT 18.48%", () => {
    const f = filaPor(balance, "inventarios");
    expect(f.valorT).toBe(1_440_000);
    expect(f.valorT1).toBe(1_155_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.246753, 5);
    expect(f.vertical.t).toBeCloseTo(0.184763, 5);
  });

  test("total pasivos: var 18.92% y %AT 55.07%", () => {
    const f = filaPor(balance, "totalPasivos");
    expect(f.valorT).toBe(4_292_000);
    expect(f.valorT1).toBe(3_609_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.189249, 5);
    expect(f.vertical.t).toBeCloseTo(0.550698, 5);
    expect(f.vertical.t1).toBeCloseTo(0.51666, 5);
  });

  test("caja y bancos: var −22.76%", () => {
    const f = filaPor(balance, "caja");
    expect(f.valorT).toBe(337_750);
    expect(f.valorT1).toBe(437_250);
    expect(f.horizontal.porcentual).toBeCloseTo(-0.227558, 5);
  });

  test("balance desglosa cuentas individuales además de subtotales", () => {
    const { cuentas, er, bg } = pipeline(genericFixture);
    const { balance } = calcularAnalisisHorizontalVertical(cuentas, er, bg, PARAMETROS);
    const mobiliario = filaPorNombre(balance, "Mobiliario y equipo");
    const vehiculos = filaPorNombre(balance, "Vehículos");
    expect(mobiliario.esSubtotal).toBe(false);
    expect(mobiliario.rubro).toBe("AF-BRUTO");
    expect(mobiliario.valorT).toBe(620_000);
    expect(mobiliario.valorT1).toBe(520_000);
    expect(vehiculos.esSubtotal).toBe(false);
    expect(vehiculos.valorT).toBe(300_000);
    expect(filaPor(balance, "activosFijosBrutos").esSubtotal).toBe(true);
  });

  test("utilidades retenidas (cerradas): var 6.35%", () => {
    const f = filaPor(balance, "utilidadesRetenidas");
    expect(f.valorT).toBe(2_101_750);
    expect(f.valorT1).toBe(1_976_250);
    expect(f.horizontal.porcentual).toBeCloseTo(0.063504, 5);
    expect(f.vertical.t).toBeCloseTo(0.269671, 5);
  });

  test("CA-6.3: total activos y total pasivos y capital suman 100%", () => {
    const activos = filaPor(balance, "totalActivos");
    const pyc = filaPor(balance, "totalPasivosYCapital");
    expect(activos.vertical.t).toBeCloseTo(1.0, 10);
    expect(activos.vertical.t1).toBeCloseTo(1.0, 10);
    expect(pyc.vertical.t).toBeCloseTo(1.0, 10);
    expect(pyc.vertical.t1).toBeCloseTo(1.0, 10);
  });
});

describe("caso genérico (anexo E)", () => {
  const { cuentas, er, bg } = pipeline(genericFixture);
  const analisis = calcularAnalisisHorizontalVertical(cuentas, er, bg, PARAMETROS);

  test("ventas netas: var 10.05%", () => {
    const f = filaPor(analisis.estadoResultados, "ventasNetas");
    expect(f.valorT).toBe(4_116_000);
    expect(f.valorT1).toBe(3_740_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.100535, 5);
  });

  test("utilidad neta: var −15.65% y %VN 5.41%", () => {
    const f = filaPor(analisis.estadoResultados, "utilidadNeta");
    expect(f.valorT).toBe(222_600);
    expect(f.valorT1).toBe(263_900);
    expect(f.horizontal.porcentual).toBeCloseTo(-0.156499, 5);
    expect(f.vertical.t).toBeCloseTo(0.05408, 4);
  });

  test("total activos: var 24.78% y total pasivos %AT 45.41%", () => {
    const activos = filaPor(analisis.balance, "totalActivos");
    expect(activos.valorT).toBe(2_631_500);
    expect(activos.valorT1).toBe(2_108_900);
    expect(activos.horizontal.porcentual).toBeCloseTo(0.247809, 5);

    const pasivos = filaPor(analisis.balance, "totalPasivos");
    expect(pasivos.valorT).toBe(1_195_000);
    expect(pasivos.valorT1).toBe(855_000);
    expect(pasivos.horizontal.porcentual).toBeCloseTo(0.397661, 5);
    expect(pasivos.vertical.t).toBeCloseTo(0.454113, 5);
    expect(pasivos.vertical.t1).toBeCloseTo(0.405422, 5);
  });

  test("costo de ventas (un solo rubro comercial): var 14.04%", () => {
    const f = filaPor(analisis.estadoResultados, "costoVentas");
    expect(f.valorT).toBe(2_730_000);
    expect(f.valorT1).toBe(2_394_000);
    expect(f.horizontal.porcentual).toBeCloseTo(0.140351, 5);
  });
});

describe("desglose individual de rubro ER con cuenta única", () => {
  test("muestra la cuenta junto al subtotal sin duplicar el subtotal", () => {
    const cuentas: CuentaSaldos[] = [
      { nombre: "Ingreso por intereses", rubro: "ER-INGFIN", debeT: 0, haberT: 40, saldoT1: 30, saldoT2: 0 },
    ];
    const { porRubro } = agregarPorRubro(cuentas);
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0, accionesT: null, accionesT1: null });
    const bg = calcularBalanceGeneral(porRubro, er);
    const { estadoResultados } = calcularAnalisisHorizontalVertical(cuentas, er, bg, PARAMETROS);

    const cuenta = filaPorNombre(estadoResultados, "Ingreso por intereses");
    expect(cuenta.esSubtotal).toBe(false);
    expect(cuenta.valorT).toBe(40);
    expect(cuenta.valorT1).toBe(30);
    expect(estadoResultados.filter((f) => f.clave === "ingresosFinancieros")).toHaveLength(1);
    expect(filaPor(estadoResultados, "ingresosFinancieros").valorT).toBe(40);
  });
});

describe("base cero y descuadres no bloqueantes", () => {
  test("una cuenta con t−1 = 0 produce variación N/D y vertical N/D en t−1", () => {
    const cuentas: CuentaSaldos[] = [
      { nombre: "Ventas", rubro: "ER-VENTAS", debeT: 0, haberT: 100, saldoT1: 0, saldoT2: 0 },
    ];
    const { porRubro } = agregarPorRubro(cuentas);
    const er = calcularEstadoResultados(porRubro, {
      tasaIsr: 0,
      accionesT: null,
      accionesT1: null,
    });
    const bg = calcularBalanceGeneral(porRubro, er);
    const { estadoResultados } = calcularAnalisisHorizontalVertical(cuentas, er, bg, PARAMETROS);

    const f = filaPor(estadoResultados, "ventasBrutas");
    expect(f.valorT).toBe(100);
    expect(f.valorT1).toBe(0);
    expect(f.horizontal.porcentual).toBeNull();
    expect(f.vertical.t).toBeCloseTo(1.0, 10);
    expect(f.vertical.t1).toBeNull();
  });

  test("un balance descuadrado no lanza y sigue calculando el análisis", () => {
    const { cuentas, er, bg } = pipeline(altamiraFixture);
    expect(bg.t.diferencia).toBe(0);

    // Se descuadra el activo sin contrapartida (+100,000 en CxC).
    const descuadrado = cuentas.map((c) =>
      c.rubro === "AC-CXC" ? { ...c, debeT: c.debeT + 100_000 } : c,
    );
    const { porRubro } = agregarPorRubro(descuadrado);
    const erDes = calcularEstadoResultados(porRubro, paramsEr(altamiraFixture));
    const bgDes = calcularBalanceGeneral(porRubro, erDes);
    expect(bgDes.t.diferencia).toBe(100_000);

    const { balance } = calcularAnalisisHorizontalVertical(descuadrado, erDes, bgDes, PARAMETROS);
    const activos = filaPor(balance, "totalActivos");
    expect(activos.valorT).toBe(7_893_750);
    expect(activos.horizontal.porcentual).toBeCloseTo(0.13006, 5);
  });
});
