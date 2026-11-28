import { describe, expect, test } from "bun:test";
import { openDatabase } from "../src/db/database";
import { crearApi } from "../src/api/app";
import { parametrosSchema, type ParametrosInput } from "../src/api/contratos";
import { guardarLineaBase } from "../src/db/linea-base-repository";
import type {
  Conexion,
  DatosEmpresaLeidos,
  ResultadoEmpresa,
} from "../src/api/consultas";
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

async function cuerpo<T>(respuesta: Response): Promise<T> {
  return (await respuesta.json()) as T;
}

async function datos(api: Api, id: number): Promise<DatosEmpresaLeidos> {
  const respuesta = await enviar(api, `/api/empresas/${id}/datos`, "GET");
  expect(respuesta.status).toBe(200);
  return cuerpo<DatosEmpresaLeidos>(respuesta);
}

async function resultados(api: Api, id: number): Promise<ResultadoEmpresa> {
  const respuesta = await enviar(api, `/api/empresas/${id}/resultados`, "GET");
  expect(respuesta.status).toBe(200);
  return cuerpo<ResultadoEmpresa>(respuesta);
}

function idAltamira(conexion: Conexion): number {
  return conexion.sqlite
    .query<{ id: number }, []>("SELECT id FROM empresas ORDER BY id LIMIT 1")
    .get()!.id;
}

function contar(conexion: Conexion, tabla: string): number {
  return conexion.sqlite
    .query<{ total: number }, []>(`SELECT COUNT(*) AS total FROM ${tabla}`)
    .get()!.total;
}

function snapshot(roa: number): SnapshotLineaBase {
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
    diferenciaBalance: 0,
  };
}

async function crearEmpresa(api: Api, nombre = "Empresa de prueba, S.A."): Promise<number> {
  const respuesta = await enviar(api, "/api/empresas", "POST", {
    nombre,
    anioT: 2030,
  });
  expect(respuesta.status).toBe(201);
  return (await cuerpo<{ id: number }>(respuesta)).id;
}

