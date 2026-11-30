import { describe, expect, test } from "bun:test";
import { openDatabase } from "../src/db/database";
import { crearApi } from "../src/api/app";
import { MARCADOR_CASO_GENERICO } from "../src/api/acciones";
import type { DatosEmpresaInput } from "../src/api/contratos";
import type {
  Conexion,
  DatosEmpresaLeidos,
  ResultadoEmpresa,
} from "../src/api/consultas";
import {
  altamiraFixture,
  genericFixture,
  type CasoFixture,
} from "../src/db/seed-fixtures";
import { guardarLineaBase } from "../src/db/linea-base-repository";
import type { SnapshotLineaBase } from "../src/domain/comparador-linea-base";

type Api = ReturnType<typeof crearApi>;

interface OpcionesSolicitud {
  readonly origen?: string;
  readonly contentType?: string | null;
}

async function conApi<T>(
  prueba: (contexto: { conexion: Conexion; api: Api }) => Promise<T>,
): Promise<T> {
  const conexion = openDatabase(":memory:");
  try {
    return await prueba({ conexion, api: crearApi(conexion) });
  } finally {
    conexion.sqlite.close();
  }
}

function solicitud(
  ruta: string,
  metodo: string,
  cuerpo?: unknown,
  opciones: OpcionesSolicitud = {},
): Request {
  const headers = new Headers();
  if (opciones.contentType !== null) {
    headers.set("content-type", opciones.contentType ?? "application/json");
  }
  if (opciones.origen !== undefined) headers.set("origin", opciones.origen);
  const body =
    cuerpo === undefined
      ? undefined
      : typeof cuerpo === "string"
        ? cuerpo
        : JSON.stringify(cuerpo);
  return new Request(`http://localhost${ruta}`, { method: metodo, headers, body });
}

function enviar(
  api: Api,
  ruta: string,
  metodo: string,
  cuerpo?: unknown,
  opciones?: OpcionesSolicitud,
): Promise<Response> {
  return api(solicitud(ruta, metodo, cuerpo, opciones));
}

async function leerJson<T>(respuesta: Response): Promise<T> {
  return (await respuesta.json()) as T;
}

function idAltamira(conexion: Conexion): number {
  return conexion.sqlite
    .query<{ id: number }, [string]>(
      "SELECT id FROM empresas WHERE nombre = ? ORDER BY id LIMIT 1",
    )
    .get(altamiraFixture.empresa.nombre)!.id;
}

function contar(conexion: Conexion, tabla: string): number {
  return conexion.sqlite
    .query<{ total: number }, []>(`SELECT COUNT(*) AS total FROM ${tabla}`)
    .get()!.total;
}

function marcador(conexion: Conexion): string | null {
  return (
    conexion.sqlite
      .query<{ value: string }, [string]>(
        "SELECT value FROM app_metadata WHERE key = ?",
      )
      .get(MARCADOR_CASO_GENERICO)?.value ?? null
  );
}

function propietario(conexion: Conexion, empresaId: number): string | null {
  return (
    conexion.sqlite
      .query<{ value: string }, [string]>(
        "SELECT value FROM app_metadata WHERE key = ?",
      )
      .get(`fixture-owner:${empresaId}`)?.value ?? null
  );
}

function conteos(conexion: Conexion) {
  return {
    empresas: contar(conexion, "empresas"),
    cuentas: contar(conexion, "cuentas"),
    productos: contar(conexion, "productos"),
    parametros: contar(conexion, "parametros"),
    industria: contar(conexion, "industria"),
    lineaBase: contar(conexion, "linea_base"),
    metadatos: contar(conexion, "app_metadata"),
  };
}

function datosDesdeFixture(fixture: CasoFixture): DatosEmpresaInput {
  return {
    empresa: { ...fixture.empresa },
    cuentas: fixture.cuentas.map((cuenta) => ({ ...cuenta })),
    productos: fixture.productos.map((producto) => ({ ...producto })),
    parametros: {
      tasaIsr: fixture.parametros.tasaIsr,
      diasAnio: fixture.parametros.diasAnio,
      accionesT: fixture.parametros.accionesT,
      accionesT1: fixture.parametros.accionesT1,
      valorNominal: fixture.parametros.valorNominal,
      precioMercado: fixture.parametros.precioMercado,
      umbralAmarillo: fixture.parametros.umbralAmarillo,
      cifrasPublicadasT1: fixture.parametros.cifrasPublicadasT1 ?? null,
    },
    industria: fixture.industria.map((fila) => ({
      indicador:
        fila.indicador as DatosEmpresaInput["industria"][number]["indicador"],
      valor: fila.valor,
    })),
  };
}

