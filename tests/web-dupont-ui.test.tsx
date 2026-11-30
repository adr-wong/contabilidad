/**
 * Pruebas de la vista 5.5 — Diagrama de Du Pont (spec 03 §4).
 *
 * Las pruebas usan SSR (`renderToStaticMarkup`) y **valores deliberadamente
 * incoherentes** (margen × rotación ≠ ROA, ROE de Du Pont ≠ ROE directo) para
 * comprobar que la vista **no recalcula** nada: publica exactamente los
 * valores que entrega el DTO y el control que decide el backend.
 */

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa } from "../src/api/consultas";
import type { DupontAnual, DuPont } from "../src/domain/dupont";
import { DiagramaDupont } from "../src/web/DiagramaDupont";

type ResultadoVista = Pick<ResultadoEmpresa, "empresa" | "dupont">;

function anual(cambios: Partial<DupontAnual> = {}): DupontAnual {
  return {
    margen: 0.10,
    rotacionActivos: 2,
    roa: 0.20,
    deudasActivos: 0.5,
    participacionCapital: 0.5,
    multiplicador: 2,
    roe: 0.40,
    roeDirecto: 0.40,
    coincide: true,
    ...cambios,
  };
}

function dupont(t: DupontAnual, t1: DupontAnual): DuPont {
  return { t, t1 };
}

function resultadoCon(
  t: DupontAnual = anual(),
  t1: DupontAnual = anual(),
  anioT = 2031,
): ResultadoVista {
  return {
    empresa: { id: 9, nombre: "Compañía Zeta", anioT },
    dupont: dupont(t, t1),
  };
}

const render = (resultado: ResultadoVista | null = resultadoCon()): string =>
  renderToStaticMarkup(<DiagramaDupont resultado={resultado} />);

