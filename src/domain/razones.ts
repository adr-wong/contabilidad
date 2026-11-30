/**
 * Módulo 5 — 13 razones financieras y semáforo (SPECS/03-razones-y-dupont.md §1–§3).
 *
 * Calcula las 13 razones para t y t−1 a partir del estado de resultados y del
 * balance general ya calculados, más los promedios de industria y los
 * parámetros (días del año y umbral del semáforo). No depende de nombres,
 * números ni posiciones de cuentas: solo de rubros y de las líneas ya
 * agregadas por los módulos 2 y 3.
 *
 * Reglas (spec 03):
 * - Saldos de fin de año (no promedios); ventas netas como numerador de toda
 *   rotación; CxC netas de estimación; días del año = parámetro.
 * - Si un denominador no es positivo (0 o negativo), la razón no está
 *   definida: es N/D (`valor === null`) con semáforo gris, nunca un cociente
 *   con el signo invertido.
 * - Si el promedio de industria está vacío, la razón se calcula igual y el
 *   semáforo muestra "sin referencia" (gris).
 *
 * Además expone, como **dato informativo** (spec 03 §2 nota S6; anexo D S6),
 * la razón rápida alternativa que también resta el rubro `AC-OTROS` (otros
 * activos circulantes de operación, p. ej. pagados por anticipado). No es una
 * razón más: no entra al semáforo ni altera ninguna de las 13.
 *
 * NO incluye Du Pont ni comentarios de interpretación (tareas siguientes).
 */

import { saldoDeRubro, type RubroCodigo, type SaldoPorAnio } from "./rubros";
import type { EstadoResultados } from "./estado-resultados";
import type { BalanceGeneral } from "./balance-general";

export type CategoriaRazon =
  | "Rentabilidad"
  | "Utilización de activos"
  | "Liquidez"
  | "Utilización de deudas";

/** "sube" = mejor si ↑; "baja" = mejor si ↓. */
export type Direccion = "sube" | "baja";

export type ColorSemaforo = "verde" | "amarillo" | "rojo" | "gris";

export type Tendencia = "mejora" | "empeora" | "sinCambio" | "sinDato";

export type CodigoRazon =
  | "margenUtilidad"
  | "roa"
  | "roe"
  | "rotacionCxc"
  | "periodoPromedioCobranza"
  | "rotacionInventario"
  | "rotacionActivosFijos"
  | "rotacionActivosTotales"
  | "razonCirculante"
  | "razonRapida"
  | "deudasActivos"
  | "interesGanado"
  | "coberturaCargosFijos";

/** Un promedio de industria por indicador (`valor` nulo = sin referencia). */
export interface PromedioIndustria {
  readonly indicador: string;
  readonly valor: number | null;
}

export interface ParametrosRazones {
  /** Días del año para el periodo promedio de cobranza (Altamira 360). */
  readonly diasAnio: number;
  /** Umbral del semáforo amarillo como fracción (0.1 = 10%). */
  readonly umbralAmarillo: number;
}

/** Valor y semáforo de una razón en un solo año. */
export interface RazonAnual {
  /**
   * Valor bruto sin redondear, o `null` si el denominador no es positivo (N/D).
   */
  readonly valor: number | null;
  readonly semaforo: ColorSemaforo;
}

