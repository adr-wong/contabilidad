import { describe, expect, test } from "bun:test";
import { openDatabase } from "../src/db/database";
import { loadFixture } from "../src/db/seed-loader";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { crearApi } from "../src/api/app";
import { calcularEmpresa, type Conexion, type ResultadoEmpresa } from "../src/api/consultas";
import { renderSvg } from "../src/api/reporte-svg";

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

function idAltamira(conexion: Conexion): number {
  return conexion.sqlite
    .query<{ id: number }, []>("SELECT id FROM empresas ORDER BY id LIMIT 1")
    .get()!.id;
}

function resultadoAltamira(conexion: Conexion): ResultadoEmpresa {
  const resultado = calcularEmpresa(conexion, idAltamira(conexion));
  if (!resultado) throw new Error("Altamira no se calculó");
  return resultado;
}

function conRoe(
  resultado: ResultadoEmpresa,
  t: number | null,
  t1: number | null,
): ResultadoEmpresa {
  const roe = resultado.razones.porCodigo.roe;
  return {
    ...resultado,
    razones: {
      ...resultado.razones,
      porCodigo: {
        ...resultado.razones.porCodigo,
        roe: {
          ...roe,
          t: { ...roe.t, valor: t },
          t1: { ...roe.t1, valor: t1 },
        },
      },
    },
  };
}

describe("renderSvg", () => {
  test("dibuja el comparativo ROE con años y nombre reales y etiquetas en porcentaje", () => {
    const conexion = openDatabase(":memory:");
    try {
      const svg = renderSvg(resultadoAltamira(conexion));
      expect(svg.startsWith("<?xml")).toBe(true);
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('role="img"');
      expect(svg).toContain("<title");
      expect(svg).toContain("<desc");
      expect(svg).toContain("Industrias Plásticas Altamira, S.A.");
      expect(svg).toContain("ROE");
      expect(svg).toContain("2025");
      expect(svg).toContain("2024");
      expect(svg).toContain("5.95%");
      expect(svg).toContain("13.57%");
      expect(svg).not.toContain("<script");
      expect(svg).not.toContain("NaN");
      expect(svg).not.toContain("Infinity");
    } finally {
      conexion.sqlite.close();
    }
  });

  test("maneja ROE negativo, cero y N/D sin NaN ni Infinity", () => {
    const conexion = openDatabase(":memory:");
    try {
      const base = resultadoAltamira(conexion);
      const negativo = renderSvg(conRoe(base, -0.25, 0));
      expect(negativo).toContain("-25.00%");
      expect(negativo).toContain("0.00%");
      expect(negativo).not.toContain("NaN");
      expect(negativo).not.toContain("Infinity");

      const sinDato = renderSvg(conRoe(base, null, null));
      expect(sinDato).toContain("N/D");
      expect(sinDato).not.toContain("NaN");
      expect(sinDato).not.toContain("Infinity");
    } finally {
      conexion.sqlite.close();
    }
  });

  test("escapa nombres con XML/script y no emite recursos de red ni scripts", () => {
    const conexion = openDatabase(":memory:");
    try {
      const id = idAltamira(conexion);
      conexion.sqlite.run("UPDATE empresas SET nombre = ? WHERE id = ?", [
        '</title><script>alert("x")</script> & <b>',
        id,
      ]);
      const svg = renderSvg(resultadoAltamira(conexion));
      expect(svg).not.toContain("<script");
      expect(svg).not.toContain("</title><script");
      expect(svg).toContain("&lt;script&gt;");
      expect(svg).toContain("&amp;");
      expect(svg).not.toContain("href=");
      expect(svg).not.toContain("onload=");
    } finally {
      conexion.sqlite.close();
    }
  });

  test("muestra el banner de descuadre cuando el balance no cuadra", () => {
    const conexion = openDatabase(":memory:");
    try {
      const id = idAltamira(conexion);
      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 5000 WHERE empresa_id = ? AND nombre = 'Caja y bancos'",
        [id],
      );
      const svg = renderSvg(resultadoAltamira(conexion));
      expect(svg).toContain("Descuadre");
      expect(svg).toContain("5000");
    } finally {
      conexion.sqlite.close();
    }
  });
});

