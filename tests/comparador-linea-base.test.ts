import { describe, expect, test } from "bun:test";
import { capturarLineaBase, compararConLineaBase } from "../src/domain/comparador-linea-base";
import type { BalanceGeneral } from "../src/domain/balance-general";
import type { EstadoResultados } from "../src/domain/estado-resultados";
import type { FlujoEfectivo } from "../src/domain/flujo-efectivo";
import type { Razones } from "../src/domain/razones";

function resultados(razones: Array<{ codigo: string; valor: number | null }>, overrides: { un?: number; fo?: number; fel?: number; diferencia?: number } = {}) {
  return {
    estadoResultados: { t: { utilidadNeta: overrides.un ?? 100 } } as unknown as Pick<EstadoResultados, "t">,
    razones: { razones: razones.map((r) => ({ codigo: r.codigo, nombre: r.codigo, t: { valor: r.valor } })) } as unknown as Pick<Razones, "razones">,
    flujoEfectivo: { t: { flujoOperacion: overrides.fo ?? 80, flujoEfectivoLibre: overrides.fel ?? 60 } } as unknown as Pick<FlujoEfectivo, "t">,
    balanceGeneral: { t: { diferencia: overrides.diferencia ?? 0 } } as unknown as Pick<BalanceGeneral, "t">,
  };
}

const codigos = ["margenUtilidad", "roa", "roe", "rotacionCxc", "periodoPromedioCobranza", "rotacionInventario", "rotacionActivosFijos", "rotacionActivosTotales", "razonCirculante", "razonRapida", "deudasActivos", "interesGanado", "coberturaCargosFijos"];

describe("comparador de línea base", () => {
  test("captura una copia profunda inmutable, independiente de cambios posteriores", () => {
    const actual = resultados(codigos.map((codigo) => ({ codigo, valor: 1 })));
    const base = capturarLineaBase(actual);
    (actual.estadoResultados.t as { utilidadNeta: number }).utilidadNeta = 999;
    expect(base.indicadores.utilidadNeta).toBe(100);
    expect(Object.isFrozen(base)).toBe(true);
    expect(Object.isFrozen(base.indicadores)).toBe(true);
  });

  test("compara las 13 razones, UN, FO y FEL; refleja N/D y descuadre sin bloquear", () => {
    const baseline = capturarLineaBase(resultados(codigos.map((codigo) => ({ codigo, valor: 1 }))));
    const actual = resultados(codigos.map((codigo) => ({ codigo, valor: codigo === "roa" ? null : 2 })), { un: 120, fo: 50, fel: 35, diferencia: -7 });
    const comparacion = compararConLineaBase(baseline, actual);
    expect(comparacion.indicadores).toHaveLength(16);
    expect(comparacion.indicadores.find((i) => i.codigo === "roa")).toMatchObject({ antes: 1, despues: null, direccion: "sinDato" });
    expect(comparacion.indicadores.find((i) => i.codigo === "utilidadNeta")).toMatchObject({ antes: 100, despues: 120, direccion: "sube" });
    expect(comparacion.descuadre).toEqual({ antes: 0, despues: -7 });
  });

  test("marca como sin dato razones no reportadas, sin incorporar nombres de empresa o años", () => {
    const base = capturarLineaBase(resultados([]));
    const salida = compararConLineaBase(base, resultados([]));
    expect(salida.indicadores).toHaveLength(16);
    expect(salida.indicadores.slice(0, 13).every((i) => i.antes === null && i.despues === null && i.direccion === "sinDato")).toBe(true);
  });
});
