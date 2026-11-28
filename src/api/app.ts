/**
 * API HTTP de solo lectura (Fase 4).
 *
 * `crearApi` construye un handler puro: no abre puertos ni bases de datos. El
 * llamador decide cuándo montarlo en `Bun.serve` (tarea posterior).
 *
 * Contrato de errores: `{ error: { codigo, mensaje } }`.
 * - 400 id inválido (no entero positivo seguro).
 * - 404 ruta desconocida o empresa inexistente.
 * - 405 método distinto de GET en una ruta existente (cabecera `Allow`).
 * - 500 fallo inesperado con mensaje genérico (sin SQL ni stack).
 */

import { CATALOGO_RUBROS } from "../domain/rubros";
import type { CodigoRazon } from "../domain/razones";
import {
  calcularEmpresa,
  leerDatosEmpresa,
  type Conexion,
  type EmpresaLeida,
} from "./consultas";
import { manejarAcciones } from "./acciones";
import { manejarEdicion } from "./edicion";
import { manejarExportacion } from "./exportacion";

/** Los 13 códigos del catálogo de razones (SPECS/03 §1). */
const CODIGOS_RAZONES = [
  "margenUtilidad",
  "roa",
  "roe",
  "rotacionCxc",
  "periodoPromedioCobranza",
  "rotacionInventario",
  "rotacionActivosFijos",
  "rotacionActivosTotales",
  "razonCirculante",
  "razonRapida",
  "deudasActivos",
  "interesGanado",
  "coberturaCargosFijos",
] as const satisfies readonly [CodigoRazon, ...CodigoRazon[]];

interface CodigoError {
  readonly codigo: string;
  readonly mensaje: string;
}

function respuestaError(
  status: number,
  codigo: string,
  mensaje: string,
  headers?: HeadersInit,
): Response {
  const cuerpo: { error: CodigoError } = { error: { codigo, mensaje } };
  return Response.json(cuerpo, { status, headers });
}

function noEncontrado(): Response {
  return respuestaError(404, "NO_ENCONTRADO", "Recurso no encontrado");
}

function metodoNoPermitido(): Response {
  return respuestaError(405, "METODO_NO_PERMITIDO", "Método no permitido", {
    Allow: "GET",
  });
}

function idInvalido(): Response {
  return respuestaError(
    400,
    "ID_INVALIDO",
    "El identificador debe ser un entero positivo seguro",
  );
}

/** `true` solo para ids enteros positivos representables con seguridad. */
function idValido(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

/** Lista las empresas ordenadas por id ascendente. */
function listarEmpresas(conexion: Conexion): EmpresaLeida[] {
  return conexion.sqlite
    .query<EmpresaLeida, []>(
      "SELECT id, nombre, anio_t AS anioT FROM empresas ORDER BY id",
    )
    .all();
}

/**
 * Construye el handler de la API sobre una conexión ya abierta.
 *
 * Rutas GET:
 * - `/api/empresas` → empresas ordenadas por id.
 * - `/api/catalogos` → catálogo de rubros y códigos de razones.
 * - `/api/empresas/:id/datos` → E1–E7 leídos de SQLite.
 * - `/api/empresas/:id/resultados` → motor financiero completo.
 * - `/api/empresas/:id/exportar/:formato` → reporte html, csv, txt o svg.
 */
export function crearApi(
  conexion: Conexion,
  opciones: {
    /**
     * Resolvedor de archivos estáticos del frontend (Fase 6). Cuando se
     * entrega, las rutas que no son de la API se sirven desde ahí (con
     * enrutado del lado del cliente); cuando no, esas rutas devuelven 404.
     */
    readonly estatico?: ((ruta: string) => Promise<Response | null>) | null;
  } = {},
): (request: Request) => Promise<Response> {
  const estatico = opciones.estatico ?? null;
  return async (request: Request): Promise<Response> => {
    try {
      const { pathname } = new URL(request.url);
      const ruta = pathname.replace(/\/+$/, "") || "/";
      const esRutaApi = ruta === "/api" || ruta.startsWith("/api/");

      // Las mutaciones (Fase 4) se atienden antes del handler de solo lectura.
      const respuestaEdicion = await manejarEdicion(conexion, request, ruta);
      if (respuestaEdicion) return respuestaEdicion;

      const respuestaAcciones = await manejarAcciones(conexion, request, ruta);
      if (respuestaAcciones) return respuestaAcciones;

      // Las descargas de reportes también se resuelven antes de las lecturas.
      const respuestaExportacion = await manejarExportacion(conexion, request, ruta);
      if (respuestaExportacion) return respuestaExportacion;

      const coincidencia = /^\/api\/empresas\/([^/]+)\/(datos|resultados)$/.exec(ruta);
      const rutaConocida =
        ruta === "/api/empresas" ||
        ruta === "/api/catalogos" ||
        coincidencia !== null;

      if (!rutaConocida) {
        // Las rutas que no son de la API las sirve el frontend compilado
        // (Fase 6): enrutado del lado del cliente con `index.html`.
        if (!esRutaApi && estatico !== null) {
          if (request.method !== "GET" && request.method !== "HEAD") {
            return metodoNoPermitido();
          }
          const respuestaEstatica = await estatico(ruta);
          if (respuestaEstatica) return respuestaEstatica;
        }
        return noEncontrado();
      }
      if (request.method !== "GET") return metodoNoPermitido();

      if (ruta === "/api/empresas") {
        return Response.json(listarEmpresas(conexion));
      }

      if (ruta === "/api/catalogos") {
        return Response.json({
          rubros: CATALOGO_RUBROS,
          codigosRazones: CODIGOS_RAZONES,
        });
      }

      const idTexto = coincidencia![1]!;
      if (!/^\d+$/.test(idTexto)) return idInvalido();
      const id = Number(idTexto);
      if (!idValido(id)) return idInvalido();

      if (coincidencia![2] === "datos") {
        const datos = leerDatosEmpresa(conexion, id);
        if (!datos) return noEncontrado();
        return Response.json(datos);
      }

      const resultado = calcularEmpresa(conexion, id);
      if (!resultado) return noEncontrado();
      return Response.json(resultado);
    } catch {
      return respuestaError(
        500,
        "ERROR_INTERNO",
        "Error interno del servidor",
      );
    }
  };
}