async function resultados(api: Api, id: number): Promise<ResultadoEmpresa> {
  const respuesta = await enviar(api, `/api/empresas/${id}/resultados`, "GET");
  expect(respuesta.status).toBe(200);
  return leerJson<ResultadoEmpresa>(respuesta);
}

async function datos(api: Api, id: number): Promise<DatosEmpresaLeidos> {
  const respuesta = await enviar(api, `/api/empresas/${id}/datos`, "GET");
  expect(respuesta.status).toBe(200);
  return leerJson<DatosEmpresaLeidos>(respuesta);
}

function snapshot(roa: number, diferenciaBalance = 0): SnapshotLineaBase {
  return {
    indicadores: {
      margenUtilidad: null,
      roa,
      roe: null,
      rotacionCxc: null,
      periodoPromedioCobranza: null,
      rotacionInventario: null,
      rotacionActivosFijos: null,
      rotacionActivosTotales: null,
      razonCirculante: null,
      razonRapida: null,
      deudasActivos: null,
      interesGanado: null,
      coberturaCargosFijos: null,
      utilidadNeta: 1,
      flujoOperacion: 2,
      flujoEfectivoLibre: 3,
    },
    diferenciaBalance,
  };
}

describe("POST /api/importar", () => {
  test("importa un caso completo sin ids, devuelve 201 con ids y coincide con el oráculo", async () => {
    await conApi(async ({ conexion, api }) => {
      const altamiraId = idAltamira(conexion);
      const altamiraAntes = await resultados(api, altamiraId);
      const antesEmpresas = contar(conexion, "empresas");

      const respuesta = await enviar(
        api,
        "/api/importar",
        "POST",
        datosDesdeFixture(genericFixture),
      );
      expect(respuesta.status).toBe(201);

      const importada = await leerJson<DatosEmpresaLeidos>(respuesta);
      expect(importada.empresa.id).toBeGreaterThan(0);
      expect(importada.empresa.nombre).toBe(genericFixture.empresa.nombre);
      expect(importada.empresa.anioT).toBe(genericFixture.empresa.anioT);
      expect(importada.cuentas).toHaveLength(genericFixture.cuentas.length);
      expect(importada.productos).toHaveLength(genericFixture.productos.length);
      expect(importada.industria).toHaveLength(genericFixture.industria.length);
      expect(importada.cuentas.every((c) => c.id > 0 && c.empresaId === importada.empresa.id)).toBe(true);
      expect(importada.productos.every((p) => p.id > 0 && p.empresaId === importada.empresa.id)).toBe(true);
      expect(importada.parametros.id).toBeGreaterThan(0);

      expect(contar(conexion, "empresas")).toBe(antesEmpresas + 1);

      const calculado = await resultados(api, importada.empresa.id);
      expect(calculado.estadoResultados.t.utilidadNeta).toBe(222_600);
      expect(calculado.flujoEfectivo.t.flujoOperacion).toBe(147_600);
      expect(calculado.razones.razones).toHaveLength(13);
      // La importación no captura línea base: la captura es explícita.
      expect(calculado.lineaBase).toBeNull();
      expect(calculado.comparacion).toBeNull();

      const altamiraDespues = await resultados(api, altamiraId);
      expect(altamiraDespues.empresa.nombre).toBe(altamiraFixture.empresa.nombre);
      expect(altamiraDespues.estadoResultados.t.utilidadNeta).toBe(
        altamiraAntes.estadoResultados.t.utilidadNeta,
      );
    });
  });

  test("acepta listas vacías de cuentas, productos e industria sin lanzar", async () => {
    await conApi(async ({ api }) => {
      const respuesta = await enviar(api, "/api/importar", "POST", {
        empresa: { nombre: "Vacía, S.A.", anioT: 2032 },
        cuentas: [],
        productos: [],
        parametros: {},
        industria: [],
      });
      expect(respuesta.status).toBe(201);
      const importada = await leerJson<DatosEmpresaLeidos>(respuesta);
      expect(importada.cuentas).toEqual([]);
      expect(importada.productos).toEqual([]);
      expect(importada.industria).toEqual([]);

      const calculado = await resultados(api, importada.empresa.id);
      expect(calculado.estadoResultados.t.utilidadNeta).toBe(0);
      expect(calculado.razones.razones).toHaveLength(13);
    });
  });

  test("valida TODO antes de escribir: un error no deja filas parciales", async () => {
    await conApi(async ({ conexion, api }) => {
      const base = datosDesdeFixture(genericFixture);
      const antes = {
        empresas: contar(conexion, "empresas"),
        cuentas: contar(conexion, "cuentas"),
        productos: contar(conexion, "productos"),
        parametros: contar(conexion, "parametros"),
        industria: contar(conexion, "industria"),
      };

      const casos: unknown[] = [
        { ...base, empresa: { ...base.empresa, nombre: "" } },
        { ...base, cuentas: [{ ...base.cuentas[0]!, debeT: -1 }] },
        { ...base, cuentas: [{ ...base.cuentas[0]!, id: 9 }] },
        { ...base, productos: [{ ...base.productos[0]!, empresaId: 9 }] },
        { ...base, industria: [base.industria[0]!, base.industria[0]!] },
        { ...base, extra: true },
        { ...base, empresa: { ...base.empresa, id: 4 } },
      ];

      for (const caso of casos) {
        const respuesta = await enviar(api, "/api/importar", "POST", caso);
        expect(respuesta.status).toBe(422);
        const error = await leerJson<{ error: { codigo: string; detalles?: unknown[] } }>(
          respuesta,
        );
        expect(error.error.codigo).toBe("DATOS_INVALIDOS");
        expect(Array.isArray(error.error.detalles)).toBe(true);
      }

      expect({
        empresas: contar(conexion, "empresas"),
        cuentas: contar(conexion, "cuentas"),
        productos: contar(conexion, "productos"),
        parametros: contar(conexion, "parametros"),
        industria: contar(conexion, "industria"),
      }).toEqual(antes);
    });
  });
});

