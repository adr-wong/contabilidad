/**
 * Pruebas de la pantalla 5.7 — Indicadores complementarios (módulo 7).
 *
 * Todas las pruebas son SSR (`renderToStaticMarkup`), sin DOM y sin clics. La
 * vista se monta con un DTO **deliberadamente incoherente** para comprobar que
 * la interfaz publica los valores del backend y no recalcula nada.
 *
 * Reglas comprobadas aquí:
 * - Las siete tarjetas (a–g) existen, con su fórmula visible.
 * - Cada tarjeta publica los valores del DTO tal como llegan; los `null` se
 *   muestran como N/D y nunca como cero.
 * - El inciso c muestra "Ingrese precio de mercado" cuando no hay precio.
 * - El inciso d publica la conciliación por producto con su estado (✓/⚠).
 * - El inciso e publica el puente (waterfall) que cierra: utilidad neta más
 *   los dos aportes iguala el flujo de operación.
 * - El inciso f muestra el control "suma de efectos = ΔROE" con sus dos
 *   estados y las barras de contribución en puntos porcentuales.
 * - El inciso g muestra el estado del cálculo del efectivo inmovilizado.
 * - Recharts renderiza en SSR sin lanzar y sin necesitar DOM.
 */

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { EmpresaLeida, ResultadoEmpresa } from "../src/api/consultas";
import type { IndicadoresComplementarios } from "../src/domain/indicadores-complementarios";
import App from "../src/web/App";
import type { EstadoAcciones } from "../src/web/acciones-menu";
import {
  barrasDupont,
  formatearDecimal,
  puenteFlujoOperacion,
  VistaIndicadores,
} from "../src/web/VistaIndicadores";

const EMPRESA: EmpresaLeida = { id: 7, nombre: "Comercial Ejemplo, S.A.", anioT: 2031 };

/* ------------------------------------------------------------------ */
/* DTO incoherente a propósito: los importes no cuadran entre sí y     */
/* ninguna vista debe "arreglarlos" recalculando.                       */
/* ------------------------------------------------------------------ */

const INDICADORES: IndicadoresComplementarios = {
  a: {
    gastoNoEfectivo: 426000,
    escudoFiscal: 106500,
    utilidadNetaSinGastos: 528000,
    flujoOperacionSinGastos: 88000,
  },
  b: {
    intereses: { antes: 214000, despues: 160500 },
    arrendamientos: { antes: 156000, despues: 117000 },
    total: { antes: 370000, despues: 277500 },
  },
  c: {
    t: {
      valorEnLibrosPorAccion: 17.51,
      utilidadPorAccion: 1.04,
      dividendoPorAccion: 0.42,
      razonPagoDividendos: 0.398,
      precioUtilidad: null,
      precioValorEnLibros: null,
    },
    t1: {
      valorEnLibrosPorAccion: 16.88,
      utilidadPorAccion: 2.29,
      dividendoPorAccion: 0.915,
      razonPagoDividendos: 0.399,
      precioUtilidad: null,
      precioValorEnLibros: null,
    },
  },
  d: {
    hayProductos: true,
    productos: [
      { nombre: "Producto Alfa", unidades: 100, precio: 10, ventas: 1000, participacion: 0.6 },
      { nombre: "Producto Beta", unidades: 100, precio: 6.6666666, ventas: 666.66666, participacion: 0.4 },
    ],
    totalVentas: 1666.66666,
    ventasBrutas: 1700,
    diferencia: -33.33334,
  },
  e: {
    t: {
      utilidadNeta: 208500,
      flujoOperacion: 194500,
      diferencia: -14000,
      gastosNoEfectivo: 426000,
      capitalTrabajoNeto: -440000,
      top3CapitalTrabajo: [
        { concepto: "Inventarios", valor: -285000 },
        { concepto: "Cuentas por cobrar", valor: -267000 },
        { concepto: "Cuentas por pagar", valor: 125000 },
      ],
    },
    t1: {
      utilidadNeta: 458250,
      flujoOperacion: 734250,
      diferencia: 276000,
      gastosNoEfectivo: 370000,
      capitalTrabajoNeto: -94000,
      top3CapitalTrabajo: [
        { concepto: "Inventarios", valor: -85000 },
        { concepto: "Cuentas por cobrar", valor: -77000 },
        { concepto: "Cuentas por pagar", valor: 45000 },
      ],
    },
  },
  f: {
    efectoMargen: -0.0789,
    efectoRotacion: -0.0015,
    efectoEndeudamiento: 0.0042,
    deltaRoe: -0.0762,
    deltaRoeDirecto: -0.0762,
    coincide: true,
    porcentajeMargen: 1.035,
    porcentajeRotacion: 0.02,
    porcentajeEndeudamiento: -0.055,
  },
  g: {
    ventasDiarias: 25863.89,
    ppcReal: 50.07,
    ppcIndustria: 45,
    efectivoInmovilizado: 131125,
    estado: "calculado",
  },
};

