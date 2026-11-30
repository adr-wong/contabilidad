import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import * as layout from "../src/web/AppLayout";
const { AppLayout } = layout;

describe("estructura de la aplicación", () => {
  test("la cabecera y el contenido comparten un wrapper de medición", () => {
    const html = renderToStaticMarkup(<AppLayout empresas={[]} empresaId={null} vista="menu" onSeleccionarEmpresa={() => {}} onNavegar={() => {}} banner="Alerta"><p>Contenido</p></AppLayout>);
    expect(html).toMatch(/^<div class="app-layout"><div class="cabecera">/);
    expect(html).toContain("Alerta");
    expect(html).toContain("Contenido");
  });

  test("mide la cabecera, actualiza al cambiar y desconecta el observador", () => {
    const medir = (layout as unknown as { observarCabecera: Function }).observarCabecera;
    expect(typeof medir).toBe("function");
    let altura = 100;
    let callback = () => {};
    let desconectado = false;
    const valores: number[] = [];
    const limpiar = medir({ getBoundingClientRect: () => ({ height: altura }) }, (v: number) => valores.push(v), {
      observar: (fn: () => void) => { callback = fn; return () => { desconectado = true; }; },
    });
    altura = 220;
    callback();
    limpiar();
    expect(valores).toEqual([100, 220]);
    expect(desconectado).toBe(true);
  });
  test("presenta empresa y años dinámicos junto a las diez vistas", () => {
    const html = renderToStaticMarkup(<AppLayout empresas={[{ id: 17, nombre: "Empresa Prueba", anioT: 2031 }]} empresaId={17} vista="menu" onSeleccionarEmpresa={() => {}} onNavegar={() => {}}><p>Contenido</p></AppLayout>);
    expect(html).toContain("Empresa Prueba");
    expect(html).toContain("2031 vs. 2030");
    for (const vista of ["Menú", "Captura", "Estado de resultados", "Balance general", "Flujo de efectivo", "Razones y Du Pont", "Horizontal/vertical", "Indicadores complementarios", "Prueba de validación t−1", "Antes vs. después"]) expect(html).toContain(vista);
    expect(html).toContain("Validando balance");
    expect(html).not.toContain("Balance cuadra");
  });

  test("no inventa una empresa ni un balance correcto sin datos", () => {
    const html = renderToStaticMarkup(<AppLayout empresas={[]} empresaId={null} vista="menu" onSeleccionarEmpresa={() => {}} onNavegar={() => {}}><p>No hay empresas disponibles.</p><p role="alert">Error al cargar</p></AppLayout>);
    expect(html).toContain("No hay empresas disponibles");
    expect(html).toContain("Error al cargar");
    expect(html).not.toContain("Balance cuadra");
  });
});
