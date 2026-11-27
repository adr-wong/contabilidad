/**
 * Validaciones independientes del Módulo 1 (SPECS/01-captura-y-mapeo.md §4)
 * y alertas no bloqueantes.
 *
 * Todas las funciones son puras: reciben los datos de entrada y devuelven un
 * resultado descriptivo, sin lanzar excepciones y sin bloquear el resto del
 * aplicativo. Un resultado en rojo no impide que los estados y gráficos se
 * calculen y muestren (regla 3 de AGENTS.md).
 *
 * - VA-1: Σ debe = Σ haber de la balanza t (alerta roja con la diferencia).
 * - VA-6: Σ ventas por producto = ventas brutas t, solo si hay productos
 *   (aviso amarillo con la diferencia).
 * - VA-7: toda cuenta con importe tiene rubro válido del catálogo (alerta
 *   roja "cuenta sin clasificar" con su nombre).
 * - VA-8: rubros mínimos presentes `ER-VENTAS`, `AC-CAJA`, `CAP-UR` (alerta).
 */

import {
  agregarPorRubro,
  saldoDeRubro,
  type CuentaSaldos,
  type RubroCodigo,
} from "./rubros";

/** Severidad de una validación fallida (o ausencia de alerta). */
export type NivelAlerta = "ok" | "aviso" | "alerta";

/** Ventas por producto: fila mínima de la tabla E4. */
export interface ProductoVentas {
  readonly nombre?: string;
  readonly unidadesT: number;
  readonly precioT: number;
}

/** Rubros cuya presencia es obligatoria (VA-8). */
export const RUBROS_OBLIGATORIOS: readonly RubroCodigo[] = [
  "ER-VENTAS",
  "AC-CAJA",
  "CAP-UR",
];

export interface ResultadoVA1 {
  readonly id: "VA-1";
  readonly cumple: boolean;
  readonly totalDebe: number;
  readonly totalHaber: number;
  /** totalDebe − totalHaber; 0 cuando la balanza está cuadrada. */
  readonly diferencia: number;
}

export interface ResultadoVA6 {
  readonly id: "VA-6";
  readonly cumple: boolean;
  /** `false` cuando la tabla de productos está vacía: no aplica y no avisa. */
  readonly aplica: boolean;
  readonly ventasProducto: number;
  readonly ventasBrutasT: number;
  /** ventasProducto − ventasBrutasT; 0 cuando concilian o no aplica. */
  readonly diferencia: number;
}

export interface ResultadoVA7 {
  readonly id: "VA-7";
  readonly cumple: boolean;
  /** Cuentas con importe y sin rubro válido; su importe se excluye del cálculo. */
  readonly sinClasificar: readonly CuentaSaldos[];
}

export interface ResultadoVA8 {
  readonly id: "VA-8";
  readonly cumple: boolean;
  /** Rubros obligatorios que no tienen ninguna cuenta clasificada. */
  readonly faltantes: readonly RubroCodigo[];
}

export type ResultadoValidacion =
  | ResultadoVA1
  | ResultadoVA6
  | ResultadoVA7
  | ResultadoVA8;

/** Alerta no bloqueante derivada de una validación que no cumple. */
export interface Alerta {
  readonly id: string;
  readonly nivel: Exclude<NivelAlerta, "ok">;
  readonly mensaje: string;
  /** Diferencia monetaria (VA-1/VA-6) o cantidad de elementos (VA-7/VA-8). */
  readonly diferencia: number;
}

/**
 * Tolerancia proporcional para comparar importes con residuo de punto flotante
 * IEEE754. 1e-12 (una billonésima) absorbe el error de redondeo al sumar
 * decenas de cuentas o productos (≈ n × 2.2e-16), pero es lo bastante pequeña
 * para no ocultar una diferencia real de un centavo (0.01) hasta magnitudes de
 * decenas de miles de millones de dólares.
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

/** `true` si la cuenta tiene algún importe distinto de cero en alguno de sus años. */
function cuentaTieneImporte(cuenta: CuentaSaldos): boolean {
  return (
    cuenta.debeT !== 0 ||
    cuenta.haberT !== 0 ||
    cuenta.saldoT1 !== 0 ||
    cuenta.saldoT2 !== 0
  );
}

/** VA-1 · Σ debe = Σ haber de la balanza del año t. */
export function validarVA1(cuentas: readonly CuentaSaldos[]): ResultadoVA1 {
  let totalDebe = 0;
  let totalHaber = 0;
  for (const cuenta of cuentas) {
    totalDebe += cuenta.debeT;
    totalHaber += cuenta.haberT;
  }
  const diferencia = totalDebe - totalHaber;
  return {
    id: "VA-1",
    cumple: importesIguales(totalDebe, totalHaber),
    totalDebe,
    totalHaber,
    diferencia,
  };
}

