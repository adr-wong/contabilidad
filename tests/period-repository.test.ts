import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createPeriodRepository } from '../src/db/period-repository';
import { createOpeningBalanceRepository } from '../src/db/opening-balance-repository';
import { createJournalRepository } from '../src/db/journal-repository';
import { createLedgerRepository } from '../src/db/ledger-repository';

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

test('04-F cierre y reapertura preservan dos ciclos y mantienen solo el cierre activo', () => {
  const dir=mkdtempSync(join(tmpdir(),'cierre-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Retenidas','C','A',NULL,'utilidades_retenidas',0),(3,1,'4000001','Ventas','I','A',NULL,'ventas',0),(4,1,'6000001','Gastos','G','D',NULL,'gastos_operacion',0)");
    const periods=createPeriodRepository(db);
    const journal=createJournalRepository(db);
    const add=(description:string, lines:{cuentaId:number;debito:number;credito:number}[])=>{
      const draft=journal.crearBorrador({periodoId:1,fecha:'2026-06-01',descripcion:description,lineas:lines},1);
      expect(draft.ok).toBe(true);
      if(draft.ok) expect(journal.registrar(draft.valor,1).ok).toBe(true);
    };
    add('Ingreso inicial',[{cuentaId:1,debito:100,credito:0},{cuentaId:3,debito:0,credito:100}]);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:2},1)).toMatchObject({ok:true});
    expect(periods.periodoReabrir(1,{motivo:'Corrección'},1).ok).toBe(true);
    add('Corrección',[{cuentaId:4,debito:30,credito:0},{cuentaId:1,debito:0,credito:30}]);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:2},1).ok).toBe(true);
    const history=db.sqlite.query("SELECT tipo,revierte_id FROM asientos WHERE tipo IN ('cierre','reversion') ORDER BY id").all();
    expect(history).toHaveLength(3);
    expect(periods.listar()[0]).toMatchObject({estado:'cerrado',cierreActivoId:expect.any(Number)});
    expect(db.sqlite.query('SELECT count(*) AS n FROM asientos WHERE tipo=\'cierre\' AND estado=\'registrado\'').get()).toEqual({n:2});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('04-H fallo de auditoría revierte reapertura completa y el cierre no se revierte por el comando normal', () => {
  const dir=mkdtempSync(join(tmpdir(),'reapertura-atomic-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Retenidas','C','A',NULL,'utilidades_retenidas',0),(3,1,'4000001','Ventas','I','A',NULL,'ventas',0)");
    const journal=createJournalRepository(db), periods=createPeriodRepository(db);
    const draft=journal.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Venta',lineas:[{cuentaId:1,debito:20,credito:0},{cuentaId:3,debito:0,credito:20}]},1);
    if(draft.ok) journal.registrar(draft.valor,1);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:2},1).ok).toBe(true);
    const closeId=periods.listar()[0]!.cierreActivoId!;
    expect(journal.asientoRevertir(closeId,{motivo:'No por comando normal'},1)).toMatchObject({ok:false,error:{codigo:'ASIENTO_INEXISTENTE'}});
    expect(()=>db.sqlite.run("UPDATE periodos SET estado='abierto',cierre_activo_id=NULL WHERE id=1")).toThrow(/reapertura_sin_reversion/);
    db.sqlite.run("CREATE TRIGGER falla_auditoria_reapertura BEFORE INSERT ON bitacora WHEN NEW.accion='periodo_reabrir' BEGIN SELECT RAISE(ABORT,'fallo_auditoria'); END");
    expect(periods.periodoReabrir(1,{motivo:'Revisión'},1).ok).toBe(false);
    expect(periods.listar()[0]).toMatchObject({estado:'cerrado',cierreActivoId:closeId});
    expect(db.sqlite.query("SELECT count(*) AS n FROM asientos WHERE tipo='reversion'").get()).toEqual({n:0});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('reversión SQL directa del cierre no deja el periodo cerrado y rechaza si hay otro periodo cerrado después', () => {
  const dir=mkdtempSync(join(tmpdir(),'reversion-sql-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31'),(2,1,2027,'2027-01-01','2027-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Retenidas','C','A',NULL,'utilidades_retenidas',0),(3,1,'4000001','Ventas','I','A',NULL,'ventas',0)");
    const periods=createPeriodRepository(db), journal=createJournalRepository(db);
    const draft=journal.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Venta',lineas:[{cuentaId:1,debito:20,credito:0},{cuentaId:3,debito:0,credito:20}]},1);
    if(draft.ok) journal.registrar(draft.valor,1);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:2},1).ok).toBe(true);
    let cierre=periods.listar()[0]!.cierreActivoId!;
    const reversaDirecta=()=>{
      const reversal=(db.sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id,revierte_id) SELECT empresa_id,periodo_id,fecha,'reversion','borrador','Directa',usuario_id,id FROM asientos WHERE id=? RETURNING id").get(cierre) as {id:number}).id;
      db.sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito,descripcion) SELECT empresa_id,?,cuenta_id,credito,debito,descripcion FROM lineas_asiento WHERE asiento_id=?').run(reversal,cierre);
      db.sqlite.query("UPDATE asientos SET estado='registrado',numero=(SELECT coalesce(max(numero),0)+1 FROM asientos WHERE estado='registrado') WHERE id=?").run(reversal);
    };
    reversaDirecta();
    expect(db.sqlite.query('SELECT estado,cierre_activo_id FROM periodos WHERE id=1').get()).toEqual({estado:'abierto',cierre_activo_id:null});
    const correction=journal.crearBorrador({periodoId:1,fecha:'2026-03-01',descripcion:'Corrección',lineas:[{cuentaId:1,debito:3,credito:0},{cuentaId:3,debito:0,credito:3}]},1);
    if(correction.ok) journal.registrar(correction.valor,1);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:2},1).ok).toBe(true);
    cierre=periods.listar()[0]!.cierreActivoId!;
    const laterDraft=journal.crearBorrador({periodoId:2,fecha:'2027-02-01',descripcion:'Venta posterior',lineas:[{cuentaId:1,debito:5,credito:0},{cuentaId:3,debito:0,credito:5}]},1);
    if(laterDraft.ok) journal.registrar(laterDraft.valor,1);
    expect(periods.periodoCerrar(2,{cuentaRetenidasId:2},1).ok).toBe(true);
    expect(()=>reversaDirecta()).toThrow();
    expect(db.sqlite.query('SELECT estado,cierre_activo_id FROM periodos WHERE id=1').get()).toEqual({estado:'cerrado',cierre_activo_id:cierre});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('cierre cancela pérdida y dividendos, debitando retenidas', () => {
  const dir=mkdtempSync(join(tmpdir(),'cierre-perdida-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Retenidas','C','A',NULL,'utilidades_retenidas',0),(3,1,'6000001','Gastos','G','D',NULL,'gastos_operacion',0),(4,1,'3000002','Dividendos','C','D',NULL,'dividendos',0)");
    const journal=createJournalRepository(db), periods=createPeriodRepository(db), ledger=createLedgerRepository(db);
    const draft=journal.crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Pérdida y dividendos',lineas:[{cuentaId:3,debito:70,credito:0},{cuentaId:4,debito:10,credito:0},{cuentaId:1,debito:0,credito:80}]},1);
    if(draft.ok) journal.registrar(draft.valor,1);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:2},1).ok).toBe(true);
    const balances=ledger.balanza(1).filas;
    expect(balances.find(x=>x.cuentaId===2)).toMatchObject({finalDebito:80,finalCredito:0});
    expect(balances.filter(x=>x.cuentaId===3||x.cuentaId===4).every(x=>x.finalDebito===0&&x.finalCredito===0)).toBe(true);
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('la defensa SQL rechaza cierres balanceados que no cancelan los saldos registrados', () => {
  for (const cierreLines of [
    [[4,100,0],[2,0,100]], // Cuenta de gastos sin saldo.
    [[3,0,100],[2,100,0]], // Signo invertido.
    [[2,100,0],[2,0,100]], // Cuenta de retenidas duplicada para ocultar la omisión.
    [[3,100,0],[3,0,100]], // Cuentas permitidas adicionales, con cierre balanceado.
    [[3,0,50],[3,0,50],[2,100,0]], // Cuenta esperada duplicada.
    [[3,100,0],[2,0,100],[4,1,0],[2,0,1]], // Línea de más pese a cancelar la diferencia.
  ] as [number, number, number][][]) {
    const dir=mkdtempSync(join(tmpdir(),'cierre-sql-adversarial-'));
    const db=openDatabase(join(dir,'db.sqlite'));
    try {
      db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
      db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
      db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
      db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Retenidas','C','A',NULL,'utilidades_retenidas',0),(3,1,'4000001','Ventas','I','A',NULL,'ventas',0),(4,1,'6000001','Gastos','G','D',NULL,'gastos_operacion',0)");
      const activity=createJournalRepository(db).crearBorrador({periodoId:1,fecha:'2026-02-01',descripcion:'Venta',lineas:[{cuentaId:1,debito:100,credito:0},{cuentaId:3,debito:0,credito:100}]},1);
      if(activity.ok) expect(createJournalRepository(db).registrar(activity.valor,1).ok).toBe(true);
      const cierre=(db.sqlite.query("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id) VALUES(1,1,'2026-12-31','cierre','borrador','Cierre directo',1) RETURNING id").get() as {id:number}).id;
      for (const [cuenta,debito,credito] of cierreLines) db.sqlite.query('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,?,?,?,?)').run(cierre,cuenta,debito,credito);
      expect(()=>db.sqlite.query("UPDATE asientos SET estado='registrado',numero=2 WHERE id=?").run(cierre)).toThrow(/cierre_invalido/);
      expect(db.sqlite.query('SELECT estado FROM asientos WHERE id=?').get(cierre)).toEqual({estado:'borrador'});
    } finally {db.close();rmSync(dir,{recursive:true,force:true});}
  }
});

