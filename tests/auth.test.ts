import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createSecurityRepository } from '../src/db/security-repository';
import { createAuthService } from '../src/core/auth';
import { hashPassword, verifyPassword } from '../src/core/password';

const company = { nombre: 'Empresa', moneda: 'USD', ejercicioInicial: 2026 };
const admin = { usuario: 'admin', clave: 'clave-segura-123', roles: [] };
const credentials = { usuario: admin.usuario, clave: admin.clave };
function fixture(now?: () => number) {
  const dir = mkdtempSync(join(tmpdir(), 'auth-more-'));
  const db = openDatabase(join(dir, 'data.db'));
  const repo = createSecurityRepository(db);
  const auth = createAuthService(repo, now ? { now } : {});
  return { db, repo, auth, close: () => { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}
function value<T>(result: import('../src/shared/auth-contracts').Resultado<T>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.valor;
}

test('bootstrap y autenticación sobreviven al reinicio sin conservar sesiones', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'auth-'));
  const db = openDatabase(join(dir, 'data.db'));
  try {
    const repo = createSecurityRepository(db);
    const auth = createAuthService(repo);
    expect(auth.primerArranque()).toEqual({ ok: true, valor: { necesitaEmpresa: true, necesitaAdmin: true } });
    expect(auth.empresaConfigurar({ nombre: ' Empresa ', moneda: 'USD', ejercicioInicial: 2026 }).ok).toBe(true);
    expect((await auth.adminCrear({ usuario: 'ADMIN', clave: '  clave segura  ', roles: [] })).ok).toBe(true);
    const login = await auth.login({ usuario: 'ADMIN', clave: '  clave segura  ' }, '127.0.0.1');
    if (!login.ok) throw new Error('login falló');
    expect(auth.sesionActual(login.valor.token).ok).toBe(true);
    expect(auth.empresaActual(login.valor.token).ok).toBe(true);
    const reiniciado = createAuthService(repo);
    expect(reiniciado.sesionActual(login.valor.token).ok).toBe(false);
    expect((await reiniciado.login({ usuario: 'admin', clave: '  clave segura  ' }, '127.0.0.1')).ok).toBe(true);
    expect(auth.logout(login.valor.token)).toEqual({ ok: true, valor: null });
    expect(auth.sesionActual(login.valor.token).ok).toBe(false);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('scrypt usa sal aleatoria, verifica sin recortar y rechaza costes o formatos arbitrarios', async () => {
  const a = await hashPassword(' clave-segura ');
  const b = await hashPassword(' clave-segura ');
  expect(a).toMatch(/^scrypt\$16384\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  expect(a).not.toBe(b);
  expect(await verifyPassword(' clave-segura ', a)).toBe(true);
  expect(await verifyPassword('clave-segura', a)).toBe(false);
  expect(await verifyPassword(' clave-segura ', a.replace('16384', '32768'))).toBe(false);
});

test('DTO cerrados y bootstrap concurrente solo crean un administrador', async () => {
  const f = fixture();
  try {
    expect(f.auth.empresaConfigurar({ ...company, extra: 1 }).ok).toBe(false);
    value(f.auth.empresaConfigurar(company));
    expect((await f.auth.adminCrear({ ...admin, usuario: 'Kelvin' })).ok).toBe(false);
    expect((await f.auth.adminCrear({ ...admin, roles: [1] })).ok).toBe(false);
    const results = await Promise.all([f.auth.adminCrear(admin), f.auth.adminCrear(admin)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.error.codigo === 'CONFLICTO')).toHaveLength(1);
    expect(f.db.sqlite.query('SELECT count(*) AS n FROM usuarios').get()).toEqual({ n: 1 });
    expect(f.db.sqlite.query('SELECT count(*) AS n FROM usuario_rol').get()).toEqual({ n: 1 });
  } finally { f.close(); }
});

test('sesiones independientes, revocación inmediata e inactividad', async () => {
  let time = 0;
  const f = fixture(() => time);
  try {
    value(f.auth.empresaConfigurar(company));
    const id = value(await f.auth.adminCrear(admin));
    const a = value(await f.auth.login(credentials, 'ip')).token;
    const b = value(await f.auth.login(credentials, 'ip')).token;
    expect(value(f.auth.sesionActual(b)).permisos.length).toBeGreaterThan(0);
    value(f.auth.logout(a));
    expect(f.auth.sesionActual(a).ok).toBe(false);
    f.db.sqlite.run('DELETE FROM usuario_rol WHERE usuario_id = ' + id);
    expect(value(f.auth.sesionActual(b)).permisos).toEqual([]);
    expect(value(f.auth.sesionActual(b)).roles).toEqual([]);
    f.db.sqlite.run('UPDATE usuarios SET activo = 0 WHERE id = ' + id);
    expect(f.auth.sesionActual(b).ok).toBe(false);
    f.db.sqlite.run('UPDATE usuarios SET activo = 1 WHERE id = ' + id);
    expect(f.auth.sesionActual(b).ok).toBe(false);
    const c = value(await f.auth.login(credentials, 'ip')).token;
    time += 30 * 60 * 1000;
    expect(f.auth.sesionActual(c).ok).toBe(false);
    const d = value(await f.auth.login(credentials, 'ip')).token;
    for (let i = 0; i < 16; i++) { time += 29 * 60 * 1000; expect(f.auth.sesionActual(d).ok).toBe(true); }
    time += 16 * 60 * 1000;
    expect(f.auth.sesionActual(d).ok).toBe(false);
  } finally { f.close(); }
});

test('cinco errores bloquean por usuario e IP y el éxito reinicia el contador', async () => {
  let time = 0;
  const f = fixture(() => time);
  try {
    value(f.auth.empresaConfigurar(company));
    value(await f.auth.adminCrear(admin));
    const wrong = { ...credentials, clave: 'incorrecta-12345' };
    for (let i = 0; i < 4; i++) expect((await f.auth.login(wrong, 'a')).ok).toBe(false);
    value(await f.auth.login(credentials, 'a'));
    for (let i = 0; i < 5; i++) expect((await f.auth.login(wrong, 'a')).ok).toBe(false);
    const blocked = await f.auth.login(credentials, 'a');
    expect(blocked.ok ? '' : blocked.error.codigo).toBe('LIMITE_INTENTOS');
    expect((await f.auth.login(credentials, 'b')).ok).toBe(true);
    time += 300000;
    expect((await f.auth.login(credentials, 'a')).ok).toBe(true);
  } finally { f.close(); }
});

test('intentos concurrentes respetan el bloqueo antes de entregar una sesión', async () => {
  let time = 0;
  const f = fixture(() => time);
  try {
    value(f.auth.empresaConfigurar(company));
    value(await f.auth.adminCrear(admin));
    const wrong = { usuario: 'ADMIN', clave: 'incorrecta-12345' };
    const results = await Promise.all([
      ...Array.from({ length: 6 }, () => f.auth.login(wrong, 'a')),
      f.auth.login(credentials, 'a'),
    ]);
    expect(results.map((result) => result.ok ? 'SESION' : result.error.codigo)).toEqual([
      'AUTENTICACION', 'AUTENTICACION', 'AUTENTICACION', 'AUTENTICACION', 'AUTENTICACION',
      'LIMITE_INTENTOS', 'LIMITE_INTENTOS',
    ]);
    time += 300000;
    expect((await f.auth.login(credentials, 'a')).ok).toBe(true);
  } finally { f.close(); }
});

test('auditoría fallida revierte bootstrap y no filtra detalles ni deja sesión utilizable', async () => {
  const f = fixture();
  try {
    value(f.auth.empresaConfigurar(company));
    f.db.sqlite.run("CREATE TRIGGER fail_audit BEFORE INSERT ON bitacora BEGIN SELECT RAISE(ABORT, 'secreto-sql'); END");
    const failed = await f.auth.adminCrear(admin);
    expect(failed.ok ? '' : failed.error.codigo).toBe('ERROR_INTERNO');
    expect(JSON.stringify(failed)).not.toContain('secreto');
    expect(f.db.sqlite.query('SELECT count(*) AS n FROM usuarios').get()).toEqual({ n: 0 });
    expect(f.db.sqlite.query('SELECT count(*) AS n FROM usuario_rol').get()).toEqual({ n: 0 });
    f.db.sqlite.run('DROP TRIGGER fail_audit');
    value(await f.auth.adminCrear(admin));
    const token = value(await f.auth.login(credentials, 'ip')).token;
    f.db.sqlite.run("CREATE TRIGGER fail_audit BEFORE INSERT ON bitacora BEGIN SELECT RAISE(ABORT, 'secreto-sql'); END");
    expect((await f.auth.login(credentials, 'ip')).ok).toBe(false);
    const logout = f.auth.logout(token);
    expect(logout.ok ? '' : logout.error.codigo).toBe('ERROR_INTERNO');
    expect(f.auth.sesionActual(token).ok).toBe(false);
  } finally { f.close(); }
});