describe("POST /api/empresas", () => {
  test("crea la empresa y su fila de parámetros nulos en una transacción", async () => {
    await conApi(async ({ conexion, api }) => {
      const respuesta = await enviar(api, "/api/empresas", "POST", {
        nombre: "  Nueva Comercial, S.A.  ",
        anioT: 2031,
      });
      expect(respuesta.status).toBe(201);

      const empresa = await cuerpo<{ id: number; nombre: string; anioT: number }>(
        respuesta,
      );
      expect(empresa.id).toBeGreaterThan(0);
      expect(empresa.nombre).toBe("Nueva Comercial, S.A.");
      expect(empresa.anioT).toBe(2031);

      const leidos = await datos(api, empresa.id);
      expect(leidos.cuentas).toEqual([]);
      expect(leidos.productos).toEqual([]);
      expect(leidos.industria).toEqual([]);
      expect(leidos.parametros.id).toBeGreaterThan(0);
      const { id: _id, ...sinId } = leidos.parametros;
      expect(sinId).toEqual(parametrosSchema.parse({}));

      const fila = conexion.sqlite
        .query<
          { total: number; nulos: number },
          [number]
        >(
          `SELECT COUNT(*) AS total,
                  SUM(CASE WHEN tasa_isr IS NULL AND dias_anio IS NULL
                            AND acciones_t IS NULL AND acciones_t1 IS NULL
                            AND valor_nominal IS NULL AND precio_mercado IS NULL
                            AND umbral_amarillo IS NULL
                            AND cifras_publicadas_t1 IS NULL THEN 1 ELSE 0 END) AS nulos
             FROM parametros WHERE empresa_id = ?`,
        )
        .get(empresa.id)!;
      expect(fila.total).toBe(1);
      expect(fila.nulos).toBe(1);
    });
  });

  test("rechaza cuerpos inválidos con 422 y no inserta empresas", async () => {
    await conApi(async ({ conexion, api }) => {
      const antes = contar(conexion, "empresas");
      const casos: unknown[] = [
        { nombre: "", anioT: 2030 },
        { nombre: "Acme", anioT: 2 },
        { nombre: "Acme", anioT: 2030, id: 9 },
        { nombre: "Acme", anioT: 2030, empresaId: 9 },
        { nombre: "Acme", anioT: 2030, extra: true },
      ];
      for (const caso of casos) {
        const respuesta = await enviar(api, "/api/empresas", "POST", caso);
        expect(respuesta.status).toBe(422);
        const error = await cuerpo<{
          error: { codigo: string; mensaje: string; detalles?: unknown[] };
        }>(respuesta);
        expect(error.error.codigo).toBe("DATOS_INVALIDOS");
        expect(error.error.mensaje.length).toBeGreaterThan(0);
        expect(Array.isArray(error.error.detalles)).toBe(true);
        expect(JSON.stringify(error)).not.toContain("SQLITE");
      }
      expect(contar(conexion, "empresas")).toBe(antes);
    });
  });

  test("exige Content-Type application/json (con charset) y 415 en otro tipo", async () => {
    await conApi(async ({ api }) => {
      const sinTipo = await enviar(
        api,
        "/api/empresas",
        "POST",
        { nombre: "Acme", anioT: 2030 },
        { contentType: null },
      );
      expect(sinTipo.status).toBe(415);

      const texto = await enviar(
        api,
        "/api/empresas",
        "POST",
        { nombre: "Acme", anioT: 2030 },
        { contentType: "text/plain" },
      );
      expect(texto.status).toBe(415);

      const conCharset = await enviar(
        api,
        "/api/empresas",
        "POST",
        { nombre: "Acme", anioT: 2030 },
        { contentType: "application/json; charset=utf-8" },
      );
      expect(conCharset.status).toBe(201);
    });
  });

  test("400 para JSON malformado o vacío", async () => {
    await conApi(async ({ api }) => {
      for (const crudo of ["{", "", "[1,"]) {
        const respuesta = await enviar(api, "/api/empresas", "POST", crudo);
        expect(respuesta.status).toBe(400);
        const error = await cuerpo<{ error: { codigo: string } }>(respuesta);
        expect(error.error.codigo).toBe("JSON_INVALIDO");
      }
    });
  });

  test("403 si Origin no coincide con la URL; cliente local sin Origin permitido", async () => {
    await conApi(async ({ conexion, api }) => {
      const antes = contar(conexion, "empresas");
      const ajeno = await enviar(
        api,
        "/api/empresas",
        "POST",
        { nombre: "Acme", anioT: 2030 },
        { origen: "http://malicioso.example" },
      );
      expect(ajeno.status).toBe(403);
      expect(contar(conexion, "empresas")).toBe(antes);

      const propio = await enviar(
        api,
        "/api/empresas",
        "POST",
        { nombre: "Acme", anioT: 2030 },
        { origen: "http://localhost" },
      );
      expect(propio.status).toBe(201);

      const local = await enviar(api, "/api/empresas", "POST", {
        nombre: "Otra, S.A.",
        anioT: 2030,
      });
      expect(local.status).toBe(201);
    });
  });
});

describe("PATCH /api/empresas/:id", () => {
  test("actualiza solo los campos enviados", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api, "Original, S.A.");
      const respuesta = await enviar(api, `/api/empresas/${id}`, "PATCH", {
        nombre: "Renombrada, S.A.",
      });
      expect(respuesta.status).toBe(200);
      const empresa = await cuerpo<{ id: number; nombre: string; anioT: number }>(
        respuesta,
      );
      expect(empresa).toEqual({ id, nombre: "Renombrada, S.A.", anioT: 2030 });

      const soloAnio = await enviar(api, `/api/empresas/${id}`, "PATCH", {
        anioT: 2035,
      });
      expect(soloAnio.status).toBe(200);
      expect(await cuerpo<{ id: number; nombre: string; anioT: number }>(soloAnio)).toEqual({
        id,
        nombre: "Renombrada, S.A.",
        anioT: 2035,
      });
    });
  });

  test("rechaza PATCH vacío, ids en el cuerpo, extras y valores inválidos", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = await crearEmpresa(api, "Intacta, S.A.");
      const antes = conexion.sqlite
        .query<{ nombre: string; anio_t: number }, [number]>(
          "SELECT nombre, anio_t FROM empresas WHERE id = ?",
        )
        .get(id);
      for (const caso of [
        {},
        { id: 999 },
        { empresaId: 999 },
        { extra: 1 },
        { nombre: "  " },
        { anioT: 1 },
      ]) {
        const respuesta = await enviar(api, `/api/empresas/${id}`, "PATCH", caso);
        expect(respuesta.status).toBe(422);
      }
      const despues = conexion.sqlite
        .query<{ nombre: string; anio_t: number }, [number]>(
          "SELECT nombre, anio_t FROM empresas WHERE id = ?",
        )
        .get(id);
      expect(despues).toEqual(antes);
    });
  });

  test("404 para empresa inexistente y 400 para id inválido", async () => {
    await conApi(async ({ api }) => {
      const inexistente = await enviar(api, "/api/empresas/999999", "PATCH", {
        nombre: "Nadie",
      });
      expect(inexistente.status).toBe(404);

      for (const id of ["abc", "0", "-1", "1.5"]) {
        const respuesta = await enviar(api, `/api/empresas/${id}`, "PATCH", {
          nombre: "Nadie",
        });
        expect(respuesta.status).toBe(400);
        const error = await cuerpo<{ error: { codigo: string } }>(respuesta);
        expect(error.error.codigo).toBe("ID_INVALIDO");
      }
    });
  });

  test("405 con Allow: PATCH para otros métodos", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const respuesta = await enviar(api, `/api/empresas/${id}`, "GET");
      expect(respuesta.status).toBe(405);
      expect(respuesta.headers.get("Allow")).toBe("PATCH");
    });
  });
});

