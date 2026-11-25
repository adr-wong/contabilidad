import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const build = Bun.spawnSync(['bunx', 'vite', 'build'], { stdout: 'inherit', stderr: 'inherit' });
if (build.exitCode !== 0) process.exit(build.exitCode);
const assets: Record<string, { body: string; type: string }> = {};
function visit(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) visit(path);
    else { const name = '/' + relative('dist', path).replaceAll('\\', '/'); const type = name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.js') ? 'text/javascript; charset=utf-8' : name.endsWith('.css') ? 'text/css; charset=utf-8' : 'application/octet-stream'; assets[name] = { body: readFileSync(path).toString('base64'), type }; }
  }
}
visit('dist'); writeFileSync('src/server/assets.ts', `// Generado por scripts/build.ts; no editar.\nexport const assets: Record<string, { body: string; type: string }> = ${JSON.stringify(assets)};\n`);
