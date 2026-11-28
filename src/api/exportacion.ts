/**
 * Exportación de reportes de la API (Fase 4).
 *
 * `manejarExportacion` es un handler puro sobre una conexión abierta: devuelve
 * `null` cuando la ruta no le pertenece para que `crearApi` continúe con las
 * lecturas. En cada petición recalcula la empresa desde SQLite con
 * `calcularEmpresa` (sin caché ni captura implícita) y publica el reporte ya
 * existente en `reportes`/`reporte-svg`.
 *
 * Ruta: `GET /api/empresas/:id/exportar/:formato` con `html`, `csv`, `txt` o
 * `svg`. El archivo se descarga como adjunto y su nombre solo usa ASCII:
 * `empresa-{id}-{anioT}.{formato}`.
 *
 * Contrato de errores: `{ error: { codigo, mensaje } }`.
 * - 400 id inválido o formato desconocido.
 * - 404 empresa inexistente.
 * - 405 método distinto de GET (cabecera `Allow: GET`).
 */

import {
  calcularEmpresa,
  type Conexion,
  type ResultadoEmpresa,
} from "./consultas";
import { idDesdeTexto, respuestaError } from "./http";
import { renderCsv, renderHtml, renderTxt } from "./reportes";
import { renderSvg } from "./reporte-svg";

type Formato = "html" | "csv" | "txt" | "svg";

interface ContratoFormato {
  readonly tipoContenido: string;
  readonly render: (resultado: ResultadoEmpresa) => string;
}

function esFormato(valor: string): valor is Formato {
  return valor === "html" || valor === "csv" || valor === "txt" || valor === "svg";
}

const FORMATOS: Readonly<Record<Formato, ContratoFormato>> = {
  html: { tipoContenido: "text/html; charset=utf-8", render: renderHtml },
  csv: { tipoContenido: "text/csv; charset=utf-8", render: renderCsv },
  txt: { tipoContenido: "text/plain; charset=utf-8", render: renderTxt },
  svg: { tipoContenido: "image/svg+xml; charset=utf-8", render: renderSvg },
};

function idInvalido(): Response {
  return respuestaError(
    400,
    "ID_INVALIDO",
    "El identificador debe ser un entero positivo seguro",
  );
}

function formatoInvalido(): Response {
  return respuestaError(
    400,
    "FORMATO_INVALIDO",
    "El formato debe ser html, csv, txt o svg",
  );
}

function noEncontrado(): Response {
  return respuestaError(404, "NO_ENCONTRADO", "Recurso no encontrado");
}

function metodoNoPermitido(): Response {
  return respuestaError(405, "METODO_NO_PERMITIDO", "Método no permitido", {
    headers: { Allow: "GET" },
  });
}

/**
 * Atiende la descarga de un reporte. Devuelve `null` si la ruta no es de
 * exportación, para que el llamador pruebe con los demás handlers.
 */
export async function manejarExportacion(
  conexion: Conexion,
  request: Request,
  ruta: string,
): Promise<Response | null> {
  const coincidencia = /^\/api\/empresas\/([^/]+)\/exportar\/([^/]+)$/.exec(ruta);
  if (!coincidencia) return null;

  if (request.method !== "GET") return metodoNoPermitido();

  const id = idDesdeTexto(coincidencia[1]!);
  if (id === null) return idInvalido();

  const formatoTexto = coincidencia[2]!;
  if (!esFormato(formatoTexto)) return formatoInvalido();

  const resultado = calcularEmpresa(conexion, id);
  if (!resultado) return noEncontrado();

  const { tipoContenido, render } = FORMATOS[formatoTexto];
  const anio = Number.isFinite(resultado.empresa.anioT)
    ? Math.trunc(resultado.empresa.anioT)
    : 0;
  const nombreArchivo = `empresa-${id}-${String(anio)}.${formatoTexto}`;

  return new Response(render(resultado), {
    status: 200,
    headers: {
      "Content-Type": tipoContenido,
      "Content-Disposition": `attachment; filename="${nombreArchivo}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
