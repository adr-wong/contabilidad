import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa, ValidacionEmpresa } from "../src/api/consultas";
import { PanelValidaciones } from "../src/web/PanelValidaciones";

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
    expect(html).not.toContain("Diferencia: US$ (0.00)");
    expect(html).toContain("(1e-13)");
  });
  test("sin resultado presenta las nueve validaciones ordenadas y pendientes", () => {
    const html = render(null);
    const ids = [...html.matchAll(/VA-\d/g)].map((m) => m[0]);
    expect(ids).toEqual(["VA-1", "VA-2", "VA-3", "VA-4", "VA-5", "VA-6", "VA-7", "VA-8", "VA-9"]);
    expect(html.match(/Pendiente/g)).toHaveLength(9);
    expect(html).not.toContain("✓");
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
    for (const texto of ["1,200", "(0.01)", "(5.00)", "Cuenta especial", "AC-CAJA", "CAP-UR", "3 diferencias", "⚠ Aviso", "✗ Alerta"]) expect(html).toContain(texto);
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
});
