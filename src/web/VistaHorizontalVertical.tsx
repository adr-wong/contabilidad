/**
 * Pantalla 5.6 — Análisis horizontal y vertical con gráficos (módulo 6).
 *
 * Reglas de presentación (spec 04 y prompt de diseño §5.6):
 *
 * - La **única fuente de los números de las tablas y de los gráficos de
 *   estructura y de variaciones** es `resultado.horizontalVertical`: cada fila
 *   trae `valorT`, `valorT1`, `horizontal` (absoluta, porcentual, resaltada) y
 *   `vertical` (%, % y diferencia en puntos). La vista publica esos valores
 *   tal cual: **no recalcula porcentajes propios** salvo el residual y las
 *   sumas de control, derivados de partidas del DTO; tampoco recalcula
 *   ninguna variación ni ningún punto porcentual, ni siquiera cuando los
 *   importes y las variaciones del DTO no cuadren entre sí.
 * - El **gráfico de razones** es la excepción: usa `resultado.razones` (las 13
 *   razones calculadas por el backend) y los promedios de industria del mismo
 *   snapshot (`datos.industria`, E5). Tampoco recalcula razones ni promedios.
 * - Los `null` del backend se muestran como N/D (nunca como cero).
 * - El resaltado es el que asignó el motor (`horizontal.resaltada`) y se
 *   comunica también con texto, no solo con color.
 * - Dos pestañas: estado de resultados y balance general. Cambian la tabla;
 *   los cuatro gráficos son comunes a las dos.
 * - Los cuatro gráficos se derivan **solo** del DTO:
 *   1. estructura del estado de resultados (barras apiladas al 100 % sobre
 *      ventas netas);
 *   2. estructura del balance general (barras apiladas al 100 % sobre el
 *      activo total);
 *   3. razones t−1 / t / industria (barras agrupadas);
 *   4. top 10 de variaciones porcentuales (barras horizontales).
 *   Cuando falta la industria o el denominador, el gráfico lo refleja como
 *   vacío o N/D: nunca inventa cifras.
 * - El residual de la estructura del estado de resultados tiene origen
 *   conocido: pérdidas extraordinarias menos ingresos financieros (los ingresos
 *   financieros restan). No se acota a cero, de modo que es negativo cuando los
 *   ingresos financieros superan a las pérdidas extraordinarias; con los datos
 *   del DTO las barras cierran en 100 %.
 * - La estructura del balance no se normaliza: cuando el balance descuadra, la
 *   diferencia entre el lado de pasivos y capital y el 100 % del activo total
 *   es el descuadre, y así se publica y se explica.
 * - Cada gráfico lleva título, descripción textual equivalente y sus valores
 *   en una tabla, de modo que la información no dependa del lienzo SVG.
 * - Un descuadre o una validación fallida nunca bloquea la pantalla: la vista
 *   no consulta las validaciones y muestra siempre los números disponibles.
 * - Sin resultado se muestra un estado vacío honesto, nunca una tabla de
 *   ceros.
 * - El aviso de instantánea anterior mantiene visibles los números y ofrece el
 *   reintento global de lecturas cuando existe.
 * - Sin recursos externos: los gráficos se dibujan con Recharts (ya bundled)
 *   y los colores son una paleta local.
 */

import { useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DatosEmpresaLeidos, IndustriaLeida, ResultadoEmpresa } from "../api/consultas";
import type { FilaAnalisis } from "../domain/horizontal-vertical";
import type { RazonCalculada } from "../domain/razones";
import { formatearUsd } from "./EstadoBalance";
import { formatearRazon } from "./TablaRazones";
import { industriaDelSnapshot } from "./VistaRazones";

/* ------------------------------------------------------------------ */
/* Formateadores                                                       */
/* ------------------------------------------------------------------ */

const formatoDosDecimales = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
});

/**
 * Formatea una fracción como porcentaje con dos decimales.
 *
 * `0.4199` → "41.99 %"; los valores ausentes o no finitos son "N/D". La
 * convención de signo (guion simple, igual que `formatearRazon`) se mantiene
 * para que todas las cifras de la aplicación se lean igual.
 *
 * Los residuales casi nulos y negativos (entre −0.005 % y 0) se muestran como
 * "0.00 %" y no como "-0.00 %": la magnitud real sigue visible en la
 * descripción del gráfico, que publica los dos componentes del residual
 * (pérdidas extraordinarias e ingresos financieros).
 */
export function formatearPorcentaje(valor: number | null | undefined): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  const porcentaje = valor * 100;
  if (porcentaje === 0) return "0.00%";
  if (porcentaje < 0 && Math.abs(porcentaje) < 0.005) return "0.00%";
  return `${formatoDosDecimales.format(porcentaje)}%`;
}

/**
 * Formatea el valor de un tooltip de serie, que ya viene en escala de
 * porcentaje (multiplicado por 100), con dos decimales.
 *
 * `41.990000000000006` → "41.99%"; los valores ausentes son "N/D".
 */
export function formatearTooltipPorcentaje(valor: number | null | undefined): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  return formatearPorcentaje(valor / 100);
}

