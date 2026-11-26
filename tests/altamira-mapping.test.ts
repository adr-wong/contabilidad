import { test, expect } from 'bun:test';
import { openDatabase } from '../src/db/database';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCatalogRepository, CatalogError } from '../src/db/catalog-repository';
import { seedAltamira } from '../src/db/altamira-seed';
import { createSecurityRepository } from '../src/db/security-repository';
import { spawnSync } from 'node:child_process';

function setup(seed = true) {
  const dir = mkdtempSync(join(tmpdir(), 'altamira-mapeo-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  db.sqlite.run("INSERT INTO empresa(id,nombre,moneda,ejercicio_inicial) VALUES(1,'Empresa','USD',2024)");
  if (seed) seedAltamira(db);
  return { db, close: () => { db.close(); rmSync(dir, { recursive: true, force: true }); } };
}

test('seed Altamira contiene mapeos explícitos, estables y clasificados para 2025 y 2024', () => {
  const { db, close } = setup();
  try {
    const repo = createCatalogRepository(db);
    expect(repo.listarMapeo(2025)).toHaveLength(50);
    expect(repo.listarMapeo(2024)).toHaveLength(50);
    expect(new Set(repo.listarMapeo(2025).map(x => x.filaFuente)).size).toBe(50);
    expect(new Set(repo.listarMapeo(2024).map(x => x.filaFuente)).size).toBe(50);
    expect(new Set(repo.listarMapeo(2025).map(x => x.cuentaId)).size).toBe(50);
    expect(new Set(repo.listarMapeo(2024).map(x => x.cuentaId)).size).toBe(50);
    expect(new Set(repo.listarMapeo(2024).map(x => x.cuentaId))).toEqual(new Set(repo.listarMapeo(2025).map(x => x.cuentaId)));
    const row = repo.resolverFilaAltamira(2025, '2025:01');
    expect(row).toMatchObject({ filaFuente:'2025:01', detalleFuente:'Activos intangibles (software y licencias)', rubro:'intangibles', codigo:'1000001' });
    expect(repo.resolverFilaAltamira(2025, '2025:50').rubro).toBe('ventas');
    expect(repo.resolverFilaAltamira(2024, '2024:001').detalleFuente).toBe('Caja y bancos');
    expect(repo.resolverFilaAltamira(2024, '2024:050').detalleFuente).toBe('Impuesto sobre la renta del periodo');
    expect(() => repo.resolverFilaAltamira(2024, '2024:051')).toThrow(CatalogError);
    expect(repo.listarMapeo(2025).find(x => x.filaFuente === '2025:48')?.rubro).toBe('utilidades_retenidas');
    expect(() => repo.resolverFilaAltamira(2025, 'sin-mapeo')).toThrow(CatalogError);
  } finally { close(); }
});

test('seed explícito es idempotente, no auto-invocado al configurar empresa y preserva equivalencias', () => {
  const dir = mkdtempSync(join(tmpdir(), 'altamira-idempotencia-'));
  const db = openDatabase(join(dir, 'db.sqlite'));
  try {
    const security = createSecurityRepository(db);
    security.configurarEmpresa({ nombre:'Empresa', moneda:'USD', ejercicioInicial:2024 });
    expect(db.sqlite.query('SELECT count(*) AS n FROM altamira_mapeo').get()).toEqual({ n:0 });
    expect(db.sqlite.query('SELECT count(*) AS n FROM catalogo_cuentas').get()).toEqual({ n:0 });
    seedAltamira(db);
    const before = db.sqlite.query('SELECT count(*) AS n FROM catalogo_cuentas').get();
    seedAltamira(db);
    expect(db.sqlite.query('SELECT count(*) AS n FROM catalogo_cuentas').get()).toEqual(before);
    const repo = createCatalogRepository(db);
    const pairs: Array<[string,string]> = [
      ['2024:001','2025:05'],['2024:002','2025:49'],['2024:003','2025:10'],['2024:004','2025:19'],['2024:005','2025:30'],['2024:006','2025:31'],['2024:007','2025:32'],['2024:008','2025:24'],['2024:009','2025:47'],['2024:010','2025:17'],['2024:011','2025:36'],['2024:012','2025:18'],['2024:013','2025:37'],['2024:014','2025:12'],['2024:015','2025:01'],['2024:016','2025:02'],['2024:017','2025:33'],['2024:018','2025:11'],['2024:019','2025:16'],['2024:020','2025:23'],['2024:021','2025:28'],['2024:022','2025:40'],['2024:023','2025:15'],['2024:024','2025:41'],['2024:025','2025:04'],['2024:026','2025:06'],['2024:027','2025:07'],['2024:028','2025:48'],['2024:029','2025:14'],['2024:030','2025:50'],['2024:031','2025:13'],['2024:032','2025:08'],['2024:033','2025:34'],['2024:034','2025:09'],['2024:035','2025:45'],['2024:036','2025:46'],['2024:037','2025:42'],['2024:038','2025:03'],['2024:039','2025:44'],['2024:040','2025:43'],['2024:041','2025:35'],['2024:042','2025:26'],['2024:043','2025:20'],['2024:044','2025:38'],['2024:045','2025:22'],['2024:046','2025:21'],['2024:047','2025:29'],['2024:048','2025:25'],['2024:049','2025:39'],['2024:050','2025:27'],
    ];
    for (const [oldRow,newRow] of pairs) expect(repo.resolverFilaAltamira(2024,oldRow).cuentaId).toBe(repo.resolverFilaAltamira(2025,newRow).cuentaId);
    const mapped = repo.listarMapeo(2025);
    for (const row of mapped) {
      const prefix: Record<string,string> = { A:'1',P:'2',C:'3',I:'4',K:'5',G:'6' };
      expect(row.codigo).toMatch(/^[1-6][0-9A-F]{6}$/);
      expect(row.codigo[0]).toBe(prefix[row.tipo]!);
    }
  } finally { db.close(); rmSync(dir, { recursive:true, force:true }); }
});

test('comando CLI seed-altamira opera sobre --db y termina sin iniciar servidor', () => {
  const dir = mkdtempSync(join(tmpdir(), 'altamira-cli-seed-'));
  const path = join(dir, 'cli.sqlite');
  const db = openDatabase(path);
  createSecurityRepository(db).configurarEmpresa({ nombre:'Empresa CLI', moneda:'USD', ejercicioInicial:2024 });
  db.close();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const run = spawnSync('bun', ['run', 'src/server/index.ts', 'seed-altamira', '--db', path], { encoding:'utf8', timeout:10000 });
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('Catálogo Altamira');
    }
    const verify = openDatabase(path);
    expect(verify.sqlite.query('SELECT count(*) AS n FROM altamira_mapeo').get()).toEqual({ n:100 });
    expect(verify.sqlite.query('SELECT count(*) AS n FROM catalogo_cuentas').get()).toEqual({ n:50 });
    verify.close();
  } finally { rmSync(dir, { recursive:true, force:true }); }
});

