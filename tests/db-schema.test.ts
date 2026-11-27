import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "../src/db/schema";
import { openDatabase } from "../src/db/database";

describe("esquema financiero genérico", () => {
  test("inicializa migraciones y claves foráneas de forma idempotente al reiniciar", () => {
    const directory = mkdtempSync(join(tmpdir(), "contabilidad-db-"));
    const filename = join(directory, "test.sqlite");

    try {
      let { sqlite } = openDatabase(filename);
      expect(sqlite.query<{ foreign_keys: number }, []>("PRAGMA foreign_keys").get()?.foreign_keys).toBe(1);
      sqlite.run("INSERT INTO empresas (nombre, anio_t) VALUES ('Persistente', 2030)");
      sqlite.close(true);

      ({ sqlite } = openDatabase(filename));
      expect(sqlite.query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'empresas'").get()).toEqual({ name: "empresas" });
      expect(sqlite.query<{ total: number }, []>("SELECT COUNT(*) AS total FROM empresas").get()?.total).toBe(2);
      expect(sqlite.query<{ foreign_keys: number }, []>("PRAGMA foreign_keys").get()?.foreign_keys).toBe(1);
      expect(() => sqlite.run("INSERT INTO cuentas (empresa_id, nombre) VALUES (999, 'Huérfana')")).toThrow();
      sqlite.close(true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("expone las seis entidades principales", () => {
    expect(Object.keys(schema)).toEqual(
      expect.arrayContaining([
        "empresas",
        "cuentas",
        "productos",
        "parametros",
        "industria",
        "lineaBase",
      ]),
    );
  });

  test("la migración crea tablas y permite cuentas y productos ilimitados por empresa", () => {
    const sqlite = new Database(":memory:");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: "./drizzle" });

    const tables = sqlite
      .query<{ name: string }, []>(
        "SELECT name FROM sqlite_master WHERE type = 'table'",
      )
      .all()
      .map(({ name }) => name);
    expect(tables).toEqual(
      expect.arrayContaining([
        "empresas",
        "cuentas",
        "productos",
        "parametros",
        "industria",
        "linea_base",
      ]),
    );

    const company = sqlite
      .query<{ id: number }, []>(
        "INSERT INTO empresas (nombre, anio_t) VALUES ('Empresa de prueba', 2030) RETURNING id",
      )
      .get();
    expect(company).toBeDefined();
    for (let index = 0; index < 4; index += 1) {
      sqlite.run(
        "INSERT INTO cuentas (empresa_id, nombre, rubro) VALUES (?, ?, ?)",
        [company!.id, `Cuenta ${index}`, index === 0 ? "ER-VENTAS" : null],
      );
      sqlite.run(
        "INSERT INTO productos (empresa_id, nombre) VALUES (?, ?)",
        [company!.id, `Producto ${index}`],
      );
    }
    expect(
      sqlite
        .query<{ total: number }, [number]>(
          "SELECT COUNT(*) AS total FROM cuentas WHERE empresa_id = ?",
        )
        .get(company!.id)?.total,
    ).toBe(4);
    expect(
      sqlite
        .query<{ total: number }, [number]>(
          "SELECT COUNT(*) AS total FROM productos WHERE empresa_id = ?",
        )
        .get(company!.id)?.total,
    ).toBe(4);
    sqlite.close();
  });

  test("admite importes que descuadran sin bloquear el guardado", () => {
    const sqlite = new Database(":memory:");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: "./drizzle" });
    const company = sqlite
      .query<{ id: number }, []>(
        "INSERT INTO empresas (nombre, anio_t) VALUES ('Descuadrada', 2030) RETURNING id",
      )
      .get();
    expect(() =>
      sqlite.run(
        "INSERT INTO cuentas (empresa_id, nombre, rubro, debe_t, haber_t) VALUES (?, 'Caja', 'AC-CAJA', 100, 0)",
        [company!.id],
      ),
    ).not.toThrow();
    sqlite.close();
  });

  test("permite un solo indicador de línea base por empresa", () => {
    const sqlite = new Database(":memory:");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: "./drizzle" });
    const company = sqlite
      .query<{ id: number }, []>(
        "INSERT INTO empresas (nombre, anio_t) VALUES ('Línea base', 2030) RETURNING id",
      )
      .get();

    sqlite.run(
      "INSERT INTO linea_base (empresa_id, indicador, valor) VALUES (?, 'ventas', 100)",
      [company!.id],
    );
    expect(() =>
      sqlite.run(
        "INSERT INTO linea_base (empresa_id, indicador, valor) VALUES (?, 'ventas', 20)",
        [company!.id],
      ),
    ).toThrow();
    sqlite.close();
  });

  test("protege las relaciones empresa-cuenta cuando SQLite aplica claves foráneas", () => {
    const sqlite = new Database(":memory:");
    sqlite.run("PRAGMA foreign_keys = ON");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder: "./drizzle" });
    expect(() =>
      sqlite.run(
        "INSERT INTO cuentas (empresa_id, nombre) VALUES (999, 'Huérfana')",
      ),
    ).toThrow();
    sqlite.close();
  });
});
