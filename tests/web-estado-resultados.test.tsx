import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa, ValidacionEmpresa } from "../src/api/consultas";
import type { LineaEstadoResultados } from "../src/domain/estado-resultados";
import type { FilaAnalisis } from "../src/domain/horizontal-vertical";
import type { RubroCodigo } from "../src/domain/rubros";
import type { ResultadoVA5 } from "../src/domain/validaciones-balance";
import { formatearPorAccion, VistaEstadoResultados } from "../src/web/VistaEstadoResultados";

type ResultadoVista = Pick<
  ResultadoEmpresa,
  "empresa" | "estadoResultados" | "horizontalVertical" | "validaciones"
>;

function linea(cambios: Partial<LineaEstadoResultados> = {}): LineaEstadoResultados {
  return {
    ventasBrutas: 0,
    devoluciones: 0,
    ventasNetas: 0,
    costoVentas: 0,
    utilidadBruta: 0,
    gastosOperacion: 0,
    utilidadOperacion: 0,
    ingresosFinancieros: 0,
    gastosIntereses: 0,
    perdidasExtraordinarias: 0,
    utilidadAntesImpuestos: 0,
    isr: 0,
    utilidadNeta: 0,
    utilidadPorAccion: null,
    dividendosPorAccion: null,
    ...cambios,
  };
}

function fila(
  clave: string,
  nombre: string,
  esSubtotal: boolean,
  rubro: RubroCodigo | null,
  valorT: number,
  valorT1: number,
): FilaAnalisis {
  return {
    clave,
    nombre,
    esSubtotal,
    rubro,
    valorT,
    valorT1,
    horizontal: { absoluta: valorT - valorT1, porcentual: null, resaltada: false },
    vertical: { t: null, t1: null, diferenciaPuntos: null },
  };
}

/**
 * Filas deliberadamente independientes de `estadoResultados`: si la vista
 * recalculara o re-agregara, los importes visibles no coincidirían.
 */
const filasBase: readonly FilaAnalisis[] = [
  fila("cuenta:ER-VENTAS:Ventas mostrador", "Ventas mostrador", false, "ER-VENTAS", 150000, 120000),
  fila("ventasBrutas", "Ventas brutas", true, "ER-VENTAS", 150000, 120000),
  fila("devoluciones", "Devoluciones y descuentos", true, "ER-DEVOL", 10000, 5000),
  fila("ventasNetas", "Ventas netas", true, null, 140000, 115000),
  fila("cuenta:ER-COSTO:Materiales", "Materiales", false, "ER-COSTO", 30000, 25000),
  fila("cuenta:ER-COSTO:Materiales", "Materiales", false, "ER-COSTO", 20000, 15000),
  fila("costoVentas", "Costo de ventas", true, "ER-COSTO", 50000, 40000),
  fila("utilidadBruta", "Utilidad bruta", true, null, 90000, 75000),
  fila("cuenta:ER-GOP:Sueldos", "Sueldos", false, "ER-GOP", 20000, 18000),
  fila("cuenta:ER-GOP:Gasto opcional sin uso", "Gasto opcional sin uso", false, "ER-GOP", 0, 0),
  fila("ER-ARREND", "Arrendamientos", true, "ER-ARREND", 0, 0),
  fila("ER-DEP", "Depreciación", true, "ER-DEP", 5000, 4000),
  fila("ER-AMORT", "Amortización", true, "ER-AMORT", 0, 0),
  fila("gastosOperacion", "Total gastos de operación", true, null, 25000, 22000),
  fila("utilidadOperacion", "Utilidad de operación (UAII)", true, null, 65000, 53000),
  fila("ingresosFinancieros", "Ingresos financieros", true, "ER-INGFIN", 1000, 900),
  fila("gastosIntereses", "Gastos por intereses", true, "ER-INTERES", 5000, 4000),
  fila("perdidasExtraordinarias", "Pérdidas extraordinarias", true, "ER-NOOP", -250, -100),
  fila("utilidadAntesImpuestos", "Utilidad antes de impuestos", true, null, 60750, 49800),
  fila("isr", "ISR", true, null, 15188, 12450),
  fila("utilidadNeta", "Utilidad neta", true, null, 45562, 37350),
];

