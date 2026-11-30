import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Database } from "bun:sqlite";
import { openDatabase } from "../src/db/database";
import { altamiraFixture, genericFixture, type CasoFixture } from "../src/db/seed-fixtures";
import {
  clavePropietarioFixture,
  initializeFixtures,
  insertarFixture,
  leerPropietarioFixture,
  loadFixture,
  restoreInitialFixture,
} from "../src/db/seed-loader";

describe("carga transaccional de fixtures", () => {
  function withDatabase(run: (sqlite: ReturnType<typeof openDatabase>["sqlite"], db: ReturnType<typeof openDatabase>["db"]) => void) {
    const directory = mkdtempSync(join(tmpdir(), "contabilidad-seed-"));
    const { sqlite, db } = openDatabase(join(directory, "test.sqlite"));
    sqlite.run("DELETE FROM app_metadata");
    sqlite.run("DELETE FROM empresas");
    try { run(sqlite, db); } finally { sqlite.close(true); rmSync(directory, { recursive: true, force: true }); }
  }

  test("inicializa Altamira una vez y deja disponible el caso genérico para carga explícita", () => {
    withDatabase((sqlite, db) => {
      const initialized = initializeFixtures(db);
      if (initialized.status === "missing") throw new Error("fixture no inicializado");
      expect(initialized.inserted).toBe(true);
      sqlite.run("UPDATE cuentas SET debe_t = 123 WHERE empresa_id = ? AND nombre = ?", [initialized.empresaId, altamiraFixture.cuentas[0]!.nombre]);
      expect(initializeFixtures(db)).toEqual({ status: "initialized", inserted: false, empresaId: initialized.empresaId });
      expect(sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? AND nombre = ?").get(initialized.empresaId, altamiraFixture.cuentas[0]!.nombre)).toEqual({ debe_t: 123 });
      const generic = loadFixture(db, genericFixture);
      expect(generic.inserted).toBe(true);
      expect(sqlite.query("SELECT COUNT(*) AS total FROM cuentas WHERE empresa_id = ?").get(generic.empresaId)).toEqual({ total: 27 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM productos WHERE empresa_id = ?").get(generic.empresaId)).toEqual({ total: 3 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM industria WHERE empresa_id = ?").get(generic.empresaId)).toEqual({ total: 13 });
      expect(sqlite.query("SELECT tasa_isr FROM parametros WHERE empresa_id = ?").get(generic.empresaId)).toEqual({ tasa_isr: 0.3 });
      expect(sqlite.query("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    });
  });

  test("openDatabase precarga una sola vez y conserva cambios tras renombre y reinicio", () => {
    const directory = mkdtempSync(join(tmpdir(), "contabilidad-seed-auto-"));
    const filename = join(directory, "test.sqlite");
    let current: ReturnType<typeof openDatabase> | undefined;
    try {
      const first = current = openDatabase(filename);
      const company = first.sqlite.query("SELECT id FROM empresas").get() as { id: number };
      expect(company).toEqual({ id: 1 });
      first.sqlite.run("UPDATE empresas SET nombre = 'Empresa editada', anio_t = 2099 WHERE id = ?", [company.id]);
      first.sqlite.run("UPDATE cuentas SET debe_t = 123 WHERE empresa_id = ?", [company.id]);
      first.sqlite.close(true);
      current = undefined;

      const second = current = openDatabase(filename);
      expect(second.sqlite.query("SELECT nombre, anio_t FROM empresas").get()).toEqual({ nombre: "Empresa editada", anio_t: 2099 });
      expect(second.sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? LIMIT 1").get(company.id)).toEqual({ debe_t: 123 });
      expect(second.sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 1 });
      expect(loadFixture(second.db, genericFixture).inserted).toBe(true);
    } finally { current?.sqlite.close(true); rmSync(directory, { recursive: true, force: true }); }
  });

  test("revierte marcador de precarga si falla el seed", () => {
    const directory = mkdtempSync(join(tmpdir(), "contabilidad-seed-rollback-"));
    const filename = join(directory, "test.sqlite");
    let inspect: Database | undefined;
    try {
      const initial = openDatabase(filename);
      initial.sqlite.run("DELETE FROM app_metadata");
      initial.sqlite.run("DELETE FROM empresas");
      initial.sqlite.run("CREATE TRIGGER reject_seed BEFORE INSERT ON cuentas BEGIN SELECT RAISE(ABORT, 'seed rechazado'); END");
      initial.sqlite.close(true);
      expect(() => openDatabase(filename)).toThrow();

      inspect = new Database(filename);
      expect(inspect.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 0 });
      expect(inspect.query("SELECT COUNT(*) AS total FROM app_metadata").get()).toEqual({ total: 0 });
    } finally { inspect?.close(true); rmSync(directory, { recursive: true, force: true }); }
  });

  test("no recrea la empresa borrada durante la inicialización y expresa su ausencia", () => {
    withDatabase((sqlite, db) => {
      const first = initializeFixtures(db);
      if (first.status === "missing") throw new Error("fixture no inicializado");
      sqlite.run("DELETE FROM empresas WHERE id = ?", [first.empresaId]);
      expect(initializeFixtures(db)).toEqual({ status: "missing" });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 0 });
    });
  });

  test("un reinicio no recrea una empresa eliminada por el usuario", () => {
    const directory = mkdtempSync(join(tmpdir(), "contabilidad-seed-deleted-"));
    const filename = join(directory, "test.sqlite");
    let current: ReturnType<typeof openDatabase> | undefined;
    try {
      current = openDatabase(filename);
      const initialized = initializeFixtures(current.db);
      if (initialized.status === "missing") throw new Error("fixture no inicializado");
      current.sqlite.run("DELETE FROM empresas WHERE id = ?", [initialized.empresaId]);
      current.sqlite.close(true);
      current = undefined;
      current = openDatabase(filename);
      expect(initializeFixtures(current.db)).toEqual({ status: "missing" });
      expect(current.sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 0 });
    } finally { current?.sqlite.close(true); rmSync(directory, { recursive: true, force: true }); }
  });

  test("restaura explícitamente el fixture original sin afectar otras empresas", () => {
    withDatabase((sqlite, db) => {
      const first = initializeFixtures(db);
      if (first.status === "missing") throw new Error("fixture no inicializado");
      const other = loadFixture(db, genericFixture);
      sqlite.run("UPDATE cuentas SET debe_t = 123 WHERE empresa_id = ?", [first.empresaId]);
      expect(restoreInitialFixture(db)).toEqual({ restored: true, empresaId: first.empresaId });
      expect(sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? LIMIT 1").get(first.empresaId)).toEqual({ debe_t: altamiraFixture.cuentas[0]!.debeT });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM cuentas WHERE empresa_id = ?").get(other.empresaId)).toEqual({ total: 27 });
    });
  });

  test("rechaza restauración con marcador obsoleto sin mutar otras empresas", () => {
    withDatabase((sqlite, db) => {
      initializeFixtures(db);
      const other = loadFixture(db, genericFixture);
      sqlite.run("UPDATE app_metadata SET value = '999999' WHERE key = 'default-case-seeded-v1'");
      expect(() => restoreInitialFixture(db)).toThrow(/marcador.*obsoleto/i);
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 2 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM cuentas WHERE empresa_id = ?").get(other.empresaId)).toEqual({ total: 27 });
    });
  });

  test("restauración revierte borrado e inserción si el seed falla", () => {
    withDatabase((sqlite, db) => {
      const first = initializeFixtures(db);
      if (first.status === "missing") throw new Error("fixture no inicializado");
      sqlite.run("UPDATE cuentas SET debe_t = 123 WHERE empresa_id = ?", [first.empresaId]);
      sqlite.run("CREATE TRIGGER reject_restore BEFORE INSERT ON cuentas BEGIN SELECT RAISE(ABORT, 'restauración rechazada'); END");
      expect(() => restoreInitialFixture(db)).toThrow();
      expect(sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? LIMIT 1").get(first.empresaId)).toEqual({ debe_t: 123 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas WHERE id = ?").get(first.empresaId)).toEqual({ total: 1 });
    });
  });

  test("una carga repetida no duplica ni sobrescribe y devuelve la empresa ya cargada", () => {
    withDatabase((sqlite, db) => {
      const first = loadFixture(db, genericFixture);
      sqlite.run("UPDATE cuentas SET debe_t = 42 WHERE empresa_id = ? AND nombre = ?", [first.empresaId, genericFixture.cuentas[0]!.nombre]);
      expect(loadFixture(db, genericFixture)).toEqual({ inserted: false, empresaId: first.empresaId });
      expect(sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? AND nombre = ?").get(first.empresaId, genericFixture.cuentas[0]!.nombre)).toEqual({ debe_t: 42 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 1 });
    });
  });

  test("revierte todas las inserciones si una tabla hija rechaza los datos", () => {
    withDatabase((sqlite, db) => {
      const invalid = { ...genericFixture, industria: [{ indicador: null, valor: 1 }] } as unknown as CasoFixture;
      expect(() => loadFixture(db, invalid)).toThrow();
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 0 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM cuentas").get()).toEqual({ total: 0 });
    });
  });

  test("registra propiedad inicial al crear el seed y la conserva tras renombrar y restaurar", () => {
    withDatabase((sqlite, db) => {
      const first = initializeFixtures(db);
      if (first.status === "missing") throw new Error("fixture no inicializado");
      expect(leerPropietarioFixture(db, first.empresaId)).toBe("inicial");
      expect(
        sqlite.query("SELECT value FROM app_metadata WHERE key = ?").get(clavePropietarioFixture(first.empresaId)),
      ).toEqual({ value: "inicial" });

      sqlite.run("UPDATE empresas SET nombre = 'Nombre mutable' WHERE id = ?", [first.empresaId]);
      expect(leerPropietarioFixture(db, first.empresaId)).toBe("inicial");
      expect(restoreInitialFixture(db)).toEqual({ restored: true, empresaId: first.empresaId });
      expect(leerPropietarioFixture(db, first.empresaId)).toBe("inicial");
      expect(sqlite.query("SELECT nombre FROM empresas WHERE id = ?").get(first.empresaId)).toEqual({
        nombre: altamiraFixture.empresa.nombre,
      });
    });
  });

  test("insertarFixture siempre crea una empresa nueva y le asigna su propiedad", () => {
    withDatabase((sqlite, db) => {
      const inicial = initializeFixtures(db);
      if (inicial.status === "missing") throw new Error("fixture no inicializado");
      const importada = insertarFixture(db, genericFixture, "generico");
      const generica = insertarFixture(db, genericFixture, "generico");

      expect(new Set([inicial.empresaId, importada, generica]).size).toBe(3);
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 3 });
      expect(leerPropietarioFixture(db, importada)).toBe("generico");
      expect(leerPropietarioFixture(db, generica)).toBe("generico");
      expect(leerPropietarioFixture(db, inicial.empresaId)).toBe("inicial");
    });
  });

  test("un marcador inicial redirigido a otra empresa existente se rechaza sin mutarla", () => {
    withDatabase((sqlite, db) => {
      const first = initializeFixtures(db);
      if (first.status === "missing") throw new Error("fixture no inicializado");
      const otra = insertarFixture(db, genericFixture, "generico");
      sqlite.run("UPDATE cuentas SET debe_t = 123 WHERE empresa_id = ?", [otra]);
      sqlite.run("UPDATE app_metadata SET value = ? WHERE key = 'default-case-seeded-v1'", [String(otra)]);

      expect(() => restoreInitialFixture(db)).toThrow(/propiedad de origen/i);
      expect(sqlite.query("SELECT COUNT(*) AS total FROM cuentas WHERE empresa_id = ?").get(otra)).toEqual({ total: 27 });
      expect(sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? AND nombre = ?").get(otra, genericFixture.cuentas[0]!.nombre)).toEqual({ debe_t: 123 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 2 });
      expect(leerPropietarioFixture(db, otra)).toBe("generico");
    });
  });

  test("una base de fase 1 sin propiedad de origen no se restaura ni se reidentifica", () => {
    withDatabase((sqlite, db) => {
      const first = initializeFixtures(db);
      if (first.status === "missing") throw new Error("fixture no inicializado");
      sqlite.run("UPDATE cuentas SET debe_t = 123 WHERE empresa_id = ?", [first.empresaId]);
      sqlite.run("DELETE FROM app_metadata WHERE key = ?", [clavePropietarioFixture(first.empresaId)]);
      // initializeFixtures sigue reconociendo el marcador, pero no inventa propiedad.
      expect(initializeFixtures(db)).toEqual({ status: "initialized", inserted: false, empresaId: first.empresaId });

      expect(() => restoreInitialFixture(db)).toThrow(/propiedad de origen/i);
      expect(leerPropietarioFixture(db, first.empresaId)).toBeNull();
      expect(sqlite.query("SELECT debe_t FROM cuentas WHERE empresa_id = ? LIMIT 1").get(first.empresaId)).toEqual({ debe_t: 123 });
      expect(sqlite.query("SELECT COUNT(*) AS total FROM empresas").get()).toEqual({ total: 1 });
    });
  });
});
