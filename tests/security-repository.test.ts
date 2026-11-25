import { test, expect } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createSecurityRepository } from '../src/db/security-repository';

test('hayUsuarios refleja base nueva, empresa sin usuario y primer administrador', () => {
  const dir = mkdtempSync(join(tmpdir(), 'security-state-'));
  const db = openDatabase(join(dir, 'datos.db'));
  try {
    const repo = createSecurityRepository(db);
    expect(repo.hayUsuarios()).toBe(false);
    repo.configurarEmpresa({ nombre: 'Empresa', moneda: 'USD', ejercicioInicial: 2026 });
    expect(repo.hayUsuarios()).toBe(false);
    repo.crearPrimerAdmin({ usuario: 'admin', hash: 'hash-de-prueba' });
    expect(repo.hayUsuarios()).toBe(true);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('bootstrap crea un único administrador con rol, permisos y auditoría inmutable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'security-'));
  const db = openDatabase(join(dir, 'datos.db'));
  try {
    const repo = createSecurityRepository(db);
    repo.configurarEmpresa({ nombre: 'Empresa', moneda: 'USD', ejercicioInicial: 2026 });
    expect(() => repo.crearPrimerAdmin({ usuario: 'Kelvin', hash: 'hash' })).toThrow();
    const id = repo.crearPrimerAdmin({ usuario: 'admin', hash: 'hash-de-prueba' });
    expect(repo.buscarUsuario('admin')?.id).toBe(id);
    expect(repo.rolesDeUsuario(id).map((r) => r.nombre)).toEqual(['admin']);
    expect(repo.permisosDeUsuario(id)).toHaveLength(18);
    expect(repo.buscarUsuarioPorId(id)?.usuario).toBe('admin');
    repo.registrarSesion(id, 'login');
    expect(() => repo.crearPrimerAdmin({ usuario: 'otro', hash: 'hash' })).toThrow();
    expect(() => db.sqlite.run('DELETE FROM bitacora')).toThrow();
    expect(() => db.sqlite.run("UPDATE bitacora SET accion='alterado'")).toThrow();
    expect(JSON.stringify(db.sqlite.query('SELECT datos FROM bitacora').all())).not.toContain('hash-de-prueba');
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('un fallo al escribir auditoría revierte el usuario y su asignación', () => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-rollback-'));
  const db = openDatabase(join(dir, 'datos.db'));
  try {
    const repo = createSecurityRepository(db);
    repo.configurarEmpresa({ nombre: 'Empresa', moneda: 'USD', ejercicioInicial: 2026 });
    db.sqlite.run("CREATE TRIGGER fail_audit BEFORE INSERT ON bitacora BEGIN SELECT RAISE(ABORT, 'fallo'); END");
    expect(() => repo.crearPrimerAdmin({ usuario: 'admin', hash: 'hash' })).toThrow();
    expect(db.sqlite.query('SELECT count(*) AS n FROM usuarios').get()).toEqual({ n: 0 });
    expect(db.sqlite.query('SELECT count(*) AS n FROM usuario_rol').get()).toEqual({ n: 0 });
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('las restricciones SQL impiden segunda empresa y asignaciones ajenas', () => {
  const dir = mkdtempSync(join(tmpdir(), 'security-fk-'));
  const db = openDatabase(join(dir, 'datos.db'));
  try {
    const repo = createSecurityRepository(db);
    repo.configurarEmpresa({ nombre: 'Empresa', moneda: 'USD', ejercicioInicial: 2026 });
    const id = repo.crearPrimerAdmin({ usuario: 'admin', hash: 'hash' });
    expect(() => db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES (2,'Otra','USD',2026)")).toThrow();
    expect(() => db.sqlite.query('INSERT INTO usuario_rol VALUES (2,?,1)').run(id)).toThrow();
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