/**
 * Formatea el valor de un tooltip del gráfico de razones.
 *
 * Las razones expresadas como porcentaje llegan ya multiplicadas por 100 (se
 * formatean como porcentaje con dos decimales); las expresadas como múltiplo
 * o número de días se formatean como número con dos decimales. Los valores
 * ausentes son "N/D".
 */
export function formatearTooltipRazon(
  valor: number | null | undefined,
  esPorcentaje: boolean,
): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  return esPorcentaje
    ? formatearPorcentaje(valor / 100)
    : formatearRazon(valor, false);
}

/**
 * Formatea una diferencia en puntos porcentuales con dos decimales.
 *
 * `0.0199` → "1.99 p.p."; los valores ausentes son "N/D".
 */
export function formatearPuntosPorcentuales(valor: number | null | undefined): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  return `${formatoDosDecimales.format(valor * 100)} p.p.`;
}

/** Convierte una fracción del DTO en número de porcentaje para los ejes. */
function aPorcentaje(valor: number | null): number | null {
  return valor === null ? null : valor * 100;
}

/* ------------------------------------------------------------------ */
/* Derivaciones puras a partir del DTO                                 */
/* ------------------------------------------------------------------ */

/** Busca la fila del DTO con la clave lógica indicada. */
function filaPorClave(filas: readonly FilaAnalisis[], clave: string): FilaAnalisis | null {
  return filas.find((fila) => fila.clave === clave) ?? null;
}

/** Una barra de la estructura del estado de resultados (fracciones del DTO). */
export interface LineaEstructuraResultados {
  /** Etiqueta del período: el año del DTO ("2031"). */
  readonly periodo: string;
  readonly anio: number;
  readonly costoVentas: number | null;
  readonly gastosOperacion: number | null;
  readonly gastosIntereses: number | null;
  readonly isr: number | null;
  readonly utilidadNeta: number | null;
  /** % vertical de pérdidas extraordinarias (fila `perdidasExtraordinarias`). */
  readonly perdidasExtraordinarias: number | null;
  /** % vertical de ingresos financieros (fila `ingresosFinancieros`). */
  readonly ingresosFinancieros: number | null;
  /**
   * Residual con origen conocido: pérdidas extraordinarias menos ingresos
   * financieros (los ingresos financieros restan). **No se acota a cero**: es
   * negativo cuando los ingresos financieros superan a las pérdidas
   * extraordinarias. Es `null` si el DTO no trae alguna de las dos partidas.
   */
  readonly residual: number | null;
}

function lineaEstructuraResultados(
  filas: readonly FilaAnalisis[],
  anio: number,
  columna: "t" | "t1",
): LineaEstructuraResultados {
  const valor = (clave: string): number | null => {
    const fila = filaPorClave(filas, clave);
    return fila ? fila.vertical[columna] : null;
  };
  const costoVentas = valor("costoVentas");
  const gastosOperacion = valor("gastosOperacion");
  const gastosIntereses = valor("gastosIntereses");
  const isr = valor("isr");
  const utilidadNeta = valor("utilidadNeta");
  const perdidasExtraordinarias = valor("perdidasExtraordinarias");
  const ingresosFinancieros = valor("ingresosFinancieros");
  // El residual es la partida que falta para cerrar el 100 % y tiene origen
  // identificable en el DTO: pérdidas extraordinarias menos ingresos
  // financieros. No se acota a cero para no esconder un residual negativo.
  const residual =
    perdidasExtraordinarias !== null && ingresosFinancieros !== null
      ? perdidasExtraordinarias - ingresosFinancieros
      : null;
  return {
    periodo: String(anio),
    anio,
    costoVentas,
    gastosOperacion,
    gastosIntereses,
    isr,
    utilidadNeta,
    perdidasExtraordinarias,
    ingresosFinancieros,
    residual,
  };
}

/**
 * Estructura del estado de resultados: participación de cada partida sobre las
 * ventas netas de cada año, tal como la calculó el análisis vertical del
 * backend. Devuelve una línea por año (t y t−1).
 */
export function estructuraEstadoResultados(
  filas: readonly FilaAnalisis[],
  anioT: number,
  anioT1: number,
): LineaEstructuraResultados[] {
  return [
    lineaEstructuraResultados(filas, anioT, "t"),
    lineaEstructuraResultados(filas, anioT1, "t1"),
  ];
}

/**
 * Descripción textual del gráfico de estructura del estado de resultados.
 *
 * Explica el origen del residual (pérdidas extraordinarias menos ingresos
 * financieros) y publica sus dos componentes por año, de modo que el residual
 * sea auditable y no un número sin respaldo.
 */
