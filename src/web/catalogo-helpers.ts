import { CLASIFICACIONES, type CuentaIn, type Rubro, type TipoCuenta } from '../shared/catalog-contracts';

export type Filtros = { texto?: string; tipo?: TipoCuenta | ''; soloImputables?: boolean; limite: number; offset: number };
export function queryCuentas(filtros: Filtros): string {
  const q = new URLSearchParams();
  if (filtros.texto) q.set('texto', filtros.texto);
  if (filtros.tipo) q.set('tipo', filtros.tipo);
  if (filtros.soloImputables) q.set('soloImputables', 'true');
  q.set('limite', String(filtros.limite)); q.set('offset', String(filtros.offset));
  return q.toString();
}
export function cambiosCuenta({ codigo: _codigo, padreId: _padreId, ...cambios }: CuentaIn) { return cambios; }
export function proponerRubro(rubro: Rubro, indice: number) { return CLASIFICACIONES[rubro].patrones[indice] ?? CLASIFICACIONES[rubro].patrones[0]!; }

export function reconciliarBloqueoCatalogo(bloqueado: boolean, permisos: readonly string[]): boolean {
  return bloqueado && !permisos.includes('catalogo.editar');
}
