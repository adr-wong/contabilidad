/**
 * Servicio de archivos estáticos del frontend (Fase 6).
 *
 * El frontend compilado por Vite vive en `dist/web`. Este servicio lo publica
 * desde el propio binario: los archivos van **embebidos** en el ejecutable
 * (generados por `scripts/generar-embed-web.ts` antes de compilar), de modo
 * que el aplicativo funciona sin internet y sin carpeta de recursos al lado.
 *
 * Cuando no hay archivos embebidos (por ejemplo, al ejecutar desde el código
 * fuente sin recompilar), el servicio puede leerlos del disco desde la
 * carpeta indicada.
 *
 * Reglas:
 * - Las rutas `/api/**` **nunca** se resuelven aquí: las atiende la API.
 * - La raíz (`/`) sirve el `index.html` del frontend.
 * - Una ruta sin extensión que no exista sirve el `index.html` (enrutado del
 *   lado del cliente); una ruta con extensión que no exista devuelve 404.
 * - Ningún contenido se sirve desde internet: no hay CDN ni fuentes externas.
 */

import { ARCHIVOS_EMBEBIDOS, type ArchivoEmbebido } from "./embed.generado";

/** Tipos MIME usados por los archivos del frontend compilado. */
const TIPOS_MIME: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

/** Tipo MIME de una ruta, por extensión. */
export function tipoMime(ruta: string): string {
  const punto = ruta.lastIndexOf(".");
  if (punto < 0) return "application/octet-stream";
  return TIPOS_MIME[ruta.slice(punto).toLowerCase()] ?? "application/octet-stream";
}

/** `true` si la ruta termina con una extensión de archivo. */
function tieneExtension(ruta: string): boolean {
  const ultimo = ruta.slice(ruta.lastIndexOf("/") + 1);
  return ultimo.includes(".");
}

/** Decodifica el contenido base64 de un archivo embebido. */
function decodificar(archivo: ArchivoEmbebido): Uint8Array<ArrayBuffer> {
  const binario = atob(archivo.base64);
  const bytes = new Uint8Array(new ArrayBuffer(binario.length));
  for (let indice = 0; indice < binario.length; indice += 1) {
    bytes[indice] = binario.charCodeAt(indice);
  }
  return bytes;
}

/** Opciones del servicio de estáticos. */
export interface OpcionesEstatico {
  /** Archivos embebidos; por defecto los que trae `embed.generado`. */
  readonly archivos?: Readonly<Record<string, ArchivoEmbebido>>;
  /** Carpeta con el frontend compilado, usada cuando no hay archivos embebidos. */
  readonly carpetaDisco?: string | null;
}

/**
 * Crea el resolvedor de archivos estáticos.
 *
 * Devuelve una función que recibe la ruta (sin barra inicial duplicada) y
 * responde con el archivo, o `null` si la ruta no corresponde a un recurso
 * servible.
 */
export function crearServicioEstatico(
  opciones: OpcionesEstatico = {},
): (ruta: string) => Promise<Response | null> {
  const archivos = opciones.archivos ?? ARCHIVOS_EMBEBIDOS;
  const carpetaDisco = opciones.carpetaDisco ?? null;
  const hayEmbebidos = Object.keys(archivos).length > 0;

  const desdeDisco = async (ruta: string): Promise<Response | null> => {
    if (carpetaDisco === null) return null;
    const relativo = ruta.replace(/^\/+/, "");
    // La raíz equivale a `index.html`, igual que en el mapa de embebidos.
    const objetivo = relativo.length === 0 ? "index.html" : relativo;
    const archivo = Bun.file(`${carpetaDisco}/${objetivo}`);
    if (!(await archivo.exists())) return null;
    return new Response(archivo, {
      headers: {
        "content-type": tipoMime(objetivo),
        "cache-control": "no-cache",
      },
    });
  };

  return async (ruta: string): Promise<Response | null> => {
    const normalizada = ruta.replace(/^\/+/, "");
    const clave = normalizada.length === 0 ? "/index.html" : `/${normalizada}`;

    const embebido = archivos[clave];
    if (embebido !== undefined) {
      return new Response(decodificar(embebido), {
        headers: {
          "content-type": embebido.tipo,
          "cache-control": "no-cache",
        },
      });
    }

    if (!hayEmbebidos) {
      const desdeDiscoRespuesta = await desdeDisco(normalizada);
      if (desdeDiscoRespuesta) return desdeDiscoRespuesta;
    }

    // Enrutado del lado del cliente: cualquier ruta sin extensión sirve el
    // `index.html` para que la aplicación reaccione a la URL.
    if (!tieneExtension(clave)) {
      const indice = archivos["/index.html"];
      if (indice !== undefined) {
        return new Response(decodificar(indice), {
          headers: {
            "content-type": indice.tipo,
            "cache-control": "no-cache",
          },
        });
      }
      if (!hayEmbebidos) {
        const desdeDiscoRespuesta = await desdeDisco("index.html");
        if (desdeDiscoRespuesta) return desdeDiscoRespuesta;
      }
    }

    return null;
  };
}
