import { sistemaSchema } from '../shared/contracts';
import type { AuthService } from '../core/auth';
import { authRoutes } from './auth-routes';
import type { CatalogService } from '../core/catalog';
import { catalogRoutes } from './catalog-routes';
import type { createBooksService } from '../core/books';
import { bookRoutes } from './book-routes';
export type AppContext = { port: number; schemaVersion: number; assets?: Record<string, { body: string; type: string }>; auth?: AuthService; catalog?: CatalogService; books?: ReturnType<typeof createBooksService>; developmentOrigin?: string };
const error = (status: number) => Response.json({ ok: false, error: { codigo: status === 403 ? 'PROHIBIDO' : 'NO_ENCONTRADO', mensaje: status === 403 ? 'Acceso denegado' : 'Recurso no encontrado' } }, { status });
const internalError = () => Response.json({ ok: false, error: { codigo: 'INTERNO', mensaje: 'Error interno' } }, { status: 500 });
export function createApp(context: AppContext) {
  const handle = async (request: Request, ip: string): Promise<Response> => {
    const url = new URL(request.url); const authority = `127.0.0.1:${context.port}`;
    const host = request.headers.get('host') ?? url.host;
    const origin = request.headers.get('origin');
    if (host !== authority || url.host !== authority || (origin !== null && origin !== `${url.protocol}//${authority}` && origin !== context.developmentOrigin) || (origin === null && !['GET', 'HEAD'].includes(request.method))) return error(403);
    if (url.pathname === '/api/v1/sistema' && request.method === 'GET') return Response.json(sistemaSchema.parse({ ok: true, valor: { version: '0.1.0', schemaVersion: context.schemaVersion, estado: 'listo' } }));
    if (context.auth) { const response = await authRoutes(request, context.auth, ip); if (response) return response; }
    if (context.catalog) { const response = await catalogRoutes(request, context.catalog); if (response) return response; }
    if (context.books) { const response = await bookRoutes(request, context.books); if (response) return response; }
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return error(404);
    if (!['GET', 'HEAD'].includes(request.method)) return error(404);
    const asset = context.assets?.[url.pathname];
    if (asset) return new Response(request.method === 'HEAD' ? null : Buffer.from(asset.body, 'base64'), { headers: { 'Content-Type': asset.type } });
    if (url.pathname.startsWith('/assets/') || url.pathname.includes('.') || url.pathname.includes('%')) return error(404);
    const index = context.assets?.['/index.html'];
    return index ? new Response(request.method === 'HEAD' ? null : Buffer.from(index.body, 'base64'), { headers: { 'Content-Type': index.type } }) : error(404);
  };
  return async (request: Request, ip = '127.0.0.1'): Promise<Response> => {
    try { return await handle(request, ip); } catch {
      const response = internalError();
      if (/^\/api\/v1\/(?:arranque(?:\/|$)|sesion$|empresa$|cuentas(?:\/|$)|periodos(?:\/|$)|asientos(?:\/|$)|reportes(?:\/|$))/.test(new URL(request.url).pathname)) response.headers.set('Cache-Control', 'no-store');
      return response;
    }
  };
}
