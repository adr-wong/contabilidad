import { describe, expect, test } from "bun:test";
import { openDatabase } from "../src/db/database";
import { loadFixture } from "../src/db/seed-loader";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { guardarLineaBase } from "../src/db/linea-base-repository";
import { parametrosSchema } from "../src/api/contratos";
import { crearApi } from "../src/api/app";
import type {
  Conexion,
  ResultadoEmpresa,
  DatosEmpresaLeidos,
} from "../src/api/consultas";
import type { SnapshotLineaBase } from "../src/domain/comparador-linea-base";

type Api = ReturnType<typeof crearApi>;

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

function peticion(api: Api, ruta: string, metodo = "GET"): Promise<Response> {
  return api(new Request(`http://localhost${ruta}`, { method: metodo }));
}

async function cuerpo<T>(respuesta: Response): Promise<T> {
  return (await respuesta.json()) as T;
}

function idAltamira(conexion: Conexion): number {
  return conexion.sqlite
    .query<{ id: number }, []>("SELECT id FROM empresas ORDER BY id LIMIT 1")
    .get()!.id;
}

function crearEmpresa(conexion: Conexion, nombre: string): number {
  return conexion.sqlite
    .query<{ id: number }, [string]>(
      "INSERT INTO empresas (nombre, anio_t) VALUES (?, 2030) RETURNING id",
    )
    .get(nombre)!.id;
}

function snapshot(roa: number | null, diferenciaBalance = 0): SnapshotLineaBase {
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
      utilidadNeta: 12,
      flujoOperacion: 8,
      flujoEfectivoLibre: 3,
    },
    diferenciaBalance,
  };
}

