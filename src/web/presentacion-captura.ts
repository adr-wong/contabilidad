import type { Vista } from "./navegacion";
import type { EstadoAcciones } from "./acciones-menu";

type EstadoLectura = Pick<EstadoAcciones, "empresaId" | "cargandoEmpresas" | "cargandoResultados" | "errorEmpresas" | "errorResultados">;

export function mensajeCargaCaptura(vista: Vista, capturaLista: boolean, estado: EstadoLectura): string | null {
  if (vista !== "captura" || capturaLista || estado.errorEmpresas || estado.errorResultados) return null;
  if (estado.cargandoEmpresas || estado.cargandoResultados) return "Cargando captura…";
  return estado.empresaId === null ? "Seleccione o cree una empresa para capturar datos." : "No hay datos disponibles. Reintente la lectura.";
}
