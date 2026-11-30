import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro, type RubroCodigo, type SaldoPorAnio } from "../src/domain/rubros";
import { calcularDuPont } from "../src/domain/dupont";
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

describe("razón rápida alternativa (dato informativo S6)", () => {
  test("Altamira: 2025 = 0.89 y 2024 = 1.02 (anexo A.4)", () => {
    const { porCodigo } = altamira();
    expect(num(porCodigo.razonRapida.razonRapidaAlternativa)).toBeCloseTo(0.89, 2);
    expect(num(porCodigo.razonRapida.razonRapidaAlternativaT1)).toBeCloseTo(1.02, 2);
  });

  test("el valor sale del saldo de AC-OTROS del mismo año, no de un número fijo", () => {
    // (AC 150 − inventarios 40 − AC-OTROS 10) ÷ PC 50 = 2.00 en t;
    // (AC 120 − inventarios 30 − AC-OTROS 20) ÷ PC 60 = 1.1666… en t−1.
    const porRubro = agregarPorRubro([
      { rubro: "AC-CAJA", debeT: 100, haberT: 0, saldoT1: 70, saldoT2: 0 },
      { rubro: "AC-INV", debeT: 40, haberT: 0, saldoT1: 30, saldoT2: 0 },
      { rubro: "AC-OTROS", debeT: 10, haberT: 0, saldoT1: 20, saldoT2: 0 },
      { rubro: "PC-CXP", debeT: 0, haberT: 50, saldoT1: 60, saldoT2: 0 },
    ]).porRubro;
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0.25, accionesT: 1, accionesT1: 1 });
    const balance = calcularBalanceGeneral(porRubro, er);
    const { porCodigo } = calcularRazones(porRubro, er, balance, [], {
      diasAnio: 360,
      umbralAmarillo: 0.1,
    });

    expect(num(porCodigo.razonRapida.razonRapidaAlternativa)).toBeCloseTo(2.0, 6);
    expect(num(porCodigo.razonRapida.razonRapidaAlternativaT1)).toBeCloseTo(70 / 60, 6);
    // La razón rápida de Saxton (sin restar AC-OTROS) no cambia: 2.20 en t.
    expect(num(porCodigo.razonRapida.t.valor)).toBeCloseTo(2.2, 6);
  });

  test("pasivos circulantes 0 → N/D en lugar de Infinity", () => {
    const porRubro = agregarPorRubro([
      { rubro: "AC-CAJA", debeT: 90, haberT: 0, saldoT1: 60, saldoT2: 0 },
      { rubro: "AC-INV", debeT: 40, haberT: 0, saldoT1: 30, saldoT2: 0 },
      { rubro: "AC-OTROS", debeT: 10, haberT: 0, saldoT1: 20, saldoT2: 0 },
    ]).porRubro;
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0.25, accionesT: 1, accionesT1: 1 });
    const balance = calcularBalanceGeneral(porRubro, er);
    const { porCodigo } = calcularRazones(porRubro, er, balance, [], {
      diasAnio: 360,
      umbralAmarillo: 0.1,
    });

    expect(porCodigo.razonRapida.razonRapidaAlternativa).toBeNull();
    expect(porCodigo.razonRapida.razonRapidaAlternativaT1).toBeNull();
  });

  test("el dato informativo no altera ninguna de las 13 razones (invariancia)", () => {
    // Valores del anexo A.4 (2024, 2025, semáforos y cambio favorable).
    const esperado: readonly [
      CodigoRazon,
      number,
      number,
      ColorSemaforo,
      ColorSemaforo,
      number,
    ][] = [
      ["margenUtilidad", 0.0534, 0.0224, "verde", "rojo", -0.581],
      ["roa", 0.0656, 0.0268, "verde", "rojo", -0.5922],
      ["roe", 0.1357, 0.0595, "verde", "rojo", -0.5613],
      ["rotacionCxc", 8.34, 7.19, "verde", "rojo", -0.138],
      ["periodoPromedioCobranza", 43.16, 50.07, "verde", "rojo", -0.138],
      ["rotacionInventario", 7.42, 6.47, "verde", "amarillo", -0.1291],
      ["rotacionActivosFijos", 2.3, 2.26, "amarillo", "amarillo", -0.0177],
      ["rotacionActivosTotales", 1.23, 1.19, "amarillo", "amarillo", -0.0268],
      ["razonCirculante", 1.8, 1.69, "amarillo", "rojo", -0.0587],
      ["razonRapida", 1.06, 0.93, "amarillo", "rojo", -0.1188],
      ["deudasActivos", 0.5167, 0.5507, "amarillo", "rojo", -0.0618],
      ["interesGanado", 4.75, 2.42, "verde", "rojo", -0.4899],
      ["coberturaCargosFijos", 3.0, 1.82, "verde", "rojo", -0.3928],
    ];
    const { razones } = altamira();

    expect(razones).toHaveLength(13);
    razones.forEach((razon, indice) => {
      const [codigo, valorT1, valorT, semT1, semT, cambio] = esperado[indice]!;
      expect(razon.codigo).toBe(codigo);
      expect(razon.numero).toBe(indice + 1);
      expect(razon.t1.valor).toBeCloseTo(valorT1, 2);
      expect(razon.t.valor).toBeCloseTo(valorT, 2);
      expect(razon.t1.semaforo).toBe(semT1);
      expect(razon.t.semaforo).toBe(semT);
      expect(razon.cambioFavorable).toBeCloseTo(cambio, 3);
      // El dato informativo no introduce semáforo ni tendencia propias.
      expect(razon.tendencia).toBe("empeora");
      // Se publica en las 13 razones con el mismo valor informativo.
      expect(razon.razonRapidaAlternativa).toBeCloseTo(0.8946881606765328, 6);
      expect(razon.razonRapidaAlternativaT1).toBeCloseTo(1.0168377164849263, 6);
    });
  });

  test("el caso genérico también lo calcula (sin valores fijos del catálogo)", () => {
    const { porCodigo } = generico();
    expect(num(porCodigo.razonRapida.razonRapidaAlternativa)).toBeCloseTo(1.8396, 4);
    expect(num(porCodigo.razonRapida.razonRapidaAlternativaT1)).toBeCloseTo(1.9259, 4);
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

describe("razones financieras (módulo 5): denominador no positivo (≤ 0)", () => {
  /** Razones de Altamira con algunos rubros alterados. */
  function razonesCon(
    cambios: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  ): Razones {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = { ...porRubro, ...cambios };
    const er = calcularEstadoResultados(modificado, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(modificado, er);
    return calcularRazones(
      modificado,
      er,
      balance,
      altamiraFixture.industria,
      paramsRazones(altamiraFixture),
    );
  }

  const cero = { t: 0, t1: 0, t2: 0 };
  const negativo = (valor: number): SaldoPorAnio => ({ t: valor, t1: 0, t2: 0 });

  test("ventas netas negativas: margen y periodo promedio de cobranza son N/D en gris", () => {
    // Caso reportado: ventas brutas 0 con devoluciones → ventas netas < 0.
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = {
      ...porRubro,
      "ER-VENTAS": cero,
      "ER-DEVOL": { t: 404450, t1: 0, t2: 0 },
    };
    const er = calcularEstadoResultados(modificado, paramsEr(altamiraFixture));
    expect(er.t.ventasNetas).toBeLessThan(0);

    const balance = calcularBalanceGeneral(modificado, er);
    const { porCodigo } = calcularRazones(
      modificado,
      er,
      balance,
      altamiraFixture.industria,
      paramsRazones(altamiraFixture),
    );

    // Antes: UN ÷ VN daba un margen positivo de miles de puntos, en verde.
    expect(porCodigo.margenUtilidad.t.valor).toBeNull();
    expect(porCodigo.margenUtilidad.t.semaforo).toBe("gris");
    expect(porCodigo.periodoPromedioCobranza.t.valor).toBeNull();
    expect(porCodigo.periodoPromedioCobranza.t.semaforo).toBe("gris");
  });

  test("ninguna razón muestra un valor con signo invertido ni semáforo verde en ese caso", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = {
      ...porRubro,
      "ER-VENTAS": cero,
      "ER-DEVOL": { t: 404450, t1: 0, t2: 0 },
    };
    const er = calcularEstadoResultados(modificado, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(modificado, er);
    const { razones } = calcularRazones(
      modificado,
      er,
      balance,
      altamiraFixture.industria,
      paramsRazones(altamiraFixture),
    );

    for (const razon of razones) {
      expect(razon.t.valor === null || Number.isFinite(razon.t.valor)).toBe(true);
      if (razon.t.valor === null) {
        expect(razon.t.semaforo).toBe("gris");
      }
    }
    // El síntoma reportado era un semáforo verde con el signo invertido.
    expect(razones.filter((r) => r.t.semaforo === "verde")).toHaveLength(0);
  });

  test("cada denominador no positivo deja su razón en N/D y semáforo gris", () => {
    const casos: readonly {
      readonly nombre: string;
      readonly cambios: Partial<Record<RubroCodigo, SaldoPorAnio>>;
      readonly codigos: readonly CodigoRazon[];
    }[] = [
      {
        nombre: "ventas netas negativas",
        cambios: { "ER-VENTAS": cero, "ER-DEVOL": { t: 404450, t1: 0, t2: 0 } },
        codigos: ["margenUtilidad", "periodoPromedioCobranza"],
      },
      {
        nombre: "CxC netas negativas",
        cambios: { "AC-CXC": negativo(-1000) },
        codigos: ["rotacionCxc"],
      },
      {
        nombre: "inventarios negativos",
        cambios: { "AC-INV": negativo(-1000) },
        codigos: ["rotacionInventario"],
      },
      {
        nombre: "activos fijos netos negativos",
        cambios: { "AF-BRUTO": cero, "AF-DEPACUM": { t: 1000, t1: 0, t2: 0 } },
        codigos: ["rotacionActivosFijos"],
      },
      {
        nombre: "activos totales no positivos",
        cambios: { "AC-CAJA": negativo(-99999999) },
        codigos: ["roa", "rotacionActivosTotales", "deudasActivos"],
      },
      {
        nombre: "pasivos circulantes no positivos",
        cambios: { "PC-CXP": negativo(-99999999) },
        codigos: ["razonCirculante", "razonRapida"],
      },
      {
        nombre: "gastos por intereses no positivos",
        cambios: { "ER-INTERES": negativo(-99999999) },
        codigos: ["interesGanado", "coberturaCargosFijos"],
      },
      {
        nombre: "capital contable no positivo",
        cambios: { "CAP-SOCIAL": negativo(-99999999) },
        codigos: ["roe"],
      },
    ];

    for (const caso of casos) {
      const { porCodigo } = razonesCon(caso.cambios);
      for (const codigo of caso.codigos) {
        const razon = porCodigo[codigo];
        expect(razon.t.valor, `${caso.nombre} · ${codigo} (t)`).toBeNull();
        expect(razon.t.semaforo, `${caso.nombre} · ${codigo} (t)`).toBe("gris");
      }
    }
  });

  test("el dato informativo de la razón rápida también es N/D con pasivos no positivos", () => {
    // Solo se altera el año t: en t−1 los pasivos circulantes siguen positivos.
    const { porCodigo } = razonesCon({ "PC-CXP": negativo(-99999999) });
    expect(porCodigo.razonRapida.razonRapidaAlternativa).toBeNull();
    expect(porCodigo.razonRapida.razonRapidaAlternativaT1).not.toBeNull();
  });

  test("Du Pont no produce NaN ni Infinity cuando el margen es N/D", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const modificado = {
      ...porRubro,
      "ER-VENTAS": cero,
      "ER-DEVOL": { t: 404450, t1: 0, t2: 0 },
    };
    const er = calcularEstadoResultados(modificado, paramsEr(altamiraFixture));
    const balance = calcularBalanceGeneral(modificado, er);
    const razones = calcularRazones(
      modificado,
      er,
      balance,
      altamiraFixture.industria,
      paramsRazones(altamiraFixture),
    );
    const dupont = calcularDuPont(razones);

    expect(dupont.t.margen).toBeNull();
    expect(dupont.t.roa).toBeNull();
    expect(dupont.t.roe).toBeNull();
    for (const valor of Object.values(dupont.t)) {
      if (typeof valor === "number") expect(Number.isFinite(valor)).toBe(true);
    }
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