describe("POST /api/casos/generico", () => {
  test("la primera carga inserta una empresa nueva, guarda marcador/propiedad y captura la línea base original", async () => {
    await conApi(async ({ conexion, api }) => {
      const respuesta = await enviar(api, "/api/casos/generico", "POST", {});
      expect(respuesta.status).toBe(200);

      const cargada = await leerJson<DatosEmpresaLeidos>(respuesta);
      expect(cargada.empresa.nombre).toBe(genericFixture.empresa.nombre);
      expect(cargada.cuentas).toHaveLength(27);
      expect(cargada.productos).toHaveLength(3);
      expect(marcador(conexion)).toBe(String(cargada.empresa.id));

      const calculado = await resultados(api, cargada.empresa.id);
      expect(calculado.estadoResultados.t.utilidadNeta).toBe(222_600);
      expect(calculado.lineaBase).not.toBeNull();
      expect(calculado.lineaBase!.indicadores.utilidadNeta).toBe(222_600);
      expect(calculado.lineaBase!.indicadores.flujoOperacion).toBe(147_600);
      expect(calculado.comparacion).not.toBeNull();
      expect(calculado.comparacion!.descuadre.antes).toBe(calculado.balanceGeneral.t.diferencia);
    });
  });

  test("repetir la carga tras editar y renombrar mantiene el id, vuelve al oráculo y no toca otra empresa", async () => {
    await conApi(async ({ conexion, api }) => {
      const primera = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );
      const idGenerico = primera.empresa.id;
      const altamiraId = idAltamira(conexion);
      const altamiraAntes = await resultados(api, altamiraId);
      const empresasAntes = contar(conexion, "empresas");

      conexion.sqlite.run("UPDATE empresas SET nombre = 'Renombrada mutable' WHERE id = ?", [
        idGenerico,
      ]);
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = haber_t + 999 WHERE empresa_id = ? AND nombre = 'Ventas'",
        [idGenerico],
      );
      expect((await resultados(api, idGenerico)).estadoResultados.t.ventasBrutas).toBe(4_200_999);

      const segunda = await enviar(api, "/api/casos/generico", "POST", {});
      expect(segunda.status).toBe(200);
      const recargada = await leerJson<DatosEmpresaLeidos>(segunda);
      expect(recargada.empresa.id).toBe(idGenerico);
      expect(recargada.empresa.nombre).toBe(genericFixture.empresa.nombre);
      expect(recargada.cuentas).toHaveLength(27);
      expect(contar(conexion, "empresas")).toBe(empresasAntes);
      expect(marcador(conexion)).toBe(String(idGenerico));

      const calculado = await resultados(api, idGenerico);
      expect(calculado.estadoResultados.t.utilidadNeta).toBe(222_600);
      expect(calculado.lineaBase!.indicadores.utilidadNeta).toBe(222_600);

      const altamiraDespues = await resultados(api, altamiraId);
      expect(altamiraDespues.empresa.nombre).toBe(altamiraAntes.empresa.nombre);
      expect(altamiraDespues.estadoResultados.t.utilidadNeta).toBe(
        altamiraAntes.estadoResultados.t.utilidadNeta,
      );
    });
  });

  test("un marcador obsoleto responde 409 sin recrear ni borrar empresas", async () => {
    await conApi(async ({ conexion, api }) => {
      const primera = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );
      const empresasAntes = contar(conexion, "empresas");
      const cuentasAntes = contar(conexion, "cuentas");
      const altamiraId = idAltamira(conexion);
      const altamiraAntes = await resultados(api, altamiraId);

      conexion.sqlite.run("UPDATE app_metadata SET value = '999999' WHERE key = ?", [
        MARCADOR_CASO_GENERICO,
      ]);

      const respuesta = await enviar(api, "/api/casos/generico", "POST", {});
      expect(respuesta.status).toBe(409);
      const error = await leerJson<{ error: { codigo: string } }>(respuesta);
      expect(error.error.codigo).toBe("CONFLICTO");

      expect(contar(conexion, "empresas")).toBe(empresasAntes);
      expect(contar(conexion, "cuentas")).toBe(cuentasAntes);
      expect(marcador(conexion)).toBe("999999");
      expect((await resultados(api, primera.empresa.id)).estadoResultados.t.utilidadNeta).toBe(222_600);
      expect((await resultados(api, altamiraId)).estadoResultados.t.utilidadNeta).toBe(
        altamiraAntes.estadoResultados.t.utilidadNeta,
      );
    });
  });

  test("la primera carga nunca adopta una empresa importada con el mismo nombre y año", async () => {
    await conApi(async ({ conexion, api }) => {
      const importada = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/importar", "POST", datosDesdeFixture(genericFixture)),
      );
      const idImportada = importada.empresa.id;
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = haber_t + 999 WHERE empresa_id = ? AND nombre = 'Ventas'",
        [idImportada],
      );
      const empresasAntes = contar(conexion, "empresas");

      const respuesta = await enviar(api, "/api/casos/generico", "POST", {});
      expect(respuesta.status).toBe(200);
      const generica = await leerJson<DatosEmpresaLeidos>(respuesta);
      expect(generica.empresa.id).not.toBe(idImportada);
      expect(contar(conexion, "empresas")).toBe(empresasAntes + 1);
      expect(propietario(conexion, generica.empresa.id)).toBe("generico");
      expect(propietario(conexion, idImportada)).toBeNull();

      // La empresa importada conserva intacta su edición.
      expect((await resultados(api, idImportada)).estadoResultados.t.ventasBrutas).toBe(4_200_999);
      expect((await resultados(api, generica.empresa.id)).estadoResultados.t.utilidadNeta).toBe(222_600);
      expect(marcador(conexion)).toBe(String(generica.empresa.id));
    });
  });

  test("un marcador redirigido a una empresa ajena existente responde 409 sin borrar nada", async () => {
    await conApi(async ({ conexion, api }) => {
      await enviar(api, "/api/casos/generico", "POST", {});
      const altamiraId = idAltamira(conexion);
      const altamiraAntes = await resultados(api, altamiraId);
      const antes = conteos(conexion);

      conexion.sqlite.run("UPDATE app_metadata SET value = ? WHERE key = ?", [
        String(altamiraId),
        MARCADOR_CASO_GENERICO,
      ]);

      const respuesta = await enviar(api, "/api/casos/generico", "POST", {});
      expect(respuesta.status).toBe(409);
      expect((await leerJson<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
        "CONFLICTO",
      );

      expect(conteos(conexion)).toEqual(antes);
      expect(marcador(conexion)).toBe(String(altamiraId));
      const altamiraDespues = await resultados(api, altamiraId);
      expect(altamiraDespues.empresa.nombre).toBe(altamiraAntes.empresa.nombre);
      expect(altamiraDespues.estadoResultados.t.utilidadNeta).toBe(
        altamiraAntes.estadoResultados.t.utilidadNeta,
      );
    });
  });

  test("sin propiedad de origen el marcador genérico responde 409 sin tocar datos", async () => {
    await conApi(async ({ conexion, api }) => {
      const primera = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );
      const id = primera.empresa.id;
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = haber_t + 999 WHERE empresa_id = ? AND nombre = 'Ventas'",
        [id],
      );
      conexion.sqlite.run("DELETE FROM app_metadata WHERE key = ?", [
        `fixture-owner:${id}`,
      ]);
      const antes = conteos(conexion);

      const respuesta = await enviar(api, "/api/casos/generico", "POST", {});
      expect(respuesta.status).toBe(409);
      expect(conteos(conexion)).toEqual(antes);
      expect(marcador(conexion)).toBe(String(id));
      expect((await resultados(api, id)).estadoResultados.t.ventasBrutas).toBe(4_200_999);
    });
  });
});

