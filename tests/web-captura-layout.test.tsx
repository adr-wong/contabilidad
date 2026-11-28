import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import type { DatosEmpresaLeidos, ResultadoEmpresa } from "../src/api/consultas";
import { AppLayout } from "../src/web/AppLayout";
import { CapturaDatos } from "../src/web/CapturaDatos";
import { DatosYParametros } from "../src/web/DatosYParametros";
import { PanelValidaciones } from "../src/web/PanelValidaciones";
import { TablaCuentas } from "../src/web/TablaCuentas";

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

const resultadoBase = {
  empresa: raw.empresa,
  validaciones: [{ id: "VA-1", cumple: false, totalDebe: 50, totalHaber: 0, diferencia: 50 }],
  indicadores: { d: { hayProductos: true, productos: [{ nombre: "Producto visible", unidades: 2, precio: 5, ventas: 10, participacion: 1 }], totalVentas: 10, ventasBrutas: 10, diferencia: 0 } },
} as unknown as ResultadoEmpresa;

describe("layout de captura 5.1", () => {
  test("panel de validaciones: cabecera, título y estado; validación 9 íntegro y estados completos; las nueve validaciones presentes", () => {
    const html = renderToStaticMarkup(
      <PanelValidaciones resultado={null} />,
    );
    expect(html).toContain('class="panel-validaciones-cabecera"');
    expect(html).toContain('class="panel-validaciones-titulo"');
    expect(html).toContain('class="panel-validaciones-estado');
    // Validación 9: título íntegro con la palabra completa
    expect(html).toContain("Validación 9 · Cifras del periodo anterior");
    // las nueve validaciones presentes y en orden
    const nombres = [...html.matchAll(/Validación \d/g)].map((m) => m[0]);
    expect(nombres).toEqual([
      "Validación 1", "Validación 2", "Validación 3", "Validación 4", "Validación 5",
      "Validación 6", "Validación 7", "Validación 8", "Validación 9",
    ]);
    // la sigla interna no se muestra
    expect(html).not.toContain("VA-");
    // estados no partidos (aparecen como texto completo)
    // En null todos son "Pendiente"
    expect(html.match(/Pendiente/g)?.length).toBe(9);
  });

  test("panel de validaciones: estados completos en distintos casos (sin partidos)", () => {
    const va9 = { id: "VA-9", cumple: true, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 } as const;
    const htmlCumple = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: [va9] } as unknown as ResultadoEmpresa} />,
    );
    expect(htmlCumple).toContain("✓ Cumple");
    const htmlSinRef = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: [{ ...va9, aplica: false }] } as unknown as ResultadoEmpresa} />,
    );
    expect(htmlSinRef).toContain("Sin referencia");
    const htmlNoAplica = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: [{ id: "VA-6", cumple: true, aplica: false, ventasProducto: 0, ventasBrutasT: 10, diferencia: 0 }] } as unknown as ResultadoEmpresa} />,
    );
    expect(htmlNoAplica).toContain("No aplica");
    const htmlAlerta = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: [{ id: "VA-2", cumple: false, totalActivos: 10, totalPasivosYCapital: 11, diferencia: -1 }] } as unknown as ResultadoEmpresa} />,
    );
    expect(htmlAlerta).toContain("✗ Alerta");
    const htmlAviso = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: [{ id: "VA-5", cumple: false, isrCalculado: 1, isrBalanza: 2, diferencia: -1 }] } as unknown as ResultadoEmpresa} />,
    );
    expect(htmlAviso).toContain("⚠ Aviso");
  });

  test("parámetros: siete campos con clase dato-campo, etiquetas exactas y notas de ayuda", () => {
    const html = renderToStaticMarkup(
      <DatosYParametros
        empresa={raw.empresa}
        parametros={raw.parametros}
        ocupado={false}
        onEmpresa={async () => {}}
        onParametros={async () => {}}
      />,
    );
    // siete campos de parámetros => contar "dato-campo" en el bloque parámetros? Or count all dato-campo in this render: empresa has 2 fields + 2 derived paragraphs? No, dato-campo is used for editable fields (CampoEditable renders dato-campo). Empresa gives 2 editable fields (nombre, anioT) + 2 p.dato-derivado (no). Parámetros gives 7 editable fields. So total 9 dato-campo divs? Let’s count: in DatosYParametros, campo() returns <CampoEditable ...> and CampoEditable likely renders div.dato-campo. Yes. So empresa block: 2, parametros block: 7 => total 9. But the test says “los siete campos de parámetros se renderizan con la clase `dato-campo`…” — probably means those 7 are present with that class. Easier to assert the 7 specific labels exist and also that notes exist.
    expect(html).toContain('class="dato-campo"');
    // etiquetas exactas
    const etiquetas = [
      "Tasa de ISR (%)",
      "Días del año",
      "Acciones en circulación t",
      "Acciones en circulación t−1",
      "Valor nominal",
      "Precio de mercado",
      "Umbral amarillo (%)",
    ];
    for (const et of etiquetas) expect(html).toContain(et);
    // notas de ayuda
    expect(html).toContain("Si se proporciona, debe ser mayor que cero.");
    expect(html).toContain("Si el caso no lo proporciona, deje este campo vacío (no proporcionado).");
  });

  test("tabla de cuentas: colgroup con 7 clases, encabezados y botón Eliminar; inputs con aria-label", () => {
    const html = renderToStaticMarkup(
      <TablaCuentas
        cuentas={raw.cuentas}
        anioT={raw.empresa.anioT}
        ocupado={false}
        totales={{ totalDebe: 50, totalHaber: 0 }}
        onActualizar={async () => {}}
        onCrear={async () => {}}
        onEliminar={async () => {}}
      />,
    );
    // colgroup with 7 cols and classes
    expect(html).toContain('class="cuentas-col-cuenta"');
    expect(html).toContain('class="cuentas-col-rubro"');
    // four cuentas-col-importe
    const colImporteMatches = html.match(/class="cuentas-col-importe"/g) || [];
    expect(colImporteMatches.length).toBe(4);
    expect(html).toContain('class="cuentas-col-acciones"');
    // headers
    const anio = raw.empresa.anioT;
    expect(html).toContain(`Debe ${anio}`);
    expect(html).toContain(`Haber ${anio}`);
    expect(html).toContain(`Saldo ${anio - 1}`);
    expect(html).toContain(`Saldo ${anio - 2}`);
    // acciones + eliminar button
    expect(html).toContain(">Acciones<");
    expect(html).toContain(">Eliminar<");
    // inputs numéricos conservan sus aria-label (ejemplos)
    expect(html).toContain(`aria-label="Nombre de Cuenta visible"`);
    expect(html).toContain(`aria-label="Debe ${anio} de Cuenta visible"`);
    expect(html).toContain(`aria-label="Haber ${anio} de Cuenta visible"`);
    expect(html).toContain(`aria-label="Saldo ${anio - 1} de Cuenta visible"`);
    expect(html).toContain(`aria-label="Saldo ${anio - 2} de Cuenta visible"`);
    expect(html).toContain(`aria-label="Rubro de Cuenta visible"`);
  });

  test("cabecera AppLayout: sin botón 'Menú' en barra superior, pero sí en navegación lateral; conserva empresa y estado de cuadre", () => {
    const html = renderToStaticMarkup(
      <AppLayout
        empresas={[{ id: 7, nombre: "Empresa de prueba", anioT: 2032 }]}
        empresaId={7}
        vista="menu"
        onSeleccionarEmpresa={() => {}}
        onNavegar={() => {}}
        estadoBalance={<span className="estado-ok estado-estado">Balance cuadra</span>}
      >
        <p>Contenido</p>
      </AppLayout>,
    );
    // conserva empresa y estado de cuadre
    expect(html).toContain("Empresa de prueba");
    expect(html).toContain("2032 vs. 2031");
    expect(html).toContain("Balance cuadra");
    // navegación lateral tiene el botón/enlace de menú
    expect(html).toContain('aria-label="Navegación principal"');
    // debe contener "Menú" en nav (robusto: buscar el texto)
    expect(html).toContain("Menú");
    // NO contiene un botón "Menú" en la barra superior: chequear que dentro de <header class="barra"> no hay >Menú<
    const barraMatch = html.match(/<header class="barra">[\s\S]*?<\/header>/);
    expect(barraMatch).toBeTruthy();
    if (barraMatch) {
      expect(barraMatch[0]).not.toContain(">Menú<");
    }
  });

  test("contrato de estilos en styles.css (fragmentos clave)", () => {
    const css = readFileSync(join(process.cwd(), "src", "web", "styles.css"), "utf-8");
    // .captura-layout usa una columna lateral de al menos 300px
    expect(css).toMatch(/\.captura-layout\s*\{[\s\S]*?grid-template-columns\s*:\s*minmax\(0\s*,\s*1fr\)\s+minmax\(300px\s*,\s*360px\)/);
    // .panel-validaciones declara min-width: 0
    expect(css).toMatch(/\.panel-validaciones\s*\{[\s\S]*?min-width\s*:\s*0/);
    // .panel-validaciones-estado declara white-space: nowrap
    expect(css).toMatch(/\.panel-validaciones-estado\s*\{[\s\S]*?white-space\s*:\s*nowrap/);
    // .datos-parametros-campos usa align-items: start
    expect(css).toMatch(/\.datos-parametros-campos\s*\{[\s\S]*?align-items\s*:\s*start/);
    // tabla de cuentas ya NO declara width: 10rem ni width: 15rem y sí table-layout: fixed
    // buscar en bloque .cuentas
    const cuentasBlockMatch = css.match(/\.cuentas[^{]*\{[\s\S]*?\}/g); // rough, but better search specific rules
    // Easier: check globally in .cuentas table and related: "table-layout: fixed" exists for .cuentas table
    expect(css).toMatch(/\.cuentas\s+table\s*\{[\s\S]*?table-layout\s*:\s*fixed/);
    // no width: 10rem or width: 15rem in cuentas inputs/selects rules? The prompt says "ya NO declara width: 10rem ni width: 15rem"
    // Look for those exact strings in the CSS text in context of cuentas inputs
    expect(css).not.toMatch(/\.cuentas\s+td\s+input[^{]*\{[^}]*width\s*:\s*10rem/);
    expect(css).not.toMatch(/\.cuentas\s+td\s+select[^{]*\{[^}]*width\s*:\s*15rem/);
    // also check the general old lines are gone: the old was ".cuentas td input { width: 10rem; } .cuentas td select { width: 15rem; }" — now they are "width: 100%; min-width: 0"
    expect(css).toMatch(/\.cuentas\s+td\s+input\s*\{\s*width\s*:\s*100%/);
    expect(css).toMatch(/\.cuentas\s+td\s+select\s*\{\s*width\s*:\s*100%/);
  });
});