test('un choque con catálogo previo falla atómicamente sin apropiarse de una cuenta', () => {
  const { db, close } = setup(false);
  try {
    db.sqlite.run("INSERT INTO catalogo_cuentas(empresa_id,codigo,nombre,tipo,naturaleza,circulante,rubro,contra) VALUES(1,'1000001','Cuenta previa','A','D','no_corriente','intangibles',0)");
    expect(() => seedAltamira(db)).toThrow();
    expect(db.sqlite.query('SELECT count(*) AS n FROM catalogo_cuentas').get()).toEqual({n:1});
    expect(db.sqlite.query('SELECT count(*) AS n FROM altamira_mapeo').get()).toEqual({n:0});
  } finally { close(); }
});

test('SQL directo impide FK inexistente y fila fuente duplicada', () => {
  const { db, close } = setup();
  try {
    const repo = createCatalogRepository(db);
    const mapped = repo.listarMapeo(2025)[0]!;
    expect(() => db.sqlite.run("INSERT INTO altamira_mapeo(empresa_id,ejercicio,fila_fuente,cuenta_id,detalle_fuente) VALUES(1,2025,'duplicada',999999,'X')")).toThrow();
    expect(() => db.sqlite.query('INSERT INTO altamira_mapeo(empresa_id,ejercicio,fila_fuente,cuenta_id,detalle_fuente) VALUES(1,?,?,?,?)').run(2025,mapped.filaFuente,mapped.cuentaId,mapped.detalleFuente)).toThrow();
  } finally { close(); }
});
