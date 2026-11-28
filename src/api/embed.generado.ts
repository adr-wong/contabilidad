/**
 * ARCHIVOS EMBEBIDOS DEL FRONTEND (archivo generado).
 *
 * Este archivo lo regenera `scripts/generar-embed-web.ts` antes de compilar el
 * binario (`bun run build`). La versión que vive en el repositorio está
 * **vacía a propósito**: el frontend se sirve desde `dist/web` en disco
 * mientras se ejecuta desde el código fuente, y desde el propio binario
 * cuando se compila con los archivos embebidos.
 *
 * No editar a mano: los cambios se pierden al regenerar el archivo.
 */

export interface ArchivoEmbebido {
  /** Tipo MIME con su codificación, listo para la cabecera `content-type`. */
  readonly tipo: string;
  /** Contenido del archivo en base64. */
  readonly base64: string;
}

export const ARCHIVOS_EMBEBIDOS: Record<string, ArchivoEmbebido> = {};
