import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "../src/db/database";
import { guardarLineaBase, leerLineaBase } from "../src/db/linea-base-repository";
import type { SnapshotLineaBase } from "../src/domain/comparador-linea-base";

const snapshot = (roa: number | null, diferenciaBalance = 0): SnapshotLineaBase => ({
  indicadores: {
    margenUtilidad: null, roa, roe: null, rotacionCxc: null, periodoPromedioCobranza: null,
    rotacionInventario: null, rotacionActivosFijos: null, rotacionActivosTotales: null,
    razonCirculante: null, razonRapida: null, deudasActivos: null, interesGanado: null,
    coberturaCargosFijos: null, utilidadNeta: 12, flujoOperacion: 8, flujoEfectivoLibre: 3,
  },
  diferenciaBalance,
});

describe("persistencia transaccional de línea base", () => {
  test("persiste N/D y sobrevive al reinicio sin regenerarse desde datos vivos", () => {
    const directory = mkdtempSync(join(tmpdir(), "linea-base-"));
    const filename = join(directory, "test.sqlite");
    try {
      let opened = openDatabase(filename);
      const empresaId = opened.sqlite.query<{ id: number }, []>("SELECT id FROM empresas LIMIT 1").get()!.id;
      guardarLineaBase(opened.sqlite, empresaId, snapshot(null, -4));
      opened.sqlite.close(true);

      opened = openDatabase(filename);
      try {
        expect(leerLineaBase(opened.sqlite, empresaId)).toEqual(snapshot(null, -4));
      } finally {
        opened.sqlite.close(true);
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  test("mantiene snapshots aislados por empresa y reemplaza la captura explícitamente", () => {
    const opened = openDatabase(":memory:");
    const id1 = opened.sqlite.query<{ id: number }, []>("SELECT id FROM empresas LIMIT 1").get()!.id;
    const id2 = opened.sqlite.query<{ id: number }, []>("INSERT INTO empresas (nombre, anio_t) VALUES ('Otra', 2031) RETURNING id").get()!.id;
    guardarLineaBase(opened.sqlite, id1, snapshot(1));
    guardarLineaBase(opened.sqlite, id2, snapshot(2));
    guardarLineaBase(opened.sqlite, id1, snapshot(null, 6));
    expect(leerLineaBase(opened.sqlite, id1)).toEqual(snapshot(null, 6));
    expect(leerLineaBase(opened.sqlite, id2)).toEqual(snapshot(2));
    opened.sqlite.close();
  });

  test("revierte reemplazo completo si una escritura falla", () => {
    const opened = openDatabase(":memory:");
    const empresaId = opened.sqlite.query<{ id: number }, []>("SELECT id FROM empresas LIMIT 1").get()!.id;
    guardarLineaBase(opened.sqlite, empresaId, snapshot(1));
    opened.sqlite.run("CREATE TRIGGER rechazar_snapshot BEFORE INSERT ON linea_base WHEN NEW.indicador = 'roa' BEGIN SELECT RAISE(ABORT, 'rechazado'); END");
    expect(() => guardarLineaBase(opened.sqlite, empresaId, snapshot(9))).toThrow();
    expect(leerLineaBase(opened.sqlite, empresaId)).toEqual(snapshot(1));
    opened.sqlite.close();
  });
});
