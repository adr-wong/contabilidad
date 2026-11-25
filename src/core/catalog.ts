import { z } from 'zod';
import type { AuthService } from './auth';
import { CatalogError, type CatalogFiltros, type createCatalogRepository } from '../db/catalog-repository';
import { cuentaCambiosSchema, cuentaInSchema } from '../shared/catalog-contracts';
import { id } from '../shared/validation';
import type { Resultado } from '../shared/auth-contracts';

const filtros = z.object({ tipo: z.enum(['A', 'P', 'C', 'I', 'K', 'G']).optional(), padreId: id.nullable().optional(), texto: z.string().optional(), soloImputables: z.boolean().optional(), limite: z.number().int().safe().min(1).max(200).optional(), offset: z.number().int().safe().min(0).optional() }).strict();
const fail = (codigo: string, campo?: string): Resultado<never> => ({ ok: false, error: { codigo, mensaje: codigo === 'ERROR_INTERNO' ? 'No se pudo completar la operación' : 'Datos inválidos', ...(campo ? { campo } : {}) } });

export function createCatalogService(repo: ReturnType<typeof createCatalogRepository>, auth: AuthService) {
  function run<T>(token: string | undefined, permiso: string, action: (actor: number) => Resultado<T>): Resultado<T> {
    const session = auth.sesionActual(token);
    if (!session.ok) return session;
    if (!session.valor.permisos.includes(permiso)) return fail('PERMISO');
    try { return action(session.valor.usuarioId); } catch (error) {
      return error instanceof CatalogError ? fail(error.codigo === 'VALIDACION' ? 'NEGOCIO' : error.codigo === 'CODIGO_INVALIDO' ? 'ORDEN' : error.codigo, error.campo) : fail('ERROR_INTERNO');
    }
  }
  const success = <T>(valor: T): Resultado<T> => ({ ok: true, valor });
  return {
    listar: (token: string | undefined, input: unknown = {}) => run(token, 'catalogo.ver', () => {
      const parsed = filtros.safeParse(input); return parsed.success ? success(repo.listar(Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined)) as CatalogFiltros)) : fail('VALIDACION', String(parsed.error.issues[0]?.path[0] ?? 'entrada'));
    }),
    obtener: (token: string | undefined, value: unknown) => run(token, 'catalogo.ver', () => {
      const parsed = id.safeParse(value); if (!parsed.success) return fail('VALIDACION', 'id');
      const cuenta = repo.obtener(parsed.data); return cuenta ? success(cuenta) : fail('CUENTA_INEXISTENTE');
    }),
    crear: (token: string | undefined, input: unknown) => run(token, 'catalogo.editar', actor => {
      const parsed = cuentaInSchema.safeParse(input);
      if (!parsed.success) {
        const issue = parsed.error.issues.find(i => i.code !== 'custom') ?? parsed.error.issues[0]!;
        return fail(issue.path[0] === 'codigo' && issue.code === 'invalid_format' ? 'CODIGO_INVALIDO' : issue.code === 'custom' ? 'NEGOCIO' : 'VALIDACION', String(issue.path[0] ?? 'entrada'));
      }
      return success(repo.crear(parsed.data, actor));
    }),
    actualizar: (token: string | undefined, value: unknown, input: unknown) => run(token, 'catalogo.editar', actor => {
      const parsedId = id.safeParse(value); if (!parsedId.success) return fail('VALIDACION', 'id');
      const parsed = cuentaCambiosSchema.safeParse(input); if (!parsed.success) return fail('VALIDACION', String(parsed.error.issues[0]?.path[0] ?? 'entrada'));
      return success(repo.actualizar(parsedId.data, parsed.data, actor));
    }),
  };
}
export type CatalogService = ReturnType<typeof createCatalogService>;
