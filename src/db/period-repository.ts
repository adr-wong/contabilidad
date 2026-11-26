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
  const listar = (): PeriodoOut[] => (sqlite.query('SELECT id,ejercicio,fecha_ini,fecha_fin,estado,cierre_activo_id FROM periodos WHERE empresa_id=1 ORDER BY fecha_ini,id').all() as { id:number;ejercicio:number;fecha_ini:string;fecha_fin:string;estado:PeriodoOut['estado'];cierre_activo_id:number|null }[]).map(p => ({ id:p.id, ejercicio:p.ejercicio, fechaIni:p.fecha_ini, fechaFin:p.fecha_fin, estado:p.estado, cierreActivoId:p.cierre_activo_id }));
  const periodoCerrar = (periodoId:number,input:{cuentaRetenidasId:number},actorId:number):Resultado<number> => db.transaction(() => {
    if (!Number.isSafeInteger(periodoId)||periodoId<=0||!Number.isSafeInteger(actorId)||actorId<=0||!Number.isSafeInteger(input?.cuentaRetenidasId)||input.cuentaRetenidasId<=0) throw new Error('VALIDACION');
    const p=sqlite.query('SELECT * FROM periodos WHERE empresa_id=1 AND id=?').get(periodoId) as {id:number;estado:string;fecha_ini:string;fecha_fin:string;ejercicio:number}|null;
    if(!p||p.estado!=='abierto') throw new Error('VALIDACION');
    if(sqlite.query("SELECT 1 FROM periodos WHERE empresa_id=1 AND fecha_ini<? AND estado NOT IN ('cerrado','referencia')").get(p.fecha_ini)) throw new Error('VALIDACION');
    if(sqlite.query("SELECT 1 FROM asientos WHERE empresa_id=1 AND periodo_id=? AND estado='borrador'").get(periodoId)) throw new Error('VALIDACION');
    const balanza=createLedgerRepository(db).balanza(periodoId);
    if(!balanza.cuadrada) throw new Error('DESCUADRE');
    const retained=sqlite.query("SELECT c.id FROM catalogo_cuentas c WHERE c.empresa_id=1 AND c.id=? AND c.tipo='C' AND c.rubro='utilidades_retenidas' AND c.rubro IS NOT NULL AND NOT EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=c.empresa_id AND h.padre_id=c.id)").get(input.cuentaRetenidasId);
    if(!retained) throw new Error('VALIDACION');
    const amounts=sqlite.query("SELECT l.cuenta_id,sum(l.debito)-sum(l.credito) AS saldo FROM asientos a JOIN lineas_asiento l ON l.empresa_id=a.empresa_id AND l.asiento_id=a.id JOIN catalogo_cuentas c ON c.empresa_id=l.empresa_id AND c.id=l.cuenta_id WHERE a.empresa_id=1 AND a.periodo_id=? AND a.estado='registrado' AND c.tipo IN ('I','K','G') GROUP BY l.cuenta_id UNION ALL SELECT l.cuenta_id,sum(l.debito)-sum(l.credito) FROM asientos a JOIN lineas_asiento l ON l.empresa_id=a.empresa_id AND l.asiento_id=a.id JOIN catalogo_cuentas c ON c.empresa_id=l.empresa_id AND c.id=l.cuenta_id WHERE a.empresa_id=1 AND a.periodo_id=? AND a.estado='registrado' AND c.tipo='C' AND c.rubro='dividendos' GROUP BY l.cuenta_id").all(periodoId,periodoId) as {cuenta_id:number;saldo:number}[];
    const balances=new Map<number,number>(); for(const row of amounts) { if(!Number.isSafeInteger(row.saldo)) throw new Error('DESBORDAMIENTO'); const balance=(balances.get(row.cuenta_id)??0)+row.saldo; if(!Number.isSafeInteger(balance)) throw new Error('DESBORDAMIENTO'); balances.set(row.cuenta_id,balance); }
    const nonzero=[...balances].filter(([,v])=>v!==0);
    if(!nonzero.length) throw new Error('VALIDACION');
    const lineas=nonzero.map(([cuentaId,saldo])=>({cuentaId,debito:saldo<0?-saldo:0,credito:saldo>0?saldo:0}));
    const sumaSegura=(values:number[])=>values.reduce((n,value)=>{const next=n+value;if(!Number.isSafeInteger(next))throw new Error('DESBORDAMIENTO');return next;},0);
    const cancelDebit=sumaSegura(lineas.map(l=>l.debito)), cancelCredit=sumaSegura(lineas.map(l=>l.credito));
    const retainedSaldo=cancelCredit-cancelDebit;
    if(retainedSaldo>0) lineas.push({cuentaId:input.cuentaRetenidasId,debito:retainedSaldo,credito:0});
    if(retainedSaldo<0) lineas.push({cuentaId:input.cuentaRetenidasId,debito:0,credito:-retainedSaldo});
    if(!lineas.length||lineas.every(l=>!l.debito&&!l.credito)) throw new Error('VALIDACION');
    const id=(sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id) VALUES(1,?,?,'cierre','borrador',?,?) RETURNING id").get(periodoId,p.fecha_fin,`Cierre ${p.ejercicio}`,actorId) as {id:number}).id;
    for(const l of lineas) sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,?,?,?,?)').run(id,l.cuentaId,l.debito,l.credito);
    const numero=(sqlite.query("SELECT coalesce(max(numero),0)+1 AS n FROM asientos WHERE empresa_id=1 AND estado='registrado'").get() as {n:number}).n;
    if(!Number.isSafeInteger(numero)) throw new Error('DESBORDAMIENTO');
    sqlite.query("UPDATE asientos SET estado='registrado',numero=? WHERE empresa_id=1 AND id=?").run(numero,id);
    sqlite.query("UPDATE periodos SET estado='cerrado',cierre_activo_id=? WHERE empresa_id=1 AND id=?").run(id,periodoId);
    sqlite.query("INSERT INTO bitacora(empresa_id,usuario_id,accion,tabla,registro_id,datos,creado_en) VALUES(1,?,'periodo_cerrar','periodos',?,?,?)").run(actorId,periodoId,JSON.stringify({cierreId:id,cuentaRetenidasId:input.cuentaRetenidasId}),new Date().toISOString());
    return id;
  },error=>{const m=error instanceof Error?error.message:'';return m.includes('DESBORDAMIENTO')||m.includes('integer overflow')?'DESBORDAMIENTO':m.includes('DESCUADRE')?'VALIDACION':m.includes('VALIDACION')||/cierre_|periodo_sin_cierre|asiento_desbalanceado|FOREIGN KEY|CHECK constraint/.test(m)?'VALIDACION':'ERROR_INTERNO';});
  const periodoReabrir = (periodoId:number,input:{motivo:string},actorId:number):Resultado<number> => db.transaction(()=>{
    if(!Number.isSafeInteger(periodoId)||periodoId<=0||!Number.isSafeInteger(actorId)||actorId<=0||typeof input?.motivo!=='string'||!input.motivo.trim()||input.motivo!==input.motivo.trim()||input.motivo.length>500) throw new Error('VALIDACION');
    const p=sqlite.query("SELECT id,fecha_ini,cierre_activo_id FROM periodos WHERE empresa_id=1 AND id=? AND estado='cerrado'").get(periodoId) as {id:number;fecha_ini:string;cierre_activo_id:number|null}|null;
    if(!p||!p.cierre_activo_id) throw new Error('VALIDACION');
    if(sqlite.query("SELECT 1 FROM periodos WHERE empresa_id=1 AND fecha_ini>? AND estado='cerrado'").get(p.fecha_ini)) throw new Error('VALIDACION');
    const cierre=sqlite.query("SELECT fecha,descripcion FROM asientos WHERE empresa_id=1 AND id=? AND periodo_id=? AND tipo='cierre' AND estado='registrado'").get(p.cierre_activo_id,periodoId) as {fecha:string;descripcion:string}|null;
    if(!cierre) throw new Error('VALIDACION');
    const reversal=(sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id,revierte_id) VALUES(1,?,?,'reversion','borrador',?,?,?) RETURNING id").get(periodoId,cierre.fecha,`Reapertura: ${input.motivo}`,actorId,p.cierre_activo_id) as {id:number}).id;
    const lines=sqlite.query('SELECT cuenta_id,debito,credito,descripcion FROM lineas_asiento WHERE empresa_id=1 AND asiento_id=? ORDER BY id').all(p.cierre_activo_id) as {cuenta_id:number;debito:number;credito:number;descripcion:string|null}[];
    for(const l of lines) sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito,descripcion) VALUES(1,?,?,?,?,?)').run(reversal,l.cuenta_id,l.credito,l.debito,l.descripcion);
    const numero=(sqlite.query("SELECT coalesce(max(numero),0)+1 AS n FROM asientos WHERE empresa_id=1 AND estado='registrado'").get() as {n:number}).n;
    if(!Number.isSafeInteger(numero)) throw new Error('DESBORDAMIENTO');
    sqlite.query("UPDATE asientos SET estado='registrado',numero=? WHERE empresa_id=1 AND id=?").run(numero,reversal);
     sqlite.query("INSERT INTO bitacora(empresa_id,usuario_id,accion,tabla,registro_id,datos,creado_en) VALUES(1,?,'periodo_reabrir','periodos',?,?,?)").run(actorId,periodoId,JSON.stringify({cierreId:p.cierre_activo_id,reversionId:reversal,motivo:input.motivo}),new Date().toISOString());
    return reversal;
  },error=>{const m=error instanceof Error?error.message:'';return m.includes('DESBORDAMIENTO')||m.includes('integer overflow')?'DESBORDAMIENTO':m.includes('VALIDACION')||/cierre_|periodo_|reversion_invalida|FOREIGN KEY|CHECK constraint/.test(m)?'VALIDACION':'ERROR_INTERNO';});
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
  return { crear, listar, periodoMarcarReferencia, periodoCerrar, periodoReabrir };
}
