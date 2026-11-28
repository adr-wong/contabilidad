/**
 * Consultas de lectura de la API (Fase 4).
 *
 * Leen siempre de SQLite con SQL parametrizado (sin caché) y reutilizan el
 * motor financiero puro de `src/domain`. No crean servidores ni efectos
 * secundarios al importarse: solo exponen funciones que reciben una conexión.
 */

import type { openDatabase } from "../db/database";
import { leerLineaBase } from "../db/linea-base-repository";
import { parametrosSchema, type ParametrosInput } from "./contratos";
import {
  agregarPorRubro,
  type CuentaSaldos,
} from "../domain/rubros";
import {
  calcularEstadoResultados,
  type EstadoResultados,
} from "../domain/estado-resultados";
import {
  calcularBalanceGeneral,
  conciliarUtilidadesRetenidas,
  type BalanceGeneral,
  type ConciliacionUtilidadesRetenidas,
} from "../domain/balance-general";
import {
  calcularFlujoEfectivo,
  type FlujoEfectivo,
} from "../domain/flujo-efectivo";
import {
  calcularRazones,
  type Razones,
} from "../domain/razones";
import { calcularDuPont, type DuPont } from "../domain/dupont";
import {
  calcularAnalisisHorizontalVertical,
  type AnalisisHorizontalVertical,
} from "../domain/horizontal-vertical";
import {
  calcularIndicadoresComplementarios,
  type IndicadoresComplementarios,
} from "../domain/indicadores-complementarios";
import {
  generarComentarios,
  type AnalisisCategorias,
} from "../domain/comentarios";
import {
  alertas,
  validarVA1,
  validarVA6,
  validarVA7,
  validarVA8,
  type Alerta,
  type ResultadoValidacion,
} from "../domain/validaciones";
import {
  alertasBalance,
  validarVA2,
  validarVA3,
  validarVA4,
  validarVA5,
  type AlertaBalance,
  type ResultadoValidacionBalance,
} from "../domain/validaciones-balance";
import {
  alertaDeVA9,
  validarVA9,
  type AlertaVA9,
  type ResultadoVA9,
} from "../domain/validaciones-t1";
import {
  compararConLineaBase,
  type ComparacionLineaBase,
  type SnapshotLineaBase,
} from "../domain/comparador-linea-base";

/** Conexión completa devuelta por `openDatabase` (SQLite + Drizzle). */
export type Conexion = ReturnType<typeof openDatabase>;

/** Empresa tal como se lee de SQLite. */
export interface EmpresaLeida {
  readonly id: number;
  readonly nombre: string;
  readonly anioT: number;
}

/** Cuenta tal como se lee de SQLite, con su id real. */
export interface CuentaLeida extends CuentaSaldos {
  readonly id: number;
  readonly empresaId: number;
  readonly nombre: string;
  readonly rubro: string | null;
  readonly debeT: number;
  readonly haberT: number;
  readonly saldoT1: number;
  readonly saldoT2: number;
}

/** Producto tal como se lee de SQLite, con su id real. */
export interface ProductoLeido {
  readonly id: number;
  readonly empresaId: number;
  readonly nombre: string;
  readonly unidadesT: number;
  readonly precioT: number;
}

/**
 * Parámetros normalizados por `parametrosSchema`. Cuando la fila existe se
 * conserva su id real; cuando falta se usa `parametrosSchema.parse({})`, que no
 * tiene id porque no hay registro persistido.
 */
export type ParametrosLeidos = ParametrosInput & { readonly id?: number };

/** Promedio de industria tal como se lee de SQLite. */
export interface IndustriaLeida {
  readonly id: number;
  readonly empresaId: number;
  readonly indicador: string;
  readonly valor: number | null;
}

/** Datos crudos de una empresa (E1–E7). */
export interface DatosEmpresaLeidos {
  readonly empresa: EmpresaLeida;
  readonly cuentas: readonly CuentaLeida[];
  readonly productos: readonly ProductoLeido[];
  readonly parametros: ParametrosLeidos;
  readonly industria: readonly IndustriaLeida[];
}

/** Alerta no bloqueante de cualquier validación VA-1…VA-9. */
export type AlertaEmpresa = Alerta | AlertaBalance | AlertaVA9;

/** Validación del módulo 1, del balance o de la prueba t−1. */
export type ValidacionEmpresa =
  | ResultadoValidacion
  | ResultadoValidacionBalance
  | ResultadoVA9;

