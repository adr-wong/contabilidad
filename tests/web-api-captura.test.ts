import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  actualizarCuenta,
  actualizarEmpresa,
  actualizarParametros,
  actualizarProducto,
  crearCuenta,
  crearProducto,
  eliminarCuenta,
  eliminarProducto,
  ErrorApiPeticion,
  guardarIndustria,
  obtenerDatosEmpresa,
} from "../src/web/api-captura";
import { establecerBaseApi } from "../src/web/api";
import type {
  DatosEmpresaLeidos,
  CuentaLeida,
  EmpresaLeida,
  IndustriaLeida,
  ParametrosLeidos,
  ProductoLeido,
} from "../src/api/consultas";
import type {
  CuentaInput,
  EmpresaInput,
  IndustriaInput,
  ParametrosInput,
  ProductoInput,
} from "../src/api/contratos";

/**
 * Pruebas del cliente HTTP de captura/CRUD (Fase 5.1).
 *
 * Se sustituye `fetch` por un doble en memoria: no se abre servidor ni base de
 * datos. Cada caso inspecciona método, ruta, cabeceras y cuerpo exactos, y
 * verifica que el `AbortSignal` se delega a `fetch` sin envolverlo.
 */

interface PeticionCapturada {
  readonly url: string;
  readonly init: RequestInit;
}

let peticiones: PeticionCapturada[];
const fetchOriginal = globalThis.fetch;

function simularFetch(
  responder: (peticion: PeticionCapturada) => Response | Promise<Response> = () =>
    Response.json({}),
): void {
  globalThis.fetch = (async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const peticion: PeticionCapturada = { url: String(entrada), init: init ?? {} };
    peticiones.push(peticion);
    return responder(peticion);
  }) as typeof fetch;
}

function cuerpoEnviado(indice = 0): unknown {
  const cuerpo = peticiones[indice]!.init.body;
  if (typeof cuerpo !== "string") throw new Error("La petición no envió cuerpo JSON");
  return JSON.parse(cuerpo) as unknown;
}

const empresa: EmpresaLeida = { id: 5, nombre: "Empresa", anioT: 2030 };

const cuenta: CuentaLeida = {
  id: 9,
  empresaId: 5,
  nombre: "Caja",
  rubro: "ACTIVO_CIRCULANTE",
  debeT: 100,
  haberT: 0,
  saldoT1: 100,
  saldoT2: 90,
};

const producto: ProductoLeido = {
  id: 11,
  empresaId: 5,
  nombre: "Producto A",
  unidadesT: 50,
  precioT: 20,
};

const parametros: ParametrosLeidos = {
  id: 3,
  tasaIsr: 0.3,
  diasAnio: 365,
  accionesT: null,
  accionesT1: null,
  valorNominal: null,
  precioMercado: null,
  umbralAmarillo: null,
  cifrasPublicadasT1: null,
};

const industria: IndustriaLeida = {
  id: 7,
  empresaId: 5,
  indicador: "roe",
  valor: 0.12,
};

const datos: DatosEmpresaLeidos = {
  empresa,
  cuentas: [cuenta],
  productos: [producto],
  parametros,
  industria: [industria],
};

const cuentaNueva: CuentaInput = {
  nombre: "Caja",
  rubro: "ACTIVO_CIRCULANTE",
  debeT: 100,
  haberT: 0,
  saldoT1: 100,
  saldoT2: 90,
};

const productoNuevo: ProductoInput = {
  nombre: "Producto A",
  unidadesT: 50,
  precioT: 20,
};

