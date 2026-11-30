import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import {
  RUBROS_OBLIGATORIOS,
  alertaDe,
  alertas,
  hayAlertaRoja,
  validarVA1,
  validarVA6,
  validarVA7,
  validarVA8,
} from "../src/domain/validaciones";

describe("VA-1 · balance de la balanza t (Σ debe = Σ haber)", () => {
  test("Altamira está cuadrada: 20,116,250 = 20,116,250", () => {
    const r = validarVA1(altamiraFixture.cuentas);
    expect(r.cumple).toBe(true);
    expect(r.totalDebe).toBe(20_116_250);
    expect(r.totalHaber).toBe(20_116_250);
    expect(r.diferencia).toBe(0);
  });

  test("el caso genérico está cuadrado: 7,090,900 = 7,090,900", () => {
    const r = validarVA1(genericFixture.cuentas);
    expect(r.cumple).toBe(true);
    expect(r.totalDebe).toBe(7_090_900);
    expect(r.totalHaber).toBe(7_090_900);
    expect(r.diferencia).toBe(0);
  });

  test("detecta el descuadre y reporta la diferencia exacta (CA-1.2)", () => {
    const cuentas = altamiraFixture.cuentas.map((c) =>
      c.rubro === "AC-CXC" ? { ...c, debeT: 1_435_000 } : c,
    );
    const r = validarVA1(cuentas);
    expect(r.cumple).toBe(false);
    expect(r.totalDebe).toBe(20_216_250);
    expect(r.totalHaber).toBe(20_116_250);
    expect(r.diferencia).toBe(100_000);
  });

  test("es pura: no muta las cuentas de entrada", () => {
    const congeladas = altamiraFixture.cuentas.map((c) => Object.freeze({ ...c }));
    const r = validarVA1(congeladas);
    expect(r.totalDebe).toBe(20_116_250);
    expect(congeladas).toEqual(altamiraFixture.cuentas);
  });

  test("absorbe residuo IEEE754: 0.1 + 0.2 vs 0.3 no descuadra la balanza", () => {
    const cuentas = [
      { rubro: "AC-CAJA", debeT: 0.1, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "AC-CAJA", debeT: 0.2, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "CAP-SOCIAL", debeT: 0, haberT: 0.3, saldoT1: 0, saldoT2: 0 },
    ];
    const r = validarVA1(cuentas);
    expect(r.cumple).toBe(true);
  });

  test("no oculta una diferencia real de un centavo", () => {
    const cuentas = [
      { rubro: "AC-CAJA", debeT: 0.31, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "CAP-SOCIAL", debeT: 0, haberT: 0.3, saldoT1: 0, saldoT2: 0 },
    ];
    const r = validarVA1(cuentas);
    expect(r.cumple).toBe(false);
    expect(r.diferencia).toBeCloseTo(0.01, 10);
  });
});

describe("VA-6 · Σ ventas por producto = ventas brutas t", () => {
  test("Altamira concilia: 9,540,000 = 9,540,000", () => {
    const r = validarVA6(altamiraFixture.productos, altamiraFixture.cuentas);
    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(true);
    expect(r.ventasProducto).toBe(9_540_000);
    expect(r.ventasBrutasT).toBe(9_540_000);
    expect(r.diferencia).toBe(0);
  });

  test("el caso genérico concilia: 4,200,000 = 4,200,000", () => {
    const r = validarVA6(genericFixture.productos, genericFixture.cuentas);
    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(true);
    expect(r.ventasProducto).toBe(4_200_000);
    expect(r.ventasBrutasT).toBe(4_200_000);
    expect(r.diferencia).toBe(0);
  });

  test("detecta diferencia entre productos y ventas brutas", () => {
    const cuentas = [{ rubro: "ER-VENTAS", debeT: 0, haberT: 1_000, saldoT1: 0, saldoT2: 0 }];
    const productos = [
      { nombre: "P1", unidadesT: 2, precioT: 600 },
    ];
    const r = validarVA6(productos, cuentas);
    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(false);
    expect(r.ventasProducto).toBe(1_200);
    expect(r.ventasBrutasT).toBe(1_000);
    expect(r.diferencia).toBe(200);
  });

  test("con la tabla de productos vacía no aplica y no avisa", () => {
    const r = validarVA6([], altamiraFixture.cuentas);
    expect(r.aplica).toBe(false);
    expect(r.cumple).toBe(true);
    expect(r.ventasProducto).toBe(0);
    expect(r.diferencia).toBe(0);
    expect(alertaDe(r)).toBeNull();
  });

  test("absorbe residuo IEEE754: 3 × 0.1 = 0.3 sin falso aviso", () => {
    const cuentas = [{ rubro: "ER-VENTAS", debeT: 0, haberT: 0.3, saldoT1: 0, saldoT2: 0 }];
    const productos = [
      { nombre: "A", unidadesT: 1, precioT: 0.1 },
      { nombre: "B", unidadesT: 1, precioT: 0.1 },
      { nombre: "C", unidadesT: 1, precioT: 0.1 },
    ];
    const r = validarVA6(productos, cuentas);
    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(true);
  });

  test("no oculta una diferencia real de un centavo", () => {
    const cuentas = [{ rubro: "ER-VENTAS", debeT: 0, haberT: 1.0, saldoT1: 0, saldoT2: 0 }];
    const productos = [{ nombre: "A", unidadesT: 1, precioT: 1.01 }];
    const r = validarVA6(productos, cuentas);
    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(false);
    expect(r.diferencia).toBeCloseTo(0.01, 10);
  });
});