/** Resultado financiero completo de una empresa, calculado en el momento. */
export interface ResultadoEmpresa {
  readonly empresa: EmpresaLeida;
  readonly estadoResultados: EstadoResultados;
  readonly balanceGeneral: BalanceGeneral;
  readonly conciliacionUtilidades: ConciliacionUtilidadesRetenidas;
  readonly flujoEfectivo: FlujoEfectivo;
  readonly razones: Razones;
  readonly dupont: DuPont;
  readonly horizontalVertical: AnalisisHorizontalVertical;
  readonly indicadores: IndicadoresComplementarios;
  readonly comentarios: AnalisisCategorias;
  readonly validaciones: readonly ValidacionEmpresa[];
  /** VA-1…VA-9 en orden; las validaciones que cumplen no generan alerta. */
  readonly alertas: readonly AlertaEmpresa[];
  readonly sinClasificar: readonly CuentaSaldos[];
  readonly lineaBase: SnapshotLineaBase | null;
  /** `null` si la empresa no tiene una línea base fijada explícitamente. */
  readonly comparacion: ComparacionLineaBase | null;
}

interface ParametrosFila {
  readonly id: number;
  readonly tasaIsr: number | null;
  readonly diasAnio: number | null;
  readonly accionesT: number | null;
  readonly accionesT1: number | null;
  readonly valorNominal: number | null;
  readonly precioMercado: number | null;
  readonly umbralAmarillo: number | null;
  readonly cifrasPublicadasT1: string | null;
}

/** Convierte el JSON persistido de E7 en el objeto que espera el contrato. */
function leerCifrasPublicadas(valor: string | null): unknown {
  if (valor === null) return null;
  try {
    return JSON.parse(valor) as unknown;
  } catch {
    throw new Error("Los parámetros contienen cifras publicadas inválidas");
  }
}

