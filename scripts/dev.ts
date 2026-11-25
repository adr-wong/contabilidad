export {};
const build = Bun.spawnSync(['bun', 'run', 'build'], { stdout: 'inherit', stderr: 'inherit' });
if (build.exitCode !== 0) process.exit(build.exitCode);
const server = Bun.spawn(['bun', 'run', 'src/server/index.ts'], { stdout: 'inherit', stderr: 'inherit', env: { ...process.env, ALTAMIRA_DEV_ORIGIN: 'http://127.0.0.1:5173' } });
const vite = Bun.spawn(['bunx', 'vite', '--host', '127.0.0.1'], { stdout: 'inherit', stderr: 'inherit' });
const stop = () => { server.kill(); vite.kill(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
await Promise.race([server.exited, vite.exited]); stop(); await Promise.all([server.exited, vite.exited]);
