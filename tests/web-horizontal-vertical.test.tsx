/**
 * Pruebas de la pantalla 5.6 — Análisis horizontal y vertical con gráficos.
 *
 * Todas las pruebas son SSR (`renderToStaticMarkup`), sin DOM y sin clics: la
 * vista se monta con un resultado **deliberadamente incoherente** para
 * comprobar que la interfaz publica los valores del DTO y no recalcula
 * variaciones ni porcentajes.
 *
 * Reglas comprobadas aquí:
 * - La tabla usa `valorT`, `valorT1`, `horizontal` y `vertical` tal como
 *   llegan; N/D cuando el backend publica `null`.
 * - El resaltado de variaciones viene de `horizontal.resaltada`.
 * - Las pestañas de estado de resultados y balance general existen y la
 *   ventana activa es la declarada.
 * - Los cuatro gráficos se derivan solo del DTO; sin industria o sin
 *   denominador muestran el vacío/N/D en lugar de inventar.
 * - Recharts renderiza en SSR sin lanzar y sin necesitar DOM.
 */

import { describe, expect, test } from "bun:test";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  DatosEmpresaLeidos,
  EmpresaLeida,
  IndustriaLeida,
  ResultadoEmpresa,
} from "../src/api/consultas";
import { genericFixture } from "../src/db/seed-fixtures";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import { calcularEstadoResultados } from "../src/domain/estado-resultados";
import {
  calcularAnalisisHorizontalVertical,
  type FilaAnalisis,
} from "../src/domain/horizontal-vertical";
import { agregarPorRubro } from "../src/domain/rubros";
import type { RazonCalculada } from "../src/domain/razones";
import App from "../src/web/App";
import type { EstadoAcciones } from "../src/web/acciones-menu";
import {
  descripcionEstructuraBalance,
  estructuraBalance,
  estructuraEstadoResultados,
  formatearPorcentaje,
  formatearPuntosPorcentuales,
  formatearTooltipPorcentaje,
  formatearTooltipRazon,
  razonesParaGrafico,
  resumenEstructuraBalance,
  topVariaciones,
  VistaHorizontalVertical,
} from "../src/web/VistaHorizontalVertical";

const EMPRESA: EmpresaLeida = { id: 9, nombre: "Compañía Zeta", anioT: 2031 };

/* ------------------------------------------------------------------ */
/* Fixtures incoherentes: el DTO no cuadra con los importes que se le   */
/* podrían recalcular, así cualquier recálculo en la UI se nota.        */
/* ------------------------------------------------------------------ */

const FILAS_ER: readonly FilaAnalisis[] = [
  {
    clave: "ventasNetas",
    nombre: "Ventas netas",
    esSubtotal: true,
    rubro: null,
    valorT: 140000,
    valorT1: 115000,
    // Deliberadamente incoherente: la absoluta real sería 25,000 y el
    // porcentaje real 21.74 %.
    horizontal: { absoluta: 999999, porcentual: 0.5, resaltada: true },
    vertical: { t: 1, t1: 1, diferenciaPuntos: 0 },
  },
  {
    clave: "costoVentas",
    nombre: "Costo de ventas",
    esSubtotal: true,
    rubro: "ER-COSTO",
    valorT: 50000,
    valorT1: 40000,
    horizontal: { absoluta: -777, porcentual: null, resaltada: false },
    vertical: { t: 0.4199, t1: 0.4, diferenciaPuntos: 0.0199 },
  },
  {
    clave: "gastosOperacion",
    nombre: "Total gastos de operación",
    esSubtotal: true,
    rubro: null,
    valorT: 31000,
    valorT1: 27000,
    horizontal: { absoluta: 4000, porcentual: 0.1365, resaltada: true },
    vertical: { t: 0.1514, t1: 0.138, diferenciaPuntos: 0.0134 },
  },
  {
    clave: "ingresosFinancieros",
    nombre: "Ingresos financieros",
    esSubtotal: true,
    rubro: "ER-INGFIN",
    valorT: 7000,
    valorT1: 1150,
    horizontal: { absoluta: 5850, porcentual: 5.087, resaltada: true },
    vertical: { t: 0.05, t1: 0.01, diferenciaPuntos: 0.04 },
  },
  {
    clave: "gastosIntereses",
    nombre: "Gastos por intereses",
    esSubtotal: true,
    rubro: "ER-INTERES",
    valorT: 5000,
    valorT1: 4600,
    horizontal: { absoluta: 1000, porcentual: 0.297, resaltada: true },
    vertical: { t: 0.0357, t1: 0.0348, diferenciaPuntos: 0.0009 },
  },
  {
    clave: "perdidasExtraordinarias",
    nombre: "Pérdidas extraordinarias",
    esSubtotal: true,
    rubro: "ER-NOOP",
    valorT: 20174,
    valorT1: 16894,
    horizontal: { absoluta: 3280, porcentual: 0.1941, resaltada: true },
    vertical: { t: 0.1441, t1: 0.1469, diferenciaPuntos: -0.0028 },
  },
  {
    clave: "isr",
    nombre: "ISR",
    esSubtotal: true,
    rubro: null,
    valorT: 15188,
    valorT1: 12345,
    horizontal: { absoluta: 2738, porcentual: 0.2199, resaltada: true },
    vertical: { t: 0.0485, t1: 0.0455, diferenciaPuntos: 0.003 },
  },
  {
    clave: "utilidadNeta",
    nombre: "Utilidad neta",
    esSubtotal: true,
    rubro: null,
    valorT: 45562,
    valorT1: 100000,
    horizontal: { absoluta: 8212, porcentual: -0.545, resaltada: true },
    vertical: { t: 0.2504, t1: 0.2448, diferenciaPuntos: 0.0056 },
  },
  {
    clave: "cuenta:ER-COSTO:Materiales",
    nombre: "Materiales",
    esSubtotal: false,
    rubro: "ER-COSTO",
    valorT: 100,
    valorT1: 0,
    horizontal: { absoluta: 100, porcentual: null, resaltada: false },
    vertical: { t: null, t1: null, diferenciaPuntos: null },
  },
];