const va5 = (cambios: Partial<ResultadoVA5> = {}): ResultadoVA5 => ({
  id: "VA-5",
  cumple: false,
  isrCalculado: 100,
  isrBalanza: 90,
  diferencia: 10,
  ...cambios,
});

function resultadoCon(
  filas: readonly FilaAnalisis[] = filasBase,
  validaciones: readonly ValidacionEmpresa[] = [va5()],
  estado: { t?: Partial<LineaEstadoResultados>; t1?: Partial<LineaEstadoResultados> } = {},
): ResultadoVista {
  return {
    empresa: { id: 9, nombre: "Compañía Zeta", anioT: 2031 },
    estadoResultados: {
      t: linea({
        ventasNetas: 777777,
        utilidadNeta: 123456,
        utilidadPorAccion: 0.855,
        dividendosPorAccion: 0.415,
        ...estado.t,
      }),
      t1: linea({
        ventasNetas: 888888,
        utilidadNeta: 654321,
        utilidadPorAccion: 0.415,
        dividendosPorAccion: null,
        ...estado.t1,
      }),
    },
    horizontalVertical: { estadoResultados: filas, balance: [] },
    validaciones,
  };
}

const contar = (texto: string, buscado: string): number =>
  texto.split(buscado).length - 1;

describe("formato de importes por acción", () => {
  test("redondea a dos decimales con Intl en-US halfExpand", () => {
    expect(formatearPorAccion(0.855)).toBe("US$ 0.86");
    expect(formatearPorAccion(0.415)).toBe("US$ 0.42");
  });

  test("nulos y valores no finitos son N/D y los negativos van entre paréntesis", () => {
    expect(formatearPorAccion(null)).toBe("N/D");
    expect(formatearPorAccion(undefined)).toBe("N/D");
    expect(formatearPorAccion(Number.NaN)).toBe("N/D");
    expect(formatearPorAccion(-0.5)).toBe("US$ (0.50)");
  });
});