describe("GET /api/empresas/:id/resultados", () => {
  test("Altamira coincide con el oráculo UN 208500 y FO 194500", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const respuesta = await peticion(api, `/api/empresas/${id}/resultados`);
      expect(respuesta.status).toBe(200);

      const datos = await cuerpo<ResultadoEmpresa>(respuesta);
      expect(datos.empresa.nombre).toBe(altamiraFixture.empresa.nombre);
      expect(datos.estadoResultados.t.utilidadNeta).toBe(208_500);
      expect(datos.flujoEfectivo.t.flujoOperacion).toBe(194_500);
      expect(datos.razones.razones).toHaveLength(13);
      expect(datos.dupont.t.roeDirecto).not.toBeNull();
      expect(datos.indicadores.a.escudoFiscal).toBe(106_500);
      expect(datos.comentarios.comentarios).toHaveLength(4);
      expect(datos.comentarios.comentarios[0]!.texto).toContain(
        altamiraFixture.empresa.nombre,
      );
      expect(datos.validaciones.map((v) => v.id)).toEqual([
        "VA-1",
        "VA-2",
        "VA-3",
        "VA-4",
        "VA-5",
        "VA-6",
        "VA-7",
        "VA-8",
        "VA-9",
      ]);
      expect(datos.lineaBase).toBeNull();
      expect(datos.comparacion).toBeNull();
    });
  });

  test("el caso genérico coincide con UN 222600 y FO 147600", async () => {
    await conApi(async ({ conexion, api }) => {
      const { empresaId } = loadFixture(conexion.db, genericFixture);
      const respuesta = await peticion(api, `/api/empresas/${empresaId}/resultados`);
      expect(respuesta.status).toBe(200);

      const datos = await cuerpo<ResultadoEmpresa>(respuesta);
      expect(datos.empresa.nombre).toBe(genericFixture.empresa.nombre);
      expect(datos.estadoResultados.t.utilidadNeta).toBe(222_600);
      expect(datos.flujoEfectivo.t.flujoOperacion).toBe(147_600);
      expect(datos.indicadores.d.productos).toHaveLength(3);
      expect(datos.razones.razones).toHaveLength(13);
    });
  });

  test("refleja cambios SQL directos sin caché entre llamadas", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const primera = await cuerpo<ResultadoEmpresa>(
        await peticion(api, `/api/empresas/${id}/resultados`),
      );
      expect(primera.estadoResultados.t.utilidadNeta).toBe(208_500);

      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = haber_t + 1000 WHERE empresa_id = ? AND nombre = 'Ventas brutas'",
        [id],
      );

      const segunda = await cuerpo<ResultadoEmpresa>(
        await peticion(api, `/api/empresas/${id}/resultados`),
      );
      expect(segunda.estadoResultados.t.ventasBrutas).toBe(9_541_000);
      expect(segunda.estadoResultados.t.utilidadNeta).toBe(209_250);
      expect(segunda.flujoEfectivo.t.flujoOperacion).toBe(195_500);
    });
  });

  test("un descuadre VA-2 no bloquea la respuesta ni las 13 razones", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 5000 WHERE empresa_id = ? AND nombre = 'Caja y bancos'",
        [id],
      );

      const respuesta = await peticion(api, `/api/empresas/${id}/resultados`);
      expect(respuesta.status).toBe(200);
      const datos = await cuerpo<ResultadoEmpresa>(respuesta);
      expect(datos.razones.razones).toHaveLength(13);

      const va2 = datos.validaciones.find((v) => v.id === "VA-2");
      expect(va2?.cumple).toBe(false);
      expect(datos.alertas.some((a) => a.id === "VA-2" && a.nivel === "alerta")).toBe(
        true,
      );
      expect(datos.balanceGeneral.t.diferencia).toBe(5_000);
    });
  });

  test("caso límite L3: ventas netas negativas → razones N/D en gris y reporte N/D", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      // Ventas brutas del año t a 0: con las devoluciones ya cargadas, las
      // ventas netas quedan negativas y las razones se indefinirían.
      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = 0 WHERE empresa_id = ? AND nombre = 'Ventas brutas'",
        [id],
      );

      const datos = await cuerpo<ResultadoEmpresa>(
        await peticion(api, `/api/empresas/${id}/resultados`),
      );
      expect(datos.estadoResultados.t.ventasNetas).toBeLessThan(0);

      const porCodigo = datos.razones.porCodigo;
      expect(porCodigo.margenUtilidad.t.valor).toBeNull();
      expect(porCodigo.margenUtilidad.t.semaforo).toBe("gris");
      expect(porCodigo.periodoPromedioCobranza.t.valor).toBeNull();
      expect(porCodigo.periodoPromedioCobranza.t.semaforo).toBe("gris");
      // Ninguna razón con semáforo verde (el síntoma era un verde con signo invertido).
      expect(datos.razones.razones.filter((r) => r.t.semaforo === "verde")).toHaveLength(0);
      // Du Pont y los comentarios no rompen con N/D.
      expect(datos.dupont.t.margen).toBeNull();
      expect(datos.dupont.t.roe).toBeNull();
      expect(datos.comentarios.comentarios).toHaveLength(4);

      // El reporte publicado muestra N/D en lugar de un valor invertido.
      const csv = await (await peticion(api, `/api/empresas/${id}/exportar/csv`)).text();
      expect(csv).toContain("margenUtilidad");
      expect(csv).toContain("N/D");
    });
  });

  test("reporta cuentas sin clasificar en el resultado y en VA-7", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      conexion.sqlite.run(
        `INSERT INTO cuentas (empresa_id, nombre, rubro, debe_t, haber_t, saldo_t1, saldo_t2)
         VALUES (?, 'Cuenta sin rubro', NULL, 100, 0, 0, 0)`,
        [id],
      );

      const datos = await cuerpo<ResultadoEmpresa>(
        await peticion(api, `/api/empresas/${id}/resultados`),
      );
      expect(datos.sinClasificar).toHaveLength(1);
      expect(datos.sinClasificar[0]!.nombre).toBe("Cuenta sin rubro");
      expect(datos.validaciones.find((v) => v.id === "VA-7")?.cumple).toBe(false);
      expect(datos.alertas.some((a) => a.id === "VA-7")).toBe(true);
    });
  });

  test("una empresa vacía y sin parámetros calcula sin lanzar", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = crearEmpresa(conexion, "Empresa vacía, S.A.");

      const datosRespuesta = await peticion(api, `/api/empresas/${id}/datos`);
      expect(datosRespuesta.status).toBe(200);
      const datos = await cuerpo<DatosEmpresaLeidos>(datosRespuesta);
      expect(datos.parametros).toEqual(parametrosSchema.parse({}));

      const respuesta = await peticion(api, `/api/empresas/${id}/resultados`);
      expect(respuesta.status).toBe(200);
      const resultado = await cuerpo<ResultadoEmpresa>(respuesta);
      expect(resultado.empresa.nombre).toBe("Empresa vacía, S.A.");
      expect(resultado.razones.razones).toHaveLength(13);
      expect(resultado.estadoResultados.t.utilidadNeta).toBe(0);
      expect(resultado.sinClasificar).toHaveLength(0);
      expect(resultado.lineaBase).toBeNull();
      expect(resultado.comparacion).toBeNull();
      expect(resultado.alertas.some((a) => a.id === "VA-8")).toBe(true);
    });
  });

  test("lee la línea base existente y no la captura en silencio", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);

      const antes = await cuerpo<ResultadoEmpresa>(
        await peticion(api, `/api/empresas/${id}/resultados`),
      );
      expect(antes.lineaBase).toBeNull();
      expect(antes.comparacion).toBeNull();

      guardarLineaBase(conexion.sqlite, id, snapshot(0.05, 0));

      const despues = await cuerpo<ResultadoEmpresa>(
        await peticion(api, `/api/empresas/${id}/resultados`),
      );
      expect(despues.lineaBase).toEqual(snapshot(0.05, 0));
      expect(despues.comparacion).not.toBeNull();
      expect(despues.comparacion!.indicadores).toHaveLength(16);
    });
  });
});