const FILAS_BALANCE: readonly FilaAnalisis[] = [
  {
    clave: "activosCirculantes",
    nombre: "Total activos circulantes",
    esSubtotal: true,
    rubro: null,
    valorT: 50000,
    valorT1: 40000,
    horizontal: { absoluta: 10000, porcentual: 0.25, resaltada: true },
    vertical: { t: 0.5, t1: 0.5, diferenciaPuntos: 0 },
  },
  {
    clave: "activosFijosNetos",
    nombre: "Activos fijos netos",
    esSubtotal: true,
    rubro: null,
    valorT: 30000,
    valorT1: 30000,
    horizontal: { absoluta: 0, porcentual: 0, resaltada: false },
    vertical: { t: 0.3, t1: 0.3, diferenciaPuntos: 0 },
  },
  {
    clave: "otrosActivos",
    nombre: "Total otros activos (neto)",
    esSubtotal: true,
    rubro: null,
    valorT: 20000,
    valorT1: 20000,
    horizontal: { absoluta: 0, porcentual: 0, resaltada: false },
    vertical: { t: 0.2, t1: 0.2, diferenciaPuntos: 0 },
  },
  {
    clave: "inventarios",
    nombre: "Inventarios",
    esSubtotal: false,
    rubro: "AC-INV",
    valorT: 10000,
    valorT1: 8000,
    horizontal: { absoluta: 2000, porcentual: 0.25, resaltada: true },
    vertical: { t: 0.1, t1: 0.0889, diferenciaPuntos: 0.0111 },
  },
  {
    clave: "pasivosCirculantes",
    nombre: "Total pasivos circulantes",
    esSubtotal: true,
    rubro: null,
    valorT: 20000,
    valorT1: 25000,
    horizontal: { absoluta: -5000, porcentual: -0.2, resaltada: true },
    vertical: { t: 0.2, t1: 0.25, diferenciaPuntos: -0.05 },
  },
  {
    clave: "pasivosLargoPlazo",
    nombre: "Total pasivos a largo plazo",
    esSubtotal: true,
    rubro: null,
    valorT: 30000,
    valorT1: 20000,
    horizontal: { absoluta: 10000, porcentual: 0.5, resaltada: true },
    vertical: { t: 0.3, t1: 0.2, diferenciaPuntos: 0.1 },
  },
  {
    clave: "totalCapital",
    nombre: "Total capital contable",
    esSubtotal: true,
    rubro: null,
    valorT: 50000,
    valorT1: 55000,
    horizontal: { absoluta: -5000, porcentual: -0.0909, resaltada: false },
    vertical: { t: 0.5, t1: 0.55, diferenciaPuntos: -0.05 },
  },
  {
    clave: "totalActivos",
    nombre: "Total activos",
    esSubtotal: true,
    rubro: null,
    valorT: 100000,
    valorT1: 90000,
    horizontal: { absoluta: 10000, porcentual: 0.1111, resaltada: true },
    vertical: { t: 1, t1: 1, diferenciaPuntos: 0 },
  },
];

function razon(cambios: Partial<RazonCalculada> = {}): RazonCalculada {
  return {
    codigo: "margenUtilidad",
    numero: 1,
    nombre: "Margen de utilidad",
    categoria: "Rentabilidad",
    mejorSi: "sube",
    esPorcentaje: true,
    t1: { valor: 0.0534, semaforo: "verde" },
    t: { valor: 0.0224, semaforo: "rojo" },
    tendencia: "empeora",
    cambioFavorable: -0.58,
    razonRapidaAlternativa: null,
    razonRapidaAlternativaT1: null,
    ...cambios,
  };
}

const RAZONES: readonly RazonCalculada[] = [
  razon(),
  razon({ codigo: "roa", numero: 2, nombre: "ROA", t1: { valor: 0.02, semaforo: "verde" }, t: { valor: 0.015, semaforo: "verde" } }),
  razon({ codigo: "roe", numero: 3, nombre: "ROE", t1: { valor: 0.08, semaforo: "verde" }, t: { valor: 0.09, semaforo: "verde" } }),
  razon({
    codigo: "razonCirculante",
    numero: 9,
    nombre: "Razón circulante",
    categoria: "Liquidez",
    esPorcentaje: false,
    t1: { valor: 1.06, semaforo: "amarillo" },
    t: { valor: 0.93, semaforo: "rojo" },
  }),
  razon({
    codigo: "deudasActivos",
    numero: 11,
    nombre: "Deudas / Activos",
    categoria: "Utilización de deudas",
    t1: { valor: 0.4, semaforo: "verde" },
    t: { valor: 0.5, semaforo: "amarillo" },
  }),
  razon({
    codigo: "interesGanado",
    numero: 12,
    nombre: "Interés ganado",
    categoria: "Utilización de deudas",
    esPorcentaje: false,
    t1: { valor: 5.2, semaforo: "verde" },
    t: { valor: 4.1, semaforo: "verde" },
  }),
  razon({
    codigo: "coberturaCargosFijos",
    numero: 13,
    nombre: "Cobertura de cargos fijos",
    categoria: "Utilización de deudas",
    esPorcentaje: false,
    t1: { valor: 3.4, semaforo: "verde" },
    t: { valor: 2.8, semaforo: "amarillo" },
  }),
];

