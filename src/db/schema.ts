import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, unique, primaryKey, foreignKey, check } from 'drizzle-orm/sqlite-core';
import { CLASIFICACIONES } from '../shared/catalog-contracts';
export const metadata = sqliteTable('metadata', { key: text('key').primaryKey().notNull(), value: text('value').notNull() });

export const empresa = sqliteTable('empresa', {
  id: integer('id').primaryKey(), nombre: text('nombre').notNull(), moneda: text('moneda').notNull(),
  ejercicioInicial: integer('ejercicio_inicial').notNull(), revisionLibro: integer('revision_libro').notNull().default(0),
}, (t) => [check('empresa_id', sql`${t.id} = 1`), check('empresa_nombre', sql`length(trim(${t.nombre})) BETWEEN 1 AND 150 AND ${t.nombre} = trim(${t.nombre})`), check('empresa_moneda', sql`${t.moneda} = 'USD'`), check('empresa_ejercicio', sql`${t.ejercicioInicial} BETWEEN 1900 AND 9999`), check('empresa_revision', sql`${t.revisionLibro} >= 0`)]);
export const usuarios = sqliteTable('usuarios', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull().references(() => empresa.id), usuario: text('usuario').notNull(), hash: text('hash').notNull(), activo: integer('activo').notNull().default(1),
}, (t) => [unique('usuarios_empresa_id').on(t.empresaId, t.id), unique('usuarios_empresa_usuario').on(t.empresaId, t.usuario), check('usuario_forma', sql`length(${t.usuario}) BETWEEN 3 AND 50 AND ${t.usuario} = lower(${t.usuario}) AND ${t.usuario} NOT GLOB '*[^a-z0-9._-]*'`), check('usuario_activo', sql`${t.activo} IN (0,1)`)]);
export const roles = sqliteTable('roles', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull().references(() => empresa.id), nombre: text('nombre').notNull(), reservado: integer('reservado').notNull().default(0),
}, (t) => [unique('roles_empresa_id').on(t.empresaId, t.id), unique('roles_empresa_nombre').on(t.empresaId, t.nombre), check('rol_reservado', sql`${t.reservado} IN (0,1)`)]);
export const permisos = sqliteTable('permisos', { clave: text('clave').primaryKey().notNull() });
export const rolPermiso = sqliteTable('rol_permiso', {
  empresaId: integer('empresa_id').notNull(), rolId: integer('rol_id').notNull(), permisoClave: text('permiso_clave').notNull().references(() => permisos.clave),
}, (t) => [primaryKey({ columns: [t.empresaId, t.rolId, t.permisoClave] }), foreignKey({ columns: [t.empresaId, t.rolId], foreignColumns: [roles.empresaId, roles.id] })]);
export const usuarioRol = sqliteTable('usuario_rol', {
  empresaId: integer('empresa_id').notNull(), usuarioId: integer('usuario_id').notNull(), rolId: integer('rol_id').notNull(),
}, (t) => [primaryKey({ columns: [t.empresaId, t.usuarioId, t.rolId] }), foreignKey({ columns: [t.empresaId, t.usuarioId], foreignColumns: [usuarios.empresaId, usuarios.id] }), foreignKey({ columns: [t.empresaId, t.rolId], foreignColumns: [roles.empresaId, roles.id] })]);
export const bitacora = sqliteTable('bitacora', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull(), usuarioId: integer('usuario_id').notNull(), accion: text('accion').notNull(), tabla: text('tabla').notNull(), registroId: integer('registro_id'), datos: text('datos').notNull(), creadoEn: text('creado_en').notNull(),
}, (t) => [foreignKey({ columns: [t.empresaId, t.usuarioId], foreignColumns: [usuarios.empresaId, usuarios.id] }), check('bitacora_json', sql`json_valid(${t.datos}) AND json_type(${t.datos}) = 'object'`)]);

