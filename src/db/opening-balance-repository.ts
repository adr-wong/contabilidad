import type { openDatabase } from './database';
import type { Resultado } from '../shared/auth-contracts';

export type SaldoInicialIn = { cuentaId: number; debito: number; credito: number };
type Codigo = 'DUPLICADO' | 'VALIDACION' | 'DESCUADRE' | 'DESBORDAMIENTO' | 'PERIODO_INEXISTENTE' | 'ERROR_INTERNO';

export function createOpeningBalanceRepository(db: ReturnType<typeof openDatabase>) {
  const { sqlite } = db;
  const classify = (error: unknown): Codigo => {
    const message = error instanceof Error ? error.message : '';
    if (/apertura_duplicada|apertura_unica_empresa|saldo_inicial_duplicado|UNIQUE constraint/.test(message)) return 'DUPLICADO';
    if (message.includes('DESCUADRE')) return 'DESCUADRE';
    if (message.includes('DESBORDAMIENTO') || message.includes('integer overflow')) return 'DESBORDAMIENTO';
    if (message.includes('PERIODO_INEXISTENTE')) return 'PERIODO_INEXISTENTE';
    if (message.includes('VALIDACION') || /FOREIGN KEY|CHECK constraint|CUENTA_NO_IMPUTABLE|saldo_inicial_|apertura_no_primer|apertura_fecha/.test(message)) return 'VALIDACION';
    return 'ERROR_INTERNO';
  };

  const saldosInicialesCargar = (periodoId: number, saldos: readonly SaldoInicialIn[]): Resultado<void> => db.transaction(() => {
    if (!Number.isSafeInteger(periodoId) || periodoId <= 0 || !Array.isArray(saldos)) throw new Error('VALIDACION');
    const periodo = sqlite.query("SELECT id,estado FROM periodos WHERE empresa_id=1 AND id=? AND id=(SELECT id FROM periodos WHERE empresa_id=1 ORDER BY fecha_ini,id LIMIT 1)").get(periodoId) as { id:number;estado:string } | null;
    if (!periodo) throw new Error('VALIDACION');
    if (periodo.estado !== 'abierto') throw new Error('VALIDACION');
    if (sqlite.query("SELECT 1 FROM asientos WHERE empresa_id=1 AND tipo='apertura' AND estado='registrado'").get()) throw new Error('VALIDACION');
    const seen = new Set<number>();
    let debito = 0, credito = 0;
    for (const saldo of saldos) {
      if (!Number.isSafeInteger(saldo.cuentaId) || saldo.cuentaId <= 0 || !Number.isSafeInteger(saldo.debito) || !Number.isSafeInteger(saldo.credito) || saldo.debito < 0 || saldo.credito < 0 || (saldo.debito > 0 && saldo.credito > 0)) throw new Error('VALIDACION');
      if (seen.has(saldo.cuentaId)) throw new Error('saldo_inicial_duplicado');
      seen.add(saldo.cuentaId);
      if (!Number.isSafeInteger(debito + saldo.debito) || !Number.isSafeInteger(credito + saldo.credito)) throw new Error('DESBORDAMIENTO');
      debito += saldo.debito; credito += saldo.credito;
    }
    if (debito !== credito) throw new Error('DESCUADRE');
    sqlite.query('DELETE FROM saldos_iniciales WHERE empresa_id=1 AND periodo_id=?').run(periodoId);
    for (const saldo of saldos) sqlite.query('INSERT INTO saldos_iniciales(empresa_id,periodo_id,cuenta_id,debito,credito) VALUES(1,?,?,?,?)').run(periodoId,saldo.cuentaId,saldo.debito,saldo.credito);
  }, classify);

  const periodoAbrir = (periodoId: number, actorId: number): Resultado<number> => db.transaction(() => {
    if (!Number.isSafeInteger(periodoId) || periodoId <= 0 || !Number.isSafeInteger(actorId) || actorId <= 0) throw new Error('VALIDACION');
    const periodo = sqlite.query('SELECT p.estado,p.fecha_ini FROM periodos p WHERE p.empresa_id=1 AND p.id=?').get(periodoId) as { estado:string;fecha_ini:string } | null;
    if (!periodo) throw new Error('PERIODO_INEXISTENTE');
    if (periodo.estado !== 'abierto' || !sqlite.query('SELECT 1 FROM periodos WHERE empresa_id=1 AND id=(SELECT id FROM periodos WHERE empresa_id=1 ORDER BY fecha_ini,id LIMIT 1) AND id=?').get(periodoId)) throw new Error('VALIDACION');
    if (sqlite.query("SELECT 1 FROM asientos WHERE empresa_id=1 AND tipo='apertura' AND estado='registrado'").get()) throw new Error('apertura_duplicada');
    const saldos = sqlite.query('SELECT cuenta_id AS cuentaId,debito,credito FROM saldos_iniciales WHERE empresa_id=1 AND periodo_id=? ORDER BY cuenta_id').all(periodoId) as SaldoInicialIn[];
    let debito=0, credito=0;
    for (const saldo of saldos) {
      if (!Number.isSafeInteger(debito + saldo.debito) || !Number.isSafeInteger(credito + saldo.credito)) throw new Error('DESBORDAMIENTO');
      debito += saldo.debito; credito += saldo.credito;
    }
    if (debito !== credito) throw new Error('DESCUADRE');
    const created = sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id) VALUES(1,?,?,'apertura','borrador','Apertura de saldos iniciales',?) RETURNING id").get(periodoId,periodo.fecha_ini,actorId) as { id:number };
    for (const saldo of saldos) {
      if (saldo.debito === 0 && saldo.credito === 0) continue;
      sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,?,?,?,?)').run(created.id,saldo.cuentaId,saldo.debito,saldo.credito);
    }
    const numero = (sqlite.query("SELECT coalesce(max(numero),0)+1 AS n FROM asientos WHERE empresa_id=1 AND estado='registrado'").get() as {n:number}).n;
    if (!Number.isSafeInteger(numero)) throw new Error('DESBORDAMIENTO');
    sqlite.query("UPDATE asientos SET estado='registrado',numero=? WHERE empresa_id=1 AND id=?").run(numero,created.id);
    sqlite.query("INSERT INTO bitacora(empresa_id,usuario_id,accion,tabla,registro_id,datos,creado_en) VALUES(1,?,'apertura_registrar','asientos',?,?,?)").run(actorId,created.id,JSON.stringify({ periodoId, numero, lineas:saldos.filter(s => s.debito!==0 || s.credito!==0).length }),new Date().toISOString());
    return created.id;
  }, classify);

  return { saldosInicialesCargar, periodoAbrir };
}
