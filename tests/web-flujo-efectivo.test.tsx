import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa } from "../src/api/consultas";
import type { FlujoEfectivo, FlujoEfectivoAnual } from "../src/domain/flujo-efectivo";
import { VistaFlujoEfectivo } from "../src/web/VistaFlujoEfectivo";

type ResultadoVista = Pick<ResultadoEmpresa, "empresa" | "flujoEfectivo">;

/**
 * Año t del fixture: las líneas **no** suman el total de sección (por eso el
 * fixture es deliberadamente inconsistente) y hay partidas en cero en ambos
 * años para comprobar que se ocultan.
 */
function anio(cambios: Partial<FlujoEfectivoAnual> = {}): FlujoEfectivoAnual {
  return {
    utilidadNeta: 208_500,
    depreciacion: 382_000,
    amortizacion: 44_000,
    deltaCuentasPorCobrarNetas: -267_000,
    deltaInventarios: -285_000,
    deltaOtrosActivosCirculantes: -7_000,
    deltaCuentasPorPagar: 125_000,
    deltaGastosAcumulados: 16_000,
    deltaIsrPorPagar: -22_000,
    deltaOtrosPasivosCirculantes: 3_333,
    // Deliberadamente distinto de la suma de las líneas de operación (197,833).
    flujoOperacion: 194_500,
    compraActivosFijos: -775_000,
    compraIntangibles: -60_000,
    variacionValoresNegociables: 60_000,
    variacionInversionesLargoPlazo: 0,
    variacionOtrosActivosNoCirculantes: 0,
    ajusteBajas: 0,
    // La suma de las líneas de inversión (−775,000) coincide, pero la suma de
    // las de financiamiento (516,000) no coincide con su total (481,000).
    flujoInversion: -775_000,
    deltaDocumentosPorPagar: 170_000,
    deltaDeudaLargoPlazoMasPorcion: 400_000,
    deltaOtrosPasivosLargoPlazo: 25_000,
    deltaCapitalSocial: 10_000,
    dividendosPagados: -89_000,
    flujoFinanciamiento: 481_000,
    variacionNetaEfectivo: -99_500,
    cajaInicio: 437_250,
    cajaFin: 337_750,
    cambioCaja: -99_500,
    diferencia: 0,
    conciliacionCumple: false,
    // El FEL del backend no coincide con la suma de sus líneas mostradas
    // (194,500 − 775,000 − 89,000 = −669,500): la vista no lo recalcula.
    flujoEfectivoLibre: -669_000,
    ...cambios,
  };
}

/** Año t−1 del fixture: mismo criterio, con un residuo sub-centavo. */
function anioPrevio(cambios: Partial<FlujoEfectivoAnual> = {}): FlujoEfectivoAnual {
  return anio({
    utilidadNeta: 458_250,
    depreciacion: 210_000,
    amortizacion: 21_000,
    deltaCuentasPorCobrarNetas: -120_000,
    deltaInventarios: -90_000,
    deltaOtrosActivosCirculantes: -2_000,
    deltaCuentasPorPagar: 60_000,
    deltaGastosAcumulados: 5_000,
    deltaIsrPorPagar: 0,
    deltaOtrosPasivosCirculantes: 1_111,
    flujoOperacion: 734_250,
    compraActivosFijos: -330_000,
    compraIntangibles: 0,
    variacionValoresNegociables: 0,
    deltaDocumentosPorPagar: 0,
    deltaDeudaLargoPlazoMasPorcion: 277_000,
    deltaOtrosPasivosLargoPlazo: 5_000,
    deltaCapitalSocial: 5_000,
    dividendosPagados: -177_000,
    flujoFinanciamiento: 100_000,
    variacionNetaEfectivo: 504_250,
    cajaInicio: 310_000,
    cajaFin: 814_250,
    cambioCaja: 504_250,
    diferencia: 0.004,
    conciliacionCumple: true,
    flujoEfectivoLibre: 220_000,
    ...cambios,
  });
}

function resultadoCon(
  flujo: FlujoEfectivo = { t: anio(), t1: anioPrevio() },
  empresa = { id: 7, nombre: "Distribuidora Delta", anioT: 2042 },
): ResultadoVista {
  return { empresa, flujoEfectivo: flujo };
}

const contar = (texto: string, buscado: string): number =>
  texto.split(buscado).length - 1;

/** Texto de la celda de un `dt`/`dd` del bloque de conciliación. */
const valorDe = (html: string, etiqueta: string): string | null => {
  const coincidencia = new RegExp(
    `<dt>${etiqueta}</dt><dd[^>]*>([^<]*)</dd>`,
  ).exec(html);
  return coincidencia ? (coincidencia[1] ?? null) : null;
};

