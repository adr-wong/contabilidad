import type { CatalogService } from '../core/catalog';
import type { Resultado } from '../shared/auth-contracts';
import { token } from './auth-routes';
import { bodyJson } from './json';

const fail = (codigo = 'VALIDACION'): Resultado<never> => ({ ok: false, error: { codigo, mensaje: 'Datos inválidos' } });
function respond<T>(result: Resultado<T>, success = 200): Response {
  const statuses: Record<string, number> = { VALIDACION: 400, CODIGO_INVALIDO: 400, NEGOCIO: 422, INMUTABLE: 409, CUENTA_USADA: 409, ORDEN: 422, DUPLICADO: 409, CUENTA_INEXISTENTE: 404, PERMISO: 403, AUTENTICACION: 401, DESBORDAMIENTO: 422, ERROR_INTERNO: 500 };
  const status = result.ok ? success : statuses[result.error.codigo] ?? 500;
  if (!result.ok && (result.error.codigo === 'INMUTABLE' || result.error.codigo === 'CUENTA_USADA' || result.error.codigo === 'NEGOCIO' || result.error.codigo === 'ORDEN')) result = { ...result, error: { ...result.error, codigo: result.error.codigo === 'ORDEN' ? 'CODIGO_INVALIDO' : 'VALIDACION' } };
  return Response.json(result, { status, headers: { 'Cache-Control': 'no-store' } });
}
const decimal = (s: string): number | undefined => /^\d+$/.test(s) && Number.isSafeInteger(Number(s)) ? Number(s) : undefined;
export async function catalogRoutes(request: Request, catalog: CatalogService): Promise<Response | undefined> {
  const url = new URL(request.url), match = /^\/api\/v1\/cuentas(?:\/([^/]+))?$/.exec(url.pathname);
  if (!match) return undefined;
  const method = request.method, rawId = match[1], session = token(request);
  if (rawId === undefined && method === 'GET') {
    const filters: Record<string, unknown> = {};
    for (const [key, value] of url.searchParams) {
      if (Object.hasOwn(filters, key) || !['tipo', 'padreId', 'texto', 'soloImputables', 'limite', 'offset'].includes(key)) return respond(fail());
      if (key === 'padreId' && value === 'null') filters[key] = null;
      else if (['padreId', 'limite', 'offset'].includes(key)) { const n = decimal(value); if (n === undefined) return respond(fail()); filters[key] = n; }
      else if (key === 'soloImputables') { if (value !== 'true' && value !== 'false') return respond(fail()); filters[key] = value === 'true'; }
      else filters[key] = value;
    }
    return respond(catalog.listar(session, filters));
  }
  if (rawId !== undefined && method === 'GET') return respond(catalog.obtener(session, decimal(rawId)));
  if ((rawId === undefined && method === 'POST') || (rawId !== undefined && method === 'PATCH')) {
    const body = await bodyJson(request); if (!body.valid) return respond(fail());
    return rawId === undefined ? respond(catalog.crear(session, body.value), 201) : respond(catalog.actualizar(session, decimal(rawId), body.value));
  }
  return undefined;
}
