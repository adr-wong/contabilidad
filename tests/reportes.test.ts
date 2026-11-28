import { describe, expect, test } from "bun:test";
import { openDatabase } from "../src/db/database";
import { loadFixture } from "../src/db/seed-loader";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import { guardarLineaBase } from "../src/db/linea-base-repository";
import {
  calcularEmpresa,
  type Conexion,
  type ResultadoEmpresa,
} from "../src/api/consultas";
import {
  filasReporte,
  renderCsv,
  renderHtml,
  renderTxt,
} from "../src/api/reportes";
import type { SnapshotLineaBase } from "../src/domain/comparador-linea-base";

function conConexion<T>(prueba: (conexion: Conexion) => T): T {
  const conexion = openDatabase(":memory:");
  try {
    return prueba(conexion);
  } finally {
    conexion.sqlite.close();
  }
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

function resultadoGenerico(conexion: Conexion): ResultadoEmpresa {
  const { empresaId } = loadFixture(conexion.db, genericFixture);
  const resultado = calcularEmpresa(conexion, empresaId);
  if (!resultado) throw new Error("El caso genérico no se calculó");
  return resultado;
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
      utilidadNeta: 12,
      flujoOperacion: 8,
      flujoEfectivoLibre: 3,
    },
    diferenciaBalance: 0,
  };
}

const SECCIONES = [
  "Empresa",
  "Estado de resultados",
  "Balance general",
  "Conciliación de utilidades retenidas",
  "Flujo de efectivo",
  "Razones financieras",
  "Du Pont",
  "Análisis horizontal y vertical",
  "Indicadores complementarios",
  "Comentarios",
  "Validaciones",
  "Alertas",
  "Cuentas sin clasificar",
  "Línea base",
  "Comparación Antes vs. Después",
] as const;

describe("filasReporte", () => {
  test("recorre todas las secciones con cifras de Altamira y años reales", () => {
    conConexion((conexion) => {
      const filas = filasReporte(resultadoAltamira(conexion));

      expect(new Set(filas.map((fila) => fila.seccion))).toEqual(new Set(SECCIONES));

      expect(filas).toContainEqual({
        seccion: "Estado de resultados",
        ruta: "2025.utilidadNeta",
        valor: 208_500,
      });
      expect(filas).toContainEqual({
        seccion: "Estado de resultados",
        ruta: "2024.utilidadNeta",
        valor: 458_250,
      });
      expect(filas).toContainEqual({
        seccion: "Balance general",
        ruta: "2024.totalActivos",
        valor: 6_985_250,
      });
      expect(filas).toContainEqual({
        seccion: "Flujo de efectivo",
        ruta: "2025.flujoOperacion",
        valor: 194_500,
      });
      expect(filas).toContainEqual({
        seccion: "Estado de resultados",
        ruta: "2024.utilidadPorAccion",
        valor: 2.29125,
      });
      expect(
        filas.some(
          (fila) => fila.seccion === "Razones financieras" && fila.ruta.startsWith("razones["),
        ),
      ).toBe(true);
      expect(
        filas.some(
          (fila) => fila.seccion === "Indicadores complementarios" && fila.ruta.startsWith("d.productos["),
        ),
      ).toBe(true);
    });
  });

  test("humaniza el identificador de validación en la ruta y en el valor", () => {
    conConexion((conexion) => {
      const id = idAltamira(conexion);
      // Un descuadre genera alertas: sus identificadores también se humanizan.
      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 5000 WHERE empresa_id = ? AND nombre = 'Caja y bancos'",
        [id],
      );
      const filas = filasReporte(resultadoAltamira(conexion));

      expect(filas).toContainEqual({
        seccion: "Validaciones",
        ruta: "[Validación 1].id",
        valor: "Validación 1",
      });
      expect(filas).toContainEqual({
        seccion: "Validaciones",
        ruta: "[Validación 9].id",
        valor: "Validación 9",
      });

      const alertas = filas.filter((fila) => fila.seccion === "Alertas");
      expect(alertas.length).toBeGreaterThan(0);
      for (const alerta of alertas) {
        expect(alerta.ruta).not.toContain("VA-");
        expect(String(alerta.valor)).not.toContain("VA-");
      }
      expect(alertas.some((fila) => fila.ruta === "[Validación 1].id")).toBe(true);

      // La sigla interna es contrato con el backend: no aparece ni en rutas
      // ni en valores publicados.
      expect(filas.some((fila) => fila.ruta.includes("VA-"))).toBe(false);
      expect(
        filas.some(
          (fila) => typeof fila.valor === "string" && /^VA-\d+$/.test(fila.valor),
        ),
      ).toBe(false);
    });
  });

  test("el caso genérico aporta la cifra 222600 y su FO 147600", () => {
    conConexion((conexion) => {
      const filas = filasReporte(resultadoGenerico(conexion));
      expect(filas).toContainEqual({
        seccion: "Estado de resultados",
        ruta: "2025.utilidadNeta",
        valor: 222_600,
      });
      expect(filas).toContainEqual({
        seccion: "Flujo de efectivo",
        ruta: "2025.flujoOperacion",
        valor: 147_600,
      });
    });
  });

  test("conserva null y lo publica como N/D en los tres formatos", () => {
    conConexion((conexion) => {
      const resultado = resultadoGenerico(conexion);
      const filas = filasReporte(resultado);
      expect(filas).toContainEqual({
        seccion: "Indicadores complementarios",
        ruta: "c.2025.precioUtilidad",
        valor: null,
      });

      expect(renderTxt(resultado)).toContain("c.2025.precioUtilidad: N/D");
      expect(renderCsv(resultado)).toContain(",c.2025.precioUtilidad,N/D\r\n");
      expect(renderHtml(resultado)).toContain("N/D");
    });
  });

  test("incluye la comparación Antes vs. Después cuando existe línea base", () => {
    conConexion((conexion) => {
      const id = idAltamira(conexion);
      guardarLineaBase(conexion.sqlite, id, snapshot(0.05));
      const filas = filasReporte(resultadoAltamira(conexion));

      expect(filas).toContainEqual({
        seccion: "Comparación Antes vs. Después",
        ruta: "indicadores[roa].antes",
        valor: 0.05,
      });
      expect(
        filas.some(
          (fila) =>
            fila.seccion === "Comparación Antes vs. Después" &&
            fila.ruta === "indicadores[roa].despues",
        ),
      ).toBe(true);
    });
  });
});

