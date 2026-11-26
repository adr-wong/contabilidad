import type { openDatabase } from './database';
import { fecha, id } from '../shared/validation';

export type MovimientoMayor = {
  asientoId: number;
  numero: number;
  fecha: string;
  descripcion: string;
  debito: number;
  credito: number;
  saldoFirmado: number;
};
export type CuentaT = {
  cuentaId: number;
  saldoInicialFirmado: number;
  debitos: MovimientoMayor[];
  creditos: MovimientoMayor[];
  saldoFinalFirmado: number;
};
export type FilaBalanza = {
  cuentaId: number;
  inicialDebito: number;
  inicialCredito: number;
  movDebito: number;
  movCredito: number;
  finalDebito: number;
  finalCredito: number;
};
export type Balanza = {
  periodoId: number;
  filas: FilaBalanza[];
  totales: Omit<FilaBalanza, 'cuentaId'>;
  cuadrada: boolean;
};

type FilaLibro = { asiento_id: number; numero: number; fecha: string; descripcion: string; cuenta_id: number; debito: number; credito: number };

function suma(a: number, b: number): number {
  const result = a + b;
  if (!Number.isSafeInteger(result)) throw new Error('DESBORDAMIENTO');
  return result;
}

function asColumnas(saldo: number): [number, number] {
  return saldo >= 0 ? [saldo, 0] : [0, -saldo];
}

export function createLedgerRepository(db: ReturnType<typeof openDatabase>) {
  const { sqlite } = db;
  const consultar = (where: string, ...args: (number | string)[]) => sqlite.query(
    `SELECT a.id AS asiento_id,a.numero,a.fecha,a.descripcion,l.cuenta_id,l.debito,l.credito
     FROM asientos a JOIN lineas_asiento l ON l.empresa_id=a.empresa_id AND l.asiento_id=a.id
     WHERE a.empresa_id=1 AND a.estado='registrado' AND ${where}
     ORDER BY a.fecha,a.numero,a.id,l.id`,
  ).all(...args) as FilaLibro[];

  const mayor = (cuentaId: number, desde: string, hasta: string): CuentaT => {
    if (!id.safeParse(cuentaId).success || !sqlite.query('SELECT 1 AS existe FROM catalogo_cuentas WHERE empresa_id=1 AND id=?').get(cuentaId)) throw new Error('CUENTA_INEXISTENTE');
    if (!fecha.safeParse(desde).success || !fecha.safeParse(hasta).success || desde > hasta) throw new Error('RANGO_INVALIDO');
    const saldoInicial = consultar('l.cuenta_id=? AND a.fecha<?', cuentaId, desde).reduce((saldo, row) => suma(saldo, row.debito - row.credito), 0);
    let saldo = saldoInicial;
    const debitos: MovimientoMayor[] = [];
    const creditos: MovimientoMayor[] = [];
    for (const row of consultar('l.cuenta_id=? AND a.fecha>=? AND a.fecha<=?', cuentaId, desde, hasta)) {
      saldo = suma(saldo, row.debito - row.credito);
      const movimiento: MovimientoMayor = { asientoId: row.asiento_id, numero: row.numero, fecha: row.fecha, descripcion: row.descripcion, debito: row.debito, credito: row.credito, saldoFirmado: saldo };
      (row.debito > 0 ? debitos : creditos).push(movimiento);
    }
    return { cuentaId, saldoInicialFirmado: saldoInicial, debitos, creditos, saldoFinalFirmado: saldo };
  };

  const balanza = (periodoId: number): Balanza => {
    const periodo = sqlite.query('SELECT fecha_ini,fecha_fin FROM periodos WHERE empresa_id=1 AND id=?').get(periodoId) as { fecha_ini: string; fecha_fin: string } | null;
    if (!periodo) throw new Error('PERIODO_INEXISTENTE');
    const iniciales = new Map<number, number>();
    for (const row of consultar('a.fecha<?', periodo.fecha_ini)) iniciales.set(row.cuenta_id, suma(iniciales.get(row.cuenta_id) ?? 0, row.debito - row.credito));
    const movimientos = new Map<number, { debito: number; credito: number }>();
    for (const row of consultar('a.fecha>=? AND a.fecha<=?', periodo.fecha_ini, periodo.fecha_fin)) {
      const movimiento = movimientos.get(row.cuenta_id) ?? { debito: 0, credito: 0 };
      movimiento.debito = suma(movimiento.debito, row.debito);
      movimiento.credito = suma(movimiento.credito, row.credito);
      movimientos.set(row.cuenta_id, movimiento);
    }
    const cuentas = [...new Set([...iniciales.keys(), ...movimientos.keys()])].sort((a, b) => a - b);
    const filas = cuentas.map((cuentaId): FilaBalanza => {
      const inicial = iniciales.get(cuentaId) ?? 0;
      const mov = movimientos.get(cuentaId) ?? { debito: 0, credito: 0 };
      const final = suma(inicial, suma(mov.debito, -mov.credito));
      const [inicialDebito, inicialCredito] = asColumnas(inicial);
      const [finalDebito, finalCredito] = asColumnas(final);
      return { cuentaId, inicialDebito, inicialCredito, movDebito: mov.debito, movCredito: mov.credito, finalDebito, finalCredito };
    });
    const keys: Array<keyof Omit<FilaBalanza, 'cuentaId'>> = ['inicialDebito', 'inicialCredito', 'movDebito', 'movCredito', 'finalDebito', 'finalCredito'];
    const totales = Object.fromEntries(keys.map(key => [key, filas.reduce((n, fila) => suma(n, fila[key]), 0)])) as Omit<FilaBalanza, 'cuentaId'>;
    return { periodoId, filas, totales, cuadrada: totales.inicialDebito === totales.inicialCredito && totales.movDebito === totales.movCredito && totales.finalDebito === totales.finalCredito };
  };

  return { mayor, balanza };
}
