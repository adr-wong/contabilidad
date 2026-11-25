import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, unique, primaryKey, foreignKey, check } from 'drizzle-orm/sqlite-core';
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
