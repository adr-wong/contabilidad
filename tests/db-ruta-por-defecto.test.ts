/**
 * Ruta por defecto de la base SQLite.
 *
 * En el binario compilado `import.meta.dir` apunta a la unidad virtual de Bun
 * (`B:\~BUN\root`), así que la base no puede deducirse de ahí: debe quedar
 * junto al ejecutable. Al ejecutar desde el código fuente se mantiene la
 * carpeta `data/` del repositorio.
 */

import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { resolverRutaBaseDatos } from "../src/db/database";

describe("ruta por defecto de la base", () => {
  test("desde el código fuente usa la carpeta data del repositorio", () => {
    const ruta = resolverRutaBaseDatos(
      "C:\\repo\\src\\db",
      "C:\\Program Files\\bun\\bun.exe",
    );
    expect(ruta).toBe(
      join("C:\\repo\\src\\db", "../../data", "analisis-financiero.sqlite"),
    );
  });

  test("en el binario compilado usa la carpeta data junto al ejecutable", () => {
    const ruta = resolverRutaBaseDatos(
      "B:\\~BUN\\root",
      "C:\\Users\\ana\\Descargas",
    );
    expect(ruta).toBe(
      join("C:\\Users\\ana\\Descargas", "data", "analisis-financiero.sqlite"),
    );
    expect(ruta.startsWith("B:")).toBe(false);
  });

  test("la ruta resuelta nunca queda sobre la unidad virtual de Bun", () => {
    const ruta = resolverRutaBaseDatos("B:\\~BUN\\root", "D:\\app");
    expect(ruta).toContain("D:\\app");
  });
});
