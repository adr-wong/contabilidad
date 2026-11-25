import { describe, expect, test } from 'bun:test';
import { restarCentavos, sumarCentavos } from '../src/core/money';

describe('sumarCentavos', () => {
  test('suma valores negativos y cero', () => {
    expect(sumarCentavos(-5, 2)).toEqual({ ok: true, valor: -3 });
    expect(sumarCentavos(0, 0)).toEqual({ ok: true, valor: 0 });
  });

  test('rechaza operandos que no sean enteros seguros', () => {
    for (const [a, b] of [[1.5, 2], [Number.NaN, 0], [Infinity, 0], [Number.MAX_SAFE_INTEGER + 1, 0]] as const) {
      expect(sumarCentavos(a, b)).toEqual({
        ok: false,
        error: { codigo: 'VALIDACION', mensaje: 'Importe inválido' },
      });
    }
  });

  test('acepta el límite seguro y detecta overflow', () => {
    expect(sumarCentavos(Number.MAX_SAFE_INTEGER, 0)).toEqual({
      ok: true,
      valor: Number.MAX_SAFE_INTEGER,
    });
    expect(sumarCentavos(Number.MAX_SAFE_INTEGER, 1)).toEqual({
      ok: false,
      error: { codigo: 'DESBORDAMIENTO', mensaje: 'Importe fuera de rango' },
    });
  });
});

describe('restarCentavos', () => {
  test('resta valores negativos y cero', () => {
    expect(restarCentavos(-5, -2)).toEqual({ ok: true, valor: -3 });
    expect(restarCentavos(0, 0)).toEqual({ ok: true, valor: 0 });
  });

  test('rechaza operandos que no sean enteros seguros', () => {
    for (const [a, b] of [[1, 1.5], [Number.NaN, 0], [0, -Infinity], [0, Number.MIN_SAFE_INTEGER - 1]] as const) {
      expect(restarCentavos(a, b)).toEqual({
        ok: false,
        error: { codigo: 'VALIDACION', mensaje: 'Importe inválido' },
      });
    }
  });

  test('acepta el límite seguro y detecta overflow', () => {
    expect(restarCentavos(Number.MIN_SAFE_INTEGER, 0)).toEqual({
      ok: true,
      valor: Number.MIN_SAFE_INTEGER,
    });
    expect(restarCentavos(Number.MIN_SAFE_INTEGER, 1)).toEqual({
      ok: false,
      error: { codigo: 'DESBORDAMIENTO', mensaje: 'Importe fuera de rango' },
    });
  });
});
