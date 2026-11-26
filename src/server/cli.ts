import { homedir } from 'node:os';
import { join } from 'node:path';

export const USAGE = 'Uso: [--db <ruta>] [--port <puerto>] | seed-altamira --db <ruta>';
export type CliOptions = { dbPath: string; port: number; command?: 'seed-altamira' };

export function parseArgs(args: readonly string[]): CliOptions {
  let dbPath = join(homedir(), '.altamira', 'altamira.db'); let port = 3210;
  let command: CliOptions['command'];
  let index = 0;
  if (args[0] === 'seed-altamira') { command = 'seed-altamira'; index = 1; }
  for (; index < args.length; index += 2) {
    const option = args[index]; const value = args[index + 1];
    if ((option !== '--db' && option !== '--port') || value === undefined || value.length === 0 || value.startsWith('--')) throw new Error(USAGE);
    if (option === '--db') dbPath = value;
    else {
      port = Number(value);
      if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Puerto inválido');
    }
  }
  if (command && (args.length < 3 || args.includes('--port'))) throw new Error(USAGE);
  return { dbPath, port, ...(command ? { command } : {}) };
}