const patrones = Object.entries(CLASIFICACIONES).flatMap(([rubro, metadata]) => metadata.patrones.map(p => `(rubro = '${rubro}' AND tipo = '${p.tipo}' AND naturaleza = '${p.naturaleza}' AND circulante IS ${p.circulante === null ? 'NULL' : `'${p.circulante}'`} AND contra = ${Number(p.contra)})`)).join(' OR ');
export const catalogoCuentas = sqliteTable('catalogo_cuentas', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull().references(() => empresa.id),
  codigo: text('codigo').notNull(), nombre: text('nombre').notNull(), tipo: text('tipo').notNull(),
  naturaleza: text('naturaleza').notNull(), padreId: integer('padre_id'), circulante: text('circulante'), rubro: text('rubro'), contra: integer('contra').notNull(),
}, t => [
  unique('catalogo_empresa_id').on(t.empresaId, t.id), unique('catalogo_empresa_codigo').on(t.empresaId, t.codigo),
  foreignKey({ columns: [t.empresaId, t.padreId], foreignColumns: [t.empresaId, t.id] }),
  check('catalogo_id', sql`${t.id} BETWEEN 1 AND 9007199254740991`),
  check('catalogo_codigo', sql`length(${t.codigo}) = 7 AND ${t.codigo} GLOB '[1-6]*' AND ${t.codigo} NOT GLOB '*[^0-9A-F]*'`),
  check('catalogo_nombre', sql`length(trim(${t.nombre})) BETWEEN 1 AND 150 AND ${t.nombre} = trim(${t.nombre})`),
  check('catalogo_tipo', sql`(${t.tipo} = 'A' AND substr(${t.codigo},1,1) = '1') OR (${t.tipo} = 'P' AND substr(${t.codigo},1,1) = '2') OR (${t.tipo} = 'C' AND substr(${t.codigo},1,1) = '3') OR (${t.tipo} = 'I' AND substr(${t.codigo},1,1) = '4') OR (${t.tipo} = 'K' AND substr(${t.codigo},1,1) = '5') OR (${t.tipo} = 'G' AND substr(${t.codigo},1,1) = '6')`),
  check('catalogo_forma', sql`${t.naturaleza} IN ('D','A') AND (${t.circulante} IS NULL OR ${t.circulante} IN ('corriente','no_corriente')) AND ${t.contra} IN (0,1)`),
  check('catalogo_clasificacion', sql.raw(`rubro IS NULL OR COALESCE((${patrones}), 0)`)),
]);

export const altamiraMapeo = sqliteTable('altamira_mapeo', {
  empresaId: integer('empresa_id').notNull(), ejercicio: integer('ejercicio').notNull(), filaFuente: text('fila_fuente').notNull(),
  cuentaId: integer('cuenta_id').notNull(), detalleFuente: text('detalle_fuente').notNull(),
}, t => [primaryKey({ columns: [t.empresaId, t.ejercicio, t.filaFuente] }), foreignKey({ columns: [t.empresaId, t.cuentaId], foreignColumns: [catalogoCuentas.empresaId, catalogoCuentas.id] })]);

export const periodos = sqliteTable('periodos', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull(), ejercicio: integer('ejercicio').notNull(),
  fechaIni: text('fecha_ini').notNull(), fechaFin: text('fecha_fin').notNull(), estado: text('estado').notNull().default('abierto'), cierreActivoId: integer('cierre_activo_id'),
}, t => [unique('periodo_empresa_id').on(t.empresaId, t.id), foreignKey({ columns: [t.empresaId], foreignColumns: [empresa.id] }), check('periodo_ejercicio', sql`${t.ejercicio} BETWEEN 1900 AND 9999`), check('periodo_fechas', sql`date(${t.fechaIni}) IS NOT NULL AND date(${t.fechaIni})=${t.fechaIni} AND date(${t.fechaFin}) IS NOT NULL AND date(${t.fechaFin})=${t.fechaFin} AND ${t.fechaIni}<=${t.fechaFin} AND CAST(substr(${t.fechaIni},1,4) AS INTEGER)=${t.ejercicio} AND CAST(substr(${t.fechaFin},1,4) AS INTEGER)=${t.ejercicio}`), check('periodo_estado', sql`${t.estado} IN ('abierto','cerrado','referencia')`)]);