test('cierre rechaza agregados no seguros y revierte asientos, líneas y correlativo',()=>{
  const dir=mkdtempSync(join(tmpdir(),'cierre-overflow-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Retenidas','C','A',NULL,'utilidades_retenidas',0),(3,1,'4000001','Ventas','I','A',NULL,'ventas',0)");
    db.sqlite.run("INSERT INTO asientos(empresa_id,periodo_id,fecha,tipo,estado,descripcion,usuario_id) VALUES(1,1,'2026-02-01','normal','borrador','grande',1),(1,1,'2026-02-02','normal','borrador','grande',1)");
    db.sqlite.run('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,1,1,4503599627370496,0),(1,1,3,0,4503599627370496),(1,2,1,4503599627370496,0),(1,2,3,0,4503599627370496)');
    db.sqlite.run("UPDATE asientos SET estado='registrado',numero=1 WHERE id=1");
    db.sqlite.run("UPDATE asientos SET estado='registrado',numero=2 WHERE id=2");
    const result=createPeriodRepository(db).periodoCerrar(1,{cuentaRetenidasId:2},1);
    expect(result).toMatchObject({ok:false,error:{codigo:'DESBORDAMIENTO'}});
    expect(db.sqlite.query("SELECT count(*) AS n FROM asientos WHERE tipo='cierre'").get()).toEqual({n:0});
    expect(db.sqlite.query('SELECT estado,cierre_activo_id FROM periodos WHERE id=1').get()).toEqual({estado:'abierto',cierre_activo_id:null});
  } finally {db.close();rmSync(dir,{recursive:true,force:true});}
});

test('04-K el cierre requiere una cuenta explícita de retenidas y actividad cancelable',()=>{
  const dir=mkdtempSync(join(tmpdir(),'cierre-destino-'));
  const db=openDatabase(join(dir,'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2026)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2026,'2026-01-01','2026-12-31')");
    db.sqlite.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'3000001','Retenidas 1','C','A',NULL,'utilidades_retenidas',0),(2,1,'3000002','Retenidas 2','C','A',NULL,'utilidades_retenidas',0)");
    const periods=createPeriodRepository(db);
    expect(periods.periodoCerrar(1,{} as {cuentaRetenidasId:number},1).ok).toBe(false);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:999},1).ok).toBe(false);
    expect(periods.periodoCerrar(1,{cuentaRetenidasId:1},1).ok).toBe(false);
    expect(db.sqlite.query("SELECT count(*) AS n FROM asientos WHERE tipo='cierre'").get()).toEqual({n:0});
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
