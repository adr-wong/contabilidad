import type { AdminIn, EmpresaIn, EmpresaOut, LoginIn, Resultado, Sesion } from '../shared/auth-contracts';

type ErrorPublico = { codigo: string; mensaje: string; campo?: string };
export class ApiError extends Error {
  constructor(public status: number, public detalle: ErrorPublico) { super(detalle.mensaje); }
}

async function solicitar<T>(ruta: string, signal: AbortSignal, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/v1${ruta}`, {
    method, signal, credentials: 'same-origin',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  let resultado: Resultado<T>;
  try { resultado = await response.json() as Resultado<T>; }
  catch { throw new ApiError(response.status, { codigo: 'RESPUESTA_INVALIDA', mensaje: 'No se pudo completar la solicitud. Inténtalo de nuevo.' }); }
  if (!response.ok || !resultado || resultado.ok !== true) {
    const detalle = resultado && resultado.ok === false && resultado.error ? resultado.error : { codigo: 'ERROR', mensaje: 'No se pudo completar la solicitud. Inténtalo de nuevo.' };
    throw new ApiError(response.status, detalle);
  }
  return resultado.valor;
}

export const api = {
  arranque: (signal: AbortSignal) => solicitar<{ necesitaEmpresa: boolean; necesitaAdmin: boolean }>('/arranque', signal),
  crearEmpresa: (input: EmpresaIn, signal: AbortSignal) => solicitar<EmpresaOut>('/arranque/empresa', signal, 'POST', input),
  crearAdmin: (input: AdminIn, signal: AbortSignal) => solicitar<number>('/arranque/admin', signal, 'POST', input),
  entrar: (input: LoginIn, signal: AbortSignal) => solicitar<Sesion>('/sesion', signal, 'POST', input),
  sesion: (signal: AbortSignal) => solicitar<Sesion>('/sesion', signal),
  empresa: (signal: AbortSignal) => solicitar<EmpresaOut>('/empresa', signal),
  salir: (signal: AbortSignal) => solicitar<null>('/sesion', signal, 'DELETE'),
};