describe("CRUD de cuentas", () => {
  test("crea, actualiza y elimina una cuenta", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);

      const creada = await enviar(api, `/api/empresas/${id}/cuentas`, "POST", {
        nombre: "Caja",
        rubro: "AC-CAJA",
        debeT: 100,
        haberT: 0,
        saldoT1: 80,
        saldoT2: 70,
      });
      expect(creada.status).toBe(201);
      const fila = await cuerpo<{
        id: number;
        empresaId: number;
        nombre: string;
        rubro: string | null;
        debeT: number;
        haberT: number;
        saldoT1: number;
        saldoT2: number;
      }>(creada);
      expect(fila.empresaId).toBe(id);
      expect(fila.id).toBeGreaterThan(0);
      expect(fila.nombre).toBe("Caja");

      const actualizada = await enviar(
        api,
        `/api/empresas/${id}/cuentas/${fila.id}`,
        "PATCH",
        { debeT: 500 },
      );
      expect(actualizada.status).toBe(200);
      expect(await cuerpo<typeof fila>(actualizada)).toEqual({
        ...fila,
        debeT: 500,
      });

      const eliminada = await enviar(
        api,
        `/api/empresas/${id}/cuentas/${fila.id}`,
        "DELETE",
      );
      expect(eliminada.status).toBe(204);
      expect(await eliminada.text()).toBe("");

      expect((await datos(api, id)).cuentas).toEqual([]);
    });
  });

  test("aplica defaults al crear y preserva campos omitidos al actualizar", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const creada = await enviar(api, `/api/empresas/${id}/cuentas`, "POST", {
        nombre: "Sin importes",
        rubro: null,
      });
      expect(creada.status).toBe(201);
      const fila = await cuerpo<{
        id: number;
        debeT: number;
        haberT: number;
        saldoT1: number;
        saldoT2: number;
      }>(creada);
      expect(fila).toMatchObject({ debeT: 0, haberT: 0, saldoT1: 0, saldoT2: 0 });

      const patch = await enviar(
        api,
        `/api/empresas/${id}/cuentas/${fila.id}`,
        "PATCH",
        { haberT: 250 },
      );
      expect(patch.status).toBe(200);
      expect(await cuerpo<typeof fila>(patch)).toEqual({ ...fila, haberT: 250 });
    });
  });

  test("acepta rubro null o desconocido y VA-7 lo reporta", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const creada = await enviar(api, `/api/empresas/${id}/cuentas`, "POST", {
        nombre: "Cuenta rara",
        rubro: "ZZ-DESCONOCIDO",
        debeT: 10,
      });
      expect(creada.status).toBe(201);
      const fila = await cuerpo<{ id: number }>(creada);

      const aNulo = await enviar(
        api,
        `/api/empresas/${id}/cuentas/${fila.id}`,
        "PATCH",
        { rubro: null },
      );
      expect(aNulo.status).toBe(200);
      expect((await cuerpo<{ rubro: string | null }>(aNulo)).rubro).toBeNull();

      const resultado = await resultados(api, id);
      expect(resultado.validaciones.find((v) => v.id === "VA-7")?.cumple).toBe(false);
      expect(resultado.alertas.some((a) => a.id === "VA-7")).toBe(true);
    });
  });

  test("aísla empresas: una fila ajena responde 404", async () => {
    await conApi(async ({ api }) => {
      const propietaria = await crearEmpresa(api, "Dueña, S.A.");
      const ajena = await crearEmpresa(api, "Ajena, S.A.");
      const creada = await enviar(
        api,
        `/api/empresas/${propietaria}/cuentas`,
        "POST",
        { nombre: "Caja", rubro: "AC-CAJA" },
      );
      const fila = await cuerpo<{ id: number }>(creada);

      const patchAjeno = await enviar(
        api,
        `/api/empresas/${ajena}/cuentas/${fila.id}`,
        "PATCH",
        { debeT: 1 },
      );
      expect(patchAjeno.status).toBe(404);

      const deleteAjeno = await enviar(
        api,
        `/api/empresas/${ajena}/cuentas/${fila.id}`,
        "DELETE",
      );
      expect(deleteAjeno.status).toBe(404);

      const enEmpresa = await datos(api, propietaria);
      expect(enEmpresa.cuentas[0]!.debeT).toBe(0);
    });
  });

  test("entradas inválidas no alteran la base", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = await crearEmpresa(api);
      const creada = await enviar(api, `/api/empresas/${id}/cuentas`, "POST", {
        nombre: "Caja",
        rubro: "AC-CAJA",
        debeT: 10,
      });
      const fila = await cuerpo<{ id: number }>(creada);
      const antes = contar(conexion, "cuentas");

      for (const caso of [
        { debeT: -1 },
        { nombre: "" },
        { id: 3 },
        { empresaId: 3 },
        { extra: 1 },
        {},
      ]) {
        const patch = await enviar(
          api,
          `/api/empresas/${id}/cuentas/${fila.id}`,
          "PATCH",
          caso,
        );
        expect(patch.status).toBe(422);
      }

      const crearInvalida = await enviar(
        api,
        `/api/empresas/${id}/cuentas`,
        "POST",
        { nombre: "Mala", rubro: null, debeT: -1 },
      );
      expect(crearInvalida.status).toBe(422);
      expect(contar(conexion, "cuentas")).toBe(antes);
      expect((await datos(api, id)).cuentas[0]!.debeT).toBe(10);
    });
  });

  test("404 al crear en empresa inexistente y métodos/errores correctos", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const inexistente = await enviar(
        api,
        "/api/empresas/999999/cuentas",
        "POST",
        { nombre: "Caja", rubro: null },
      );
      expect(inexistente.status).toBe(404);

      const metodoColeccion = await enviar(
        api,
        `/api/empresas/${id}/cuentas`,
        "GET",
      );
      expect(metodoColeccion.status).toBe(405);
      expect(metodoColeccion.headers.get("Allow")).toBe("POST");

      const creada = await enviar(
        api,
        `/api/empresas/${id}/cuentas`,
        "POST",
        { nombre: "Caja", rubro: null },
      );
      const fila = await cuerpo<{ id: number }>(creada);
      const metodoFila = await enviar(
        api,
        `/api/empresas/${id}/cuentas/${fila.id}`,
        "POST",
      );
      expect(metodoFila.status).toBe(405);
      expect(metodoFila.headers.get("Allow")).toBe("PATCH, DELETE");
    });
  });
});

