import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createJournalRepository } from '../src/db/journal-repository';

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'diario-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
  db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
  db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
  db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Capital','C','A',NULL,'capital_social',0)");
  return { dir, db, repo: createJournalRepository(db) };
}

test('registro asigna número y aumenta revisión y deja asientos/líneas inmutables', () => {
  const { dir, db, repo } = setup();
  try {
    const created = repo.crearBorrador({ periodoId:1, fecha:'2026-02-01', descripcion:'Aporte', lineas:[{cuentaId:1,debito:10000,credito:0},{cuentaId:2,debito:0,credito:10000}] }, 1);
    expect(created.ok).toBe(true);
    const id = created.ok ? created.valor : 0;
    expect(db.sqlite.query('SELECT revision_libro FROM empresa').get()).toEqual({ revision_libro:0 });
    expect(repo.registrar(id,1)).toEqual({ ok:true, valor:1 });
    expect(db.sqlite.query('SELECT estado,numero FROM asientos WHERE id=?').get(id)).toEqual({ estado:'registrado',numero:1 });
    expect(db.sqlite.query('SELECT revision_libro FROM empresa').get()).toEqual({ revision_libro:1 });
    expect(() => db.sqlite.query('UPDATE lineas_asiento SET debito=1 WHERE asiento_id=?').run(id)).toThrow();
    expect(() => db.sqlite.query('UPDATE asientos SET descripcion=? WHERE id=?').run('alterado',id)).toThrow();
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('registrar descuadre 10000/9999 conserva borrador sin número ni bitácora parcial', () => {
  const { dir, db, repo } = setup();
  try {
    const created = repo.crearBorrador({ periodoId:1, fecha:'2026-02-01', descripcion:'Descuadre', lineas:[{cuentaId:1,debito:10000,credito:0},{cuentaId:2,debito:0,credito:9999}] },1);
    expect(created.ok).toBe(true);
    const id = created.ok ? created.valor : 0;
    const before = db.sqlite.query('SELECT count(*) AS n FROM bitacora').get();
    expect(repo.registrar(id,1)).toMatchObject({ ok:false, error:{ codigo:'DESCUADRE' } });
    expect(db.sqlite.query('SELECT estado,numero FROM asientos WHERE id=?').get(id)).toEqual({ estado:'borrador', numero:null });
    expect(db.sqlite.query('SELECT count(*) AS n FROM bitacora').get()).toEqual(before);
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('cuenta inexistente devuelve VALIDACION y revierte asiento y líneas del borrador', () => {
  const { dir, db, repo } = setup();
  try {
    const result = repo.crearBorrador({ periodoId:1, fecha:'2026-02-01', descripcion:'Cuenta inexistente', lineas:[{cuentaId:999,debito:10000,credito:0},{cuentaId:2,debito:0,credito:10000}] },1);
    expect(result).toMatchObject({ ok:false, error:{ codigo:'VALIDACION' } });
    expect(db.sqlite.query('SELECT count(*) AS n FROM asientos').get()).toEqual({ n:0 });
    expect(db.sqlite.query('SELECT count(*) AS n FROM lineas_asiento').get()).toEqual({ n:0 });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('validación de borrador mal formado devuelve VALIDACION y revierte asiento y líneas', () => {
  const { dir, db, repo } = setup();
  try {
    const result = repo.crearBorrador({ periodoId:1, fecha:'2026-02-01', descripcion:'Línea inválida', lineas:[{cuentaId:1,debito:10000,credito:9999},{cuentaId:2,debito:0,credito:10000}] },1);
    expect(result).toMatchObject({ ok:false, error:{ codigo:'VALIDACION' } });
    expect(db.sqlite.query('SELECT count(*) AS n FROM asientos').get()).toEqual({ n:0 });
    expect(db.sqlite.query('SELECT count(*) AS n FROM lineas_asiento').get()).toEqual({ n:0 });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('fallo de bitácora revierte registro y no consume correlativo (01-E)', () => {
  const { dir, db, repo } = setup();
  try {
    const make = () => repo.crearBorrador({ periodoId:1, fecha:'2026-02-01', descripcion:'Aporte', lineas:[{cuentaId:1,debito:100,credito:0},{cuentaId:2,debito:0,credito:100}] },1);
    const failedResult = make();
    expect(failedResult.ok).toBe(true);
    const failed = failedResult.ok ? failedResult.valor : 0;
    db.sqlite.run("CREATE TRIGGER fail_asiento_audit BEFORE INSERT ON bitacora WHEN NEW.accion='asiento_registrar' BEGIN SELECT RAISE(ABORT,'fallo_bitacora'); END");
    expect(repo.registrar(failed,1).ok).toBe(false);
    expect(db.sqlite.query('SELECT estado,numero FROM asientos WHERE id=?').get(failed)).toEqual({ estado:'borrador',numero:null });
    db.sqlite.run('DROP TRIGGER fail_asiento_audit');
    const next = make();
    expect(next.ok && repo.registrar(next.valor,1)).toEqual({ ok:true, valor:1 });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('FK compuesta impide línea cuyo asiento y cuenta pertenecen a empresas distintas (01-F)', () => {
  const { dir, db, repo } = setup();
  try {
    db.sqlite.run('PRAGMA ignore_check_constraints=ON');
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(2,'Otra','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(2,2,'otro','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(2,2,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(3,2,'1000001','Otra caja','A','D','corriente','efectivo',0)");
    db.sqlite.run('PRAGMA ignore_check_constraints=OFF');
    const created = repo.crearBorrador({ periodoId:1,fecha:'2026-02-01',descripcion:'Prueba',lineas:[] },1);
    const id = created.ok ? created.valor : 0;
    db.sqlite.run('DROP TRIGGER linea_insert_defensa');
    expect(() => db.sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,?,?,1,0)').run(id, 3)).toThrow(/FOREIGN KEY constraint failed/);
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('operación anidada participa en transacción exterior y revierte sus escrituras', () => {
  const { dir, db, repo } = setup();
  try {
    db.orm.transaction((tx) => {
      const result = repo.crearBorrador({ periodoId:1,fecha:'2026-02-01',descripcion:'Anidado',lineas:[] },1);
      expect(result.ok).toBe(true);
      throw new Error('rollback externo');
    }, { behavior:'immediate' });
  } catch { /* rollback explícito de la transacción externa */ }
  try {
    expect(db.sqlite.query('SELECT count(*) AS n FROM asientos').get()).toEqual({ n:0 });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('fallo anidado marca rollback-only aunque el exterior ignore el Resultado', () => {
  const { dir, db, repo } = setup();
  try {
    const outer = db.transaction(() => {
      db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(2,1,'outer','hash')");
      const result = repo.crearBorrador({ periodoId:999, fecha:'2026-02-01', descripcion:'Inválido', lineas:[] },1);
      expect(result.ok).toBe(false);
      return 'success';
    });
    expect(outer).toMatchObject({ ok:false });
    expect(db.sqlite.query("SELECT count(*) AS n FROM usuarios WHERE id=2").get()).toEqual({ n:0 });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('rechaza agregado que excede entero seguro y preserva el borrador', () => {
  const { dir, db, repo } = setup();
  try {
    const created = repo.crearBorrador({ periodoId:1,fecha:'2026-02-01',descripcion:'Overflow',lineas:[{cuentaId:1,debito:Number.MAX_SAFE_INTEGER,credito:0},{cuentaId:2,debito:1,credito:0}] },1);
    expect(created.ok).toBe(true);
    const id = created.ok ? created.valor : 0;
    expect(repo.registrar(id,1)).toMatchObject({ ok:false, error:{ codigo:'DESBORDAMIENTO' } });
    expect(db.sqlite.query('SELECT estado,numero FROM asientos WHERE id=?').get(id)).toEqual({ estado:'borrador',numero:null });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});
