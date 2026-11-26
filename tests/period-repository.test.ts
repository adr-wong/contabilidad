import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/db/database';
import { createPeriodRepository } from '../src/db/period-repository';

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
