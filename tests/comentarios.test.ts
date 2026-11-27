import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import { calcularRazones, type Razones } from "../src/domain/razones";
import { generarComentarios } from "../src/domain/comentarios";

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

describe("comentarios dinámicos (SPECS/03 §5): Altamira", () => {
  test("genera un comentario por categoría con el nombre de la empresa", () => {
    const analisis = generarComentarios(calcular(altamiraFixture), altamiraFixture.empresa.nombre);
    expect(analisis.comentarios).toHaveLength(4);
    const categorias = analisis.comentarios.map((c) => c.categoria).sort();
    expect(categorias).toEqual([
      "Liquidez",
      "Rentabilidad",
      "Utilización de activos",
      "Utilización de deudas",
    ]);
    for (const c of analisis.comentarios) {
      expect(c.texto).toContain(altamiraFixture.empresa.nombre);
    }
  });

  test("la categoría que más empeora es Rentabilidad (promedio −57.82%)", () => {
    const analisis = generarComentarios(calcular(altamiraFixture), altamiraFixture.empresa.nombre);
    expect(analisis.categoriaQueMasEmpeora).toBe("Rentabilidad");
    const rentabilidad = analisis.comentarios.find((c) => c.categoria === "Rentabilidad")!;
    expect(rentabilidad.promedioCambio).not.toBeNull();
    expect(rentabilidad.promedioCambio!).toBeCloseTo(-0.5782, 4);
    expect(rentabilidad.texto).toContain("Es la categoría que más empeora.");
  });

  test("Rentabilidad: 3 rojos → 'Por debajo de la industria' y cita la razón que más cambió", () => {
    const analisis = generarComentarios(calcular(altamiraFixture), altamiraFixture.empresa.nombre);
    const rentabilidad = analisis.comentarios.find((c) => c.categoria === "Rentabilidad")!;
    expect(rentabilidad.texto).toContain("Por debajo de la industria");
    expect(rentabilidad.texto).toContain("en deterioro");
    expect(rentabilidad.texto).toContain("ROA (rendimiento sobre activos)");
  });

  test("ningún comentario automático menciona cuentas o productos propios de la empresa", () => {
    const analisis = generarComentarios(calcular(altamiraFixture), altamiraFixture.empresa.nombre);
    for (const c of analisis.comentarios) {
      expect(c.texto.toLowerCase()).not.toContain("resina");
      expect(c.texto.toLowerCase()).not.toContain("garraf");
      expect(c.texto.toLowerCase()).not.toContain("cubeta");
    }
  });
});

describe("comentarios dinámicos (SPECS/03 §5): caso genérico y cambio con los datos", () => {
  test("los comentarios cambian con los datos (Rentabilidad por encima vs por debajo)", () => {
    const generico = generarComentarios(calcular(genericFixture), genericFixture.empresa.nombre);
    const rentabilidadGenerico = generico.comentarios.find((c) => c.categoria === "Rentabilidad")!;
    expect(rentabilidadGenerico.texto).toContain("Por encima de la industria");

    const altamira = generarComentarios(calcular(altamiraFixture), altamiraFixture.empresa.nombre);
    const rentabilidadAltamira = altamira.comentarios.find((c) => c.categoria === "Rentabilidad")!;
    expect(rentabilidadAltamira.texto).toContain("Por debajo de la industria");

    expect(rentabilidadGenerico.texto).not.toBe(rentabilidadAltamira.texto);
  });

  test("CA-5.4: al subir un costo, el comentario de Rentabilidad pasa a 'Por debajo de la industria'", () => {
    const cuentasMod = genericFixture.cuentas.map((c) =>
      c.rubro === "ER-COSTO" ? { ...c, debeT: c.debeT + 60_000 } : c,
    );
    const { porRubro } = agregarPorRubro(cuentasMod);
    const er = calcularEstadoResultados(porRubro, paramsEr(genericFixture));
    const balance = calcularBalanceGeneral(porRubro, er);
    const razones = calcularRazones(
      porRubro,
      er,
      balance,
      genericFixture.industria,
      paramsRazones(genericFixture),
    );
    const analisis = generarComentarios(razones, genericFixture.empresa.nombre);
    const rentabilidad = analisis.comentarios.find((c) => c.categoria === "Rentabilidad")!;
    expect(rentabilidad.texto).toContain("Por debajo de la industria");
  });
});

describe("comentarios dinámicos (SPECS/03 §5): sin datos", () => {
  test("sin datos no lanza excepción y la categoría que más empeora es nula", () => {
    const porRubro = {};
    const er = calcularEstadoResultados(porRubro, { tasaIsr: 0.25, accionesT: 1, accionesT1: 1 });
    const balance = calcularBalanceGeneral(porRubro, er);
    const razones = calcularRazones(porRubro, er, balance, [], { diasAnio: 360, umbralAmarillo: 0.1 });
    const analisis = generarComentarios(razones, "Empresa X");
    expect(analisis.comentarios).toHaveLength(4);
    expect(analisis.categoriaQueMasEmpeora).toBeNull();
    for (const c of analisis.comentarios) {
      expect(c.promedioCambio).toBeNull();
      expect(c.texto).toContain("Sin referencia de industria");
    }
  });
});
