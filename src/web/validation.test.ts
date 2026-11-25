import { describe, expect, test } from 'bun:test';
import { validarAdmin, validarEmpresa } from './validation';

describe('validación de formularios', () => {
  test('rechaza empresa sin nombre y ejercicio fuera de rango', () => {
    expect(validarEmpresa('  ', '1899')).toEqual({ nombre: 'Indica el nombre de la empresa.', ejercicioInicial: 'Indica un año entre 1900 y 9999.' });
  });
  test('comprueba usuario, longitud y confirmación de clave', () => {
    expect(validarAdmin('á', 'corta', 'otra')).toEqual({ usuario: 'Usa entre 3 y 50 letras ASCII, números, puntos, guiones o guiones bajos.', clave: 'La contraseña debe tener entre 12 y 128 caracteres.', confirmacion: 'Las contraseñas no coinciden.' });
    expect(validarAdmin('admin', 'contraseña-segura', 'contraseña-segura')).toEqual({});
  });
});
