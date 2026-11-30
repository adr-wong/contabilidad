import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import {
  alertaDeBalance,
  alertasBalance,
  validarBalanceGeneral,
  validarVA2,
  validarVA3,
  validarVA4,
  validarVA5,
} from "../src/domain/validaciones-balance";

function contextoAltamira() {
  const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
  const er = calcularEstadoResultados(porRubro, {
    tasaIsr: altamiraFixture.parametros.tasaIsr,
    accionesT: altamiraFixture.parametros.accionesT,
    accionesT1: altamiraFixture.parametros.accionesT1,
  });
  const balance = calcularBalanceGeneral(porRubro, er);
  return { porRubro, er, balance };
}

function contextoGenerico() {
  const { porRubro } = agregarPorRubro(genericFixture.cuentas);
  const er = calcularEstadoResultados(porRubro, {
    tasaIsr: genericFixture.parametros.tasaIsr,
    accionesT: genericFixture.parametros.accionesT,
    accionesT1: genericFixture.parametros.accionesT1,
  });
  const balance = calcularBalanceGeneral(porRubro, er);
  return { porRubro, er, balance };
}

describe("VA-2 · Activos t = Pasivos + Capital t", () => {
  test("Altamira 2025 está cuadrada: 7,793,750 = 7,793,750", () => {
    const r = validarVA2(contextoAltamira().balance);
    expect(r.cumple).toBe(true);
    expect(r.totalActivos).toBe(7_793_750);
    expect(r.totalPasivosYCapital).toBe(7_793_750);
    expect(r.diferencia).toBe(0);
  });

  test("el caso genérico está cuadrado: 2,631,500 = 2,631,500", () => {
    const r = validarVA2(contextoGenerico().balance);
    expect(r.cumple).toBe(true);
    expect(r.totalActivos).toBe(2_631_500);
    expect(r.totalPasivosYCapital).toBe(2_631_500);
    expect(r.diferencia).toBe(0);
  });

  test("detecta el descuadre y reporta la diferencia exacta (CA-1.2)", () => {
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
    const balance = calcularBalanceGeneral(descuadrado, er);
    const r = validarVA2(balance);
    expect(r.cumple).toBe(false);
    expect(r.totalActivos).toBe(7_893_750);
    expect(r.totalPasivosYCapital).toBe(7_793_750);
    expect(r.diferencia).toBe(100_000);
  });
});

describe("VA-3 · Activos t−1 = Pasivos + Capital t−1", () => {
  test("Altamira 2024 está cuadrada: 6,985,250 = 6,985,250", () => {
    const r = validarVA3(contextoAltamira().balance);
    expect(r.cumple).toBe(true);
    expect(r.totalActivos).toBe(6_985_250);
    expect(r.totalPasivosYCapital).toBe(6_985_250);
    expect(r.diferencia).toBe(0);
  });

  test("el caso genérico está cuadrado: 2,108,900 = 2,108,900", () => {
    const r = validarVA3(contextoGenerico().balance);
    expect(r.cumple).toBe(true);
    expect(r.totalActivos).toBe(2_108_900);
    expect(r.totalPasivosYCapital).toBe(2_108_900);
    expect(r.diferencia).toBe(0);
  });

  test("detecta un descuadre histórico en t−1", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const descuadrado = {
      ...porRubro,
      "AC-CXC": { ...porRubro["AC-CXC"]!, t1: 1_160_000 },
    };
    const er = calcularEstadoResultados(descuadrado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const balance = calcularBalanceGeneral(descuadrado, er);
    const r = validarVA3(balance);
    expect(r.cumple).toBe(false);
    expect(r.totalActivos).toBe(7_085_250);
    expect(r.diferencia).toBe(100_000);
  });
});

describe("VA-4 · Activos t−2 = Pasivos + Capital t−2", () => {
  test("Altamira 2023 está cuadrada: 6,731,000 = 6,731,000", () => {
    const r = validarVA4(contextoAltamira().balance);
    expect(r.cumple).toBe(true);
    expect(r.totalActivos).toBe(6_731_000);
    expect(r.totalPasivosYCapital).toBe(6_731_000);
    expect(r.diferencia).toBe(0);
  });

  test("el caso genérico está cuadrado: 1,873,000 = 1,873,000", () => {
    const r = validarVA4(contextoGenerico().balance);
    expect(r.cumple).toBe(true);
    expect(r.totalActivos).toBe(1_873_000);
    expect(r.totalPasivosYCapital).toBe(1_873_000);
    expect(r.diferencia).toBe(0);
  });

  test("detecta un descuadre histórico en t−2", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const descuadrado = {
      ...porRubro,
      "AC-CXC": { ...porRubro["AC-CXC"]!, t2: 1_080_000 },
    };
    const er = calcularEstadoResultados(descuadrado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const balance = calcularBalanceGeneral(descuadrado, er);
    const r = validarVA4(balance);
    expect(r.cumple).toBe(false);
    expect(r.totalActivos).toBe(6_831_000);
    expect(r.diferencia).toBe(100_000);
  });
});