describe("VA-7 · toda cuenta con importe tiene rubro válido", () => {
  test("Altamira clasifica sus 50 cuentas sin descartar ninguna", () => {
    const r = validarVA7(altamiraFixture.cuentas);
    expect(r.cumple).toBe(true);
    expect(r.sinClasificar).toHaveLength(0);
  });

  test("el caso genérico clasifica sus 27 cuentas sin descartar ninguna", () => {
    const r = validarVA7(genericFixture.cuentas);
    expect(r.cumple).toBe(true);
    expect(r.sinClasificar).toHaveLength(0);
  });

  test("un rubro inventado con importe dispara la alerta con el nombre de la cuenta", () => {
    const cuentas = [
      { nombre: "Inventario en tránsito", rubro: "RUBRO-INVENTADO", debeT: 10_000, haberT: 0, saldoT1: 0, saldoT2: 0 },
      ...altamiraFixture.cuentas,
    ];
    const r = validarVA7(cuentas);
    expect(r.cumple).toBe(false);
    expect(r.sinClasificar).toHaveLength(1);
    expect(r.sinClasificar[0]?.nombre).toBe("Inventario en tránsito");
  });

  test("rubro nulo o vacío con importe también dispara la alerta", () => {
    const cuentas = [
      { nombre: "Cuenta sin rubro", rubro: null, debeT: 500, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { nombre: "Cuenta vacía", rubro: "", debeT: 0, haberT: 300, saldoT1: 0, saldoT2: 0 },
    ];
    const r = validarVA7(cuentas);
    expect(r.cumple).toBe(false);
    expect(r.sinClasificar).toHaveLength(2);
  });

  test("una cuenta sin importe y sin rubro no dispara VA-7", () => {
    const cuentas = [
      { nombre: "Fila en blanco", rubro: null, debeT: 0, haberT: 0, saldoT1: 0, saldoT2: 0 },
      ...altamiraFixture.cuentas,
    ];
    const r = validarVA7(cuentas);
    expect(r.cumple).toBe(true);
    expect(r.sinClasificar).toHaveLength(0);
  });
});

describe("VA-8 · rubros mínimos obligatorios presentes", () => {
  test("los obligatorios son exactamente ER-VENTAS, AC-CAJA y CAP-UR", () => {
    expect([...RUBROS_OBLIGATORIOS]).toEqual(["ER-VENTAS", "AC-CAJA", "CAP-UR"]);
  });

  test("Altamira tiene los tres rubros mínimos", () => {
    const r = validarVA8(altamiraFixture.cuentas);
    expect(r.cumple).toBe(true);
    expect(r.faltantes).toHaveLength(0);
  });

  test("el caso genérico tiene los tres rubros mínimos", () => {
    const r = validarVA8(genericFixture.cuentas);
    expect(r.cumple).toBe(true);
    expect(r.faltantes).toHaveLength(0);
  });

  test("reporta el rubro obligatorio ausente", () => {
    const cuentas = genericFixture.cuentas.filter((c) => c.rubro !== "AC-CAJA");
    const r = validarVA8(cuentas);
    expect(r.cumple).toBe(false);
    expect(r.faltantes).toEqual(["AC-CAJA"]);
  });

  test("reporta todos los rubros ausentes a la vez", () => {
    const cuentas = [{ rubro: "AC-INV", debeT: 100, haberT: 0, saldoT1: 0, saldoT2: 0 }];
    const r = validarVA8(cuentas);
    expect(r.cumple).toBe(false);
    expect([...r.faltantes].sort()).toEqual(["AC-CAJA", "CAP-UR", "ER-VENTAS"]);
  });

  test("un rubro presente con saldo cero sigue contando como presente", () => {
    const cuentas = [
      { rubro: "ER-VENTAS", debeT: 0, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "AC-CAJA", debeT: 0, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "CAP-UR", debeT: 0, haberT: 0, saldoT1: 0, saldoT2: 0 },
    ];
    const r = validarVA8(cuentas);
    expect(r.cumple).toBe(true);
    expect(r.faltantes).toHaveLength(0);
  });
});

describe("alertas no bloqueantes", () => {
  test("una validación en verde no produce alerta", () => {
    expect(alertaDe(validarVA1(altamiraFixture.cuentas))).toBeNull();
    expect(alertaDe(validarVA8(altamiraFixture.cuentas))).toBeNull();
  });

  test("VA-1 descuadrada produce alerta roja con la diferencia", () => {
    const cuentas = altamiraFixture.cuentas.map((c) =>
      c.rubro === "AC-CXC" ? { ...c, debeT: 1_435_000 } : c,
    );
    const a = alertaDe(validarVA1(cuentas));
    expect(a).not.toBeNull();
    expect(a?.id).toBe("VA-1");
    expect(a?.nivel).toBe("alerta");
    expect(a?.diferencia).toBe(100_000);
  });

  test("VA-6 descuadrada produce aviso amarillo", () => {
    const cuentas = [{ rubro: "ER-VENTAS", debeT: 0, haberT: 1_000, saldoT1: 0, saldoT2: 0 }];
    const a = alertaDe(validarVA6([{ nombre: "P", unidadesT: 2, precioT: 600 }], cuentas));
    expect(a).not.toBeNull();
    expect(a?.id).toBe("VA-6");
    expect(a?.nivel).toBe("aviso");
    expect(a?.diferencia).toBe(200);
  });

  test("VA-7 con cuentas sin clasificar produce alerta roja con los nombres", () => {
    const cuentas = [
      { nombre: "Inventario en tránsito", rubro: "RUBRO-INVENTADO", debeT: 10_000, haberT: 0, saldoT1: 0, saldoT2: 0 },
      ...altamiraFixture.cuentas,
    ];
    const a = alertaDe(validarVA7(cuentas));
    expect(a).not.toBeNull();
    expect(a?.id).toBe("VA-7");
    expect(a?.nivel).toBe("alerta");
    expect(a?.diferencia).toBe(1);
    expect(a?.mensaje).toContain("Inventario en tránsito");
  });

  test("VA-8 con rubros faltantes produce alerta roja con los códigos", () => {
    const a = alertaDe(validarVA8(genericFixture.cuentas.filter((c) => c.rubro !== "AC-CAJA")));
    expect(a).not.toBeNull();
    expect(a?.id).toBe("VA-8");
    expect(a?.nivel).toBe("alerta");
    expect(a?.diferencia).toBe(1);
    expect(a?.mensaje).toContain("AC-CAJA");
  });

  test("alertas recolecta solo las que fallan y hayAlertaRoja las detecta", () => {
    const resultados = [
      validarVA1(altamiraFixture.cuentas),
      validarVA6(altamiraFixture.productos, altamiraFixture.cuentas),
      validarVA7(altamiraFixture.cuentas),
      validarVA8(altamiraFixture.cuentas),
    ];
    expect(alertas(resultados)).toHaveLength(0);
    expect(hayAlertaRoja(resultados)).toBe(false);

    const descuadre = altamiraFixture.cuentas.map((c) =>
      c.rubro === "AC-CXC" ? { ...c, debeT: 1_435_000 } : c,
    );
    const conFalla = [
      validarVA1(descuadre),
      validarVA6(altamiraFixture.productos, altamiraFixture.cuentas),
      validarVA7(altamiraFixture.cuentas),
      validarVA8(altamiraFixture.cuentas),
    ];
    expect(alertas(conFalla).map((a) => a.id)).toEqual(["VA-1"]);
    expect(hayAlertaRoja(conFalla)).toBe(true);
  });
});
