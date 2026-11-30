import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { AppLayout } from "../src/web/AppLayout";
import {
  BannerBalance,
  EstadoBalance,
  formatearUsd,
  formatearUsdExacto,
  hayDescuadre,
  recolectarDescuadres,
  TEXTO_RESULTADOS_SIGUEN,
  type EstadoBalanceDatos,
} from "../src/web/EstadoBalance";
import type { ResultadoVA1 } from "../src/domain/validaciones";
import type {
  ResultadoVA2,
  ResultadoVA3,
  ResultadoVA4,
} from "../src/domain/validaciones-balance";
import type { ValidacionEmpresa } from "../src/api/consultas";

const ANIO_T = 2031;

const va1 = (cumple: boolean, diferencia: number): ResultadoVA1 => ({
  id: "VA-1",
  cumple,
  totalDebe: 1000,
  totalHaber: 1000 - diferencia,
  diferencia,
});

const va2 = (cumple: boolean, diferencia: number): ResultadoVA2 => ({
  id: "VA-2",
  cumple,
  totalActivos: 5000,
  totalPasivosYCapital: 5000 - diferencia,
  diferencia,
});

const va3 = (cumple: boolean, diferencia: number): ResultadoVA3 => ({
  id: "VA-3",
  cumple,
  totalActivos: 4000,
  totalPasivosYCapital: 4000 - diferencia,
  diferencia,
});

const va4 = (cumple: boolean, diferencia: number): ResultadoVA4 => ({
  id: "VA-4",
  cumple,
  totalActivos: 3000,
  totalPasivosYCapital: 3000 - diferencia,
  diferencia,
});

function datosListo(
  validaciones: readonly ValidacionEmpresa[],
): EstadoBalanceDatos {
  return { tipo: "listo", anioT: ANIO_T, validaciones };
}

describe("formato de importes", () => {
  test("usa US$, miles con coma, sin decimales y paréntesis en negativos", () => {
    expect(formatearUsd(1234.56)).toBe("US$ 1,235");
    expect(formatearUsd(0)).toBe("US$ 0");
    expect(formatearUsd(-250)).toBe("−US$ 250");
    expect(formatearUsd(1234567.89)).toBe("US$ 1,234,568");
  });

  test("devuelve N/D para nulos y valores no finitos", () => {
    expect(formatearUsd(null)).toBe("N/D");
    expect(formatearUsd(undefined)).toBe("N/D");
    expect(formatearUsd(Number.NaN)).toBe("N/D");
    expect(formatearUsd(Number.POSITIVE_INFINITY)).toBe("N/D");
    expect(formatearUsdExacto(null)).toBe("N/D");
  });

  test("el importe exacto conserva dos decimales", () => {
    expect(formatearUsdExacto(0.01)).toBe("US$ 0.01");
    expect(formatearUsdExacto(-0.01)).toBe("−US$ 0.01");
  });
});

describe("estatus de balance en la barra superior", () => {
  test("indica cuadre cuando VA-2 cumple", () => {
    const html = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(true, 0)])} />,
    );
    expect(html).toContain("✓ Balance cuadra");
    expect(html).not.toContain("Descuadre");
  });

  test("indica el descuadre con la diferencia del backend", () => {
    const html = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(false, 1500)])} />,
    );
    expect(html).toContain("✗ Descuadre de US$ 1,500");
    expect(html).not.toContain("Balance cuadra");
  });

  test("muestra los negativos entre paréntesis", () => {
    const html = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(false, -250)])} />,
    );
    expect(html).toContain("✗ Descuadre de −US$ 250");
  });

  test("no inventa éxito sin empresa, cargando, con error o sin validación", () => {
    const casos: EstadoBalanceDatos[] = [
      { tipo: "sin-empresa" },
      { tipo: "cargando" },
      { tipo: "error", mensaje: "Fallo de red" },
      datosListo([va1(true, 0)]),
    ];
    for (const datos of casos) {
      const html = renderToStaticMarkup(<EstadoBalance datos={datos} />);
      expect(html).not.toContain("Balance cuadra");
      expect(html).not.toContain("Descuadre de");
      expect(html).toContain("role=\"status\"");
    }
  });

  test("un descuadre de 0.01 sigue siendo error y muestra el importe exacto", () => {
    const html = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(false, 0.01)])} />,
    );
    expect(html).toContain("Descuadre de");
    expect(html).not.toContain("Balance cuadra");
    expect(html).toContain("title=\"Diferencia exacta: US$ 0.01\"");
  });
});

