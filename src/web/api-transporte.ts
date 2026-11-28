/**
 * Transporte HTTP compartido por los clientes del frontend (Fase 5).
 *
 * Este módulo solo depende de `fetch` y del contrato de errores de la API:
 * no importa el servidor, Drizzle ni `bun:sqlite`, así que puede empaquetarse
 * en el navegador sin arrastrar el backend.
 *
 * Contrato de error: `{ error: { codigo, mensaje } }`. Cuando la respuesta de
 * error no es JSON se genera un mensaje legible con el estado HTTP, sin
 * exponer el cuerpo crudo.
 */

/** Error de una llamada a la API: conserva el código y el estado HTTP. */
export class ErrorApiPeticion extends Error {
  readonly codigo: string;
  readonly estado: number;

  constructor(mensaje: string, codigo: string, estado: number) {
    super(mensaje);
    this.name = "ErrorApiPeticion";
    this.codigo = codigo;
    this.estado = estado;
  }
}

/**
 * Base de la API. Por defecto es `""`: las peticiones son *same-origin*
 * relativas (`/api/empresas`), que es el caso normal en el navegador con el
 * proxy de Vite o con `Bun.serve` sirviendo el frontend compilado.
 *
 * `establecerBaseApi` existe para pruebas y para entornos donde el backend
 * esté en otro origen; no se usa en la UI.
 */
let baseApi = "";

/** Fija la base de la API. Acepta `""` (same-origin) o un origen completo. */
export function establecerBaseApi(base: string): void {
  baseApi = base.replace(/\/+$/, "");
}

/** Devuelve la base de la API configurada. */
export function obtenerBaseApi(): string {
  return baseApi;
}

/** `true` solo para ids enteros positivos representables con seguridad. */
export function idPositivoSeguro(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

/**
 * Devuelve el error de id inválido sin lanzarlo, para que el llamador decida
 * entre rechazar una promesa (lecturas) o lanzar dentro de una función async
 * (mutaciones). `descripcion` nombra el recurso, p. ej. "El identificador de
 * empresa".
 */
export function errorIdInvalido(
  id: number,
  descripcion: string,
): ErrorApiPeticion | null {
  if (idPositivoSeguro(id)) return null;
  return new ErrorApiPeticion(
    `${descripcion} debe ser un entero positivo seguro`,
    "ID_INVALIDO",
    400,
  );
}

interface ErrorContrato {
  readonly codigo: string;
  readonly mensaje: string;
}

/** `true` si el valor tiene la forma `{ error: { codigo, mensaje } }`. */
function esErrorContrato(valor: unknown): valor is { error: ErrorContrato } {
  if (typeof valor !== "object" || valor === null) return false;
  const error = (valor as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return false;
  const { codigo, mensaje } = error as Partial<ErrorContrato>;
  return typeof codigo === "string" && typeof mensaje === "string";
}

/**
 * Convierte una respuesta no OK en un `ErrorApiPeticion`.
 * Usa el mensaje del contrato cuando el cuerpo es JSON válido; si no, genera
 * un mensaje legible con el estado HTTP.
 */
async function errorDesdeRespuesta(respuesta: Response): Promise<ErrorApiPeticion> {
  let cuerpo: unknown;
  try {
    cuerpo = await respuesta.json();
  } catch {
    cuerpo = undefined;
  }
  if (esErrorContrato(cuerpo)) {
    return new ErrorApiPeticion(cuerpo.error.mensaje, cuerpo.error.codigo, respuesta.status);
  }
  return new ErrorApiPeticion(
    `Error ${respuesta.status} al consultar la API: respuesta no interpretable`,
    "ERROR_HTTP",
    respuesta.status,
  );
}

/** Motivo del aborto: el `reason` del signal si es un error, uno propio si no. */
function motivoAborto(signal: AbortSignal): Error {
  return signal.reason instanceof Error
    ? signal.reason
    : new Error("La petición fue abortada");
}

/** Métodos que envían cuerpo JSON. */
export type MetodoConCuerpo = "POST" | "PATCH" | "PUT";

/**
 * Ejecuta una petición con respuesta JSON. Un `signal` ya abortado rechaza
 * antes de llamar a `fetch`; el signal se delega tal cual a `fetch` para que
 * un aborto en vuelo cancele la petición real.
 */
export async function peticionJson<T>(
  metodo: "GET" | MetodoConCuerpo,
  ruta: string,
  cuerpo: unknown,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) throw motivoAborto(signal);

  const headers: Record<string, string> = { accept: "application/json" };
  const inicializacion: RequestInit = { method: metodo, headers, signal };
  if (metodo !== "GET") {
    headers["content-type"] = "application/json";
    inicializacion.body = JSON.stringify(cuerpo);
  }

  const respuesta = await fetch(`${baseApi}${ruta}`, inicializacion);
  if (!respuesta.ok) {
    throw await errorDesdeRespuesta(respuesta);
  }
  return (await respuesta.json()) as T;
}

/**
 * Ejecuta una petición sin cuerpo cuya respuesta correcta no tiene contenido
 * (por ejemplo `DELETE` → 204). Nunca intenta interpretar el cuerpo como JSON.
 */
export async function peticionSinRespuesta(
  metodo: "DELETE",
  ruta: string,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) throw motivoAborto(signal);

  const respuesta = await fetch(`${baseApi}${ruta}`, {
    method: metodo,
    headers: { accept: "application/json" },
    signal,
  });
  if (!respuesta.ok) {
    throw await errorDesdeRespuesta(respuesta);
  }
}
