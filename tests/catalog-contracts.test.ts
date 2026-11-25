import { describe, expect, test } from 'bun:test';
import { CLASIFICACIONES, RUBROS, cuentaCambiosSchema, cuentaInSchema, codigoCuentaSchema } from '../src/shared/catalog-contracts';

const cuenta = (overrides: Record<string, unknown> = {}) => ({
  codigo: '1000000', nombre: 'Caja', tipo: 'A', naturaleza: 'D', padreId: null,
  circulante: 'corriente', rubro: 'efectivo', contra: false, ...overrides,
});

describe('contratos del catálogo', () => {
  test('valida código mayúsculo de siete caracteres y su tipo', () => {
    expect(codigoCuentaSchema.safeParse('1000000').success).toBe(true);
    expect(codigoCuentaSchema.safeParse('3D40000').success).toBe(true);
    for (const code of ['0000000', '7000000', '100000', '1000000G', '3d40000']) {
      expect(codigoCuentaSchema.safeParse(code).success).toBe(false);
    }
    expect(cuentaInSchema.safeParse(cuenta({ codigo: '3D40000' })).success).toBe(false);
  });

  test('expone los 32 rubros únicos con metadatos y patrones', () => {
    expect(RUBROS).toHaveLength(32);
    expect(new Set(RUBROS).size).toBe(32);
    expect(Object.keys(CLASIFICACIONES).sort()).toEqual([...RUBROS].sort());
    for (const metadata of Object.values(CLASIFICACIONES)) {
      expect(metadata.etiqueta.length).toBeGreaterThan(0);
      expect(metadata.efecto.length).toBeGreaterThan(0);
      expect(metadata.patrones.length).toBeGreaterThan(0);
    }
  });

  test('valida patrones de clasificación, incluyendo excepciones aprobadas', () => {
    expect(cuentaInSchema.safeParse(cuenta({ rubro: 'estimacion_incobrables', naturaleza: 'A', contra: true })).success).toBe(true);
    expect(cuentaInSchema.safeParse(cuenta({ rubro: 'estimacion_incobrables' })).success).toBe(false);
    expect(cuentaInSchema.safeParse(cuenta({ codigo: '4000000', tipo: 'I', rubro: 'ventas', naturaleza: 'A', contra: false, circulante: null })).success).toBe(true);
    expect(cuentaInSchema.safeParse(cuenta({ codigo: '4000000', tipo: 'I', rubro: 'ventas', naturaleza: 'D', contra: true, circulante: null })).success).toBe(true);
    expect(cuentaInSchema.safeParse(cuenta({ codigo: '6000000', rubro: null, tipo: 'G', naturaleza: 'A', contra: true })).success).toBe(true);
  });

  test('create cerrado y patch parcial no vacío sin código ni padre', () => {
    expect(cuentaInSchema.safeParse(cuenta({ saldo: 100 })).success).toBe(false);
    expect(cuentaInSchema.safeParse(cuenta({ tipo: 1 })).success).toBe(false);
    expect(cuentaCambiosSchema.safeParse({ nombre: 'Nueva caja' }).success).toBe(true);
    for (const patch of [{}, { codigo: '1000000' }, { padreId: null }, { otro: true }]) {
      expect(cuentaCambiosSchema.safeParse(patch).success).toBe(false);
    }
  });
});
