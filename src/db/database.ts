import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import * as schema from "./schema";
import { initializeFixtures } from "./seed-loader";
import { MIGRACIONES_EMBEBIDAS } from "./migraciones.generado";

/** Marca de la unidad virtual que Bun usa para los archivos embebidos. */
const DIR_COMPILADO = "~BUN";

/**
 * Ruta por defecto de la base SQLite.
 *
 * En el binario compilado `import.meta.dir` vive en la unidad virtual de Bun
 * (`B:\~BUN\root`), que no se puede crear ni escribir; por eso la base queda
 * en `data/` junto al ejecutable. Al ejecutar desde el código fuente se usa la
 * carpeta `data/` del repositorio.
 */
export function resolverRutaBaseDatos(dirModulo: string, dirEjecutable: string): string {
  const raiz = dirModulo.includes(DIR_COMPILADO)
    ? join(dirEjecutable, "data")
    : join(dirModulo, "../../data");
  return join(raiz, "analisis-financiero.sqlite");
}

const defaultDatabasePath = resolverRutaBaseDatos(
  import.meta.dir,
  dirname(process.execPath),
);

/**
 * Escribe las migraciones embebidas en una carpeta temporal y devuelve su
 * ruta. Se usa cuando el binario se compiló con las migraciones dentro: el
 * migrador de Drizzle las lee del disco, así que se materializan una sola vez
 * por proceso.
 */
function extraerMigraciones(): string {
  const carpeta = mkdtempSync(join(tmpdir(), "analisis-financiero-migraciones-"));
  for (const [relativo, contenido] of Object.entries(MIGRACIONES_EMBEBIDAS)) {
    const destino = join(carpeta, relativo);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, contenido, "utf8");
  }
  return carpeta;
}

/**
 * Carpeta con las migraciones de Drizzle.
 *
 * Prioridad: migraciones embebidas en el binario → carpeta `drizzle` junto al
 * ejecutable → carpeta `drizzle` del directorio de trabajo → carpeta
 * `drizzle` del repositorio (desarrollo desde el código fuente).
 */
function carpetaMigraciones(): string {
  if (Object.keys(MIGRACIONES_EMBEBIDAS).length > 0) return extraerMigraciones();

  const candidatas = [
    join(import.meta.dir, "../../drizzle"),
    join(dirname(process.execPath), "drizzle"),
    join(process.cwd(), "drizzle"),
  ];
  for (const carpeta of candidatas) {
    if (existsSync(carpeta)) return carpeta;
  }
  return candidatas[0]!;
}

const migrationsFolder = carpetaMigraciones();

export function openDatabase(filename = defaultDatabasePath) {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });

  const sqlite = new Database(filename);
  try {
    sqlite.run("PRAGMA foreign_keys = ON");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder });
    initializeFixtures(db);
    return { sqlite, db };
  } catch (error) {
    sqlite.close(true);
    throw error;
  }
}
