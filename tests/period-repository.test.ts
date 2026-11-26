import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createPeriodRepository } from '../src/db/period-repository';
import { createOpeningBalanceRepository } from '../src/db/opening-balance-repository';

test('crea y lista periodos validados, rechazando solapamiento', () => {
  const dir = mkdtempSync(join(tmpdir(), 'periodos-'));
  const path = join(dir, 'db.sqlite');
  let db = openDatabase(path);
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    const repo = createPeriodRepository(db);
    expect(repo.crear({ ejercicio:2026,fechaIni:'2026-01-01',fechaFin:'2026-06-30' }).ok).toBe(true);
    expect(repo.crear({ ejercicio:2026,fechaIni:'2026-06-30',fechaFin:'2026-12-31' })).toMatchObject({ok:false,error:{codigo:'DUPLICADO'}});
    expect(repo.crear({ ejercicio:2027,fechaIni:'2026-01-01',fechaFin:'2027-01-01' })).toMatchObject({ok:false,error:{codigo:'VALIDACION'}});
    db.close();
    db = openDatabase(path);
    expect(createPeriodRepository(db).listar()).toHaveLength(1);
  } finally { db.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('04-J parcial: marca referencia solo con apertura, audita motivo y queda terminal',()=>{
  const dir=mkdtempSync(join(tmpdir(),'referencia-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Capital','C','A',NULL,'capital_social',0)");
    const opening=createOpeningBalanceRepository(db);
    expect(opening.saldosInicialesCargar(1,[{cuentaId:1,debito:50,credito:0},{cuentaId:2,debito:0,credito:50}]).ok).toBe(true);
    expect(opening.periodoAbrir(1,1).ok).toBe(true);
    const periods=createPeriodRepository(db);
    expect(periods.periodoMarcarReferencia(1,{motivo:'Histórico sin estados'},1)).toEqual({ok:true,valor:undefined});
    expect(db.sqlite.query('SELECT estado FROM periodos WHERE id=1').get()).toEqual({estado:'referencia'});
    expect(db.sqlite.query("SELECT datos FROM bitacora WHERE accion='periodo_referencia'").get()).toEqual({datos:'{"motivo":"Histórico sin estados"}'});
    expect(() => db.sqlite.run("INSERT INTO asientos(empresa_id,periodo_id,fecha,descripcion,usuario_id) VALUES(1,1,'2026-02-01','No',1)")).toThrow(/periodo_referencia_terminal/);
    expect(() => db.sqlite.run("UPDATE periodos SET estado='abierto' WHERE id=1")).toThrow(/periodo_referencia_terminal/);
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('rechaza marcar referencia si la apertura incluye cuentas de resultados o dividendos',()=>{
  for (const [tipo,rubro] of [['I','ventas'],['K','costo_ventas'],['G','gastos_operacion'],['C','dividendos']] as const) {
    const dir=mkdtempSync(join(tmpdir(),'referencia-cuenta-'));
    const db=openDatabase(join(dir,'db.sqlite'));
    try {
      db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
      db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
      db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
      const classFields = tipo==='C' ? "'C','D',NULL,'dividendos',0" : tipo==='I' ? "'I','A',NULL,'ventas',0" : tipo==='K' ? "'K','D',NULL,'costo_ventas',0" : "'G','D',NULL,'gastos_operacion',0";
      const code=tipo==='I'?'4000001':tipo==='C'?'3000002':tipo==='K'?'5000001':'6000001';
      db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Capital','C','A',NULL,'capital_social',0),(3,1,'"+code+"','No balance',"+classFields+")");
      const opening=createOpeningBalanceRepository(db);
      expect(opening.saldosInicialesCargar(1,[{cuentaId:1,debito:50,credito:0},{cuentaId:2,debito:0,credito:40},{cuentaId:3,debito:0,credito:10}]).ok).toBe(true);
      expect(opening.periodoAbrir(1,1).ok).toBe(true);
      expect(createPeriodRepository(db).periodoMarcarReferencia(1,{motivo:'Histórico'},1).ok).toBe(false);
      expect(db.sqlite.query('SELECT estado FROM periodos WHERE id=1').get()).toEqual({estado:'abierto'});
    } finally {db.close();rmSync(dir,{recursive:true,force:true});}
  }
});