describe("CRUD de productos", () => {
  test("crea, actualiza y elimina un producto preservando importes omitidos", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);

      const creado = await enviar(api, `/api/empresas/${id}/productos`, "POST", {
        nombre: "Línea A",
        unidadesT: 10,
        precioT: 25.5,
      });
      expect(creado.status).toBe(201);
      const fila = await cuerpo<{
        id: number;
        empresaId: number;
        nombre: string;
        unidadesT: number;
        precioT: number;
      }>(creado);
      expect(fila.empresaId).toBe(id);

      const patch = await enviar(
        api,
        `/api/empresas/${id}/productos/${fila.id}`,
        "PATCH",
        { precioT: 30 },
      );
      expect(patch.status).toBe(200);
      expect(await cuerpo<typeof fila>(patch)).toEqual({ ...fila, precioT: 30 });

      expect((await datos(api, id)).productos).toHaveLength(1);

      const eliminado = await enviar(
        api,
        `/api/empresas/${id}/productos/${fila.id}`,
        "DELETE",
      );
      expect(eliminado.status).toBe(204);
      expect((await datos(api, id)).productos).toEqual([]);
    });
  });

  test("aísla productos ajenos y rechaza entradas inválidas sin tocar la base", async () => {
    await conApi(async ({ api }) => {
      const propietaria = await crearEmpresa(api, "Dueña, S.A.");
      const ajena = await crearEmpresa(api, "Ajena, S.A.");
      const creado = await enviar(
        api,
        `/api/empresas/${propietaria}/productos`,
        "POST",
        { nombre: "Línea A" },
      );
      const fila = await cuerpo<{ id: number; unidadesT: number }>(creado);
      expect(fila.unidadesT).toBe(0);

      for (const metodo of ["PATCH", "DELETE"]) {
        const respuesta = await enviar(
          api,
          `/api/empresas/${ajena}/productos/${fila.id}`,
          metodo,
          metodo === "PATCH" ? { precioT: 1 } : undefined,
        );
        expect(respuesta.status).toBe(404);
      }

      const invalido = await enviar(
        api,
        `/api/empresas/${propietaria}/productos/${fila.id}`,
        "PATCH",
        { precioT: -1 },
      );
      expect(invalido.status).toBe(422);

      const metodoFila = await enviar(
        api,
        `/api/empresas/${propietaria}/productos/${fila.id}`,
        "GET",
      );
      expect(metodoFila.status).toBe(405);
      expect(metodoFila.headers.get("Allow")).toBe("PATCH, DELETE");
    });
  });
});