export function descripcionEstructuraResultados(
  lineas: readonly LineaEstructuraResultados[],
): string {
  const base =
    "Barras apiladas al 100 % con la participación de cada partida sobre las " +
    "ventas netas de cada año, tomada del análisis vertical del backend. El " +
    "último segmento es el residual con origen conocido: pérdidas extraordinarias " +
    "menos ingresos financieros (los ingresos financieros restan). No se acota a " +
    "cero, de modo que es negativo cuando los ingresos financieros superan a las " +
    "pérdidas extraordinarias, y es N/D cuando el DTO no trae alguna de esas dos " +
    "partidas.";
  const detalle = lineas
    .map((linea) =>
      `En ${linea.periodo}: pérdidas extraordinarias ${formatearPorcentaje(linea.perdidasExtraordinarias)}, ingresos financieros ${formatearPorcentaje(linea.ingresosFinancieros)} y residual ${formatearPorcentaje(linea.residual)} sobre las ventas netas.`,
    )
    .join(" ");
  return `${base} ${detalle}`;
}

/** Lado del balance al que pertenece una barra de la estructura. */
export type LadoBalance = "activo" | "pasivos";

/** Una barra de la estructura del balance (fracciones sobre el activo total). */
export interface LineaEstructuraBalance {
  /** Etiqueta del período: "Activo 2031", "Pasivos y capital 2030", … */
  readonly periodo: string;
  /** Año del período. */
  readonly anio: number;
  /** Lado del balance que representa la barra. */
  readonly lado: LadoBalance;
  readonly circulante: number | null;
  readonly fijos: number | null;
  readonly otrosActivos: number | null;
  readonly pasivoCirculante: number | null;
  readonly pasivoLargoPlazo: number | null;
  readonly capital: number | null;
}

/**
 * Estructura del balance general: participación de cada bloque sobre el
 * activo total de cada año. Se separan dos barras por año (activo por un
 * lado; pasivos y capital por otro) porque cada lado suma el 100 % del activo
 * total.
 */
export function estructuraBalance(
  filas: readonly FilaAnalisis[],
  anioT: number,
  anioT1: number,
): LineaEstructuraBalance[] {
  const valor = (clave: string, columna: "t" | "t1"): number | null => {
    const fila = filaPorClave(filas, clave);
    return fila ? fila.vertical[columna] : null;
  };
  const activo = (anio: number, columna: "t" | "t1"): LineaEstructuraBalance => ({
    periodo: `Activo ${anio}`,
    anio,
    lado: "activo",
    circulante: valor("activosCirculantes", columna),
    fijos: valor("activosFijosNetos", columna),
    otrosActivos: valor("otrosActivos", columna),
    pasivoCirculante: null,
    pasivoLargoPlazo: null,
    capital: null,
  });
  const pasivos = (anio: number, columna: "t" | "t1"): LineaEstructuraBalance => ({
    periodo: `Pasivos y capital ${anio}`,
    anio,
    lado: "pasivos",
    circulante: null,
    fijos: null,
    otrosActivos: null,
    pasivoCirculante: valor("pasivosCirculantes", columna),
    pasivoLargoPlazo: valor("pasivosLargoPlazo", columna),
    capital: valor("totalCapital", columna),
  });
  return [
    activo(anioT, "t"),
    activo(anioT1, "t1"),
    pasivos(anioT, "t"),
    pasivos(anioT1, "t1"),
  ];
}

/** Resumen de un año: cuánto suma cada lado del balance sobre el activo. */
export interface ResumenBalanceAnio {
  readonly anio: number;
  /** Suma del lado del activo (circulante + fijos + otros activos). */
  readonly sumaActivo: number | null;
  /** Suma del lado de pasivos y capital (fracción del activo total). */
  readonly sumaPasivosCapital: number | null;
  /**
   * `true` cuando el lado de pasivos y capital iguala el 100 % del activo
   * total (el balance cuadra); `false` cuando hay descuadre; `null` si falta
   * alguna partida para poder compararlo.
   */
  readonly cuadra: boolean | null;
  /** Diferencia del lado de pasivos y capital frente al 100 % (fracción). */
  readonly diferencia: number | null;
}

/** Tolerancia para considerar que un lado del balance iguala al 100 %. */
const TOLERANCIA_BALANCE = 1e-6;

/** Suma de los bloques de un lado; `null` si falta alguna pieza. */
function sumaBloques(
  linea: LineaEstructuraBalance | undefined,
  claves: readonly ("circulante" | "fijos" | "otrosActivos" | "pasivoCirculante" | "pasivoLargoPlazo" | "capital")[],
): number | null {
  if (!linea) return null;
  const partes = claves.map((clave) => linea[clave]);
  if (partes.some((parte) => parte === null)) return null;
  return partes.reduce<number>((total, parte) => total + (parte ?? 0), 0);
}

/**
 * Resumen por año de la estructura del balance: cuánto suma el lado del
 * activo y cuánto el de pasivos y capital, y si esa diferencia es el
 * descuadre del balance. No normaliza: publica las sumas del DTO tal cual.
 */
export function resumenEstructuraBalance(
  lineas: readonly LineaEstructuraBalance[],
): ResumenBalanceAnio[] {
  const anios = [...new Set(lineas.map((linea) => linea.anio))];
  return anios.map((anio) => {
    const sumaActivo = sumaBloques(
      lineas.find((linea) => linea.anio === anio && linea.lado === "activo"),
      ["circulante", "fijos", "otrosActivos"],
    );
    const sumaPasivosCapital = sumaBloques(
      lineas.find((linea) => linea.anio === anio && linea.lado === "pasivos"),
      ["pasivoCirculante", "pasivoLargoPlazo", "capital"],
    );
    const diferencia =
      sumaPasivosCapital === null ? null : sumaPasivosCapital - 1;
    return {
      anio,
      sumaActivo,
      sumaPasivosCapital,
      cuadra:
        diferencia === null
          ? null
          : Math.abs(diferencia) <= TOLERANCIA_BALANCE,
      diferencia,
    };
  });
}