export interface RazonCalculada {
  readonly codigo: CodigoRazon;
  readonly numero: number;
  readonly nombre: string;
  readonly categoria: CategoriaRazon;
  readonly mejorSi: Direccion;
  /** `true` para las razones expresadas como porcentaje (margen, ROA, ROE, D/A). */
  readonly esPorcentaje: boolean;
  readonly t1: RazonAnual;
  readonly t: RazonAnual;
  readonly tendencia: Tendencia;
  /** Variación relativa t−1 → t en la dirección "mejor si" (negativo = empeora); `null` si N/D. */
  readonly cambioFavorable: number | null;
  /**
   * Dato **informativo** (spec 03 §2 nota S6; anexo D S6): razón rápida
   * alternativa del año t.
   *
   * `(activos circulantes − inventarios − otros activos circulantes de
   * operación) ÷ pasivos circulantes`, con `null` (N/D) si los pasivos
   * circulantes no son positivos.
   *
   * Supuesto documentado: el catálogo define el rubro `AC-OTROS` como "otros
   * activos circulantes de operación (pagados por anticipado, etc.)"; esta
   * variante resta **ese rubro completo**, porque no hay en el catálogo un
   * rubro que separe exclusivamente a los pagos por anticipado.
   *
   * No es una razón más: no tiene número, no tiene categoría, no entra al
   * semáforo ni altera el valor, la tendencia o el cambio de ninguna de las
   * 13 razones. Se publica en cada razón para que el consumidor no dependa
   * de la posición de la fila.
   */
  readonly razonRapidaAlternativa: number | null;
  /** Equivalente de t−1 del dato informativo anterior (misma fórmula, mismo rubro). */
  readonly razonRapidaAlternativaT1: number | null;
}

export interface Razones {
  /** Las 13 razones en el orden del catálogo (1 a 13). */
  readonly razones: readonly RazonCalculada[];
  readonly porCodigo: Readonly<Record<CodigoRazon, RazonCalculada>>;
}

/** Partidas de un solo año que consumen las fórmulas. */
interface EntradasAnio {
  readonly utilidadNeta: number;
  readonly ventasNetas: number;
  readonly utilidadOperacion: number;
  readonly gastosIntereses: number;
  readonly arrendamientos: number;
  readonly cuentasPorCobrarNetas: number;
  readonly inventarios: number;
  readonly activosFijosNetos: number;
  readonly activosTotales: number;
  readonly activosCirculantes: number;
  readonly pasivosCirculantes: number;
  readonly pasivoTotal: number;
  readonly capitalContable: number;
  /** Otros activos circulantes de operación (`AC-OTROS`), positivos por naturaleza D. */
  readonly otrosActivosCirculantes: number;
}

/**
 * División con denominador **no positivo** → N/D (`null`) en vez de
 * Infinity/NaN o de un cociente con el signo invertido.
 *
 * Regla (spec 03 §2, nota de denominadores): un denominador 0 hace la razón
 * indefinida y un denominador negativo invierte el signo del cociente (p. ej.
 * utilidad neta negativa ÷ ventas netas negativas daría un margen "positivo"
 * con semáforo verde). En ambos casos la razón no está definida: se publica
 * N/D con semáforo gris, sin inventar un valor favorable.
 */
function div(numero: number, denominador: number): number | null {
  return denominador > 0 ? numero / denominador : null;
}

/**
 * Razón rápida alternativa (dato informativo, spec 03 §2 nota S6; anexo D S6).
 *
 * `(activos circulantes − inventarios − otros activos circulantes de operación)
 * ÷ pasivos circulantes`.
 *
 * Supuesto: el catálogo define `AC-OTROS` como "otros activos circulantes de
 * operación (pagados por anticipado, etc.)"; al no existir un rubro que
 * aísle solo los pagos por anticipado, la variante resta el rubro completo.
 * Con pasivos circulantes no positivos el resultado es N/D (`null`).
 */
function razonRapidaAlternativa(e: EntradasAnio): number | null {
  return div(
    e.activosCirculantes - e.inventarios - e.otrosActivosCirculantes,
    e.pasivosCirculantes,
  );
}

interface RazonDef {
  readonly codigo: CodigoRazon;
  readonly numero: number;
  readonly nombre: string;
  readonly categoria: CategoriaRazon;
  readonly mejorSi: Direccion;
  readonly esPorcentaje: boolean;
  readonly calcular: (e: EntradasAnio, diasAnio: number) => number | null;
}