describe("PATCH /api/empresas/:id/parametros", () => {
  test("actualiza solo los campos enviados y conserva los demás", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const respuesta = await enviar(
        api,
        `/api/empresas/${id}/parametros`,
        "PATCH",
        { tasaIsr: 0.3 },
      );
      expect(respuesta.status).toBe(200);
      const parametros = await cuerpo<ParametrosInput & { id: number }>(respuesta);
      expect(parametros.tasaIsr).toBe(0.3);
      expect(parametros.diasAnio).toBe(360);
      expect(parametros.accionesT).toBe(200000);
      expect(parametros.umbralAmarillo).toBe(0.1);

      const leidos = await datos(api, id);
      expect(leidos.parametros.tasaIsr).toBe(0.3);
      expect(leidos.parametros.diasAnio).toBe(360);
      expect(parametros.cifrasPublicadasT1).not.toBeNull();
      expect(leidos.parametros.cifrasPublicadasT1).toEqual(
        parametros.cifrasPublicadasT1,
      );
    });
  });

  test("acepta null explícito y hace upsert en una empresa sin fila", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = await crearEmpresa(api);
      const respuesta = await enviar(
        api,
        `/api/empresas/${id}/parametros`,
        "PATCH",
        { tasaIsr: null, diasAnio: 365, cifrasPublicadasT1: null },
      );
      expect(respuesta.status).toBe(200);
      const parametros = await cuerpo<ParametrosInput & { id: number }>(respuesta);
      expect(parametros.tasaIsr).toBeNull();
      expect(parametros.diasAnio).toBe(365);
      expect(parametros.cifrasPublicadasT1).toBeNull();
      expect(parametros.id).toBeGreaterThan(0);

      const filas = conexion.sqlite
        .query<{ total: number }, [number]>(
          "SELECT COUNT(*) AS total FROM parametros WHERE empresa_id = ?",
        )
        .get(id)!;
      expect(filas.total).toBe(1);
    });
  });

  test("rechaza cuerpo vacío, ids/empresaId, extras y tasas fuera de rango", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const antes = await datos(api, id);
      for (const caso of [
        {},
        { id: 1 },
        { empresaId: 1 },
        { extra: 1 },
        { tasaIsr: 1.5 },
        { diasAnio: 0 },
      ]) {
        const respuesta = await enviar(
          api,
          `/api/empresas/${id}/parametros`,
          "PATCH",
          caso,
        );
        expect(respuesta.status).toBe(422);
      }
      expect((await datos(api, id)).parametros.tasaIsr).toBe(
        antes.parametros.tasaIsr,
      );
      expect(contar(conexion, "parametros")).toBeGreaterThan(0);
    });
  });

  test("404 para empresa inexistente", async () => {
    await conApi(async ({ api }) => {
      const respuesta = await enviar(
        api,
        "/api/empresas/999999/parametros",
        "PATCH",
        { tasaIsr: 0.3 },
      );
      expect(respuesta.status).toBe(404);
    });
  });
});

