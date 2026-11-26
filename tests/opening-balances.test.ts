import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createOpeningBalanceRepository } from '../src/db/opening-balance-repository';

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'opening-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  const s = db.sqlite;
  s.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
  s.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
  s.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
  s.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Capital','C','A',NULL,'capital_social',0),(3,1,'1000002','Banco','A','D','corriente','efectivo',0)");
  return { dir, db, repo: createOpeningBalanceRepository(db) };
}

test('carga saldos equilibrados y registra una sola apertura auditable en la fecha inicial', () => {
  const { dir, db, repo } = setup();
  try {
    expect(repo.saldosInicialesCargar(1, [
      { cuentaId:1, debito:10000, credito:0 },
      { cuentaId:2, debito:0, credito:10000 },
      { cuentaId:3, debito:0, credito:0 },
    ])).toEqual({ ok:true, valor:undefined });
    expect(repo.periodoAbrir(1, 1)).toMatchObject({ ok:true, valor:1 });
    expect(db.sqlite.query('SELECT tipo,estado,numero,fecha FROM asientos').all()).toEqual([{ tipo:'apertura',estado:'registrado',numero:1,fecha:'2026-01-01' }]);
    expect(db.sqlite.query('SELECT cuenta_id,debito,credito FROM lineas_asiento ORDER BY cuenta_id').all()).toEqual([{ cuenta_id:1,debito:10000,credito:0 },{ cuenta_id:2,debito:0,credito:10000 }]);
    expect(db.sqlite.query('SELECT accion,registro_id FROM bitacora').all()).toEqual([{ accion:'apertura_registrar',registro_id:1 }]);
    expect(() => db.sqlite.run('UPDATE saldos_iniciales SET debito=1 WHERE cuenta_id=1')).toThrow(/saldo_inicial_actualizacion_prohibida/);
    expect(() => db.sqlite.run('DELETE FROM saldos_iniciales WHERE cuenta_id=1')).toThrow(/saldo_inicial_inmutable/);
    expect(repo.periodoAbrir(1, 1)).toMatchObject({ ok:false,error:{ codigo:'DUPLICADO' } });
    expect(repo.saldosInicialesCargar(1, [{ cuentaId:1,debito:20000,credito:0 },{ cuentaId:2,debito:0,credito:20000 }])).toMatchObject({ ok:false });
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('rechaza carga descuadrada, duplicados, montos inválidos y periodos que no son el primero', () => {
  const { dir, db, repo } = setup();
  try {
    const balanced = [{ cuentaId:1,debito:10,credito:0 },{ cuentaId:2,debito:0,credito:10 }];
    expect(repo.saldosInicialesCargar(1, [{...balanced[0]!,debito:11},balanced[1]!])).toMatchObject({ ok:false,error:{codigo:'DESCUADRE'} });
    expect(repo.saldosInicialesCargar(1, [balanced[0]!,balanced[0]!])).toMatchObject({ ok:false,error:{codigo:'DUPLICADO'} });
    expect(repo.saldosInicialesCargar(1, [{cuentaId:1,debito:Number.MAX_SAFE_INTEGER+1,credito:0}])).toMatchObject({ ok:false });
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(2,1,2027,'2027-01-01','2027-12-31')");
    expect(repo.periodoAbrir(2,1)).toMatchObject({ ok:false,error:{codigo:'VALIDACION'} });
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('fallo en bitácora revierte apertura, correlativo y filas generadas', () => {
  const { dir, db, repo } = setup();
  try {
    expect(repo.saldosInicialesCargar(1,[{cuentaId:1,debito:50,credito:0},{cuentaId:2,debito:0,credito:50}]).ok).toBe(true);
    db.sqlite.run("CREATE TRIGGER fallo_apertura BEFORE INSERT ON bitacora WHEN NEW.accion='apertura_registrar' BEGIN SELECT RAISE(ABORT,'fallo'); END");
    expect(repo.periodoAbrir(1,1).ok).toBe(false);
    expect(db.sqlite.query('SELECT estado,numero FROM asientos').all()).toEqual([]);
    expect(db.sqlite.query('SELECT count(*) AS n FROM lineas_asiento').get()).toEqual({ n:0 });
    db.sqlite.run('DROP TRIGGER fallo_apertura');
    expect(repo.periodoAbrir(1,1)).toMatchObject({ok:true,valor:1});
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('defensas SQL validan FK, imputabilidad y protegen cuenta con saldo inicial sin asiento', () => {
  const { dir, db, repo } = setup();
  try {
    expect(repo.saldosInicialesCargar(1,[{cuentaId:1,debito:25,credito:0},{cuentaId:2,debito:0,credito:25}]).ok).toBe(true);
    const s = db.sqlite;
    s.run('DROP TRIGGER saldo_inicial_insert_defensa');
    expect(() => s.run("INSERT INTO saldos_iniciales(empresa_id,periodo_id,cuenta_id,debito,credito) VALUES(1,1,999,1,0)")).toThrow(/FOREIGN KEY/);
    s.run('CREATE TRIGGER saldo_inicial_insert_defensa BEFORE INSERT ON saldos_iniciales BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM periodos p WHERE p.empresa_id=NEW.empresa_id AND p.id=NEW.periodo_id AND p.estado=\'abierto\' AND p.fecha_ini=(SELECT min(fecha_ini) FROM periodos WHERE empresa_id=NEW.empresa_id)) THEN RAISE(ABORT,\'saldo_inicial_periodo_invalido\') END; SELECT CASE WHEN EXISTS(SELECT 1 FROM asientos a WHERE a.empresa_id=NEW.empresa_id AND a.tipo=\'apertura\' AND a.estado=\'registrado\') THEN RAISE(ABORT,\'saldo_inicial_inmutable\') END; SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM catalogo_cuentas c WHERE c.empresa_id=NEW.empresa_id AND c.id=NEW.cuenta_id AND c.rubro IS NOT NULL AND NOT EXISTS(SELECT 1 FROM catalogo_cuentas h WHERE h.empresa_id=c.empresa_id AND h.padre_id=c.id)) THEN RAISE(ABORT,\'CUENTA_NO_IMPUTABLE\') END; END');
    s.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,contra) VALUES(4,1,'1000000','Grupo','A','D',0)");
    expect(() => s.run("INSERT INTO saldos_iniciales(empresa_id,periodo_id,cuenta_id,debito,credito) VALUES(1,1,4,1,0)")).toThrow(/CUENTA_NO_IMPUTABLE/);
    expect(() => s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,padre_id,circulante,rubro,contra) VALUES(1,'1000002','Hija','A','D',1,'corriente','efectivo',0)")).toThrow(/catalogo_cuenta_usada_hija/);
    expect(() => s.run("UPDATE catalogo_cuentas SET rubro='valores_negociables' WHERE id=1")).toThrow(/catalogo_cuenta_usada_clasificacion/);
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('SQL impide convertir borrador normal en apertura y exige las líneas exactas de saldos iniciales', () => {
  const { dir, db, repo } = setup();
  try {
    const s = db.sqlite;
    expect(repo.saldosInicialesCargar(1,[{cuentaId:1,debito:25,credito:0},{cuentaId:2,debito:0,credito:25},{cuentaId:3,debito:0,credito:0}]).ok).toBe(true);
    s.run("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id) VALUES(1,1,'2026-01-01','normal','borrador','borrador',1)");
    expect(() => s.run("UPDATE asientos SET tipo='apertura',estado='registrado',numero=1 WHERE id=1")).toThrow(/asiento_tipo_inmutable/);

    s.run("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id) VALUES(1,1,'2026-01-01','apertura','borrador','apertura',1)");
    s.run('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,2,1,25,0),(1,2,2,0,24),(1,2,3,0,1)');
    expect(() => s.run("UPDATE asientos SET estado='registrado',numero=1 WHERE id=2")).toThrow(/apertura_lineas_invalidas/);
    expect(s.query("SELECT estado,numero FROM asientos WHERE id=2").get()).toEqual({estado:'borrador',numero:null});
    expect(s.query('SELECT count(*) AS n FROM lineas_asiento WHERE asiento_id=2').get()).toEqual({n:3});

    s.run('DELETE FROM lineas_asiento WHERE asiento_id=2');
    s.run('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,2,1,25,0),(1,2,2,0,25)');
    s.run("UPDATE asientos SET estado='registrado',numero=1 WHERE id=2");
    expect(s.query("SELECT tipo,estado,numero FROM asientos WHERE id=2").get()).toEqual({tipo:'apertura',estado:'registrado',numero:1});
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('periodo siguiente no admite apertura, heredando saldo solamente desde el libro previo', () => {
  const { dir, db, repo } = setup();
  try {
    expect(repo.saldosInicialesCargar(1,[{cuentaId:1,debito:100,credito:0},{cuentaId:2,debito:0,credito:100}]).ok).toBe(true);
    expect(repo.periodoAbrir(1,1).ok).toBe(true);
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(2,1,2027,'2027-01-01','2027-12-31')");
    expect(repo.periodoAbrir(2,1)).toMatchObject({ok:false,error:{codigo:'VALIDACION'}});
    expect(db.sqlite.query("SELECT sum(l.debito)-sum(l.credito) AS saldo FROM lineas_asiento l JOIN asientos a ON a.id=l.asiento_id WHERE a.estado='registrado' AND a.periodo_id=1").get()).toEqual({saldo:0});
    expect(db.sqlite.query('SELECT count(*) AS n FROM asientos WHERE tipo=\'apertura\'').get()).toEqual({n:1});
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('SQL permite registrar apertura con saldos iniciales todos en cero y sin líneas',()=>{
  const {dir,db,repo}=setup();
  try {
    expect(repo.saldosInicialesCargar(1,[{cuentaId:1,debito:0,credito:0},{cuentaId:2,debito:0,credito:0}]).ok).toBe(true);
    expect(repo.periodoAbrir(1,1).ok).toBe(true);
    expect(db.sqlite.query('SELECT count(*) AS n FROM lineas_asiento').get()).toEqual({n:0});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});
