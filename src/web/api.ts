import type { AdminIn, EmpresaIn, EmpresaOut, LoginIn, Resultado, Sesion } from '../shared/auth-contracts';
import type { CuentaCambios, CuentaIn, CuentaOut } from '../shared/catalog-contracts';
import { queryCuentas, type Filtros } from './catalogo-helpers';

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
  cuentas: (filtros: Filtros, signal: AbortSignal) => solicitar<CuentaOut[]>(`/cuentas?${queryCuentas(filtros)}`, signal),
  cuenta: (id: number, signal: AbortSignal) => solicitar<CuentaOut>(`/cuentas/${id}`, signal),
  crearCuenta: (input: CuentaIn, signal: AbortSignal) => solicitar<CuentaOut>('/cuentas', signal, 'POST', input),
  editarCuenta: (id: number, input: CuentaCambios, signal: AbortSignal) => solicitar<CuentaOut>(`/cuentas/${id}`, signal, 'PATCH', input),
  periodos: (signal: AbortSignal) => solicitar<PeriodoOut[]>('/periodos', signal),
  crearPeriodo: (input: PeriodoIn, signal: AbortSignal) => solicitar<{ id: number }>('/periodos', signal, 'POST', input),
  diario: (signal: AbortSignal) => solicitar<AsientoOut[]>('/asientos', signal),
  crearAsiento: (input: AsientoIn, signal: AbortSignal) => solicitar<{ id: number }>('/asientos', signal, 'POST', input),
  registrarAsiento: (id: number, signal: AbortSignal) => solicitar<{ numero: number }>(`/asientos/${id}/registro`, signal, 'POST', {}),
  mayor: (cuentaId: number, desde: string, hasta: string, signal: AbortSignal) => solicitar<MayorOut>(`/reportes/mayor?cuentaId=${cuentaId}&desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`, signal),
  balanza: (periodoId: number, signal: AbortSignal) => solicitar<BalanzaOut>(`/reportes/balanza?periodoId=${periodoId}`, signal),
};

export type PeriodoOut = { id: number; ejercicio: number; fechaIni: string; fechaFin: string; estado: 'abierto' | 'cerrado' | 'referencia'; cierreActivoId: number | null };
export type PeriodoIn = { ejercicio: number; fechaIni: string; fechaFin: string };
export type AsientoLineaIn = { cuentaId: number; debito: number; credito: number };
export type AsientoIn = { periodoId: number; fecha: string; descripcion: string; lineas: AsientoLineaIn[] };
export type AsientoOut = { id: number; periodoId: number; fecha: string; estado: 'borrador' | 'registrado'; numero: number | null; descripcion: string; lineas: Array<{ id: number; cuentaId: number; debito: number; credito: number }> };
export type MayorOut = { cuentaId: number; saldoInicialFirmado: number; debitos: Array<{ asientoId: number; numero: number; fecha: string; descripcion: string; debito: number; credito: number; saldoFirmado: number }>; creditos: Array<{ asientoId: number; numero: number; fecha: string; descripcion: string; debito: number; credito: number; saldoFirmado: number }>; saldoFinalFirmado: number };
export type BalanzaOut = { periodoId: number; filas: Array<{ cuentaId: number; inicialDebito: number; inicialCredito: number; movDebito: number; movCredito: number; finalDebito: number; finalCredito: number }>; totales: { inicialDebito: number; inicialCredito: number; movDebito: number; movCredito: number; finalDebito: number; finalCredito: number }; cuadrada: boolean };
