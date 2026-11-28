/**
 * Servidor HTTP local del aplicativo (Fase 4).
 *
 * `iniciarServidor` es el único punto que abre el puerto y la base SQLite:
 * - Abre `openDatabase(rutaDb)` (por defecto, `data/analisis-financiero.sqlite`).
 * - Monta `crearApi` en `Bun.serve` con hostname fijo `127.0.0.1`, porque la
 *   aplicación es local y no debe exponerse a la red (sin autenticación).
 * - Devuelve un `cerrar` idempotente que detiene el servidor y cierra SQLite.
 *
 * No tiene efectos secundarios al importarse: nada se abre hasta llamar a la
 * función.
 */

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { openDatabase } from "../db/database";
import { crearApi } from "./app";
import { crearServicioEstatico } from "./estatico";
import type { Conexion } from "./consultas";

/** Hostname fijo: el aplicativo nunca escucha en la red local. */
const HOSTNAME = "127.0.0.1";

/**
 * Carpeta con el frontend compilado, usada solo cuando el binario **no**
 * lleva los archivos embebidos (al ejecutar desde el código fuente).
 *
 * Se busca primero junto al ejecutable (`dist/web` cuando el binario vive en
 * `dist/`) y después en el directorio de trabajo.
 */
function carpetaFrontend(): string | null {
  const candidatas = [
    join(dirname(process.execPath), "web"),
    join(process.cwd(), "dist", "web"),
  ];
  for (const carpeta of candidatas) {
    if (existsSync(carpeta)) return carpeta;
  }
  return null;
}

/** Puerto por defecto cuando no se especifica otro. */
const PUERTO_POR_DEFECTO = 3000;

/** Opciones de arranque del servidor local. */
export interface OpcionesServidor {
  /** Puerto TCP (entero 0..65535). Por defecto 3000. */
  readonly puerto?: number;
  /** Ruta del archivo SQLite. Por defecto `data/analisis-financiero.sqlite`. */
  readonly rutaDb?: string;
  /**
   * Permite `puerto: 0` (puerto efímero del sistema). Solo para pruebas: en
   * ejecución normal se rechaza para evitar URLs impredecibles.
   */
  readonly permitirPuertoCero?: boolean;
}

/** Servidor ya escuchando, con su conexión y el cierre coordinado. */
export interface ServidorIniciado {
  readonly servidor: ReturnType<typeof Bun.serve>;
  readonly conexion: Conexion;
  /** Detiene el servidor y cierra SQLite; seguro de invocar varias veces. */
  readonly cerrar: () => Promise<void>;
}

function validarPuerto(puerto: number, permitirPuertoCero: boolean): void {
  if (!Number.isInteger(puerto) || puerto < 0 || puerto > 65_535) {
    throw new RangeError("El puerto debe ser un entero entre 0 y 65535");
  }
  if (puerto === 0 && !permitirPuertoCero) {
    throw new RangeError("El puerto 0 solo se permite en pruebas");
  }
}

function validarRutaDb(rutaDb: string): void {
  if (rutaDb.trim().length === 0) {
    throw new TypeError("La ruta de la base de datos no puede estar vacía");
  }
}

/**
 * Abre la base y arranca la API en `127.0.0.1`.
 *
 * Si `Bun.serve` falla (puerto ocupado, permisos), la conexión SQLite recién
 * abierta se cierra antes de propagar el error. Si `openDatabase` falla, él
 * mismo libera sus recursos y el error se propaga sin servidor creado.
 */
export function iniciarServidor(
  opciones: OpcionesServidor = {},
): ServidorIniciado {
  const puerto = opciones.puerto ?? PUERTO_POR_DEFECTO;
  const permitirPuertoCero = opciones.permitirPuertoCero === true;
  validarPuerto(puerto, permitirPuertoCero);
  if (opciones.rutaDb !== undefined) validarRutaDb(opciones.rutaDb);

  const conexion = openDatabase(opciones.rutaDb);
  const api = crearApi(conexion, {
    estatico: crearServicioEstatico({ carpetaDisco: carpetaFrontend() }),
  });

  let servidor: ReturnType<typeof Bun.serve>;
  try {
    servidor = Bun.serve({
      hostname: HOSTNAME,
      port: puerto,
      fetch: api,
    });
  } catch (error) {
    conexion.sqlite.close(true);
    throw error;
  }

  let cierre: Promise<void> | null = null;
  const cerrar = (): Promise<void> => {
    cierre ??= (async () => {
      try {
        await servidor.stop(true);
      } finally {
        conexion.sqlite.close(true);
      }
    })();
    return cierre;
  };

  return { servidor, conexion, cerrar };
}