describe("estado de resultados 5.2", () => {
  test("usa las filas y valores del backend en su orden, sin recalcular", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    const nombres = [
      "Ventas mostrador",
      "Ventas brutas",
      "Devoluciones y descuentos",
      "Ventas netas",
      "Materiales",
      "Costo de ventas",
      "Utilidad bruta",
      "Sueldos",
      "Depreciación",
      "Total gastos de operación",
      "Utilidad de operación (UAII)",
      "Ingresos financieros",
      "Gastos por intereses",
      "Pérdidas extraordinarias",
      "Utilidad antes de impuestos",
      "ISR",
      "Utilidad neta",
    ];
    let anterior = -1;
    for (const nombre of nombres) {
      const posicion = html.indexOf(nombre);
      expect(posicion).toBeGreaterThan(anterior);
      anterior = posicion;
    }
    // Valores de las filas, no los del estado de resultados del DTO.
    expect(html).toContain("US$ 140,000");
    expect(html).toContain("US$ 115,000");
    expect(html).toContain("US$ 65,000");
    expect(html).toContain("US$ 45,562");
    expect(html).not.toContain("US$ 777,777");
    expect(html).not.toContain("US$ 888,888");
    expect(html).not.toContain("US$ 123,456");
    expect(html).not.toContain("US$ 654,321");
  });

  test("admite N cuentas, nombres duplicados y no pierde filas por la key", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(contar(html, "Materiales")).toBe(2);
    expect(contar(html, "Ventas mostrador")).toBe(1);
    expect(html).toContain("<table");
  });

  test("muestra el desglose de costo y gastos de operación, arrendamientos, depreciación y amortización", () => {
    const filas = [
      ...filasBase,
      fila("ER-ARREND", "Arrendamientos", true, "ER-ARREND", 1200, 1100),
      fila("ER-AMORT", "Amortización", true, "ER-AMORT", 800, 700),
    ];
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon(filas)} />);
    for (const texto of ["Materiales", "Sueldos", "Arrendamientos", "Depreciación", "Amortización"]) {
      expect(html).toContain(texto);
    }
  });

  test("oculta partidas opcionales en cero, pero conserva totales, UAII y utilidad neta", () => {
    const filas = [
      fila("cuenta:ER-GOP:Gasto opcional sin uso", "Gasto opcional sin uso", false, "ER-GOP", 0, 0),
      fila("ER-ARREND", "Arrendamientos", true, "ER-ARREND", 0, 0),
      fila("costoVentas", "Costo de ventas", true, "ER-COSTO", 0, 0),
      fila("gastosOperacion", "Total gastos de operación", true, null, 0, 0),
      fila("utilidadOperacion", "Utilidad de operación (UAII)", true, null, 0, 0),
      fila("utilidadNeta", "Utilidad neta", true, null, 0, 0),
    ];
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon(filas, [])} />);
    expect(html).not.toContain("Gasto opcional sin uso");
    expect(html).not.toContain("Arrendamientos");
    for (const texto of ["Costo de ventas", "Total gastos de operación", "Utilidad de operación (UAII)", "Utilidad neta"]) {
      expect(html).toContain(texto);
    }
  });

  test("usa nombre y años del DTO, no años fijos", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(html).toContain("Compañía Zeta");
    expect(html).toContain("2031");
    expect(html).toContain("2030");
    expect(html).not.toContain("2025");
  });

  test("muestra UPA y dividendos por acción desde el estado de resultados, con UPA 0.855 → 0.86", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(html).toContain("Utilidad por acción (UPA)");
    expect(html).toContain("Dividendos por acción");
    expect(html).toContain("US$ 0.86");
    expect(html).toContain("US$ 0.42");
    // DPA de t−1 es nulo y debe mostrarse como N/D, sin inventar cero.
    expect(html).toContain("N/D");
  });

  test("presenta importes negativos entre paréntesis y sin decimales", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(html).toContain("US$ (250)");
    expect(html).toContain("US$ (100)");
  });

  test("el bloque VA-5 toma calculado, balanza y diferencia del backend sin impedir la tabla", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(html).toContain("Validación 5");
    expect(html).toContain("ISR calculado");
    expect(html).toContain("US$ 100");
    expect(html).toContain("US$ 90");
    expect(html).toContain("US$ 10");
    expect(html).toContain("tasa del parámetro");
    // El bloque solo publica las tres cifras de VA-5 y no inventa datos de t−1.
    expect(html).toContain("ISR del año 2031 (Validación 5)");
    expect(html).not.toContain("ISR del año 2030");
    // El nombre accesible del bloque incluye el año visible.
    expect(html).toContain('aria-label="ISR del año 2031: Validación 5"');
    expect(html).toContain("<table");
  });

  test("sin VA-5 la tabla sigue visible", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon(filasBase, [])} />);
    expect(html).not.toContain("Validación 5");
    expect(html).toContain("<table");
  });

  test("un descuadre de balance no bloquea la tabla", () => {
    const validaciones: readonly ValidacionEmpresa[] = [
      { id: "VA-2", cumple: false, totalActivos: 100, totalPasivosYCapital: 90, diferencia: 10 },
      va5(),
    ];
    const html = renderToStaticMarkup(
      <VistaEstadoResultados resultado={resultadoCon(filasBase, validaciones)} />,
    );
    expect(html).toContain("<table");
    expect(html).toContain("Utilidad neta");
  });

  test("marca los subtotales y destaca UAII y utilidad neta", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(html).toMatch(
      /class="reporte-subtotal"[^>]*>\s*<th scope="row">Costo de ventas<\/th>/,
    );
    for (const nombre of ["Utilidad de operación \\(UAII\\)", "Utilidad neta"]) {
      expect(html).toMatch(
        new RegExp(
          `class="reporte-subtotal reporte-destacado"[^>]*>\\s*<th scope="row">${nombre}</th>`,
        ),
      );
    }
  });

  test("incluye las fórmulas en un details/summary accesible en palabras", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={resultadoCon()} />);
    expect(html).toContain("<details");
    expect(html).toContain("<summary>Fórmulas del estado de resultados</summary>");
    expect(html).toContain("Ventas netas = ventas brutas − devoluciones y descuentos");
    expect(html).toContain("UAII = utilidad bruta − gastos de operación");
    expect(html).toContain("Utilidad neta = utilidad antes de impuestos − ISR");
    expect(html).toContain("UPA = utilidad neta ÷ acciones en circulación del año");
  });
});