/** Todos los valores de un `dt`/`dd`, en orden de aparición. */
const valoresDe = (html: string, etiqueta: string): string[] => {
  const patron = new RegExp(`<dt>${etiqueta}</dt><dd[^>]*>([^<]*)</dd>`, "g");
  const valores: string[] = [];
  let coincidencia = patron.exec(html);
  while (coincidencia) {
    valores.push(coincidencia[1] ?? "");
    coincidencia = patron.exec(html);
  }
  return valores;
};

describe("flujo de efectivo 5.4", () => {
  test("muestra las tres secciones con todas sus partidas y sus totales", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("Actividades de operación");
    expect(html).toContain("Actividades de inversión");
    expect(html).toContain("Actividades de financiamiento");
    for (const concepto of [
      "Utilidad neta",
      "(+) Depreciación",
      "(+) Amortización",
      "(−) Δ Cuentas por cobrar netas",
      "(−) Δ Inventarios",
      "(−) Δ Otros activos circulantes",
      "(+) Δ Cuentas por pagar",
      "(+) Δ Gastos acumulados",
      "(+) Δ ISR por pagar",
      "(+) Δ Otros pasivos circulantes",
      "Flujo neto de operación",
      "(−) Compra de activos fijos",
      "(−) Compra de intangibles",
       "Variación neta de valores negociables",
      "Flujo neto de inversión",
      "(+) Δ Documentos por pagar",
       "(+) Δ Deuda a largo plazo, incluida su porción corriente",
      "(+) Δ Otros pasivos a largo plazo",
      "(+) Δ Capital social",
      "(−) Dividendos pagados",
      "Flujo neto de financiamiento",
      "Variación neta de efectivo",
    ]) {
      expect(html).toContain(`<th scope="row">${concepto}</th>`);
    }
  });

  test("no re-aggregate: los totales publicados son los del backend", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    // La suma de las líneas de operación del fixture es 197,833: si la vista
    // sumara, aparecería ese importe en lugar del 194,500 del backend.
    expect(html).toContain("US$ 194,500");
    expect(html).not.toMatch(/(?<!−)US\$ 197,833(?![\d,])/);
    // La suma de las líneas de financiamiento es 516,000, pero se publica el
    // total del backend (481,000) sin recalcularlo.
    expect(html).toContain("US$ 481,000");
    expect(html).not.toMatch(/(?<!−)US\$ 516,000(?![\d,])/);
    expect(html).toContain("−US$ 99,500");
  });

  test("oculta las líneas opcionales en cero en ambos años y conserva los totales", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    // Inversiones a largo plazo, otros activos no circulantes y ajuste por
    // bajas valen 0 en t y en t−1: no se muestran.
    expect(html).not.toContain("(−) Δ Inversiones a largo plazo");
    expect(html).not.toContain("(−) Δ Otros activos no circulantes");
    expect(html).not.toContain("(±) Ajuste por bajas de activos");
    // Los totales sí, aunque su valor sea distinto del de la suma.
    expect(html).toContain("Flujo neto de inversión");
    expect(html).toContain("−US$ 775,000");
    expect(html).toContain("Flujo neto de operación");
    expect(html).toContain("Flujo neto de financiamiento");
    expect(html).toContain("Variación neta de efectivo");
  });

  test("una línea con valor en cualquiera de los dos años se muestra", () => {
    const html = renderToStaticMarkup(
      <VistaFlujoEfectivo
        resultado={resultadoCon({
          t: anio({ variacionInversionesLargoPlazo: 0 }),
          t1: anioPrevio({ variacionInversionesLargoPlazo: -12_000 }),
        })}
      />,
    );
    expect(html).toContain("(−) Δ Inversiones a largo plazo");
    expect(html).toContain("−US$ 12,000");
  });

  test("el ajuste por bajas de activos aparece cuando el backend lo informa", () => {
    const html = renderToStaticMarkup(
      <VistaFlujoEfectivo
        resultado={resultadoCon({
          t: anio({ ajusteBajas: -18_500, variacionInversionesLargoPlazo: 4_000, variacionOtrosActivosNoCirculantes: -2_500 }),
          t1: anioPrevio(),
        })}
      />,
    );
    expect(html).toContain("(±) Ajuste por bajas de activos");
    expect(html).toContain("−US$ 18,500");
    expect(html).toContain("(−) Δ Inversiones a largo plazo");
    expect(html).toContain("US$ 4,000");
    expect(html).toContain("(−) Δ Otros activos no circulantes");
    expect(html).toContain("−US$ 2,500");
  });

  test("presenta los dividendos pagados con el signo que entrega el backend", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("−US$ 89,000");
    expect(html).toContain("−US$ 177,000");
    expect(html).not.toMatch(/(?<!−)US\$ 89,000(?![\d,])/);
  });

  test("presenta los importes negativos entre paréntesis", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("−US$ 267,000");
    expect(html).toContain("−US$ 775,000");
  });

  test("la conciliación de caja muestra los cinco campos del backend", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("Conciliación de caja");
    expect(valorDe(html, "Caja y bancos al inicio")).toBe("US$ 437,250");
    expect(valorDe(html, "Variación neta de efectivo")).toBe("−US$ 99,500");
    expect(valorDe(html, "Caja y bancos al final")).toBe("US$ 337,750");
    expect(valorDe(html, "Cambio en caja y bancos")).toBe("−US$ 99,500");
    expect(valorDe(html, "Diferencia")).toBe("US$ 0");
  });

  test("una diferencia de conciliación sub-centavo se ve y no se presenta como cero", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(valoresDe(html, "Diferencia")).toEqual(["US$ 0", "US$ 0.004"]);
    expect(html).toContain('title="Diferencia exacta: US$ 0.004"');
    expect(html).not.toContain("US$ 0.0044");
  });

  test("el estado de la conciliación usa solo el veredicto del backend aunque contradiga la diferencia", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("✗ La conciliación de caja no cuadra");
    expect(html).toContain("✓ La conciliación de caja cuadra");
    // El descuadre no oculta la tabla.
    expect(html).toContain("<table");
    expect(html).toContain("Flujo neto de operación");
  });

  test("el FEL se publica tal cual, con el desglose de las líneas firmadas", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("Flujo de efectivo libre (FEL)");
    expect(html).toContain("flujo de operación menos compras de activos fijos menos");
    expect(html).toContain("Flujo de operación");
    expect(html).toContain("Compra de activos fijos (flujo firmado)");
    expect(html).toContain("Dividendos pagados (flujo firmado)");
    // El FEL del backend (−669,000 y 220,000) no coincide con la suma de sus
    // líneas: la vista no lo recalcula ni lo "corrige".
    expect(html).toContain("−US$ 669,000");
    expect(html).not.toContain("−US$ 669,500");
    expect(html).toContain("US$ 220,000");
    expect(html).not.toMatch(/(?<!−)US\$ 227,250(?![\d,])/);
  });

  test("el FEL se muestra para los dos años", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(contar(html, "Flujo de efectivo libre · 2042")).toBe(1);
    expect(contar(html, "Flujo de efectivo libre · 2041")).toBe(1);
  });

  test("usa el nombre y los años del DTO, sin empresa ni años quemados", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).not.toContain("Distribuidora Delta");
    expect(html).toContain("2042");
    expect(html).toContain("2041");
    expect(html).not.toContain("2025");
    expect(html).not.toContain("2024");
    expect(html).not.toContain("Altamira");
  });

  test("los años se derivan del DTO, no de constantes fijas", () => {
    const html = renderToStaticMarkup(
      <VistaFlujoEfectivo
        resultado={resultadoCon(undefined, { id: 9, nombre: "Comercial Norte", anioT: 2031 })}
      />,
    );
    expect(html).not.toContain("Comercial Norte");
    expect(html).toContain("2031");
    expect(html).toContain("2030");
    expect(html).not.toContain("2042");
    expect(html).not.toContain("2041");
  });

  test("incluye las fórmulas en un details/summary accesible en palabras", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={resultadoCon()} />);
    expect(html).toContain("<details");
    expect(html).toContain("<summary>Fórmulas del flujo de efectivo</summary>");
    expect(html).toContain("Variación neta de efectivo = flujo de operación + flujo de inversión +");
    expect(html).toContain("Flujo de efectivo libre = flujo de operación − compras de activos fijos − dividendos pagados");
    expect(html).toContain("se suman sus aportes firmados");
  });
});

describe("estados vacíos y datos desactualizados del flujo de efectivo", () => {
  test("sin resultado muestra un estado explícito y nunca una tabla de ceros", () => {
    const html = renderToStaticMarkup(<VistaFlujoEfectivo resultado={null} />);
    expect(html).toContain("role=\"status\"");
    expect(html).not.toContain("<table");
    expect(html).not.toMatch(/(?<!−)US\$ 0(?![\d,])/);
    expect(html).not.toContain("Flujo neto de operación");
  });

  test("un aviso de instantánea anterior mantiene visibles los números y el reintento", () => {
    const html = renderToStaticMarkup(
      <VistaFlujoEfectivo resultado={resultadoCon()} desactualizada onReintentar={() => {}} />,
    );
    expect(html).toContain("instantánea anterior");
    expect(html).toContain("Reintentar lecturas");
    expect(html).toContain("<table");
    expect(html).toContain("US$ 194,500");
  });

  test("sin onReintentar el aviso no inventa un botón inerte", () => {
    const html = renderToStaticMarkup(
      <VistaFlujoEfectivo resultado={resultadoCon()} desactualizada />,
    );
    expect(html).toContain("instantánea anterior");
    expect(html).not.toContain("<button");
  });
});