/** VA-6 · Σ (unidades × precio) de productos = ventas brutas t (rubro ER-VENTAS). */
export function validarVA6(
  productos: readonly ProductoVentas[],
  cuentas: readonly CuentaSaldos[],
): ResultadoVA6 {
  const { porRubro } = agregarPorRubro(cuentas);
  const ventasBrutasT = saldoDeRubro(porRubro, "ER-VENTAS").t;

  if (productos.length === 0) {
    return {
      id: "VA-6",
      cumple: true,
      aplica: false,
      ventasProducto: 0,
      ventasBrutasT,
      diferencia: 0,
    };
  }

  let ventasProducto = 0;
  for (const producto of productos) {
    ventasProducto += producto.unidadesT * producto.precioT;
  }
  const diferencia = ventasProducto - ventasBrutasT;
  return {
    id: "VA-6",
    cumple: importesIguales(ventasProducto, ventasBrutasT),
    aplica: true,
    ventasProducto,
    ventasBrutasT,
    diferencia,
  };
}

/** VA-7 · toda cuenta con importe debe tener un rubro válido del catálogo. */
export function validarVA7(cuentas: readonly CuentaSaldos[]): ResultadoVA7 {
  const { sinClasificar } = agregarPorRubro(cuentas);
  const conImporte = sinClasificar.filter(cuentaTieneImporte);
  return {
    id: "VA-7",
    cumple: conImporte.length === 0,
    sinClasificar: conImporte,
  };
}

/** VA-8 · los rubros mínimos obligatorios deben estar presentes. */
export function validarVA8(cuentas: readonly CuentaSaldos[]): ResultadoVA8 {
  const { porRubro } = agregarPorRubro(cuentas);
  const faltantes = RUBROS_OBLIGATORIOS.filter((codigo) => !(codigo in porRubro));
  return { id: "VA-8", cumple: faltantes.length === 0, faltantes };
}

/** Convierte un resultado de validación en su alerta no bloqueante (o `null` si cumple). */
export function alertaDe(resultado: ResultadoValidacion): Alerta | null {
  switch (resultado.id) {
    case "VA-1":
      return resultado.cumple
        ? null
        : {
            id: resultado.id,
            nivel: "alerta",
            diferencia: resultado.diferencia,
            mensaje: `Balanza descuadrada: Σ debe − Σ haber = ${resultado.diferencia}`,
          };
    case "VA-6":
      return resultado.cumple
        ? null
        : {
            id: resultado.id,
            nivel: "aviso",
            diferencia: resultado.diferencia,
            mensaje:
              `Las ventas por producto (${resultado.ventasProducto}) ` +
              `no concilian con las ventas brutas (${resultado.ventasBrutasT}): ` +
              `diferencia ${resultado.diferencia}`,
          };
    case "VA-7":
      return resultado.cumple
        ? null
        : {
            id: resultado.id,
            nivel: "alerta",
            diferencia: resultado.sinClasificar.length,
            mensaje: `Cuentas sin clasificar: ${nombresDe(resultado.sinClasificar)}`,
          };
    case "VA-8":
      return resultado.cumple
        ? null
        : {
            id: resultado.id,
            nivel: "alerta",
            diferencia: resultado.faltantes.length,
            mensaje: `Faltan rubros obligatorios: ${resultado.faltantes.join(", ")}`,
          };
  }
}

/** Nombres legibles de las cuentas, con respaldo para las que no tienen nombre. */
function nombresDe(cuentas: readonly CuentaSaldos[]): string {
  return cuentas.map((c) => c.nombre?.trim() || "(sin nombre)").join(", ");
}

/** Recolecta las alertas no bloqueantes de una lista de resultados, descartando las que cumplen. */
export function alertas(
  resultados: readonly ResultadoValidacion[],
): readonly Alerta[] {
  const recolectadas: Alerta[] = [];
  for (const resultado of resultados) {
    const alerta = alertaDe(resultado);
    if (alerta !== null) recolectadas.push(alerta);
  }
  return recolectadas;
}

/** `true` si al menos una validación produce alerta roja (nivel `alerta`). */
export function hayAlertaRoja(
  resultados: readonly ResultadoValidacion[],
): boolean {
  return resultados.some((r) => {
    const alerta = alertaDe(r);
    return alerta !== null && alerta.nivel === "alerta";
  });
}
