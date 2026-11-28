/**
 * Genera el módulo con los archivos del frontend compilado embebidos en el
 * binario (Fase 6).
 *
 * Uso:
 * - `bun run scripts/generar-embed-web.ts` → lee `dist/web` y escribe
 *   `src/api/embed.generado.ts` con el mapa de archivos (ruta → base64).
 * - `bun run scripts/generar-embed-web.ts --restaurar` → vuelve a escribir la
 *   versión vacía (la que vive en el repositorio), para dejar el árbol
 *   limpio después de compilar.
 *
 * El binario compilado con `bun build --compile` lleva dentro los archivos,
 * de modo que el aplicativo funciona sin internet y sin carpeta `dist/web` al
 * lado.
 */

import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

const RAIZ = resolve(import.meta.dir, "..");
const CARPETA_WEB = join(RAIZ, "dist", "web");
const CARPETA_MIGRACIONES = join(RAIZ, "drizzle");
const ARCHIVO_SALIDA = join(RAIZ, "src", "api", "embed.generado.ts");
const ARCHIVO_SALIDA_MIGRACIONES = join(RAIZ, "src", "db", "migraciones.generado.ts");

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

/** Versión vacía del módulo generado (la que vive en el repositorio). */
const PLACEHOLDER = `/**
 * ARCHIVOS EMBEBIDOS DEL FRONTEND (archivo generado).
 *
 * Este archivo lo regenera \`scripts/generar-embed-web.ts\` antes de compilar el
 * binario (\`bun run build\`). La versión que vive en el repositorio está
 * **vacía a propósito**: el frontend se sirve desde \`dist/web\` en disco
 * mientras se ejecuta desde el código fuente, y desde el propio binario
 * cuando se compila con los archivos embebidos.
 *
 * No editar a mano: los cambios se pierden al regenerar el archivo.
 */

export interface ArchivoEmbebido {
  /** Tipo MIME con su codificación, listo para la cabecera \`content-type\`. */
  readonly tipo: string;
  /** Contenido del archivo en base64. */
  readonly base64: string;
}

export const ARCHIVOS_EMBEBIDOS: Record<string, ArchivoEmbebido> = {};
`;

/** Versión vacía del módulo de migraciones (la que vive en el repositorio). */
const PLACEHOLDER_MIGRACIONES = `/**
 * MIGRACIONES EMBEBIDAS (archivo generado).
 *
 * Este archivo lo regenera \`scripts/generar-embed-web.ts\` antes de compilar el
 * binario, con el contenido de la carpeta \`drizzle\`. La versión que vive en el
 * repositorio está **vacía a propósito**: al ejecutar desde el código fuente
 * las migraciones se leen de la carpeta \`drizzle\` del repositorio.
 *
 * No editar a mano: los cambios se pierden al regenerar el archivo.
 */

/** Ruta relativa dentro de la carpeta de migraciones → contenido del archivo. */
export const MIGRACIONES_EMBEBIDAS: Record<string, string> = {};
`;

/** Lista recursivamente los archivos de una carpeta, en orden estable. */
async function listarArchivos(carpeta: string): Promise<string[]> {
  const entradas = await readdir(carpeta, { withFileTypes: true });
  const archivos: string[] = [];
  for (const entrada of entradas.sort((a, b) => a.name.localeCompare(b.name))) {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) {
      archivos.push(...(await listarArchivos(ruta)));
    } else if (entrada.isFile()) {
      archivos.push(ruta);
    }
  }
  return archivos;
}

/** Tipo MIME de una ruta, por extensión. */
function tipoMime(ruta: string): string {
  const punto = ruta.lastIndexOf(".");
  if (punto < 0) return "application/octet-stream";
  return TIPOS_MIME[ruta.slice(punto).toLowerCase()] ?? "application/octet-stream";
}

async function restaurar(): Promise<void> {
  await writeFile(ARCHIVO_SALIDA, PLACEHOLDER, "utf8");
  await writeFile(ARCHIVO_SALIDA_MIGRACIONES, PLACEHOLDER_MIGRACIONES, "utf8");
  console.log("Módulos de archivos embebidos restaurados a su versión vacía.");
}

/**
 * Genera el módulo con las migraciones de Drizzle embebidas, de modo que el
 * binario compilado no dependa de la carpeta `drizzle` del repositorio.
 */
async function generarMigraciones(): Promise<void> {
  const info = await stat(CARPETA_MIGRACIONES).catch(() => null);
  if (info === null || !info.isDirectory()) {
    throw new Error(
      `No existe la carpeta ${CARPETA_MIGRACIONES}: las migraciones no se pueden embeber.`,
    );
  }

  const rutas = await listarArchivos(CARPETA_MIGRACIONES);
  const entradas: string[] = [];
  for (const ruta of rutas) {
    const relativo = relative(CARPETA_MIGRACIONES, ruta).split(sep).join("/");
    const contenido = await readFile(ruta, "utf8");
    entradas.push(`  ${JSON.stringify(relativo)}: ${JSON.stringify(contenido)},`);
  }

  const modulo = `/**
 * MIGRACIONES EMBEBIDAS (archivo generado).
 *
 * Generado por \`scripts/generar-embed-web.ts\` a partir de la carpeta
 * \`drizzle\`. No editar a mano: los cambios se pierden al regenerar el archivo.
 */

/** Ruta relativa dentro de la carpeta de migraciones → contenido del archivo. */
export const MIGRACIONES_EMBEBIDAS: Record<string, string> = {
${entradas.join("\n")}
};
`;

  await writeFile(ARCHIVO_SALIDA_MIGRACIONES, modulo, "utf8");
  console.log(`Migraciones embebidas: ${entradas.length} archivos de drizzle/.`);
}

async function generar(): Promise<void> {
  const info = await stat(CARPETA_WEB).catch(() => null);
  if (info === null || !info.isDirectory()) {
    throw new Error(
      `No existe la carpeta ${CARPETA_WEB}. Ejecute primero «bun run build:web».`,
    );
  }

  const rutas = await listarArchivos(CARPETA_WEB);
  if (rutas.length === 0) {
    throw new Error(`La carpeta ${CARPETA_WEB} no tiene archivos que embeber.`);
  }

  const entradas: string[] = [];
  for (const ruta of rutas) {
    const relativo = relative(CARPETA_WEB, ruta).split(sep).join("/");
    const contenido = await readFile(ruta);
    const base64 = Buffer.from(contenido).toString("base64");
    entradas.push(
      `  ${JSON.stringify(`/${relativo}`)}: { tipo: ${JSON.stringify(tipoMime(relativo))}, base64: ${JSON.stringify(base64)} },`,
    );
  }

  const modulo = `/**
 * ARCHIVOS EMBEBIDOS DEL FRONTEND (archivo generado).
 *
 * Generado por \`scripts/generar-embed-web.ts\` a partir de \`dist/web\`.
 * No editar a mano: los cambios se pierden al regenerar el archivo.
 */

export interface ArchivoEmbebido {
  /** Tipo MIME con su codificación, listo para la cabecera \`content-type\`. */
  readonly tipo: string;
  /** Contenido del archivo en base64. */
  readonly base64: string;
}

export const ARCHIVOS_EMBEBIDOS: Record<string, ArchivoEmbebido> = {
${entradas.join("\n")}
};
`;

  await writeFile(ARCHIVO_SALIDA, modulo, "utf8");
  console.log(
    `Archivos embebidos: ${entradas.length} (${rutas.length} archivos de dist/web).`,
  );
  await generarMigraciones();
}

if (process.argv.includes("--restaurar")) {
  await restaurar();
} else {
  await generar();
}
