import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";

describe("fixtures de datos de prueba", () => {
  test("Altamira contiene las 50 cuentas, saldos de balanza y ventas por producto de la fuente", () => {
    expect(altamiraFixture.empresa).toEqual({
      nombre: "Industrias Plásticas Altamira, S.A.",
      anioT: 2025,
    });
    expect(altamiraFixture.cuentas).toHaveLength(50);
    expect(altamiraFixture.cuentas.reduce((sum, cuenta) => sum + cuenta.debeT, 0)).toBe(20_116_250);
    expect(altamiraFixture.cuentas.reduce((sum, cuenta) => sum + cuenta.haberT, 0)).toBe(20_116_250);
    expect(altamiraFixture.productos).toEqual([
      { nombre: "Garrafones 5 gal", unidadesT: 1_160_000, precioT: 4.5 },
      { nombre: "Cubetas industriales", unidadesT: 480_000, precioT: 9 },
    ]);
    expect(altamiraFixture.parametros).toMatchObject({
      tasaIsr: 0.25,
      diasAnio: 360,
      accionesT: 200_000,
      accionesT1: 200_000,
      valorNominal: 5,
      precioMercado: null,
      umbralAmarillo: 0.1,
    });
    expect(altamiraFixture.industria).toHaveLength(13);
    expect(altamiraFixture.industria.map(({ valor }) => valor)).toEqual([
      0.045, 0.055, 0.115, 8, 45, 7, 2.4, 1.25, 1.9, 1.1, 0.5, 4.5, 3,
    ]);
  });

  test("el caso genérico contiene sus 27 cuentas, tres productos y valores opcionales", () => {
    expect(genericFixture.empresa).toEqual({ nombre: "Comercial Ejemplo, S.A.", anioT: 2025 });
    expect(genericFixture.cuentas).toHaveLength(27);
    expect(genericFixture.cuentas.reduce((sum, cuenta) => sum + cuenta.debeT, 0)).toBe(7_090_900);
    expect(genericFixture.cuentas.reduce((sum, cuenta) => sum + cuenta.haberT, 0)).toBe(7_090_900);
    expect(genericFixture.productos).toEqual([
      { nombre: "Línea A", unidadesT: 12_000, precioT: 150 },
      { nombre: "Línea B", unidadesT: 8_000, precioT: 180 },
      { nombre: "Línea C", unidadesT: 15_000, precioT: 64 },
    ]);
    expect(genericFixture.parametros).toMatchObject({
      tasaIsr: 0.3,
      diasAnio: 360,
      accionesT: 60_000,
      accionesT1: 60_000,
      precioMercado: null,
    });
    expect(genericFixture.industria).toHaveLength(13);
    expect(genericFixture.industria.find(({ indicador }) => indicador === "roa")?.valor).toBeNull();
    expect(genericFixture.industria.find(({ indicador }) => indicador === "rotacionActivosFijos")?.valor).toBeNull();
    expect(genericFixture.industria.map(({ valor }) => valor)).toEqual([
      0.05, null, 0.15, 8, 45, 5, null, 1.8, 1.5, 0.8, 0.55, 5, 2,
    ]);
  });
});