/**
 * Descripción textual del gráfico de estructura del balance.
 *
 * No afirma que ambos lados sumen 100 % de forma incondicional: dice que el
 * lado del activo suma el 100 % por definición del denominador y que el lado
 * de pasivos y capital suma el 100 % cuando el balance cuadra; si no cuadra,
 * la diferencia frente al 100 % es el descuadre del balance y las barras no se
 * normalizan.
 */
export function descripcionEstructuraBalance(
  resumen: readonly ResumenBalanceAnio[],
): string {
  const base =
    "Barras apiladas sobre el activo total de cada año: el activo por un lado " +
    "y los pasivos más el capital por otro. El lado del activo suma el 100 % " +
    "del activo total por definición del denominador. Cuando el balance " +
    "cuadra, el lado de pasivos y capital también suma el 100 %; si no cuadra, " +
    "la diferencia frente al 100 % es el descuadre del balance y las barras " +
    "no se normalizan.";
  const detalle = resumen
    .map((anio) => {
      if (anio.sumaPasivosCapital === null || anio.diferencia === null) {
        return `En ${anio.anio} no hay datos suficientes del lado de pasivos y capital.`;
      }
      if (anio.cuadra) {
        return `En ${anio.anio} el balance cuadra: el lado de pasivos y capital suma ${formatearPorcentaje(anio.sumaPasivosCapital)} del activo total.`;
      }
      return `En ${anio.anio} los pasivos más el capital suman ${formatearPorcentaje(anio.sumaPasivosCapital)} del activo total: la diferencia de ${formatearPuntosPorcentuales(Math.abs(anio.diferencia))} frente al 100 % es el descuadre del balance y no se normaliza.`;
    })
    .join(" ");
  return `${base} ${detalle}`;
}

/** Una razón dentro del gráfico de razones agrupadas. */
export interface LineaRazonGrafico {
  readonly codigo: string;
  readonly nombre: string;
  /** `true` si la razón se expresa como porcentaje (no como múltiplo). */
  readonly esPorcentaje: boolean;
  readonly t1: number | null;
  readonly t: number | null;
  /** Promedio de industria capturado (E5); `null` si no hay referencia. */
  readonly industria: number | null;
}

/** Categorías de razones que entran al gráfico (rentabilidad y deudas). */
const CATEGORIAS_GRAFICO_RAZONES = ["Rentabilidad", "Utilización de deudas"];

/** Promedio de industria de un indicador; `null` si no hay referencia. */
function valorIndustria(industria: readonly IndustriaLeida[], codigo: string): number | null {
  const encontrada = industria.find((fila) => fila.indicador === codigo);
  return encontrada?.valor ?? null;
}

/**
 * Razón para el gráfico agrupado: valor de t−1, valor de t y el promedio de
 * industria capturado. Cuando el promedio no existe, la industria es `null`
 * (N/D), nunca cero.
 */
export function razonesParaGrafico(
  razones: readonly RazonCalculada[],
  industria: readonly IndustriaLeida[],
): LineaRazonGrafico[] {
  return razones
    .filter((razon) => CATEGORIAS_GRAFICO_RAZONES.includes(razon.categoria))
    .map((razon) => ({
      codigo: razon.codigo,
      nombre: razon.nombre,
      esPorcentaje: razon.esPorcentaje,
      t1: razon.t1.valor,
      t: razon.t.valor,
      industria: valorIndustria(industria, razon.codigo),
    }));
}

/** Una partida dentro del gráfico de variaciones. */
export interface VariacionGrafico {
  readonly nombre: string;
  readonly clave: string;
  /** Variación porcentual del DTO, en fracción. */
  readonly variacion: number;
}

/**
 * Top de variaciones porcentuales: ordena por magnitud descendente y excluye
 * las partidas sin variación calculable (N/D). No recalcula la variación.
 */
export function topVariaciones(
  filas: readonly FilaAnalisis[],
  limite = 10,
): VariacionGrafico[] {
  return filas
    .filter((fila) => fila.horizontal.porcentual !== null)
    .map((fila) => ({
      nombre: fila.nombre,
      clave: fila.clave,
      variacion: fila.horizontal.porcentual ?? 0,
    }))
    .sort((a, b) => Math.abs(b.variacion) - Math.abs(a.variacion))
    .slice(0, limite);
}

/* ------------------------------------------------------------------ */
/* Componentes de presentación                                         */
/* ------------------------------------------------------------------ */

/** Pestañas disponibles en la pantalla. */
export type PestanaHorizontalVertical = "er" | "balance";

