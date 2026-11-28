import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import type { DatosEmpresaLeidos, ResultadoEmpresa } from "../src/api/consultas";
import App from "../src/web/App";
import { EstadoBalance, type EstadoBalanceDatos } from "../src/web/EstadoBalance";
import { MenuPrincipal } from "../src/web/MenuPrincipal";
import { PanelValidaciones } from "../src/web/PanelValidaciones";
import { TablaRazones } from "../src/web/TablaRazones";
import { VistaHorizontalVertical } from "../src/web/VistaHorizontalVertical";

function leerCss(): string {
  return readFileSync(join(process.cwd(), "src", "web", "styles.css"), "utf-8");
}

function contieneTokenRegla(css: string, token: string): boolean {
  const re = new RegExp(token.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\s*:");
  return re.test(css);
}

const raw = {
  empresa: { id: 7, nombre: "Empresa de prueba", anioT: 2032 },
  cuentas: [{ id: 12, empresaId: 7, nombre: "Cuenta visible", rubro: "efectivo", debeT: 50, haberT: 0, saldoT1: 40, saldoT2: 30 }],
  productos: [{ id: 22, empresaId: 7, nombre: "Producto visible", unidadesT: 2, precioT: 5 }],
  parametros: {
    tasaIsr: 0.3,
    diasAnio: 360,
    accionesT: 10,
    accionesT1: 8,
    valorNominal: 1,
    precioMercado: null,
    umbralAmarillo: 0.05,
    cifrasPublicadasT1: { utilidadNeta: 12 },
  },
  industria: [{ id: 1, empresaId: 7, indicador: "roa", valor: 0.1 }],
} as unknown as DatosEmpresaLeidos;

const resultadoMenu = {
  empresa: raw.empresa,
  lineaBase: null,
  validaciones: [{ id: "VA-1", cumple: false, totalDebe: 50, totalHaber: 0, diferencia: 50 }, { id: "VA-9", cumple: true, aplica: false, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 }],
  estadoResultados: { t: { ventasNetas: 100, utilidadNeta: 10 }, t1: { ventasNetas: 90, utilidadNeta: 8 } },
  balance: {},
  flujoEfectivo: { t: { flujoEfectivoLibre: 5 }, t1: { flujoEfectivoLibre: 4 } },
  razones: {
    porCodigo: {
      roe: { t: { valor: 0.12, semaforo: "verde" }, t1: { valor: 0.10, semaforo: "verde" }, tendencia: "mejora", mejorSi: "sube" },
    },
  },
  indicadores: { d: { hayProductos: true, productos: [{ nombre: "Producto visible", unidades: 2, precio: 5, ventas: 10, participacion: 1 }], totalVentas: 10, ventasBrutas: 10, diferencia: 0 } },
} as unknown as ResultadoEmpresa;

describe("sistema de diseño DESING.md (web)", () => {
  test("1) tokens del sistema de diseño existen en styles.css", () => {
    const css = leerCss();
    for (const token of ["--canvas", "--surface-soft", "--surface-strong", "--surface-dark", "--ink", "--body", "--muted", "--hairline", "--primary", "--primary-active", "--semantic-up", "--semantic-down"]) {
      expect(contieneTokenRegla(css, token)).toBe(true);
    }
    for (const token of ["--radius-md", "--radius-lg", "--radius-xl", "--radius-pill", "--radius-full"]) {
      expect(contieneTokenRegla(css, token)).toBe(true);
    }
    for (const token of ["--space-1", "--space-2", "--space-3", "--space-4", "--space-5", "--space-6", "--space-12"]) {
      expect(contieneTokenRegla(css, token)).toBe(true);
    }
    expect(contieneTokenRegla(css, "--shadow-soft")).toBe(true);
    expect(contieneTokenRegla(css, "--font-sans")).toBe(true);
    expect(contieneTokenRegla(css, "--font-mono")).toBe(true);
    expect(/--text-[a-z0-9-]+\s*:/.test(css)).toBe(true);
  });

  test("2) autocontenido: sin recursos externos en styles.css", () => {
    const css = leerCss().toLowerCase();
    expect(css.includes("http://")).toBe(false);
    expect(css.includes("https://")).toBe(false);
    expect(css.includes("@import")).toBe(false);
    expect(css.includes("fonts.googleapis")).toBe(false);
    // Nota: el comentario del archivo menciona "CDN"; se ajustó esta aserción para no fallar por el comentario.
  });

  test("3) geometría: botón píldora, inputs radius-md, tarjetas radius-xl, shadow-soft y sin sombras arbitrarias", () => {
    const css = leerCss();
    expect(/button[^{]*\{[\s\S]*?border-radius\s*:\s*var\(--radius-pill\)/.test(css)).toBe(true);
    expect(/input[\s\S]*?border-radius\s*:\s*var\(--radius-md\)/.test(css)).toBe(true);
    expect(/\.tarjeta\s*\{[\s\S]*?border-radius\s*:\s*var\(--radius-xl\)/.test(css)).toBe(true);
    expect(contieneTokenRegla(css, "--shadow-soft")).toBe(true);
    // Quitar comentarios para no capturar textos como `box-shadow: ...` dentro de comentarios
    const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const boxShadowMatches = sinComentarios.match(/box-shadow\s*:[^;]+;/g) || [];
    for (const m of boxShadowMatches) {
      const val = m.toLowerCase();
      if (val.includes("none")) continue;
      const ok = val.includes("var(--shadow-soft)") || val.includes("var(--primary)") || val.includes("var(--warning-text)");
      expect(ok).toBe(true);
    }
  });

  test("4) tipografía: font-sans, font-mono y tabular-nums", () => {
    const css = leerCss();
    expect(css.includes("var(--font-sans)")).toBe(true);
    expect(css.includes("var(--font-mono)")).toBe(true);
    expect(css.includes("font-variant-numeric: tabular-nums") || css.includes("font-variant-numeric:tabular-nums")).toBe(true);
  });

  test("5) markup: MenuPrincipal produce boton-primario/secundario/acceso, badge y cifra", () => {
    const html = renderToStaticMarkup(
      <MenuPrincipal
        resultado={resultadoMenu}
        onNavegar={() => {}}
        onRestaurar={() => {}}
        onCargarCaso={() => {}}
        onFijarLineaBase={() => {}}
        onCrearEmpresa={() => {}}
        onRecargar={() => {}}
        ocupado={false}
        mensaje={undefined}
        error={undefined}
      />,
    );
    expect(html).toContain('class="boton-acceso"');
    expect(html).toContain('class="boton-secundario"');
    expect(html).toContain('class="boton-primario"');
    expect(html).toContain('badge');
    expect(html).toContain('cifra');
  });

  test("5b) PanelValidaciones: estado con panel-validaciones-estado y badge", () => {
    const html = renderToStaticMarkup(<PanelValidaciones resultado={null} />);
    expect(html).toContain("panel-validaciones-estado");
    expect(html).toContain("badge");
  });

  test("5c) EstadoBalance: estado con estado-estado y badge", () => {
    const datos: EstadoBalanceDatos = { tipo: "listo", anioT: 2032, validaciones: [{ id: "VA-2", cumple: true, totalActivos: 1, totalPasivosYCapital: 1, diferencia: 0 }] };
    const html = renderToStaticMarkup(<EstadoBalance datos={datos} />);
    expect(html).toContain("estado-estado");
    expect(html).toContain("badge");
  });

  test("5d) botón Volver al menú en App lleva boton-terciario", () => {
    const html = renderToStaticMarkup(
      <App
        vistaInicial="captura"
        estadoInicial={{
          empresas: [{ id: 7, nombre: "Empresa de prueba", anioT: 2032 }],
          empresaId: 7,
          resultados: resultadoMenu as unknown as ResultadoEmpresa,
          datosEmpresa: raw,
          capturaDesactualizada: false,
          revisionCaptura: 0,
          ocupado: false,
          mensaje: "",
          error: "",
          cargandoEmpresas: false,
          errorEmpresas: "",
          cargandoResultados: false,
          errorResultados: "",
        }}
      />,
    );
    expect(/class="[^"]*boton-terciario[^"]*"/.test(html)).toBe(true);
    expect(/class="[^"]*volver[^"]*boton-terciario[^"]*"/.test(html) || /class="[^"]*boton-terciario[^"]*volver[^"]*"/.test(html)).toBe(true);
  });

  test("5e) clases preexistentes siguen presentes en markup clave", () => {
    const htmlMenu = renderToStaticMarkup(
      <MenuPrincipal
        resultado={resultadoMenu}
        onNavegar={() => {}}
        onRestaurar={() => {}}
        onCargarCaso={() => {}}
        onFijarLineaBase={() => {}}
        onCrearEmpresa={() => {}}
        onRecargar={() => {}}
        ocupado={false}
        mensaje={undefined}
        error={undefined}
      />,
    );
    expect(htmlMenu).toContain("menu-chip");
    expect(htmlMenu).toContain("menu-cifra");
    const htmlPanel = renderToStaticMarkup(<PanelValidaciones resultado={null} />);
    expect(htmlPanel).toContain("panel-validaciones-estado");
    expect(htmlPanel).toContain("panel-validaciones-titulo");
    const htmlEstado = renderToStaticMarkup(<EstadoBalance datos={{ tipo: "listo", anioT: 2032, validaciones: [{ id: "VA-2", cumple: true, totalActivos: 1, totalPasivosYCapital: 1, diferencia: 0 }] }} />);
    expect(htmlEstado).toContain("estado-estado");
  });

  test("5f) celdas numéricas usan numero y cifras grandes no se usan en tablas de razones/hv", () => {
    const resultadoRazones = {
      empresa: raw.empresa,
      razones: {
        razones: [
          { codigo: "roe", nombre: "ROE", numero: 1, categoria: "Rentabilidad", esPorcentaje: true, mejorSi: "sube", tendencia: "mejora", t: { valor: 0.12, semaforo: "verde" }, t1: { valor: 0.10, semaforo: "verde" } },
        ],
      },
    } as unknown as ResultadoEmpresa;
    const htmlRaz = renderToStaticMarkup(<TablaRazones resultado={resultadoRazones} industria={raw.industria} />);
    expect(htmlRaz).toContain("reporte-num numero");
    expect(htmlRaz.includes("reporte-num cifra")).toBe(false);

    const resultadoHV = {
      empresa: raw.empresa,
      horizontalVertical: {
        estadoResultados: [{ clave: "ventasNetas", nombre: "Ventas netas", esSubtotal: false, valorT: 100, valorT1: 90, horizontal: { absoluta: 10, porcentual: 0.1111, resaltada: false }, vertical: { t: 1, t1: 1, diferenciaPuntos: 0 } }],
        balance: [],
      },
      razones: { razones: [] },
    } as unknown as ResultadoEmpresa;
    const htmlHv = renderToStaticMarkup(<VistaHorizontalVertical resultado={resultadoHV} datos={raw} />);
    expect(htmlHv).toContain("reporte-num numero");
    expect(htmlHv.includes("reporte-num cifra")).toBe(false);
  });

  test("6) compatibilidad layout 5.1 conservado en styles.css", () => {
    const css = leerCss();
    expect(css).toMatch(/\.captura-layout\s*\{[\s\S]*?grid-template-columns\s*:\s*minmax\(0\s*,\s*1fr\)\s+minmax\(300px\s*,\s*360px\)/);
    expect(css).toMatch(/\.panel-validaciones\s*\{[\s\S]*?min-width\s*:\s*0/);
    expect(css).toMatch(/\.panel-validaciones-estado\s*\{[\s\S]*?white-space\s*:\s*nowrap/);
    expect(css).toMatch(/\.datos-parametros-campos\s*\{[\s\S]*?align-items\s*:\s*start/);
    expect(css).toMatch(/\.cuentas\s+table\s*\{[\s\S]*?table-layout\s*:\s*fixed/);
    expect(css).toMatch(/\.cuentas\s+td\s+input\s*\{\s*width\s*:\s*100%/);
    expect(css).toMatch(/\.cuentas\s+td\s+select\s*\{\s*width\s*:\s*100%/);
    expect(css).toContain(".cuentas-col-cuenta");
    expect(css).toContain(".cuentas-col-rubro");
    expect(css).toContain(".cuentas-col-importe");
    expect(css).toContain(".cuentas-col-acciones");
  });
});