describe("POST /api/casos/restaurar-inicial", () => {
  test("restaura Altamira y recaptura la línea base original sin afectar otras empresas", async () => {
    await conApi(async ({ conexion, api }) => {
      const altamiraId = idAltamira(conexion);
      const generico = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );
      const genericoAntes = await resultados(api, generico.empresa.id);

      conexion.sqlite.run("UPDATE empresas SET nombre = 'Altamira alterada' WHERE id = ?", [
        altamiraId,
      ]);
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = 1 WHERE empresa_id = ? AND nombre = 'Ventas brutas'",
        [altamiraId],
      );
      guardarLineaBase(conexion.sqlite, altamiraId, snapshot(0.9, 123));

      const respuesta = await enviar(api, "/api/casos/restaurar-inicial", "POST", {});
      expect(respuesta.status).toBe(200);
      const restaurada = await leerJson<DatosEmpresaLeidos>(respuesta);
      expect(restaurada.empresa.id).toBe(altamiraId);
      expect(restaurada.empresa.nombre).toBe(altamiraFixture.empresa.nombre);
      expect(restaurada.cuentas).toHaveLength(altamiraFixture.cuentas.length);

      const calculado = await resultados(api, altamiraId);
      expect(calculado.estadoResultados.t.utilidadNeta).toBe(208_500);
      expect(calculado.lineaBase).not.toBeNull();
      expect(calculado.lineaBase!.indicadores.utilidadNeta).toBe(208_500);
      expect(calculado.lineaBase!.indicadores.flujoOperacion).toBe(194_500);

      const genericoDespues = await resultados(api, generico.empresa.id);
      expect(genericoDespues.empresa.nombre).toBe(genericoAntes.empresa.nombre);
      expect(genericoDespues.estadoResultados.t.utilidadNeta).toBe(
        genericoAntes.estadoResultados.t.utilidadNeta,
      );
    });
  });

  test("un marcador inicial redirigido a una empresa ajena existente responde 409 sin borrar nada", async () => {
    await conApi(async ({ conexion, api }) => {
      const altamiraId = idAltamira(conexion);
      const generico = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );
      const genericoAntes = await resultados(api, generico.empresa.id);
      const antes = conteos(conexion);

      conexion.sqlite.run(
        "UPDATE app_metadata SET value = ? WHERE key = 'default-case-seeded-v1'",
        [String(generico.empresa.id)],
      );

      const respuesta = await enviar(api, "/api/casos/restaurar-inicial", "POST", {});
      expect(respuesta.status).toBe(409);
      expect((await leerJson<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
        "CONFLICTO",
      );

      expect(conteos(conexion)).toEqual(antes);
      expect(propietario(conexion, altamiraId)).toBe("inicial");
      expect(propietario(conexion, generico.empresa.id)).toBe("generico");
      const genericoDespues = await resultados(api, generico.empresa.id);
      expect(genericoDespues.empresa.nombre).toBe(genericoAntes.empresa.nombre);
      expect(genericoDespues.estadoResultados.t.utilidadNeta).toBe(
        genericoAntes.estadoResultados.t.utilidadNeta,
      );
    });
  });

  test("sin propiedad de origen la restauración inicial responde 409 sin tocar datos", async () => {
    await conApi(async ({ conexion, api }) => {
      const altamiraId = idAltamira(conexion);
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = 1 WHERE empresa_id = ? AND nombre = 'Ventas brutas'",
        [altamiraId],
      );
      conexion.sqlite.run("DELETE FROM app_metadata WHERE key = ?", [
        `fixture-owner:${altamiraId}`,
      ]);
      const antes = conteos(conexion);

      const respuesta = await enviar(api, "/api/casos/restaurar-inicial", "POST", {});
      expect(respuesta.status).toBe(409);
      expect(conteos(conexion)).toEqual(antes);
      expect((await resultados(api, altamiraId)).estadoResultados.t.utilidadNeta).not.toBe(208_500);
    });
  });
});

