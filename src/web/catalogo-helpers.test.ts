import { expect, test } from 'bun:test';
import { queryCuentas, cambiosCuenta, proponerRubro, reconciliarBloqueoCatalogo } from './catalogo-helpers';

test('query conserva búsqueda literal y paginación explícita', () => {
  expect(queryCuentas({ texto: 'a%_ b', tipo: 'A', limite: 50, offset: 100 })).toBe('texto=a%25_+b&tipo=A&limite=50&offset=100');
});

test('patch no envía código ni padre', () => {
  expect(cambiosCuenta({ codigo: '1000000', nombre: 'Caja', tipo: 'A', naturaleza: 'D', padreId: 3, circulante: 'corriente', rubro: 'efectivo', contra: false })).toEqual({ nombre: 'Caja', tipo: 'A', naturaleza: 'D', circulante: 'corriente', rubro: 'efectivo', contra: false });
});

test('propuesta de ventas permite devolución y dividendos no es contra', () => {
  expect(proponerRubro('ventas', 1)).toEqual({ tipo: 'I', naturaleza: 'D', circulante: null, contra: true });
  expect(proponerRubro('dividendos', 0)).toEqual({ tipo: 'C', naturaleza: 'D', circulante: null, contra: false });
});

test('reconcilia bloqueo de escritura solo con permisos verificados de la sesión', () => {
  expect(reconciliarBloqueoCatalogo(true, ['catalogo.ver', 'catalogo.editar'])).toBe(false);
  expect(reconciliarBloqueoCatalogo(true, ['catalogo.ver'])).toBe(true);
  expect(reconciliarBloqueoCatalogo(true, [])).toBe(true);
  expect(reconciliarBloqueoCatalogo(false, ['catalogo.editar'])).toBe(false);
});