/** Datos mínimos que necesita la pantalla, ya calculados por el backend. */
export interface VistaHorizontalVerticalProps {
  readonly resultado: Pick<
    ResultadoEmpresa,
    "empresa" | "horizontalVertical" | "razones"
  > | null;
  /** Datos crudos de la empresa (industria E5) del mismo snapshot. */
  readonly datos: DatosEmpresaLeidos | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
  /** Pestaña visible al abrir la pantalla (por defecto, estado de resultados). */
  readonly pestanaInicial?: PestanaHorizontalVertical;
}

/**
 * Paleta local de los gráficos: sin recursos externos.
 *
 * Serie 1 en `--primary` (#0052ff) y el resto en la rampa de grises del
 * sistema (--ink, --body, --muted, --muted-soft, --hairline). En esta vista
 * ninguna serie codifica un signo, así que no se usan los colores semánticos
 * de texto (verde/rojo/ámbar), reservados para los gráficos donde el color
 * significa positivo/negativo.
 */
const COLORES = ["#0052ff", "#0a0b0d", "#5b616e", "#7c828a", "#a8acb3", "#dee1e6"];

/**
 * Clase de una celda numérica: alineada a la derecha, en tipografía mono
 * tabular (`numero`) cuando hay cifra y gris si es N/D.
 */
function claseNumero(valor: number | null | undefined): string {
  return typeof valor === "number" && Number.isFinite(valor)
    ? "reporte-num numero"
    : "reporte-num hv-nd";
}

