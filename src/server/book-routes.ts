import type { createBooksService } from '../core/books';
import type { Resultado } from '../shared/auth-contracts';
import { token } from './auth-routes';
import { bodyJson } from './json';

const bad = (): Response => Response.json({ ok:false,error:{codigo:'VALIDACION',mensaje:'Datos inválidos'} }, {status:400,headers:{'Cache-Control':'no-store'}});
 function respond<T>(result: Resultado<T>, success=200) { const codes: Record<string,number> = { VALIDACION:400, FECHA_INVALIDA:400, RANGO_INVALIDO:400, PERMISO:403, AUTENTICACION:401, CUENTA_INEXISTENTE:404, PERIODO_INEXISTENTE:404, ASIENTO_INEXISTENTE:404, DUPLICADO:409, ASIENTO_INMUTABLE:409, PERIODO_CERRADO:409, DESCUADRE:422, LINEAS_INSUFICIENTES:422, DESBORDAMIENTO:422, ERROR_INTERNO:500 }; return Response.json(result,{status:result.ok?success:(codes[result.error.codigo]??500),headers:{'Cache-Control':'no-store'}}); }
export async function bookRoutes(request: Request, books: ReturnType<typeof createBooksService>): Promise<Response|undefined> {
 const url=new URL(request.url), path=url.pathname, session=token(request);
 if(path==='/api/v1/periodos'&&request.method==='GET') return respond(books.periodos(session));
 if(path==='/api/v1/periodos'&&request.method==='POST'){const body=await bodyJson(request);return body.valid?respond(books.crearPeriodo(session,body.value),201):bad();}
  if(path==='/api/v1/asientos'&&request.method==='GET') return respond(books.diario(session));
  if(path==='/api/v1/asientos'&&request.method==='POST'){const body=await bodyJson(request);return body.valid?respond(books.crearAsiento(session,body.value),201):bad();}
  const registrar=/^\/api\/v1\/asientos\/([^/]+)\/registro$/.exec(path);
 if(registrar&&request.method==='POST') return respond(books.registrar(session,/^\d+$/.test(registrar[1]!)?Number(registrar[1]):NaN));
   if(path==='/api/v1/reportes/mayor'&&request.method==='GET'){const allowed=new Set(['cuentaId','desde','hasta']);if([...url.searchParams.keys()].some(k=>!allowed.has(k))||['cuentaId','desde','hasta'].some(k=>url.searchParams.getAll(k).length!==1))return bad();const cuentaId=url.searchParams.get('cuentaId')!;if(!/^\d+$/.test(cuentaId))return bad();return respond(books.mayor(session,Number(cuentaId),url.searchParams.get('desde'),url.searchParams.get('hasta')));}
  if(path==='/api/v1/reportes/balanza'&&request.method==='GET'){if([...url.searchParams.keys()].some(k=>k!=='periodoId')||url.searchParams.getAll('periodoId').length!==1)return bad();const raw=url.searchParams.get('periodoId')!;return respond(books.balanza(session,/^\d+$/.test(raw)?Number(raw):NaN));}
 return undefined;
}