describe("PUT /api/empresas/:id/industria", () => {
  test("reemplaza el conjunto completo de forma transaccional", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const respuesta = await enviar(
        api,
        `/api/empresas/${id}/industria`,
        "PUT",
        [
          { indicador: "roa", valor: 0.07 },
          { indicador: "roe", valor: null },
        ],
      );
      expect(respuesta.status).toBe(200);
      const filas = await cuerpo<
        Array<{ id: number; empresaId: number; indicador: string; valor: number | null }>
      >(respuesta);
      expect(filas).toHaveLength(2);
      expect(filas.map((f) => f.indicador).sort()).toEqual(["roa", "roe"]);
      expect(filas.every((f) => f.empresaId === id && f.id > 0)).toBe(true);

      const reemplazo = await enviar(
        api,
        `/api/empresas/${id}/industria`,
        "PUT",
        [{ indicador: "margenUtilidad", valor: 0.1 }],
      );
      expect(reemplazo.status).toBe(200);
      const leidos = await datos(api, id);
      expect(leidos.industria).toHaveLength(1);
      expect(leidos.industria[0]!.indicador).toBe("margenUtilidad");
      expect(leidos.industria[0]!.valor).toBe(0.1);
    });
  });

  test("acepta un arreglo vacío para limpiar la industria", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      expect((await datos(api, id)).industria.length).toBeGreaterThan(0);
      const respuesta = await enviar(
        api,
        `/api/empresas/${id}/industria`,
        "PUT",
        [],
      );
      expect(respuesta.status).toBe(200);
      expect(await cuerpo<unknown[]>(respuesta)).toEqual([]);
      expect((await datos(api, id)).industria).toEqual([]);
    });
  });

  test("rechaza duplicados, no-arreglos y valores inválidos sin alterar la base", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const antes = (await datos(api, id)).industria;

      const duplicado = await enviar(
        api,
        `/api/empresas/${id}/industria`,
        "PUT",
        [
          { indicador: "roa", valor: 0.1 },
          { indicador: "roa", valor: 0.2 },
        ],
      );
      expect(duplicado.status).toBe(422);

      const noArreglo = await enviar(
        api,
        `/api/empresas/${id}/industria`,
        "PUT",
        { indicador: "roa", valor: 0.1 },
      );
      expect(noArreglo.status).toBe(422);

      const invalido = await enviar(
        api,
        `/api/empresas/${id}/industria`,
        "PUT",
        [{ indicador: "inexistente", valor: 1 }],
      );
      expect(invalido.status).toBe(422);

      expect((await datos(api, id)).industria).toEqual(antes);
    });
  });

  test("404 para empresa inexistente y 405 con Allow: PUT", async () => {
    await conApi(async ({ api }) => {
      const inexistente = await enviar(
        api,
        "/api/empresas/999999/industria",
        "PUT",
        [],
      );
      expect(inexistente.status).toBe(404);

      const id = await crearEmpresa(api);
      const metodo = await enviar(api, `/api/empresas/${id}/industria`, "POST", []);
      expect(metodo.status).toBe(405);
      expect(metodo.headers.get("Allow")).toBe("PUT");
    });
  });
});

