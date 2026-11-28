/**
 * Pruebas del proxy de desarrollo de Vite.
 *
 * El navegador llega a la API con `Origin` del servidor Vite
 * (p. ej. `http://127.0.0.1:5173`); el backend valida `Origin` contra su
 * propio origen (`http://127.0.0.1:3000`). El proxy debe reescribir solo ese
 * origen local exacto y dejar intacto cualquier origen ajeno o ausente.
 * No se abre ningún servidor real.
 */

import { describe, expect, test } from "bun:test";
import config, {
  debeReescribirOrigen,
  reescribirOrigenProxy,
} from "../vite.config";
import { validarOrigen } from "../src/api/http";

const ORIGEN_BACKEND = "http://127.0.0.1:3000";
const RUTA_PROXY = "/api";
const RUTA_API = "/api/cuentas";
const URL_BACKEND = `${ORIGEN_BACKEND}${RUTA_API}`;

interface CuerpoProxy {
  setHeader(nombre: string, valor: string): void;
}

interface SolicitudFalsa {
  headers: Record<string, string | undefined>;
}

interface OpcionesProxyFalsas {
  configure?: (servidor: unknown, opciones: unknown) => void;
}

type ManejadorProxyReq = (
  proxyReq: CuerpoProxy,
  req: SolicitudFalsa,
  res: unknown,
  opciones: unknown,
) => void;

interface ServidorProxyFalso {
  on(evento: string, fn: ManejadorProxyReq): ServidorProxyFalso;
}

/** Extrae el manejador `proxyReq` que registra la configuración de Vite. */
function capturarManejadorProxyReq(): ManejadorProxyReq {
  const proxy = config.server?.proxy?.[RUTA_PROXY] as
    | OpcionesProxyFalsas
    | string
    | undefined;
  if (proxy === undefined || typeof proxy === "string") {
    throw new Error("La configuración de Vite no define el proxy /api");
  }
  if (typeof proxy.configure !== "function") {
    throw new Error("La configuración del proxy /api no registra configure");
  }

  let manejador: ManejadorProxyReq | undefined;
  const servidorFalso: ServidorProxyFalso = {
    on(evento: string, fn: ManejadorProxyReq): ServidorProxyFalso {
      if (evento === "proxyReq") manejador = fn;
      return servidorFalso;
    },
  };

  proxy.configure(servidorFalso, {});
  if (manejador === undefined) {
    throw new Error("La configuración del proxy /api no registra proxyReq");
  }
  return manejador;
}

/** Ejecuta el manejador con una solicitud de entrada y devuelve los headers escritos. */
function reenviar(origen: string | undefined, host: string | undefined): Record<string, string> {
  const manejador = capturarManejadorProxyReq();
  const escritos: Record<string, string> = {};
  const proxyReq: CuerpoProxy = {
    setHeader(nombre, valor) {
      escritos[nombre.toLowerCase()] = valor;
    },
  };
  const headers: Record<string, string | undefined> = {};
  if (origen !== undefined) headers.origin = origen;
  if (host !== undefined) headers.host = host;
  manejador(proxyReq, { headers }, undefined, {});
  return escritos;
}

/** Código que devolvería el backend para el `Origin` final (null = permitido). */
function resultadoBackend(origenFinal: string | undefined): number | null {
  const headers = new Headers();
  if (origenFinal !== undefined) headers.set("origin", origenFinal);
  const request = new Request(URL_BACKEND, { headers });
  const respuesta = validarOrigen(request);
  return respuesta === null ? null : respuesta.status;
}

describe("configuración del servidor Vite", () => {
  test("mantiene host loopback y puerto no estricto", () => {
    expect(config.server?.host).toBe("127.0.0.1");
    expect(config.server?.strictPort).toBe(false);
  });

  test("proxy /api apunta al backend local", () => {
    const proxy = config.server?.proxy?.[RUTA_PROXY] as
      | { target?: string; changeOrigin?: boolean }
      | string
      | undefined;
    if (proxy === undefined || typeof proxy === "string") {
      throw new Error("Falta el proxy /api");
    }
    expect(proxy.target).toBe(ORIGEN_BACKEND);
    expect(proxy.changeOrigin).toBe(true);
  });
});

