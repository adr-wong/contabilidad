import type { openDatabase } from './database';
import { fecha } from '../shared/validation';
import type { Resultado } from '../shared/auth-contracts';

export type LineaAsientoIn = { cuentaId: number; debito: number; credito: number; descripcion?: string };
export type AsientoBorradorIn = { periodoId: number; fecha: string; descripcion: string; lineas: readonly LineaAsientoIn[] };

type Codigo = 'DUPLICADO' | 'PERIODO_INEXISTENTE' | 'PERIODO_CERRADO' | 'FECHA_INVALIDA' | 'ASIENTO_INEXISTENTE' | 'ASIENTO_INMUTABLE' | 'LINEAS_INSUFICIENTES' | 'DESCUADRE' | 'DESBORDAMIENTO' | 'VALIDACION' | 'ERROR_INTERNO';
export function createJournalRepository(db: ReturnType<typeof openDatabase>) {
  const { sqlite } = db;
  const inTransaction = <T>(fn: () => T): Resultado<T> => db.transaction(fn, classify);
  function classify(error: unknown): Codigo {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('PERIODO_INEXISTENTE')) return 'PERIODO_INEXISTENTE';
    if (message.includes('PERIODO_CERRADO')) return 'PERIODO_CERRADO';
    if (message.includes('FECHA_INVALIDA')) return 'FECHA_INVALIDA';
    if (message.includes('ASIENTO_INEXISTENTE')) return 'ASIENTO_INEXISTENTE';
    if (message.includes('ASIENTO_INMUTABLE')) return 'ASIENTO_INMUTABLE';
    if (/reversion_unica|UNIQUE constraint.*revierte_id|reversion_duplicada/.test(message)) return 'DUPLICADO';
    if (message.includes('LINEAS_INSUFICIENTES')) return 'LINEAS_INSUFICIENTES';
    if (message.includes('DESCUADRE')) return 'DESCUADRE';
    if (message.includes('DESBORDAMIENTO') || message.includes('integer overflow')) return 'DESBORDAMIENTO';
    if (message.includes('VALIDACION')) return 'VALIDACION';
    if (/FOREIGN KEY|CHECK constraint/.test(message)) return 'VALIDACION';
    if (/linea_no_imputable/.test(message)) return 'VALIDACION';
    if (/reversion_invalida/.test(message)) return 'VALIDACION';
    return 'ERROR_INTERNO';
  }
  const crearBorrador = (input: AsientoBorradorIn, actorId: number): Resultado<number> => {
    return inTransaction(() => {
      if (!input.descripcion.trim() || input.descripcion !== input.descripcion.trim() || input.descripcion.length > 500) throw new Error('VALIDACION');
      if (!fecha.safeParse(input.fecha).success) throw new Error('FECHA_INVALIDA');
      const p = sqlite.query("SELECT estado, fecha_ini, fecha_fin FROM periodos WHERE empresa_id=1 AND id=?").get(input.periodoId) as { estado: string; fecha_ini: string; fecha_fin: string } | null;
      if (!p) throw new Error('PERIODO_INEXISTENTE');
      if (p.estado !== 'abierto') throw new Error('PERIODO_CERRADO');
      if (input.fecha < p.fecha_ini || input.fecha > p.fecha_fin) throw new Error('FECHA_INVALIDA');
      const result = sqlite.query("INSERT INTO asientos (empresa_id,periodo_id,fecha,descripcion,usuario_id) VALUES (1,?,?,?,?) RETURNING id").get(input.periodoId, input.fecha, input.descripcion, actorId) as { id: number };
      for (const linea of input.lineas) {
        if (!Number.isSafeInteger(linea.debito) || !Number.isSafeInteger(linea.credito) || linea.debito < 0 || linea.credito < 0 || (linea.debito > 0) === (linea.credito > 0)) throw new Error('VALIDACION');
        sqlite.query('INSERT INTO lineas_asiento (empresa_id,asiento_id,cuenta_id,debito,credito,descripcion) VALUES (1,?,?,?,?,?)').run(result.id, linea.cuentaId, linea.debito, linea.credito, linea.descripcion ?? null);
      }
      return result.id;
    });
  };
  const registrar = (id: number, actorId: number): Resultado<number> => inTransaction(() => {
    const asiento = sqlite.query("SELECT a.*, p.estado AS periodo_estado, p.fecha_ini, p.fecha_fin FROM asientos a JOIN periodos p ON p.empresa_id=a.empresa_id AND p.id=a.periodo_id WHERE a.empresa_id=1 AND a.id=?").get(id) as { estado: string; tipo:string; fecha: string; periodo_estado: string; fecha_ini: string; fecha_fin: string } | null;
    if (!asiento) throw new Error('ASIENTO_INEXISTENTE');
    if (asiento.estado !== 'borrador' || asiento.tipo !== 'normal') throw new Error('ASIENTO_INMUTABLE');
    if (asiento.periodo_estado !== 'abierto') throw new Error('PERIODO_CERRADO');
    if (!fecha.safeParse(asiento.fecha).success || asiento.fecha < asiento.fecha_ini || asiento.fecha > asiento.fecha_fin) throw new Error('FECHA_INVALIDA');
    const lineas = sqlite.query('SELECT debito, credito FROM lineas_asiento WHERE empresa_id=1 AND asiento_id=?').all(id) as { debito: number; credito: number }[];
    if (lineas.length < 2) throw new Error('LINEAS_INSUFICIENTES');
    let debito = 0, credito = 0;
    for (const linea of lineas) {
      if (!Number.isSafeInteger(linea.debito) || !Number.isSafeInteger(linea.credito) || !Number.isSafeInteger(debito + linea.debito) || !Number.isSafeInteger(credito + linea.credito)) throw new Error('DESBORDAMIENTO');
      debito += linea.debito; credito += linea.credito;
    }
    if (debito !== credito) throw new Error('DESCUADRE');
    const numero = (sqlite.query("SELECT coalesce(max(numero),0)+1 AS n FROM asientos WHERE empresa_id=1 AND estado='registrado'").get() as { n: number }).n;
    if (!Number.isSafeInteger(numero)) throw new Error('DESBORDAMIENTO');
    sqlite.query("UPDATE asientos SET estado='registrado', numero=? WHERE empresa_id=1 AND id=?").run(numero, id);
    sqlite.query("INSERT INTO bitacora (empresa_id,usuario_id,accion,tabla,registro_id,datos,creado_en) VALUES (1,?,'asiento_registrar','asientos',?,?,?)").run(actorId, id, JSON.stringify({ numero }), new Date().toISOString());
    return numero;
  });
  const asientoRevertir = (id: number, input: { motivo: string; fecha?: string }, actorId: number): Resultado<number> => inTransaction(() => {
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(actorId) || actorId <= 0 || typeof input.motivo !== 'string' || !input.motivo.trim() || input.motivo !== input.motivo.trim() || input.motivo.length > 500) throw new Error('VALIDACION');
    const original = sqlite.query("SELECT a.*,p.estado AS periodo_estado,p.fecha_ini,p.fecha_fin FROM asientos a JOIN periodos p ON p.empresa_id=a.empresa_id AND p.id=a.periodo_id WHERE a.empresa_id=1 AND a.id=?").get(id) as { periodo_id:number;fecha:string;tipo:string;estado:string;periodo_estado:string;fecha_ini:string;fecha_fin:string } | null;
    if (!original || original.estado !== 'registrado' || original.tipo !== 'normal') throw new Error('ASIENTO_INEXISTENTE');
    if (original.periodo_estado !== 'abierto') throw new Error('PERIODO_CERRADO');
    const fechaReversion = input.fecha ?? original.fecha;
    if (!fecha.safeParse(fechaReversion).success || fechaReversion < original.fecha_ini || fechaReversion > original.fecha_fin) throw new Error('FECHA_INVALIDA');
    if (sqlite.query("SELECT 1 FROM asientos WHERE empresa_id=1 AND tipo='reversion' AND estado='registrado' AND revierte_id=?").get(id)) throw new Error('reversion_duplicada');
    const created = sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id,revierte_id) VALUES(1,?,?, 'reversion','borrador',?,?,?) RETURNING id").get(original.periodo_id,fechaReversion,`Reversión: ${input.motivo}`,actorId,id) as { id:number };
    const lines = sqlite.query('SELECT cuenta_id,debito,credito,descripcion FROM lineas_asiento WHERE empresa_id=1 AND asiento_id=? ORDER BY id').all(id) as { cuenta_id:number;debito:number;credito:number;descripcion:string|null }[];
    for (const line of lines) sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito,descripcion) VALUES(1,?,?,?,?,?)').run(created.id,line.cuenta_id,line.credito,line.debito,line.descripcion);
    const numero = (sqlite.query("SELECT coalesce(max(numero),0)+1 AS n FROM asientos WHERE empresa_id=1 AND estado='registrado'").get() as { n:number }).n;
    if (!Number.isSafeInteger(numero)) throw new Error('DESBORDAMIENTO');
    sqlite.query("UPDATE asientos SET estado='registrado',numero=? WHERE empresa_id=1 AND id=?").run(numero,created.id);
    sqlite.query("INSERT INTO bitacora(empresa_id,usuario_id,accion,tabla,registro_id,datos,creado_en) VALUES(1,?,'asiento_revertir','asientos',?,?,?)").run(actorId,created.id,JSON.stringify({ originalId:id,numero,motivo:input.motivo,fecha:fechaReversion }),new Date().toISOString());
    return created.id;
  });
  const listar = (estado?: 'borrador' | 'registrado') => {
    const rows = sqlite.query(`SELECT a.id,a.periodo_id,a.fecha,a.tipo,a.estado,a.numero,a.descripcion,a.usuario_id,a.revierte_id,l.id AS linea_id,l.cuenta_id,l.debito,l.credito,l.descripcion AS linea_descripcion FROM asientos a LEFT JOIN lineas_asiento l ON l.empresa_id=a.empresa_id AND l.asiento_id=a.id WHERE a.empresa_id=1 ${estado ? 'AND a.estado=?' : ''} ORDER BY a.fecha,a.numero,a.id,l.id`).all(...(estado ? [estado] : [])) as {id:number;periodo_id:number;fecha:string;tipo:string;estado:'borrador'|'registrado';numero:number|null;descripcion:string;usuario_id:number;revierte_id:number|null;linea_id:number|null;cuenta_id:number|null;debito:number|null;credito:number|null;linea_descripcion:string|null}[];
    const byId = new Map<number, {id:number;periodoId:number;fecha:string;tipo:string;estado:'borrador'|'registrado';numero:number|null;descripcion:string;usuarioId:number;revierteId:number|null;lineas:{id:number;cuentaId:number;debito:number;credito:number;descripcion:string|null}[]}>();
    for (const row of rows) {
      let item = byId.get(row.id);
      if (!item) { item = { id:row.id,periodoId:row.periodo_id,fecha:row.fecha,tipo:row.tipo,estado:row.estado,numero:row.numero,descripcion:row.descripcion,usuarioId:row.usuario_id,revierteId:row.revierte_id,lineas:[] }; byId.set(row.id,item); }
      if (row.linea_id !== null) item.lineas.push({ id:row.linea_id,cuentaId:row.cuenta_id!,debito:row.debito!,credito:row.credito!,descripcion:row.linea_descripcion });
    }
    return [...byId.values()];
  };
  return { crearBorrador, listar, registrar, asientoRevertir };
}
