import { test, expect } from 'bun:test';
import { Database } from 'bun:sqlite';
import { eq } from 'drizzle-orm';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { metadata } from '../src/db/schema';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { runMigrations } from '../src/db/migrations';

function expectRuntimePragmas(sqlite: Database) {
  expect(sqlite.query('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
  expect(sqlite.query('PRAGMA busy_timeout').get()).toEqual({ timeout: 5000 });
  expect(sqlite.query('PRAGMA synchronous').get()).toEqual({ synchronous: 2 });
}

function snapshot(sqlite: Database) {
  const tableExists = (name: string) => sqlite.query("SELECT 1 FROM sqlite_master WHERE type='table' AND name = ?").get(name) !== null;
  return {
    schema: sqlite.query("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name").all(),
    metadata: tableExists('metadata') ? sqlite.query('SELECT key, value FROM metadata ORDER BY key').all() : null,
    sentinel: tableExists('sentinel') ? sqlite.query('SELECT id, value FROM sentinel ORDER BY id').all() : null,
    history: tableExists('__drizzle_migrations') ? sqlite.query('SELECT id, hash, created_at FROM __drizzle_migrations ORDER BY id').all() : null,
    applicationId: (sqlite.query('PRAGMA application_id').get() as { application_id: number }).application_id,
    userVersion: (sqlite.query('PRAGMA user_version').get() as { user_version: number }).user_version,
    journalMode: (sqlite.query('PRAGMA journal_mode').get() as { journal_mode: string }).journal_mode,
  };
}

function copyClosedDatabase(source: string, target: string) {
  copyFileSync(source, target);
  for (const suffix of ['-wal', '-shm']) rmSync(target + suffix, { force: true });
}

function writeMigrationFolder(dir: string, entries: Array<{ tag: string; sql: string }>) {
  mkdirSync(join(dir, 'meta'), { recursive: true });
  writeFileSync(join(dir, 'meta', '_journal.json'), JSON.stringify({
    version: '7',
    dialect: 'sqlite',
    entries: entries.map((entry, idx) => ({ idx, version: '6', when: idx + 1, tag: entry.tag, breakpoints: true })),
  }));
  for (const entry of entries) writeFileSync(join(dir, `${entry.tag}.sql`), entry.sql);
}

test('bootstrap rechaza sidecars preexistentes sin crear ni borrar archivos', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orphan-sidecars-'));
  try {
    for (const emptyMain of [false, true]) {
      for (const suffix of ['-wal', '-shm', '-journal']) {
        const path = join(dir, `${emptyMain}-${suffix}.db`);
        if (emptyMain) writeFileSync(path, '');
        const sidecar = path + suffix;
        const content = Buffer.from('Datos preexistentes: no pertenecen al bootstrap');
        writeFileSync(sidecar, content);
        expect(() => openDatabase(path).close()).toThrow();
        expect(readFileSync(sidecar)).toEqual(content);
        expect(existsSync(path)).toBe(emptyMain);
        if (emptyMain) expect(readFileSync(path).length).toBe(0);
      }
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('la inspección no elimina sidecars que puedan aparecer durante su ejecución', () => {
  const source = readFileSync(join(import.meta.dir, '../src/db/database.ts'), 'utf8');
  const inspection = source.slice(source.indexOf('function inspectExisting('), source.indexOf('export function openDatabase('));
  expect(inspection).not.toMatch(/rmSync\s*\(/);
});

test('rechaza SQLite preexistente sin marca incluso vacío, sin modificar bytes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-unmarked-'));
  const path = join(dir, 'empty.db');
  try {
    const raw = new Database(path);
    raw.run('PRAGMA user_version=0');
    raw.close();
    const before = readFileSync(path);
    expect(before.length).toBeGreaterThan(0);
    expect(() => openDatabase(path).close()).toThrow();
    expect(readFileSync(path)).toEqual(before);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('rechaza identidad ajena pendiente en WAL aunque la cabecera principal sea propia', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-wal-identity-'));
  const path = join(dir, 'datos.db');
  let writer: Database | undefined;
  try {
    openDatabase(path).close();
    writer = new Database(path);
    writer.run('PRAGMA journal_mode=WAL');
    writer.run('PRAGMA application_id=42');
    expect(readFileSync(path).readUInt32BE(68)).toBe(1095521362);
    expect(() => openDatabase(path).close()).toThrow();
    expect(writer.query('PRAGMA application_id').get()).toEqual({ application_id: 42 });
  } finally { writer?.close(true); rmSync(dir, { recursive: true, force: true }); }
});

test('CRUD persiste tras reabrir, STRICT, FK y PRAGMAs están activos, migración es idempotente', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-db-')); const path = join(dir, 'datos.db');
  let db: ReturnType<typeof openDatabase> | undefined;
  try {
    db = openDatabase(path);
    expectRuntimePragmas(db.sqlite);
    db.orm.insert(metadata).values([{ key: 'prueba', value: 'inicial' }, { key: 'borrar', value: 'temporal' }]).run();
    db.orm.update(metadata).set({ value: 'persistente' }).where(eq(metadata.key, 'prueba')).run();
    db.orm.delete(metadata).where(eq(metadata.key, 'borrar')).run();
    expect(db.orm.select().from(metadata).all()).toEqual([{ key: 'prueba', value: 'persistente' }]);
    expect(db.sqlite.query('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 });
    db.sqlite.run('CREATE TEMP TABLE parent (id INTEGER PRIMARY KEY)');
    db.sqlite.run('CREATE TEMP TABLE child (parent_id INTEGER REFERENCES parent(id))');
    expect(() => db!.sqlite.run('INSERT INTO child VALUES (42)')).toThrow();
    const sqlite = db.sqlite;
    expect(() => sqlite.run("INSERT INTO metadata (key,value) VALUES (x'1234','v')")).toThrow();
    const historySql = sqlite.query("SELECT sql FROM sqlite_master WHERE name='__drizzle_migrations'").get() as { sql: string };
    expect(historySql.sql.endsWith('STRICT')).toBe(true);
    expect(sqlite.query('PRAGMA table_info("__drizzle_migrations")').all()).toEqual([
      { cid: 0, name: 'id', type: 'INTEGER', notnull: 0, dflt_value: null, pk: 1 },
      { cid: 1, name: 'hash', type: 'TEXT', notnull: 1, dflt_value: null, pk: 0 },
      { cid: 2, name: 'created_at', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 0 },
    ]);
    const before = snapshot(sqlite);
    runMigrations(db.orm);
    runMigrations(db.orm);
    expect(snapshot(sqlite)).toEqual(before);
    db.close(); db = openDatabase(path);
    expectRuntimePragmas(db.sqlite);
    expect(db.orm.select().from(metadata).all()).toEqual([{ key: 'prueba', value: 'persistente' }]);
    expect(snapshot(db.sqlite).history).toEqual(before.history);
    db.close(); db = undefined;
  } finally { db?.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('fallo de migración revierte tablas creadas en esa migración y libera conexión', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-migration-')); const path = join(dir, 'test.db');
  writeMigrationFolder(dir, [{ tag: '0000_bad', sql: 'CREATE TABLE partial (x TEXT) STRICT;\n--> statement-breakpoint\nINVALID SQL;' }]);
  const sqlite = new Database(path);
  try {
    expect(() => runMigrations(drizzle(sqlite), dir)).toThrow();
    expect(sqlite.query("SELECT name FROM sqlite_master WHERE name='partial'").get()).toBeNull();
  } finally { sqlite.close(true); rmSync(dir, { recursive: true, force: true }); }
});

test('fallo de migración sobre base centinela no deja tablas, datos, historial ni PRAGMAs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-atomic-'));
  const path = join(dir, 'centinela.db');
  const folder = join(dir, 'migraciones');
  writeMigrationFolder(folder, [
    { tag: '0000_ok', sql: 'CREATE TABLE applied (id INTEGER PRIMARY KEY) STRICT;\n--> statement-breakpoint\nPRAGMA application_id = 1095521362;\n--> statement-breakpoint\nPRAGMA user_version = 1;' },
    { tag: '0001_fail', sql: "CREATE TABLE partial (id INTEGER PRIMARY KEY) STRICT;\n--> statement-breakpoint\nINSERT INTO sentinel (id, value) VALUES (2, 'nuevo');\n--> statement-breakpoint\nUPDATE sentinel SET value = 'pisado' WHERE id = 1;\n--> statement-breakpoint\nPRAGMA application_id = 42;\n--> statement-breakpoint\nPRAGMA user_version = 2;\n--> statement-breakpoint\nINVALID SQL;" },
  ]);
  const sqlite = new Database(path);
  sqlite.run('CREATE TABLE sentinel (id INTEGER PRIMARY KEY, value TEXT NOT NULL) STRICT');
  sqlite.run("INSERT INTO sentinel (id, value) VALUES (1, 'intacto')");
  const before = snapshot(sqlite);
  try {
    expect(() => runMigrations(drizzle(sqlite), folder)).toThrow();
    expect(snapshot(sqlite)).toEqual(before);
    expect(sqlite.query("SELECT name FROM sqlite_master WHERE name IN ('applied', 'partial')").all()).toEqual([]);
  } finally { sqlite.close(true); rmSync(dir, { recursive: true, force: true }); }
});

test('rechaza historial de migraciones alterado sin modificar esquema, datos ni PRAGMAs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-history-'));
  try {
    const validPath = join(dir, 'valid.db');
    const valid = openDatabase(validPath);
    valid.orm.insert(metadata).values({ key: 'centinela', value: 'intacto' }).run();
    valid.sqlite.run('PRAGMA wal_checkpoint(TRUNCATE)');
    valid.close();
    for (const suffix of ['-wal', '-shm']) rmSync(validPath + suffix, { force: true });

    const variants: Array<{ name: string; mutate: (path: string) => void }> = [
      { name: 'hash', mutate: (path) => { const raw = new Database(path); raw.run("UPDATE __drizzle_migrations SET hash = 'alterado'"); raw.close(true); } },
      { name: 'timestamp', mutate: (path) => { const raw = new Database(path); raw.run('UPDATE __drizzle_migrations SET created_at = created_at + 1'); raw.close(true); } },
      { name: 'fila faltante', mutate: (path) => { const raw = new Database(path); raw.run('DELETE FROM __drizzle_migrations'); raw.close(true); } },
      { name: 'fila sobrante', mutate: (path) => { const raw = new Database(path); raw.run('INSERT INTO __drizzle_migrations (hash, created_at) SELECT hash, created_at + 1 FROM __drizzle_migrations'); raw.close(true); } },
      { name: 'id alterado', mutate: (path) => { const raw = new Database(path); raw.run('UPDATE __drizzle_migrations SET id = id + 10'); raw.close(true); } },
      { name: 'historial no STRICT', mutate: (path) => {
        const raw = new Database(path);
        raw.run('ALTER TABLE __drizzle_migrations RENAME TO __drizzle_migrations_old');
        raw.run('CREATE TABLE __drizzle_migrations (id SERIAL PRIMARY KEY, hash TEXT NOT NULL, created_at numeric)');
        raw.run('INSERT INTO __drizzle_migrations (id, hash, created_at) SELECT id, hash, created_at FROM __drizzle_migrations_old');
        raw.run('DROP TABLE __drizzle_migrations_old');
        raw.close(true);
      } },
      { name: 'tipos alterados', mutate: (path) => {
        const raw = new Database(path);
        raw.run('ALTER TABLE __drizzle_migrations RENAME TO __drizzle_migrations_old');
        raw.run('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL, created_at TEXT NOT NULL) STRICT');
        raw.run('INSERT INTO __drizzle_migrations (id, hash, created_at) SELECT id, hash, CAST(created_at AS TEXT) FROM __drizzle_migrations_old');
        raw.run('DROP TABLE __drizzle_migrations_old');
        raw.close(true);
      } },
    ];

    for (const variant of variants) {
      const path = join(dir, `${variant.name.replaceAll(' ', '-')}.db`);
      copyClosedDatabase(validPath, path);
      variant.mutate(path);
      const rawBefore = new Database(path);
      const before = snapshot(rawBefore);
      rawBefore.close(true);
      expect(() => { openDatabase(path).close(); }).toThrow();
      const rawAfter = new Database(path);
      expect(snapshot(rawAfter)).toEqual(before);
      rawAfter.close(true);
      expect(existsSync(path)).toBe(true);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('rechaza bases ajenas y futuras sin modificar bytes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'm0-foreign-'));
  const suffixes = ['', '-wal', '-shm'];
  const expectUnchanged = (path: string, run: () => { close: () => void }) => {
    const existing = suffixes.filter((suffix) => existsSync(path + suffix));
    const before = existing.map((suffix) => readFileSync(path + suffix));
    let opened: { close: () => void } | undefined;
    try {
      expect(() => { opened = run(); }).toThrow();
    } finally {
      opened?.close();
    }
    for (const suffix of suffixes) expect(existsSync(path + suffix)).toBe(existing.includes(suffix));
    for (const [index, suffix] of existing.entries()) expect(readFileSync(path + suffix)).toEqual(before[index]!);
  };
  try {
    for (const future of [false, true]) {
      const path = join(dir, `${future}.db`); const raw = new Database(path);
      if (future) { raw.run('PRAGMA application_id=1095521362'); raw.run('PRAGMA user_version=999'); }
      else raw.run('CREATE TABLE foreign_table (x TEXT)');
      raw.close();
      expectUnchanged(path, () => openDatabase(path));
    }

    const source = join(dir, 'origen-wal.db');
    const writer = new Database(source);
    writer.run('PRAGMA journal_mode=WAL');
    writer.run('CREATE TABLE ajena (x TEXT)');
    writer.run("INSERT INTO ajena (x) VALUES ('pendiente')");
    const walPath = join(dir, 'ajena-wal.db');
    copyFileSync(source, walPath);
    copyFileSync(source + '-wal', walPath + '-wal');
    writer.close(true);
    expect(existsSync(walPath + '-wal')).toBe(true);
    expectUnchanged(walPath, () => openDatabase(walPath));

    const cleanWalPath = join(dir, 'ajena-wal-limpia.db');
    const cleanWal = new Database(cleanWalPath);
    cleanWal.run('PRAGMA journal_mode=WAL');
    cleanWal.run('CREATE TABLE ajena (x TEXT)');
    cleanWal.close(true);
    expectUnchanged(cleanWalPath, () => openDatabase(cleanWalPath));

    const viewPath = join(dir, 'solo-vista.db');
    const view = new Database(viewPath);
    view.run('CREATE VIEW vista_ajena AS SELECT 1 AS n');
    view.close();
    expectUnchanged(viewPath, () => openDatabase(viewPath));

    const previousPath = join(dir, 'previous.db');
    const previous = new Database(previousPath);
    previous.run('PRAGMA application_id=1095521362');
    previous.run('CREATE TABLE metadata (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) STRICT');
    previous.close();
    const previousBytes = readFileSync(previousPath);
    expect(() => openDatabase(previousPath)).toThrow('Versión de base de datos no compatible');
    expect(readFileSync(previousPath)).toEqual(previousBytes);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
