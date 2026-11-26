import type { openDatabase } from './database';
import { fecha } from '../shared/validation';
import type { Resultado } from '../shared/auth-contracts';
import { createLedgerRepository } from './ledger-repository';

export type PeriodoIn = { ejercicio: number; fechaIni: string; fechaFin: string };
export type PeriodoOut = PeriodoIn & { id: number; estado: 'abierto' | 'cerrado' | 'referencia'; cierreActivoId: number | null };
type Codigo = 'DUPLICADO' | 'VALIDACION' | 'ERROR_INTERNO';

export function createPeriodRepository(db: ReturnType<typeof openDatabase>) {
  const { sqlite } = db;
  const classify = (error: unknown): Codigo => {
    const message = error instanceof Error ? error.message : '';
    if (/UNIQUE constraint|periodo_solapado/.test(message)) return 'DUPLICADO';
    if (message === 'VALIDACION') return 'VALIDACION';
    if (/CHECK constraint|FOREIGN KEY/.test(message)) return 'VALIDACION';
    return 'ERROR_INTERNO';
  };
  const validar = (p: PeriodoIn) => {
    if (!Number.isInteger(p.ejercicio) || p.ejercicio < 1900 || p.ejercicio > 9999 || !fecha.safeParse(p.fechaIni).success || !fecha.safeParse(p.fechaFin).success || p.fechaIni > p.fechaFin || p.fechaIni.slice(0, 4) !== String(p.ejercicio) || p.fechaFin.slice(0, 4) !== String(p.ejercicio)) throw new Error('VALIDACION');
  };
  const crear = (p: PeriodoIn): Resultado<number> => db.transaction(() => {
    try { validar(p); } catch { throw new Error('VALIDACION'); }
    const conflict = sqlite.query('SELECT 1 AS existe FROM periodos WHERE empresa_id=1 AND fecha_ini<=? AND fecha_fin>=?').get(p.fechaFin, p.fechaIni);
    if (conflict) throw new Error('periodo_solapado');
    return (sqlite.query("INSERT INTO periodos(empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,?,?,?) RETURNING id").get(p.ejercicio, p.fechaIni, p.fechaFin) as { id: number }).id;
  }, classify);
  const listar = (): PeriodoOut[] => (sqlite.query('SELECT id,ejercicio,fecha_ini,fecha_fin,estado FROM periodos WHERE empresa_id=1 ORDER BY fecha_ini,id').all() as { id:number;ejercicio:number;fecha_ini:string;fecha_fin:string;estado:PeriodoOut['estado'] }[]).map(p => ({ id:p.id, ejercicio:p.ejercicio, fechaIni:p.fecha_ini, fechaFin:p.fecha_fin, estado:p.estado, cierreActivoId:null }));
  const periodoMarcarReferencia = (periodoId:number, input:{motivo:string}, actorId:number):Resultado<void> => db.transaction(() => {
    if (!Number.isSafeInteger(periodoId) || periodoId<=0 || !Number.isSafeInteger(actorId) || actorId<=0 || typeof input.motivo!=='string' || !input.motivo.trim() || input.motivo!==input.motivo.trim() || input.motivo.length>500) throw new Error('VALIDACION');
    const periodo=sqlite.query("SELECT id,estado FROM periodos WHERE empresa_id=1 AND id=? AND id=(SELECT id FROM periodos WHERE empresa_id=1 ORDER BY fecha_ini,id LIMIT 1)").get(periodoId) as {id:number;estado:string}|null;
    if (!periodo || periodo.estado!=='abierto') throw new Error('VALIDACION');
    const apertura=sqlite.query("SELECT id FROM asientos WHERE empresa_id=1 AND periodo_id=? AND tipo='apertura' AND estado='registrado'").get(periodoId) as {id:number}|null;
    if (!apertura || sqlite.query('SELECT 1 FROM asientos WHERE empresa_id=1 AND periodo_id=? AND id<>?').get(periodoId,apertura.id)) throw new Error('VALIDACION');
    if (sqlite.query("SELECT 1 FROM lineas_asiento l JOIN catalogo_cuentas c ON c.empresa_id=l.empresa_id AND c.id=l.cuenta_id WHERE l.empresa_id=1 AND l.asiento_id=? AND (c.tipo IN ('I','K','G') OR (c.tipo='C' AND c.rubro='dividendos'))").get(apertura.id)) throw new Error('VALIDACION');
    const balanza=createLedgerRepository(db).balanza(periodoId);
    if (!balanza.cuadrada) throw new Error('DESCUADRE');
    sqlite.query("UPDATE periodos SET estado='referencia' WHERE empresa_id=1 AND id=?").run(periodoId);
    sqlite.query("INSERT INTO bitacora(empresa_id,usuario_id,accion,tabla,registro_id,datos,creado_en) VALUES(1,?,'periodo_referencia','periodos',?,?,?)").run(actorId,periodoId,JSON.stringify({ motivo:input.motivo }),new Date().toISOString());
  }, (error):Codigo => {
    const message=error instanceof Error?error.message:'';
    if (message.includes('DESCUADRE')) return 'VALIDACION';
    if (/periodo_referencia|FOREIGN KEY|CHECK constraint/.test(message) || message==='VALIDACION') return 'VALIDACION';
    return 'ERROR_INTERNO';
  });
  return { crear, listar, periodoMarcarReferencia };
}
