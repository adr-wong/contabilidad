import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { closeSync, existsSync, mkdirSync, openSync, readSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { runMigrations } from './migrations';
import { CURRENT_SCHEMA_VERSION } from './version';
import { randomUUID } from 'node:crypto';
import type { Resultado } from '../shared/auth-contracts';

const APPLICATION_ID = 1095521362;
const INCOMPATIBLE = 'Base de datos ajena o versión no compatible';
const INCOMPATIBLE_VERSION = 'Versión de base de datos no compatible';
type DatabaseIdentity = { applicationId: number; version: number; objects: number };

function readIdentity(sqlite: Database): DatabaseIdentity {
  const applicationId = (sqlite.query('PRAGMA application_id').get() as { application_id: number }).application_id;
  const version = (sqlite.query('PRAGMA user_version').get() as { user_version: number }).user_version;
  const objects = (sqlite.query("SELECT count(*) AS n FROM sqlite_master WHERE type IN ('table', 'view', 'trigger') AND name NOT LIKE 'sqlite_%'").get() as { n: number }).n;
  return { applicationId, version, objects };
}

function assertCompatible({ applicationId, version, objects }: DatabaseIdentity) {
  if (version > CURRENT_SCHEMA_VERSION || (applicationId !== APPLICATION_ID && (applicationId !== 0 || version !== 0 || objects !== 0))) throw new Error(INCOMPATIBLE);
  if (applicationId === APPLICATION_ID && (version < 1 || version > CURRENT_SCHEMA_VERSION)) throw new Error(INCOMPATIBLE_VERSION);
}

function inspectExisting(path: string): DatabaseIdentity {
  const header = Buffer.alloc(100);
  const fd = openSync(path, 'r');
  let bytes: number;
  try { bytes = readSync(fd, header, 0, header.length, 0); }
  finally { closeSync(fd); }
  if (bytes !== header.length || !header.subarray(0, 16).equals(Buffer.from('SQLite format 3\0'))) throw new Error(INCOMPATIBLE);
  const applicationId = header.readUInt32BE(68);
  const version = header.readUInt32BE(60);
  if (applicationId !== APPLICATION_ID) throw new Error(INCOMPATIBLE);
  if (version < 1 || version > CURRENT_SCHEMA_VERSION) throw new Error(version > CURRENT_SCHEMA_VERSION ? INCOMPATIBLE : INCOMPATIBLE_VERSION);
  let sqlite: Database | undefined;
  try {
    sqlite = new Database(path, { readonly: true });
    const identity = readIdentity(sqlite);
    if (identity.applicationId !== APPLICATION_ID || identity.version < 1 || identity.version > CURRENT_SCHEMA_VERSION) throw new Error(INCOMPATIBLE);
    return identity;
  } catch {
    throw new Error(INCOMPATIBLE);
  } finally {
    sqlite?.close(true);
  }
}

// backupPath es configuración interna confiable, nunca entrada HTTP.
export function openDatabase(path: string, options: { backupPath?: string } = {}) {
  const existed = existsSync(path) && statSync(path).size > 0;
  if (!existed && ['-wal', '-shm', '-journal'].some((suffix) => existsSync(path + suffix))) throw new Error(INCOMPATIBLE);
  mkdirSync(dirname(path), { recursive: true });
  if (existed) assertCompatible(inspectExisting(path));
  const sqlite = new Database(path, { create: true, strict: true });
  try {
    const originalIdentity = readIdentity(sqlite);
    assertCompatible(originalIdentity);
    sqlite.run('PRAGMA foreign_keys=ON'); sqlite.run('PRAGMA busy_timeout=5000');
    const orm = drizzle(sqlite);
    runMigrations(orm, undefined, () => {
      const backup = options.backupPath ?? `${path}.backup-${randomUUID()}`;
      writeFileSync(backup, sqlite.serialize(), { flag: 'wx' });
      const check = new Database(backup, { readonly: true });
      try {
        const identity = readIdentity(check);
        if (identity.applicationId !== APPLICATION_ID || identity.version !== originalIdentity.version || (check.query('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check !== 'ok') throw new Error('Respaldo inválido');
      } finally { check.close(); }
    });
    const finalIdentity = readIdentity(sqlite);
    if (finalIdentity.applicationId !== APPLICATION_ID || finalIdentity.version !== CURRENT_SCHEMA_VERSION) throw new Error(INCOMPATIBLE_VERSION);
    sqlite.run('PRAGMA journal_mode=WAL'); sqlite.run('PRAGMA synchronous=FULL');
    let depth = 0;
    let failure: { error: unknown } | undefined;
    const transaction = <T>(fn: () => T, classify: (error: unknown) => string = () => 'ERROR_INTERNO'): Resultado<T> => {
      const execute = () => {
        depth++;
        try {
          const value = fn();
          if (depth === 1 && failure) throw failure.error;
          return value;
        } catch (error) {
          failure ??= { error };
          throw error;
        } finally { depth--; }
      };
      const outer = depth === 0;
      try {
        const valor = outer ? orm.transaction(execute, { behavior: 'immediate' }) : execute();
        return { ok: true, valor };
      } catch (error) {
        const codigo = classify(error);
        return { ok: false, error: { codigo, mensaje: codigo === 'ERROR_INTERNO' ? 'No se pudo completar la operación' : 'Datos inválidos' } };
      } finally { if (outer) failure = undefined; }
    };
    return { sqlite, orm, transaction, schemaVersion: finalIdentity.version, close: () => sqlite.close(true) };
  } catch (error) {
    sqlite.close(true);
    throw error;
  }
}
