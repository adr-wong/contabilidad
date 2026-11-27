import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import { calcularFlujoEfectivo } from "../src/domain/flujo-efectivo";
import {
  alertaDeVA9,
  validarVA9,
  type CifrasPublicadasT1,
} from "../src/domain/validaciones-t1";

function contextoAltamira() {
  const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
  const parametros: ParametrosEstadoResultados = {
    tasaIsr: altamiraFixture.parametros.tasaIsr,
    accionesT: altamiraFixture.parametros.accionesT,
    accionesT1: altamiraFixture.parametros.accionesT1,
  };
  const er = calcularEstadoResultados(porRubro, parametros);
  const balance = calcularBalanceGeneral(porRubro, er);
  const flujo = calcularFlujoEfectivo(porRubro, er);
  return { er, balance, flujo };
}

function contextoGenerico() {
  const { porRubro } = agregarPorRubro(genericFixture.cuentas);
  const parametros: ParametrosEstadoResultados = {
    tasaIsr: genericFixture.parametros.tasaIsr,
    accionesT: genericFixture.parametros.accionesT,
    accionesT1: genericFixture.parametros.accionesT1,
  };
  const er = calcularEstadoResultados(porRubro, parametros);
  const balance = calcularBalanceGeneral(porRubro, er);
  const flujo = calcularFlujoEfectivo(porRubro, er);
  return { er, balance, flujo };
}

