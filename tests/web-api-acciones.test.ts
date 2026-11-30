import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  ErrorApiPeticion,
  cargarCasoGenerico,
  crearEmpresa,
  establecerBaseApi,
  fijarLineaBase,
  restaurarCasoInicial,
} from "../src/web/api";
import type { DatosEmpresaLeidos } from "../src/api/consultas";
import type { DatosEmpresaInput } from "../src/api/contratos";
import type { SnapshotLineaBase } from "../src/domain/comparador-linea-base";

/**
 * Pruebas del cliente de acciones de la pantalla 5.0.
 *
 * `fetch` se sustituye por un doble en memoria (sin servidor ni base de datos)
 * que registra método, ruta, cabeceras y cuerpo, y responde con el JSON o el
 * error que indique cada prueba. Al terminar cada caso se restaura el `fetch`
 * original.
 */

interface PeticionCapturada {
  readonly url: string;
  readonly metodo: string | undefined;
  readonly cabeceras: Headers;
  readonly cuerpo: string | null;
  readonly signal: AbortSignal | null | undefined;
}

interface RespuestaDoble {
  readonly json?: unknown;
  readonly status?: number;
  readonly tipo?: "json" | "texto" | "vacio";
}

let peticiones: PeticionCapturada[] = [];
let responder: (peticion: PeticionCapturada) => RespuestaDoble = () => ({ json: {} });
const fetchOriginal = globalThis.fetch;

function respuestaDe(doble: RespuestaDoble): Response {
  if (doble.tipo === "texto") {
    return new Response("<html>error</html>", {
      status: doble.status ?? 500,
      headers: { "content-type": "text/html" },
    });
  }
  if (doble.tipo === "vacio") return new Response(null, { status: doble.status ?? 204 });
  return Response.json(doble.json ?? {}, { status: doble.status ?? 200 });
}

beforeEach(() => {
  peticiones = [];
  responder = () => ({ json: {} });
  establecerBaseApi("");
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const capturada: PeticionCapturada = {
      url,
      metodo: init?.method,
      cabeceras: new Headers(init?.headers),
      cuerpo: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal,
    };
    peticiones.push(capturada);
    return respuestaDe(responder(capturada));
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  establecerBaseApi("");
});

const parametrosVacios = {
  tasaIsr: null,
  diasAnio: null,
  accionesT: null,
  accionesT1: null,
  valorNominal: null,
  precioMercado: null,
  umbralAmarillo: null,
  cifrasPublicadasT1: null,
};

const datosEsperados: DatosEmpresaLeidos = {
  empresa: { id: 9, nombre: "Empresa Nueva", anioT: 2030 },
  cuentas: [],
  productos: [],
  parametros: parametrosVacios,
  industria: [],
};

const casoEsperado: DatosEmpresaLeidos = {
  empresa: { id: 1, nombre: "Caso Genérico", anioT: 2030 },
  cuentas: [],
  productos: [],
  parametros: parametrosVacios,
  industria: [],
};

const snapshotEsperado: SnapshotLineaBase = {
  indicadores: {
    margenUtilidad: null, roa: null, roe: null, rotacionCxc: null,
    periodoPromedioCobranza: null, rotacionInventario: null,
    rotacionActivosFijos: null, rotacionActivosTotales: null,
    razonCirculante: null, razonRapida: null, deudasActivos: null,
    interesGanado: null, coberturaCargosFijos: null,
    utilidadNeta: 100, flujoOperacion: 100, flujoEfectivoLibre: 100,
  },
  diferenciaBalance: 0,
};

const entrada: DatosEmpresaInput = {
  empresa: { nombre: "Empresa Nueva", anioT: 2030 },
  cuentas: [],
  productos: [],
  parametros: {
    tasaIsr: 0.3,
    diasAnio: 365,
    accionesT: null,
    accionesT1: null,
    valorNominal: null,
    precioMercado: null,
    umbralAmarillo: null,
    cifrasPublicadasT1: null,
  },
  industria: [],
};

