/**
 * Catálogo fijo de rubros y funciones puras de agregación de saldos.
 *
 * Único elemento "fijo" del aplicativo (SPECS/01-captura-y-mapeo.md §3):
 * define cómo se agrupan las cuentas para armar los estados financieros.
 * Ninguna función de este módulo depende del nombre, número o posición de
 * una cuenta; solo del rubro asignado y de su naturaleza contable.
 */

const DEFINICIONES = [
  // [código, estado, naturaleza, esResta, descripción]
  ["ER-VENTAS", "ER", "A", false, "Ventas brutas / ingresos de operación"],
  ["ER-DEVOL", "ER", "D", true, "Devoluciones, rebajas y descuentos"],
  ["ER-COSTO", "ER", "D", false, "Costo de ventas (materiales, MOD, CIF o mercancías)"],
  ["ER-GOP", "ER", "D", false, "Gastos de operación en efectivo"],
  ["ER-ARREND", "ER", "D", false, "Arrendamientos"],
  ["ER-DEP", "ER", "D", false, "Gasto por depreciación"],
  ["ER-AMORT", "ER", "D", false, "Gasto por amortización"],
  ["ER-INGFIN", "ER", "A", false, "Ingresos financieros / otros ingresos no operativos"],
  ["ER-INTERES", "ER", "D", false, "Gastos por intereses"],
  ["ER-NOOP", "ER", "D", false, "Pérdidas extraordinarias / otros gastos no operativos"],
  ["ER-ISR", "ER", "D", false, "ISR del periodo según la balanza"],
  ["AC-CAJA", "BG", "D", false, "Caja y bancos"],
  ["AC-VALNEG", "BG", "D", false, "Valores negociables"],
  ["AC-CXC", "BG", "D", false, "Cuentas por cobrar comerciales (brutas)"],
  ["AC-ESTIM", "BG", "A", true, "Estimación para incobrables"],
  ["AC-INV", "BG", "D", false, "Inventarios (una o varias cuentas)"],
  ["AC-OTROS", "BG", "D", false, "Otros activos circulantes de operación"],
  ["AF-BRUTO", "BG", "D", false, "Propiedad, planta y equipo al costo"],
  ["AF-DEPACUM", "BG", "A", true, "Depreciación acumulada"],
  ["OA-INTANG", "BG", "D", false, "Intangibles al costo"],
  ["OA-AMORTACUM", "BG", "A", true, "Amortización acumulada"],
  ["OA-INVLP", "BG", "D", false, "Inversiones a largo plazo"],
  ["OA-OTROS", "BG", "D", false, "Otros activos no circulantes"],
  ["PC-CXP", "BG", "A", false, "Cuentas por pagar a proveedores"],
  ["PC-GASTACUM", "BG", "A", false, "Gastos acumulados por pagar"],
  ["PC-ISR", "BG", "A", false, "ISR por pagar"],
  ["PC-OTROS", "BG", "A", false, "Otros pasivos circulantes de operación"],
  ["PC-DOCS", "BG", "A", false, "Documentos / préstamos bancarios a corto plazo"],
  ["PC-PORCLP", "BG", "A", false, "Porción corriente de la deuda a largo plazo"],
  ["PC-DIVPAGAR", "BG", "A", false, "Dividendos por pagar"],
  ["PLP-DEUDA", "BG", "A", false, "Deuda a largo plazo (préstamos, bonos, hipotecas)"],
  ["PLP-OTROS", "BG", "A", false, "Otros pasivos a largo plazo"],
  ["CAP-SOCIAL", "BG", "A", false, "Capital común, preferente, pagado en exceso"],
  ["CAP-UR", "BG", "A", false, "Utilidades retenidas"],
  ["CAP-DIVDEC", "CIERRE", "D", false, "Dividendos decretados del año"],
] as const;

export type RubroCodigo = (typeof DEFINICIONES)[number][0];
export type Estado = (typeof DEFINICIONES)[number][1];
export type Naturaleza = (typeof DEFINICIONES)[number][2];