describe("GET /api/empresas/:id/datos", () => {
  test("devuelve E1–E7 con ids reales y nombres camelCase", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const respuesta = await peticion(api, `/api/empresas/${id}/datos`);
      expect(respuesta.status).toBe(200);

      const datos = await cuerpo<DatosEmpresaLeidos>(respuesta);
      expect(datos.empresa.id).toBe(id);
      expect(datos.empresa.anioT).toBe(2025);
      expect(datos.cuentas.length).toBeGreaterThan(0);
      expect(datos.cuentas.every((c) => c.id > 0 && c.empresaId === id)).toBe(true);
      expect(datos.productos[0]!.unidadesT).toBeGreaterThan(0);
      expect(datos.productos[0]!.precioT).toBeGreaterThan(0);
      expect(datos.parametros.id).toBeGreaterThan(0);
      expect(datos.parametros.tasaIsr).toBe(0.25);
      expect(datos.industria).toHaveLength(13);
    });
  });
});

describe("GET /api/empresas y /api/catalogos", () => {
  test("lista las empresas ordenadas por id", async () => {
    await conApi(async ({ conexion, api }) => {
      const segunda = crearEmpresa(conexion, "Segunda, S.A.");
      const respuesta = await peticion(api, "/api/empresas");
      expect(respuesta.status).toBe(200);

      const empresas = await cuerpo<Array<{ id: number }>>(respuesta);
      expect(empresas.length).toBe(2);
      expect(empresas.map((e) => e.id)).toEqual([idAltamira(conexion), segunda].sort((a, b) => a - b));
    });
  });

  test("expone el catálogo de rubros y los 13 códigos de razones", async () => {
    await conApi(async ({ api }) => {
      const respuesta = await peticion(api, "/api/catalogos");
      expect(respuesta.status).toBe(200);

      const catalogo = await cuerpo<{
        rubros: Array<{ codigo: string }>;
        codigosRazones: string[];
      }>(respuesta);
      expect(catalogo.rubros).toHaveLength(35);
      expect(catalogo.rubros[0]!.codigo).toBe("ER-VENTAS");
      expect(catalogo.codigosRazones).toHaveLength(13);
      expect(catalogo.codigosRazones).toContain("roa");
      expect(catalogo.codigosRazones).toContain("coberturaCargosFijos");
    });
  });
});

describe("errores de la API", () => {
  test("404 para empresa inexistente con formato {error:{codigo,mensaje}}", async () => {
    await conApi(async ({ api }) => {
      const respuesta = await peticion(api, "/api/empresas/999999/resultados");
      expect(respuesta.status).toBe(404);
      const error = await cuerpo<{ error: { codigo: string; mensaje: string } }>(
        respuesta,
      );
      expect(error.error.codigo).toBe("NO_ENCONTRADO");
      expect(error.error.mensaje.length).toBeGreaterThan(0);
    });
  });

  test("400 para ids no enteros, cero, negativos o no seguros", async () => {
    await conApi(async ({ api }) => {
      for (const id of ["abc", "0", "-2", "1.5", "99999999999999999999"]) {
        const respuesta = await peticion(api, `/api/empresas/${id}/datos`);
        expect(respuesta.status).toBe(400);
        const error = await cuerpo<{ error: { codigo: string } }>(respuesta);
        expect(error.error.codigo).toBe("ID_INVALIDO");
      }
    });
  });

  test("404 para rutas desconocidas", async () => {
    await conApi(async ({ api }) => {
      for (const ruta of ["/api/nada", "/api/empresas/1/nada", "/api/empresas/1/otra"]) {
        const respuesta = await peticion(api, ruta);
        expect(respuesta.status).toBe(404);
      }
    });
  });

  test("405 con Allow: GET para métodos no admitidos en rutas de lectura", async () => {
    await conApi(async ({ api }) => {
      for (const ruta of ["/api/catalogos", "/api/empresas/1/datos"]) {
        const respuesta = await peticion(api, ruta, "POST");
        expect(respuesta.status).toBe(405);
        expect(respuesta.headers.get("Allow")).toBe("GET");
        const error = await cuerpo<{ error: { codigo: string } }>(respuesta);
        expect(error.error.codigo).toBe("METODO_NO_PERMITIDO");
      }
    });
  });

  test("405 con Allow compuesto en rutas compartidas o de edición", async () => {
    await conApi(async ({ api }) => {
      const coleccion = await peticion(api, "/api/empresas", "PUT");
      expect(coleccion.status).toBe(405);
      expect(coleccion.headers.get("Allow")).toBe("GET, POST");

      const empresa = await peticion(api, "/api/empresas/1");
      expect(empresa.status).toBe(405);
      expect(empresa.headers.get("Allow")).toBe("PATCH");

      const fila = await peticion(api, "/api/empresas/1/cuentas/2", "POST");
      expect(fila.status).toBe(405);
      expect(fila.headers.get("Allow")).toBe("PATCH, DELETE");
    });
  });
});
