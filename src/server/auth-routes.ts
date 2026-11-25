import type { AuthService } from '../core/auth';
import type { Resultado } from '../shared/auth-contracts';
import { bodyJson } from './json';

const headers = { 'Cache-Control': 'no-store' };
const invalid = () => Response.json({ ok: false, error: { codigo: 'VALIDACION', mensaje: 'Datos inválidos' } }, { status: 400, headers });
const internal = () => Response.json({ ok: false, error: { codigo: 'ERROR_INTERNO', mensaje: 'No se pudo completar la operación' } }, { status: 500, headers });
function respond<T>(result: Resultado<T>, success = 200, extra?: HeadersInit): Response {
  if (!result.ok && result.error.codigo === 'ERROR_INTERNO') return internal();
  const statuses: Record<string, number> = { VALIDACION: 400, AUTENTICACION: 401, CONFLICTO: 409, LIMITE_INTENTOS: 429 };
  const status = result.ok ? success : (statuses[result.error.codigo] ?? 500);
  if (status === 500) return internal();
  return Response.json(result, { status, headers: { ...headers, ...extra } });
}
export function token(request: Request): string | undefined {
  const cookies = (request.headers.get('cookie') ?? '').split(';').map((part) => part.trim());
  const matches = cookies.filter((part) => part.startsWith('altamira_sesion='));
  if (matches.length !== 1) return undefined;
  const value = matches[0]!.slice('altamira_sesion='.length);
  return /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
function cookie(value: string, secure: boolean, clear = false): string {
  return `altamira_sesion=${value}; HttpOnly; SameSite=Strict; Path=/${secure ? '; Secure' : ''}${clear ? '; Max-Age=0' : ''}`;
}
export async function authRoutes(request: Request, auth: AuthService, ip: string): Promise<Response | undefined> {
  const url = new URL(request.url); const path = url.pathname; const method = request.method;
  const secure = url.protocol === 'https:';
  if (path === '/api/v1/arranque' && method === 'GET') return respond(auth.primerArranque());
  if (path === '/api/v1/sesion' && method === 'GET') return respond(auth.sesionActual(token(request)));
  if (path === '/api/v1/empresa' && method === 'GET') return respond(auth.empresaActual(token(request)));
  if (path === '/api/v1/sesion' && method === 'DELETE') {
    let response: Response;
    try { response = respond(auth.logout(token(request))); } catch { response = internal(); }
    response.headers.set('Set-Cookie', cookie('', secure, true));
    return response;
  }
  if (method !== 'POST' || !['/api/v1/arranque/empresa', '/api/v1/arranque/admin', '/api/v1/sesion'].includes(path)) return undefined;
  const body = await bodyJson(request);
  if (!body.valid) return invalid();
  if (path === '/api/v1/arranque/empresa') return respond(auth.empresaConfigurar(body.value), 201);
  if (path === '/api/v1/arranque/admin') return respond(await auth.adminCrear(body.value), 201);
  const result = await auth.login(body.value, ip);
  if (!result.ok) return respond(result);
  return respond({ ok: true, valor: result.valor.sesion }, 200, { 'Set-Cookie': cookie(result.valor.token, secure) });
}
