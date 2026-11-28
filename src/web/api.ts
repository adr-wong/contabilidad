/**
 * Cliente HTTP del frontend (Fase 5).
 *
 * Solo habla con la API por HTTP: no importa el motor financiero ni abre
 * bases de datos en tiempo de ejecución. Los tipos vienen de `../api/consultas`
 * exclusivamente con `import type`, así que el bundle del navegador nunca
 * arrastra `bun:sqlite` ni el servidor. El transporte y el error viven en
 * `./api-transporte`, compartidos con el cliente de captura/CRUD.
 */

import type {
  DatosEmpresaLeidos,
  EmpresaLeida,
  ResultadoEmpresa,
} from "../api/consultas";
import type { DatosEmpresaInput } from "../api/contratos";
import type { SnapshotLineaBase } from "../domain/comparador-linea-base";
import {
  errorIdInvalido,
  peticionJson,
} from "./api-transporte";

export {
  ErrorApiPeticion,
  establecerBaseApi,
  obtenerBaseApi,
} from "./api-transporte";

const ID_EMPRESA = "El identificador de empresa";

/**
 * Lista las empresas disponibles, ordenadas por id ascendente.
 * Falla con `ErrorApiPeticion` si la API responde con error.
 */
export function listarEmpresas(signal?: AbortSignal): Promise<EmpresaLeida[]> {
  return peticionJson<EmpresaLeida[]>("GET", "/api/empresas", undefined, signal);
}

/**
 * Obtiene el resultado financiero completo de una empresa.
 * Falla con `ErrorApiPeticion` si el id no es un entero positivo seguro
 * (sin hacer la petición) o si la API responde con error.
 */
export function obtenerResultados(
  empresaId: number,
  signal?: AbortSignal,
): Promise<ResultadoEmpresa> {
  const invalido = errorIdInvalido(empresaId, ID_EMPRESA);
  if (invalido) return Promise.reject(invalido);
  return peticionJson<ResultadoEmpresa>(
    "GET",
    `/api/empresas/${empresaId}/resultados`,
    undefined,
    signal,
  );
}

/**
 * Restaura el caso inicial (fixture original) y recaptura su línea base.
 * `POST /api/casos/restaurar-inicial` con cuerpo `{}`.
 */
export function restaurarCasoInicial(signal?: AbortSignal): Promise<DatosEmpresaLeidos> {
  return peticionJson<DatosEmpresaLeidos>(
    "POST",
    "/api/casos/restaurar-inicial",
    {},
    signal,
  );
}

/**
 * Carga o restaura el caso genérico original.
 * `POST /api/casos/generico` con cuerpo `{}`.
 */
export function cargarCasoGenerico(signal?: AbortSignal): Promise<DatosEmpresaLeidos> {
  return peticionJson<DatosEmpresaLeidos>("POST", "/api/casos/generico", {}, signal);
}

/**
 * Crea una empresa nueva a partir del contrato E1–E7.
 * `POST /api/importar` con el contrato completo como cuerpo JSON.
 */
export function crearEmpresa(
  datos: DatosEmpresaInput,
  signal?: AbortSignal,
): Promise<DatosEmpresaLeidos> {
  return peticionJson<DatosEmpresaLeidos>("POST", "/api/importar", datos, signal);
}

/**
 * Fija la línea base de la empresa con el cálculo actual.
 * `POST /api/empresas/:id/linea-base` con cuerpo `{}`.
 * Falla con `ErrorApiPeticion` si el id no es un entero positivo seguro
 * (sin hacer la petición) o si la API responde con error.
 */
export function fijarLineaBase(
  empresaId: number,
  signal?: AbortSignal,
): Promise<SnapshotLineaBase> {
  const invalido = errorIdInvalido(empresaId, ID_EMPRESA);
  if (invalido) return Promise.reject(invalido);
  return peticionJson<SnapshotLineaBase>(
    "POST",
    `/api/empresas/${empresaId}/linea-base`,
    {},
    signal,
  );
}