describe("línea base por empresa", () => {
  test("GET devuelve null, POST fija el cálculo actual y DELETE borra solo esa empresa", async () => {
    await conApi(async ({ conexion, api }) => {
      const altamiraId = idAltamira(conexion);
      const otra = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );

      const inicial = await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "GET");
      expect(inicial.status).toBe(200);
      expect(await leerJson<SnapshotLineaBase | null>(inicial)).toBeNull();

      const fijada = await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "POST", {});
      expect(fijada.status).toBe(200);
      const snapshotFijado = await leerJson<SnapshotLineaBase>(fijada);
      expect(snapshotFijado.indicadores.utilidadNeta).toBe(208_500);
      expect(snapshotFijado.indicadores.flujoOperacion).toBe(194_500);

      const releida = await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "GET");
      expect(await leerJson<SnapshotLineaBase>(releida)).toEqual(snapshotFijado);

      const calculado = await resultados(api, altamiraId);
      expect(calculado.lineaBase).toEqual(snapshotFijado);
      expect(calculado.comparacion!.descuadre.antes).toBe(snapshotFijado.diferenciaBalance);

      const borrada = await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "DELETE");
      expect(borrada.status).toBe(204);
      expect(await borrada.text()).toBe("");
      expect(
        await leerJson<SnapshotLineaBase | null>(
          await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "GET"),
        ),
      ).toBeNull();
      expect((await resultados(api, altamiraId)).comparacion).toBeNull();

      // La base de la otra empresa no se toca.
      expect((await resultados(api, otra.empresa.id)).lineaBase).not.toBeNull();
    });
  });

  test("la comparación refleja cambios posteriores sin sobrescribir la base fijada", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const fijada = await leerJson<SnapshotLineaBase>(
        await enviar(api, `/api/empresas/${id}/linea-base`, "POST", {}),
      );

      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 50000 WHERE empresa_id = ? AND nombre = 'Gastos por intereses'",
        [id],
      );

      const primera = await resultados(api, id);
      const antes = primera.comparacion!.indicadores.find((i) => i.codigo === "utilidadNeta")!;
      expect(antes.antes).toBe(fijada.indicadores.utilidadNeta);
      expect(antes.despues).toBe(171_000);
      expect(antes.direccion).toBe("baja");
      expect(primera.lineaBase).toEqual(fijada);

      const segunda = await resultados(api, id);
      expect(segunda.lineaBase).toEqual(fijada);
      expect(segunda.comparacion!.indicadores.find((i) => i.codigo === "utilidadNeta")!.antes).toBe(
        fijada.indicadores.utilidadNeta,
      );
      expect(
        await leerJson<SnapshotLineaBase>(
          await enviar(api, `/api/empresas/${id}/linea-base`, "GET"),
        ),
      ).toEqual(fijada);
    });
  });

  test("fijar con descuadre no bloquea la captura ni los resultados", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 5000 WHERE empresa_id = ? AND nombre = 'Caja y bancos'",
        [id],
      );

      const respuesta = await enviar(api, `/api/empresas/${id}/linea-base`, "POST", {});
      expect(respuesta.status).toBe(200);
      const capturada = await leerJson<SnapshotLineaBase>(respuesta);
      expect(capturada.diferenciaBalance).toBe(5_000);

      const calculado = await resultados(api, id);
      expect(calculado.balanceGeneral.t.diferencia).toBe(5_000);
      expect(calculado.razones.razones).toHaveLength(13);
      expect(calculado.comparacion!.descuadre.antes).toBe(5_000);
    });
  });
});