const INDUSTRIA: readonly IndustriaLeida[] = [
  { id: 1, empresaId: EMPRESA.id, indicador: "margenUtilidad", valor: 0.045 },
  { id: 2, empresaId: EMPRESA.id, indicador: "roe", valor: null },
];

function resultadoCon(
  cambios: {
    filasEr?: readonly FilaAnalisis[];
    filasBalance?: readonly FilaAnalisis[];
    razones?: readonly RazonCalculada[];
  } = {},
) {
  return {
    empresa: EMPRESA,
    horizontalVertical: {
      estadoResultados: cambios.filasEr ?? FILAS_ER,
      balance: cambios.filasBalance ?? FILAS_BALANCE,
    },
    razones: { razones: cambios.razones ?? RAZONES, porCodigo: {} as never },
  };
}

const DATOS: DatosEmpresaLeidos = {
  empresa: EMPRESA,
  cuentas: [],
  productos: [],
  parametros: {
    tasaIsr: 0.3,
    diasAnio: 360,
    accionesT: 10,
    accionesT1: 8,
    valorNominal: 1,
    precioMercado: null,
    umbralAmarillo: 0.05,
    cifrasPublicadasT1: null,
  },
  industria: INDUSTRIA,
} as unknown as DatosEmpresaLeidos;

/* ------------------------------------------------------------------ */
/* Utilidades de inspección del HTML renderizado                       */
/* ------------------------------------------------------------------ */

const contar = (texto: string, buscado: string): number =>
  texto.split(buscado).length - 1;

/** Devuelve el fragmento de la fila (`<tr>`) que contiene todos los textos dados. */
function filaQueContiene(html: string, ...textos: string[]): string {
  const partes = html.split("<tr");
  const encontrada = partes.find((parte) =>
    textos.every((texto) => parte.includes(texto)),
  );
  if (!encontrada) {
    throw new Error(`No se encontró la fila que contiene ${textos.join(" + ")}`);
  }
  return encontrada.split("</tr>")[0] ?? "";
}

/** Etiqueta de apertura de un elemento con el id dado. */
function etiquetaConId(html: string, id: string): string {
  const coincidencia = new RegExp(`<[^>]*id="${id}"[^>]*>`).exec(html);
  if (!coincidencia) throw new Error(`No se encontró el elemento con id="${id}"`);
  return coincidencia[0];
}

/**
 * Devuelve el bloque `<table>…</table>` cuyo `<caption>` contiene el fragmento
 * dado. Permite inspeccionar una tabla concreta cuando el mismo texto aparece
 * en varias (por ejemplo, las cuatro tablas de datos de los gráficos).
 */
function tablaPorCaption(html: string, fragmento: string): string {
  const bloques = html.split("<table");
  const encontrada = bloques.find((bloque) => bloque.includes(fragmento));
  if (!encontrada) {
    throw new Error(`No se encontró la tabla con el caption "${fragmento}"`);
  }
  return `<table${encontrada.split("</table>")[0] ?? ""}`;
}

/** Devuelve la fila (`<tr>…</tr>`) de una tabla que contiene el texto dado. */
function filaDeTabla(tabla: string, texto: string): string {
  const partes = tabla.split("<tr");
  const encontrada = partes.find((parte) => parte.includes(texto));
  if (!encontrada) {
    throw new Error(`No se encontró la fila que contiene "${texto}"`);
  }
  return encontrada.split("</tr>")[0] ?? "";
}

/** Devuelve el texto de la celda en la posición indicada (0 = primera). */
function celda(fila: string, indice: number): string {
  const celdas = fila.split("<td");
  const elegida = celdas[indice + 1];
  if (!elegida) throw new Error(`La fila no tiene la celda ${indice}`);
  return elegida.split("</td>")[0] ?? "";
}

const render = (
  props: Partial<ComponentProps<typeof VistaHorizontalVertical>> = {},
): string =>
  renderToStaticMarkup(
    <VistaHorizontalVertical resultado={resultadoCon()} datos={DATOS} {...props} />,
  );

/* ------------------------------------------------------------------ */
/* Caso genérico del anexo E: DTO real calculado por el dominio        */
/* ------------------------------------------------------------------ */

const EMPRESA_GENERICA: EmpresaLeida = {
  id: 77,
  nombre: genericFixture.empresa.nombre,
  anioT: genericFixture.empresa.anioT,
};

