/**
 * Utilidades HTTP compartidas por la API (Fase 4).
 *
 * Centralizan el contrato de errores `{ error: { codigo, mensaje, detalles? } }`,
 * la lectura segura del cuerpo JSON (reutilizable por futuras importaciones) y
 * la comprobación de `Origin` para mutaciones. No abren puertos ni bases.
 */

import { z } from "zod";

/** Código y mensaje estables del contrato de errores. */
export interface CodigoError {
  readonly codigo: string;
  readonly mensaje: string;
}

/** Detalle de una entrada rechazada por Zod, sin SQL ni trazas internas. */
export interface DetalleValidacion {
  readonly ruta: string;
  readonly mensaje: string;
}

interface OpcionesError {
  readonly detalles?: readonly DetalleValidacion[];
  readonly headers?: HeadersInit;
}

/** Respuesta JSON de error con el contrato común. */
export function respuestaError(
  status: number,
  codigo: string,
  mensaje: string,
  opciones: OpcionesError = {},
): Response {
  const error: {
    codigo: string;
    mensaje: string;
    detalles?: readonly DetalleValidacion[];
  } = { codigo, mensaje };
  if (opciones.detalles !== undefined) error.detalles = opciones.detalles;
  return Response.json({ error }, { status, headers: opciones.headers });
}

/** `true` solo para ids enteros positivos representables con seguridad. */
export function idSeguro(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

/** Convierte un segmento de ruta en id seguro; `null` si no lo es. */
export function idDesdeTexto(texto: string): number | null {
  if (!/^\d+$/.test(texto)) return null;
  const id = Number(texto);
  return idSeguro(id) ? id : null;
}

/** `true` para objetos literales (no `null` ni arreglos). */
export function esObjetoPlano(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/** `true` si el cuerpo declara `application/json` (se admite `; charset=…`). */
export function esTipoJson(request: Request): boolean {
  const cabecera = request.headers.get("content-type");
  if (cabecera === null) return false;
  const tipo = cabecera.split(";")[0]?.trim().toLowerCase();
  return tipo === "application/json";
}

/** Resultado discriminado de leer un cuerpo JSON. */
export type ResultadoCuerpoJson =
  | { readonly ok: true; readonly valor: unknown }
  | { readonly ok: false; readonly respuesta: Response };

/**
 * Guard reutilizable de lectura: exige `application/json`, rechaza cuerpos
 * malformados con 400 y nunca propaga el error nativo de parseo.
 */
export async function leerCuerpoJson(request: Request): Promise<ResultadoCuerpoJson> {
  if (!esTipoJson(request)) {
    return {
      ok: false,
      respuesta: respuestaError(
        415,
        "TIPO_CONTENIDO_INVALIDO",
        "El cuerpo debe enviarse como application/json",
      ),
    };
  }
  try {
    return { ok: true, valor: await request.json() };
  } catch {
    return {
      ok: false,
      respuesta: respuestaError(
        400,
        "JSON_INVALIDO",
        "El cuerpo JSON está malformado o vacío",
      ),
    };
  }
}

/**
 * Rechaza mutaciones con `Origin` ajeno (CSRF) sin añadir CORS permisivo.
 * Sin cabecera `Origin` se asume un cliente local y se permite.
 */
export function validarOrigen(request: Request): Response | null {
  const origen = request.headers.get("origin");
  if (origen === null) return null;

  let normalizado: string;
  try {
    normalizado = new URL(origen).origin;
  } catch {
    return respuestaError(403, "ORIGEN_NO_PERMITIDO", "Origen no permitido");
  }

  if (normalizado !== new URL(request.url).origin) {
    return respuestaError(403, "ORIGEN_NO_PERMITIDO", "Origen no permitido");
  }
  return null;
}

/** Convierte los issues de Zod en detalles legibles por la interfaz. */
export function detallesDeZod(error: z.ZodError): DetalleValidacion[] {
  return error.issues.map((issue) => ({
    ruta: issue.path.map(String).join("."),
    mensaje: issue.message,
  }));
}

/** Respuesta 422 uniforme para entradas que no cumplen un contrato Zod. */
export function respuestaValidacion(error: z.ZodError): Response {
  return respuestaError(
    422,
    "DATOS_INVALIDOS",
    "Los datos enviados no son válidos",
    { detalles: detallesDeZod(error) },
  );
}

/** Respuesta 422 manual para reglas que Zod no expresa (p. ej. PATCH vacío). */
export function respuestaInvalida(ruta: string, mensaje: string): Response {
  return respuestaError(422, "DATOS_INVALIDOS", mensaje, {
    detalles: [{ ruta, mensaje }],
  });
}
