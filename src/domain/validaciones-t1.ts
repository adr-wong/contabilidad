/**
 * VA-9 — Prueba de validación del año t−1 (SPECS/01-captura-y-mapeo.md §4).
 *
 * Compara las cifras **calculadas** del año t−1 (estado de resultados, balance
 * general y flujo de efectivo) contra las cifras **publicadas** del año t−1
 * (entrada opcional E7). Solo aplica cuando E7 tiene datos; en caso contrario
 * no emite ninguna alerta.
 *
 * Cada clave publicada se asigna explícitamente a una cifra ya calculada por
 * los módulos 2, 3 y 4; no se inventa ninguna fórmula. La comparación respeta
 * la precisión de publicación de cada cifra: montos al dólar (0 decimales) y
 * la utilidad por acción a 2 decimales.
 *
 * Una clave presente en E7 que no pertenece al catálogo explícito **no se
 * silencia**: se reporta en `clavesDesconocidas` y hace que la validación no
 * cumpla. La validación es pura y no bloqueante: nunca lanza excepciones.
 */

import type { EstadoResultados } from "./estado-resultados";
import type { BalanceGeneral } from "./balance-general";
import type { FlujoEfectivo } from "./flujo-efectivo";

/** Cifras publicadas del año t−1 (entrada E7): clave → monto publicado. */
export type CifrasPublicadasT1 = Readonly<Record<string, number>>;

/** Definición de una clave publicada: etiqueta, precisión y cómo extraer el calculado. */
interface DefinicionClavePublicada {
  readonly etiqueta: string;
  /** Decimales con los que se publica (y se compara) la cifra. */
  readonly decimales: number;
  readonly calcular: (contexto: ContextoCalculo) => number | null;
}

/** Resultados ya calculados de los que VA-9 extrae sus cifras de t−1. */
interface ContextoCalculo {
  readonly er: EstadoResultados;
  readonly balance: BalanceGeneral;
  readonly flujo: FlujoEfectivo;
}

/**
 * Catálogo explícito de claves publicadas del año t−1. Las claves coinciden con
 * las cifras de la prueba de validación oficial V-2024 (SPECS/07 §2): utilidad
 * neta, UPA, flujo de operación, inversión, financiamiento, variación neta de
 * efectivo, FEL y total de activos.
 */
export const CLAVES_PUBLICADAS_T1: Readonly<Record<string, DefinicionClavePublicada>> = {
  utilidadNeta: {
    etiqueta: "Utilidad neta",
    decimales: 0,
    calcular: ({ er }) => er.t1.utilidadNeta,
  },
  utilidadPorAccion: {
    etiqueta: "Utilidad por acción",
    decimales: 2,
    calcular: ({ er }) => er.t1.utilidadPorAccion,
  },
  flujoOperacion: {
    etiqueta: "Flujo neto de operación",
    decimales: 0,
    calcular: ({ flujo }) => flujo.t1.flujoOperacion,
  },
  flujoInversion: {
    etiqueta: "Flujo neto de inversión",
    decimales: 0,
    calcular: ({ flujo }) => flujo.t1.flujoInversion,
  },
  flujoFinanciamiento: {
    etiqueta: "Flujo neto de financiamiento",
    decimales: 0,
    calcular: ({ flujo }) => flujo.t1.flujoFinanciamiento,
  },
  variacionNetaEfectivo: {
    etiqueta: "Variación neta de efectivo",
    decimales: 0,
    calcular: ({ flujo }) => flujo.t1.variacionNetaEfectivo,
  },
  flujoEfectivoLibre: {
    etiqueta: "Flujo de efectivo libre",
    decimales: 0,
    calcular: ({ flujo }) => flujo.t1.flujoEfectivoLibre,
  },
  totalActivos: {
    etiqueta: "Total activos",
    decimales: 0,
    calcular: ({ balance }) => balance.t1.totalActivos,
  },
};

/** Una fila de la comparación: cifra calculada vs. publicada y su diferencia. */
export interface FilaVA9 {
  readonly clave: string;
  readonly etiqueta: string;
  /** Cifra calculada de t−1 redondeada a la precisión de publicación; `null` si no es calculable. */
  readonly calculado: number | null;
  /** Cifra publicada redondeada a la precisión de publicación. */
  readonly publicado: number;
  /** calculado − publicado (redondeado); `null` cuando no hay calculado. */
  readonly diferencia: number | null;
  readonly cumple: boolean;
}