/** Análisis horizontal y vertical real del caso genérico (anexo E). */
function analisisCasoGenerico() {
  const fixture = genericFixture;
  const { porRubro } = agregarPorRubro(fixture.cuentas);
  const er = calcularEstadoResultados(porRubro, {
    tasaIsr: fixture.parametros.tasaIsr,
    accionesT: fixture.parametros.accionesT,
    accionesT1: fixture.parametros.accionesT1,
  });
  const bg = calcularBalanceGeneral(porRubro, er);
  return calcularAnalisisHorizontalVertical(fixture.cuentas, er, bg, { umbral: 0.1 });
}

function datosCasoGenerico(): DatosEmpresaLeidos {
  return {
    empresa: { ...EMPRESA_GENERICA },
    cuentas: [],
    productos: [],
    parametros: { ...genericFixture.parametros },
    industria: genericFixture.industria.map((fila, indice) => ({
      id: indice + 1,
      empresaId: EMPRESA_GENERICA.id,
      indicador: fila.indicador,
      valor: fila.valor,
    })),
  } as unknown as DatosEmpresaLeidos;
}

/** Renderiza la pantalla 5.6 con el DTO real del caso genérico del anexo E. */
function renderCasoGenerico(
  props: Partial<ComponentProps<typeof VistaHorizontalVertical>> = {},
): string {
  return renderToStaticMarkup(
    <VistaHorizontalVertical
      resultado={{
        empresa: { ...EMPRESA_GENERICA },
        horizontalVertical: analisisCasoGenerico(),
        razones: { razones: [], porCodigo: {} as never },
      }}
      datos={datosCasoGenerico()}
      {...props}
    />,
  );
}

/* ------------------------------------------------------------------ */

describe("formateadores de la pantalla 5.6", () => {
  test("los porcentajes salen con dos decimales y N/D cuando no hay dato", () => {
    expect(formatearPorcentaje(0.4199)).toBe("41.99%");
    expect(formatearPorcentaje(0)).toBe("0.00%");
    expect(formatearPorcentaje(null)).toBe("N/D");
    expect(formatearPorcentaje(undefined)).toBe("N/D");
    expect(formatearPorcentaje(Number.NaN)).toBe("N/D");
  });

  test("los porcentajes negativos conservan el signo", () => {
    expect(formatearPorcentaje(-0.545)).toBe("-54.50%");
  });

  test("la diferencia en puntos porcentuales usa dos decimales y N/D", () => {
    expect(formatearPuntosPorcentuales(0.0199)).toBe("1.99 p.p.");
    expect(formatearPuntosPorcentuales(-0.05)).toBe("-5.00 p.p.");
    expect(formatearPuntosPorcentuales(null)).toBe("N/D");
  });

  test("un residual casi nulo y negativo no se muestra como -0.00%", () => {
    // −0.004 % y −0.001 %: el signo negativo se redondea a cero.
    expect(formatearPorcentaje(-0.00004)).toBe("0.00%");
    expect(formatearPorcentaje(-0.00001)).toBe("0.00%");
    // El cero negativo tampoco produce "-0.00%".
    expect(formatearPorcentaje(-0)).toBe("0.00%");
    // Pero una magnitud real se conserva con su signo.
    expect(formatearPorcentaje(-0.0002)).toBe("-0.02%");
    expect(formatearPorcentaje(-0.545)).toBe("-54.50%");
  });

  test("los tooltips de serie se formatean con dos decimales, sin colas decimales", () => {
    expect(formatearTooltipPorcentaje(41.990000000000006)).toBe("41.99%");
    expect(formatearTooltipPorcentaje(9.41)).toBe("9.41%");
    expect(formatearTooltipPorcentaje(-54.5)).toBe("-54.50%");
    expect(formatearTooltipPorcentaje(null)).toBe("N/D");
    expect(formatearTooltipPorcentaje(Number.NaN)).toBe("N/D");
  });

  test("el tooltip de razones distingue porcentajes de múltiplos", () => {
    expect(formatearTooltipRazon(5.34, true)).toBe("5.34%");
    expect(formatearTooltipRazon(2.24, true)).toBe("2.24%");
    expect(formatearTooltipRazon(1.06, false)).toBe("1.06");
    expect(formatearTooltipRazon(4.1, false)).toBe("4.10");
    expect(formatearTooltipRazon(null, true)).toBe("N/D");
  });
});