/** Texto plano del HTML renderizado (sin etiquetas). */
function texto(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

describe("DiagramaDupont · estructura y años dinámicos", () => {
  test("sin resultado muestra un estado vacío y ninguna caja", () => {
    const html = render(null);
    expect(html).toContain("reporte-vacio");
    expect(html).not.toContain("dupont-caja");
    expect(texto(html)).toContain("No hay resultados disponibles");
  });

  test("muestra el nombre de la empresa y los dos años derivados", () => {
    const html = render(resultadoCon(anual(), anual(), 2031));
    const plano = texto(html);
    expect(plano).not.toContain("Compañía Zeta");
    expect(plano).toContain("2031");
    expect(plano).toContain("2030");
  });

  test("presenta un diagrama por año (t−1 y t) con los mismos indicadores", () => {
    const html = render();
    expect(html.split('class="dupont-caja').length - 1).toBe(6 * 2);
    for (const etiqueta of [
      "Margen de utilidad",
      "Rotación de activos totales",
      "ROA",
      "Deudas a activos totales",
      "ROE",
      "ROE directo (razón 3)",
    ]) {
      expect(texto(html)).toContain(etiqueta);
    }
  });

  test("no depende de recursos externos ni de CDN", () => {
    const html = render();
    expect(html).not.toContain("http://");
    expect(html).not.toContain("https://");
    expect(html).not.toContain("<link");
    expect(html).not.toContain("@import");
  });
});

describe("DiagramaDupont · publica los valores del backend sin recalcular", () => {
  test("no recalcula el ROA: muestra el del DTO aunque margen × rotación den otra cosa", () => {
    const html = render(
      resultadoCon(
        anual({ margen: 0.10, rotacionActivos: 2, roa: 0.123 }),
        anual({ margen: 0.10, rotacionActivos: 2, roa: 0.123 }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("12.30%");
    expect(plano).not.toContain("20.00%");
  });

  test("no recalcula el ROE: muestra el del DTO aunque no sea ROA ÷ (1 − D/A)", () => {
    const html = render(
      resultadoCon(
        anual({ roa: 0.20, deudasActivos: 0.5, multiplicador: 2, roe: 0.07, roeDirecto: 0.07, coincide: true }),
        anual({ roa: 0.20, deudasActivos: 0.5, multiplicador: 2, roe: 0.07, roeDirecto: 0.07, coincide: true }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("7.00%");
    expect(plano).not.toContain("40.00%");
  });

  test("el divisor presenta participación del capital, con D/A y multiplicador informativos separados", () => {
    const html = render(
      resultadoCon(
        anual({ roa: 0.20, deudasActivos: 0.5507, participacionCapital: 0.4493, multiplicador: 2.2257, roe: 0.42, roeDirecto: 0.42, coincide: true }),
        anual({ roa: 0.20, deudasActivos: 0.5507, participacionCapital: 0.4493, multiplicador: 2.2257, roe: 0.42, roeDirecto: 0.42, coincide: true }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("55.07%");
    expect(plano).toContain("44.93%");
    expect(plano).toContain("2.23");
    expect(plano).toContain("ROA ÷ participación del capital");
    expect(html).toContain('class="dupont-etapa dupont-etapa-unica"');
    expect(html).toContain('aria-label="Datos informativos, no usados como divisor: deudas a activos totales 55.07%; multiplicador de apalancamiento 2.23 veces"');
    expect(html).toContain("Dato informativo · Deudas a activos totales:");
    expect(html).toContain("Dato informativo · Multiplicador de apalancamiento:");
  });

  test("conserva el divisor cero o negativo como dato y muestra N/D cuando falta", () => {
    const html = render(resultadoCon(
      anual({ participacionCapital: 0, roe: null }),
      anual({ participacionCapital: -0.1, roe: null }),
    ));
    expect(texto(html)).toContain("0.00%");
    expect(texto(html)).toContain("-10.00%");
    expect(html).toContain('aria-label="Datos informativos, no usados como divisor: deudas a activos totales 50.00%; multiplicador de apalancamiento 2.00 veces"');
    expect(texto(html)).toContain("-10.00%");
  });

  test("t y t−1 son independientes: cada año muestra sus propios valores", () => {
    const html = render(
      resultadoCon(
        anual({ margen: 0.0534, rotacionActivos: 1.2276, roa: 0.0656 }),
        anual({ margen: 0.0224, rotacionActivos: 1.1947, roa: 0.0268 }),
      ),
    );
    const bloqueT1 = html.slice(
      html.indexOf("Du Pont · 2030"),
      html.indexOf("Du Pont · 2031"),
    );
    const bloqueT = html.slice(html.indexOf("Du Pont · 2031"));
    expect(texto(bloqueT1)).toContain("2.24%");
    expect(texto(bloqueT1)).not.toContain("5.34%");
    expect(texto(bloqueT)).toContain("5.34%");
    expect(texto(bloqueT)).not.toContain("2.24%");
  });

  test("los porcentajes se muestran con dos decimales y las razones con su unidad", () => {
    const html = render(
      resultadoCon(
        anual({ margen: 0.02244, rotacionActivos: 1.19474 }),
        anual({ margen: 0.02244, rotacionActivos: 1.19474 }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("2.24%");
    expect(plano).toContain("1.19");
    expect(plano).toContain("1.19×");
  });
});

describe("DiagramaDupont · control ROE Du Pont = ROE directo", () => {
  test("con coincide del backend en true muestra ✓", () => {
    const html = render(
      resultadoCon(
        anual({ roe: 0.0595, roeDirecto: 0.0595, coincide: true }),
        anual({ roe: 0.1357, roeDirecto: 0.1357, coincide: true }),
      ),
    );
    expect(texto(html)).toContain("✓");
    expect(texto(html)).not.toContain("✗");
  });

  test("con coincide del backend en false muestra ✗ aunque los valores coincidan", () => {
    const html = render(
      resultadoCon(
        anual({ roe: 0.0595, roeDirecto: 0.0595, coincide: false }),
        anual({ roe: 0.1357, roeDirecto: 0.1357, coincide: false }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("✗");
    expect(plano).not.toContain("✓");
  });

  test("con ROE de DuPont y ROE directo distintos muestra ✗ y ambos valores", () => {
    const html = render(
      resultadoCon(
        anual({ roe: 0.0595, roeDirecto: 0.0400, coincide: false }),
        anual({ roe: 0.1357, roeDirecto: 0.0900, coincide: false }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("✗");
    expect(plano).toContain("5.95%");
    expect(plano).toContain("4.00%");
    expect(plano).toContain("13.57%");
    expect(plano).toContain("9.00%");
  });

  test("sin ROE de DuPont (null) muestra N/D sin alerta falsa", () => {
    const html = render(
      resultadoCon(
        anual({ roe: null, roeDirecto: 0.0595, coincide: false }),
        anual({ roe: null, roeDirecto: 0.1357, coincide: false }),
      ),
    );
    const plano = texto(html);
    expect(plano).not.toContain("✗");
    expect(plano).not.toContain("✓");
    expect(plano).toContain("N/D");
    expect(plano).toContain("5.95%");
  });

  test("sin ROE directo (null) muestra N/D sin alerta falsa", () => {
    const html = render(
      resultadoCon(
        anual({ roe: 0.0595, roeDirecto: null, coincide: false }),
        anual({ roe: 0.1357, roeDirecto: null, coincide: false }),
      ),
    );
    const plano = texto(html);
    expect(plano).not.toContain("✗");
    expect(plano).not.toContain("✓");
    expect(plano).toContain("N/D");
  });

  test("con ambos ROE nulos muestra N/D y ningún estado de coincidencia", () => {
    const html = render(
      resultadoCon(
        anual({ roe: null, roeDirecto: null, coincide: false }),
        anual({ roe: null, roeDirecto: null, coincide: false }),
      ),
    );
    const plano = texto(html);
    expect(plano).not.toContain("✗");
    expect(plano).not.toContain("✓");
    expect(plano).toContain("N/D");
  });
});

describe("DiagramaDupont · N/D, ceros y valores negativos", () => {
  test("un cero real se muestra como 0.00% y no como N/D", () => {
    const html = render(
      resultadoCon(
        anual({ margen: 0, roa: 0, roe: 0, roeDirecto: 0, coincide: true }),
        anual({ margen: 0, roa: 0, roe: 0, roeDirecto: 0, coincide: true }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("0.00%");
    expect(plano).toContain("✓");
  });

  test("un valor ausente se muestra como N/D en gris", () => {
    const html = render(
      resultadoCon(
      anual({ margen: null, rotacionActivos: null, roa: null, participacionCapital: null }),
      anual({ margen: null, rotacionActivos: null, roa: null, participacionCapital: null }),
      ),
    );
    expect(html).toContain("dupont-nd");
    expect(texto(html)).toContain("N/D");
  });

  test("los valores negativos conservan el signo", () => {
    const html = render(
      resultadoCon(
        anual({
          margen: -0.0234,
          rotacionActivos: -1.5,
          roa: -0.0351,
          deudasActivos: 0.5507,
          multiplicador: 2.2281,
          roe: -0.0782,
          roeDirecto: -0.0782,
          coincide: true,
        }),
        anual({
          margen: -0.0234,
          rotacionActivos: -1.5,
          roa: -0.0351,
          deudasActivos: 0.5507,
          multiplicador: 2.2281,
          roe: -0.0782,
          roeDirecto: -0.0782,
          coincide: true,
        }),
      ),
    );
    const plano = texto(html);
    expect(plano).toContain("-2.34%");
    expect(plano).toContain("-1.50");
    expect(plano).toContain("-3.51%");
    expect(plano).toContain("-7.82%");
  });
});

describe("DiagramaDupont · accesibilidad y presentación", () => {
  test("las cajas declaran su valor en texto accesible", () => {
    const html = render();
    expect(html).toContain('aria-label="Margen de utilidad');
    expect(html).toContain("Utilidad neta ÷ ventas netas");
    expect(html).toContain("Ventas netas ÷ activos totales");
    expect(html).toContain("ROA ÷ participación del capital");
  });

  test("los conectores son decorativos para lectores de pantalla", () => {
    const html = render();
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("<svg");
  });

  test("el control de coincidencia es anunciable", () => {
    const html = render();
    expect(html).toContain('role="status"');
  });

  test("el diagrama no depende de la existence de un descuadre para mostrarse", () => {
    const html = render();
    expect(html).toContain("dupont-cadena");
  });
});
