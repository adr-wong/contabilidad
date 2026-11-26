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

test('04-D/E/L revierte asiento normal con fecha opcional, conserva original y rechaza duplicado', () => {
  const {dir,db,repo}=setup();
  try {
    const made=repo.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Aporte',lineas:[{cuentaId:1,debito:100,credito:0},{cuentaId:2,debito:0,credito:100}]},1);
    const original=made.ok?made.valor:0;
    expect(repo.registrar(original,1)).toEqual({ok:true,valor:1});
    const reverted=repo.asientoRevertir(original,{motivo:'Corrección',fecha:'2026-03-01'},1);
    expect(reverted.ok).toBe(true);
    const reversalId=reverted.ok?reverted.valor:0;
    expect(db.sqlite.query('SELECT fecha,tipo,estado,revierte_id,numero FROM asientos WHERE id=?').get(reversalId)).toEqual({fecha:'2026-03-01',tipo:'reversion',estado:'registrado',revierte_id:original,numero:2});
    expect(db.sqlite.query('SELECT debito,credito FROM lineas_asiento WHERE asiento_id=? ORDER BY id').all(reversalId)).toEqual([{debito:0,credito:100},{debito:100,credito:0}]);
    expect(db.sqlite.query('SELECT estado,numero FROM asientos WHERE id=?').get(original)).toEqual({estado:'registrado',numero:1});
    expect(repo.asientoRevertir(original,{motivo:'Duplicada'},1)).toMatchObject({ok:false,error:{codigo:'DUPLICADO'}});
    expect(repo.asientoRevertir(original,{motivo:'Fuera',fecha:'2027-01-01'},1)).toMatchObject({ok:false,error:{codigo:'FECHA_INVALIDA'}});
    expect(db.sqlite.query('SELECT revision_libro FROM empresa').get()).toEqual({revision_libro:2});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('reversión por defecto usa fecha original y rollback de bitácora conserva borrador y correlativo',()=>{
  const {dir,db,repo}=setup();
  try {
    const made=repo.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Aporte',lineas:[{cuentaId:1,debito:10,credito:0},{cuentaId:2,debito:0,credito:10}]},1);
    const original=made.ok?made.valor:0;
    repo.registrar(original,1);
    db.sqlite.run("CREATE TRIGGER fail_reversal_audit BEFORE INSERT ON bitacora WHEN NEW.accion='asiento_revertir' BEGIN SELECT RAISE(ABORT,'fallo_bitacora'); END");
    expect(repo.asientoRevertir(original,{motivo:'Rollback'},1).ok).toBe(false);
    expect(db.sqlite.query("SELECT count(*) AS n FROM asientos WHERE tipo='reversion'").get()).toEqual({n:0});
    expect(db.sqlite.query('SELECT revision_libro FROM empresa').get()).toEqual({revision_libro:1});
    db.sqlite.run('DROP TRIGGER fail_reversal_audit');
    const result=repo.asientoRevertir(original,{motivo:'Normal'},1);
    const id=result.ok?result.valor:0;
    expect(db.sqlite.query('SELECT fecha,numero FROM asientos WHERE id=?').get(id)).toEqual({fecha:'2026-02-01',numero:2});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('SQL impide cerrar un periodo sin apuntar a un cierre registrado',()=>{
  const {dir,db,repo}=setup();
  try {
    const made=repo.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Aporte',lineas:[{cuentaId:1,debito:10,credito:0},{cuentaId:2,debito:0,credito:10}]},1);
    const original=made.ok?made.valor:0;
    repo.registrar(original,1);
    expect(()=>db.sqlite.run("UPDATE periodos SET estado='cerrado' WHERE id=1")).toThrow(/periodo_sin_cierre/);
    expect(db.sqlite.query('SELECT estado FROM periodos WHERE id=1').get()).toEqual({estado:'abierto'});
    expect(repo.asientoRevertir(original,{motivo:'Permitido mientras abierto'},1).ok).toBe(true);
    expect(db.sqlite.query("SELECT count(*) AS n FROM asientos WHERE tipo='reversion'").get()).toEqual({n:1});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('SQL reversión compara el multiconjunto exacto de líneas incluyendo descripción',()=>{
  const {dir,db,repo}=setup();
  try {
    const made=repo.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Original',lineas:[{cuentaId:1,debito:10,credito:0,descripcion:'x'},{cuentaId:2,debito:0,credito:10,descripcion:'y'}]},1);
    const original=made.ok?made.valor:0;
    repo.registrar(original,1);
    const reversal=db.sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id,revierte_id) VALUES(1,1,'2026-02-02','reversion','borrador','Reversión',1,?) RETURNING id").get(original) as {id:number};
    db.sqlite.query("INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito,descripcion) VALUES(1,?,1,0,10,'x'),(1,?,1,0,10,'x'),(1,?,2,10,0,'y'),(1,?,2,10,0,'y')").run(reversal.id,reversal.id,reversal.id,reversal.id);
    expect(()=>db.sqlite.query("UPDATE asientos SET estado='registrado',numero=2 WHERE id=?").run(reversal.id)).toThrow(/reversion_invalida/);
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});
