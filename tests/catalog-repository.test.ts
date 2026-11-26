import { expect, test } from 'bun:test';
import { openDatabase } from '../src/db/database';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CatalogError, createCatalogRepository } from '../src/db/catalog-repository';

test('el catálogo existe en una base nueva y rechaza clasificación NULL incompatible', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catalogo-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    expect(() => db.sqlite.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,'1000001','Caja','A','D',NULL,'efectivo',0)")).toThrow();
    db.sqlite.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,'1000001','Caja','A','D','corriente','efectivo',0)");
    expect(db.sqlite.query('SELECT count(*) AS n FROM catalogo_cuentas').get()).toEqual({ n: 1 });
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('repositorio crea jerarquía, deriva imputable y audita cambios atómicos', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catalogo-repo-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    const repo = createCatalogRepository(db);
    const root = repo.crear({ codigo:'1000000', nombre:'Activo', tipo:'A', naturaleza:'D', padreId:null, circulante:null, rubro:null, contra:false }, 1);
    const leaf = repo.crear({ codigo:'1000001', nombre:'Caja', tipo:'A', naturaleza:'D', padreId:root.id, circulante:'corriente', rubro:'efectivo', contra:false }, 1);
    expect(repo.obtener(root.id)?.imputable).toBe(false);
    expect(repo.obtener(leaf.id)?.imputable).toBe(true);
    expect(repo.listar({ soloImputables:true }).map(x => x.codigo)).toEqual(['1000001']);
    expect(repo.actualizar(leaf.id, { nombre:'Caja chica' }, 1).nombre).toBe('Caja chica');
    expect(repo.listar({ texto:'%', limite:1 })).toEqual([]);
    expect(repo.listar({ padreId:root.id, limite:1, offset:0 }).map(x => x.id)).toEqual([leaf.id]);
    expect(repo.actualizar(leaf.id, { nombre:'Caja chica' }, 1).nombre).toBe('Caja chica');
    try { repo.crear({ codigo:'1000001', nombre:'Otra', tipo:'A', naturaleza:'D', padreId:null, circulante:'corriente', rubro:'efectivo', contra:false }, 1); throw new Error('faltó rechazo'); }
    catch (error) { expect(error).toBeInstanceOf(CatalogError); expect((error as CatalogError).codigo).toBe('DUPLICADO'); }
    expect(() => repo.actualizar(root.id, { naturaleza:'A' }, 1)).toThrow();
    expect(() => repo.crear({ codigo:'1000002', nombre:'Banco', tipo:'A', naturaleza:'D', padreId:root.id, circulante:'corriente', rubro:'efectivo', contra:false }, 999)).toThrow();
    expect(repo.listar().length).toBe(2);
    expect(db.sqlite.query('SELECT revision_libro FROM empresa').get()).toEqual({ revision_libro:3 });
    expect(db.sqlite.query('SELECT count(*) AS n FROM bitacora').get()).toEqual({ n:3 });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('SQL protege jerarquía, clasificación y operaciones inmutables', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catalogo-sql-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    const s = db.sqlite;
    s.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    s.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,contra) VALUES(1,1,'1000000','Grupo','A','D',0)");
    s.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,padre_id,circulante,rubro,contra) VALUES(2,1,'1000002','Caja','A','D',1,'corriente','efectivo',0)");
    expect(() => s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,padre_id,contra) VALUES(1,'1000001','Menor','A','D',1,0)")).toThrow('catalogo_orden');
    expect(() => s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,padre_id,contra) VALUES(1,'1000003','Hija hoja','A','D',2,0)")).toThrow('catalogo_padre_invalido');
    expect(() => s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,padre_id,contra) VALUES(1,'2000001','Otro tipo','P','A',1,0)")).toThrow('catalogo_padre_invalido');
    expect(() => s.run("UPDATE catalogo_cuentas SET codigo='1000004' WHERE id=2")).toThrow('catalogo_inmutable');
    expect(() => s.run('UPDATE catalogo_cuentas SET padre_id=NULL WHERE id=2')).toThrow('catalogo_inmutable');
    expect(() => s.run("UPDATE catalogo_cuentas SET naturaleza='A' WHERE id=1")).toThrow('catalogo_grupo');
    s.run("UPDATE catalogo_cuentas SET naturaleza='D', nombre='Grupo editado' WHERE id=1");
    expect(() => s.run('DELETE FROM catalogo_cuentas WHERE id=2')).toThrow('catalogo_no_delete');
    s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,contra) VALUES(1,'1000001','Raíz menor','A','D',0)");
    for (const values of ["'2000002','P','A','corriente','proveedores',0", "'3000000','C','A',NULL,'capital_social',0", "'4000000','I','D',NULL,'ventas',1", "'6000000','G','D',NULL,'impuestos',0"]) s.run(`INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,${values.replace(',', ",'Ejemplo',")})`);
    expect(() => s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,'2000003','Mal','P','A',NULL,'proveedores',0)")).toThrow();
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('error de auditoría y desbordamiento revierten actualización y revisión', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catalogo-rollback-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    const repo = createCatalogRepository(db);
    const cuenta = repo.crear({ codigo:'1000000', nombre:'Caja', tipo:'A', naturaleza:'D', padreId:null, circulante:'corriente', rubro:'efectivo', contra:false }, 1);
    db.sqlite.run("CREATE TRIGGER fallo_auditoria BEFORE INSERT ON bitacora BEGIN SELECT RAISE(ABORT,'fallo'); END");
    expect(() => repo.actualizar(cuenta.id, { nombre:'Otro' }, 1)).toThrow();
    expect(repo.obtener(cuenta.id)?.nombre).toBe('Caja');
    expect(db.sqlite.query('SELECT revision_libro FROM empresa').get()).toEqual({ revision_libro:1 });
    db.sqlite.run('UPDATE empresa SET revision_libro=9007199254740991');
    expect(() => repo.actualizar(cuenta.id, { nombre:'Otro' }, 1)).toThrow();
    expect(repo.obtener(cuenta.id)?.nombre).toBe('Caja');
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('rechaza añadir hijos y reclasificar cuentas con líneas incluso borrador', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catalogo-usado-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    db.sqlite.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    db.sqlite.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2024,'2024-01-01','2024-12-31')");
    const repo = createCatalogRepository(db);
    const group = repo.crear({ codigo:'1000000', nombre:'Grupo', tipo:'A', naturaleza:'D', padreId:null, circulante:null, rubro:null, contra:false }, 1);
    const used = repo.crear({ codigo:'1000001', nombre:'Caja', tipo:'A', naturaleza:'D', padreId:group.id, circulante:'corriente', rubro:'efectivo', contra:false }, 1);
    db.sqlite.run("INSERT INTO asientos(id,empresa_id,periodo_id,fecha,descripcion,usuario_id) VALUES(1,1,1,'2024-01-01','Borrador',1)");
    db.sqlite.run('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,1,?,1,0)', [used.id]);
    expect(() => repo.crear({ codigo:'1000002', nombre:'Hija', tipo:'A', naturaleza:'D', padreId:used.id, circulante:'corriente', rubro:'efectivo', contra:false }, 1)).toThrow('Cuenta con movimientos o saldo inicial no puede tener hijas');
    expect(() => repo.actualizar(used.id, { rubro:'valores_negociables' }, 1)).toThrow('Clasificación inmutable: cuenta con movimientos o saldo inicial');
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('triggers SQL impiden hijas y reclasificación de cuentas con movimientos', () => {
  const dir = mkdtempSync(join(tmpdir(), 'catalogo-triggers-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    const s = db.sqlite;
    s.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
    s.run("INSERT INTO usuarios(id,empresa_id,usuario,hash) VALUES(1,1,'admin','hash')");
    s.run("INSERT INTO periodos(id,empresa_id,ejercicio,fecha_ini,fecha_fin) VALUES(1,1,2024,'2024-01-01','2024-12-31')");
    s.run("INSERT INTO catalogo_cuentas(id,empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,1,'1000001','Caja','A','D','corriente','efectivo',0),(2,1,'3000001','Capital','C','A',NULL,'capital_social',0)");
    s.run("INSERT INTO asientos(id,empresa_id,periodo_id,fecha,descripcion,usuario_id) VALUES(1,1,1,'2024-01-01','Borrador',1)");
    s.run('INSERT INTO lineas_asiento(empresa_id,asiento_id,cuenta_id,debito,credito) VALUES(1,1,1,1,0)');
    expect(() => s.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,padre_id,circulante,rubro,contra) VALUES(1,'1000002','Hija','A','D',1,'corriente','efectivo',0)")).toThrow('catalogo_cuenta_usada_hija');
    expect(() => s.run("UPDATE catalogo_cuentas SET rubro='valores_negociables' WHERE id=1")).toThrow('catalogo_cuenta_usada_clasificacion');
    expect(s.query('SELECT count(*) AS n FROM catalogo_cuentas').get()).toEqual({ n:2 });
    expect(s.query("SELECT rubro FROM catalogo_cuentas WHERE id=1").get()).toEqual({ rubro:'efectivo' });
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});