describe("errores de las acciones", () => {
  test("400 para ids inválidos en línea base", async () => {
    await conApi(async ({ api }) => {
      for (const id of ["abc", "0", "-1", "1.5"]) {
        for (const metodo of ["GET", "POST", "DELETE"]) {
          const respuesta = await enviar(
            api,
            `/api/empresas/${id}/linea-base`,
            metodo,
            metodo === "POST" ? {} : undefined,
          );
          expect(respuesta.status).toBe(400);
          expect((await leerJson<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
            "ID_INVALIDO",
          );
        }
      }
    });
  });

  test("404 para empresa inexistente en línea base", async () => {
    await conApi(async ({ api }) => {
      for (const metodo of ["GET", "POST", "DELETE"]) {
        const respuesta = await enviar(
          api,
          "/api/empresas/999999/linea-base",
          metodo,
          metodo === "POST" ? {} : undefined,
        );
        expect(respuesta.status).toBe(404);
      }
    });
  });

  test("405 con Allow correcto", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const casos = [
        { ruta: "/api/importar", metodo: "GET", allow: "POST" },
        { ruta: "/api/casos/generico", metodo: "GET", allow: "POST" },
        { ruta: "/api/casos/restaurar-inicial", metodo: "GET", allow: "POST" },
        { ruta: `/api/empresas/${id}/linea-base`, metodo: "PUT", allow: "GET, POST, DELETE" },
      ];
      for (const caso of casos) {
        const respuesta = await enviar(api, caso.ruta, caso.metodo);
        expect(respuesta.status).toBe(405);
        expect(respuesta.headers.get("Allow")).toBe(caso.allow);
      }
    });
  });

  test("415 sin application/json en POST de acciones y línea base", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const casos: Array<{ ruta: string; cuerpo: unknown }> = [
        { ruta: "/api/importar", cuerpo: datosDesdeFixture(genericFixture) },
        { ruta: "/api/casos/generico", cuerpo: {} },
        { ruta: "/api/casos/restaurar-inicial", cuerpo: {} },
        { ruta: `/api/empresas/${id}/linea-base`, cuerpo: {} },
      ];
      for (const caso of casos) {
        const sinTipo = await enviar(api, caso.ruta, "POST", caso.cuerpo, {
          contentType: null,
        });
        expect(sinTipo.status).toBe(415);
        const texto = await enviar(api, caso.ruta, "POST", caso.cuerpo, {
          contentType: "text/plain",
        });
        expect(texto.status).toBe(415);
      }
    });
  });

  test("400 para JSON malformado", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      for (const ruta of ["/api/importar", "/api/casos/generico", `/api/empresas/${id}/linea-base`]) {
        const respuesta = await enviar(api, ruta, "POST", "{");
        expect(respuesta.status).toBe(400);
        expect((await leerJson<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
          "JSON_INVALIDO",
        );
      }
    });
  });

  test("422 para acciones POST con argumentos: solo se admite {}", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const rutas = [
        "/api/casos/generico",
        "/api/casos/restaurar-inicial",
        `/api/empresas/${id}/linea-base`,
      ];
      for (const ruta of rutas) {
        for (const cuerpo of [{ foo: 1 }, [], [{ foo: 1 }], 3, true]) {
          const respuesta = await enviar(api, ruta, "POST", cuerpo);
          expect(respuesta.status).toBe(422);
          expect((await leerJson<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
            "DATOS_INVALIDOS",
          );
        }
      }
    });
  });

  test("403 con Origin ajeno y permite el propio en todas las mutaciones", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const rutas: Array<{ ruta: string; metodo: string; cuerpo?: unknown }> = [
        { ruta: "/api/importar", metodo: "POST", cuerpo: datosDesdeFixture(genericFixture) },
        { ruta: "/api/casos/generico", metodo: "POST", cuerpo: {} },
        { ruta: "/api/casos/restaurar-inicial", metodo: "POST", cuerpo: {} },
        { ruta: `/api/empresas/${id}/linea-base`, metodo: "POST", cuerpo: {} },
        { ruta: `/api/empresas/${id}/linea-base`, metodo: "DELETE" },
      ];
      const empresasAntes = contar(conexion, "empresas");
      for (const caso of rutas) {
        const ajeno = await enviar(api, caso.ruta, caso.metodo, caso.cuerpo, {
          origen: "http://malicioso.example",
        });
        expect(ajeno.status).toBe(403);
        expect((await leerJson<{ error: { codigo: string } }>(ajeno)).error.codigo).toBe(
          "ORIGEN_NO_PERMITIDO",
        );
        const propio = await enviar(api, caso.ruta, caso.metodo, caso.cuerpo, {
          origen: "http://localhost",
        });
        expect(propio.status).not.toBe(403);
      }
      // Ninguna mutación con Origin ajeno escribió; las propias crearon la
      // importación y el caso genérico como empresas separadas.
      expect(contar(conexion, "empresas")).toBe(empresasAntes + 2);
    });
  });
});

