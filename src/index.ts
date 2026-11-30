/**
 * Punto de entrada del aplicativo (Fase 4).
 *
 * Solo arranca cuando el archivo se ejecuta directamente
 * (`bun src/index.ts` o binario compilado); importarlo no abre puertos ni
 * bases de datos. Variables de entorno:
 * - `PORT`: puerto entero 1..65535 (por defecto 3000).
 * - `DATABASE_PATH`: ruta del archivo SQLite (por defecto `data/…`).
 *
 * `SIGINT`/`SIGTERM` cierran el servidor y SQLite de forma ordenada.
 */

import { iniciarServidor } from "./api/servidor";

function leerPuerto(valor: string | undefined): number | undefined {
  if (valor === undefined) return undefined;
  if (!/^\d+$/.test(valor)) {
    throw new RangeError("PORT debe ser un entero entre 1 y 65535");
  }
  const puerto = Number(valor);
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65_535) {
    throw new RangeError("PORT debe ser un entero entre 1 y 65535");
  }
  return puerto;
}

async function arrancar(): Promise<void> {
  const puerto = leerPuerto(process.env.PORT);
  const rutaDb = process.env.DATABASE_PATH;

  const iniciado = iniciarServidor({
    puerto,
    ...(rutaDb === undefined ? {} : { rutaDb }),
  });

  console.log(
    `Aplicativo de análisis financiero disponible en http://127.0.0.1:${iniciado.servidor.port}`,
  );

  let apagando = false;
  const apagar = async (): Promise<void> => {
    if (apagando) return;
    apagando = true;
    try {
      await iniciado.cerrar();
    } finally {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => void apagar());
  process.on("SIGTERM", () => void apagar());
}

if (import.meta.main) {
  arrancar().catch((error: unknown) => {
    const mensaje = error instanceof Error ? error.message : String(error);
    console.error(`No se pudo iniciar el servidor: ${mensaje}`);
    process.exit(1);
  });
}
