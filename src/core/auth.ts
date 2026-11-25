import type { z } from 'zod';
import { SecurityConflict, type createSecurityRepository } from '../db/security-repository';
import { adminInSchema, empresaInSchema, loginInSchema, type EmpresaOut, type Resultado, type Sesion } from '../shared/auth-contracts';
import { hashPassword, verifyPassword } from './password';
import { createSessions } from './sessions';

const ok = <T>(valor: T): Resultado<T> => ({ ok: true, valor });
const fail = (codigo: string, mensaje: string, campo?: string): Resultado<never> => ({ ok: false, error: { codigo, mensaje, ...(campo ? { campo } : {}) } });
const technical = () => fail('ERROR_INTERNO', 'No se pudo completar la operación');
const authError = () => fail('AUTENTICACION', 'Credenciales o sesión no válidas');
const conflict = () => fail('CONFLICTO', 'Operación no disponible');
const validation = (error: z.ZodError) => fail('VALIDACION', 'Datos inválidos', String(error.issues[0]?.path[0] ?? 'entrada'));
const dummyHash = `scrypt$16384$8$1$${'00'.repeat(16)}$${'00'.repeat(64)}`;

export function createAuthService(repo: ReturnType<typeof createSecurityRepository>, options: { now?: () => number } = {}) {
  const now = options.now ?? Date.now;
  const sessions = createSessions(now);
  const attempts = new Map<string, { failures: number[]; blockedUntil: number }>();
  const queues = new Map<string, Promise<void>>();
  function primerArranque(): Resultado<{ necesitaEmpresa: boolean; necesitaAdmin: boolean }> {
    try { return ok({ necesitaEmpresa: !repo.obtenerEmpresa(), necesitaAdmin: !repo.hayUsuarios() }); } catch { return technical(); }
  }
  function empresaConfigurar(input: unknown): Resultado<EmpresaOut> {
    const parsed = empresaInSchema.safeParse(input);
    if (!parsed.success) return validation(parsed.error);
    try { return ok(repo.configurarEmpresa(parsed.data)); } catch (error) { return error instanceof SecurityConflict ? conflict() : technical(); }
  }
  async function adminCrear(input: unknown): Promise<Resultado<number>> {
    const parsed = adminInSchema.safeParse(input);
    if (!parsed.success) return validation(parsed.error);
    try {
      if (!repo.obtenerEmpresa() || repo.hayUsuarios()) return conflict();
      const hash = await hashPassword(parsed.data.clave);
      return ok(repo.crearPrimerAdmin({ usuario: parsed.data.usuario, hash }));
    } catch (error) { return error instanceof SecurityConflict ? conflict() : technical(); }
  }
  function sesionActual(token: string | undefined): Resultado<Sesion> {
    try {
      const entry = sessions.get(token);
      if (!entry) return authError();
      const user = repo.buscarUsuarioPorId(entry.usuarioId);
      if (!user || user.activo !== 1) { sessions.remove(token); return authError(); }
      return ok({ usuarioId: user.id, usuario: user.usuario, roles: repo.rolesDeUsuario(user.id).map((role) => role.id), permisos: repo.permisosDeUsuario(user.id), expiraEn: entry.expiraEn });
    } catch { return technical(); }
  }
  async function login(input: unknown, ip: string): Promise<Resultado<{ sesion: Sesion; token: string }>> {
    const parsed = loginInSchema.safeParse(input);
    if (!parsed.success) return validation(parsed.error);
    const key = JSON.stringify([parsed.data.usuario, ip]);
    const previous = queues.get(key);
    let release!: () => void;
    const turn = new Promise<void>((resolve) => { release = resolve; });
    queues.set(key, turn);
    if (previous) await previous;
    try {
      const time = now();
      const state = attempts.get(key) ?? { failures: [], blockedUntil: 0 };
      if (time < state.blockedUntil) return fail('LIMITE_INTENTOS', 'Demasiados intentos');
      state.failures = state.failures.filter((attempt) => time - attempt < 300000);
      if (state.blockedUntil && time >= state.blockedUntil) { state.failures = []; state.blockedUntil = 0; }
      attempts.set(key, state);
      const user = repo.buscarUsuario(parsed.data.usuario);
      const valid = await verifyPassword(parsed.data.clave, user?.hash ?? dummyHash);
      if (!user || user.activo !== 1 || !valid) {
        state.failures.push(now());
        if (state.failures.length >= 5) state.blockedUntil = now() + 300000;
        attempts.set(key, state);
        return authError();
      }
      repo.registrarSesion(user.id, 'login');
      const token = sessions.create(user.id);
      const session = sesionActual(token);
      if (!session.ok) { sessions.remove(token); return session; }
      attempts.delete(key);
      return ok({ sesion: session.valor, token });
    } catch { return technical(); } finally {
      if (queues.get(key) === turn) queues.delete(key);
      release();
    }
  }
  function logout(token: string | undefined): Resultado<null> {
    const session = sesionActual(token);
    sessions.remove(token);
    if (!session.ok) return session;
    try { repo.registrarSesion(session.valor.usuarioId, 'logout'); return ok(null); } catch { return technical(); }
  }
  function empresaActual(token: string | undefined): Resultado<EmpresaOut> {
    const session = sesionActual(token);
    if (!session.ok) return session;
    try { const empresa = repo.obtenerEmpresa(); return empresa ? ok(empresa) : technical(); } catch { return technical(); }
  }
  return { primerArranque, empresaConfigurar, adminCrear, login, sesionActual, logout, empresaActual };
}
export type AuthService = ReturnType<typeof createAuthService>;