describe("cliente HTTP de captura (src/web/api-captura.ts)", () => {
  test("POST de filas y PUT industria excluyen IDs de objetos leídos", async () => {
    simularFetch();
    await crearCuenta(5, cuenta);
    expect(cuerpoEnviado()).toEqual({ nombre: cuenta.nombre, rubro: cuenta.rubro, debeT: cuenta.debeT, haberT: cuenta.haberT, saldoT1: cuenta.saldoT1, saldoT2: cuenta.saldoT2 });
    await crearProducto(5, producto);
    expect(cuerpoEnviado(1)).toEqual({ nombre: producto.nombre, unidadesT: producto.unidadesT, precioT: producto.precioT });
    const fila: IndustriaInput & { id: number; empresaId: number } = { id: 3, empresaId: 5, indicador: "roe", valor: .15 };
    await guardarIndustria(5, [fila]);
    expect(cuerpoEnviado(2)).toEqual([{ indicador: "roe", valor: .15 }]);
  });
  beforeEach(() => {
    peticiones = [];
    establecerBaseApi("");
    simularFetch();
  });

  afterEach(() => {
    establecerBaseApi("");
    globalThis.fetch = fetchOriginal;
  });

  test("obtenerDatosEmpresa hace GET a /datos sin cuerpo y con accept JSON", async () => {
    establecerBaseApi("http://api.prueba/");
    simularFetch(() => Response.json(datos));

    const resultado = await obtenerDatosEmpresa(5);

    expect(resultado.empresa).toEqual(empresa);
    expect(resultado.cuentas).toHaveLength(1);
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]!.url).toBe("http://api.prueba/api/empresas/5/datos");
    expect(peticiones[0]!.init.method).toBe("GET");
    expect(peticiones[0]!.init.body).toBeUndefined();
    expect(new Headers(peticiones[0]!.init.headers).get("accept")).toBe(
      "application/json",
    );
  });

  test("actualizarEmpresa hace PATCH y no envía id ni empresaId", async () => {
    simularFetch(() => Response.json(empresa));

    await actualizarEmpresa(5, {
      nombre: "Nueva",
      id: 99,
      empresaId: 1,
    } as unknown as Partial<EmpresaInput>);

    expect(peticiones[0]!.url).toBe("/api/empresas/5");
    expect(peticiones[0]!.init.method).toBe("PATCH");
    expect(new Headers(peticiones[0]!.init.headers).get("content-type")).toBe(
      "application/json",
    );
    expect(cuerpoEnviado()).toEqual({ nombre: "Nueva" });
  });

  test("crearCuenta hace POST a la colección con el contrato exacto", async () => {
    simularFetch(() => Response.json(cuenta, { status: 201 }));

    const creada = await crearCuenta(5, cuentaNueva);

    expect(creada).toEqual(cuenta);
    expect(peticiones[0]!.url).toBe("/api/empresas/5/cuentas");
    expect(peticiones[0]!.init.method).toBe("POST");
    expect(cuerpoEnviado()).toEqual(cuentaNueva);
  });

  test("crearProducto hace POST a la colección con el contrato exacto", async () => {
    simularFetch(() => Response.json(producto, { status: 201 }));

    const creado = await crearProducto(5, productoNuevo);

    expect(creado).toEqual(producto);
    expect(peticiones[0]!.url).toBe("/api/empresas/5/productos");
    expect(peticiones[0]!.init.method).toBe("POST");
    expect(cuerpoEnviado()).toEqual(productoNuevo);
  });

  test("actualizarCuenta hace PATCH por fila y omite id/empresaId", async () => {
    simularFetch(() => Response.json(cuenta));

    await actualizarCuenta(5, 9, {
      saldoT1: 120,
      id: 1,
      empresaId: 2,
    } as unknown as Partial<CuentaInput>);

    expect(peticiones[0]!.url).toBe("/api/empresas/5/cuentas/9");
    expect(peticiones[0]!.init.method).toBe("PATCH");
    expect(cuerpoEnviado()).toEqual({ saldoT1: 120 });
  });

  test("actualizarProducto hace PATCH por fila y omite id/empresaId", async () => {
    simularFetch(() => Response.json(producto));

    await actualizarProducto(5, 11, {
      precioT: 25,
      id: 1,
      empresaId: 2,
    } as unknown as Partial<ProductoInput>);

    expect(peticiones[0]!.url).toBe("/api/empresas/5/productos/11");
    expect(peticiones[0]!.init.method).toBe("PATCH");
    expect(cuerpoEnviado()).toEqual({ precioT: 25 });
  });

  test("eliminarCuenta hace DELETE y no intenta leer JSON de un 204", async () => {
    let jsonLlamado = false;
    simularFetch(() => {
      const respuesta = new Response(null, { status: 204 });
      Object.defineProperty(respuesta, "json", {
        value: () => {
          jsonLlamado = true;
          return Promise.reject(new Error("No debe leerse JSON en un 204"));
        },
      });
      return respuesta;
    });

    const resultado = await eliminarCuenta(5, 9);

    expect(resultado).toBeUndefined();
    expect(jsonLlamado).toBe(false);
    expect(peticiones[0]!.url).toBe("/api/empresas/5/cuentas/9");
    expect(peticiones[0]!.init.method).toBe("DELETE");
    expect(peticiones[0]!.init.body).toBeUndefined();
  });

  test("eliminarProducto hace DELETE y resuelve sin cuerpo", async () => {
    simularFetch(() => new Response(null, { status: 204 }));

    await eliminarProducto(5, 11);

    expect(peticiones[0]!.url).toBe("/api/empresas/5/productos/11");
    expect(peticiones[0]!.init.method).toBe("DELETE");
  });

  test("actualizarParametros hace PATCH con solo los campos enviados", async () => {
    simularFetch(() => Response.json(parametros));

    const guardados = await actualizarParametros(5, { tasaIsr: 0.25 });

    expect(guardados).toEqual(parametros);
    expect(peticiones[0]!.url).toBe("/api/empresas/5/parametros");
    expect(peticiones[0]!.init.method).toBe("PATCH");
    expect(cuerpoEnviado()).toEqual({ tasaIsr: 0.25 });
  });

  test("guardarIndustria hace PUT con el arreglo completo", async () => {
    const filas: IndustriaInput[] = [{ indicador: "roe", valor: 0.12 }];
    simularFetch(() => Response.json([industria]));

    const guardadas = await guardarIndustria(5, filas);

    expect(guardadas).toEqual([industria]);
    expect(peticiones[0]!.url).toBe("/api/empresas/5/industria");
    expect(peticiones[0]!.init.method).toBe("PUT");
    expect(cuerpoEnviado()).toEqual(filas);
  });

  test("traduce el contrato de error JSON a ErrorApiPeticion", async () => {
    simularFetch(() =>
      Response.json(
        { error: { codigo: "DATOS_INVALIDOS", mensaje: "Los datos enviados no son válidos" } },
        { status: 422 },
      ),
    );

    let capturado: unknown;
    try {
      await actualizarEmpresa(5, { nombre: "" });
    } catch (error) {
      capturado = error;
    }

    expect(capturado).toBeInstanceOf(ErrorApiPeticion);
    const apiError = capturado as ErrorApiPeticion;
    expect(apiError.codigo).toBe("DATOS_INVALIDOS");
    expect(apiError.estado).toBe(422);
    expect(apiError.message).toBe("Los datos enviados no son válidos");
  });

  test("traduce una respuesta de error no JSON a un mensaje con el estado", async () => {
    simularFetch(
      () =>
        new Response("<html>fallo</html>", {
          status: 500,
          headers: { "content-type": "text/html" },
        }),
    );

    let capturado: unknown;
    try {
      await eliminarCuenta(5, 9);
    } catch (error) {
      capturado = error;
    }

    expect(capturado).toBeInstanceOf(ErrorApiPeticion);
    const apiError = capturado as ErrorApiPeticion;
    expect(apiError.codigo).toBe("ERROR_HTTP");
    expect(apiError.estado).toBe(500);
    expect(apiError.message).toContain("500");
  });

  test("rechaza ids de empresa inválidos antes de llamar a fetch", async () => {
    const invalidos = [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2];
    const llamadas = [
      (id: number) => obtenerDatosEmpresa(id),
      (id: number) => actualizarEmpresa(id, { nombre: "X" }),
      (id: number) => crearCuenta(id, cuentaNueva),
      (id: number) => crearProducto(id, productoNuevo),
      (id: number) => actualizarParametros(id, { tasaIsr: 0.3 }),
      (id: number) => guardarIndustria(id, []),
    ];

    for (const id of invalidos) {
      for (const llamar of llamadas) {
        await expect(llamar(id)).rejects.toBeInstanceOf(ErrorApiPeticion);
      }
    }
    expect(peticiones).toHaveLength(0);
  });

  test("rechaza ids de fila inválidos antes de llamar a fetch", async () => {
    const invalidos = [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2];

    for (const id of invalidos) {
      await expect(actualizarCuenta(5, id, { saldoT1: 1 })).rejects.toBeInstanceOf(
        ErrorApiPeticion,
      );
      await expect(eliminarCuenta(5, id)).rejects.toBeInstanceOf(ErrorApiPeticion);
      await expect(actualizarProducto(5, id, { precioT: 1 })).rejects.toBeInstanceOf(
        ErrorApiPeticion,
      );
      await expect(eliminarProducto(5, id)).rejects.toBeInstanceOf(ErrorApiPeticion);
    }
    expect(peticiones).toHaveLength(0);
  });

  test("un signal ya abortado rechaza sin llamar a fetch", async () => {
    const controlador = new AbortController();
    controlador.abort(new Error("cancelado antes"));

    await expect(
      actualizarParametros(5, { tasaIsr: 0.3 }, controlador.signal),
    ).rejects.toThrow("cancelado antes");
    expect(peticiones).toHaveLength(0);
  });

  test("delega el AbortSignal a fetch y propaga el aborto en vuelo", async () => {
    const controlador = new AbortController();
    globalThis.fetch = (async (_entrada: RequestInfo | URL, init?: RequestInit) => {
      peticiones.push({ url: String(_entrada), init: init ?? {} });
      return await new Promise<Response>((_resolver, rechazar) => {
        init?.signal?.addEventListener("abort", () => {
          rechazar(init.signal?.reason ?? new DOMException("Abortado", "AbortError"));
        });
      });
    }) as typeof fetch;

    const pendiente = actualizarEmpresa(5, { nombre: "X" }, controlador.signal);
    expect(peticiones[0]!.init.signal).toBe(controlador.signal);
    controlador.abort(new Error("cancelado en vuelo"));

    await expect(pendiente).rejects.toThrow("cancelado en vuelo");
  });
});