/** `true` solo para ids enteros positivos representables con seguridad. */
function idValido(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

/**
 * Lee de SQLite la empresa y sus datos E1–E7. Devuelve `null` si el id no
 * corresponde a una empresa existente. Los ids son siempre los reales de la
 * base; si no hay fila de parámetros se usa `parametrosSchema.parse({})`.
 */
export function leerDatosEmpresa(
  conexion: Conexion,
  id: number,
): DatosEmpresaLeidos | null {
  if (!idValido(id)) return null;
  const { sqlite } = conexion;

  const empresa = sqlite
    .query<EmpresaLeida, [number]>(
      "SELECT id, nombre, anio_t AS anioT FROM empresas WHERE id = ?",
    )
    .get(id);
  if (!empresa) return null;

  const cuentas = sqlite
    .query<CuentaLeida, [number]>(
      `SELECT id, empresa_id AS empresaId, nombre, rubro,
              debe_t AS debeT, haber_t AS haberT,
              saldo_t1 AS saldoT1, saldo_t2 AS saldoT2
         FROM cuentas
        WHERE empresa_id = ?
        ORDER BY id`,
    )
    .all(id);

  const productos = sqlite
    .query<ProductoLeido, [number]>(
      `SELECT id, empresa_id AS empresaId, nombre,
              unidades_t AS unidadesT, precio_t AS precioT
         FROM productos
        WHERE empresa_id = ?
        ORDER BY id`,
    )
    .all(id);

  const parametrosFila = sqlite
    .query<ParametrosFila, [number]>(
      `SELECT id, tasa_isr AS tasaIsr, dias_anio AS diasAnio,
              acciones_t AS accionesT, acciones_t1 AS accionesT1,
              valor_nominal AS valorNominal, precio_mercado AS precioMercado,
              umbral_amarillo AS umbralAmarillo,
              cifras_publicadas_t1 AS cifrasPublicadasT1
         FROM parametros
        WHERE empresa_id = ?`,
    )
    .get(id);

  let parametros: ParametrosLeidos;
  if (!parametrosFila) {
    parametros = parametrosSchema.parse({});
  } else {
    const { id: parametrosId, cifrasPublicadasT1, ...resto } = parametrosFila;
    const normalizados = parametrosSchema.parse({
      ...resto,
      cifrasPublicadasT1: leerCifrasPublicadas(cifrasPublicadasT1),
    });
    parametros = { ...normalizados, id: parametrosId };
  }

  const industria = sqlite
    .query<IndustriaLeida, [number]>(
      "SELECT id, empresa_id AS empresaId, indicador, valor FROM industria WHERE empresa_id = ? ORDER BY id",
    )
    .all(id);

  return { empresa, cuentas, productos, parametros, industria };
}

/** Recolecta las alertas VA-1…VA-9 en el orden de las validaciones. */
function recolectarAlertas(
  validaciones: readonly ValidacionEmpresa[],
): readonly AlertaEmpresa[] {
  const porValidacion = new Map<string, AlertaEmpresa>();

  const resultadosBase = validaciones.filter(
    (v): v is ResultadoValidacion =>
      v.id === "VA-1" || v.id === "VA-6" || v.id === "VA-7" || v.id === "VA-8",
  );
  for (const alerta of alertas(resultadosBase)) porValidacion.set(alerta.id, alerta);

  const resultadosBalance = validaciones.filter(
    (v): v is ResultadoValidacionBalance =>
      v.id === "VA-2" || v.id === "VA-3" || v.id === "VA-4" || v.id === "VA-5",
  );
  for (const alerta of alertasBalance(resultadosBalance)) {
    porValidacion.set(alerta.id, alerta);
  }

  const resultadoT1 = validaciones.find((v): v is ResultadoVA9 => v.id === "VA-9");
  if (resultadoT1) {
    const alerta = alertaDeVA9(resultadoT1);
    if (alerta) porValidacion.set(alerta.id, alerta);
  }

  return validaciones.flatMap((validacion) => {
    const alerta = porValidacion.get(validacion.id);
    return alerta ? [alerta] : [];
  });
}

/**
 * Calcula el resultado financiero completo de una empresa a partir del SELECT
 * actual. Devuelve `null` si la empresa no existe. La línea base solo se lee;
 * nunca se captura de forma implícita (`comparacion === null` si no existe).
 */
export function calcularEmpresa(
  conexion: Conexion,
  id: number,
): ResultadoEmpresa | null {
  const datos = leerDatosEmpresa(conexion, id);
  if (!datos) return null;

  const { empresa, cuentas, productos, parametros, industria } = datos;
  const { porRubro, sinClasificar } = agregarPorRubro(cuentas);

  const estadoResultados = calcularEstadoResultados(porRubro, {
    tasaIsr: parametros.tasaIsr,
    accionesT: parametros.accionesT,
    accionesT1: parametros.accionesT1,
  });
  const balanceGeneral = calcularBalanceGeneral(porRubro, estadoResultados);
  const conciliacionUtilidades = conciliarUtilidadesRetenidas(porRubro, estadoResultados);
  const flujoEfectivo = calcularFlujoEfectivo(porRubro, estadoResultados);

  // Sin parámetro capturado no se inventa un año de 360 días ni un umbral:
  // 0 deja el semáforo sin margen amarillo y los días sin uso.
  const diasAnio = parametros.diasAnio ?? 0;
  const umbral = parametros.umbralAmarillo ?? 0;

  const razones = calcularRazones(porRubro, estadoResultados, balanceGeneral, industria, {
    diasAnio,
    umbralAmarillo: umbral,
  });
  const dupont = calcularDuPont(razones);
  const horizontalVertical = calcularAnalisisHorizontalVertical(
    cuentas,
    estadoResultados,
    balanceGeneral,
    { umbral },
  );

  const indicadores = calcularIndicadoresComplementarios({
    porRubro,
    estadoResultados,
    balanceGeneral,
    flujoEfectivo,
    razones,
    dupont,
    parametros: {
      tasaIsr: parametros.tasaIsr ?? 0,
      diasAnio,
      accionesT: parametros.accionesT,
      accionesT1: parametros.accionesT1,
      precioMercado: parametros.precioMercado,
    },
    productos: productos.map((producto) => ({
      nombre: producto.nombre,
      unidades: producto.unidadesT,
      precio: producto.precioT,
    })),
    industria,
  });

  const comentarios = generarComentarios(razones, empresa.nombre);

  const va1 = validarVA1(cuentas);
  const va2 = validarVA2(balanceGeneral);
  const va3 = validarVA3(balanceGeneral);
  const va4 = validarVA4(balanceGeneral);
  const va5 = validarVA5(porRubro, estadoResultados);
  const va6 = validarVA6(productos, cuentas);
  const va7 = validarVA7(cuentas);
  const va8 = validarVA8(cuentas);
  const va9 = validarVA9(parametros.cifrasPublicadasT1, estadoResultados, balanceGeneral, flujoEfectivo);

  const validaciones: readonly ValidacionEmpresa[] = [
    va1,
    va2,
    va3,
    va4,
    va5,
    va6,
    va7,
    va8,
    va9,
  ];
  const alertasEmpresa = recolectarAlertas(validaciones);

  const lineaBase = leerLineaBase(conexion.sqlite, id);
  const comparacion =
    lineaBase === null
      ? null
      : compararConLineaBase(lineaBase, {
          estadoResultados,
          razones,
          flujoEfectivo,
          balanceGeneral,
        });

  return {
    empresa,
    estadoResultados,
    balanceGeneral,
    conciliacionUtilidades,
    flujoEfectivo,
    razones,
    dupont,
    horizontalVertical,
    indicadores,
    comentarios,
    validaciones,
    alertas: alertasEmpresa,
    sinClasificar,
    lineaBase,
    comparacion,
  };
}