export interface ResultadoVA9 {
  readonly id: "VA-9";
  readonly cumple: boolean;
  /** `false` cuando E7 está vacío o ausente: no aplica y no emite alerta. */
  readonly aplica: boolean;
  readonly filas: readonly FilaVA9[];
  /** Claves presentes en E7 que no están en el catálogo explícito (nunca se silencian). */
  readonly clavesDesconocidas: readonly string[];
  /** Cantidad de discrepancias: filas que no cumplen + claves desconocidas. */
  readonly numeroDiferencias: number;
}

/** Alerta no bloqueante de VA-9 (nivel rojo, igual que una cifra publicada que no cuadra). */
export interface AlertaVA9 {
  readonly id: "VA-9";
  readonly nivel: "alerta";
  readonly mensaje: string;
  /** Cantidad de cifras que no coinciden (filas + claves desconocidas). */
  readonly diferencia: number;
}

/** Tolerancia proporcional para absorber el residuo de punto flotante IEEE754. */
const TOLERANCIA_IMPORTES = 1e-12;

/** Redondea un importe a `decimales` cifras (precisión de publicación). */
function redondear(valor: number, decimales: number): number {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}

/** `true` si dos importes ya redondeados son iguales a efectos de conciliación. */
function importesIguales(a: number, b: number): boolean {
  const escala = Math.max(Math.abs(a), Math.abs(b), 1);
  return Math.abs(a - b) <= TOLERANCIA_IMPORTES * escala;
}

/** Compara una cifra calculada contra la publicada, redondeando ambas a la precisión dada. */
function comparar(
  calculado: number | null,
  publicado: number,
  decimales: number,
): Pick<FilaVA9, "calculado" | "publicado" | "diferencia" | "cumple"> {
  const publicadoRedondeado = redondear(publicado, decimales);
  if (calculado === null) {
    return { calculado: null, publicado: publicadoRedondeado, diferencia: null, cumple: false };
  }
  const calculadoRedondeado = redondear(calculado, decimales);
  const diferencia = calculadoRedondeado - publicadoRedondeado;
  return {
    calculado: calculadoRedondeado,
    publicado: publicadoRedondeado,
    diferencia,
    cumple: importesIguales(calculadoRedondeado, publicadoRedondeado),
  };
}

/**
 * VA-9 · compara las cifras t−1 calculadas contra las publicadas (solo si E7
 * tiene datos).
 *
 * @param publicadasT1 cifras publicadas del año t−1 (entrada E7); `null`,
 *   `undefined` o vacío ⇒ no aplica.
 * @param er estado de resultados del mismo juego de datos (usa t−1).
 * @param balance balance general ya calculado (usa t−1).
 * @param flujo flujo de efectivo ya calculado (usa t−1).
 */
export function validarVA9(
  publicadasT1: CifrasPublicadasT1 | null | undefined,
  er: EstadoResultados,
  balance: BalanceGeneral,
  flujo: FlujoEfectivo,
): ResultadoVA9 {
  const contexto: ContextoCalculo = { er, balance, flujo };
  const entradas = Object.entries(publicadasT1 ?? {});

  if (entradas.length === 0) {
    return { id: "VA-9", cumple: true, aplica: false, filas: [], clavesDesconocidas: [], numeroDiferencias: 0 };
  }

  const filas: FilaVA9[] = [];
  const clavesDesconocidas: string[] = [];

  for (const [clave, publicado] of entradas) {
    const definicion = CLAVES_PUBLICADAS_T1[clave];
    if (definicion === undefined) {
      clavesDesconocidas.push(clave);
      continue;
    }
    const fila = comparar(definicion.calcular(contexto), publicado, definicion.decimales);
    filas.push({ clave, etiqueta: definicion.etiqueta, ...fila });
  }

  const numeroDiferencias =
    filas.filter((fila) => !fila.cumple).length + clavesDesconocidas.length;

  return {
    id: "VA-9",
    cumple: numeroDiferencias === 0,
    aplica: true,
    filas,
    clavesDesconocidas,
    numeroDiferencias,
  };
}

/** Convierte el resultado de VA-9 en su alerta no bloqueante (o `null` si cumple o no aplica). */
export function alertaDeVA9(resultado: ResultadoVA9): AlertaVA9 | null {
  if (!resultado.aplica || resultado.cumple) return null;
  const total = resultado.filas.length + resultado.clavesDesconocidas.length;
  const detalle = [
    ...resultado.filas.filter((fila) => !fila.cumple).map((fila) => fila.etiqueta),
    ...resultado.clavesDesconocidas.map((clave) => `clave desconocida «${clave}»`),
  ].join(", ");
  return {
    id: "VA-9",
    nivel: "alerta",
    diferencia: resultado.numeroDiferencias,
    mensaje:
      `Prueba de validación t−1: ${resultado.numeroDiferencias} de ${total} cifras ` +
      `no coinciden (${detalle})`,
  };
}