export interface RubroDef {
  readonly codigo: RubroCodigo;
  readonly estado: Estado;
  readonly naturaleza: Naturaleza;
  readonly esResta: boolean;
  readonly descripcion: string;
}

export const CATALOGO_RUBROS: readonly RubroDef[] = DEFINICIONES.map(
  ([codigo, estado, naturaleza, esResta, descripcion]) => ({ codigo, estado, naturaleza, esResta, descripcion }),
);

export const RUBRO_CODIGOS: readonly RubroCodigo[] = CATALOGO_RUBROS.map(({ codigo }) => codigo);

const RUBRO_POR_CODIGO = Object.fromEntries(
  CATALOGO_RUBROS.map((def) => [def.codigo, def]),
) as Readonly<Record<RubroCodigo, RubroDef>>;

/** Cuenta con los importes mínimos que consume la agregación (estructura existente, sin empresa). */
export interface CuentaSaldos {
  readonly nombre?: string;
  readonly rubro: string | null | undefined;
  readonly debeT: number;
  readonly haberT: number;
  readonly saldoT1: number;
  readonly saldoT2: number;
}

export interface SaldoPorAnio {
  readonly t: number;
  readonly t1: number;
  readonly t2: number;
}

export interface ResultadoAgregacion {
  /** Saldos por rubro; solo incluye los rubros con al menos una cuenta clasificada. */
  readonly porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>;
  /** Cuentas sin rubro (nulo/vacío) o con un código ajeno al catálogo. */
  readonly sinClasificar: readonly CuentaSaldos[];
}

/** `true` si el código pertenece al catálogo fijo de rubros. */
export function esRubroValido(codigo: string | null | undefined): codigo is RubroCodigo {
  return typeof codigo === "string" && Object.hasOwn(RUBRO_POR_CODIGO, codigo);
}

/** Saldo con signo del año t según la naturaleza del rubro (debe − haber si D, haber − debe si A). */
export function saldoAnioT(rubro: RubroCodigo, debeT: number, haberT: number): number {
  const { naturaleza } = RUBRO_POR_CODIGO[rubro];
  return naturaleza === "D" ? debeT - haberT : haberT - debeT;
}

/** Saldo agregado de un rubro, o cero en los tres años si no aparece en el agregado. */
export function saldoDeRubro(
  porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>>,
  codigo: RubroCodigo,
): SaldoPorAnio {
  return porRubro[codigo] ?? { t: 0, t1: 0, t2: 0 };
}

/**
 * Agrupa los saldos de t/t−1/t−2 por rubro.
 *
 * - Año t: saldo con signo por naturaleza (`debe − haber` o `haber − debe`).
 * - Años t−1 y t−2: el saldo almacenado se usa tal cual (positivo según la
 *   naturaleza del rubro; los rubros de resta no se niegan aquí).
 * - Cuentas sin rubro, con rubro vacío o con un código inválido se excluyen del
 *   agregado y se devuelven en `sinClasificar` para poder reportarlas (VA-7).
 */
export function agregarPorRubro(cuentas: readonly CuentaSaldos[]): ResultadoAgregacion {
  const porRubro: Partial<Record<RubroCodigo, SaldoPorAnio>> = {};
  const sinClasificar: CuentaSaldos[] = [];

  for (const cuenta of cuentas) {
    if (!esRubroValido(cuenta.rubro)) {
      sinClasificar.push(cuenta);
      continue;
    }
    const { naturaleza } = RUBRO_POR_CODIGO[cuenta.rubro];
    const saldo = naturaleza === "D" ? cuenta.debeT - cuenta.haberT : cuenta.haberT - cuenta.debeT;

    const previo = porRubro[cuenta.rubro] ?? { t: 0, t1: 0, t2: 0 };
    porRubro[cuenta.rubro] = {
      t: previo.t + saldo,
      t1: previo.t1 + cuenta.saldoT1,
      t2: previo.t2 + cuenta.saldoT2,
    };
  }

  return { porRubro, sinClasificar };
}
