import { test, expect } from 'bun:test';
import { Database } from 'bun:sqlite';
import { mkdtempSync, readdirSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { openDatabase } from '../src/db/database';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { runMigrations } from '../src/db/migrations';
import { CURRENT_SCHEMA_VERSION } from '../src/db/version';

function createV1(path: string) {
  const sqlite = new Database(path);
  const migration = readMigrationFiles({ migrationsFolder: join(import.meta.dir, '../drizzle') })[0]!;
  for (const statement of migration.sql) if (statement.trim()) sqlite.run(statement);
  sqlite.run('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT');
  sqlite.query('INSERT INTO __drizzle_migrations (hash,created_at) VALUES (?,?)').run(migration.hash, migration.folderMillis);
  sqlite.run("INSERT INTO metadata VALUES ('fixture','original')");
  return sqlite;
}

function logicalState(sqlite: Database) {
  return {
    version: sqlite.query('PRAGMA user_version').get(),
    history: sqlite.query('SELECT * FROM __drizzle_migrations ORDER BY id').all(),
    metadata: sqlite.query('SELECT * FROM metadata ORDER BY key').all(),
    schema: sqlite.query("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name").all(),
  };
}

test('fallo real al escribir respaldo no modifica v1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'backup-failure-'));
  const path = join(dir, 'empresa.db');
  const destination = join(dir, 'destino');
  try {
    mkdirSync(destination);
    const fixture = createV1(path);
    const before = logicalState(fixture);
    fixture.close();
    let failure: unknown;
    try { openDatabase(path, { backupPath: destination }).close(); } catch (error) { failure = error; }
    expect(failure).toBeDefined();
    expect(['EEXIST', 'EISDIR', 'EPERM']).toContain((failure as NodeJS.ErrnoException).code ?? '');
    const after = new Database(path, { readonly: true });
    try { expect(logicalState(after)).toEqual(before); } finally { after.close(); }
    expect(readdirSync(dir).sort()).toEqual(['destino', 'empresa.db']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

for (const [label, change] of [
  ['hash', "UPDATE __drizzle_migrations SET hash='alterado'"],
  ['timestamp', 'UPDATE __drizzle_migrations SET created_at=created_at+1'],
  ['id', 'UPDATE __drizzle_migrations SET id=10'],
  ['versión futura', `PRAGMA user_version=${CURRENT_SCHEMA_VERSION + 1}`],
] as const) {
  test(`rechaza v1 con ${label} alterado sin respaldo ni DDL`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'invalid-v1-'));
    const path = join(dir, 'empresa.db');
    try {
      const fixture = createV1(path);
      fixture.run(change);
      const before = logicalState(fixture);
      fixture.close();
      expect(() => openDatabase(path)).toThrow();
      const after = new Database(path, { readonly: true });
      try { expect(logicalState(after)).toEqual(before); } finally { after.close(); }
      expect(readdirSync(dir)).toEqual(['empresa.db']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
}

test('migra v1 y el respaldo incluye metadata escrita en WAL', () => {
  const dir = mkdtempSync(join(tmpdir(), 'upgrade-v1-'));
  const path = join(dir, 'empresa.db');
  const writer = new Database(path);
  try {
    const migration = readMigrationFiles({ migrationsFolder: join(import.meta.dir, '../drizzle') })[0]!;
    writer.run('PRAGMA journal_mode=WAL');
    for (const statement of migration.sql) if (statement.trim()) writer.run(statement);
    writer.run('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT');
    writer.query('INSERT INTO __drizzle_migrations (hash,created_at) VALUES (?,?)').run(migration.hash, migration.folderMillis);
    writer.run('PRAGMA wal_checkpoint(TRUNCATE)');
    writer.run("INSERT INTO metadata VALUES ('wal','persistente')");
    const db = openDatabase(path);
    const version = db.schemaVersion;
    db.close();
    expect(version).toBe(CURRENT_SCHEMA_VERSION);
    const backup = readdirSync(dir).find((name) => name.startsWith('empresa.db.backup-'));
    expect(backup).toBeDefined();
    const snapshot = new Database(join(dir, backup!), { readonly: true });
    expect(snapshot.query("SELECT value FROM metadata WHERE key='wal'").get()).toEqual({ value: 'persistente' });
    expect(snapshot.query('PRAGMA user_version').get()).toEqual({ user_version: 1 });
    expect(snapshot.query('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
    snapshot.close();
    const reopened = openDatabase(path);
    expect(reopened.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(reopened.sqlite.query("SELECT value FROM metadata WHERE key='wal'").get()).toEqual({ value: 'persistente' });
    expect(reopened.sqlite.query('SELECT count(*) AS n FROM __drizzle_migrations').get()).toEqual({ n: CURRENT_SCHEMA_VERSION });
    reopened.close();
    expect(readdirSync(dir).filter((name) => /^empresa\.db\.backup-[0-9a-f-]{36}$/.test(name))).toEqual([backup!]);
  } finally { writer.close(true); rmSync(dir, { recursive: true, force: true }); }
});

test('migra v2 en WAL y conserva autenticación en respaldo y destino', () => {
  const dir = mkdtempSync(join(tmpdir(), 'upgrade-v2-'));
  const path = join(dir, 'empresa.db');
  const writer = new Database(path);
  try {
    writer.run('PRAGMA journal_mode=WAL');
    const migrations = readMigrationFiles({ migrationsFolder: join(import.meta.dir, '../drizzle') });
    writer.run('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT');
    for (const migration of migrations.slice(0, 2)) {
      for (const statement of migration.sql) if (statement.trim()) writer.run(statement);
      writer.query('INSERT INTO __drizzle_migrations(hash,created_at) VALUES (?,?)').run(migration.hash, migration.folderMillis);
    }
    writer.run('PRAGMA wal_checkpoint(TRUNCATE)');
    writer.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    writer.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','secreto')");
    writer.run("INSERT INTO metadata VALUES('wal_v2','preservado')");
    const db = openDatabase(path);
    expect(db.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(db.sqlite.query('SELECT usuario,hash FROM usuarios').get()).toEqual({ usuario:'admin', hash:'secreto' });
    db.close();
    const backup = readdirSync(dir).find(n => n.startsWith('empresa.db.backup-'))!;
    const snapshot = new Database(join(dir, backup), { readonly:true });
    try {
      expect(snapshot.query('PRAGMA user_version').get()).toEqual({ user_version:2 });
      expect(snapshot.query('SELECT usuario,hash FROM usuarios').get()).toEqual({ usuario:'admin', hash:'secreto' });
      expect(snapshot.query("SELECT value FROM metadata WHERE key='wal_v2'").get()).toEqual({ value:'preservado' });
    } finally { snapshot.close(); }
  } finally { writer.close(true); rmSync(dir, { recursive:true, force:true }); }
});

test('si falla respaldo o sufijo inválido v1 permanece intacta', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rollback-upgrade-'));
  const path = join(dir, 'empresa.db');
  const folder = join(dir, 'migrations');
  mkdirSync(join(folder, 'meta'), { recursive: true });
  const journal = JSON.parse(readFileSync(join(import.meta.dir, '../drizzle/meta/_journal.json'), 'utf8'));
  writeFileSync(join(folder, 'meta/_journal.json'), JSON.stringify(journal));
  const first = journal.entries[0].tag as string;
  const second = journal.entries[1].tag as string;
  writeFileSync(join(folder, `${first}.sql`), readFileSync(join(import.meta.dir, `../drizzle/${first}.sql`)));
  writeFileSync(join(folder, `${second}.sql`), 'CREATE TABLE parcial(id INTEGER) STRICT;\n--> statement-breakpoint\nINVALID SQL;');
  for (const entry of journal.entries.slice(2)) {
    const tag = entry.tag as string;
    writeFileSync(join(folder, `${tag}.sql`), readFileSync(join(import.meta.dir, `../drizzle/${tag}.sql`)));
  }
  const migrations = readMigrationFiles({ migrationsFolder: folder });
  const sqlite = new Database(path);
  try {
    for (const statement of migrations[0]!.sql) if (statement.trim()) sqlite.run(statement);
    sqlite.run('CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT');
    sqlite.query('INSERT INTO __drizzle_migrations(hash,created_at) VALUES (?,?)').run(migrations[0]!.hash, migrations[0]!.folderMillis);
    expect(() => runMigrations(drizzle(sqlite), folder)).toThrow('respaldo');
    expect(() => runMigrations(drizzle(sqlite), folder, () => { throw new Error('respaldo fallido'); })).toThrow('respaldo fallido');
    expect(() => runMigrations(drizzle(sqlite), folder, () => {})).toThrow();
    expect(sqlite.query("SELECT name FROM sqlite_master WHERE name='parcial'").get()).toBeNull();
    expect(sqlite.query('PRAGMA user_version').get()).toEqual({ user_version: 1 });
    expect(sqlite.query('SELECT count(*) AS n FROM __drizzle_migrations').get()).toEqual({ n: 1 });
  } finally { sqlite.close(true); rmSync(dir, { recursive: true, force: true }); }
});