const DEFINICIONES: readonly RazonDef[] = [
  { codigo: "margenUtilidad", numero: 1, nombre: "Margen de utilidad", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, calcular: (e) => div(e.utilidadNeta, e.ventasNetas) },
  { codigo: "roa", numero: 2, nombre: "ROA (rendimiento sobre activos)", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, calcular: (e) => div(e.utilidadNeta, e.activosTotales) },
  { codigo: "roe", numero: 3, nombre: "ROE (rendimiento sobre capital)", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, calcular: (e) => div(e.utilidadNeta, e.capitalContable) },
  { codigo: "rotacionCxc", numero: 4, nombre: "Rotación de cuentas por cobrar", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.ventasNetas, e.cuentasPorCobrarNetas) },
  { codigo: "periodoPromedioCobranza", numero: 5, nombre: "Periodo promedio de cobranza (días)", categoria: "Utilización de activos", mejorSi: "baja", esPorcentaje: false, calcular: (e, dias) => (e.ventasNetas > 0 ? (e.cuentasPorCobrarNetas * dias) / e.ventasNetas : null) },
  { codigo: "rotacionInventario", numero: 6, nombre: "Rotación del inventario", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.ventasNetas, e.inventarios) },
  { codigo: "rotacionActivosFijos", numero: 7, nombre: "Rotación de activos fijos", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.ventasNetas, e.activosFijosNetos) },
  { codigo: "rotacionActivosTotales", numero: 8, nombre: "Rotación de activos totales", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.ventasNetas, e.activosTotales) },
  { codigo: "razonCirculante", numero: 9, nombre: "Razón circulante", categoria: "Liquidez", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.activosCirculantes, e.pasivosCirculantes) },
  { codigo: "razonRapida", numero: 10, nombre: "Razón rápida (prueba del ácido)", categoria: "Liquidez", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.activosCirculantes - e.inventarios, e.pasivosCirculantes) },
  { codigo: "deudasActivos", numero: 11, nombre: "Deudas a activos totales", categoria: "Utilización de deudas", mejorSi: "baja", esPorcentaje: true, calcular: (e) => div(e.pasivoTotal, e.activosTotales) },
  { codigo: "interesGanado", numero: 12, nombre: "Rotación del interés ganado", categoria: "Utilización de deudas", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.utilidadOperacion, e.gastosIntereses) },
  { codigo: "coberturaCargosFijos", numero: 13, nombre: "Cobertura de cargos fijos", categoria: "Utilización de deudas", mejorSi: "sube", esPorcentaje: false, calcular: (e) => div(e.utilidadOperacion + e.arrendamientos, e.gastosIntereses + e.arrendamientos) },
];

/** Holgura para clasificar el límite d = −umbral como amarillo pese al error de punto flotante. */
const EPSILON = 1e-9;

/**
 * Color del semáforo contra la industria (spec 03 §3).
 *
 * `d = (razón − industria) ÷ industria` si "mejor si ↑", o
 * `d = (industria − razón) ÷ industria` si "mejor si ↓".
 * Verde si `d ≥ 0`; amarillo si `−umbral ≤ d < 0`; rojo si `d < −umbral`.
 * Gris cuando la razón es N/D o no hay promedio de industria (nulo o 0).
 */
export function calcularSemaforo(
  valor: number | null,
  industria: number | null,
  direccion: Direccion,
  umbral: number,
): ColorSemaforo {
  if (valor == null || industria == null || industria === 0) return "gris";
  const d =
    direccion === "sube" ? (valor - industria) / industria : (industria - valor) / industria;
  if (d >= 0) return "verde";
  return d >= -umbral - EPSILON ? "amarillo" : "rojo";
}

/** Tendencia t−1 → t en la dirección "mejor si". */
function calcularTendencia(t: number | null, t1: number | null, direccion: Direccion): Tendencia {
  if (t == null || t1 == null) return "sinDato";
  if (t === t1) return "sinCambio";
  const mejora = direccion === "sube" ? t > t1 : t < t1;
  return mejora ? "mejora" : "empeora";
}

/**
 * Variación relativa favorable t−1 → t (negativo = empeora).
 * "mejor si ↑": `(t − t1) ÷ t1`; "mejor si ↓": `(t1 − t) ÷ t`.
 */