describe("renderCsv", () => {
  test("cabecera RFC4180 y números negativos sin neutralizar", () => {
    conConexion((conexion) => {
      const resultado = resultadoAltamira(conexion);
      const csv = renderCsv(resultado);
      expect(csv.startsWith("seccion,ruta,valor\r\n")).toBe(true);
      expect(csv.endsWith("\r\n")).toBe(true);

      const negativo = filasReporte(resultado).find(
        (fila) =>
          fila.seccion === "Flujo de efectivo" &&
          typeof fila.valor === "number" &&
          fila.valor < 0,
      );
      expect(negativo).toBeDefined();
      expect(csv).toContain(`,${String(negativo!.valor)}\r\n`);
      expect(csv).not.toContain(`,'${String(negativo!.valor)}`);
    });
  });

  test("entrecomilla comas, comillas y saltos de línea", () => {
    conConexion((conexion) => {
      const { empresaId } = loadFixture(conexion.db, genericFixture);
      conexion.sqlite.run(
        `UPDATE productos SET nombre = ?
          WHERE empresa_id = ? AND id = (
            SELECT id FROM productos WHERE empresa_id = ? ORDER BY id LIMIT 1
          )`,
        ['Línea, "especial"\nsegunda', empresaId, empresaId],
      );

      const csv = renderCsv(calcularEmpresa(conexion, empresaId)!);
      expect(csv).toContain('"Línea, ""especial""\nsegunda"');
    });
  });

  test("neutraliza fórmulas solo en textos con prefijo = + - @ tab o CR", () => {
    conConexion((conexion) => {
      const { empresaId } = loadFixture(conexion.db, genericFixture);
      const nombres = ["=SUMA(A1:A2)", "+SUMA(A1)", "-SUMA(A1)", "@SUMA(A1)", "\tTab", "\rCR"];
      for (const nombre of nombres) {
        conexion.sqlite.run(
          "INSERT INTO productos (empresa_id, nombre, unidades_t, precio_t) VALUES (?, ?, 1, 1)",
          [empresaId, nombre],
        );
      }

      const csv = renderCsv(calcularEmpresa(conexion, empresaId)!);
      expect(csv).toContain(",'=SUMA(A1:A2)\r\n");
      expect(csv).toContain(",'+SUMA(A1)\r\n");
      expect(csv).toContain(",'-SUMA(A1)\r\n");
      expect(csv).toContain(",'@SUMA(A1)\r\n");
      expect(csv).toContain(",'\tTab\r\n");
      expect(csv).toContain(`"'\rCR"`);
    });
  });

  test("no publica la sigla interna de validación en ruta ni en valor", () => {
    conConexion((conexion) => {
      const csv = renderCsv(resultadoAltamira(conexion));

      expect(csv).not.toContain("VA-");
      expect(csv).toContain("Validaciones,[Validación 1].id,Validación 1");
    });
  });
});