describe("tabla de análisis horizontal y vertical", () => {
  test("publica los valores del backend sin recalcular la variación absoluta", () => {
    const html = render();
    const fila = filaQueContiene(html, "Ventas netas");
    // La absoluta del DTO es 999,999 aunque los importes resten 25,000.
    expect(fila).toContain("US$ 999,999");
    expect(html).not.toContain("US$ 25,000");
  });

  test("publica el porcentaje de variación del DTO, no el recalculado", () => {
    const html = render();
    const fila = filaQueContiene(html, "Ventas netas");
    expect(fila).toContain("50.00%");
    expect(fila).not.toContain("21.74%");
    // Utilidad neta: el DTO dice −54.50 % aunque los importes den −54.44 %.
    const utilidad = filaQueContiene(html, "Utilidad neta");
    expect(utilidad).toContain("-54.50%");
    expect(utilidad).not.toContain("-54.44%");
  });

  test("muestra t y t−1 con los importes del DTO", () => {
    const html = render();
    const fila = filaQueContiene(html, "Ventas netas");
    expect(fila).toContain("US$ 140,000");
    expect(fila).toContain("US$ 115,000");
  });

  test("muestra N/D en variación %, vertical y diferencia cuando el backend publica null", () => {
    const html = render();
    const fila = filaQueContiene(html, "Materiales");
    // Variación %, % vertical t, % vertical t−1 y diferencia en p.p. son N/D.
    expect(contar(fila, "N/D")).toBe(4);
    // El N/D se muestra en gris y en cursiva.
    expect(fila).toContain("reporte-num hv-nd");
  });

  test("la columna vertical muestra %, % y diferencia en puntos porcentuales", () => {
    const html = render();
    const fila = filaQueContiene(html, "Costo de ventas");
    expect(fila).toContain("41.99%");
    expect(fila).toContain("40.00%");
    expect(fila).toContain("1.99 p.p.");
  });

  test("resalta solo las filas que el backend marcó como resaltadas", () => {
    const html = render();
    expect(filaQueContiene(html, "Ventas netas")).toContain("hv-resaltada");
    expect(filaQueContiene(html, "Costo de ventas")).not.toContain("hv-resaltada");
    expect(filaQueContiene(html, "Materiales")).not.toContain("hv-resaltada");
  });

  test("el resaltado es comprensible con texto, no solo con color", () => {
    const html = render();
    expect(filaQueContiene(html, "Ventas netas")).toContain("Variación resaltada");
  });

  test("conserva el orden de las filas del backend", () => {
    const html = render();
    const nombres = [
      "Ventas netas",
      "Costo de ventas",
      "Total gastos de operación",
      "Gastos por intereses",
      "ISR",
      "Utilidad neta",
      "Materiales",
    ];
    let anterior = -1;
    for (const nombre of nombres) {
      const posicion = html.indexOf(nombre);
      expect(posicion).toBeGreaterThan(anterior);
      anterior = posicion;
    }
  });

  test("usa el nombre y los años de la empresa, sin años quemados", () => {
    const html = render();
    expect(html).not.toContain("Compañía Zeta");
    expect(html).toContain("2031");
    expect(html).toContain("2030");
    expect(html).not.toContain("2025");
    expect(html).not.toContain("2024");
  });
});

describe("pestañas estado de resultados / balance general", () => {
  test("publica las dos pestañas con sus paneles", () => {
    const html = render();
    expect(html).toContain("Estado de resultados");
    expect(html).toContain("Balance general");
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('role="tabpanel"');
  });

  test("la pestaña inicial muestra el estado de resultados y no monta el balance", () => {
    const html = render();
    expect(etiquetaConId(html, "hv-panel-er")).not.toContain("hidden");
    expect(html).not.toContain('id="hv-panel-balance"');
  });

  test("la pestaña del balance muestra su tabla con el total del activo al 100 %", () => {
    const html = render({ pestanaInicial: "balance" });
    expect(etiquetaConId(html, "hv-panel-balance")).not.toContain("hidden");
    expect(html).not.toContain('id="hv-panel-er"');
    const fila = filaQueContiene(html, "Total activos", "100.00%");
    expect(fila).toContain("100.00%");
  });

  test("sin filas de balance se muestra un estado vacío honesto", () => {
    const html = render({
      resultado: resultadoCon({ filasBalance: [] }),
      pestanaInicial: "balance",
    });
    expect(html).toContain("No hay filas de análisis para el balance general");
  });
});

