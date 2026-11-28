import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import { calcularRazones, type Razones } from "../src/domain/razones";
import { calcularDuPont } from "../src/domain/dupont";

function paramsEr(fixture: CasoFixture): ParametrosEstadoResultados {
  return {
    tasaIsr: fixture.parametros.tasaIsr,
    accionesT: fixture.parametros.accionesT,
    accionesT1: fixture.parametros.accionesT1,
  };
}

function paramsRazones(fixture: CasoFixture) {
  return {
    diasAnio: fixture.parametros.diasAnio,
    umbralAmarillo: fixture.parametros.umbralAmarillo,
  };
}

function calcular(fixture: CasoFixture): Razones {
  const { porRubro } = agregarPorRubro(fixture.cuentas);
  const er = calcularEstadoResultados(porRubro, paramsEr(fixture));
  const balance = calcularBalanceGeneral(porRubro, er);
  return calcularRazones(porRubro, er, balance, fixture.industria, paramsRazones(fixture));
}

function num(v: number | null): number {
  expect(v).not.toBeNull();
  return v as number;
}

describe("Du Pont (SPECS/03 §4): Altamira, anexo A.5", () => {
  test("descompone margen × rotación × apalancamiento en 2024 y 2025", () => {
    const dupont = calcularDuPont(calcular(altamiraFixture));

    expect(num(dupont.t1.margen)).toBeCloseTo(0.0534, 4);
    expect(num(dupont.t.margen)).toBeCloseTo(0.0224, 4);
    expect(num(dupont.t1.rotacionActivos)).toBeCloseTo(1.2276, 4);
    expect(num(dupont.t.rotacionActivos)).toBeCloseTo(1.1947, 4);
    expect(num(dupont.t1.roa)).toBeCloseTo(0.0656, 4);
    expect(num(dupont.t.roa)).toBeCloseTo(0.0268, 4);
    expect(num(dupont.t1.multiplicador)).toBeCloseTo(2.0689, 4);
    expect(num(dupont.t.multiplicador)).toBeCloseTo(2.2257, 4);
    expect(num(dupont.t1.roe)).toBeCloseTo(0.1357, 4);
    expect(num(dupont.t.roe)).toBeCloseTo(0.0595, 4);
  });

  test("CA-5.3: el ROE de Du Pont coincide con el ROE directo en ambos años", () => {
    const dupont = calcularDuPont(calcular(altamiraFixture));
    expect(num(dupont.t1.roe)).toBeCloseTo(num(dupont.t1.roeDirecto), 5);
    expect(num(dupont.t.roe)).toBeCloseTo(num(dupont.t.roeDirecto), 5);
    expect(dupont.t1.coincide).toBe(true);
    expect(dupont.t.coincide).toBe(true);
  });

  test("expone la participación del capital derivada de D/A para ambos años", () => {
    const dupont = calcularDuPont(calcular(altamiraFixture));
    expect(dupont.t1.participacionCapital).toBeCloseTo(1 - num(dupont.t1.deudasActivos), 12);
    expect(dupont.t.participacionCapital).toBeCloseTo(1 - num(dupont.t.deudasActivos), 12);
  });

  test("conserva participación cero y negativa como dato sin definir ROE", () => {
    const razones = calcular(altamiraFixture);
    const cambiarDeudas = (t: number, t1: number): Razones => {
      const original = razones.porCodigo.deudasActivos;
      const deudasActivos = {
        ...original,
        t: { ...original.t, valor: t },
        t1: { ...original.t1, valor: t1 },
      };
      return {
        ...razones,
        porCodigo: { ...razones.porCodigo, deudasActivos },
        razones: razones.razones.map((razon) => razon.codigo === "deudasActivos" ? deudasActivos : razon),
      };
    };
    const dupont = calcularDuPont(cambiarDeudas(1, 1.1));
    expect(dupont.t.participacionCapital).toBe(0);
    expect(dupont.t1.participacionCapital).toBeCloseTo(-0.1, 12);
    expect(dupont.t.multiplicador).toBeNull();
    expect(dupont.t1.multiplicador).toBeNull();
    expect(dupont.t.roe).toBeNull();
    expect(dupont.t1.roe).toBeNull();
  });
});

describe("Du Pont (SPECS/03 §4): caso genérico, anexo E.3/E.4", () => {
  test("reproduce el Du Pont del caso genérico y el control de ROE", () => {
    const dupont = calcularDuPont(calcular(genericFixture));

    expect(num(dupont.t1.margen)).toBeCloseTo(0.0706, 4);
    expect(num(dupont.t.margen)).toBeCloseTo(0.0541, 4);
    expect(num(dupont.t1.rotacionActivos)).toBeCloseTo(1.77, 2);
    expect(num(dupont.t.rotacionActivos)).toBeCloseTo(1.56, 2);
    expect(num(dupont.t1.roa)).toBeCloseTo(0.1251, 4);
    expect(num(dupont.t.roa)).toBeCloseTo(0.0846, 4);
    expect(num(dupont.t1.deudasActivos)).toBeCloseTo(0.4054, 4);
    expect(num(dupont.t.deudasActivos)).toBeCloseTo(0.4541, 4);
    expect(num(dupont.t1.multiplicador)).toBeCloseTo(1.6819, 4);
    expect(num(dupont.t.multiplicador)).toBeCloseTo(1.8319, 4);
    expect(num(dupont.t1.roe)).toBeCloseTo(0.2105, 4);
    expect(num(dupont.t.roe)).toBeCloseTo(0.1550, 4);
    expect(dupont.t1.coincide).toBe(true);
    expect(dupont.t.coincide).toBe(true);
  });
});

describe("Du Pont (SPECS/03 §4): denominadores nulos", () => {
  test("sin datos → todo N/D y control no verificable", () => {
    const porRubro = {};
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0.25, accionesT: 1, accionesT1: 1 });
    const balance = calcularBalanceGeneral(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, [], { diasAnio: 360, umbralAmarillo: 0.1 });
    const dupont = calcularDuPont(razones);

    for (const anio of [dupont.t, dupont.t1]) {
      expect(anio.margen).toBeNull();
      expect(anio.rotacionActivos).toBeNull();
      expect(anio.roa).toBeNull();
      expect(anio.deudasActivos).toBeNull();
      expect(anio.participacionCapital).toBeNull();
      expect(anio.multiplicador).toBeNull();
      expect(anio.roe).toBeNull();
      expect(anio.roeDirecto).toBeNull();
      expect(anio.coincide).toBe(false);
    }
  });
});