describe("renderHtml", () => {
  test("es autónomo, escapa dinámicos y no incluye scripts ni red", () => {
    conConexion((conexion) => {
      const { empresaId } = loadFixture(conexion.db, genericFixture);
      const nombre = `<script>alert("x")</script> & 'Hijos'`;
      conexion.sqlite.run("UPDATE empresas SET nombre = ? WHERE id = ?", [nombre, empresaId]);
      conexion.sqlite.run(
        "UPDATE productos SET nombre = ? WHERE empresa_id = ? AND id = (SELECT id FROM productos WHERE empresa_id = ? ORDER BY id LIMIT 1)",
        [`<img src=x onerror='alert(1)'>`, empresaId, empresaId],
      );

      const html = renderHtml(calcularEmpresa(conexion, empresaId)!);
      expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
      expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
      expect(html).toContain("&amp;");
      expect(html).toContain("&#39;Hijos&#39;");
      expect(html).toContain("&lt;img src=x onerror=&#39;alert(1)&#39;&gt;");
      expect(html).not.toContain("<script");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<link");
      expect(html).not.toContain("http://");
      expect(html).not.toContain("https://");
    });
  });

  test("muestra banner rojo no bloqueante cuando el balance no cuadra", () => {
    conConexion((conexion) => {
      const id = idAltamira(conexion);
      conexion.sqlite.run(
        "UPDATE cuentas SET debe_t = debe_t + 5000 WHERE empresa_id = ? AND nombre = 'Caja y bancos'",
        [id],
      );
      const resultado = calcularEmpresa(conexion, id)!;
      const html = renderHtml(resultado);

      expect(html).toContain("banner-descuadre");
      expect(html).toContain("5000");
      expect(html).toContain("US$");
      expect(html).toContain("Razones financieras");
      expect(html).toContain("13");
    });
  });

  test("publica todas las secciones, comentarios, validaciones, alertas y comparación", () => {
    conConexion((conexion) => {
      const id = idAltamira(conexion);
      guardarLineaBase(conexion.sqlite, id, snapshot(0.05));
      const html = renderHtml(resultadoAltamira(conexion));

      for (const seccion of SECCIONES) {
        expect(html).toContain(seccion);
      }
      expect(html).toContain("Validación 1");
      expect(html).toContain("208500");
      expect(html).toContain("194500");
    });
  });

  test("regresión: el HTML exportado no contiene la sigla VA-", () => {
    conConexion((conexion) => {
      const html = renderHtml(resultadoAltamira(conexion));

      expect(html).not.toContain("VA-");
      expect(html).not.toMatch(/VA-\d/);
      expect(html).toContain("Validación 1");
      expect(html).toContain("Validación 9");
    });
  });
});

describe("renderTxt", () => {
  test("es legible, conserva decimales y marca N/D", () => {
    conConexion((conexion) => {
      const txt = renderTxt(resultadoAltamira(conexion));
      expect(txt).toContain("REPORTE FINANCIERO");
      expect(txt).toContain("2025.utilidadNeta: 208500");
      expect(txt).toContain("2024.utilidadPorAccion: 2.29125");
      expect(txt).toContain("2025.flujoOperacion: 194500");
      expect(txt).toContain("Estado de resultados");
      expect(txt).toContain("Comparación Antes vs. Después");
    });

    conConexion((conexion) => {
      const txt = renderTxt(resultadoGenerico(conexion));
      expect(txt).toContain("c.2025.precioUtilidad: N/D");
    });
  });

  test("escapa el contenido dinámico en HTML también en TXT sin alterarlo", () => {
    conConexion((conexion) => {
      const { empresaId } = loadFixture(conexion.db, genericFixture);
      const nombre = `Comercial <Ejemplo> & "Cía" 'S.A.'`;
      conexion.sqlite.run("UPDATE empresas SET nombre = ? WHERE id = ?", [nombre, empresaId]);
      const txt = renderTxt(calcularEmpresa(conexion, empresaId)!);
      expect(txt).toContain(nombre);
    });
  });

  test("no publica la sigla interna de validación", () => {
    conConexion((conexion) => {
      const txt = renderTxt(resultadoAltamira(conexion));

      expect(txt).not.toContain("VA-");
      expect(txt).toContain("[Validación 1].id: Validación 1");
    });
  });
});
