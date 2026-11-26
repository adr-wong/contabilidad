import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sql } from 'drizzle-orm';
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite';
import { readMigrationFiles, type MigrationMeta } from 'drizzle-orm/migrator';
import migrationSql from '../../drizzle/0000_volatile_boomer.sql' with { type: 'text' };
import migrationV2 from '../../drizzle/0001_blue_thing.sql' with { type: 'text' };
import migrationV3 from '../../drizzle/0002_young_sumo.sql' with { type: 'text' };
import migrationV4 from '../../drizzle/0003_rapid_butterfly.sql' with { type: 'text' };
import migrationV5 from '../../drizzle/0004_brave_account.sql' with { type: 'text' };
import migrationV6 from '../../drizzle/0005_altamira_mapping.sql' with { type: 'text' };
import migrationV7 from '../../drizzle/0006_opening_balances.sql' with { type: 'text' };
import migrationV8 from '../../drizzle/0007_reversals_reference.sql' with { type: 'text' };
import migrationV9 from '../../drizzle/0008_period_closure.sql' with { type: 'text' };
import migrationV10 from '../../drizzle/0009_atomic_closure_reversal.sql' with { type: 'text' };
import journal from '../../drizzle/meta/_journal.json';

const MIGRATIONS_TABLE = '__drizzle_migrations';
const HISTORY_TABLE_DDL = `CREATE TABLE IF NOT EXISTS "${MIGRATIONS_TABLE}" (
	id INTEGER PRIMARY KEY,
	hash TEXT NOT NULL,
	created_at INTEGER NOT NULL
) STRICT`;

type HistoryRow = { id: number; hash: string; created_at: number };
type TableInfoRow = { name: string; type: string; notnull: number; pk: number };

function readEmbeddedMigrations(): MigrationMeta[] {
  const dir = mkdtempSync(join(tmpdir(), 'altamira-migration-'));
  try {
    mkdirSync(join(dir, 'meta'));
    writeFileSync(join(dir, 'meta', '_journal.json'), JSON.stringify(journal));
    writeFileSync(join(dir, '0000_volatile_boomer.sql'), migrationSql);
    writeFileSync(join(dir, '0001_blue_thing.sql'), migrationV2);
  writeFileSync(join(dir, '0002_young_sumo.sql'), migrationV3);
  writeFileSync(join(dir, '0003_rapid_butterfly.sql'), migrationV4);
    writeFileSync(join(dir, '0004_brave_account.sql'), migrationV5);
    writeFileSync(join(dir, '0005_altamira_mapping.sql'), migrationV6);
    writeFileSync(join(dir, '0006_opening_balances.sql'), migrationV7);
    writeFileSync(join(dir, '0007_reversals_reference.sql'), migrationV8);
    writeFileSync(join(dir, '0008_period_closure.sql'), migrationV9);
    writeFileSync(join(dir, '0009_atomic_closure_reversal.sql'), migrationV10);
    return readMigrationFiles({ migrationsFolder: dir });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

function readPragma<T extends string>(db: BunSQLiteDatabase, name: T): number {
  const row = db.get<number[]>(sql.raw(`PRAGMA ${name}`));
  return Number(row?.[0] ?? 0);
}

function assertHistoryTable(db: BunSQLiteDatabase) {
  const existing = db.get<{ sql: string | null }>(sql`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ${MIGRATIONS_TABLE}`);
  if (existing?.sql && !/\)\s*STRICT\s*$/i.test(existing.sql)) throw new Error('Historial de migraciones incompatible: la tabla no es STRICT');
  db.run(sql.raw(HISTORY_TABLE_DDL));
  const columns = db.all<TableInfoRow>(sql.raw(`PRAGMA table_info("${MIGRATIONS_TABLE}")`));
  const id = columns.find((column) => column.name === 'id');
  const hash = columns.find((column) => column.name === 'hash');
  const createdAt = columns.find((column) => column.name === 'created_at');
  if (columns.length !== 3 || id?.type.toUpperCase() !== 'INTEGER' || id.pk !== 1
    || hash?.type.toUpperCase() !== 'TEXT' || hash.notnull !== 1
    || createdAt?.type.toUpperCase() !== 'INTEGER' || createdAt.notnull !== 1) {
    throw new Error('Historial de migraciones incompatible: columnas esperadas id INTEGER PK, hash TEXT, created_at INTEGER');
  }
}

function assertAppliedHistory(db: BunSQLiteDatabase, migrations: MigrationMeta[], rows: HistoryRow[]) {
  if (rows.length === 0) {
    if (readPragma(db, 'application_id') !== 0 || readPragma(db, 'user_version') !== 0) throw new Error('Historial de migraciones incompleto');
    return;
  }
  if (rows.length > migrations.length || readPragma(db, 'user_version') !== rows.length) throw new Error(`Historial de migraciones incompatible: cantidad de registros (${rows.length}/${migrations.length}, version ${readPragma(db, 'user_version')})`);
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!;
    const migration = migrations[index]!;
    if (Number(row.id) !== index + 1) throw new Error('Historial de migraciones incompatible: identificadores alterados');
    if (row.hash !== migration.hash) throw new Error('Historial de migraciones incompatible: hash alterado');
    if (Number(row.created_at) !== migration.folderMillis) throw new Error('Historial de migraciones incompatible: timestamp alterado');
  }
}

export function runMigrations(db: BunSQLiteDatabase, migrationsFolder?: string, beforeUpgrade?: () => void) {
  const migrations = migrationsFolder ? readMigrationFiles({ migrationsFolder }) : readEmbeddedMigrations();
  db.run(sql.raw('BEGIN IMMEDIATE'));
  try {
    assertHistoryTable(db);
    const rows = db.all<HistoryRow>(sql`SELECT id, hash, created_at FROM ${sql.identifier(MIGRATIONS_TABLE)} ORDER BY id`);
    assertAppliedHistory(db, migrations, rows);
    if (rows.length > 0 && rows.length < migrations.length) {
      if (!beforeUpgrade) throw new Error('Se requiere respaldo antes de migrar');
      beforeUpgrade();
    }
    {
      for (const migration of migrations.slice(rows.length)) {
        for (const statement of migration.sql) {
          if (statement.trim().length === 0) continue;
          db.run(sql.raw(statement));
        }
        db.run(sql`INSERT INTO ${sql.identifier(MIGRATIONS_TABLE)} ("hash", "created_at") VALUES (${migration.hash}, ${migration.folderMillis})`);
      }
    }
    db.run(sql.raw('COMMIT'));
  } catch (error) {
    try { db.run(sql.raw('ROLLBACK')); } catch { /* La transacción ya pudo haberse cerrado. */ }
    throw error;
  }
}