describe("coherencia entre el indicador de cuadre y el banner", () => {
  test("no marca cuadra si falla VA-1 aunque VA-2 cumpla", () => {
    const html = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va1(false, 10), va2(true, 0)])} />,
    );
    expect(html).not.toContain("Balance cuadra");
    expect(html).toContain("✗ Descuadre");
  });

  test("no marca cuadra si falla VA-3 o VA-4 (años t−1 y t−2)", () => {
    const html3 = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(true, 0), va3(false, 20)])} />,
    );
    const html4 = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(true, 0), va4(false, 30)])} />,
    );
    expect(html3).not.toContain("Balance cuadra");
    expect(html4).not.toContain("Balance cuadra");
    expect(html3).toContain("✗ Descuadre");
    expect(html4).toContain("✗ Descuadre");
  });

  test("lista los años afectados y no suma las diferencias", () => {
    const html = renderToStaticMarkup(
      <EstadoBalance datos={datosListo([va2(true, 0), va3(false, 20), va4(false, 30)])} />,
    );
    expect(html).toContain(String(ANIO_T - 1));
    expect(html).toContain(String(ANIO_T - 2));
    // 20 + 30 = 50 nunca se muestra: las diferencias no se suman.
    expect(html).not.toContain("US$ 50");
  });

  test("el indicador y el banner nunca se contradicen", () => {
    const casos: readonly (readonly ValidacionEmpresa[])[] = [
      [va1(true, 0), va2(true, 0), va3(true, 0), va4(true, 0)],
      [va2(true, 0)],
      [va2(false, 1500)],
      [va1(false, 10), va2(true, 0)],
      [va3(false, 20)],
      [va4(false, 30)],
    ];
    for (const validaciones of casos) {
      const datos = datosListo(validaciones);
      const chip = renderToStaticMarkup(<EstadoBalance datos={datos} />);
      const banner = renderToStaticMarkup(<BannerBalance datos={datos} />);
      const hayBanner = banner.includes("banner-descuadre");
      expect(chip.includes("Balance cuadra")).toBe(!hayBanner);
    }
  });

  test("sin VA-2 el indicador es neutro y no afirma que cuadra", () => {
    const datos = datosListo([va1(true, 0)]);
    const chip = renderToStaticMarkup(<EstadoBalance datos={datos} />);
    expect(chip).not.toContain("Balance cuadra");
    expect(chip).toContain("Balance no disponible");
    expect(renderToStaticMarkup(<BannerBalance datos={datos} />)).toBe("");
  });
});