describe("GET /api/empresas/:id/exportar/:formato", () => {
  test("exporta HTML, CSV y TXT tabulares con UN y FO de Altamira", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const html = await peticion(api, `/api/empresas/${id}/exportar/html`);
      const csv = await peticion(api, `/api/empresas/${id}/exportar/csv`);
      const txt = await peticion(api, `/api/empresas/${id}/exportar/txt`);

      expect(html.status).toBe(200);
      expect(csv.status).toBe(200);
      expect(txt.status).toBe(200);

      expect(html.headers.get("Content-Type")).toContain("text/html");
      expect(csv.headers.get("Content-Type")).toContain("text/csv");
      expect(txt.headers.get("Content-Type")).toContain("text/plain");
      for (const respuesta of [html, csv, txt]) {
        expect(respuesta.headers.get("Content-Type")!.toLowerCase()).toContain("utf-8");
      }

      const textoHtml = await html.text();
      const textoCsv = await csv.text();
      const textoTxt = await txt.text();
      expect(textoHtml).toContain("208500");
      expect(textoCsv).toContain("2025.utilidadNeta,208500");
      expect(textoTxt).toContain("2025.utilidadNeta: 208500");
      expect(textoCsv).toContain("2025.flujoOperacion,194500");
      expect(textoTxt).toContain("2025.flujoOperacion: 194500");
    });
  });

  test("los reportes descargados no publican la sigla interna VA-", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      for (const formato of ["html", "csv", "txt", "svg"]) {
        const respuesta = await peticion(api, `/api/empresas/${id}/exportar/${formato}`);
        expect(respuesta.status).toBe(200);
        const cuerpo = await respuesta.text();
        expect(cuerpo).not.toContain("VA-");
        expect(cuerpo).not.toMatch(/VA-\d/);
      }

      const csv = await (await peticion(api, `/api/empresas/${id}/exportar/csv`)).text();
      expect(csv).toContain("Validaciones,[Validación 1].id,Validación 1");
    });
  });

  test("el caso genérico publica 222600 y FO 147600 en los formatos tabulares", async () => {
    await conApi(async ({ conexion, api }) => {
      const { empresaId } = loadFixture(conexion.db, genericFixture);
      const csv = await (await peticion(api, `/api/empresas/${empresaId}/exportar/csv`)).text();
      const txt = await (await peticion(api, `/api/empresas/${empresaId}/exportar/txt`)).text();

      expect(csv).toContain("2025.utilidadNeta,222600");
      expect(txt).toContain("2025.utilidadNeta: 222600");
      expect(csv).toContain("2025.flujoOperacion,147600");
      expect(txt).toContain("2025.flujoOperacion: 147600");
    });
  });

  test("exporta SVG autónomo con ROE y cabeceras de descarga correctas", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const respuesta = await peticion(api, `/api/empresas/${id}/exportar/svg`);
      expect(respuesta.status).toBe(200);
      expect(respuesta.headers.get("Content-Type")).toContain("image/svg+xml");
      expect(respuesta.headers.get("Content-Disposition")).toBe(
        `attachment; filename="empresa-${id}-2025.svg"`,
      );

      const svg = await respuesta.text();
      expect(svg).toContain("<svg");
      expect(svg).toContain("5.95%");
      expect(svg).toContain("13.57%");
    });
  });

  test("nombra el archivo solo con id y año reales, incluso con nombre malicioso", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      conexion.sqlite.run("UPDATE empresas SET nombre = ?, anio_t = 2031 WHERE id = ?", [
        'Mal <script>alert("x")</script> & Cía',
        id,
      ]);

      const html = await peticion(api, `/api/empresas/${id}/exportar/html`);
      expect(html.status).toBe(200);
      expect(html.headers.get("Content-Disposition")).toBe(
        `attachment; filename="empresa-${id}-2031.html"`,
      );
      const cuerpo = await html.text();
      expect(cuerpo).not.toContain("<script");
      expect(cuerpo).toContain("&lt;script&gt;");

      const svg = await peticion(api, `/api/empresas/${id}/exportar/svg`);
      expect(svg.headers.get("Content-Disposition")).toBe(
        `attachment; filename="empresa-${id}-2031.svg"`,
      );
      const textoSvg = await svg.text();
      expect(textoSvg).toContain("2031");
      expect(textoSvg).toContain("2030");
      expect(textoSvg).not.toContain("<script");
      expect(textoSvg).toContain("&lt;script&gt;");
    });
  });

  test("recalcula en cada petición y refleja cambios SQL sin caché", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      const antes = await (await peticion(api, `/api/empresas/${id}/exportar/csv`)).text();
      expect(antes).toContain("2025.utilidadNeta,208500");

      conexion.sqlite.run(
        "UPDATE cuentas SET haber_t = haber_t + 1000 WHERE empresa_id = ? AND nombre = 'Ventas brutas'",
        [id],
      );

      const despues = await (await peticion(api, `/api/empresas/${id}/exportar/csv`)).text();
      expect(despues).toContain("2025.ventasBrutas,9541000");
      expect(despues).toContain("2025.utilidadNeta,209250");
    });
  });

  test("un descuadre no bloquea la exportación y muestra el banner en HTML", async () => {
    await conApi(async ({ conexion, api }) => {
      const id = idAltamira(conexion);
      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 5000 WHERE empresa_id = ? AND nombre = 'Caja y bancos'",
        [id],
      );

      const respuesta = await peticion(api, `/api/empresas/${id}/exportar/html`);
      expect(respuesta.status).toBe(200);
      const cuerpo = await respuesta.text();
      expect(cuerpo).toContain("Descuadre");
      expect(cuerpo).toContain("5000");
    });
  });

  test("400 para id inválido o formato desconocido", async () => {
    await conApi(async ({ api }) => {
      for (const id of ["abc", "0", "-2", "1.5", "99999999999999999999"]) {
        const respuesta = await peticion(api, `/api/empresas/${id}/exportar/html`);
        expect(respuesta.status).toBe(400);
        const error = (await respuesta.json()) as { error: { codigo: string } };
        expect(error.error.codigo).toBe("ID_INVALIDO");
      }

      const formato = await peticion(api, "/api/empresas/1/exportar/pdf");
      expect(formato.status).toBe(400);
      const error = (await formato.json()) as { error: { codigo: string } };
      expect(error.error.codigo).toBe("FORMATO_INVALIDO");
    });
  });

  test("404 para empresa inexistente con formato válido", async () => {
    await conApi(async ({ api }) => {
      const respuesta = await peticion(api, "/api/empresas/999999/exportar/svg");
      expect(respuesta.status).toBe(404);
      const error = (await respuesta.json()) as { error: { codigo: string } };
      expect(error.error.codigo).toBe("NO_ENCONTRADO");
    });
  });

  test("405 con Allow: GET para métodos no admitidos", async () => {
    await conApi(async ({ api }) => {
      for (const metodo of ["POST", "PUT", "DELETE"]) {
        const respuesta = await peticion(api, "/api/empresas/1/exportar/html", metodo);
        expect(respuesta.status).toBe(405);
        expect(respuesta.headers.get("Allow")).toBe("GET");
        const error = (await respuesta.json()) as { error: { codigo: string } };
        expect(error.error.codigo).toBe("METODO_NO_PERMITIDO");
      }
    });
  });
});
