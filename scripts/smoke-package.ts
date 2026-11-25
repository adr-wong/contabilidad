import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Database } from 'bun:sqlite';
const exe = resolve('build/altamira.exe');
const dir = mkdtempSync(join(tmpdir(), 'altamira smoke '));
const dbPath = join(dir, 'datos con espacios.db');
let child: ReturnType<typeof Bun.spawn> | undefined;
async function start() {
  child = Bun.spawn([exe, '--db', dbPath, '--port', '0'], { cwd: dir, stdout: 'pipe', stderr: 'inherit' });
  const reader = (child.stdout as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  const deadline = Date.now() + 10000;
  let output = '';
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error(`Arranque agotó tiempo: ${output.trim()}`);
    const result = await Promise.race([reader.read(), Bun.sleep(remaining).then(() => null)]);
    if (result === null) throw new Error(`Arranque agotó tiempo: ${output.trim()}`);
    if (result.done) throw new Error(`El proceso terminó antes de anunciar la URL: ${output.trim()}`);
    output += decoder.decode(result.value, { stream: true });
    const url = output.split(/\r?\n/).map((line) => line.trim()).find((line) => /^http:\/\/127\.0\.0\.1:\d+$/.test(line));
    if (url) { reader.releaseLock(); return url; }
  }
}
async function stop() { if (child) { child.kill(); await child.exited; child = undefined; } }
try {
  let url = await start();
  let response = await fetch(`${url}/api/v1/sistema`);
  if (!response.ok || !(await response.json() as { ok: boolean }).ok) throw new Error('API falló');
  response = await fetch(url); const html = await response.text();
  const asset = html.match(/src="([^"]+\.js)"/)?.[1];
  if (!response.ok || !asset || !(await fetch(url + asset)).ok) throw new Error('Assets fallaron');
  await stop();
  const db = new Database(dbPath); db.run("INSERT INTO metadata VALUES ('smoke','persistente')"); db.close(true);
  url = await start(); if (!(await fetch(`${url}/api/v1/sistema`)).ok) throw new Error('Reinicio falló'); await stop();
  const reopened = new Database(dbPath); const row = reopened.query("SELECT value FROM metadata WHERE key='smoke'").get() as { value: string } | null; reopened.close(true);
  if (row?.value !== 'persistente') throw new Error('Persistencia falló');
  console.log('PASS: binario fuera del repo, DB con espacios, API, index, asset y persistencia tras reinicio');
} finally { await stop(); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
