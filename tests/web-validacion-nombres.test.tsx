import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa, ValidacionEmpresa } from "../src/api/consultas";
import { PanelValidaciones } from "../src/web/PanelValidaciones";
import { nombreValidacion } from "../src/web/nombre-validacion";
import { BannerBalance, EstadoBalance, type EstadoBalanceDatos } from "../src/web/EstadoBalance";

describe("nomenclatura visible de validaciones (sin sigla VA)", () => {
  test("nombreValidacion devuelve 'Validación 1'..'Validación 9' para ids conocidos y sin inventar datos para desconocidos", () => {
    expect(nombreValidacion("VA-1")).toBe("Validación 1");
    expect(nombreValidacion("VA-2")).toBe("Validación 2");
    expect(nombreValidacion("VA-3")).toBe("Validación 3");
    expect(nombreValidacion("VA-4")).toBe("Validación 4");
    expect(nombreValidacion("VA-5")).toBe("Validación 5");
    expect(nombreValidacion("VA-6")).toBe("Validación 6");
    expect(nombreValidacion("VA-7")).toBe("Validación 7");
    expect(nombreValidacion("VA-8")).toBe("Validación 8");
    expect(nombreValidacion("VA-9")).toBe("Validación 9");
    // id desconocido: se muestra entre paréntesis, sin inventar etiquetas
    expect(nombreValidacion("VA-X")).toBe("Validación X");
    expect(nombreValidacion("ZZ-4")).toBe("Validación (ZZ-4)");
    // id vacío: se declara el hueco en vez de mostrar un número vacío
    expect(nombreValidacion("")).toBe("Validación sin identificador");
    expect(nombreValidacion("VA-")).toBe("Validación sin identificador");
  });

  test("panel (resultado null y con ejemplos) muestra 'Validación 1 · ...'..'Validación 9 · ...' en orden y sus etiquetas", () => {
    const htmlNull = renderToStaticMarkup(<PanelValidaciones resultado={null} />);
    const titulosNull = [...htmlNull.matchAll(/panel-validaciones-titulo">([^<]+)</g)].map((m) => m[1]);
    expect(titulosNull).toEqual([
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
    for (const etiqueta of [
      "Cuadre de la balanza",
      "Balance del periodo actual",
      "Balance del periodo anterior",
      "Balance de dos periodos anteriores",
      "ISR calculado y de balanza",
      "Ventas por producto y ventas brutas",
      "Clasificación de cuentas",
      "Rubros mínimos",
      "Cifras del periodo anterior",
    ]) {
      expect(htmlNull).toContain(etiqueta);
    }

    const ejemplo: ValidacionEmpresa[] = [
      { id: "VA-1", cumple: true, totalDebe: 100, totalHaber: 100, diferencia: 0 },
      { id: "VA-2", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-3", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-4", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-5", cumple: true, isrCalculado: 1, isrBalanza: 1, diferencia: 0 },
      { id: "VA-6", cumple: true, aplica: true, ventasProducto: 10, ventasBrutasT: 10, diferencia: 0 },
      { id: "VA-7", cumple: true, sinClasificar: [] },
      { id: "VA-8", cumple: true, faltantes: [] },
      { id: "VA-9", cumple: true, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 },
    ];
    const htmlEjemplo = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: ejemplo } satisfies Pick<ResultadoEmpresa, "validaciones">} />,
    );
    const titulosEjemplo = [...htmlEjemplo.matchAll(/panel-validaciones-titulo">([^<]+)</g)].map((m) => m[1]);
    expect(titulosEjemplo).toEqual([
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
    for (const etiqueta of [
      "Cuadre de la balanza",
      "Balance del periodo actual",
      "Balance del periodo anterior",
      "Balance de dos periodos anteriores",
      "ISR calculado y de balanza",
      "Ventas por producto y ventas brutas",
      "Clasificación de cuentas",
      "Rubros mínimos",
      "Cifras del periodo anterior",
    ]) {
      expect(htmlEjemplo).toContain(etiqueta);
    }
  });

  test("el HTML del panel no contiene la sigla VA-\\d", () => {
    const htmlNull = renderToStaticMarkup(<PanelValidaciones resultado={null} />);
    expect(htmlNull).not.toMatch(/VA-\d/);

    const ejemplo: ValidacionEmpresa[] = [
      { id: "VA-1", cumple: false, totalDebe: 1200, totalHaber: 1200.01, diferencia: -0.01 },
      { id: "VA-2", cumple: false, totalActivos: 10, totalPasivosYCapital: 15, diferencia: -5 },
      { id: "VA-3", cumple: false, totalActivos: 10, totalPasivosYCapital: 12, diferencia: -2 },
      { id: "VA-4", cumple: false, totalActivos: 10, totalPasivosYCapital: 11, diferencia: -1 },
      { id: "VA-5", cumple: false, isrCalculado: 1, isrBalanza: 2, diferencia: -1 },
      { id: "VA-6", cumple: false, aplica: true, ventasProducto: 2, ventasBrutasT: 3, diferencia: -1 },
      { id: "VA-7", cumple: false, sinClasificar: [{ nombre: "Cuenta especial", rubro: null, debeT: 1, haberT: 0, saldoT1: 0, saldoT2: 0 }] },
      { id: "VA-8", cumple: false, faltantes: ["AC-CAJA", "CAP-UR"] },
      { id: "VA-9", cumple: false, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 3 },
    ];
    const htmlEjemplo = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: ejemplo } satisfies Pick<ResultadoEmpresa, "validaciones">} />,
    );
    expect(htmlEjemplo).not.toMatch(/VA-\d/);
  });

  test("banner de descuadre muestra 'Validación N: ...', no contiene 'VA-', conserva texto y estados del top bar", () => {
    // Caso con descuadre: VA-2 falla
    const datosConDescuadre: EstadoBalanceDatos = {
      tipo: "listo",
      anioT: 2025,
      validaciones: [
        { id: "VA-2", cumple: false, totalActivos: 100, totalPasivosYCapital: 90, diferencia: -10 },
      ],
    };
    const htmlBanner = renderToStaticMarkup(<BannerBalance datos={datosConDescuadre} />);
    expect(htmlBanner).toContain("Los resultados siguen calculándose.");
    expect(htmlBanner).not.toMatch(/VA-\d/);
    // Debe decir "Validación 2: ..."
    expect(htmlBanner).toMatch(/Validación\s*2\s*:/);

    const htmlEstado = renderToStaticMarkup(<EstadoBalance datos={datosConDescuadre} />);
    expect(htmlEstado).toMatch(/✗ Descuadre de −?US\$/);
    expect(htmlEstado).not.toMatch(/VA-\d/);

    // Estado ok: VA-2 cumple
    const datosOk: EstadoBalanceDatos = {
      tipo: "listo",
      anioT: 2025,
      validaciones: [
        { id: "VA-2", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      ],
    };
    const htmlEstadoOk = renderToStaticMarkup(<EstadoBalance datos={datosOk} />);
    expect(htmlEstadoOk).toContain("✓ Balance cuadra");
    expect(htmlEstadoOk).not.toMatch(/VA-\d/);
  });

  test("los estados de validaciones siguen visibles e íntegros", () => {
    // Pendiente (null)
    const htmlNull = renderToStaticMarkup(<PanelValidaciones resultado={null} />);
    expect(htmlNull.match(/Pendiente/g)?.length).toBe(9);

    // Con ejemplos que cubren estados
    const ejemplo: ValidacionEmpresa[] = [
      { id: "VA-1", cumple: true, totalDebe: 100, totalHaber: 100, diferencia: 0 }, // ✓ Cumple
      { id: "VA-2", cumple: false, totalActivos: 10, totalPasivosYCapital: 15, diferencia: -5 }, // ✗ Alerta
      { id: "VA-3", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 }, // ✓ Cumple
      { id: "VA-4", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 }, // ✓ Cumple
      { id: "VA-5", cumple: false, isrCalculado: 1, isrBalanza: 2, diferencia: -1 }, // ⚠ Aviso
      { id: "VA-6", cumple: false, aplica: true, ventasProducto: 2, ventasBrutasT: 3, diferencia: -1 }, // ⚠ Aviso
      { id: "VA-7", cumple: true, sinClasificar: [] }, // ✓ Cumple
      { id: "VA-8", cumple: true, faltantes: [] }, // ✓ Cumple
      { id: "VA-9", cumple: false, aplica: false, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 }, // Sin referencia
    ];
    const htmlEjemplo = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: ejemplo } satisfies Pick<ResultadoEmpresa, "validaciones">} />,
    );
    expect(htmlEjemplo).toContain("✓ Cumple");
    expect(htmlEjemplo).toContain("✗ Alerta");
    expect(htmlEjemplo).toContain("⚠ Aviso");
    expect(htmlEjemplo).toContain("Sin referencia");
    // También probar "No aplica" y "Pendiente" casos
    const ejemplo2: ValidacionEmpresa[] = [
      { id: "VA-1", cumple: true, totalDebe: 100, totalHaber: 100, diferencia: 0 },
      { id: "VA-2", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-3", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-4", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-5", cumple: true, isrCalculado: 1, isrBalanza: 1, diferencia: 0 },
      { id: "VA-6", cumple: true, aplica: false, ventasProducto: 0, ventasBrutasT: 10, diferencia: 0 }, // No aplica
      { id: "VA-7", cumple: true, sinClasificar: [] },
      { id: "VA-8", cumple: true, faltantes: [] },
      { id: "VA-9", cumple: true, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 },
    ];
    const htmlEjemplo2 = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: ejemplo2 } satisfies Pick<ResultadoEmpresa, "validaciones">} />,
    );
    expect(htmlEjemplo2).toContain("No aplica");
  });

  test("contrato backend intacto: ids usados son VA-1..VA-9 y no se exponen en el render", () => {
    // Los fixtures usan ids VA-1..VA-9 (ver ejemplo arriba). Verificamos que al renderizar
    // no aparecen esos ids en el HTML (no se exponen). También que los títulos vienen de nombreValidacion.
    const ejemplo: ValidacionEmpresa[] = [
      { id: "VA-1", cumple: true, totalDebe: 100, totalHaber: 100, diferencia: 0 },
      { id: "VA-2", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-3", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-4", cumple: true, totalActivos: 100, totalPasivosYCapital: 100, diferencia: 0 },
      { id: "VA-5", cumple: true, isrCalculado: 1, isrBalanza: 1, diferencia: 0 },
      { id: "VA-6", cumple: true, aplica: true, ventasProducto: 10, ventasBrutasT: 10, diferencia: 0 },
      { id: "VA-7", cumple: true, sinClasificar: [] },
      { id: "VA-8", cumple: true, faltantes: [] },
      { id: "VA-9", cumple: true, aplica: true, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 },
    ];
    const html = renderToStaticMarkup(
      <PanelValidaciones resultado={{ validaciones: ejemplo } satisfies Pick<ResultadoEmpresa, "validaciones">} />,
    );
    // No se exponen los ids VA-1..VA-9
    expect(html).not.toMatch(/VA-\d/);
    // Pero el render sí muestra los nombres derivados (Validación 1..9)
    for (let i = 1; i <= 9; i++) {
      expect(html).toContain(`Validación ${i} ·`);
    }
  });
});
