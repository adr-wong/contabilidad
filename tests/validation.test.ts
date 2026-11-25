import { test, expect } from 'bun:test';
import { fecha, centavos, id, rango } from '../src/shared/validation';

test('rechaza fechas inexistentes y centavos no enteros', () => {
  expect(fecha.safeParse('2025-02-30').success).toBe(false);
  expect(fecha.safeParse('2024-02-29').success).toBe(true);
  expect(centavos.safeParse(1.5).success).toBe(false);
  expect(centavos.safeParse(Number.MAX_SAFE_INTEGER + 1).success).toBe(false);
});

test('id acepta únicamente enteros seguros positivos', () => {
  for (const value of [1, Number.MAX_SAFE_INTEGER]) {
    expect(id.safeParse(value).success).toBe(true);
  }
  for (const value of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, '1', null]) {
    expect(id.safeParse(value).success).toBe(false);
  }
});

test('rango acepta fechas ordenadas inclusivas y rechaza formas inválidas', () => {
  expect(rango.safeParse({ desde: '2024-02-29', hasta: '2024-02-29' }).success).toBe(true);
  expect(rango.safeParse({ desde: '2024-02-28', hasta: '2024-02-29' }).success).toBe(true);
  for (const value of [
    { desde: '2024-03-01', hasta: '2024-02-29' },
    { desde: '2024-02-29', hasta: '2024-02-29', otro: true },
    { desde: '2024-02-29' },
    { desde: '2025-02-30', hasta: '2025-03-01' },
    { desde: '2024-2-09', hasta: '2024-03-01' },
  ]) {
    expect(rango.safeParse(value).success).toBe(false);
  }
});
