import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  ErrorApiPeticion,
  establecerBaseApi,
  listarEmpresas,
  obtenerBaseApi,
  obtenerResultados,
} from "../src/web/api";
import type { EmpresaLeida, ResultadoEmpresa } from "../src/api/consultas";

/**
 * Servidor HTTP efímero local que emula el contrato de la API:
 * - `/api/empresas` responde JSON con la lista de empresas.
 * - `/api/empresas/:id/resultados` responde JSON con un resultado o un error.
 *
 * El modo del servidor permite simular respuestas de error JSON y no JSON.
 * No se abre ninguna base de datos: solo hay rutas HTTP en memoria.
 */

type Modo = "normal" | "error-json" | "error-texto" | "lento";

interface ServidorPrueba {
  readonly url: string;
  readonly peticiones: string[];
  modo: Modo;
  stop(): void;
}

async function levantarServidor(): Promise<ServidorPrueba> {
  const peticiones: string[] = [];
  const estado = { modo: "normal" as Modo };

  const servidor = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      peticiones.push(url.pathname);

      if (url.pathname === "/api/empresas") {
        if (estado.modo === "error-json") {
          return Response.json(
            { error: { codigo: "ERROR_INTERNO", mensaje: "Error interno del servidor" } },
            { status: 500 },
          );
        }
        if (estado.modo === "error-texto") {
          return new Response("<html>error interno</html>", {
            status: 502,
            headers: { "content-type": "text/html" },
          });
        }
        if (estado.modo === "lento") {
          await new Promise((resolver) => setTimeout(resolver, 300));
        }
        const empresas: EmpresaLeida[] = [
          { id: 1, nombre: "Empresa A", anioT: 2030 },
          { id: 2, nombre: "Empresa B", anioT: 2031 },
        ];
        return Response.json(empresas);
      }

      const resultados = /^\/api\/empresas\/(\d+)\/resultados$/.exec(url.pathname);
      if (resultados) {
        const id = Number(resultados[1]);
        if (id === 404) {
          return Response.json(
            { error: { codigo: "NO_ENCONTRADO", mensaje: "Recurso no encontrado" } },
            { status: 404 },
          );
        }
        const empresa: EmpresaLeida = { id, nombre: "Empresa A", anioT: 2030 };
        const resultado = {
          empresa,
          estadoResultados: { ventasNetas: 100 },
          alertas: [],
        } as unknown as ResultadoEmpresa;
        return Response.json(resultado);
      }

      return Response.json(
        { error: { codigo: "NO_ENCONTRADO", mensaje: "Recurso no encontrado" } },
        { status: 404 },
      );
    },
  });

  return {
    url: `http://127.0.0.1:${servidor.port}`,
    peticiones,
    get modo(): Modo {
      return estado.modo;
    },
    set modo(valor: Modo) {
      estado.modo = valor;
    },
    stop() {
      servidor.stop(true);
    },
  };
}

describe("cliente HTTP del frontend (src/web/api.ts)", () => {
  let servidor: ServidorPrueba;

  beforeAll(async () => {
    servidor = await levantarServidor();
  });

  afterAll(() => {
    servidor.stop();
  });

  beforeEach(() => {
    servidor.modo = "normal";
    establecerBaseApi(servidor.url);
  });

  test("la base por defecto es same-origin (ruta relativa)", () => {
    establecerBaseApi("");
    expect(obtenerBaseApi()).toBe("");
  });

  test("listarEmpresas devuelve el arreglo JSON del backend", async () => {
    const empresas = await listarEmpresas();
    expect(empresas).toHaveLength(2);
    expect(empresas[0]!.nombre).toBe("Empresa A");
    expect(empresas[0]!.anioT).toBe(2030);
    expect(servidor.peticiones).toContain("/api/empresas");
  });

  test("obtenerResultados pide la ruta de resultados de la empresa", async () => {
    const resultado = await obtenerResultados(7);
    expect(resultado.empresa.id).toBe(7);
    expect(servidor.peticiones).toContain("/api/empresas/7/resultados");
  });

  test("rechaza con el mensaje del contrato de error JSON", async () => {
    servidor.modo = "error-json";
    let capturado: unknown;
    try {
      await listarEmpresas();
    } catch (error) {
      capturado = error;
    }
    expect(capturado).toBeInstanceOf(ErrorApiPeticion);
    const apiError = capturado as ErrorApiPeticion;
    expect(apiError.codigo).toBe("ERROR_INTERNO");
    expect(apiError.estado).toBe(500);
    expect(apiError.message).toBe("Error interno del servidor");
  });

  test("rechaza con un mensaje legible cuando la respuesta no es JSON", async () => {
    servidor.modo = "error-texto";
    let capturado: unknown;
    try {
      await listarEmpresas();
    } catch (error) {
      capturado = error;
    }
    expect(capturado).toBeInstanceOf(ErrorApiPeticion);
    const apiError = capturado as ErrorApiPeticion;
    expect(apiError.estado).toBe(502);
    expect(apiError.message.length).toBeGreaterThan(0);
    expect(apiError.message).toContain("502");
  });

  test("rechaza un id inválido antes de hacer la petición", async () => {
    const antes = servidor.peticiones.length;
    const invalidos = [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2];
    for (const id of invalidos) {
      await expect(obtenerResultados(id)).rejects.toBeInstanceOf(ErrorApiPeticion);
    }
    expect(servidor.peticiones.length).toBe(antes);
  });

  test("respeta el AbortSignal: abortar rechaza la petición en vuelo", async () => {
    servidor.modo = "lento";
    const controlador = new AbortController();
    const pendiente = listarEmpresas(controlador.signal);
    setTimeout(() => controlador.abort(), 20);
    await expect(pendiente).rejects.toThrow();
  });

  test("un signal ya abortado rechaza sin consultar al servidor", async () => {
    const controlador = new AbortController();
    controlador.abort();
    const antes = servidor.peticiones.length;
    await expect(listarEmpresas(controlador.signal)).rejects.toThrow();
    expect(servidor.peticiones.length).toBe(antes);
  });
});