describe("derivación de los gráficos", () => {
  test("la estructura del estado de resultados usa los porcentajes verticales del DTO", () => {
    const lineas = estructuraEstadoResultados(FILAS_ER, 2031, 2030);
    expect(lineas).toHaveLength(2);
    expect(lineas[0]?.periodo).toBe("2031");
    expect(lineas[0]?.costoVentas).toBeCloseTo(0.4199, 6);
    expect(lineas[0]?.gastosOperacion).toBeCloseTo(0.1514, 6);
    expect(lineas[0]?.gastosIntereses).toBeCloseTo(0.0357, 6);
    expect(lineas[0]?.isr).toBeCloseTo(0.0485, 6);
    expect(lineas[0]?.utilidadNeta).toBeCloseTo(0.2504, 6);
    // El residual es pérdidas extraordinarias menos ingresos financieros
    // (0.1441 − 0.05), no el 100 % menos las partidas publicadas.
    expect(lineas[0]?.residual).toBeCloseTo(0.0941, 6);
    expect(lineas[1]?.periodo).toBe("2030");
    expect(lineas[1]?.costoVentas).toBeCloseTo(0.4, 6);
  });

  test("la estructura del balance separa activo de pasivos y capital", () => {
    const lineas = estructuraBalance(FILAS_BALANCE, 2031, 2030);
    expect(lineas.map((linea) => linea.periodo)).toEqual([
      "Activo 2031",
      "Activo 2030",
      "Pasivos y capital 2031",
      "Pasivos y capital 2030",
    ]);
    const activo = lineas[0];
    expect(activo?.circulante).toBeCloseTo(0.5, 6);
    expect(activo?.fijos).toBeCloseTo(0.3, 6);
    expect(activo?.otrosActivos).toBeCloseTo(0.2, 6);
    const pasivos = lineas[2];
    expect(pasivos?.pasivoCirculante).toBeCloseTo(0.2, 6);
    expect(pasivos?.pasivoLargoPlazo).toBeCloseTo(0.3, 6);
    expect(pasivos?.capital).toBeCloseTo(0.5, 6);
  });

  test("el gráfico de razones usa t−1, t y la industria capturada", () => {
    const lineas = razonesParaGrafico(RAZONES, INDUSTRIA);
    const margen = lineas.find((linea) => linea.codigo === "margenUtilidad");
    expect(margen?.t1).toBeCloseTo(0.0534, 6);
    expect(margen?.t).toBeCloseTo(0.0224, 6);
    expect(margen?.industria).toBeCloseTo(0.045, 6);
    // Sin promedio capturado la industria es N/D (null), no cero.
    const roe = lineas.find((linea) => linea.codigo === "roe");
    expect(roe?.industria).toBeNull();
    // La razón de liquidez no entra: el gráfico cubre rentabilidad y deudas.
    expect(lineas.some((linea) => linea.codigo === "razonCirculante")).toBe(false);
  });

  test("sin industria las razones se muestran con N/D y no con ceros inventados", () => {
    const lineas = razonesParaGrafico(RAZONES, []);
    for (const linea of lineas) expect(linea.industria).toBeNull();
  });

  test("el top de variaciones ordena por magnitud y excluye las N/D", () => {
    const filas: FilaAnalisis[] = [
      { clave: "a", nombre: "A", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.05, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "b", nombre: "B", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: -0.1, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "c", nombre: "C", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.2, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "d", nombre: "D", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.35, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "e", nombre: "E", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: -0.45, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "f", nombre: "F", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.6, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "g", nombre: "G", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.75, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "h", nombre: "H", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: -0.8, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "i", nombre: "I", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.9, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "j", nombre: "J", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 1, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "k", nombre: "K", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 1.1, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "l", nombre: "L", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: 0.02, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
      { clave: "m", nombre: "M", esSubtotal: false, rubro: null, valorT: 1, valorT1: 1, horizontal: { absoluta: 0, porcentual: null, resaltada: false }, vertical: { t: null, t1: null, diferenciaPuntos: null } },
    ];
    const top = topVariaciones(filas);
    expect(top).toHaveLength(10);
    expect(top[0]?.nombre).toBe("K");
    expect(top[0]?.variacion).toBeCloseTo(1.1, 6);
    expect(top.some((linea) => linea.nombre === "M")).toBe(false);
    expect(top.some((linea) => linea.nombre === "L")).toBe(false);
    expect(top.some((linea) => linea.nombre === "A")).toBe(false);
  });
});

describe("gráficos", () => {
  test("se renderizan los cuatro gráficos con título y descripción", () => {
    const html = render();
    expect(html).toContain("Estructura del estado de resultados");
    expect(html).toContain("Estructura del balance general");
    expect(html).toContain("Razones financieras");
    expect(html).toContain("Top 10 variaciones porcentuales");
    expect(html).toContain("grafico-descripcion");
  });

  test("Recharts renderiza en SSR sin lanzar y sin necesitar DOM", () => {
    const html = render();
    expect(html).toContain("recharts-wrapper");
  });

  test("el gráfico de estructura del estado de resultados publica los porcentajes verticales", () => {
    const html = render();
    expect(html).toContain("41.99%");
    expect(html).toContain("25.04%");
    // Residual disclosed: pérdidas extraordinarias menos ingresos financieros.
    expect(html).toContain("9.41%");
  });

  test("el gráfico de estructura del balance publica los porcentajes sobre el activo", () => {
    const html = render({ pestanaInicial: "balance" });
    expect(html).toContain("Activo 2031");
    expect(html).toContain("Pasivos y capital 2031");
    expect(html).toContain("50.00%");
  });

  test("el gráfico de razones muestra la industria capturada y N/D donde no hay promedio", () => {
    const html = render();
    const fila = filaQueContiene(html, "Margen de utilidad");
    expect(fila).toContain("5.34%");
    expect(fila).toContain("2.24%");
    expect(fila).toContain("4.50%");
    // ROE no tiene promedio capturado: la industria se muestra como N/D.
    expect(filaQueContiene(html, "ROE")).toContain("N/D");
  });

  test("sin promedios de industria el gráfico lo dice y no inventa valores", () => {
    const html = render({ datos: { ...DATOS, industria: [] } });
    expect(html).toContain("promedios de industria");
    const fila = filaQueContiene(html, "Margen de utilidad");
    expect(fila).toContain("5.34%");
    expect(fila).toContain("N/D");
  });

  test("el gráfico de variaciones usa las variaciones porcentuales del DTO", () => {
    const html = render();
    expect(html).toContain("Top 10 variaciones");
  });

  test("cada gráfico ofrece sus valores en una tabla accesible", () => {
    const html = render();
    expect(html).toContain("Datos del gráfico");
  });
});

describe("estados vacíos, desactualizado y descuadre", () => {
  test("sin resultado muestra un estado explícito y ninguna tabla", () => {
    const html = renderToStaticMarkup(
      <VistaHorizontalVertical resultado={null} datos={null} />,
    );
    expect(html).toContain("No hay resultados disponibles");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("<table");
  });

  test("el aviso de instantánea anterior mantiene los números y ofrece el reintento", () => {
    const html = render({ desactualizada: true, onReintentar: () => {} });
    expect(html).toContain("instantánea anterior");
    expect(html).toContain("Reintentar lecturas");
    expect(html).toContain("US$ 140,000");
    expect(html).toContain("<table");
  });

  test("sin onReintentar el aviso no inventa un botón inerte", () => {
    const html = render({ desactualizada: true });
    expect(html).toContain("instantánea anterior");
    expect(html).not.toContain("Reintentar lecturas");
  });
});

describe("integración de la pantalla 5.6 en App", () => {
  function estadoInicial(cambios: Partial<EstadoAcciones> = {}): EstadoAcciones {
    return {
      empresas: [EMPRESA],
      empresaId: EMPRESA.id,
      resultados: {
        ...resultadoCon(),
        validaciones: [
          { id: "VA-2", cumple: false, totalActivos: 100, totalPasivosYCapital: 90, diferencia: 10 },
        ],
        indicadores: {
          d: { hayProductos: false, productos: [], totalVentas: 0, ventasBrutas: 0, diferencia: 0 },
        },
      } as unknown as ResultadoEmpresa,
      datosEmpresa: DATOS,
      capturaDesactualizada: false,
      revisionCaptura: 0,
      ocupado: false,
      mensaje: "",
      error: "",
      cargandoEmpresas: false,
      errorEmpresas: "",
      cargandoResultados: false,
      errorResultados: "",
      ...cambios,
    };
  }

  test("la vista horizontal monta la pantalla con pestañas y gráficos", () => {
    const html = renderToStaticMarkup(
      <App estadoInicial={estadoInicial()} vistaInicial="horizontal" />,
    );
    expect(html).toContain("Análisis horizontal y vertical");
    expect(html).toContain('role="tablist"');
    expect(html).toContain("Estructura del estado de resultados");
    expect(html).toContain("Top 10 variaciones porcentuales");
    expect(html).not.toContain("Cargando resultados");
  });

  test("un descuadre no bloquea la pantalla 5.6", () => {
    const html = renderToStaticMarkup(
      <App estadoInicial={estadoInicial()} vistaInicial="horizontal" />,
    );
    expect(html).toContain("Se detectó un descuadre");
    expect(html).toContain("<table");
    expect(html).toContain("Ventas netas");
  });

  test("sin resultados la vista 5.6 muestra el estado vacío honesto", () => {
    const html = renderToStaticMarkup(
      <App
        estadoInicial={estadoInicial({ resultados: null })}
        vistaInicial="horizontal"
      />,
    );
    expect(html).toContain("No hay resultados disponibles");
    expect(html).not.toContain("<table");
  });
});

/* ------------------------------------------------------------------ */
/* Regresión A1: el residual del gráfico de estructura del ER          */
/* ------------------------------------------------------------------ */

describe("residual de la estructura del estado de resultados (caso genérico del anexo E)", () => {
  test("el residual conserva el signo: muestra -0.22 % y no un 0.00 % falso", () => {
    const html = renderCasoGenerico();
    const tabla = tablaPorCaption(html, "en % de ventas netas");
    const fila = filaDeTabla(tabla, ">2025</th>");
    // El residual es la última celda: pérdidas extraordinarias menos ingresos
    // financieros (−0.22 %), sin acotar a cero.
    expect(celda(fila, 5)).toContain("-0.22%");
    expect(celda(fila, 5)).not.toContain("0.00%");
    expect(html).toContain("-0.22%");
    // El año anterior también: −0.16 % (−0.00 % no puede aparecer).
    const filaT1 = filaDeTabla(tabla, ">2024</th>");
    expect(celda(filaT1, 5)).toContain("-0.16%");
    expect(celda(filaT1, 5)).not.toContain("0.00%");
  });

  test("el residual es pérdidas extraordinarias menos ingresos financieros, con los datos del DTO", () => {
    const analisis = analisisCasoGenerico();
    const lineas = estructuraEstadoResultados(analisis.estadoResultados, 2025, 2024);
    const actual = lineas[0];
    expect(actual?.perdidasExtraordinarias).toBe(0);
    // 9,000 de ingresos financieros sobre 4,116,000 de ventas netas.
    expect(actual?.ingresosFinancieros).toBeCloseTo(0.002186589, 8);
    expect(actual?.residual).toBeCloseTo(-0.002186589, 8);
  });

  test("las secciones del gráfico de estructura del ER suman 100 % con los datos del DTO", () => {
    const analisis = analisisCasoGenerico();
    const lineas = estructuraEstadoResultados(analisis.estadoResultados, 2025, 2024);
    expect(lineas).toHaveLength(2);
    for (const linea of lineas) {
      const secciones = [
        linea.costoVentas,
        linea.gastosOperacion,
        linea.gastosIntereses,
        linea.isr,
        linea.utilidadNeta,
        linea.residual,
      ];
      // Ninguna sección puede ser null: un `?? 0` enmascararía el vacío.
      for (const seccion of secciones) {
        expect(seccion).not.toBeNull();
        expect(seccion).not.toBeUndefined();
      }
      const suma = secciones.reduce<number>(
        (total, seccion) => total + (seccion as number),
        0,
      );
      expect(suma).toBeCloseTo(1, 10);
    }
  });

  test("la descripción del gráfico de resultados rotula el residual con su origen", () => {
    const html = renderCasoGenerico();
    expect(html).toContain("pérdidas extraordinarias menos ingresos financieros");
    expect(html).toContain("-0.22%");
  });
});

/* ------------------------------------------------------------------ */
/* A2: la descripción del gráfico de balance no afirma 100 % siempre  */
/* ------------------------------------------------------------------ */

describe("gráfico de estructura del balance general", () => {
  const FILAS_BALANCE_DESCUADRADO = FILAS_BALANCE.map((fila) =>
    fila.clave === "totalCapital"
      ? { ...fila, vertical: { t: 0.45, t1: 0.55, diferenciaPuntos: -0.1 } }
      : fila,
  );

  test("con descuadre la descripción explica la diferencia y no normaliza las barras", () => {
    const html = render({
      resultado: resultadoCon({ filasBalance: FILAS_BALANCE_DESCUADRADO }),
      pestanaInicial: "balance",
    });
    expect(html).toContain("descuadre");
    // El lado de pasivos y capital suma 95 % del activo total: se publica tal
    // cual, sin normalizar al 100 %.
    expect(html).toContain("95.00%");
    expect(html).toContain("45.00%");
  });

  test("el resumen por año distingue el balance que cuadra del descuadrado", () => {
    const lineas = estructuraBalance(FILAS_BALANCE_DESCUADRADO, 2031, 2030);
    const resumen = resumenEstructuraBalance(lineas);
    expect(resumen).toHaveLength(2);
    expect(resumen[0]?.cuadra).toBe(false);
    expect(resumen[0]?.diferencia).toBeCloseTo(-0.05, 10);
    expect(resumen[0]?.sumaPasivosCapital).toBeCloseTo(0.95, 10);
    expect(descripcionEstructuraBalance(resumen)).toContain("descuadre");
    expect(descripcionEstructuraBalance(resumen)).toContain("95.00%");
  });

  test("cuando el balance cuadra la descripción dice que ambos lados suman 100 %", () => {
    const lineas = estructuraBalance(FILAS_BALANCE, 2031, 2030);
    const resumen = resumenEstructuraBalance(lineas);
    expect(resumen[0]?.cuadra).toBe(true);
    expect(resumen[0]?.diferencia).toBeCloseTo(0, 10);
    const descripcion = descripcionEstructuraBalance(resumen);
    expect(descripcion).toContain("cuadra");
    expect(descripcion).toContain("100.00%");
  });
});

/* ------------------------------------------------------------------ */
/* B1: referencia ARIA válida en las pestañas                          */
/* ------------------------------------------------------------------ */

describe("accesibilidad de las pestañas", () => {
  test("solo la pestaña activa declara aria-controls y apunta a un panel existente", () => {
    const html = render();
    const controles = [...html.matchAll(/aria-controls="([^"]+)"/g)].map(
      (coincidencia) => coincidencia[1],
    );
    expect(controles).toEqual(["hv-panel-er"]);
    expect(html).toContain('id="hv-panel-er"');
    expect(etiquetaConId(html, "hv-tab-balance")).not.toContain("aria-controls");
  });

  test("en la pestaña del balance el único panel controlado es el del balance", () => {
    const html = render({ pestanaInicial: "balance" });
    const controles = [...html.matchAll(/aria-controls="([^"]+)"/g)].map(
      (coincidencia) => coincidencia[1],
    );
    expect(controles).toEqual(["hv-panel-balance"]);
    expect(html).toContain('id="hv-panel-balance"');
    expect(etiquetaConId(html, "hv-tab-er")).not.toContain("aria-controls");
  });
});