function calcularCambioFavorable(t: number | null, t1: number | null, direccion: Direccion): number | null {
  if (t == null || t1 == null) return null;
  if (direccion === "sube") {
    return t1 === 0 ? null : (t - t1) / t1;
  }
  return t === 0 ? null : (t1 - t) / t;
}

/**
 * Las 13 razones (t y t−1), su semáforo contra la industria y su tendencia,
 * a partir de los saldos por rubro, el estado de resultados y el balance.
 *
 * @param porRubro resultado de `agregarPorRubro(...).porRubro` (se usa para los
 *   arrendamientos, `ER-ARREND`).
 * @param estadoResultados estado de resultados del mismo juego de datos.
 * @param balanceGeneral balance general del mismo juego de datos.
 * @param industria promedios de industria por indicador.
 * @param parametros días del año y umbral del semáforo.
 */
export function calcularRazones(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  estadoResultados: EstadoResultados,
  balanceGeneral: BalanceGeneral,
  industria: readonly PromedioIndustria[],
  parametros: ParametrosRazones,
): Razones {
  const arrendamientos = saldoDeRubro(porRubro, "ER-ARREND");
  const otrosActivosCirculantes = saldoDeRubro(porRubro, "AC-OTROS");
  const industriaPorIndicador = new Map(industria.map((i) => [i.indicador, i.valor]));

  const entradas = (anio: "t" | "t1"): EntradasAnio => {
    const er = estadoResultados[anio];
    const bg = balanceGeneral[anio];
    return {
      utilidadNeta: er.utilidadNeta,
      ventasNetas: er.ventasNetas,
      utilidadOperacion: er.utilidadOperacion,
      gastosIntereses: er.gastosIntereses,
      arrendamientos: arrendamientos[anio],
      cuentasPorCobrarNetas: bg.cuentasPorCobrarNetas,
      inventarios: bg.inventarios,
      activosFijosNetos: bg.activosFijosNetos,
      activosTotales: bg.totalActivos,
      activosCirculantes: bg.activosCirculantes,
      pasivosCirculantes: bg.pasivosCirculantes,
      pasivoTotal: bg.totalPasivos,
      capitalContable: bg.totalCapital,
      otrosActivosCirculantes: otrosActivosCirculantes[anio],
    };
  };

  const entradasT = entradas("t");
  const entradasT1 = entradas("t1");

  const razones = DEFINICIONES.map((def) => {
    const valorT = def.calcular(entradasT, parametros.diasAnio);
    const valorT1 = def.calcular(entradasT1, parametros.diasAnio);
    const industriaValor = industriaPorIndicador.get(def.codigo) ?? null;
    // Dato informativo S6 (razón rápida alternativa): se calcula en este
    // mismo bucle t/t−1 y se publica sin alterar valor, semáforo ni
    // tendencia de ninguna de las 13 razones.
    const alternativaT = razonRapidaAlternativa(entradasT);
    const alternativaT1 = razonRapidaAlternativa(entradasT1);

    return {
      codigo: def.codigo,
      numero: def.numero,
      nombre: def.nombre,
      categoria: def.categoria,
      mejorSi: def.mejorSi,
      esPorcentaje: def.esPorcentaje,
      t1: {
        valor: valorT1,
        semaforo: calcularSemaforo(valorT1, industriaValor, def.mejorSi, parametros.umbralAmarillo),
      },
      t: {
        valor: valorT,
        semaforo: calcularSemaforo(valorT, industriaValor, def.mejorSi, parametros.umbralAmarillo),
      },
      tendencia: calcularTendencia(valorT, valorT1, def.mejorSi),
      cambioFavorable: calcularCambioFavorable(valorT, valorT1, def.mejorSi),
      razonRapidaAlternativa: alternativaT,
      razonRapidaAlternativaT1: alternativaT1,
    };
  });

  const porCodigo = Object.fromEntries(razones.map((r) => [r.codigo, r])) as Record<
    CodigoRazon,
    RazonCalculada
  >;

  return { razones, porCodigo };
}
