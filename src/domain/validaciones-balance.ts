/**
 * Validaciones de balance e ISR (SPECS/01-captura-y-mapeo.md §4).
 *
 * Complementa a `validaciones.ts` (VA-1, VA-6, VA-7, VA-8) con las
 * validaciones que dependen del estado de resultados y del balance general ya
 * calculados:
 *
 * - VA-2: Activos t = Pasivos + Capital t (después del cierre). Alerta roja
 *   con la diferencia, visible en todas las pantallas.
 * - VA-3: Activos t−1 = Pasivos + Capital t−1. Alerta.
 * - VA-4: Activos t−2 = Pasivos + Capital t−2. Alerta.
 * - VA-5: ISR calculado t (tasa × UAI, supuestos S2/S3) vs. suma del rubro
 *   `ER-ISR` de la balanza t. Aviso amarillo con la diferencia.
 *
 * Todas las funciones son puras y no bloqueantes: reciben los resultados ya
 * calculados de `balance-general.ts` y `estado-resultados.ts`, devuelven un
 * resultado descriptivo y nunca lanzan excepciones. Un balance descuadrado no
 * impide que el resto del aplicativo siga calculando (regla 3 de AGENTS.md).
 */

import { saldoDeRubro, type RubroCodigo, type SaldoPorAnio } from "./rubros";
import type { EstadoResultados } from "./estado-resultados";
import type { BalanceGeneral } from "./balance-general";

/** Severidad de una alerta de balance fallida (no existe "ok": solo se emite al fallar). */
export type NivelAlertaBalance = "aviso" | "alerta";

/** Alerta no bloqueante derivada de una validación de balance que no cumple. */
export interface AlertaBalance {
  readonly id: string;
  readonly nivel: NivelAlertaBalance;
  readonly mensaje: string;
  /** Diferencia monetaria: activos − pasivos y capital (VA-2/3/4) o ISR (VA-5). */
  readonly diferencia: number;
}

/** Datos comunes a VA-2, VA-3 y VA-4 (cuadre de un año del balance). */
interface ResultadoCuadre {
  readonly cumple: boolean;
  readonly totalActivos: number;
  readonly totalPasivosYCapital: number;
  /** totalActivos − totalPasivosYCapital; 0 con el año cuadrado. */
  readonly diferencia: number;
}

export interface ResultadoVA2 extends ResultadoCuadre {
  readonly id: "VA-2";
}

export interface ResultadoVA3 extends ResultadoCuadre {
  readonly id: "VA-3";
}

export interface ResultadoVA4 extends ResultadoCuadre {
  readonly id: "VA-4";
}

export interface ResultadoVA5 {
  readonly id: "VA-5";
  readonly cumple: boolean;
  /** ISR calculado = tasa × UAI (del estado de resultados, supuestos S2/S3). */
  readonly isrCalculado: number;
  /** Suma del rubro `ER-ISR` de la balanza del año t. */
  readonly isrBalanza: number;
  /** isrCalculado − isrBalanza; 0 cuando concilian. */
  readonly diferencia: number;
}

export type ResultadoValidacionBalance =
  | ResultadoVA2
  | ResultadoVA3
  | ResultadoVA4
  | ResultadoVA5;

/**
 * Tolerancia proporcional para comparar importes con residuo de punto flotante
 * IEEE754. 1e-12 (una billonésima) absorbe el error de redondeo al sumar
 * decenas de cuentas (≈ n × 2.2e-16), pero es lo bastante pequeña para no
 * ocultar una diferencia real de un centavo (0.01) hasta magnitudes de decenas
 * de miles de millones de dólares.
 */
const TOLERANCIA_IMPORTES = 1e-12;

/**
 * `true` si dos importes son iguales a efectos de conciliación: su diferencia
 * absoluta es ≤ `TOLERANCIA_IMPORTES` × máx(1, |a|, |b|).
 */
function importesIguales(a: number, b: number): boolean {
  const escala = Math.max(Math.abs(a), Math.abs(b), 1);
  return Math.abs(a - b) <= TOLERANCIA_IMPORTES * escala;
}

/** Evalúa el cuadre activos vs. pasivos + capital de un año, sin decidir el id. */
function evaluarCuadre(totalActivos: number, totalPasivosYCapital: number): ResultadoCuadre {
  return {
    cumple: importesIguales(totalActivos, totalPasivosYCapital),
    totalActivos,
    totalPasivosYCapital,
    diferencia: totalActivos - totalPasivosYCapital,
  };
}