describe("acciones HTTP de pantalla 5.0 (src/web/api.ts)", () => {
  test("restaurarCasoInicial hace POST {} a /api/casos/restaurar-inicial", async () => {
    responder = () => ({ json: casoEsperado });

    const resultado = await restaurarCasoInicial();

    expect(resultado).toEqual(casoEsperado);
    expect(peticiones).toHaveLength(1);
    const [peticion] = peticiones;
    expect(peticion!.url).toBe("/api/casos/restaurar-inicial");
    expect(peticion!.metodo).toBe("POST");
    expect(peticion!.cabeceras.get("content-type")).toContain("application/json");
    expect(peticion!.cabeceras.get("accept")).toBe("application/json");
    expect(peticion!.cuerpo).toBe("{}");
  });

  test("cargarCasoGenerico hace POST {} a /api/casos/generico", async () => {
    responder = () => ({ json: casoEsperado });

    const resultado = await cargarCasoGenerico();

    expect(resultado).toEqual(casoEsperado);
    const [peticion] = peticiones;
    expect(peticion!.url).toBe("/api/casos/generico");
    expect(peticion!.metodo).toBe("POST");
    expect(peticion!.cuerpo).toBe("{}");
  });

  test("crearEmpresa envía el contrato E1–E7 como JSON a /api/importar", async () => {
    responder = () => ({ json: datosEsperados, status: 201 });

    const resultado = await crearEmpresa(entrada);

    expect(resultado).toEqual(datosEsperados);
    const [peticion] = peticiones;
    expect(peticion!.url).toBe("/api/importar");
    expect(peticion!.metodo).toBe("POST");
    expect(peticion!.cabeceras.get("content-type")).toContain("application/json");
    expect(JSON.parse(peticion!.cuerpo ?? "null")).toEqual(entrada);
  });

  test("fijarLineaBase hace POST {} a la ruta de línea base de la empresa", async () => {
    responder = () => ({ json: snapshotEsperado });

    const resultado = await fijarLineaBase(7);

    expect(resultado).toEqual(snapshotEsperado);
    const [peticion] = peticiones;
    expect(peticion!.url).toBe("/api/empresas/7/linea-base");
    expect(peticion!.metodo).toBe("POST");
    expect(peticion!.cuerpo).toBe("{}");
  });

  test("respeta la base configurada y el AbortSignal en las acciones", async () => {
    establecerBaseApi("http://127.0.0.1:4567/");
    responder = () => ({ json: casoEsperado });
    const controlador = new AbortController();

    await cargarCasoGenerico(controlador.signal);

    const [peticion] = peticiones;
    expect(peticion!.url).toBe("http://127.0.0.1:4567/api/casos/generico");
    expect(peticion!.signal).toBe(controlador.signal);
  });

  test("propaga el contrato de error JSON como ErrorApiPeticion", async () => {
    responder = () => ({
      json: { error: { codigo: "CONFLICTO", mensaje: "Marcador obsoleto" } },
      status: 409,
    });

    let capturado: unknown;
    try {
      await restaurarCasoInicial();
    } catch (error) {
      capturado = error;
    }

    expect(capturado).toBeInstanceOf(ErrorApiPeticion);
    const apiError = capturado as ErrorApiPeticion;
    expect(apiError.codigo).toBe("CONFLICTO");
    expect(apiError.estado).toBe(409);
    expect(apiError.message).toBe("Marcador obsoleto");
  });

  test("genera ERROR_HTTP cuando el error no es JSON", async () => {
    responder = () => ({ tipo: "texto", status: 502 });

    let capturado: unknown;
    try {
      await crearEmpresa(entrada);
    } catch (error) {
      capturado = error;
    }

    expect(capturado).toBeInstanceOf(ErrorApiPeticion);
    const apiError = capturado as ErrorApiPeticion;
    expect(apiError.codigo).toBe("ERROR_HTTP");
    expect(apiError.estado).toBe(502);
    expect(apiError.message).toContain("502");
  });

  test("fijarLineaBase rechaza ids inválidos sin hacer la petición", async () => {
    const invalidos = [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2];

    for (const id of invalidos) {
      await expect(fijarLineaBase(id)).rejects.toBeInstanceOf(ErrorApiPeticion);
    }
    expect(peticiones).toHaveLength(0);
  });

  test("un signal ya abortado rechaza sin consultar al servidor", async () => {
    const controlador = new AbortController();
    controlador.abort();

    await expect(cargarCasoGenerico(controlador.signal)).rejects.toThrow();
    expect(peticiones).toHaveLength(0);
  });
});
