import { test, expect } from 'bun:test';
import { createApp } from '../src/server/app';
import { sistemaSchema } from '../src/shared/contracts';

test('sistema válido, rutas API y assets desconocidas devuelven 404 JSON sin HTML', async () => {
  const app = createApp({ port: 3210, schemaVersion: 1 });
  const request = (path: string) => app(new Request(`http://127.0.0.1:3210${path}`));
  const result = await request('/api/v1/sistema');
  expect(sistemaSchema.safeParse(await result.json()).success).toBe(true);
  for (const path of ['/api/v1/desconocida', '/assets/missing.js', '/%2e%2e/secret.txt']) {
    const response = await request(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toContain('application/json');
    const body = await response.text();
    expect(body).not.toMatch(/<html/i);
    expect(JSON.parse(body)).toEqual({ ok: false, error: { codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado' } });
  }
});

test('rechaza Host u Origin ajenos y mutaciones sin Origin', async () => {
  const app = createApp({ port: 3210, schemaVersion: 1 });
  for (const headers of [{ host: 'evil.test' }, { origin: 'http://evil.test' }, { origin: 'http://127.0.0.1:9999' }]) {
    expect((await app(new Request('http://127.0.0.1:3210/api/v1/sistema', { headers }))).status).toBe(403);
  }
  expect((await app(new Request('http://127.0.0.1:3210/api/v1/sistema', { method: 'POST' }))).status).toBe(403);
});

test('errores no controlados devuelven 500 JSON neutral sin stack, SQL ni rutas', async () => {
  const broken = createApp({ port: 3210, schemaVersion: 1, get assets(): never { throw new Error('SELECT * FROM secreto en C:\\privado\\datos.db'); } });
  const response = await broken(new Request('http://127.0.0.1:3210/'));
  expect(response.status).toBe(500);
  expect(response.headers.get('content-type')).toContain('application/json');
  const body = await response.text();
  expect(body).not.toMatch(/<html/i);
  expect(body).not.toContain('SELECT');
  expect(body).not.toContain('privado');
  expect(body).not.toContain('Error:');
  expect(JSON.parse(body)).toEqual({ ok: false, error: { codigo: 'INTERNO', mensaje: 'Error interno' } });

  const app = createApp({ port: 3210, schemaVersion: 1 });
  expect((await app(new Request('http://127.0.0.1:3210/api/v1/sistema', { headers: { host: 'evil.test' } }))).status).toBe(403);
  expect((await app(new Request('http://127.0.0.1:3210/api/v1/desconocida'))).status).toBe(404);
});
