/**
 * Pruebas del servicio de archivos estáticos del frontend (Fase 6).
 *
 * El servicio se prueba con un mapa de archivos **inyectado**, para no
 * depender del build del frontend:
 * - la raíz sirve el `index.html`;
 * - los recursos sirven su propio tipo MIME;
 * - una ruta sin extensión que no existe sirve el `index.html` (enrutado del
 *   lado del cliente);
 * - una ruta **con** extensión que no existe devuelve 404;
 * - las rutas `/api/**` las sigue atendiendo la API, no los estáticos.
 */

import { afterAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crearApi } from "../src/api/app";
import { crearServicioEstatico, tipoMime } from "../src/api/estatico";
import { openDatabase } from "../src/db/database";

const INDEX_HTML = "<!doctype html><html><body>Aplicativo</body></html>";
const APP_JS = "console.log('app');";

const ARCHIVOS = {
  "/index.html": {
    tipo: "text/html; charset=utf-8",
    base64: Buffer.from(INDEX_HTML, "utf8").toString("base64"),
  },
  "/assets/app.js": {
    tipo: "text/javascript; charset=utf-8",
    base64: Buffer.from(APP_JS, "utf8").toString("base64"),
  },
};

describe("servicio de estáticos", () => {
  test("la raíz sirve el index.html con su tipo MIME", async () => {
    const servicio = crearServicioEstatico({ archivos: ARCHIVOS });
    const respuesta = await servicio("/");
    expect(respuesta).not.toBeNull();
    expect(respuesta?.status).toBe(200);
    expect(respuesta?.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await respuesta?.text()).toBe(INDEX_HTML);
  });

  test("un recurso sirve su propio contenido y tipo", async () => {
    const servicio = crearServicioEstatico({ archivos: ARCHIVOS });
    const respuesta = await servicio("/assets/app.js");
    expect(respuesta?.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(await respuesta?.text()).toBe(APP_JS);
  });

  test("una ruta sin extensión que no existe sirve el index.html", async () => {
    const servicio = crearServicioEstatico({ archivos: ARCHIVOS });
    const respuesta = await servicio("/indicadores");
    expect(respuesta?.status).toBe(200);
    expect(await respuesta?.text()).toBe(INDEX_HTML);
  });

  test("una ruta con extensión que no existe no devuelve nada", async () => {
    const servicio = crearServicioEstatico({ archivos: ARCHIVOS });
    expect(await servicio("/assets/inexistente.js")).toBeNull();
  });

  test("el tipo MIME se deduce de la extensión", () => {
    expect(tipoMime("/a/b.css")).toBe("text/css; charset=utf-8");
    expect(tipoMime("/a/b.svg")).toBe("image/svg+xml");
    expect(tipoMime("/a/b")).toBe("application/octet-stream");
  });

  test("la API sigue atendiendo las rutas /api y deja el resto a los estáticos", async () => {
    const conexion = openDatabase(":memory:");
    try {
      const api = crearApi(conexion, {
        estatico: crearServicioEstatico({ archivos: ARCHIVOS }),
      });

      const apiRespuesta = await api(new Request("http://127.0.0.1/api/empresas"));
      expect(apiRespuesta.status).toBe(200);

      const apiDesconocida = await api(new Request("http://127.0.0.1/api/no-existe"));
      expect(apiDesconocida.status).toBe(404);

      const raiz = await api(new Request("http://127.0.0.1/"));
      expect(raiz.status).toBe(200);
      expect(await raiz.text()).toBe(INDEX_HTML);

      const rutaSPA = await api(new Request("http://127.0.0.1/antes-despues"));
      expect(rutaSPA.status).toBe(200);
      expect(await rutaSPA.text()).toBe(INDEX_HTML);
    } finally {
      conexion.sqlite.close(true);
    }
  });

  test("sin embebidos y con carpeta de disco, la raíz sirve el index.html", async () => {
    const carpeta = mkdtempSync(join(tmpdir(), "estatico-raiz-"));
    try {
      writeFileSync(join(carpeta, "index.html"), INDEX_HTML, "utf8");
      const servicio = crearServicioEstatico({ archivos: {}, carpetaDisco: carpeta });

      const raiz = await servicio("/");
      expect(raiz).not.toBeNull();
      expect(raiz?.status).toBe(200);
      expect(raiz?.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(await raiz?.text()).toBe(INDEX_HTML);
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  });

  test("sin embebidos y con carpeta de disco, las rutas del cliente y los recursos se sirven", async () => {
    const carpeta = mkdtempSync(join(tmpdir(), "estatico-disco-"));
    try {
      mkdirSync(join(carpeta, "assets"), { recursive: true });
      writeFileSync(join(carpeta, "index.html"), INDEX_HTML, "utf8");
      writeFileSync(join(carpeta, "assets", "app.js"), APP_JS, "utf8");
      const servicio = crearServicioEstatico({ archivos: {}, carpetaDisco: carpeta });

      const rutaSPA = await servicio("/antes-despues");
      expect(rutaSPA?.status).toBe(200);
      expect(await rutaSPA?.text()).toBe(INDEX_HTML);

      const recurso = await servicio("/assets/app.js");
      expect(recurso?.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
      expect(await recurso?.text()).toBe(APP_JS);

      expect(await servicio("/assets/inexistente.js")).toBeNull();
    } finally {
      rmSync(carpeta, { recursive: true, force: true });
    }
  });

  test("sin servicio de estáticos las rutas no-API devuelven 404", async () => {
    const conexion = openDatabase(":memory:");
    try {
      const api = crearApi(conexion);
      const respuesta = await api(new Request("http://127.0.0.1/"));
      expect(respuesta.status).toBe(404);
    } finally {
      conexion.sqlite.close(true);
    }
  });
});
