import { describe, expect, test } from 'bun:test';
import { formatearCentavosUSD, multiplicarCentavosPorTasa, restarCentavos, sumarCentavos, sumarCentavosMuchos } from '../src/core/money';

describe('formatearCentavosUSD', () => {
  test('muestra centavos como USD con exactamente dos decimales', () => {
    expect(formatearCentavosUSD(12345)).toBe('US$123.45');
    expect(formatearCentavosUSD(0)).toBe('US$0.00');
    expect(formatearCentavosUSD(-5)).toBe('-US$0.05');
  });

  test('rechaza valores que no son centavos enteros seguros', () => {
    for (const importe of [1.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => formatearCentavosUSD(importe)).toThrow(RangeError);
    }
  });
});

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

describe('sumarCentavosMuchos', () => {
  test('acumula con precisión entera y rechaza overflow sin pasar por un número impreciso', () => {
    expect(sumarCentavosMuchos([Number.MAX_SAFE_INTEGER, 1, -1])).toEqual({ ok: false, error: { codigo: 'DESBORDAMIENTO', mensaje: 'Importe fuera de rango' } });
    expect(sumarCentavosMuchos([Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER, 42])).toEqual({ ok: true, valor: 42 });
    expect(sumarCentavosMuchos([])).toEqual({ ok: true, valor: 0 });
  });

  test('rechaza un componente que no sea centavos enteros seguros', () => {
    expect(sumarCentavosMuchos([10, 1.5, 20])).toEqual({ ok: false, error: { codigo: 'VALIDACION', mensaje: 'Importe inválido' } });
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

describe('multiplicarCentavosPorTasa', () => {
  test('usa la representación decimal de tasas string y number', () => {
    for (const tasa of ['0.15', 0.15]) {
      expect(multiplicarCentavosPorTasa(10, tasa)).toEqual({ ok: true, valor: 2 });
    }
    expect(multiplicarCentavosPorTasa(10, '0.25')).toEqual({ ok: true, valor: 3 });
    expect(multiplicarCentavosPorTasa(-10, '0.15')).toEqual({ ok: true, valor: -2 });
    expect(multiplicarCentavosPorTasa(10, '0')).toEqual({ ok: true, valor: 0 });
    expect(multiplicarCentavosPorTasa(10, '1')).toEqual({ ok: true, valor: 10 });
  });

  test('acepta exponentes decimales generados por String(number)', () => {
    expect(multiplicarCentavosPorTasa(1, 1e-7)).toEqual({ ok: true, valor: 0 });
    expect(multiplicarCentavosPorTasa(1, '1e+2')).toEqual({ ok: true, valor: 100 });
    expect(multiplicarCentavosPorTasa(10, '1.5e-1')).toEqual({ ok: true, valor: 2 });
  });

  test('rechaza tasas malformadas y no finitas', () => {
    for (const tasa of ['abc', '', '  ', '1.2.3', '1e', 'NaN', 'Infinity', Number.NaN, Infinity, -Infinity]) {
      expect(multiplicarCentavosPorTasa(1, tasa)).toMatchObject({ ok: false, error: { codigo: 'VALIDACION' } });
    }
  });

  test('detecta overflow tras redondear', () => {
    expect(multiplicarCentavosPorTasa(Number.MAX_SAFE_INTEGER, '1')).toEqual({ ok: true, valor: Number.MAX_SAFE_INTEGER });
    expect(multiplicarCentavosPorTasa(Number.MAX_SAFE_INTEGER, '1.0000000000000002')).toMatchObject({ ok: false, error: { codigo: 'DESBORDAMIENTO' } });
  });

  test('redondea mitades alejándose de cero', () => {
    expect(multiplicarCentavosPorTasa(1, 0.5)).toEqual({ ok: true, valor: 1 });
    expect(multiplicarCentavosPorTasa(-1, 0.5)).toEqual({ ok: true, valor: -1 });
    expect(multiplicarCentavosPorTasa(3, -0.5)).toEqual({ ok: true, valor: -2 });
  });

  test('rechaza tasas no finitas y detecta overflow del resultado', () => {
    expect(multiplicarCentavosPorTasa(1, Number.NaN)).toMatchObject({ ok: false, error: { codigo: 'VALIDACION' } });
    expect(multiplicarCentavosPorTasa(Number.MAX_SAFE_INTEGER, 2)).toMatchObject({ ok: false, error: { codigo: 'DESBORDAMIENTO' } });
  });
});
