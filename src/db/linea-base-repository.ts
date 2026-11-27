import type { Database } from "bun:sqlite";
import {
  capturarLineaBase,
  type CodigoIndicadorComparado,
  type SnapshotLineaBase,
} from "../domain/comparador-linea-base";

const CODIGOS: readonly CodigoIndicadorComparado[] = [
  "margenUtilidad", "roa", "roe", "rotacionCxc", "periodoPromedioCobranza",
  "rotacionInventario", "rotacionActivosFijos", "rotacionActivosTotales",
  "razonCirculante", "razonRapida", "deudasActivos", "interesGanado",
  "coberturaCargosFijos", "utilidadNeta", "flujoOperacion", "flujoEfectivoLibre",
];
const INDICADOR_DESCUADRE = "__diferenciaBalance";

/** Guarda una captura explícita y completa; el reemplazo es atómico por empresa. */
export function guardarLineaBase(sqlite: Database, empresaId: number, snapshot: SnapshotLineaBase): void {
  if (!Number.isSafeInteger(empresaId) || empresaId <= 0) throw new Error("empresaId inválido");
  if (!Number.isFinite(snapshot.diferenciaBalance)) throw new Error("Diferencia de balance inválida");
  for (const codigo of CODIGOS) {
    const valor = snapshot.indicadores[codigo];
    if (valor !== null && !Number.isFinite(valor)) throw new Error(`Valor inválido para ${codigo}`);
  }

  sqlite.transaction(() => {
    sqlite.run("DELETE FROM linea_base WHERE empresa_id = ?", [empresaId]);
    const insertar = sqlite.prepare("INSERT INTO linea_base (empresa_id, indicador, valor) VALUES (?, ?, ?)");
    for (const codigo of CODIGOS) insertar.run(empresaId, codigo, snapshot.indicadores[codigo]);
    insertar.run(empresaId, INDICADOR_DESCUADRE, snapshot.diferenciaBalance);
  })();
}

/** Devuelve null si nunca se fijó una captura; los valores ausentes se conservan como N/D. */
export function leerLineaBase(sqlite: Database, empresaId: number): SnapshotLineaBase | null {
  const rows = sqlite.query<{ indicador: string; valor: number | null }, [number]>(
    "SELECT indicador, valor FROM linea_base WHERE empresa_id = ?",
  ).all(empresaId);
  if (rows.length === 0) return null;

  const values = new Map(rows.map(({ indicador, valor }) => [indicador, valor]));
  if (!values.has(INDICADOR_DESCUADRE) || CODIGOS.some((codigo) => !values.has(codigo))) {
    throw new Error("La línea base persistida está incompleta");
  }
  const indicadores = Object.fromEntries(CODIGOS.map((codigo) => [codigo, values.get(codigo)!])) as SnapshotLineaBase["indicadores"];
  return Object.freeze({
    indicadores: Object.freeze(indicadores),
    diferenciaBalance: values.get(INDICADOR_DESCUADRE)!,
  });
}

/** Captura explícitamente el cálculo actual, sin asociar la persistencia a ediciones posteriores. */
export function fijarLineaBase(sqlite: Database, empresaId: number, datos: Parameters<typeof capturarLineaBase>[0]): SnapshotLineaBase {
  const snapshot = capturarLineaBase(datos);
  guardarLineaBase(sqlite, empresaId, snapshot);
  return snapshot;
}