export const asientos = sqliteTable('asientos', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull(), periodoId: integer('periodo_id').notNull(), fecha: text('fecha').notNull(),
  tipo: text('tipo').notNull().default('normal'), estado: text('estado').notNull().default('borrador'), numero: integer('numero'), descripcion: text('descripcion').notNull(),
  usuarioId: integer('usuario_id').notNull(), revierteId: integer('revierte_id'),
}, t => [unique('asiento_empresa_id').on(t.empresaId, t.id), foreignKey({ columns: [t.empresaId, t.periodoId], foreignColumns: [periodos.empresaId, periodos.id] }), foreignKey({ columns: [t.empresaId, t.usuarioId], foreignColumns: [usuarios.empresaId, usuarios.id] }), foreignKey({ columns: [t.empresaId, t.revierteId], foreignColumns: [t.empresaId, t.id] }), check('asiento_estado', sql`${t.estado} IN ('borrador','registrado')`), check('asiento_tipo', sql`${t.tipo} IN ('normal','apertura','cierre','reversion')`), check('asiento_numero', sql`(${t.estado}='borrador' AND ${t.numero} IS NULL) OR (${t.estado}='registrado' AND ${t.numero} BETWEEN 1 AND 9007199254740991)`), check('asiento_descripcion', sql`length(trim(${t.descripcion})) BETWEEN 1 AND 500 AND ${t.descripcion}=trim(${t.descripcion})`), check('asiento_fecha', sql`date(${t.fecha}) IS NOT NULL AND date(${t.fecha})=${t.fecha}`)]);

export const lineasAsiento = sqliteTable('lineas_asiento', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull(), asientoId: integer('asiento_id').notNull(), cuentaId: integer('cuenta_id').notNull(),
  debito: integer('debito').notNull(), credito: integer('credito').notNull(), descripcion: text('descripcion'),
}, t => [foreignKey({ columns: [t.empresaId, t.asientoId], foreignColumns: [asientos.empresaId, asientos.id] }), foreignKey({ columns: [t.empresaId, t.cuentaId], foreignColumns: [catalogoCuentas.empresaId, catalogoCuentas.id] }), check('linea_id', sql`${t.id} BETWEEN 1 AND 9007199254740991`), check('linea_monto', sql`${t.debito} BETWEEN 0 AND 9007199254740991 AND ${t.credito} BETWEEN 0 AND 9007199254740991 AND ((${t.debito}>0 AND ${t.credito}=0) OR (${t.credito}>0 AND ${t.debito}=0))`), check('linea_descripcion', sql`${t.descripcion} IS NULL OR length(${t.descripcion})<=500`)]);

export const saldosIniciales = sqliteTable('saldos_iniciales', {
  id: integer('id').primaryKey(), empresaId: integer('empresa_id').notNull(), periodoId: integer('periodo_id').notNull(), cuentaId: integer('cuenta_id').notNull(),
  debito: integer('debito').notNull().default(0), credito: integer('credito').notNull().default(0),
}, t => [unique('saldo_inicial_empresa_id').on(t.empresaId,t.id), unique('saldo_inicial_unico').on(t.empresaId,t.periodoId,t.cuentaId), foreignKey({columns:[t.empresaId,t.periodoId],foreignColumns:[periodos.empresaId,periodos.id]}), foreignKey({columns:[t.empresaId,t.cuentaId],foreignColumns:[catalogoCuentas.empresaId,catalogoCuentas.id]}), check('saldo_inicial_monto',sql`${t.debito} BETWEEN 0 AND 9007199254740991 AND ${t.credito} BETWEEN 0 AND 9007199254740991 AND (${t.debito}=0 OR ${t.credito}=0)`)]);
