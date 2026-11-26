import type { openDatabase } from './database';
import { fecha } from '../shared/validation';
import type { Resultado } from '../shared/auth-contracts';

export type LineaAsientoIn = { cuentaId: number; debito: number; credito: number; descripcion?: string };
export type AsientoBorradorIn = { periodoId: number; fecha: string; descripcion: string; lineas: readonly LineaAsientoIn[] };

type Codigo = 'PERIODO_INEXISTENTE' | 'PERIODO_CERRADO' | 'FECHA_INVALIDA' | 'ASIENTO_INEXISTENTE' | 'ASIENTO_INMUTABLE' | 'LINEAS_INSUFICIENTES' | 'DESCUADRE' | 'DESBORDAMIENTO' | 'VALIDACION' | 'ERROR_INTERNO';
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
    if (message.includes('LINEAS_INSUFICIENTES')) return 'LINEAS_INSUFICIENTES';
    if (message.includes('DESCUADRE')) return 'DESCUADRE';
    if (message.includes('DESBORDAMIENTO') || message.includes('integer overflow')) return 'DESBORDAMIENTO';
    if (/FOREIGN KEY|CHECK constraint/.test(message)) return 'VALIDACION';
    return 'ERROR_INTERNO';
  }
  const crearBorrador = (input: AsientoBorradorIn, actorId: number): Resultado<number> => {
    return inTransaction(() => {
      if (!fecha.safeParse(input.fecha).success) throw new Error('FECHA_INVALIDA');
      const p = sqlite.query("SELECT estado, fecha_ini, fecha_fin FROM periodos WHERE empresa_id=1 AND id=?").get(input.periodoId) as { estado: string; fecha_ini: string; fecha_fin: string } | null;
      if (!p) throw new Error('PERIODO_INEXISTENTE');
      if (p.estado !== 'abierto') throw new Error('PERIODO_CERRADO');
      if (input.fecha < p.fecha_ini || input.fecha > p.fecha_fin) throw new Error('FECHA_INVALIDA');
      const result = sqlite.query("INSERT INTO asientos (empresa_id,periodo_id,fecha,descripcion,usuario_id) VALUES (1,?,?,?,?) RETURNING id").get(input.periodoId, input.fecha, input.descripcion, actorId) as { id: number };
      for (const linea of input.lineas) sqlite.query('INSERT INTO lineas_asiento (empresa_id,asiento_id,cuenta_id,debito,credito,descripcion) VALUES (1,?,?,?,?,?)').run(result.id, linea.cuentaId, linea.debito, linea.credito, linea.descripcion ?? null);
      return result.id;
    });
  };
  const registrar = (id: number, actorId: number): Resultado<number> => inTransaction(() => {
    const asiento = sqlite.query("SELECT a.*, p.estado AS periodo_estado, p.fecha_ini, p.fecha_fin FROM asientos a JOIN periodos p ON p.empresa_id=a.empresa_id AND p.id=a.periodo_id WHERE a.empresa_id=1 AND a.id=?").get(id) as { estado: string; fecha: string; periodo_estado: string; fecha_ini: string; fecha_fin: string } | null;
    if (!asiento) throw new Error('ASIENTO_INEXISTENTE');
    if (asiento.estado !== 'borrador') throw new Error('ASIENTO_INMUTABLE');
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
  return { crearBorrador, registrar };
}