describe("banner rojo de descuadre", () => {
  test("no se muestra cuando el balance cuadra", () => {
    const datos = datosListo([va1(true, 0), va2(true, 0)]);
    expect(hayDescuadre(datos)).toBe(false);
    expect(renderToStaticMarkup(<BannerBalance datos={datos} />)).toBe("");
  });

  test("no se muestra sin datos, cargando ni con error", () => {
    const casos: EstadoBalanceDatos[] = [
      { tipo: "sin-empresa" },
      { tipo: "cargando" },
      { tipo: "error", mensaje: "Fallo de red" },
    ];
    for (const datos of casos) {
      expect(hayDescuadre(datos)).toBe(false);
      expect(renderToStaticMarkup(<BannerBalance datos={datos} />)).toBe("");
    }
  });

  test("muestra el descuadre de VA-2 con diferencia, rol alert y el texto exigido", () => {
    const datos = datosListo([va2(false, 1500)]);
    expect(hayDescuadre(datos)).toBe(true);
    const html = renderToStaticMarkup(<BannerBalance datos={datos} />);
    expect(html).toContain("role=\"alert\"");
    expect(html).toContain("US$ 1,500");
    expect(html).toContain(TEXTO_RESULTADOS_SIGUEN);
    expect(html).toContain("Los resultados siguen calculándose.");
    // El banner nombra la validación con la palabra completa, no con la sigla.
    expect(html).toContain(`Validación 2: Balance descuadrado (año ${ANIO_T}, t): diferencia US$ 1,500`);
    expect(html).not.toContain("VA-");
  });

  test("lista varias validaciones con su año dinámico y sin sumar diferencias", () => {
    const datos = datosListo([va1(false, 10), va2(true, 0), va3(false, 20), va4(false, 30)]);
    const descuadres = recolectarDescuadres(datos);
    expect(descuadres.map((item) => item.id)).toEqual(["VA-1", "VA-3", "VA-4"]);
    expect(descuadres.map((item) => item.anio)).toEqual([ANIO_T, ANIO_T - 1, ANIO_T - 2]);
    const html = renderToStaticMarkup(<BannerBalance datos={datos} />);
    expect(html).toContain(`US$ 10`);
    expect(html).toContain(`US$ 20`);
    expect(html).toContain(`US$ 30`);
    expect(html).toContain(String(ANIO_T));
    expect(html).toContain(String(ANIO_T - 1));
    expect(html).toContain(String(ANIO_T - 2));
    // Las diferencias no se suman: 10 + 20 + 30 = 60 nunca aparece.
    expect(html).not.toContain("US$ 60");
  });

  test("mantiene el importe exacto en el title de una diferencia pequeña", () => {
    const datos = datosListo([va3(false, 0.01)]);
    const html = renderToStaticMarkup(<BannerBalance datos={datos} />);
    expect(html).toContain("title=\"Diferencia exacta: US$ 0.01\"");
    expect(html).toContain("Los resultados siguen calculándose.");
  });
});

describe("integración con el layout", () => {
  test("el banner y los hijos siguen visibles con descuadre", () => {
    const datos = datosListo([va2(false, 1500)]);
    const html = renderToStaticMarkup(
      <AppLayout
        empresas={[{ id: 7, nombre: "Empresa Prueba", anioT: ANIO_T }]}
        empresaId={7}
        vista="balance"
        onSeleccionarEmpresa={() => {}}
        onNavegar={() => {}}
        estadoBalance={<EstadoBalance datos={datos} />}
        banner={<BannerBalance datos={datos} />}
      >
        <p>Contenido del balance</p>
      </AppLayout>,
    );
    expect(html).toContain("Contenido del balance");
    expect(html).toContain("Navegación principal");
    expect(html).toContain("Los resultados siguen calculándose.");
    expect(html).toContain("✗ Descuadre de US$ 1,500");
    // No hay modal ni botón de cierre que esconda el aviso.
    expect(html).not.toContain("Cerrar");
    expect(html).not.toContain("role=\"dialog\"");
  });

  test("sin descuadre no hay banner, pero el estatus de cuadre sí aparece", () => {
    const datos = datosListo([va2(true, 0)]);
    const html = renderToStaticMarkup(
      <AppLayout
        empresas={[{ id: 7, nombre: "Empresa Prueba", anioT: ANIO_T }]}
        empresaId={7}
        vista="menu"
        onSeleccionarEmpresa={() => {}}
        onNavegar={() => {}}
        estadoBalance={<EstadoBalance datos={datos} />}
        banner={hayDescuadre(datos) ? <BannerBalance datos={datos} /> : undefined}
      >
        <p>Contenido</p>
      </AppLayout>,
    );
    expect(html).toContain("✓ Balance cuadra");
    expect(html).not.toContain("Los resultados siguen calculándose.");
    expect(html).not.toContain("banner-descuadre");
  });
});