describe("VA-5 · ISR calculado t = rubro ER-ISR t", () => {
  test("Altamira concilia: 69,500 = 69,500", () => {
    const { porRubro, er } = contextoAltamira();
    const r = validarVA5(porRubro, er);
    expect(r.cumple).toBe(true);
    expect(r.isrCalculado).toBe(69_500);
    expect(r.isrBalanza).toBe(69_500);
    expect(r.diferencia).toBe(0);
  });

  test("el caso genérico concilia: 95,400 = 95,400", () => {
    const { porRubro, er } = contextoGenerico();
    const r = validarVA5(porRubro, er);
    expect(r.cumple).toBe(true);
    expect(r.isrCalculado).toBe(95_400);
    expect(r.isrBalanza).toBe(95_400);
    expect(r.diferencia).toBe(0);
  });

  test("detecta diferencia entre ISR calculado y el rubro ER-ISR (S2)", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    // Intereses +50,000 sin contrapartida: UAI baja, ISR calculado baja a 57,000.
    const modificado = {
      ...porRubro,
      "ER-INTERES": { ...porRubro["ER-INTERES"]!, t: 264_000 },
    };
    const er = calcularEstadoResultados(modificado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const r = validarVA5(modificado, er);
    expect(r.cumple).toBe(false);
    expect(r.isrCalculado).toBe(57_000);
    expect(r.isrBalanza).toBe(69_500);
    expect(r.diferencia).toBe(-12_500);
  });
});

describe("robustez ante ruido de punto flotante", () => {
  test("VA-2 absorbe el residuo IEEE754 de 0.1 + 0.2 vs 0.3", () => {
    const cuentas = [
      { rubro: "AC-CAJA", debeT: 0.1, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "AC-CAJA", debeT: 0.2, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "CAP-SOCIAL", debeT: 0, haberT: 0.3, saldoT1: 0, saldoT2: 0 },
    ];
    const { porRubro } = agregarPorRubro(cuentas);
    const er = calcularEstadoResultados(porRubro, {
      tasaIsr: 0.25,
      accionesT: 0,
      accionesT1: 0,
    });
    const balance = calcularBalanceGeneral(porRubro, er);
    expect(validarVA2(balance).cumple).toBe(true);
  });

  test("VA-5 absorbe el residuo IEEE754 en el rubro ER-ISR", () => {
    const { porRubro, er } = contextoAltamira();
    const conRuido = {
      ...porRubro,
      "ER-ISR": { ...porRubro["ER-ISR"]!, t: 69_500.00000000001 },
    };
    expect(validarVA5(conRuido, er).cumple).toBe(true);
  });

  test("VA-5 no oculta una diferencia real de un centavo", () => {
    const { porRubro, er } = contextoAltamira();
    const conCentavo = {
      ...porRubro,
      "ER-ISR": { ...porRubro["ER-ISR"]!, t: 69_500.01 },
    };
    const r = validarVA5(conCentavo, er);
    expect(r.cumple).toBe(false);
    expect(r.diferencia).toBeCloseTo(-0.01, 10);
  });
});

describe("alertas no bloqueantes y conveniencia", () => {
  test("una validación en verde no produce alerta", () => {
    const { porRubro, er, balance } = contextoAltamira();
    expect(alertaDeBalance(validarVA2(balance))).toBeNull();
    expect(alertaDeBalance(validarVA3(balance))).toBeNull();
    expect(alertaDeBalance(validarVA4(balance))).toBeNull();
    expect(alertaDeBalance(validarVA5(porRubro, er))).toBeNull();
  });

  test("VA-2 descuadrada produce alerta roja con la diferencia", () => {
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
    const a = alertaDeBalance(validarVA2(calcularBalanceGeneral(descuadrado, er)));
    expect(a).not.toBeNull();
    expect(a?.id).toBe("VA-2");
    expect(a?.nivel).toBe("alerta");
    expect(a?.diferencia).toBe(100_000);
    expect(a?.mensaje).toContain("activos");
  });

  test("VA-5 descuadrada produce aviso amarillo con la diferencia", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = {
      ...porRubro,
      "ER-INTERES": { ...porRubro["ER-INTERES"]!, t: 264_000 },
    };
    const er = calcularEstadoResultados(modificado, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: altamiraFixture.parametros.accionesT1,
    });
    const a = alertaDeBalance(validarVA5(modificado, er));
    expect(a).not.toBeNull();
    expect(a?.id).toBe("VA-5");
    expect(a?.nivel).toBe("aviso");
    expect(a?.diferencia).toBe(-12_500);
    expect(a?.mensaje).toContain("ER-ISR");
  });

  test("validarBalanceGeneral devuelve VA-2..VA-5 en orden y alertasBalance solo fallas", () => {
    const { porRubro, er, balance } = contextoAltamira();
    const resultados = validarBalanceGeneral(porRubro, er, balance);
    expect(resultados.map((r) => r.id)).toEqual(["VA-2", "VA-3", "VA-4", "VA-5"]);
    expect(alertasBalance(resultados)).toHaveLength(0);
  });

  test("es puro: no muta el balance ni los resultados de entrada", () => {
    const { balance } = contextoAltamira();
    const congelado = Object.freeze(balance.t);
    const r = validarVA2({ t: congelado, t1: balance.t1, t2: balance.t2 });
    expect(r.totalActivos).toBe(7_793_750);
    expect(balance.t.totalActivos).toBe(7_793_750);
  });
});