describe("VA-9 · cifras t−1 calculadas = cifras publicadas", () => {
  test("sin E7 no aplica y no emite alerta (undefined, null y vacío)", () => {
    const { er, balance, flujo } = contextoAltamira();
    for (const ausente of [undefined, null, {}] as const) {
      const r = validarVA9(ausente, er, balance, flujo);
      expect(r.aplica).toBe(false);
      expect(r.cumple).toBe(true);
      expect(r.filas).toHaveLength(0);
      expect(r.clavesDesconocidas).toHaveLength(0);
      expect(r.numeroDiferencias).toBe(0);
      expect(alertaDeVA9(r)).toBeNull();
    }
  });

  test("coincidencia: Altamira 2024 reproduce las 8 cifras publicadas con 0 diferencias", () => {
    const { er, balance, flujo } = contextoAltamira();
    const r = validarVA9(altamiraFixture.parametros.cifrasPublicadasT1, er, balance, flujo);

    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(true);
    expect(r.clavesDesconocidas).toHaveLength(0);
    expect(r.numeroDiferencias).toBe(0);
    expect(alertaDeVA9(r)).toBeNull();

    expect(r.filas.map((f) => f.clave)).toEqual([
      "utilidadNeta",
      "utilidadPorAccion",
      "flujoOperacion",
      "flujoInversion",
      "flujoFinanciamiento",
      "variacionNetaEfectivo",
      "flujoEfectivoLibre",
      "totalActivos",
    ]);

    const porClave = Object.fromEntries(r.filas.map((f) => [f.clave, f]));
    expect(porClave["utilidadNeta"]).toMatchObject({
      calculado: 458_250,
      publicado: 458_250,
      diferencia: 0,
      cumple: true,
    });
    // UPA calculada 2.29125 se compara a 2 decimales contra el publicado 2.29.
    expect(porClave["utilidadPorAccion"]).toMatchObject({
      calculado: 2.29,
      publicado: 2.29,
      diferencia: 0,
      cumple: true,
    });
    expect(porClave["flujoOperacion"]?.calculado).toBe(734_250);
    expect(porClave["flujoInversion"]?.calculado).toBe(-330_000);
    expect(porClave["flujoFinanciamiento"]?.calculado).toBe(-277_000);
    expect(porClave["variacionNetaEfectivo"]?.calculado).toBe(127_250);
    expect(porClave["flujoEfectivoLibre"]?.calculado).toBe(227_250);
    expect(porClave["totalActivos"]?.calculado).toBe(6_985_250);

    expect(r.filas.every((f) => f.cumple)).toBe(true);
  });

  test("el caso genérico sin cifras publicadas no aplica (E7 es opcional)", () => {
    const { er, balance, flujo } = contextoGenerico();
    const r = validarVA9(genericFixture.parametros.cifrasPublicadasT1, er, balance, flujo);
    expect(r.aplica).toBe(false);
    expect(r.cumple).toBe(true);
  });

  test("discrepancia: una cifra publicada distinta se detecta con su diferencia", () => {
    const { er, balance, flujo } = contextoAltamira();
    const publicadas: CifrasPublicadasT1 = {
      ...altamiraFixture.parametros.cifrasPublicadasT1!,
      utilidadNeta: 500_000,
    };
    const r = validarVA9(publicadas, er, balance, flujo);

    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(false);
    expect(r.numeroDiferencias).toBe(1);

    const fila = r.filas.find((f) => f.clave === "utilidadNeta");
    expect(fila).toMatchObject({
      calculado: 458_250,
      publicado: 500_000,
      diferencia: -41_750,
      cumple: false,
    });

    const alerta = alertaDeVA9(r);
    expect(alerta).not.toBeNull();
    expect(alerta?.id).toBe("VA-9");
    expect(alerta?.nivel).toBe("alerta");
    expect(alerta?.diferencia).toBe(1);
    expect(alerta?.mensaje).toContain("Utilidad neta");
  });

  test("la UPA se compara a 2 decimales: 2.29125 y 2.29 coinciden, 2.30 no", () => {
    const { er, balance, flujo } = contextoAltamira();
    const publicadas = { ...altamiraFixture.parametros.cifrasPublicadasT1! };

    const coincidente = validarVA9(publicadas, er, balance, flujo);
    expect(coincidente.filas.find((f) => f.clave === "utilidadPorAccion")?.cumple).toBe(true);

    const divergente = validarVA9(
      { ...publicadas, utilidadPorAccion: 2.3 },
      er,
      balance,
      flujo,
    );
    const fila = divergente.filas.find((f) => f.clave === "utilidadPorAccion");
    expect(fila?.cumple).toBe(false);
    expect(fila?.calculado).toBe(2.29);
    expect(fila?.diferencia).toBeCloseTo(-0.01, 10);
  });

  test("claves desconocidas no se silencian y hacen que la validación no cumpla", () => {
    const { er, balance, flujo } = contextoAltamira();
    const publicadas: CifrasPublicadasT1 = {
      ...altamiraFixture.parametros.cifrasPublicadasT1!,
      "razonInventada": 1_234,
    };
    const r = validarVA9(publicadas, er, balance, flujo);

    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(false);
    expect(r.clavesDesconocidas).toEqual(["razonInventada"]);
    expect(r.numeroDiferencias).toBe(1);

    const alerta = alertaDeVA9(r);
    expect(alerta?.mensaje).toContain("clave desconocida «razonInventada»");
  });

  test("una cifra publicada con UPA no calculable (sin acciones t−1) se reporta como discrepancia", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    const er = calcularEstadoResultados(porRubro, {
      tasaIsr: altamiraFixture.parametros.tasaIsr,
      accionesT: altamiraFixture.parametros.accionesT,
      accionesT1: 0,
    });
    const balance = calcularBalanceGeneral(porRubro, er);
    const flujo = calcularFlujoEfectivo(porRubro, er);

    const r = validarVA9(
      { utilidadPorAccion: 2.29 },
      er,
      balance,
      flujo,
    );

    expect(r.aplica).toBe(true);
    expect(r.cumple).toBe(false);
    const fila = r.filas[0];
    expect(fila?.clave).toBe("utilidadPorAccion");
    expect(fila?.calculado).toBeNull();
    expect(fila?.diferencia).toBeNull();
    expect(fila?.cumple).toBe(false);
  });

  test("es pura: no muta las cifras publicadas ni los resultados de entrada", () => {
    const { er, balance, flujo } = contextoAltamira();
    const publicadas = { ...altamiraFixture.parametros.cifrasPublicadasT1! };
    const copia = { ...publicadas };
    const congeladas = Object.freeze({ ...publicadas });

    const r = validarVA9(congeladas, er, balance, flujo);
    expect(r.cumple).toBe(true);
    expect(publicadas).toEqual(copia);
    expect(er.t1.utilidadNeta).toBe(458_250);
    expect(balance.t1.totalActivos).toBe(6_985_250);
    expect(flujo.t1.flujoOperacion).toBe(734_250);
  });
});
