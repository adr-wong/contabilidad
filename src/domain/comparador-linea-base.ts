/** Comparación pura Antes vs. Después (SPECS/06 §2, CV-5 y CV-7). */

import type { BalanceGeneral } from "./balance-general";
import type { EstadoResultados } from "./estado-resultados";
import type { FlujoEfectivo } from "./flujo-efectivo";
import type { Razones } from "./razones";

export interface DatosComparables {
  readonly estadoResultados: Pick<EstadoResultados, "t">;
  readonly razones: Pick<Razones, "razones">;
  readonly flujoEfectivo: Pick<FlujoEfectivo, "t">;
  readonly balanceGeneral: Pick<BalanceGeneral, "t">;
}

export type CodigoIndicadorComparado =
  | "margenUtilidad" | "roa" | "roe" | "rotacionCxc" | "periodoPromedioCobranza"
  | "rotacionInventario" | "rotacionActivosFijos" | "rotacionActivosTotales"
  | "razonCirculante" | "razonRapida" | "deudasActivos" | "interesGanado"
  | "coberturaCargosFijos" | "utilidadNeta" | "flujoOperacion" | "flujoEfectivoLibre";

export interface SnapshotLineaBase {
  readonly indicadores: Readonly<Record<CodigoIndicadorComparado, number | null>>;
  /** Diferencia de balance (activos − pasivos y capital), informativa y no bloqueante. */
  readonly diferenciaBalance: number;
}

export type DireccionCambio = "sube" | "baja" | "sinCambio" | "sinDato";

export interface IndicadorComparado {
  readonly codigo: CodigoIndicadorComparado;
  readonly antes: number | null;
  readonly despues: number | null;
  readonly cambio: number | null;
  readonly direccion: DireccionCambio;
}

export interface ComparacionLineaBase {
  readonly indicadores: readonly IndicadorComparado[];
  readonly descuadre: { readonly antes: number; readonly despues: number };
}

const CODIGOS_RAZONES = [
  "margenUtilidad", "roa", "roe", "rotacionCxc", "periodoPromedioCobranza",
  "rotacionInventario", "rotacionActivosFijos", "rotacionActivosTotales",
  "razonCirculante", "razonRapida", "deudasActivos", "interesGanado", "coberturaCargosFijos",
] as const;

function valorValido(valor: number | null | undefined): number | null {
  return valor != null && Number.isFinite(valor) ? valor : null;
}

/** Captura valores calculados ahora; el snapshot nunca conserva referencias al estado vivo. */
export function capturarLineaBase(datos: DatosComparables): SnapshotLineaBase {
  const razon = new Map(datos.razones.razones.map((item) => [item.codigo, item.t.valor]));
  const indicadores = Object.fromEntries([
    ...CODIGOS_RAZONES.map((codigo) => [codigo, valorValido(razon.get(codigo))]),
    ["utilidadNeta", valorValido(datos.estadoResultados.t.utilidadNeta)],
    ["flujoOperacion", valorValido(datos.flujoEfectivo.t.flujoOperacion)],
    ["flujoEfectivoLibre", valorValido(datos.flujoEfectivo.t.flujoEfectivoLibre)],
  ]) as Record<CodigoIndicadorComparado, number | null>;

  Object.freeze(indicadores);
  return Object.freeze({
    indicadores,
    diferenciaBalance: datos.balanceGeneral.t.diferencia,
  });
}

/** Compara un resultado vivo contra la copia fijada, incluso si el balance no cuadra. */
export function compararConLineaBase(
  lineaBase: SnapshotLineaBase,
  actual: DatosComparables,
): ComparacionLineaBase {
  const snapshotActual = capturarLineaBase(actual);
  const indicadores = Object.keys(lineaBase.indicadores).map((codigo) => {
    const key = codigo as CodigoIndicadorComparado;
    const antes = lineaBase.indicadores[key];
    const despues = snapshotActual.indicadores[key];
    const direccion: DireccionCambio = antes === null || despues === null
      ? "sinDato"
      : despues > antes ? "sube" : despues < antes ? "baja" : "sinCambio";
    return Object.freeze({
      codigo: key,
      antes,
      despues,
      cambio: antes === null || despues === null ? null : despues - antes,
      direccion,
    });
  });

  return Object.freeze({
    indicadores: Object.freeze(indicadores),
    descuadre: Object.freeze({ antes: lineaBase.diferenciaBalance, despues: snapshotActual.diferenciaBalance }),
  });
}
