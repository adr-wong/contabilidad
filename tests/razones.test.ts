import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import {
  calcularRazones,
  calcularSemaforo,
  type CodigoRazon,
  type ColorSemaforo,
  type ParametrosRazones,
  type Razones,
} from "../src/domain/razones";

/** Extrae un valor no nulo (falla si la razón es N/D). */
function num(v: number | null): number {
  expect(v).not.toBeNull();
  return v as number;
}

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

/** Corre el pipeline completo (rubros → ER → balance → razones) para un fixture. */
function calcular(fixture: CasoFixture): Razones {
  const { porRubro } = agregarPorRubro(fixture.cuentas);
  const er = calcularEstadoResultados(porRubro, paramsEr(fixture));
  const balance = calcularBalanceGeneral(porRubro, er);
  return calcularRazones(porRubro, er, balance, fixture.industria, paramsRazones(fixture));
}

const altamira = (): Razones => calcular(altamiraFixture);
const generico = (): Razones => calcular(genericFixture);

describe("razones financieras (módulo 5): Altamira, anexo A.4", () => {
  test("CA-5.1: reproduce Altamira 2025 (t) a 2 decimales", () => {
    const { porCodigo } = altamira();
    expect(num(porCodigo.margenUtilidad.t.valor)).toBeCloseTo(0.0224, 4);
    expect(num(porCodigo.roa.t.valor)).toBeCloseTo(0.0268, 4);
    expect(num(porCodigo.roe.t.valor)).toBeCloseTo(0.0595, 4);
    expect(num(porCodigo.rotacionCxc.t.valor)).toBeCloseTo(7.19, 2);
    expect(num(porCodigo.periodoPromedioCobranza.t.valor)).toBeCloseTo(50.07, 2);
    expect(num(porCodigo.rotacionInventario.t.valor)).toBeCloseTo(6.47, 2);
    expect(num(porCodigo.rotacionActivosFijos.t.valor)).toBeCloseTo(2.26, 2);
    expect(num(porCodigo.rotacionActivosTotales.t.valor)).toBeCloseTo(1.19, 2);
    expect(num(porCodigo.razonCirculante.t.valor)).toBeCloseTo(1.69, 2);
    expect(num(porCodigo.razonRapida.t.valor)).toBeCloseTo(0.93, 2);
    expect(num(porCodigo.deudasActivos.t.valor)).toBeCloseTo(0.5507, 4);
    expect(num(porCodigo.interesGanado.t.valor)).toBeCloseTo(2.42, 2);
    expect(num(porCodigo.coberturaCargosFijos.t.valor)).toBeCloseTo(1.82, 2);
  });

  test("CA-5.1: reproduce Altamira 2024 (t−1) a 2 decimales", () => {
    const { porCodigo } = altamira();
    expect(num(porCodigo.margenUtilidad.t1.valor)).toBeCloseTo(0.0534, 4);
    expect(num(porCodigo.roa.t1.valor)).toBeCloseTo(0.0656, 4);
    expect(num(porCodigo.roe.t1.valor)).toBeCloseTo(0.1357, 4);
    expect(num(porCodigo.rotacionCxc.t1.valor)).toBeCloseTo(8.34, 2);
    expect(num(porCodigo.periodoPromedioCobranza.t1.valor)).toBeCloseTo(43.16, 2);
    expect(num(porCodigo.rotacionInventario.t1.valor)).toBeCloseTo(7.42, 2);
    expect(num(porCodigo.rotacionActivosFijos.t1.valor)).toBeCloseTo(2.30, 2);
    expect(num(porCodigo.rotacionActivosTotales.t1.valor)).toBeCloseTo(1.23, 2);
    expect(num(porCodigo.razonCirculante.t1.valor)).toBeCloseTo(1.80, 2);
    expect(num(porCodigo.razonRapida.t1.valor)).toBeCloseTo(1.06, 2);
    expect(num(porCodigo.deudasActivos.t1.valor)).toBeCloseTo(0.5167, 4);
    expect(num(porCodigo.interesGanado.t1.valor)).toBeCloseTo(4.75, 2);
    expect(num(porCodigo.coberturaCargosFijos.t1.valor)).toBeCloseTo(3.00, 2);
  });

  test("CA-5.2: semáforo y tendencia coinciden con el anexo A.4", () => {
    const { porCodigo } = altamira();
    const esperado: Record<CodigoRazon, [ColorSemaforo, ColorSemaforo]> = {
      margenUtilidad: ["verde", "rojo"],
      roa: ["verde", "rojo"],
      roe: ["verde", "rojo"],
      rotacionCxc: ["verde", "rojo"],
      periodoPromedioCobranza: ["verde", "rojo"],
      rotacionInventario: ["verde", "amarillo"],
      rotacionActivosFijos: ["amarillo", "amarillo"],
      rotacionActivosTotales: ["amarillo", "amarillo"],
      razonCirculante: ["amarillo", "rojo"],
      razonRapida: ["amarillo", "rojo"],
      deudasActivos: ["amarillo", "rojo"],
      interesGanado: ["verde", "rojo"],
      coberturaCargosFijos: ["verde", "rojo"],
    };
    for (const [codigo, [t1, t]] of Object.entries(esperado)) {
      const r = porCodigo[codigo as CodigoRazon]!;
      expect(r.t1.semaforo, `${codigo} t−1`).toBe(t1);
      expect(r.t.semaforo, `${codigo} t`).toBe(t);
      expect(r.tendencia, `${codigo} tendencia`).toBe("empeora");
    }
  });

  test("2025: 10 rojos, 3 amarillos, 0 verdes; 2024: 8 verdes y 5 amarillos", () => {
    const { razones } = altamira();
    const contar = (anio: "t" | "t1", color: ColorSemaforo): number =>
      razones.filter((r) => r[anio].semaforo === color).length;

    expect(contar("t", "rojo")).toBe(10);
    expect(contar("t", "amarillo")).toBe(3);
    expect(contar("t", "verde")).toBe(0);
    expect(contar("t1", "verde")).toBe(8);
    expect(contar("t1", "amarillo")).toBe(5);
    expect(contar("t1", "rojo")).toBe(0);
  });

  test("cambio favorable 2024→2025 en la dirección 'mejor si'", () => {
    const { porCodigo } = altamira();
    expect(num(porCodigo.margenUtilidad.cambioFavorable)).toBeCloseTo(-0.5810, 4);
    expect(num(porCodigo.roa.cambioFavorable)).toBeCloseTo(-0.5922, 4);
    expect(num(porCodigo.roe.cambioFavorable)).toBeCloseTo(-0.5613, 4);
    // 'mejor si baja': el denominador es el valor de t.
    expect(num(porCodigo.periodoPromedioCobranza.cambioFavorable)).toBeCloseTo(-0.1380, 4);
    expect(num(porCodigo.deudasActivos.cambioFavorable)).toBeCloseTo(-0.0618, 4);
  });

  test("metadatos: 13 razones en orden, categorías y banderas correctas", () => {
    const { razones } = altamira();
    expect(razones).toHaveLength(13);
    expect(razones.map((r) => r.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(razones.filter((r) => r.esPorcentaje).map((r) => r.codigo)).toEqual([
      "margenUtilidad",
      "roa",
      "roe",
      "deudasActivos",
    ]);
    expect(razones.filter((r) => r.mejorSi === "baja").map((r) => r.codigo)).toEqual([
      "periodoPromedioCobranza",
      "deudasActivos",
    ]);
    expect(razones.filter((r) => r.categoria === "Rentabilidad").map((r) => r.numero)).toEqual([1, 2, 3]);
    expect(razones.filter((r) => r.categoria === "Utilización de activos").map((r) => r.numero)).toEqual([
      4, 5, 6, 7, 8,
    ]);
    expect(razones.filter((r) => r.categoria === "Liquidez").map((r) => r.numero)).toEqual([9, 10]);
    expect(razones.filter((r) => r.categoria === "Utilización de deudas").map((r) => r.numero)).toEqual([
      11, 12, 13,
    ]);
  });
});

describe("razones financieras (módulo 5): caso genérico, anexo E.3", () => {
  test("CA-5.5: reproduce las 13 razones de E.3 para t y t−1", () => {
    const { porCodigo } = generico();
    expect(num(porCodigo.margenUtilidad.t1.valor)).toBeCloseTo(0.0706, 4);
    expect(num(porCodigo.margenUtilidad.t.valor)).toBeCloseTo(0.0541, 4);
    expect(num(porCodigo.roa.t1.valor)).toBeCloseTo(0.1251, 4);
    expect(num(porCodigo.roa.t.valor)).toBeCloseTo(0.0846, 4);
    expect(num(porCodigo.roe.t1.valor)).toBeCloseTo(0.2105, 4);
    expect(num(porCodigo.roe.t.valor)).toBeCloseTo(0.1550, 4);
    expect(num(porCodigo.rotacionCxc.t1.valor)).toBeCloseTo(8.20, 2);
    expect(num(porCodigo.rotacionCxc.t.valor)).toBeCloseTo(6.95, 2);
    expect(num(porCodigo.periodoPromedioCobranza.t1.valor)).toBeCloseTo(43.89, 2);
    expect(num(porCodigo.periodoPromedioCobranza.t.valor)).toBeCloseTo(51.78, 2);
    expect(num(porCodigo.rotacionInventario.t1.valor)).toBeCloseTo(7.19, 2);
    expect(num(porCodigo.rotacionInventario.t.valor)).toBeCloseTo(6.43, 2);
    expect(num(porCodigo.rotacionActivosFijos.t1.valor)).toBeCloseTo(7.48, 2);
    expect(num(porCodigo.rotacionActivosFijos.t.valor)).toBeCloseTo(8.15, 2);
    expect(num(porCodigo.rotacionActivosTotales.t1.valor)).toBeCloseTo(1.77, 2);
    expect(num(porCodigo.rotacionActivosTotales.t.valor)).toBeCloseTo(1.56, 2);
    expect(num(porCodigo.razonCirculante.t1.valor)).toBeCloseTo(2.90, 2);
    expect(num(porCodigo.razonCirculante.t.valor)).toBeCloseTo(2.67, 2);
    expect(num(porCodigo.razonRapida.t1.valor)).toBeCloseTo(1.96, 2);
    expect(num(porCodigo.razonRapida.t.valor)).toBeCloseTo(1.87, 2);
    expect(num(porCodigo.deudasActivos.t1.valor)).toBeCloseTo(0.4054, 4);
    expect(num(porCodigo.deudasActivos.t.valor)).toBeCloseTo(0.4541, 4);
    expect(num(porCodigo.interesGanado.t1.valor)).toBeCloseTo(10.28, 2);
    expect(num(porCodigo.interesGanado.t.valor)).toBeCloseTo(5.29, 2);
    expect(num(porCodigo.coberturaCargosFijos.t1.valor)).toBeCloseTo(2.69, 2);
    expect(num(porCodigo.coberturaCargosFijos.t.valor)).toBeCloseTo(2.23, 2);
  });

  test("CA-5.5: ROA y rotación de AF con industria vacía se calculan y quedan en gris", () => {
    const { porCodigo } = generico();
    expect(porCodigo.roa.t1.semaforo).toBe("gris");
    expect(porCodigo.roa.t.semaforo).toBe("gris");
    expect(porCodigo.rotacionActivosFijos.t1.semaforo).toBe("gris");
    expect(porCodigo.rotacionActivosFijos.t.semaforo).toBe("gris");
    // Los valores sí se calculan (no son N/D), solo falta la referencia de industria.
    expect(porCodigo.roa.t.valor).not.toBeNull();
    expect(porCodigo.rotacionActivosFijos.t.valor).not.toBeNull();
  });
});

describe("razones financieras (módulo 5): casos límite", () => {
  test("denominador 0 → N/D y semáforo gris sin lanzar excepción", () => {
    const porRubro = {};
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0.25, accionesT: 1, accionesT1: 1 });
    const balance = calcularBalanceGeneral(porRubro, er);
    const { razones } = calcularRazones(porRubro, er, balance, [], { diasAnio: 360, umbralAmarillo: 0.1 });

    expect(razones).toHaveLength(13);
    for (const r of razones) {
      expect(r.t.valor).toBeNull();
      expect(r.t1.valor).toBeNull();
      expect(r.t.semaforo).toBe("gris");
      expect(r.t1.semaforo).toBe("gris");
      expect(r.tendencia).toBe("sinDato");
      expect(r.cambioFavorable).toBeNull();
    }
  });

  test("intereses 0 → interés ganado es N/D y gris aunque exista promedio de industria", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const sinIntereses = { ...porRubro, "ER-INTERES": { t: 0, t1: 0, t2: 0 } };
    const er = calcularEstadoResultados(sinIntereses, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(sinIntereses, er);
    const { porCodigo } = calcularRazones(
      sinIntereses,
      er,
      balance,
      altamiraFixture.industria,
      paramsRazones(altamiraFixture),
    );

    expect(porCodigo.interesGanado.t.valor).toBeNull();
    expect(porCodigo.interesGanado.t1.valor).toBeNull();
    expect(porCodigo.interesGanado.t.semaforo).toBe("gris");
    expect(porCodigo.interesGanado.tendencia).toBe("sinDato");
  });

  test("sin arrendamientos la cobertura de cargos fijos iguala al interés ganado (spec §2 nota 30)", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const sinArrend = { ...porRubro, "ER-ARREND": { t: 0, t1: 0, t2: 0 } };
    const er = calcularEstadoResultados(sinArrend, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(sinArrend, er);
    const { porCodigo } = calcularRazones(
      sinArrend,
      er,
      balance,
      altamiraFixture.industria,
      paramsRazones(altamiraFixture),
    );

    expect(num(porCodigo.coberturaCargosFijos.t.valor)).toBe(num(porCodigo.interesGanado.t.valor));
    expect(num(porCodigo.coberturaCargosFijos.t1.valor)).toBe(num(porCodigo.interesGanado.t1.valor));
  });
});

