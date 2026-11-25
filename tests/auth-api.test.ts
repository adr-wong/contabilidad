import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createSecurityRepository } from '../src/db/security-repository';
import { createAuthService } from '../src/core/auth';
import { createApp } from '../src/server/app';

const company = { nombre: 'Empresa', moneda: 'USD', ejercicioInicial: 2026 };
const admin = { usuario: 'admin', clave: 'clave-segura-123', roles: [] };
const credentials = { usuario: admin.usuario, clave: admin.clave };
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'auth-http-'));
  const db = openDatabase(join(dir, 'data.db'));
  const app = createApp({ port: 3210, schemaVersion: db.schemaVersion, auth: createAuthService(createSecurityRepository(db)) });
  const request = (path: string, options: RequestInit = {}, ip?: string) => app(new Request(`http://127.0.0.1:3210/api/v1${path}`, options), ip);
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) => request(path, { method: 'POST', headers: { origin: 'http://127.0.0.1:3210', 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { db, request, post, close: () => { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('bootstrap, cookie de sesión, empresa y cierre individual', async () => {
  const f = fixture();
  try {
    expect(await (await f.request('/arranque')).json()).toEqual({ ok: true, valor: { necesitaEmpresa: true, necesitaAdmin: true } });
    expect((await f.post('/arranque/empresa', company)).status).toBe(201);
    const results = await Promise.all([f.post('/arranque/admin', admin), f.post('/arranque/admin', admin)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await f.post('/arranque/empresa', company)).status).toBe(409);
    const login = await f.post('/sesion', credentials);
    expect(login.status).toBe(200);
    const cookie = login.headers.get('set-cookie')!;
    expect(cookie).toMatch(/^altamira_sesion=[a-f0-9]{64};/);
    expect(cookie).toContain('HttpOnly'); expect(cookie).toContain('SameSite=Strict'); expect(cookie).toContain('Path=/');
    expect(cookie).not.toContain('Secure'); expect(cookie).not.toContain('Max-Age');
    const body = await login.text(); expect(body).not.toContain(cookie.split('=')[1]!.split(';')[0]!); expect(body).not.toContain('token');
    const second = (await f.post('/sesion', credentials)).headers.get('set-cookie')!;
    const headers = { cookie: cookie.split(';')[0]! };
    expect((await f.request('/sesion', { headers })).status).toBe(200);
    const empresa = await f.request('/empresa', { headers });
    expect(empresa.headers.get('cache-control')).toBe('no-store');
    expect((await empresa.json()).valor.nombre).toBe('Empresa');
    const logout = await f.request('/sesion', { method: 'DELETE', headers: { ...headers, origin: 'http://127.0.0.1:3210' } });
    expect(logout.status).toBe(200); expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
    expect((await f.request('/sesion', { headers })).status).toBe(401);
    expect((await f.request('/sesion', { headers: { cookie: second.split(';')[0]! } })).status).toBe(200);
  } finally { f.close(); }
});

test('valida transporte y cuerpos antes de mutar datos', async () => {
  const f = fixture();
  try {
    const headers = { origin: 'http://127.0.0.1:3210', 'content-type': 'application/json' };
    for (const body of ['{', JSON.stringify({ ...company, extra: true }), JSON.stringify({ ...company, nombre: 'á'.repeat(9000) })]) {
      expect((await f.request('/arranque/empresa', { method: 'POST', headers, body })).status).toBe(400);
    }
    const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(10000)); controller.enqueue(new Uint8Array(7000)); controller.close(); } });
    expect((await f.request('/arranque/empresa', { method: 'POST', headers, body: stream })).status).toBe(400);
    expect((await f.post('/arranque/empresa', company, { origin: 'http://evil.test' })).status).toBe(403);
    expect((await f.post('/arranque/empresa', company, { host: 'evil.test' })).status).toBe(403);
    expect((await f.post('/arranque/empresa', company, { 'content-type': 'text/plain' })).status).toBe(400);
    expect(await (await f.request('/arranque')).json()).toEqual({ ok: true, valor: { necesitaEmpresa: true, necesitaAdmin: true } });
    expect((await f.request('/sesion', { headers: { cookie: 'altamira_sesion=%zz' } })).status).toBe(401);
    expect((await f.request('/desconocida')).status).toBe(404);
  } finally { f.close(); }
});

test('IP explícita determina el límite y los encabezados reenviados no lo alteran', async () => {
  const f = fixture();
  try {
    await f.post('/arranque/empresa', company); await f.post('/arranque/admin', admin);
    const send = (ip: string, forwarded: string, clave: string) => f.request('/sesion', { method: 'POST', headers: { origin: 'http://127.0.0.1:3210', 'content-type': 'application/json', 'x-forwarded-for': forwarded }, body: JSON.stringify({ usuario: 'admin', clave }) }, ip);
    for (let i = 0; i < 5; i++) expect((await send('ip-a', `fake-${i}`, 'incorrecta-12345')).status).toBe(401);
    expect((await send('ip-a', 'new-fake', credentials.clave)).status).toBe(429);
    expect((await send('ip-b', 'fake-0', credentials.clave)).status).toBe(200);
  } finally { f.close(); }
});

test('Origin de desarrollo explícito y excepción asíncrona neutral', async () => {
  const f = fixture();
  try {
    const auth = createAuthService(createSecurityRepository(f.db));
    const app = createApp({ port: 3210, schemaVersion: 2, developmentOrigin: 'http://127.0.0.1:5173', auth: { ...auth, adminCrear: async () => { throw new Error('SQL secreto'); } } });
    const request = (origin: string) => app(new Request('http://127.0.0.1:3210/api/v1/arranque/admin', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(admin) }));
    expect((await request('http://127.0.0.1:5174')).status).toBe(403);
    const response = await request('http://127.0.0.1:5173');
    expect(response.status).toBe(500); expect(await response.text()).not.toContain('SQL');
  } finally { f.close(); }
});
