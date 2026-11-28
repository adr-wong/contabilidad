import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa, ValidacionEmpresa } from "../src/api/consultas";
import { PanelValidaciones } from "../src/web/PanelValidaciones";
import { nombreValidacion } from "../src/web/nombre-validacion";

const render = (validaciones: readonly ValidacionEmpresa[] | null) => renderToStaticMarkup(
  <PanelValidaciones resultado={validaciones === null ? null : { validaciones } satisfies Pick<ResultadoEmpresa, "validaciones">} />,
);

describe("panel de validaciones", () => {
  test("identifica cada panel con un título propio", () => {
    const html = renderToStaticMarkup(<><PanelValidaciones resultado={null} /><PanelValidaciones resultado={null} /></>);
    const ids = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
    for (const id of ids) expect(html).toContain(`id="${id}"`);
  });

  test("diferencias pequeñas no nulas conservan precisión y signo", () => {
    const html = render([
      { id: "VA-2", cumple: false, totalActivos: 1, totalPasivosYCapital: 1, diferencia: 0.004 },
      { id: "VA-3", cumple: false, totalActivos: 1, totalPasivosYCapital: 1, diferencia: -0.0000000000001 },
    ]);
    expect(html).toContain("Diferencia: US$ 0.004");
    expect(html).not.toContain("Diferencia: −US$ 0.00");
    expect(html).toContain("−US$ 1e-13");
  });
  test("sin resultado presenta las nueve validaciones ordenadas y pendientes", () => {
    const html = render(null);
    const nombres = [...html.matchAll(/Validación \d/g)].map((m) => m[0]);
    expect(nombres).toEqual([
      "Validación 1", "Validación 2", "Validación 3", "Validación 4", "Validación 5",
      "Validación 6", "Validación 7", "Validación 8", "Validación 9",
    ]);
    expect(html.match(/Pendiente/g)).toHaveLength(9);
    expect(html).not.toContain("✓");
    // La sigla interna no se muestra: solo la palabra completa.
    expect(html).not.toContain("VA-");
  });

  test("muestra diferencias monetarias y totales sin bloquear los demás resultados", () => {
    const html = render([
      { id: "VA-1", cumple: false, totalDebe: 1200, totalHaber: 1200.01, diferencia: -0.01 },
      { id: "VA-2", cumple: false, totalActivos: 10, totalPasivosYCapital: 15, diferencia: -5 },
      { id: "VA-3", cumple: false, totalActivos: 10, totalPasivosYCapital: 12, diferencia: -2 },
      { id: "VA-4", cumple: false, totalActivos: 10, totalPasivosYCapital: 11, diferencia: -1 },
      { id: "VA-5", cumple: false, isrCalculado: 1, isrBalanza: 2, diferencia: -1 },
      { id: "VA-6", cumple: false, aplica: true, ventasProducto: 2, ventasBrutasT: 3, diferencia: -1 },
      { id: "VA-7", cumple: false, sinClasificar: [{ nombre: "Cuenta especial", rubro: null, debeT: 1, haberT: 0, saldoT1: 0, saldoT2: 0 }] },
      { id: "VA-8", cumple: false, faltantes: ["AC-CAJA", "CAP-UR"] },
      { id: "VA-9", cumple: false, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 3 },
    ]);
    for (const texto of ["1,200", "−US$ 0.01", "−US$ 5.00", "Cuenta especial", "AC-CAJA", "CAP-UR", "3 diferencias", "⚠ Aviso", "✗ Alerta"]) expect(html).toContain(texto);
    expect(html.match(/⚠ Aviso/g)).toHaveLength(2);
    expect(html.match(/✗ Alerta/g)).toHaveLength(7);
    expect(html).not.toContain("disabled");
  });

  test("distingue éxito, ausencia de referencia y validación ausente", () => {
    const va9 = { id: "VA-9", cumple: true, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 } as const;
    expect(render([va9])).toContain("✓ Cumple");
    expect(render([va9])).toContain("0 diferencias");
    const html = render([{ ...va9, aplica: false }, { id: "VA-6", cumple: true, aplica: false, ventasProducto: 0, ventasBrutasT: 10, diferencia: 0 }]);
    expect(html).toContain("Sin referencia");
    expect(html).toContain("No aplica");
    expect(html).not.toContain("0 diferencias");
    expect(html).not.toContain("✓ Cumple");
    expect(html.match(/Pendiente/g)).toHaveLength(7);
  });

  test("el nombre visible usa la palabra completa y conserva el orden de las nueve", () => {
    const html = render(null);
    const titulos = [...html.matchAll(/panel-validaciones-titulo">([^<]+)</g)].map((m) => m[1]);
    expect(titulos).toEqual([
      "Validación 1 · Cuadre de la balanza",
      "Validación 2 · Balance del periodo actual",
      "Validación 3 · Balance del periodo anterior",
      "Validación 4 · Balance de dos periodos anteriores",
      "Validación 5 · ISR calculado y de balanza",
      "Validación 6 · Ventas por producto y ventas brutas",
      "Validación 7 · Clasificación de cuentas",
      "Validación 8 · Rubros mínimos",
      "Validación 9 · Cifras del periodo anterior",
    ]);
  });

  test("nombreValidacion traduce el id interno sin inventar datos", () => {
    expect(nombreValidacion("VA-1")).toBe("Validación 1");
    expect(nombreValidacion("VA-9")).toBe("Validación 9");
    expect(nombreValidacion("VA-10")).toBe("Validación 10");
    // Id desconocido: se muestra entre paréntesis, sin inventar etiquetas.
    expect(nombreValidacion("ZZ-4")).toBe("Validación (ZZ-4)");
    // Id vacío: se declara el hueco en vez de mostrar un número vacío.
    expect(nombreValidacion("")).toBe("Validación sin identificador");
    expect(nombreValidacion("VA-")).toBe("Validación sin identificador");
  });
});