describe("calcularSemaforo (umbral)", () => {
  test("verde cuando d ≥ 0", () => {
    expect(calcularSemaforo(0.1, 0.1, "sube", 0.1)).toBe("verde");
    expect(calcularSemaforo(0.12, 0.1, "sube", 0.1)).toBe("verde");
    expect(calcularSemaforo(0.08, 0.1, "baja", 0.1)).toBe("verde");
  });

  test("amarillo entre 0 y −umbral, inclusivo", () => {
    expect(calcularSemaforo(0.095, 0.1, "sube", 0.1)).toBe("amarillo");
    expect(calcularSemaforo(0.09, 0.1, "sube", 0.1)).toBe("amarillo");
    expect(calcularSemaforo(0.105, 0.1, "baja", 0.1)).toBe("amarillo");
    expect(calcularSemaforo(0.11, 0.1, "baja", 0.1)).toBe("amarillo");
  });

  test("rojo peor que −umbral", () => {
    expect(calcularSemaforo(0.089, 0.1, "sube", 0.1)).toBe("rojo");
    expect(calcularSemaforo(0.111, 0.1, "baja", 0.1)).toBe("rojo");
  });

  test("gris sin referencia o N/D", () => {
    expect(calcularSemaforo(null, 0.1, "sube", 0.1)).toBe("gris");
    expect(calcularSemaforo(0.1, null, "sube", 0.1)).toBe("gris");
    expect(calcularSemaforo(0.1, 0, "sube", 0.1)).toBe("gris");
  });
});
