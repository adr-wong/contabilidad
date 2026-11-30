/**
 * Oráculo Anexo A — secciones A.4, A.5 y A.6 (razones, Du Pont e indicadores).
 *
 * Los valores esperados son constantes literales tomadas de
 * `specs/anexo-A-valores-referencia.md` (Altamira 2024 y 2025), no derivadas
 * del motor. Se comparan redondeando el resultado del motor a la precisión
 * publicada (2 decimales salvo donde el anexo publica 4 en Du Pont), sin
 * tolerancias amplias.
 *
 * Año t = 2025; año t−1 = 2024.
 */

import { describe, expect, test } from "bun:test";
import { altamiraFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import {
  calcularEstadoResultados,
  type ParametrosEstadoResultados,
} from "../src/domain/estado-resultados";
import { calcularBalanceGeneral } from "../src/domain/balance-general";
import { calcularFlujoEfectivo } from "../src/domain/flujo-efectivo";
import {
  calcularRazones,
  type CategoriaRazon,
  type CodigoRazon,
  type ColorSemaforo,
  type Direccion,
  type ParametrosRazones,
  type PromedioIndustria,
} from "../src/domain/razones";
import { calcularDuPont, type DuPont } from "../src/domain/dupont";
import {
  calcularIndicadoresComplementarios,
  type IndicadoresComplementarios,
  type Producto,
} from "../src/domain/indicadores-complementarios";

// ---------------------------------------------------------------------------
// Pipeline del motor con el fixture Altamira (mismas APIs que producción)
// ---------------------------------------------------------------------------

const parametrosEr: ParametrosEstadoResultados = {
  tasaIsr: altamiraFixture.parametros.tasaIsr,
  accionesT: altamiraFixture.parametros.accionesT,
  accionesT1: altamiraFixture.parametros.accionesT1,
};

const parametrosRazones: ParametrosRazones = {
  diasAnio: altamiraFixture.parametros.diasAnio,
  umbralAmarillo: altamiraFixture.parametros.umbralAmarillo,
};

const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
const estadoResultados = calcularEstadoResultados(porRubro, parametrosEr);
const balanceGeneral = calcularBalanceGeneral(porRubro, estadoResultados);
const flujoEfectivo = calcularFlujoEfectivo(porRubro, estadoResultados);
const razones = calcularRazones(
  porRubro,
  estadoResultados,
  balanceGeneral,
  altamiraFixture.industria,
  parametrosRazones,
);
const dupont: DuPont = calcularDuPont(razones);

const productos: Producto[] = altamiraFixture.productos.map((p) => ({
  nombre: p.nombre,
  unidades: p.unidadesT,
  precio: p.precioT,
}));

const indicadores: IndicadoresComplementarios = calcularIndicadoresComplementarios({
  porRubro,
  estadoResultados,
  balanceGeneral,
  flujoEfectivo,
  razones,
  dupont,
  parametros: {
    tasaIsr: altamiraFixture.parametros.tasaIsr,
    diasAnio: altamiraFixture.parametros.diasAnio,
    accionesT: altamiraFixture.parametros.accionesT,
    accionesT1: altamiraFixture.parametros.accionesT1,
    precioMercado: altamiraFixture.parametros.precioMercado,
  },
  productos,
  industria: altamiraFixture.industria,
});

// ---------------------------------------------------------------------------
// Helpers de comparación exacta contra precisión publicada
// ---------------------------------------------------------------------------

/** Redondea un número a los decimales publicados (falla si es N/D). */
function redondear(actual: number | null, decimales: number, etiqueta: string): number {
  if (actual === null) throw new Error(`${etiqueta}: el motor devolvió N/D (null)`);
  return Number(actual.toFixed(decimales));
}

/** Compara una fracción del motor con un porcentaje publicado a 2 decimales. */
function expectPct(actual: number | null, esperadoPct: number, etiqueta: string): void {
  if (actual === null) throw new Error(`${etiqueta}: porcentaje inesperadamente N/D (null)`);
  expect(redondear(actual * 100, 2, etiqueta), etiqueta).toBe(esperadoPct);
}

/** Compara un número del motor a la precisión publicada. */
function expectNum(
  actual: number | null,
  esperado: number,
  decimales: number,
  etiqueta: string,
): void {
  expect(redondear(actual, decimales, etiqueta), etiqueta).toBe(esperado);
}

function num(actual: number | null, etiqueta: string): number {
  if (actual === null) throw new Error(`${etiqueta}: valor inesperadamente N/D (null)`);
  return actual;
}

// ---------------------------------------------------------------------------
// A.4 — 13 razones, industria, semáforo y cambio favorable
// ---------------------------------------------------------------------------

interface FilaRazon {
  readonly numero: number;
  readonly codigo: CodigoRazon;
  readonly nombre: string;
  readonly categoria: CategoriaRazon;
  readonly mejorSi: Direccion;
  readonly esPorcentaje: boolean;
  readonly industria: number;
  /** Valor publicado (si es porcentaje, ya expresado en %). */
  readonly v2024: number;
  readonly v2025: number;
  readonly sem2024: ColorSemaforo;
  readonly sem2025: ColorSemaforo;
  /** Cambio favorable publicado en % (2 decimales). */
  readonly cambioPct: number;
}

const FILAS_A4: readonly FilaRazon[] = [
  { numero: 1, codigo: "margenUtilidad", nombre: "Margen de utilidad", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, industria: 0.045, v2024: 5.34, v2025: 2.24, sem2024: "verde", sem2025: "rojo", cambioPct: -58.1 },
  { numero: 2, codigo: "roa", nombre: "ROA", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, industria: 0.055, v2024: 6.56, v2025: 2.68, sem2024: "verde", sem2025: "rojo", cambioPct: -59.22 },
  { numero: 3, codigo: "roe", nombre: "ROE", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, industria: 0.115, v2024: 13.57, v2025: 5.95, sem2024: "verde", sem2025: "rojo", cambioPct: -56.13 },
  { numero: 4, codigo: "rotacionCxc", nombre: "Rotación de CxC", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, industria: 8, v2024: 8.34, v2025: 7.19, sem2024: "verde", sem2025: "rojo", cambioPct: -13.8 },
  { numero: 5, codigo: "periodoPromedioCobranza", nombre: "Periodo promedio de cobranza (días)", categoria: "Utilización de activos", mejorSi: "baja", esPorcentaje: false, industria: 45, v2024: 43.16, v2025: 50.07, sem2024: "verde", sem2025: "rojo", cambioPct: -13.8 },
  { numero: 6, codigo: "rotacionInventario", nombre: "Rotación del inventario", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, industria: 7, v2024: 7.42, v2025: 6.47, sem2024: "verde", sem2025: "amarillo", cambioPct: -12.91 },
  { numero: 7, codigo: "rotacionActivosFijos", nombre: "Rotación de activos fijos", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, industria: 2.4, v2024: 2.3, v2025: 2.26, sem2024: "amarillo", sem2025: "amarillo", cambioPct: -1.77 },
  { numero: 8, codigo: "rotacionActivosTotales", nombre: "Rotación de activos totales", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, industria: 1.25, v2024: 1.23, v2025: 1.19, sem2024: "amarillo", sem2025: "amarillo", cambioPct: -2.68 },
  { numero: 9, codigo: "razonCirculante", nombre: "Razón circulante", categoria: "Liquidez", mejorSi: "sube", esPorcentaje: false, industria: 1.9, v2024: 1.8, v2025: 1.69, sem2024: "amarillo", sem2025: "rojo", cambioPct: -5.87 },
  { numero: 10, codigo: "razonRapida", nombre: "Razón rápida", categoria: "Liquidez", mejorSi: "sube", esPorcentaje: false, industria: 1.1, v2024: 1.06, v2025: 0.93, sem2024: "amarillo", sem2025: "rojo", cambioPct: -11.88 },
  { numero: 11, codigo: "deudasActivos", nombre: "Deudas a activos totales", categoria: "Utilización de deudas", mejorSi: "baja", esPorcentaje: true, industria: 0.5, v2024: 51.67, v2025: 55.07, sem2024: "amarillo", sem2025: "rojo", cambioPct: -6.18 },
  { numero: 12, codigo: "interesGanado", nombre: "Rotación del interés ganado", categoria: "Utilización de deudas", mejorSi: "sube", esPorcentaje: false, industria: 4.5, v2024: 4.75, v2025: 2.42, sem2024: "verde", sem2025: "rojo", cambioPct: -48.99 },
  { numero: 13, codigo: "coberturaCargosFijos", nombre: "Cobertura de cargos fijos", categoria: "Utilización de deudas", mejorSi: "sube", esPorcentaje: false, industria: 3, v2024: 3, v2025: 1.82, sem2024: "verde", sem2025: "rojo", cambioPct: -39.28 },
];

describe("A.4 Razones financieras y semáforo (Altamira 2024/2025)", () => {
  test("el catálogo del motor coincide con los 13 rubros publicados", () => {
    expect(razones.razones).toHaveLength(13);
    expect(razones.razones.map((r) => r.numero)).toEqual(FILAS_A4.map((f) => f.numero));
    expect(razones.razones.map((r) => r.codigo)).toEqual(FILAS_A4.map((f) => f.codigo));
  });

  test("promedios de industria de entrada coinciden con A.4", () => {
    const publicado = new Map<string, number>(FILAS_A4.map((f) => [f.codigo, f.industria]));
    const enFixture = new Map<string, number | null>(
      altamiraFixture.industria.map((i) => [i.indicador, i.valor]),
    );
    for (const fila of FILAS_A4) {
      expect(enFixture.get(fila.codigo), `${fila.codigo} industria`).toBe(
        publicado.get(fila.codigo),
      );
    }
    expect(altamiraFixture.industria).toHaveLength(13);
  });

  for (const fila of FILAS_A4) {
    test(`#${fila.numero} ${fila.nombre}: valores, semáforo y cambio favorable`, () => {
      const r = razones.porCodigo[fila.codigo];

      expect(r.numero).toBe(fila.numero);
      expect(r.categoria).toBe(fila.categoria);
      expect(r.mejorSi).toBe(fila.mejorSi);
      expect(r.esPorcentaje).toBe(fila.esPorcentaje);

      if (fila.esPorcentaje) {
        expectPct(r.t1.valor, fila.v2024, `${fila.codigo} 2024`);
        expectPct(r.t.valor, fila.v2025, `${fila.codigo} 2025`);
      } else {
        expectNum(r.t1.valor, fila.v2024, 2, `${fila.codigo} 2024`);
        expectNum(r.t.valor, fila.v2025, 2, `${fila.codigo} 2025`);
      }

      expect(r.t1.semaforo, `${fila.codigo} semáforo 2024`).toBe(fila.sem2024);
      expect(r.t.semaforo, `${fila.codigo} semáforo 2025`).toBe(fila.sem2025);
      expectPct(r.cambioFavorable, fila.cambioPct, `${fila.codigo} cambio favorable`);
    });
  }

  test("promedio del cambio favorable por categoría (2 decimales publicados)", () => {
    const publicado: Record<CategoriaRazon, number> = {
      Rentabilidad: -57.82,
      "Utilización de activos": -8.99,
      Liquidez: -8.87,
      "Utilización de deudas": -31.48,
    };

    for (const [categoria, esperado] of Object.entries(publicado) as [
      CategoriaRazon,
      number,
    ][]) {
      const filas = razones.razones.filter((r) => r.categoria === categoria);
      expect(filas.length, `${categoria}: cantidad de razones`).toBeGreaterThan(0);

      const cambios = filas.map((r) => num(r.cambioFavorable, `${r.codigo} cambio`));
      const promedio = cambios.reduce((a, b) => a + b, 0) / cambios.length;
      // No hay API de promedio por categoría en el motor: se agrega aquí desde
      // los 13 cambioFavorable ya calculados y se compara al valor publicado.
      expect(redondear(promedio * 100, 2, `promedio ${categoria}`), categoria).toBe(esperado);
    }
  });

  test("razón rápida alternativa (excluye inventarios y pagados por anticipado): 1.02 / 0.89", () => {
    // El anexo la publica solo como informativa y el motor no la expone; se
    // compone aquí con las líneas del balance calculado.
    const rapidaAlternativa = (anio: "t" | "t1"): number => {
      const b = balanceGeneral[anio];
      return (
        (b.activosCirculantes - b.inventarios - b.otrosActivosCirculantes) /
        b.pasivosCirculantes
      );
    };
    expectNum(rapidaAlternativa("t1"), 1.02, 2, "rápida alternativa 2024");
    expectNum(rapidaAlternativa("t"), 0.89, 2, "rápida alternativa 2025");
  });
});

// ---------------------------------------------------------------------------
// A.5 — Du Pont
// ---------------------------------------------------------------------------

describe("A.5 Du Pont (Altamira 2024/2025)", () => {
  test("componentes: margen, rotación, ROA, multiplicador y ROE", () => {
    // Margen y ROA/ROE se publican en %; la rotación y el multiplicador a 4 decimales.
    expectPct(dupont.t1.margen, 5.34, "margen 2024");
    expectPct(dupont.t.margen, 2.24, "margen 2025");

    expectNum(dupont.t1.rotacionActivos, 1.2276, 4, "rotación 2024");
    expectNum(dupont.t.rotacionActivos, 1.1947, 4, "rotación 2025");

    expectPct(dupont.t1.roa, 6.56, "ROA 2024");
    expectPct(dupont.t.roa, 2.68, "ROA 2025");

    expectNum(dupont.t1.multiplicador, 2.0689, 4, "multiplicador 2024");
    expectNum(dupont.t.multiplicador, 2.2257, 4, "multiplicador 2025");

    expectPct(dupont.t1.roe, 13.57, "ROE 2024");
    expectPct(dupont.t.roe, 5.95, "ROE 2025");
  });

  test("control: el ROE de Du Pont iguala al ROE directo (razón 3)", () => {
    expect(dupont.t1.coincide).toBe(true);
    expect(dupont.t.coincide).toBe(true);
    expect(redondear(dupont.t1.roe, 10, "ROE Du Pont 2024")).toBe(
      redondear(dupont.t1.roeDirecto, 10, "ROE directo 2024"),
    );
    expect(redondear(dupont.t.roe, 10, "ROE Du Pont 2025")).toBe(
      redondear(dupont.t.roeDirecto, 10, "ROE directo 2025"),
    );
  });

  test("descomposición secuencial en p.p. de ROE y % de la variación", () => {
    const { f } = indicadores;

    // Efectos en puntos porcentuales de ROE (publicados a 2 decimales).
    expectPct(f.efectoMargen, -7.89, "efecto margen (p.p.)");
    expectPct(f.efectoRotacion, -0.15, "efecto rotación (p.p.)");
    expectPct(f.efectoEndeudamiento, 0.42, "efecto endeudamiento (p.p.)");
    expectPct(f.deltaRoe, -7.62, "ΔROE (p.p.)");
    expectPct(f.deltaRoeDirecto, -7.62, "ΔROE directo (p.p.)");

    // Aporte relativo al ΔROE (publicado a 1 decimal).
    expect(redondear(num(f.porcentajeMargen, "porcentaje margen") * 100, 1, "% margen"), "% margen").toBe(103.5);
    expect(redondear(num(f.porcentajeRotacion, "porcentaje rotación") * 100, 1, "% rotación"), "% rotación").toBe(2.0);
    expect(redondear(num(f.porcentajeEndeudamiento, "porcentaje endeudamiento") * 100, 1, "% endeudamiento"), "% endeudamiento").toBe(-5.5);

    expect(f.coincide).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// A.6 — Indicadores complementarios (incisos a–g)
// ---------------------------------------------------------------------------

describe("A.6 Indicadores complementarios (Altamira 2025 y 2024)", () => {
  test("a. gasto no en efectivo, escudo fiscal y utilidades/flujo sin esos gastos", () => {
    expect(indicadores.a.gastoNoEfectivo).toBe(426_000); // dep. 382,000 + amort. 44,000
    expect(indicadores.a.escudoFiscal).toBe(106_500); // × 25%
    expect(indicadores.a.utilidadNetaSinGastos).toBe(528_000);
    expect(indicadores.a.flujoOperacionSinGastos).toBe(88_000);
  });

  test("b. intereses y arrendamientos antes y después de ISR", () => {
    expect(indicadores.b.intereses.antes).toBe(214_000);
    expect(indicadores.b.intereses.despues).toBe(160_500);
    expect(indicadores.b.arrendamientos.antes).toBe(156_000);
    expect(indicadores.b.arrendamientos.despues).toBe(117_000);
    expect(indicadores.b.total.antes).toBe(370_000);
    expect(indicadores.b.total.despues).toBe(277_500);
  });

  test("c. valor en libros, UPA, DPA y P/U", () => {
    // Valor en libros por acción publicado a 2 decimales: 16.88 / 17.51.
    expectNum(indicadores.c.t1.valorEnLibrosPorAccion, 16.88, 2, "valor libros 2024");
    expectNum(indicadores.c.t.valorEnLibrosPorAccion, 17.51, 2, "valor libros 2025");

    // UPA publicada a 2 decimales: 2.29 / 1.04.
    expectNum(indicadores.c.t1.utilidadPorAccion, 2.29, 2, "UPA 2024");
    expectNum(indicadores.c.t.utilidadPorAccion, 1.04, 2, "UPA 2025");

    // Dividendo por acción publicado con 3 decimales: 0.915 / 0.415.
    expectNum(indicadores.c.t1.dividendoPorAccion, 0.915, 3, "DPA 2024");
    expectNum(indicadores.c.t.dividendoPorAccion, 0.415, 3, "DPA 2025");

    // P/U N/D sin precio de mercado (dato de entrada).
    expect(indicadores.c.t1.precioUtilidad).toBeNull();
    expect(indicadores.c.t.precioUtilidad).toBeNull();
  });

  test("d. conciliación de ventas por producto", () => {
    const { d } = indicadores;
    expect(d.hayProductos).toBe(true);
    expect(d.productos).toHaveLength(2);

    // Garrafones 1,160,000 × 4.50 = 5,220,000 (54.72%).
    expect(d.productos[0]!.ventas).toBe(5_220_000);
    expectPct(d.productos[0]!.participacion, 54.72, "participación Garrafones");

    // Cubetas 480,000 × 9.00 = 4,320,000 (45.28%).
    expect(d.productos[1]!.ventas).toBe(4_320_000);
    expectPct(d.productos[1]!.participacion, 45.28, "participación Cubetas");

    // Suma vs. ventas brutas de la balanza: 9,540,000 = 9,540,000 (diferencia 0).
    expect(d.totalVentas).toBe(9_540_000);
    expect(d.ventasBrutas).toBe(9_540_000);
    expect(d.diferencia).toBe(0);
  });

  test("e. flujo de operación − utilidad neta y top 3 de capital de trabajo", () => {
    // 2024: 734,250 − 458,250 = 276,000.
    expect(indicadores.e.t1.diferencia).toBe(276_000);
    // 2025: 194,500 − 208,500 = −14,000.
    expect(indicadores.e.t.diferencia).toBe(-14_000);

    expect(indicadores.e.t.top3CapitalTrabajo.map((p) => [p.concepto, p.valor])).toEqual([
      ["Inventarios", -285_000],
      ["Cuentas por cobrar", -267_000],
      ["Cuentas por pagar", 125_000],
    ]);
    expect(indicadores.e.t1.top3CapitalTrabajo.map((p) => [p.concepto, p.valor])).toEqual([
      ["Inventarios", -85_000],
      ["Cuentas por cobrar", -77_000],
      ["Cuentas por pagar", 45_000],
    ]);
  });

  test("g. ventas diarias, PPC y efectivo inmovilizado por la política de crédito", () => {
    expectNum(indicadores.g.ventasDiarias, 25_863.89, 2, "ventas diarias 2025");
    expectNum(indicadores.g.ppcReal, 50.07, 2, "PPC 2025");
    expect(indicadores.g.ppcIndustria).toBe(45);
    expect(indicadores.g.estado).toBe("calculado");
    // (50.07 − 45) × ventas diarias = 131,125.
    expect(indicadores.g.efectivoInmovilizado).toBe(131_125);
  });
});