/** Tabla de análisis horizontal y vertical de una sección. */
function TablaAnalisis({
  filas,
  anioT,
  anioT1,
  titulo,
}: {
  readonly filas: readonly FilaAnalisis[];
  readonly anioT: number;
  readonly anioT1: number;
  readonly titulo: string;
}) {
  if (filas.length === 0) {
    return (
      <p className="reporte-nota">
        No hay filas de análisis para el {titulo.toLowerCase()}. Capture las
        cuentas de esta sección para que el módulo 6 calcule variaciones y
        porcentajes.
      </p>
    );
  }
  return (
    <div className="reporte-desplazamiento">
      <table className="reporte-tabla hv-tabla">
        <caption>
          {titulo} — variaciones horizontales y verticales ({anioT} y {anioT1})
        </caption>
        <thead>
          <tr>
            <th scope="col" className="texto">Concepto</th>
            <th scope="col">{anioT}</th>
            <th scope="col">{anioT1}</th>
            <th scope="col">Variación absoluta</th>
            <th scope="col">Variación %</th>
            <th scope="col">% vertical {anioT}</th>
            <th scope="col">% vertical {anioT1}</th>
            <th scope="col">Diferencia (p.p.)</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, indice) => (
            <tr
              key={`${fila.clave}:${indice}`}
              className={[
                fila.esSubtotal ? "reporte-subtotal" : "",
                fila.horizontal.resaltada ? "hv-resaltada" : "",
              ]
                .filter(Boolean)
                .join(" ") || undefined}
            >
              <th scope="row">
                {fila.nombre}
                {fila.horizontal.resaltada && (
                  <span className="hv-oculto"> Variación resaltada</span>
                )}
              </th>
              <td className="reporte-num numero">{formatearUsd(fila.valorT)}</td>
              <td className="reporte-num numero">{formatearUsd(fila.valorT1)}</td>
              <td className="reporte-num numero">{formatearUsd(fila.horizontal.absoluta)}</td>
              <td className={claseNumero(fila.horizontal.porcentual)}>
                {formatearPorcentaje(fila.horizontal.porcentual)}
              </td>
              <td className={claseNumero(fila.vertical.t)}>
                {formatearPorcentaje(fila.vertical.t)}
              </td>
              <td className={claseNumero(fila.vertical.t1)}>
                {formatearPorcentaje(fila.vertical.t1)}
              </td>
              <td className={claseNumero(fila.vertical.diferenciaPuntos)}>
                {formatearPuntosPorcentuales(fila.vertical.diferenciaPuntos)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Envoltura común de los gráficos: título, descripción y datos en tabla. */
function Grafico({
  id,
  titulo,
  descripcion,
  children,
  tabla,
}: {
  readonly id: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly children: ReactNode;
  readonly tabla: ReactNode;
}) {
  return (
    <figure className="grafico" aria-labelledby={`${id}-titulo`}>
      <figcaption className="grafico-titulo" id={`${id}-titulo`}>
        {titulo}
      </figcaption>
      <p className="grafico-descripcion">{descripcion}</p>
      <div className="grafico-lienzo">{children}</div>
      <details className="grafico-datos">
        <summary>Datos del gráfico</summary>
        {tabla}
      </details>
    </figure>
  );
}

export function VistaHorizontalVertical({
  resultado,
  datos,
  desactualizada,
  onReintentar,
  pestanaInicial = "er",
}: VistaHorizontalVerticalProps) {
  const [pestana, setPestana] = useState<PestanaHorizontalVertical>(pestanaInicial);

  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar el análisis horizontal y
        vertical. Seleccione una empresa o espere a que terminen de cargarse los
        datos.
      </p>
    );
  }

  const { empresa, horizontalVertical, razones } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const filasEr = horizontalVertical.estadoResultados;
  const filasBalance = horizontalVertical.balance;
  const industria = industriaDelSnapshot(resultado, datos);

  const lineasEr = estructuraEstadoResultados(filasEr, anioT, anioT1);
  const lineasBalance = estructuraBalance(filasBalance, anioT, anioT1);
  const lineasRazones = razonesParaGrafico(razones.razones, industria);
  const variaciones = topVariaciones([...filasEr, ...filasBalance]);
  const resumenBalance = resumenEstructuraBalance(lineasBalance);
  // El aviso de industria se decide con las razones **graficadas**: que haya
  // filas de industria para razones que no entran al gráfico no significa que
  // la serie de industria del gráfico tenga datos.
  const hayRazonesGraficadas = lineasRazones.length > 0;
  const hayIndustria = lineasRazones.some((linea) => linea.industria !== null);

  const datosEr = lineasEr.map((linea) => ({
    periodo: linea.periodo,
    costoVentas: aPorcentaje(linea.costoVentas),
    gastosOperacion: aPorcentaje(linea.gastosOperacion),
    gastosIntereses: aPorcentaje(linea.gastosIntereses),
    isr: aPorcentaje(linea.isr),
    utilidadNeta: aPorcentaje(linea.utilidadNeta),
    residual: aPorcentaje(linea.residual),
  }));

  const datosBalance = lineasBalance.map((linea) => ({
    periodo: linea.periodo,
    circulante: aPorcentaje(linea.circulante),
    fijos: aPorcentaje(linea.fijos),
    otrosActivos: aPorcentaje(linea.otrosActivos),
    pasivoCirculante: aPorcentaje(linea.pasivoCirculante),
    pasivoLargoPlazo: aPorcentaje(linea.pasivoLargoPlazo),
    capital: aPorcentaje(linea.capital),
  }));

  const datosRazones = lineasRazones.map((linea) => ({
    nombre: linea.nombre,
    esPorcentaje: linea.esPorcentaje,
    t1: linea.esPorcentaje ? aPorcentaje(linea.t1) : linea.t1,
    t: linea.esPorcentaje ? aPorcentaje(linea.t) : linea.t,
    industria: linea.esPorcentaje ? aPorcentaje(linea.industria) : linea.industria,
  }));

  const datosVariaciones = variaciones.map((linea) => ({
    nombre: linea.nombre,
    variacion: aPorcentaje(linea.variacion),
  }));

  const sinVariaciones = variaciones.length === 0;

  return (
    <section className="reporte hv-vista" aria-labelledby="hv-titulo">
      <div className="reporte-encabezado">
        <h2 id="hv-titulo">Análisis horizontal y vertical</h2>
        <p>
          {empresa.nombre} · {anioT} y {anioT1}
        </p>
      </div>

      {desactualizada && (
        <div className="reporte-aviso" role="status">
          <p>
            Los datos mostrados corresponden a una instantánea anterior y pueden
            no reflejar los últimos cambios guardados. Los números siguen
            visibles.
          </p>
          {onReintentar && (
            <button type="button" onClick={onReintentar}>
              Reintentar lecturas
            </button>
          )}
        </div>
      )}

      <div className="hv-pestanas" role="tablist" aria-label="Sección analizada">
        <button
          type="button"
          role="tab"
          id="hv-tab-er"
          {...(pestana === "er" ? { "aria-controls": "hv-panel-er" } : {})}
          aria-selected={pestana === "er"}
          className={pestana === "er" ? "hv-pestana hv-pestana-activa" : "hv-pestana"}
          onClick={() => setPestana("er")}
        >
          Estado de resultados
        </button>
        <button
          type="button"
          role="tab"
          id="hv-tab-balance"
          {...(pestana === "balance" ? { "aria-controls": "hv-panel-balance" } : {})}
          aria-selected={pestana === "balance"}
          className={pestana === "balance" ? "hv-pestana hv-pestana-activa" : "hv-pestana"}
          onClick={() => setPestana("balance")}
        >
          Balance general
        </button>
      </div>

      {pestana === "er" ? (
        <div
          role="tabpanel"
          id="hv-panel-er"
          aria-labelledby="hv-tab-er"
          className="hv-panel"
        >
          <TablaAnalisis
            filas={filasEr}
            anioT={anioT}
            anioT1={anioT1}
            titulo="Estado de resultados"
          />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="hv-panel-balance"
          aria-labelledby="hv-tab-balance"
          className="hv-panel"
        >
          <TablaAnalisis
            filas={filasBalance}
            anioT={anioT}
            anioT1={anioT1}
            titulo="Balance general"
          />
        </div>
      )}

      <section className="hv-graficos" aria-label="Gráficos del módulo 6">
        <h3 className="hv-graficos-titulo">Gráficos</h3>

        <Grafico
          id="grafico-estructura-resultados"
          titulo="Estructura del estado de resultados (% de ventas netas)"
          descripcion={descripcionEstructuraResultados(lineasEr)}
          tabla={
            <table className="reporte-tabla">
              <caption>
                Estructura del estado de resultados ({anioT} y {anioT1}) en % de
                ventas netas
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Período</th>
                  <th scope="col">Costo de ventas</th>
                  <th scope="col">Gastos de operación</th>
                  <th scope="col">Intereses</th>
                  <th scope="col">ISR</th>
                  <th scope="col">Utilidad neta</th>
                  <th scope="col">
                    Residual (pérdidas extraordinarias menos ingresos
                    financieros)
                  </th>
                </tr>
              </thead>
              <tbody>
                {lineasEr.map((linea) => (
                  <tr key={linea.periodo}>
                    <th scope="row">{linea.periodo}</th>
                    <td className={claseNumero(linea.costoVentas)}>
                      {formatearPorcentaje(linea.costoVentas)}
                    </td>
                    <td className={claseNumero(linea.gastosOperacion)}>
                      {formatearPorcentaje(linea.gastosOperacion)}
                    </td>
                    <td className={claseNumero(linea.gastosIntereses)}>
                      {formatearPorcentaje(linea.gastosIntereses)}
                    </td>
                    <td className={claseNumero(linea.isr)}>
                      {formatearPorcentaje(linea.isr)}
                    </td>
                    <td className={claseNumero(linea.utilidadNeta)}>
                      {formatearPorcentaje(linea.utilidadNeta)}
                    </td>
                    <td className={claseNumero(linea.residual)}>
                      {formatearPorcentaje(linea.residual)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarChart width={720} height={300} data={datosEr}>
            <CartesianGrid strokeDasharray="3 3" stroke="#dee1e6" />
            <XAxis dataKey="periodo" tick={{ fontSize: 14 }} />
            <YAxis
              tick={{ fontSize: 14 }}
              tickFormatter={(valor: number) => `${valor}%`}
              label={{ value: "% de ventas netas", position: "insideLeft", angle: -90, fontSize: 14 }}
            />
            <Tooltip formatter={(valor) => formatearTooltipPorcentaje(valor as number)} />
            <Legend wrapperStyle={{ fontSize: 14 }} />
            <Bar dataKey="costoVentas" name="Costo de ventas" stackId="estructura" fill={COLORES[0]} />
            <Bar dataKey="gastosOperacion" name="Gastos de operación" stackId="estructura" fill={COLORES[1]} />
            <Bar dataKey="gastosIntereses" name="Gastos por intereses" stackId="estructura" fill={COLORES[2]} />
            <Bar dataKey="isr" name="ISR" stackId="estructura" fill={COLORES[3]} />
            <Bar dataKey="utilidadNeta" name="Utilidad neta" stackId="estructura" fill={COLORES[4]} />
            <Bar dataKey="residual" name="Residual (pérdidas − ingresos financieros)" stackId="estructura" fill={COLORES[5]} />
          </BarChart>
        </Grafico>

        <Grafico
          id="grafico-estructura-balance"
          titulo="Estructura del balance general (% del activo total)"
          descripcion={descripcionEstructuraBalance(resumenBalance)}
          tabla={
            <table className="reporte-tabla">
              <caption>
                Estructura del balance general ({anioT} y {anioT1}) en % del
                activo total
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Período</th>
                  <th scope="col">Activo circulante</th>
                  <th scope="col">Activos fijos netos</th>
                  <th scope="col">Otros activos</th>
                  <th scope="col">Pasivo circulante</th>
                  <th scope="col">Pasivo a largo plazo</th>
                  <th scope="col">Capital</th>
                </tr>
              </thead>
              <tbody>
                {lineasBalance.map((linea) => (
                  <tr key={linea.periodo}>
                    <th scope="row">{linea.periodo}</th>
                    <td className={claseNumero(linea.circulante)}>
                      {formatearPorcentaje(linea.circulante)}
                    </td>
                    <td className={claseNumero(linea.fijos)}>
                      {formatearPorcentaje(linea.fijos)}
                    </td>
                    <td className={claseNumero(linea.otrosActivos)}>
                      {formatearPorcentaje(linea.otrosActivos)}
                    </td>
                    <td className={claseNumero(linea.pasivoCirculante)}>
                      {formatearPorcentaje(linea.pasivoCirculante)}
                    </td>
                    <td className={claseNumero(linea.pasivoLargoPlazo)}>
                      {formatearPorcentaje(linea.pasivoLargoPlazo)}
                    </td>
                    <td className={claseNumero(linea.capital)}>
                      {formatearPorcentaje(linea.capital)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarChart width={720} height={300} data={datosBalance}>
            <CartesianGrid strokeDasharray="3 3" stroke="#dee1e6" />
            <XAxis dataKey="periodo" tick={{ fontSize: 14 }} />
            <YAxis
              tick={{ fontSize: 14 }}
              tickFormatter={(valor: number) => `${valor}%`}
              label={{ value: "% del activo total", position: "insideLeft", angle: -90, fontSize: 14 }}
            />
            <Tooltip formatter={(valor) => formatearTooltipPorcentaje(valor as number)} />
            <Legend wrapperStyle={{ fontSize: 14 }} />
            <Bar dataKey="circulante" name="Activo circulante" stackId="estructura" fill={COLORES[0]} />
            <Bar dataKey="fijos" name="Activos fijos netos" stackId="estructura" fill={COLORES[1]} />
            <Bar dataKey="otrosActivos" name="Otros activos" stackId="estructura" fill={COLORES[2]} />
            <Bar dataKey="pasivoCirculante" name="Pasivo circulante" stackId="estructura" fill={COLORES[3]} />
            <Bar dataKey="pasivoLargoPlazo" name="Pasivo a largo plazo" stackId="estructura" fill={COLORES[4]} />
            <Bar dataKey="capital" name="Capital" stackId="estructura" fill={COLORES[5]} />
          </BarChart>
        </Grafico>

        <Grafico
          id="grafico-razones"
          titulo="Razones financieras: t−1, t e industria"
          descripcion="Barras agrupadas con el valor de cada razón de rentabilidad y de utilización de deudas en t−1, en t y el promedio de la industria. Los porcentajes se muestran en % y las coberturas como múltiplos, así que no son comparables entre sí."
          tabla={
            <table className="reporte-tabla">
              <caption>
                Razones de rentabilidad y utilización de deudas ({anioT1}, {anioT} e
                industria)
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Razón</th>
                  <th scope="col">{anioT1}</th>
                  <th scope="col">{anioT}</th>
                  <th scope="col">Industria</th>
                </tr>
              </thead>
              <tbody>
                {lineasRazones.map((linea) => (
                  <tr key={linea.codigo}>
                    <th scope="row">{linea.nombre}</th>
                    <td className={claseNumero(linea.t1)}>
                      {formatearRazon(linea.t1, linea.esPorcentaje)}
                    </td>
                    <td className={claseNumero(linea.t)}>
                      {formatearRazon(linea.t, linea.esPorcentaje)}
                    </td>
                    <td className={claseNumero(linea.industria)}>
                      {linea.industria === null
                        ? "N/D"
                        : formatearRazon(linea.industria, linea.esPorcentaje)}
                    </td>
                  </tr>
                ))}
                {lineasRazones.length === 0 && (
                  <tr>
                    <td colSpan={4} className="reporte-nota">
                      No hay razones de rentabilidad o de utilización de deudas para
                      graficar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          }
        >
          <BarChart width={720} height={320} data={datosRazones}>
            <CartesianGrid strokeDasharray="3 3" stroke="#dee1e6" />
            <XAxis
              dataKey="nombre"
              tick={{ fontSize: 14 }}
              interval={0}
              angle={-20}
              textAnchor="end"
              height={80}
            />
            <YAxis tick={{ fontSize: 14 }} />
            <Tooltip
              formatter={(valor, _nombre, item) =>
                formatearTooltipRazon(
                  valor as number,
                  Boolean(
                    (item?.payload as { esPorcentaje?: boolean } | undefined)
                      ?.esPorcentaje,
                  ),
                )
              }
            />
            <Legend wrapperStyle={{ fontSize: 14 }} />
            <Bar dataKey="t1" name={String(anioT1)} fill={COLORES[0]} />
            <Bar dataKey="t" name={String(anioT)} fill={COLORES[1]} />
            <Bar dataKey="industria" name="Industria" fill={COLORES[2]} />
          </BarChart>
        </Grafico>

        <Grafico
          id="grafico-variaciones"
          titulo="Top 10 variaciones porcentuales"
          descripcion="Barras horizontales con las diez partidas de mayor variación porcentual entre t−1 y t, ordenadas por magnitud y tomadas del estado de resultados y del balance general. Las partidas sin variación calculable (N/D) se excluyen."
          tabla={
            <table className="reporte-tabla">
              <caption>
                Diez partidas con mayor variación porcentual entre {anioT1} y {anioT}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Partida</th>
                  <th scope="col">Variación %</th>
                </tr>
              </thead>
              <tbody>
                {variaciones.map((linea, indice) => (
                  <tr key={`${linea.clave}:${linea.nombre}:${indice}`}>
                    <th scope="row">{linea.nombre}</th>
                    <td className="reporte-num numero">{formatearPorcentaje(linea.variacion)}</td>
                  </tr>
                ))}
                {sinVariaciones && (
                  <tr>
                    <td colSpan={2} className="reporte-nota">
                      No hay variaciones porcentuales calculables: todas las partidas
                      están en N/D.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          }
        >
          <BarChart width={720} height={340} data={datosVariaciones} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#dee1e6" />
            <XAxis type="number" tick={{ fontSize: 14 }} tickFormatter={(valor: number) => `${valor}%`} />
            <YAxis type="category" dataKey="nombre" width={220} tick={{ fontSize: 14 }} />
            <Tooltip formatter={(valor) => formatearTooltipPorcentaje(valor as number)} />
            <Bar dataKey="variacion" name="Variación %" fill={COLORES[1]} />
          </BarChart>
        </Grafico>

        {hayRazonesGraficadas && !hayIndustria && (
          <p className="reporte-nota" role="status">
            No hay promedios de industria capturados para las razones graficadas
            de esta empresa: la serie de industria del gráfico de razones se
            muestra como N/D.
          </p>
        )}
      </section>
    </section>
  );
}
