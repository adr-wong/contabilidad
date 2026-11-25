import { and, eq } from 'drizzle-orm';
import type { openDatabase } from './database';
import { empresa, usuarios, roles, permisos, rolPermiso, usuarioRol, bitacora } from './schema';

export class SecurityConflict extends Error {}

export const PERMISOS_CANONICOS = ['catalogo.ver', 'catalogo.editar', 'asiento.ver', 'asiento.editar', 'asiento.registrar', 'asiento.revertir', 'periodo.ver', 'periodo.crear', 'periodo.abrir', 'periodo.cerrar', 'periodo.reabrir', 'captura.editar', 'reporte.ver', 'benchmark.editar', 'exportar', 'respaldo.admin', 'usuario.admin', 'bitacora.ver'] as const;

export function createSecurityRepository(database: ReturnType<typeof openDatabase>) {
  const { sqlite, orm } = database;
  const immediate = <T>(fn: () => T): T => {
    sqlite.run('BEGIN IMMEDIATE');
    try { const result = fn(); sqlite.run('COMMIT'); return result; }
    catch (error) { sqlite.run('ROLLBACK'); throw error; }
  };
  const obtenerEmpresa = () => orm.select().from(empresa).get();
  const hayUsuarios = () => orm.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.empresaId, 1)).limit(1).get() !== undefined;
  const buscarUsuario = (usuario: string) => orm.select().from(usuarios).where(and(eq(usuarios.empresaId, 1), eq(usuarios.usuario, usuario.toLowerCase()))).get();
  const buscarUsuarioPorId = (id: number) => orm.select().from(usuarios).where(and(eq(usuarios.empresaId, 1), eq(usuarios.id, id))).get();
  const rolesDeUsuario = (usuarioId: number) => orm.select({ id: roles.id, nombre: roles.nombre, reservado: roles.reservado }).from(usuarioRol).innerJoin(roles, and(eq(usuarioRol.empresaId, roles.empresaId), eq(usuarioRol.rolId, roles.id))).where(and(eq(usuarioRol.empresaId, 1), eq(usuarioRol.usuarioId, usuarioId))).all();
  const permisosDeUsuario = (usuarioId: number) => orm.selectDistinct({ clave: permisos.clave }).from(usuarioRol).innerJoin(rolPermiso, and(eq(usuarioRol.empresaId, rolPermiso.empresaId), eq(usuarioRol.rolId, rolPermiso.rolId))).innerJoin(permisos, eq(rolPermiso.permisoClave, permisos.clave)).where(and(eq(usuarioRol.empresaId, 1), eq(usuarioRol.usuarioId, usuarioId))).all().map((p) => p.clave);
  const configurarEmpresa = (input: { nombre: string; moneda: 'USD'; ejercicioInicial: number }) => immediate(() => {
    if (obtenerEmpresa()) throw new SecurityConflict('Empresa ya configurada');
    const nombre = input.nombre.trim();
    if (!nombre || nombre.length > 150 || input.moneda !== 'USD' || !Number.isInteger(input.ejercicioInicial) || input.ejercicioInicial < 1900 || input.ejercicioInicial > 9999) throw new Error('Empresa inválida');
    orm.insert(empresa).values({ id: 1, nombre, moneda: input.moneda, ejercicioInicial: input.ejercicioInicial }).run();
    const role = orm.insert(roles).values({ empresaId: 1, nombre: 'admin', reservado: 1 }).returning().get();
    orm.insert(permisos).values(PERMISOS_CANONICOS.map((clave) => ({ clave }))).run();
    orm.insert(rolPermiso).values(PERMISOS_CANONICOS.map((permisoClave) => ({ empresaId: 1, rolId: role.id, permisoClave }))).run();
    return obtenerEmpresa()!;
  });
  const crearPrimerAdmin = (input: { usuario: string; hash: string }) => immediate(() => {
    if (!obtenerEmpresa() || orm.select().from(usuarios).get()) throw new SecurityConflict('Bootstrap no disponible');
    const nombre = input.usuario.toLowerCase();
    if (!/^[A-Za-z0-9._-]{3,50}$/.test(input.usuario) || !input.hash) throw new Error('Usuario inválido');
    const role = orm.select().from(roles).where(and(eq(roles.empresaId, 1), eq(roles.nombre, 'admin'), eq(roles.reservado, 1))).get();
    if (!role) throw new Error('Rol admin no disponible');
    const user = orm.insert(usuarios).values({ empresaId: 1, usuario: nombre, hash: input.hash }).returning().get();
    orm.insert(usuarioRol).values({ empresaId: 1, usuarioId: user.id, rolId: role.id }).run();
    orm.insert(bitacora).values({ empresaId: 1, usuarioId: user.id, accion: 'bootstrap_completado', tabla: 'usuarios', registroId: user.id, datos: '{}', creadoEn: new Date().toISOString() }).run();
    return user.id;
  });
  const registrarSesion = (usuarioId: number, accion: 'login' | 'logout') => immediate(() => {
    if (!buscarUsuarioPorId(usuarioId) || (accion !== 'login' && accion !== 'logout')) throw new Error('Evento inválido');
    orm.insert(bitacora).values({ empresaId: 1, usuarioId, accion, tabla: 'usuarios', registroId: usuarioId, datos: '{}', creadoEn: new Date().toISOString() }).run();
  });
  return { obtenerEmpresa, hayUsuarios, buscarUsuario, buscarUsuarioPorId, rolesDeUsuario, permisosDeUsuario, configurarEmpresa, crearPrimerAdmin, registrarSesion };
}
