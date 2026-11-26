import { z } from 'zod';
import type { AuthService } from './auth';
import type { createPeriodRepository } from '../db/period-repository';
import type { createJournalRepository } from '../db/journal-repository';
import type { createLedgerRepository } from '../db/ledger-repository';
import { fecha, id } from '../shared/validation';
import type { Resultado } from '../shared/auth-contracts';

const periodoIn = z.object({ ejercicio: z.number().int().min(1900).max(9999), fechaIni: fecha, fechaFin: fecha }).strict();
const journalIn = z.object({ periodoId: id, fecha, descripcion: z.string().trim().min(1).max(500), lineas: z.array(z.object({ cuentaId: id, debito: z.number().int().safe().min(0), credito: z.number().int().safe().min(0), descripcion: z.string().max(500).optional() }).strict()).min(2) }).strict();
const fail = (codigo: string): Resultado<never> => ({ ok: false, error: { codigo, mensaje: 'No se pudo completar la solicitud' } });
export function createBooksService(periods: ReturnType<typeof createPeriodRepository>, journal: ReturnType<typeof createJournalRepository>, ledger: ReturnType<typeof createLedgerRepository>, auth: AuthService) {
  function run<T>(token: string | undefined, permission: string, action: (actor: number) => T): Resultado<T> {
    const session = auth.sesionActual(token);
    if (!session.ok) return session;
    if (!session.valor.permisos.includes(permission)) return fail('PERMISO');
    try { return { ok: true, valor: action(session.valor.usuarioId) }; }
     catch (error) {
       if (error instanceof z.ZodError) return { ok: false, error: { codigo: 'VALIDACION', mensaje: 'Datos inválidos', campo: String(error.issues[0]?.path[0] ?? 'entrada') } };
       const code = error instanceof Error ? error.message : '';
        return fail(/^(CUENTA_INEXISTENTE|RANGO_INVALIDO|PERIODO_INEXISTENTE|ASIENTO_INEXISTENTE|ASIENTO_INMUTABLE|DESCUADRE|VALIDACION|FECHA_INVALIDA|PERIODO_CERRADO|LINEAS_INSUFICIENTES|DESBORDAMIENTO|DUPLICADO)$/.test(code) ? code : 'ERROR_INTERNO');
     }
  }
  return {
    periodos: (token: string | undefined) => run(token, 'periodo.ver', () => periods.listar()),
    crearPeriodo: (token: string | undefined, input: unknown) => run(token, 'periodo.crear', () => { const parsed = periodoIn.parse(input); const r = periods.crear(parsed); if (!r.ok) throw new Error(r.error.codigo); return { id: r.valor }; }),
    diario: (token: string | undefined) => run(token, 'asiento.ver', () => journal.listar()),
    crearAsiento: (token: string | undefined, input: unknown) => run(token, 'asiento.editar', actor => { const parsed = journalIn.parse(input); const lineas = parsed.lineas.map(linea => linea.descripcion === undefined ? { cuentaId: linea.cuentaId, debito: linea.debito, credito: linea.credito } : { cuentaId: linea.cuentaId, debito: linea.debito, credito: linea.credito, descripcion: linea.descripcion }); const r = journal.crearBorrador({ periodoId: parsed.periodoId, fecha: parsed.fecha, descripcion: parsed.descripcion, lineas }, actor); if (!r.ok) throw new Error(r.error.codigo); return { id: r.valor }; }),
    registrar: (token: string | undefined, value: unknown) => run(token, 'asiento.registrar', actor => { const parsed = id.parse(value); const r = journal.registrar(parsed, actor); if (!r.ok) throw new Error(r.error.codigo); return { numero: r.valor }; }),
    mayor: (token: string | undefined, cuenta: unknown, desde: unknown, hasta: unknown) => run(token, 'reporte.ver', () => ledger.mayor(id.parse(cuenta), fecha.parse(desde), fecha.parse(hasta))),
    balanza: (token: string | undefined, periodo: unknown) => run(token, 'reporte.ver', () => ledger.balanza(id.parse(periodo))),
  };
}