/** VA-2 · Activos t = Pasivos + Capital t (después del cierre). */
export function validarVA2(balance: BalanceGeneral): ResultadoVA2 {
  const r = evaluarCuadre(balance.t.totalActivos, balance.t.totalPasivosYCapital);
  return { id: "VA-2", ...r };
}

/** VA-3 · Activos t−1 = Pasivos + Capital t−1. */
export function validarVA3(balance: BalanceGeneral): ResultadoVA3 {
  const r = evaluarCuadre(balance.t1.totalActivos, balance.t1.totalPasivosYCapital);
  return { id: "VA-3", ...r };
}

/** VA-4 · Activos t−2 = Pasivos + Capital t−2. */
export function validarVA4(balance: BalanceGeneral): ResultadoVA4 {
  const r = evaluarCuadre(balance.t2.totalActivos, balance.t2.totalPasivosYCapital);
  return { id: "VA-4", ...r };
}

/** VA-5 · ISR calculado t (tasa × UAI) vs. suma del rubro `ER-ISR` de la balanza. */
export function validarVA5(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  estadoResultados: EstadoResultados,
): ResultadoVA5 {
  const isrCalculado = estadoResultados.t.isr;
  const isrBalanza = saldoDeRubro(porRubro, "ER-ISR").t;
  return {
    id: "VA-5",
    cumple: importesIguales(isrCalculado, isrBalanza),
    isrCalculado,
    isrBalanza,
    diferencia: isrCalculado - isrBalanza,
  };
}

/** Nombre legible del año al que se refiere cada validación de cuadre. */
const ANIO_SEGUN_VALIDACION: Readonly<Record<"VA-2" | "VA-3" | "VA-4", string>> = {
  "VA-2": "t",
  "VA-3": "t−1",
  "VA-4": "t−2",
};

/** Convierte un resultado de validación de balance en su alerta no bloqueante (o `null` si cumple). */
export function alertaDeBalance(
  resultado: ResultadoValidacionBalance,
): AlertaBalance | null {
  switch (resultado.id) {
    case "VA-2":
    case "VA-3":
    case "VA-4":
      return resultado.cumple
        ? null
        : {
            id: resultado.id,
            nivel: "alerta",
            diferencia: resultado.diferencia,
            mensaje:
              `Balance descuadrado (${ANIO_SEGUN_VALIDACION[resultado.id]}): ` +
              `activos ${resultado.totalActivos} ≠ pasivos + capital ` +
              `${resultado.totalPasivosYCapital} (diferencia ${resultado.diferencia})`,
          };
    case "VA-5":
      return resultado.cumple
        ? null
        : {
            id: resultado.id,
            nivel: "aviso",
            diferencia: resultado.diferencia,
            mensaje:
              `El ISR calculado (${resultado.isrCalculado}) no coincide con el ` +
              `rubro ER-ISR de la balanza (${resultado.isrBalanza}): ` +
              `diferencia ${resultado.diferencia}`,
          };
  }
}

/** Recolecta las alertas no bloqueantes de una lista de resultados, descartando las que cumplen. */
export function alertasBalance(
  resultados: readonly ResultadoValidacionBalance[],
): readonly AlertaBalance[] {
  const recolectadas: AlertaBalance[] = [];
  for (const resultado of resultados) {
    const alerta = alertaDeBalance(resultado);
    if (alerta !== null) recolectadas.push(alerta);
  }
  return recolectadas;
}

/**
 * Valida el balance completo en un solo paso, en el orden VA-2 → VA-3 → VA-4 → VA-5.
 *
 * @param porRubro resultado de `agregarPorRubro(...).porRubro` (para VA-5).
 * @param estadoResultados estado de resultados del mismo juego de datos (para VA-5).
 * @param balance balance general ya calculado (para VA-2/VA-3/VA-4).
 */
export function validarBalanceGeneral(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  estadoResultados: EstadoResultados,
  balance: BalanceGeneral,
): readonly ResultadoValidacionBalance[] {
  return [
    validarVA2(balance),
    validarVA3(balance),
    validarVA4(balance),
    validarVA5(porRubro, estadoResultados),
  ];
}