describe("diferencia sub-centavo en VA-5", () => {
  /** Extrae el texto de la celda «Diferencia» del bloque VA-5. */
  const diferenciaVisible = (html: string): string | null => {
    const coincidencia = /<dt>Diferencia<\/dt><dd>([^<]*)<\/dd>/.exec(html);
    return coincidencia ? coincidencia[1] ?? null : null;
  };

  test("una diferencia de 0.01 que incumple se muestra con su valor exacto", () => {
    const html = renderToStaticMarkup(
      <VistaEstadoResultados
        resultado={resultadoCon(filasBase, [
          va5({ cumple: false, isrCalculado: 100, isrBalanza: 99.99, diferencia: 0.01 }),
        ])}
      />,
    );
    expect(diferenciaVisible(html)).toBe("US$ 0.01");
    expect(html).not.toContain("US$ 0<");
    expect(html).toContain("<table");
    expect(html).toContain("Utilidad neta");
  });

  test("una diferencia de 0.004 (sub-centavo no nulo) también es visible y no se muestra como 0.00", () => {
    const html = renderToStaticMarkup(
      <VistaEstadoResultados
        resultado={resultadoCon(filasBase, [
          va5({ cumple: false, isrCalculado: 100, isrBalanza: 99.996, diferencia: 0.004 }),
        ])}
      />,
    );
    expect(diferenciaVisible(html)).toBe("US$ 0.004");
    expect(diferenciaVisible(html)).not.toBe("US$ 0.00");
    expect(html).toContain("<table");
  });

  test("una diferencia negativa que redondea a cero va entre paréntesis", () => {
    const html = renderToStaticMarkup(
      <VistaEstadoResultados
        resultado={resultadoCon(filasBase, [
          va5({ cumple: false, isrCalculado: 100, isrBalanza: 100.01, diferencia: -0.01 }),
        ])}
      />,
    );
    expect(diferenciaVisible(html)).toBe("US$ (0.01)");
  });

  test("las diferencias que no redondean a cero conservan el formato general sin decimales", () => {
    const html = renderToStaticMarkup(
      <VistaEstadoResultados
        resultado={resultadoCon(filasBase, [
          va5({ cumple: false, isrCalculado: 100, isrBalanza: 87.5, diferencia: 12.5 }),
        ])}
      />,
    );
    expect(diferenciaVisible(html)).toBe("US$ 13");
    expect(html).toContain("US$ 88");
  });
});

describe("estados vacíos y datos desactualizados", () => {
  test("sin resultado muestra un estado explícito y nunca una tabla de ceros", () => {
    const html = renderToStaticMarkup(<VistaEstadoResultados resultado={null} />);
    expect(html).toContain("role=\"status\"");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("US$ 0");
    expect(html).not.toContain("Utilidad neta");
  });

  test("un aviso de instantánea anterior mantiene visibles los números y el reintento", () => {
    const html = renderToStaticMarkup(
      <VistaEstadoResultados resultado={resultadoCon()} desactualizada onReintentar={() => {}} />,
    );
    expect(html).toContain("instantánea anterior");
    expect(html).toContain("Reintentar lecturas");
    expect(html).toContain("<table");
    expect(html).toContain("US$ 140,000");
  });

  test("sin onReintentar el aviso no inventa un botón inerte", () => {
    const html = renderToStaticMarkup(
      <VistaEstadoResultados resultado={resultadoCon()} desactualizada />,
    );
    expect(html).toContain("instantánea anterior");
    expect(html).not.toContain("<button");
  });
});
