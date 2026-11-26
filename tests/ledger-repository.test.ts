import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createLedgerRepository } from '../src/db/ledger-repository';
import { createJournalRepository } from '../src/db/journal-repository';

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'libros-'));
  const path = join(dir, 'db.sqlite');
  const db = openDatabase(path);
  db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
  db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
  db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31'),(2,1,2027,'2027-01-01','2027-12-31')");
  db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Capital','C','A',NULL,'capital_social',0)");
  const ledger = createLedgerRepository(db);
  const journal = createJournalRepository(db);
  return { dir, path, db, ledger, journal };
}

test('04-A mayor y balanza parten de registrados y presentan debe-haber', () => {
  const { dir, db, ledger } = setup();
  try {
    const journal = createJournalRepository(db);
    const posted = journal.crearBorrador({ periodoId: 1, fecha: '2026-02-01', descripcion: 'Aporte', lineas: [{ cuentaId: 1, debito: 10000, credito: 0 }, { cuentaId: 2, debito: 0, credito: 10000 }] }, 1);
    expect(posted.ok).toBe(true);
    if (posted.ok) expect(journal.registrar(posted.valor, 1)).toEqual({ ok: true, valor: 1 });
    const draft = journal.crearBorrador({ periodoId: 1, fecha: '2026-02-01', descripcion: 'Pendiente', lineas: [{ cuentaId: 1, debito: 777, credito: 0 }, { cuentaId: 2, debito: 0, credito: 777 }] }, 1);
    expect(draft.ok).toBe(true);

    expect(ledger.mayor(1, '2026-01-01', '2026-12-31')).toEqual({
      cuentaId: 1,
      saldoInicialFirmado: 0,
      debitos: [{ asientoId: 1, numero: 1, fecha: '2026-02-01', descripcion: 'Aporte', debito: 10000, credito: 0, saldoFirmado: 10000 }],
      creditos: [],
      saldoFinalFirmado: 10000,
    });
    expect(ledger.balanza(1)).toEqual({
      periodoId: 1,
      filas: [
        { cuentaId: 1, inicialDebito: 0, inicialCredito: 0, movDebito: 10000, movCredito: 0, finalDebito: 10000, finalCredito: 0 },
        { cuentaId: 2, inicialDebito: 0, inicialCredito: 0, movDebito: 0, movCredito: 10000, finalDebito: 0, finalCredito: 10000 },
      ],
      totales: { inicialDebito: 0, inicialCredito: 0, movDebito: 10000, movCredito: 10000, finalDebito: 10000, finalCredito: 10000 },
      cuadrada: true,
    });
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('balanza suma movimientos brutos de débito y crédito aunque la misma cuenta tenga ambos', () => {
  const { dir, db, ledger, journal } = setup();
  try {
    const entry = journal.crearBorrador({ periodoId: 1, fecha: '2026-03-01', descripcion: 'Movimiento mixto', lineas: [
      { cuentaId: 1, debito: 10000, credito: 0 },
      { cuentaId: 1, debito: 0, credito: 4000 },
      { cuentaId: 2, debito: 0, credito: 6000 },
    ] }, 1);
    expect(entry.ok).toBe(true);
    if (entry.ok) expect(journal.registrar(entry.valor, 1)).toEqual({ ok: true, valor: 1 });
    expect(ledger.balanza(1).filas).toEqual([
      { cuentaId: 1, inicialDebito: 0, inicialCredito: 0, movDebito: 10000, movCredito: 4000, finalDebito: 6000, finalCredito: 0 },
      { cuentaId: 2, inicialDebito: 0, inicialCredito: 0, movDebito: 0, movCredito: 6000, finalDebito: 0, finalCredito: 6000 },
    ]);
    expect(ledger.balanza(1).totales).toEqual({ inicialDebito: 0, inicialCredito: 0, movDebito: 10000, movCredito: 10000, finalDebito: 6000, finalCredito: 6000 });
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('el ejercicio siguiente arrastra el saldo previo exactamente una vez y SQLite lo conserva', () => {
  const { dir, path, db, ledger } = setup();
  try {
    const journal = createJournalRepository(db);
    const entry = journal.crearBorrador({ periodoId: 1, fecha: '2026-12-31', descripcion: 'Aporte', lineas: [{ cuentaId: 1, debito: 10000, credito: 0 }, { cuentaId: 2, debito: 0, credito: 10000 }] }, 1);
    expect(entry.ok).toBe(true);
    if (entry.ok) expect(journal.registrar(entry.valor, 1)).toEqual({ ok: true, valor: 1 });
    expect(ledger.balanza(2)).toMatchObject({
      filas: [
        { cuentaId: 1, inicialDebito: 10000, inicialCredito: 0, movDebito: 0, movCredito: 0, finalDebito: 10000, finalCredito: 0 },
        { cuentaId: 2, inicialDebito: 0, inicialCredito: 10000, movDebito: 0, movCredito: 0, finalDebito: 0, finalCredito: 10000 },
      ],
      totales: { inicialDebito: 10000, inicialCredito: 10000, finalDebito: 10000, finalCredito: 10000 },
      cuadrada: true,
    });
    db.close();
    const reopened = openDatabase(path);
    try {
      expect(createLedgerRepository(reopened).balanza(2)).toMatchObject({ totales: { inicialDebito: 10000, inicialCredito: 10000 }, cuadrada: true });
    } finally { reopened.close(); }
  } finally { try { db.close(); } catch {} rmSync(dir, { recursive: true, force: true }); }
});

test('mayor rechaza cuenta inexistente y rango inválido explícitamente', () => {
  const { dir, db, ledger } = setup();
  try {
    expect(() => ledger.mayor(999, '2026-01-01', '2026-12-31')).toThrow('CUENTA_INEXISTENTE');
    expect(() => ledger.mayor(1, '2026-12-31', '2026-01-01')).toThrow('RANGO_INVALIDO');
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});
