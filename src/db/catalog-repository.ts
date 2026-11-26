import { and, asc, eq, getTableColumns, isNull, sql, type SQL } from 'drizzle-orm';
import type { openDatabase } from './database';
import { altamiraMapeo, bitacora, catalogoCuentas, empresa, usuarios } from './schema';
import { cuentaCambiosSchema, cuentaInSchema, type CuentaCambios, type CuentaIn, type CuentaOut, type TipoCuenta } from '../shared/catalog-contracts';

export class CatalogError extends Error {
  constructor(public codigo: 'CODIGO_INVALIDO' | 'DUPLICADO' | 'CUENTA_INEXISTENTE' | 'VALIDACION' | 'DESBORDAMIENTO' | 'INMUTABLE' | 'CUENTA_USADA', mensaje: string, public campo?: string) { super(mensaje); }
}
export type CatalogFiltros = { tipo?: TipoCuenta; padreId?: number | null; texto?: string; soloImputables?: boolean; limite?: number; offset?: number };

export function createCatalogRepository(db: ReturnType<typeof openDatabase>) {
  const { orm, sqlite } = db;
  const child = sql`EXISTS (SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id = ${catalogoCuentas.empresaId} AND h.padre_id = ${catalogoCuentas.id})`;
  const rowToOut = (row: typeof catalogoCuentas.$inferSelect & { tieneHijos: boolean | number }): CuentaOut => ({
    id: row.id, codigo: row.codigo, nombre: row.nombre, tipo: row.tipo as CuentaIn['tipo'], naturaleza: row.naturaleza as CuentaIn['naturaleza'], padreId: row.padreId, circulante: row.circulante as CuentaIn['circulante'], rubro: row.rubro as CuentaIn['rubro'], contra: Boolean(row.contra), imputable: row.rubro !== null && !row.tieneHijos,
  });
  const select = () => orm.select({ ...getTableColumns(catalogoCuentas), tieneHijos: sql<number>`${child}` }).from(catalogoCuentas);
  const obtener = (id: number): CuentaOut | undefined => {
    const row = select().where(and(eq(catalogoCuentas.empresaId, 1), eq(catalogoCuentas.id, id))).get();
    return row ? rowToOut(row) : undefined;
  };
  const listar = (f: CatalogFiltros = {}): CuentaOut[] => {
    const limite = f.limite ?? 50, offset = f.offset ?? 0;
    if (!Number.isSafeInteger(limite) || limite < 1 || limite > 200 || !Number.isSafeInteger(offset) || offset < 0) throw new CatalogError('VALIDACION', 'Paginación inválida');
    const conditions: SQL[] = [eq(catalogoCuentas.empresaId, 1)];
    if (f.tipo !== undefined) conditions.push(eq(catalogoCuentas.tipo, f.tipo));
    if (f.padreId !== undefined) conditions.push(f.padreId === null ? isNull(catalogoCuentas.padreId) : eq(catalogoCuentas.padreId, f.padreId));
    if (f.texto !== undefined) conditions.push(sql`(instr(lower(${catalogoCuentas.codigo}), lower(${f.texto})) > 0 OR instr(lower(${catalogoCuentas.nombre}), lower(${f.texto})) > 0)`);
    if (f.soloImputables) conditions.push(sql`${catalogoCuentas.rubro} IS NOT NULL AND NOT ${child}`);
    return select().where(and(...conditions)).orderBy(asc(catalogoCuentas.codigo), asc(catalogoCuentas.id)).limit(limite).offset(offset).all().map(rowToOut);
  };
  const validate = (value: unknown): CuentaIn => {
    const parsed = cuentaInSchema.safeParse(value);
    if (!parsed.success) { const issue = parsed.error.issues[0]; throw new CatalogError(issue?.path[0] === 'codigo' ? 'CODIGO_INVALIDO' : 'VALIDACION', 'Cuenta inválida', String(issue?.path[0] ?? '')); }
    return parsed.data;
  };
  const immediate = <T>(fn: () => T): T => {
    sqlite.run('BEGIN IMMEDIATE');
    try { const value = fn(); sqlite.run('COMMIT'); return value; }
    catch (error) {
      sqlite.run('ROLLBACK');
      if (error instanceof CatalogError) throw error;
      const message = error instanceof Error ? error.message : '';
      if (message.includes('UNIQUE constraint failed: catalogo_cuentas.empresa_id, catalogo_cuentas.codigo')) throw new CatalogError('DUPLICADO', 'Código duplicado', 'codigo');
      if (message.includes('catalogo_orden')) throw new CatalogError('CODIGO_INVALIDO', 'Código fuera de orden', 'codigo');
      if (message.includes('catalogo_grupo')) throw new CatalogError('INMUTABLE', 'Clasificación inmutable', 'clasificacion');
      if (message.includes('catalogo_cuenta_usada_hija')) throw new CatalogError('CUENTA_USADA', 'Cuenta con movimientos o saldo inicial no puede tener hijas', 'padreId');
      if (message.includes('catalogo_cuenta_usada_clasificacion')) throw new CatalogError('CUENTA_USADA', 'Clasificación inmutable: cuenta con movimientos o saldo inicial', 'clasificacion');
      if (/catalogo_padre_invalido|catalogo_inmutable|CHECK constraint failed: catalogo_/.test(message)) throw new CatalogError('VALIDACION', 'Cuenta inválida');
      throw new Error('No se pudo guardar la cuenta');
    }
  };
  const audit = (id: number, actorId: number, antes: CuentaOut | null, despues: CuentaOut) => {
    const result = orm.update(empresa).set({ revisionLibro: sql`${empresa.revisionLibro} + 1` }).where(and(eq(empresa.id, 1), sql`${empresa.revisionLibro} < 9007199254740991`)).returning({ id: empresa.id }).get();
    if (!result) throw new CatalogError('DESBORDAMIENTO', 'Revisión no disponible');
    orm.insert(bitacora).values({ empresaId: 1, usuarioId: actorId, accion: antes ? 'catalogo_actualizar' : 'catalogo_crear', tabla: 'catalogo_cuentas', registroId: id, datos: JSON.stringify({ antes, despues }), creadoEn: new Date().toISOString() }).run();
  };
  const crear = (input: CuentaIn, actorId: number): CuentaOut => immediate(() => {
    const data = validate(input);
    const row = orm.insert(catalogoCuentas).values({ ...data, empresaId: 1, contra: Number(data.contra) }).returning().get();
    const result = obtener(row.id)!; audit(row.id, actorId, null, result); return result;
  });
  const actualizar = (id: number, cambios: CuentaCambios, actorId: number): CuentaOut => immediate(() => {
    const patch = cuentaCambiosSchema.safeParse(cambios);
    if (!patch.success) throw new CatalogError('VALIDACION', 'Cambios inválidos');
    const antes = obtener(id);
    if (!antes) throw new CatalogError('CUENTA_INEXISTENTE', 'Cuenta inexistente');
    if (!orm.select({ id: usuarios.id }).from(usuarios).where(and(eq(usuarios.empresaId, 1), eq(usuarios.id, actorId))).get()) throw new CatalogError('VALIDACION', 'Actor inválido');
    const { id: _id, imputable: _imputable, ...original } = antes;
    const data = validate({ ...original, ...patch.data });
    if (JSON.stringify(data) === JSON.stringify(original)) return antes;
    orm.update(catalogoCuentas).set({ ...data, contra: Number(data.contra) }).where(and(eq(catalogoCuentas.empresaId, 1), eq(catalogoCuentas.id, id))).run();
    const despues = obtener(id)!; audit(id, actorId, antes, despues); return despues;
  });
  const listarMapeo = (ejercicio: 2024 | 2025) => orm.select({ filaFuente:altamiraMapeo.filaFuente, ejercicio:altamiraMapeo.ejercicio, detalleFuente:altamiraMapeo.detalleFuente, cuentaId:altamiraMapeo.cuentaId, codigo:catalogoCuentas.codigo, nombre:catalogoCuentas.nombre, tipo:catalogoCuentas.tipo, naturaleza:catalogoCuentas.naturaleza, circulante:catalogoCuentas.circulante, rubro:catalogoCuentas.rubro, contra:catalogoCuentas.contra }).from(altamiraMapeo).innerJoin(catalogoCuentas, and(eq(altamiraMapeo.empresaId,catalogoCuentas.empresaId),eq(altamiraMapeo.cuentaId,catalogoCuentas.id))).where(and(eq(altamiraMapeo.empresaId,1),eq(altamiraMapeo.ejercicio,ejercicio))).orderBy(asc(altamiraMapeo.filaFuente)).all();
  const resolverFilaAltamira = (ejercicio: 2024 | 2025, filaFuente: string) => {
    const row = orm.select({ filaFuente:altamiraMapeo.filaFuente, ejercicio:altamiraMapeo.ejercicio, detalleFuente:altamiraMapeo.detalleFuente, cuentaId:altamiraMapeo.cuentaId, codigo:catalogoCuentas.codigo, nombre:catalogoCuentas.nombre, tipo:catalogoCuentas.tipo, naturaleza:catalogoCuentas.naturaleza, circulante:catalogoCuentas.circulante, rubro:catalogoCuentas.rubro, contra:catalogoCuentas.contra }).from(altamiraMapeo).innerJoin(catalogoCuentas, and(eq(altamiraMapeo.empresaId,catalogoCuentas.empresaId),eq(altamiraMapeo.cuentaId,catalogoCuentas.id))).where(and(eq(altamiraMapeo.empresaId,1),eq(altamiraMapeo.ejercicio,ejercicio),eq(altamiraMapeo.filaFuente,filaFuente))).get();
    if (!row) throw new CatalogError('VALIDACION', `Fila Altamira sin mapeo: ${ejercicio}/${filaFuente}`, 'filaFuente');
    return row;
  };
  return { listar, obtener, crear, actualizar, listarMapeo, resolverFilaAltamira };
}
