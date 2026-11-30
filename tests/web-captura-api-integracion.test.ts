import { afterEach, describe, expect, test } from "bun:test";
import { openDatabase } from "../src/db/database";
import { crearApi } from "../src/api/app";
import { crearCuenta, obtenerDatosEmpresa } from "../src/web/api-captura";
import { obtenerResultados, establecerBaseApi, obtenerBaseApi } from "../src/web/api";

describe("integración cliente de captura → API → SQLite aislada", () => {
  const fetchOriginal = globalThis.fetch;
  const baseOriginal = obtenerBaseApi();
  afterEach(() => { globalThis.fetch = fetchOriginal; establecerBaseApi(baseOriginal); });

  test("crear cuenta con ID real actualiza E2 y VA-1 del backend", async () => {
    const conexion = openDatabase(":memory:");
    try {
      const api = crearApi(conexion);
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => api(new Request(new URL(String(input), "http://localhost"), init))) as unknown as typeof fetch;
      establecerBaseApi("");
      const iniciales = await globalThis.fetch("http://localhost/api/empresas").then((respuesta) => respuesta.json()) as { id: number }[];
      const empresaId = iniciales[0]!.id;
      const antes = await obtenerResultados(empresaId);
      const cuenta = await crearCuenta(empresaId, { nombre: "Cuenta integración aislada", rubro: null, debeT: 321, haberT: 0, saldoT1: 0, saldoT2: 0 });
      const [datos, despues] = await Promise.all([obtenerDatosEmpresa(empresaId), obtenerResultados(empresaId)]);
      const va1Antes = antes.validaciones.find((item) => item.id === "VA-1");
      const va1Despues = despues.validaciones.find((item) => item.id === "VA-1");
      expect(datos.cuentas.some((item) => item.id === cuenta.id && item.empresaId === empresaId)).toBe(true);
      expect(va1Antes?.id).toBe("VA-1");
      expect(va1Despues?.id).toBe("VA-1");
      if (va1Antes?.id === "VA-1" && va1Despues?.id === "VA-1") expect(va1Despues.totalDebe - va1Antes.totalDebe).toBe(321);
    } finally { conexion.sqlite.close(); }
  });
});