const RESULTADO = {
  empresa: EMPRESA,
  indicadores: INDICADORES,
} as unknown as Pick<ResultadoEmpresa, "empresa" | "indicadores">;

function html(): string {
  return renderToStaticMarkup(<VistaIndicadores resultado={RESULTADO} />);
}

/* ------------------------------------------------------------------ */

describe("pantalla 5.7 — indicadores complementarios", () => {
  test("publica las siete tarjetas con su fórmula visible", () => {
    const salida = html();
    for (const titulo of [
      "Escudo fiscal de la depreciación y amortización",
      "Costo de los gastos después de impuestos",
      "Valor en libros por acción y P/U",
      "Conciliación de ventas por producto",
      "Utilidad neta frente al flujo de operación",
      "Du Pont descompuesto",
      "Costo de la política de crédito",
    ]) {
      expect(salida).toContain(titulo);
    }
    expect(salida).toContain("Gasto no efectivo = depreciación + amortización");
    expect(salida).toContain("Capital de trabajo neto = diferencia − gastos no efectivo");
  });

  test("el inciso a publica los cuatro importes del DTO", () => {
    const salida = html();
    expect(salida).toContain("US$ 426,000");
    expect(salida).toContain("US$ 106,500");
    expect(salida).toContain("US$ 528,000");
    expect(salida).toContain("US$ 88,000");
  });

  test("el inciso b publica el antes y el después de impuestos de cada gasto", () => {
    const salida = html();
    expect(salida).toContain("US$ 214,000");
    expect(salida).toContain("US$ 160,500");
    expect(salida).toContain("US$ 277,500");
  });

  test("el inciso c publica UPA, DPA y pide precio de mercado cuando falta", () => {
    const salida = html();
    expect(salida).toContain("1.04");
    expect(salida).toContain("0.42");
    expect(salida).toContain("39.80%");
    expect(salida).toContain("Ingrese precio de mercado");
  });

  test("el inciso d publica la conciliación por producto y su diferencia", () => {
    const salida = html();
    expect(salida).toContain("Producto Alfa");
    expect(salida).toContain("Producto Beta");
    expect(salida).toContain("60.00%");
    expect(salida).toContain("US$ (33)");
    expect(salida).toContain("Diferencia frente a las ventas brutas");
  });

  test("el inciso d avisa cuando no hay datos de productos", () => {
    const sinProductos = {
      ...RESULTADO,
      indicadores: {
        ...INDICADORES,
        d: { ...INDICADORES.d, hayProductos: false, productos: [], totalVentas: 0, diferencia: 0 },
      },
    } as unknown as Pick<ResultadoEmpresa, "empresa" | "indicadores">;
    const salida = renderToStaticMarkup(<VistaIndicadores resultado={sinProductos} />);
    expect(salida).toContain("sin datos de productos");
  });

  test("el inciso e publica el puente que cierra con el flujo de operación", () => {
    const salida = html();
    expect(salida).toContain("Utilidad neta");
    expect(salida).toContain("Flujo de operación");
    expect(salida).toContain("Gastos no efectivo");
    expect(salida).toContain("Capital de trabajo neto");
    // El desglose del top 3 de capital de trabajo viene del DTO.
    expect(salida).toContain("Inventarios");
    expect(salida).toContain("Cuentas por cobrar");
    expect(salida).toContain("Cuentas por pagar");
  });

  test("el puente del inciso e es aritméticamente consistente", () => {
    const segmentos = puenteFlujoOperacion(INDICADORES.e.t);
    expect(segmentos).toHaveLength(4);
    expect(segmentos[0]?.nombre).toBe("Utilidad neta");
    expect(segmentos[3]?.nombre).toBe("Flujo de operación");
    const suma = segmentos
      .filter((segmento) => segmento.tipo === "aporte")
      .reduce((total, segmento) => total + segmento.valor, 0);
    expect(suma).toBeCloseTo(INDICADORES.e.t.diferencia, 6);
    const ultimo = segmentos[3];
    expect(ultimo?.valor).toBe(INDICADORES.e.t.flujoOperacion);
  });

  test("el inciso f publica el control de suma de efectos con sus dos estados", () => {
    const salida = html();
    expect(salida).toContain("Suma de efectos = ΔROE");
    expect(salida).toContain("Coincide con el ΔROE directo");

    const noCoincide = {
      ...RESULTADO,
      indicadores: {
        ...INDICADORES,
        f: { ...INDICADORES.f, coincide: false, deltaRoeDirecto: -0.09 },
      },
    } as unknown as Pick<ResultadoEmpresa, "empresa" | "indicadores">;
    const salida2 = renderToStaticMarkup(<VistaIndicadores resultado={noCoincide} />);
    expect(salida2).toContain("No coincide con el ΔROE directo");
  });

  test("el inciso f publica las barras de contribución en puntos porcentuales", () => {
    const barras = barrasDupont(INDICADORES.f);
    expect(barras).toHaveLength(3);
    expect(barras[0]?.nombre).toBe("Efecto margen");
    expect(barras[0]?.puntos).toBeCloseTo(-7.89, 6);
    expect(barras[1]?.puntos).toBeCloseTo(-0.15, 6);
    expect(barras[2]?.puntos).toBeCloseTo(0.42, 6);
  });

  test("el inciso g publica el efectivo inmovilizado y su estado", () => {
    const salida = html();
    expect(salida).toContain("US$ 131,125");
    expect(salida).toContain("50.07");
    expect(salida).toContain("45.00");

    const sinCosto = {
      ...RESULTADO,
      indicadores: {
        ...INDICADORES,
        g: {
          ...INDICADORES.g,
          ppcReal: 40,
          efectivoInmovilizado: 0,
          estado: "sinCosto",
        },
      },
    } as unknown as Pick<ResultadoEmpresa, "empresa" | "indicadores">;
    const salida2 = renderToStaticMarkup(<VistaIndicadores resultado={sinCosto} />);
    expect(salida2).toContain("sin costo adicional");

    const sinReferencia = {
      ...RESULTADO,
      indicadores: {
        ...INDICADORES,
        g: { ...INDICADORES.g, ppcIndustria: null, efectivoInmovilizado: null, estado: "sinReferencia" },
      },
    } as unknown as Pick<ResultadoEmpresa, "empresa" | "indicadores">;
    const salida3 = renderToStaticMarkup(<VistaIndicadores resultado={sinReferencia} />);
    expect(salida3).toContain("sin referencia");
  });

  test("formatea los decimales con dos cifras y N/D para los ausentes", () => {
    expect(formatearDecimal(1.0449)).toBe("1.04");
    expect(formatearDecimal(-0.5)).toBe("-0.50");
    expect(formatearDecimal(null)).toBe("N/D");
    expect(formatearDecimal(undefined)).toBe("N/D");
  });

  test("sin resultado la vista muestra un estado vacío honesto", () => {
    const salida = renderToStaticMarkup(<VistaIndicadores resultado={null} />);
    expect(salida).toContain("No hay resultados disponibles");
  });

  test("la navegación alcanza la pantalla desde el menú", () => {
    const estado = {
      empresas: [EMPRESA],
      empresaId: EMPRESA.id,
      resultados: null,
      datosEmpresa: null,
      capturaDesactualizada: false,
      revisionCaptura: 0,
      ocupado: false,
      mensaje: "",
      error: "",
      cargandoEmpresas: false,
      errorEmpresas: "",
      cargandoResultados: false,
      errorResultados: "",
    } as EstadoAcciones;
    const salida = renderToStaticMarkup(
      <App estadoInicial={estado} vistaInicial="indicadores" />,
    );
    expect(salida).toContain("Indicadores complementarios");
  });
});
