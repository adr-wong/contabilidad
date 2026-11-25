import { mkdirSync } from 'node:fs';
let run = Bun.spawnSync(['bun', 'run', 'build'], { stdout: 'inherit', stderr: 'inherit' });
if (run.exitCode !== 0) process.exit(run.exitCode);
mkdirSync('build', { recursive: true });
run = Bun.spawnSync(['bun', 'build', '--compile', 'src/server/index.ts', '--outfile', 'build/altamira.exe'], { stdout: 'inherit', stderr: 'inherit' });
process.exit(run.exitCode);