describe("debeReescribirOrigen", () => {
  test("acepta origen Vite que coincide exactamente con Host loopback", () => {
    expect(debeReescribirOrigen("http://127.0.0.1:5173", "127.0.0.1:5173")).toBe(true);
  });

  test("acepta puerto dinámico cuando coincide con Host", () => {
    expect(debeReescribirOrigen("http://127.0.0.1:5187", "127.0.0.1:5187")).toBe(true);
  });

  test("rechaza host no loopback", () => {
    expect(debeReescribirOrigen("http://example.com:5173", "example.com:5173")).toBe(false);
  });

  test("rechaza origen que no coincide con el Host de la solicitud", () => {
    expect(debeReescribirOrigen("http://127.0.0.1:5173", "127.0.0.1:5174")).toBe(false);
  });

  test("rechaza dominios locales no configurados", () => {
    expect(debeReescribirOrigen("http://localhost:5173", "127.0.0.1:5173")).toBe(false);
  });

  test("rechaza valores ausentes o malformados", () => {
    expect(debeReescribirOrigen(undefined, "127.0.0.1:5173")).toBe(false);
    expect(debeReescribirOrigen("http://127.0.0.1:5173", undefined)).toBe(false);
    expect(debeReescribirOrigen("no-es-url", "127.0.0.1:5173")).toBe(false);
    expect(debeReescribirOrigen("http://127.0.0.1:5173", "no-es-host")).toBe(false);
  });
});

describe("proxyReq reescribe solo el origen Vite local", () => {
  test("un origen Vite válido pasa a ser aceptado por validarOrigen", () => {
    const escritos = reenviar("http://127.0.0.1:5173", "127.0.0.1:5173");
    expect(escritos.origin).toBe(ORIGEN_BACKEND);
    expect(resultadoBackend(escritos.origin)).toBeNull();
  });

  test("un puerto dinámico de Vite también se reescribe y es aceptado", () => {
    const escritos = reenviar("http://127.0.0.1:5187", "127.0.0.1:5187");
    expect(escritos.origin).toBe(ORIGEN_BACKEND);
    expect(resultadoBackend(escritos.origin)).toBeNull();
  });

  test("un origen atacante queda intacto y el backend lo rechaza", () => {
    const escritos = reenviar("http://evil.example", "127.0.0.1:5173");
    expect(escritos.origin).toBeUndefined();
    expect(resultadoBackend("http://evil.example")).toBe(403);
  });

  test("un origen ajeno con puerto local queda intacto y el backend lo rechaza", () => {
    const escritos = reenviar("http://evil.example:5173", "127.0.0.1:5173");
    expect(escritos.origin).toBeUndefined();
    expect(resultadoBackend("http://evil.example:5173")).toBe(403);
  });

  test("sin Origin no se añade cabecera", () => {
    const escritos = reenviar(undefined, "127.0.0.1:5173");
    expect(escritos.origin).toBeUndefined();
    expect(resultadoBackend(undefined)).toBeNull();
  });

  test("Host no loopback no se reescribe", () => {
    const escritos = reenviar("http://example.com:5173", "example.com:5173");
    expect(escritos.origin).toBeUndefined();
    expect(resultadoBackend("http://example.com:5173")).toBe(403);
  });

  test("origen localhost no se reescribe (dominio no configurado)", () => {
    const escritos = reenviar("http://localhost:5173", "127.0.0.1:5173");
    expect(escritos.origin).toBeUndefined();
    expect(resultadoBackend("http://localhost:5173")).toBe(403);
  });
});

describe("reescribirOrigenProxy (helper puro)", () => {
  test("solo escribe cuando el origen es el Vite local exacto", () => {
    const escritos: Record<string, string> = {};
    const proxyReq: CuerpoProxy = {
      setHeader(nombre, valor) {
        escritos[nombre.toLowerCase()] = valor;
      },
    };
    reescribirOrigenProxy(proxyReq, { headers: { origin: "http://127.0.0.1:5173", host: "127.0.0.1:5173" } }, ORIGEN_BACKEND);
    expect(escritos.origin).toBe(ORIGEN_BACKEND);
  });
});
