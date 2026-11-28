import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { iniciarServidor } from "../src/api/servidor";
import type { ServidorIniciado } from "../src/api/servidor";
import type {
  DatosEmpresaLeidos,
  ResultadoEmpresa,
} from "../src/api/consultas";
import type { SnapshotLineaBase } from "../src/domain/comparador-linea-base";

const directoriosCreados: string[] = [];
const servidoresActivos: ServidorIniciado[] = [];

/** Directorio temporal propio del test; nunca toca `data/`. */
function directorioTemporal(): string {
  const dir = mkdtempSync(join(tmpdir(), "api-servidor-"));
  directoriosCreados.push(dir);
  return dir;
}

async function arrancar(
  rutaDb: string = join(directorioTemporal(), "app.sqlite"),
): Promise<{ readonly iniciado: ServidorIniciado; readonly base: string }> {
  const iniciado = iniciarServidor({
    puerto: 0,
    rutaDb,
    permitirPuertoCero: true,
  });
  servidoresActivos.push(iniciado);
  return { iniciado, base: `http://127.0.0.1:${iniciado.servidor.port}` };
}

async function json<T>(respuesta: Response): Promise<T> {
  return (await respuesta.json()) as T;
}

function idAltamira(): number {
  return 1;
}

afterEach(async () => {
  for (const servidor of servidoresActivos.splice(0)) {
    await servidor.cerrar();
  }
  for (const dir of directoriosCreados.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("iniciarServidor · HTTP real en loopback", () => {
  test("expone el listado y el resultado financiero del oráculo con JSON correcto", async () => {
    const { base } = await arrancar();

    const listado = await fetch(`${base}/api/empresas`);
    expect(listado.status).toBe(200);
    expect(listado.headers.get("content-type")?.startsWith("application/json")).toBe(
      true,
    );
    const empresas = await json<Array<{ id: number; nombre: string }>>(listado);
    expect(empresas).toHaveLength(1);
    expect(empresas[0]!.id).toBe(idAltamira());

    const respuesta = await fetch(
      `${base}/api/empresas/${idAltamira()}/resultados`,
    );
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("content-type")?.startsWith("application/json")).toBe(
      true,
    );
    const resultado = await json<ResultadoEmpresa>(respuesta);
    expect(resultado.estadoResultados.t.utilidadNeta).toBe(208_500);
    expect(resultado.flujoEfectivo.t.flujoOperacion).toBe(194_500);
    expect(resultado.balanceGeneral.t.totalActivos).toBe(
      resultado.balanceGeneral.t.totalPasivosYCapital,
    );
  });

  test("edita una cuenta por HTTP y recalcula sin caché", async () => {
    const { base } = await arrancar();
    const datos = await json<DatosEmpresaLeidos>(
      await fetch(`${base}/api/empresas/${idAltamira()}/datos`),
    );
    const cuenta = datos.cuentas.find((fila) => fila.nombre === "Gastos por intereses");
    expect(cuenta).toBeDefined();

    const antes = await json<ResultadoEmpresa>(
      await fetch(`${base}/api/empresas/${idAltamira()}/resultados`),
    );

    const edicion = await fetch(
      `${base}/api/empresas/${idAltamira()}/cuentas/${cuenta!.id}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ debeT: cuenta!.debeT + 50_000 }),
      },
    );
    expect(edicion.status).toBe(200);
    expect((await json<{ debeT: number }>(edicion)).debeT).toBe(cuenta!.debeT + 50_000);

    const despues = await json<ResultadoEmpresa>(
      await fetch(`${base}/api/empresas/${idAltamira()}/resultados`),
    );
    expect(despues.estadoResultados.t.utilidadNeta).not.toBe(
      antes.estadoResultados.t.utilidadNeta,
    );
    expect(despues.flujoEfectivo.t.flujoOperacion).not.toBe(
      antes.flujoEfectivo.t.flujoOperacion,
    );
  });

  test("exporta los cuatro formatos con su MIME y descarga adjunta", async () => {
    const { base } = await arrancar();
    const formatos = [
      { formato: "html", tipo: "text/html" },
      { formato: "csv", tipo: "text/csv" },
      { formato: "txt", tipo: "text/plain" },
      { formato: "svg", tipo: "image/svg+xml" },
    ] as const;

    for (const { formato, tipo } of formatos) {
      const respuesta = await fetch(
        `${base}/api/empresas/${idAltamira()}/exportar/${formato}`,
      );
      expect(respuesta.status).toBe(200);
      expect(respuesta.headers.get("content-type")?.startsWith(tipo)).toBe(true);
      expect(respuesta.headers.get("content-disposition")).toContain(
        `.${formato}"`,
      );
      expect((await respuesta.text()).length).toBeGreaterThan(0);
    }
  });

  test("rechaza un Origin ajeno en mutaciones y acepta el propio", async () => {
    const { base } = await arrancar();

    const ajeno = await fetch(`${base}/api/empresas/${idAltamira()}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        origin: "http://malicioso.example",
      },
      body: JSON.stringify({ nombre: "No debería guardarse" }),
    });
    expect(ajeno.status).toBe(403);
    expect((await json<{ error: { codigo: string } }>(ajeno)).error.codigo).toBe(
      "ORIGEN_NO_PERMITIDO",
    );

    const propio = await fetch(`${base}/api/empresas/${idAltamira()}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        origin: base,
      },
      body: JSON.stringify({ nombre: "Nombre editado localmente" }),
    });
    expect(propio.status).toBe(200);
    expect((await json<{ nombre: string }>(propio)).nombre).toBe(
      "Nombre editado localmente",
    );
  });

  test("devuelve 404 para rutas desconocidas y JSON de error", async () => {
    const { base } = await arrancar();
    const respuesta = await fetch(`${base}/api/no-existe`);
    expect(respuesta.status).toBe(404);
    expect(respuesta.headers.get("content-type")?.startsWith("application/json")).toBe(
      true,
    );
    expect((await json<{ error: { codigo: string } }>(respuesta)).error.codigo).toBe(
      "NO_ENCONTRADO",
    );
  });

  test("cerrar es idempotente, detiene el servidor y cierra SQLite", async () => {
    const dir = directorioTemporal();
    const { iniciado, base } = await arrancar(join(dir, "cierre.sqlite"));

    await iniciado.cerrar();
    await iniciado.cerrar();

    expect(() => iniciado.conexion.sqlite.query("SELECT 1").get()).toThrow();
    await expect(fetch(`${base}/api/empresas`)).rejects.toThrow();
  });

  test("dos arranques secuenciales sobre la misma base conservan edición y línea base", async () => {
    const dir = directorioTemporal();
    const rutaDb = join(dir, "persistencia.sqlite");

    const primero = await arrancar(rutaDb);
    await fetch(`${primero.base}/api/empresas/${idAltamira()}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre: "Empresa persistida" }),
    });
    const fijada = await json<SnapshotLineaBase>(
      await fetch(`${primero.base}/api/empresas/${idAltamira()}/linea-base`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(fijada.indicadores.utilidadNeta).toBe(208_500);
    await primero.iniciado.cerrar();

    const segundo = await arrancar(rutaDb);
    const datos = await json<DatosEmpresaLeidos>(
      await fetch(`${segundo.base}/api/empresas/${idAltamira()}/datos`),
    );
    expect(datos.empresa.nombre).toBe("Empresa persistida");

    const releida = await json<SnapshotLineaBase | null>(
      await fetch(`${segundo.base}/api/empresas/${idAltamira()}/linea-base`),
    );
    expect(releida).toEqual(fijada);

    const resultado = await json<ResultadoEmpresa>(
      await fetch(`${segundo.base}/api/empresas/${idAltamira()}/resultados`),
    );
    expect(resultado.lineaBase).toEqual(fijada);
  });
});

describe("iniciarServidor · validación de opciones", () => {
  test("rechaza puertos fuera de rango o no enteros sin abrir la base", () => {
    for (const puerto of [-1, 1.5, 65_536, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => iniciarServidor({ puerto })).toThrow(RangeError);
    }
  });

  test("el puerto 0 exige la opción explícita de pruebas", () => {
    expect(() => iniciarServidor({ puerto: 0 })).toThrow(RangeError);
    expect(() =>
      iniciarServidor({ puerto: 0, permitirPuertoCero: false }),
    ).toThrow(RangeError);
  });

  test("rechaza una ruta de base explícitamente vacía", () => {
    for (const rutaDb of ["", "   "]) {
      expect(() => iniciarServidor({ rutaDb })).toThrow(TypeError);
    }
  });

  test("si el puerto está ocupado falla y libera la conexión abierta", async () => {
    const dir = directorioTemporal();
    const rutaDb = join(dir, "ocupado.sqlite");
    const primero = await arrancar(rutaDb);
    const ocupado = primero.iniciado.servidor.port;

    expect(() => iniciarServidor({ puerto: ocupado, rutaDb })).toThrow();

    // La primera instancia sigue sirviendo: el fallo no afecta otras conexiones.
    const respuesta = await fetch(`${primero.base}/api/empresas`);
    expect(respuesta.status).toBe(200);
  });
});