/* ------------------------------------------------------------------ */
/* Tablas de datos de los cuatro gráficos                              */
/* ------------------------------------------------------------------ */

describe("tablas de datos de los gráficos", () => {
  test("los cuatro gráficos ofrecen su tabla de datos con contenido propio", () => {
    const html = render();
    const bloques = html
      .split('class="grafico-datos"')
      .slice(1)
      .map((bloque) => bloque.split("</details>")[0] ?? "");
    expect(bloques).toHaveLength(4);
    const captions = [
      "Estructura del estado de resultados",
      "Estructura del balance general",
      "Razones de rentabilidad y utilización de deudas",
      "partidas con mayor variación porcentual",
    ];
    bloques.forEach((bloque, indice) => {
      expect(bloque).toContain("<table");
      expect(bloque).toContain("<caption>");
      expect(bloque).toContain(captions[indice] ?? "");
    });
  });
});

/* ------------------------------------------------------------------ */
/* B3: el aviso de industria depende de las razones graficadas         */
/* ------------------------------------------------------------------ */

describe("aviso de promedios de industria", () => {
  test("aparece cuando las filas de industria son de razones que no se grafican", () => {
    const html = render({
      datos: {
        ...DATOS,
        industria: [
          { id: 1, empresaId: EMPRESA.id, indicador: "razonCirculante", valor: 1.9 },
        ],
      },
    });
    expect(html).toContain("promedios de industria");
    // La serie de industria del gráfico de razones queda en N/D.
    expect(filaQueContiene(html, "Margen de utilidad")).toContain("N/D");
  });

  test("no aparece cuando alguna razón graficada sí tiene promedio capturado", () => {
    const html = render();
    expect(html).not.toContain("No hay promedios de industria capturados");
  });
});