describe("rollback de carga y restauración con la captura de línea base", () => {
  const triggerLineaBase =
    "CREATE TRIGGER reject_base BEFORE INSERT ON linea_base BEGIN SELECT RAISE(ABORT, 'base rechazada'); END";

  async function esperarErrorInterno(respuesta: Response): Promise<void> {
    expect(respuesta.status).toBe(500);
    expect((await leerJson<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
      "ERROR_INTERNO",
    );
  }

  test("si falla la captura, la primera carga genérica no deja filas huérfanas", async () => {
    await conApi(async ({ conexion, api }) => {
      const antes = conteos(conexion);
      conexion.sqlite.run(triggerLineaBase);

      await esperarErrorInterno(await enviar(api, "/api/casos/generico", "POST", {}));

      expect(conteos(conexion)).toEqual(antes);
      expect(marcador(conexion)).toBeNull();
      expect(
        conexion.sqlite
          .query("SELECT COUNT(*) AS total FROM empresas WHERE nombre = ?")
          .get(genericFixture.empresa.nombre),
      ).toEqual({ total: 0 });
      // Solo sobrevive la propiedad del caso inicial ya existente.
      expect(propietario(conexion, idAltamira(conexion))).toBe("inicial");
      expect(
        conexion.sqlite
          .query("SELECT COUNT(*) AS total FROM app_metadata WHERE key LIKE 'fixture-owner:%'")
          .get(),
      ).toEqual({ total: 1 });
    });
  });

  test("si falla la captura, restaurar el genérico revierte datos, base y marcador", async () => {
    await conApi(async ({ conexion, api }) => {
      const primera = await leerJson<DatosEmpresaLeidos>(
        await enviar(api, "/api/casos/generico", "POST", {}),
      );
      const id = primera.empresa.id;
      const baseAntes = await enviar(api, `/api/empresas/${id}/linea-base`, "GET");
      const snapshotAntes = await leerJson<SnapshotLineaBase>(baseAntes);
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = haber_t + 999 WHERE empresa_id = ? AND nombre = 'Ventas'",
        [id],
      );
      const antes = conteos(conexion);
      conexion.sqlite.run(triggerLineaBase);

      await esperarErrorInterno(await enviar(api, "/api/casos/generico", "POST", {}));

      expect(conteos(conexion)).toEqual(antes);
      expect(marcador(conexion)).toBe(String(id));
      expect(propietario(conexion, id)).toBe("generico");
      expect((await resultados(api, id)).estadoResultados.t.ventasBrutas).toBe(4_200_999);
      expect(
        await leerJson<SnapshotLineaBase>(
          await enviar(api, `/api/empresas/${id}/linea-base`, "GET"),
        ),
      ).toEqual(snapshotAntes);
    });
  });

  test("si falla la captura, restaurar el inicial revierte el fixture completo y la base", async () => {
    await conApi(async ({ conexion, api }) => {
      const altamiraId = idAltamira(conexion);
      await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "POST", {});
      const snapshotAntes = await leerJson<SnapshotLineaBase>(
        await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "GET"),
      );
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = 1 WHERE empresa_id = ? AND nombre = 'Ventas brutas'",
        [altamiraId],
      );
      const antes = conteos(conexion);
      conexion.sqlite.run(triggerLineaBase);

      await esperarErrorInterno(
        await enviar(api, "/api/casos/restaurar-inicial", "POST", {}),
      );

      expect(conteos(conexion)).toEqual(antes);
      expect(propietario(conexion, altamiraId)).toBe("inicial");
      expect(
        conexion.sqlite
          .query("SELECT haber_t FROM cuentas WHERE empresa_id = ? AND nombre = 'Ventas brutas'")
          .get(altamiraId),
      ).toEqual({ haber_t: 1 });
      expect(
        await leerJson<SnapshotLineaBase>(
          await enviar(api, `/api/empresas/${altamiraId}/linea-base`, "GET"),
        ),
      ).toEqual(snapshotAntes);
    });
  });
});