describe("PATCH simultáneos sobre la misma fila", () => {
  test("dos PATCH de campos distintos de una cuenta persisten ambos", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const creada = await enviar(api, `/api/empresas/${id}/cuentas`, "POST", {
        nombre: "Caja",
        rubro: "AC-CAJA",
        debeT: 10,
      });
      const fila = await cuerpo<{ id: number }>(creada);

      const [porNombre, porImporte] = await Promise.all([
        enviar(api, `/api/empresas/${id}/cuentas/${fila.id}`, "PATCH", {
          nombre: "Caja renombrada",
        }),
        enviar(api, `/api/empresas/${id}/cuentas/${fila.id}`, "PATCH", {
          debeT: 99,
        }),
      ]);
      expect(porNombre.status).toBe(200);
      expect(porImporte.status).toBe(200);

      const [guardada] = (await datos(api, id)).cuentas;
      expect(guardada!.nombre).toBe("Caja renombrada");
      expect(guardada!.debeT).toBe(99);
    });
  });

  test("dos PATCH de campos distintos de una empresa persisten ambos", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api, "Original, S.A.");

      const [porNombre, porAnio] = await Promise.all([
        enviar(api, `/api/empresas/${id}`, "PATCH", {
          nombre: "Renombrada, S.A.",
        }),
        enviar(api, `/api/empresas/${id}`, "PATCH", { anioT: 2040 }),
      ]);
      expect(porNombre.status).toBe(200);
      expect(porAnio.status).toBe(200);

      const leida = (await datos(api, id)).empresa;
      expect(leida.nombre).toBe("Renombrada, S.A.");
      expect(leida.anioT).toBe(2040);
    });
  });

  test("dos PATCH de campos distintos de un producto persisten ambos", async () => {
    await conApi(async ({ api }) => {
      const id = await crearEmpresa(api);
      const creado = await enviar(api, `/api/empresas/${id}/productos`, "POST", {
        nombre: "Línea A",
        unidadesT: 10,
        precioT: 25,
      });
      const fila = await cuerpo<{ id: number }>(creado);

      const [porNombre, porPrecio] = await Promise.all([
        enviar(api, `/api/empresas/${id}/productos/${fila.id}`, "PATCH", {
          nombre: "Línea B",
        }),
        enviar(api, `/api/empresas/${id}/productos/${fila.id}`, "PATCH", {
          precioT: 30,
        }),
      ]);
      expect(porNombre.status).toBe(200);
      expect(porPrecio.status).toBe(200);

      const [guardado] = (await datos(api, id)).productos;
      expect(guardado!.nombre).toBe("Línea B");
      expect(guardado!.precioT).toBe(30);
    });
  });

  test("dos PATCH de campos distintos de parámetros persisten ambos", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const antes = (await datos(api, id)).parametros;

      const [porTasa, porDias] = await Promise.all([
        enviar(api, `/api/empresas/${id}/parametros`, "PATCH", { tasaIsr: 0.3 }),
        enviar(api, `/api/empresas/${id}/parametros`, "PATCH", { diasAnio: 365 }),
      ]);
      expect(porTasa.status).toBe(200);
      expect(porDias.status).toBe(200);

      const despues = (await datos(api, id)).parametros;
      expect(despues.tasaIsr).toBe(0.3);
      expect(despues.diasAnio).toBe(365);
      expect(despues.accionesT).toBe(antes.accionesT);
      expect(despues.cifrasPublicadasT1).toEqual(antes.cifrasPublicadasT1);
    });
  });
});

describe("ediciones y resultados calculados en vivo", () => {
  test("subir intereses en 50,000 deja UN en 171,000, VA-2 en 50,000 y responde 200", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const fila = conexion.sqlite
        .query<{ id: number; debe_t: number }, [number]>(
          "SELECT id, debe_t FROM cuentas WHERE empresa_id = ? AND nombre = 'Gastos por intereses'",
        )
        .get(id)!;

      const patch = await enviar(
        api,
        `/api/empresas/${id}/cuentas/${fila.id}`,
        "PATCH",
        { debeT: fila.debe_t + 50_000 },
      );
      expect(patch.status).toBe(200);

      const resultado = await resultados(api, id);
      expect(resultado.estadoResultados.t.utilidadNeta).toBe(171_000);
      expect(resultado.balanceGeneral.t.diferencia).toBe(50_000);
      const va2 = resultado.validaciones.find((v) => v.id === "VA-2");
      expect(va2?.cumple).toBe(false);
      expect(resultado.razones.razones).toHaveLength(13);
    });
  });

  test("las ediciones normales no invalidan ni modifican la línea base", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const fijada = snapshot(0.055);
      guardarLineaBase(conexion.sqlite, id, fijada);

      const fila = conexion.sqlite
        .query<{ id: number }, [number]>(
          "SELECT id FROM cuentas WHERE empresa_id = ? ORDER BY id LIMIT 1",
        )
        .get(id)!;
      const patch = await enviar(api, `/api/empresas/${id}/cuentas/${fila.id}`, "PATCH", {
        saldoT1: 1,
      });
      expect(patch.status).toBe(200);

      const resultado = await resultados(api, id);
      expect(resultado.lineaBase).toEqual(fijada);
      expect(resultado.comparacion).not.toBeNull();
    });
  });
});
