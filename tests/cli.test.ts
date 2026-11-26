import { test, expect } from 'bun:test';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs, USAGE } from '../src/server/cli';

test('CLI rechaza opciones incompletas o con valor de opción y acepta un par válido', () => {
  expect(parseArgs([])).toEqual({ dbPath: join(homedir(), '.altamira', 'altamira.db'), port: 3210 });
  expect(parseArgs(['--db', 'datos con espacios.db', '--port', '0'])).toEqual({ dbPath: 'datos con espacios.db', port: 0 });

  for (const args of [
    ['--db'],
    ['--port'],
    ['--db', ''],
    ['--db', '--port', '3210'],
    ['--port', '--db', 'datos.db'],
    ['--db', 'datos.db', '--port'],
    ['--extra', 'valor'],
  ]) {
    expect(() => parseArgs(args)).toThrow(USAGE);
  }

  for (const value of ['abc', '-1', '65536', '1.5']) {
    expect(() => parseArgs(['--port', value])).toThrow('Puerto inválido');
  }
});

test('CLI acepta el comando explícito seed-altamira combinado con una base seleccionada', () => {
  expect(parseArgs(['seed-altamira', '--db', 'datos.sqlite'])).toEqual({ dbPath: 'datos.sqlite', port: 3210, command: 'seed-altamira' });
  expect(() => parseArgs(['seed-altamira', '--port', '3210'])).toThrow(USAGE);
  expect(() => parseArgs(['--db', 'datos.sqlite', 'seed-altamira'])).toThrow(USAGE);
});
