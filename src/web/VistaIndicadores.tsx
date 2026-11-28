/**
 * Pantalla 5.7 — Indicadores complementarios (módulo 7).
 *
 * Reglas de presentación (spec 05 y prompt de diseño §5.7):
 *
 * - Las siete tarjetas (a–g) muestran el **resultado principal en grande** y
 *   debajo su desglose. Cada tarjeta publica la **fórmula visible**, para que
 *   la sustentación en vivo pueda explicar de dónde sale cada cifra.
 * - La **única fuente de los números** es `resultado.indicadores`: el backend
 *   ya calculó los incisos a–g. La vista no recalcula ni completa cifras: si
 *   el DTO publica `null`, se muestra N/D (nunca cero) y se explica por qué
 *   falta el dato.
 * - El inciso **c** no puede calcular P/U sin precio de mercado: cuando el
 *   DTO no trae precio, la vista lo dice y pide el dato, en vez de inventar un
 *   valor.
 * - El inciso **d** muestra "sin datos de productos" cuando la tabla de
 *   productos está vacía, y el estado ✓/⚠ de la conciliación contra las
 *   ventas brutas de la balanza.
 * - El inciso **e** publica un **puente (waterfall)** que va de la utilidad
 *   neta al flujo de operación con los dos aportes (gastos no efectivo y
 *   capital de trabajo neto), más el ranking automático de las tres partidas
 *   de capital de trabajo de mayor valor absoluto.
 * - El inciso **f** publica las barras de contribución en puntos
 *   porcentuales y el control "suma de efectos = ΔROE" con sus dos estados.
 * - El inciso **g** distingue los cuatro estados del cálculo: con costo
 *   adicional, sin costo adicional, sin referencia de industria y sin dato.
 * - Un descuadre o una validación fallida nunca bloquea la pantalla.
 * - Sin recursos externos: los gráficos se dibujan con Recharts (ya bundled)
 *   y los colores son una paleta local.
 */

import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DatosEmpresaLeidos, ResultadoEmpresa } from "../api/consultas";
import type {
  DupontDescompuesto,
  UtilidadVsFlujo,
} from "../domain/indicadores-complementarios";
import { formatearUsd } from "./EstadoBalance";
import { formatearPorcentaje } from "./VistaHorizontalVertical";

/* ------------------------------------------------------------------ */
/* Formateadores                                                       */
/* ------------------------------------------------------------------ */

const formatoDosDecimales = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
});

/**
 * Formatea un número con dos decimales; los valores ausentes son "N/D".
 *
 * `1.0449` → "1.04"; `null` → "N/D".
 */
export function formatearDecimal(valor: number | null | undefined): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  return formatoDosDecimales.format(valor);
}

/** Formatea un importe con signo explícito (para variaciones y aportes). */
function formatearImporte(valor: number | null | undefined): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  const formato = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const cuerpo = `US$ ${formato.format(Math.abs(valor))}`;
  return valor < 0 ? `(${cuerpo})` : cuerpo;
}

/* ------------------------------------------------------------------ */
/* Derivaciones puras a partir del DTO                                 */
/* ------------------------------------------------------------------ */

/**
 * Un segmento del puente entre la utilidad neta y el flujo de operación.
 *
 * - `total`: uno de los dos extremos del puente (utilidad neta y flujo de
 *   operación); su barra va desde cero.
 * - `aporte`: la contribución de un concepto al paso de un extremo al otro
 *   (gastos no efectivo y capital de trabajo neto); su barra va desde el
 *   acumulado anterior hasta el nuevo acumulado.
 */
export interface SegmentoPuente {
  readonly nombre: string;
  readonly tipo: "total" | "aporte";
  /** Importe del segmento: el total o el aporte (con signo). */
  readonly valor: number;
  /** Acumulado al inicio del segmento. */
  readonly desde: number;
  /** Acumulado al final del segmento. */
  readonly hasta: number;
  /** Extremos de la barra flotante, de menor a mayor. */
  readonly min: number;
  readonly max: number;
}

/**
 * Puente (waterfall) de la diferencia entre la utilidad neta y el flujo de
 * operación: parte de la utilidad neta, suma los dos aportes que publica el
 * backend y llega al flujo de operación.
 *
 * No recalcula nada: los dos aportes y los dos extremos salen del DTO. El
 * puente es consistente porque el capital de trabajo neto del DTO es, por
 * definición, la diferencia menos los gastos no efectivo.
 */
export function puenteFlujoOperacion(datos: UtilidadVsFlujo): SegmentoPuente[] {
  const segmentos: SegmentoPuente[] = [
    {
      nombre: "Utilidad neta",
      tipo: "total",
      valor: datos.utilidadNeta,
      desde: 0,
      hasta: datos.utilidadNeta,
      min: Math.min(0, datos.utilidadNeta),
      max: Math.max(0, datos.utilidadNeta),
    },
  ];

  let acumulado = datos.utilidadNeta;
  const aportes: { nombre: string; valor: number }[] = [
    { nombre: "Gastos no efectivo", valor: datos.gastosNoEfectivo },
    { nombre: "Capital de trabajo neto", valor: datos.capitalTrabajoNeto },
  ];

  for (const aporte of aportes) {
    const siguiente = acumulado + aporte.valor;
    segmentos.push({
      nombre: aporte.nombre,
      tipo: "aporte",
      valor: aporte.valor,
      desde: acumulado,
      hasta: siguiente,
      min: Math.min(acumulado, siguiente),
      max: Math.max(acumulado, siguiente),
    });
    acumulado = siguiente;
  }

  segmentos.push({
    nombre: "Flujo de operación",
    tipo: "total",
    valor: datos.flujoOperacion,
    desde: 0,
    hasta: datos.flujoOperacion,
    min: Math.min(0, datos.flujoOperacion),
    max: Math.max(0, datos.flujoOperacion),
  });

  return segmentos;
}

/** Una barra de contribución del Du Pont descompuesto. */
export interface LineaDupont {
  readonly nombre: string;
  /** Contribución al ROE en puntos porcentuales (fracción × 100). */
  readonly puntos: number | null;
  /** Aporte relativo al ΔROE (fracción). */
  readonly porcentaje: number | null;
  /** Fórmula del efecto, tal como la publica el DTO. */
  readonly formula: string;
}

/**
 * Barras de contribución del Du Pont descompuesto: el efecto de cada factor
 * en puntos porcentuales del ROE y su aporte relativo al ΔROE.
 *
 * `anioT` y `anioT1` son opcionales: la vista los pasa para rotular las
 * fórmulas con los años de la empresa. Si no se pasan, las fórmulas usan la
 * notación genérica `t` y `t−1`: nunca se fija un año (regla de genericidad).
 */
export function barrasDupont(
  datos: DupontDescompuesto,
  anioT?: number,
  anioT1?: number,
): LineaDupont[] {
  const actual = anioT === undefined ? "M(t)" : `M${anioT}`;
  const previo = anioT1 === undefined ? "M(t−1)" : `M${anioT1}`;
  const rotacionPrevia = anioT1 === undefined ? "R(t−1)" : `R${anioT1}`;
  const rotacionActual = anioT === undefined ? "R(t)" : `R${anioT}`;
  const apalancamientoPrevio = anioT1 === undefined ? "L(t−1)" : `L${anioT1}`;
  const apalancamientoActual = anioT === undefined ? "L(t)" : `L${anioT}`;
  return [
    {
      nombre: "Efecto margen",
      puntos: datos.efectoMargen === null ? null : datos.efectoMargen * 100,
      porcentaje: datos.porcentajeMargen,
      formula: `(${actual} − ${previo}) × ${rotacionPrevia} × ${apalancamientoPrevio}`,
    },
    {
      nombre: "Efecto rotación",
      puntos: datos.efectoRotacion === null ? null : datos.efectoRotacion * 100,
      porcentaje: datos.porcentajeRotacion,
      formula: `${actual} × (${rotacionActual} − ${rotacionPrevia}) × ${apalancamientoPrevio}`,
    },
    {
      nombre: "Efecto endeudamiento",
      puntos: datos.efectoEndeudamiento === null ? null : datos.efectoEndeudamiento * 100,
      porcentaje: datos.porcentajeEndeudamiento,
      formula: `${actual} × ${rotacionActual} × (${apalancamientoActual} − ${apalancamientoPrevio})`,
    },
  ];
}

/**
 * Texto automático del inciso e: qué partida de capital de trabajo más
 * absorbe el flujo y cuál le sigue. Se construye con el ranking del DTO.
 */
export function mensajeAbsorcionCapitalTrabajo(datos: UtilidadVsFlujo): string {
  const [primera, segunda] = datos.top3CapitalTrabajo;
  if (!primera) {
    return "No hay partidas de capital de trabajo con movimiento en este año.";
  }
  const encabezado =
    "La mayor absorción de capital de trabajo es " +
    `${primera.concepto.toLowerCase()} (${formatearImporte(primera.valor)})`;
  if (!segunda) return `${encabezado}.`;
  return `${encabezado}, seguida por ${segunda.concepto.toLowerCase()} (${formatearImporte(segunda.valor)}).`;
}

/* ------------------------------------------------------------------ */
/* Componentes de presentación                                         */
/* ------------------------------------------------------------------ */

/**
 * Paleta local de los gráficos: sin recursos externos.
 *
 * Índice 0: serie de totales en `--primary` (#0052ff). Índices 2 y 3: signo de
 * la partida (--semantic-up-text #0a7a4a y --semantic-down-text #b3202c),
 * porque en el puente de capital de trabajo y en la descomposición del Du Pont
 * el color codifica positivo/negativo. Los índices libres quedan en grises del
 * sistema.
 */
const COLORES = ["#0052ff", "#7c828a", "#0a7a4a", "#b3202c", "#a8acb3", "#dee1e6"];

/** Clase de una celda numérica: alineada a la derecha y gris si es N/D. */
function claseNumero(valor: number | null | undefined): string {
  return typeof valor === "number" && Number.isFinite(valor)
    ? "reporte-num"
    : "reporte-num hv-nd";
}

/** Estructura común de una tarjeta de indicador. */
function Tarjeta({
  id,
  titulo,
  formula,
  principal,
  principalEtiqueta,
  children,
}: {
  readonly id: string;
  readonly titulo: string;
  readonly formula: string;
  readonly principal: string;
  readonly principalEtiqueta: string;
  readonly children: ReactNode;
}) {
  return (
    <article className="indicador-tarjeta" aria-labelledby={`${id}-titulo`}>
      <h3 id={`${id}-titulo`}>{titulo}</h3>
      <p className="indicador-formula">{formula}</p>
      <p className="indicador-principal-etiqueta">{principalEtiqueta}</p>
      <p className="indicador-principal cifra">{principal}</p>
      {children}
    </article>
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

/** Tooltip del puente: publica el importe del segmento, no sus extremos. */
function TooltipPuente({
  active,
  payload,
}: {
  readonly active?: boolean;
  readonly payload?: readonly { readonly payload?: SegmentoPuente }[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const segmento = payload[0]?.payload;
  if (!segmento) return null;
  return (
    <div className="grafico-tooltip">
      <p className="grafico-tooltip-titulo">{segmento.nombre}</p>
      <p>{formatearUsd(segmento.valor)}</p>
      <p>
        Acumulado: {formatearUsd(segmento.hasta)} (desde {formatearUsd(segmento.desde)})
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Vista                                                               */
/* ------------------------------------------------------------------ */

export interface VistaIndicadoresProps {
  readonly resultado: Pick<ResultadoEmpresa, "empresa" | "indicadores"> | null;
  /** Datos crudos de la empresa (parámetros E2) del mismo snapshot. */
  readonly datos?: DatosEmpresaLeidos | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

export function VistaIndicadores({
  resultado,
  datos = null,
  desactualizada,
  onReintentar,
}: VistaIndicadoresProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar los indicadores
        complementarios. Seleccione una empresa o espere a que terminen de
        cargarse los datos.
      </p>
    );
  }

  const { empresa, indicadores } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const tasaIsr = datos?.parametros.tasaIsr ?? null;

  const segmentosT = puenteFlujoOperacion(indicadores.e.t);
  const lineasDupont = barrasDupont(indicadores.f, anioT, anioT1);

  const datosPuente = segmentosT.map((segmento) => ({
    nombre: segmento.nombre,
    min: segmento.min,
    max: segmento.max,
    valor: segmento.valor,
    tipo: segmento.tipo,
  }));

  const datosDupont = lineasDupont.map((linea) => ({
    nombre: linea.nombre,
    puntos: linea.puntos,
  }));

  return (
    <section className="reporte indicadores-vista" aria-labelledby="indicadores-titulo">
      <div className="reporte-encabezado">
        <h2 id="indicadores-titulo">Indicadores complementarios</h2>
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

      {/* a. Escudo fiscal de la depreciación y amortización */}
      <Tarjeta
        id="indicador-a"
        titulo="a. Escudo fiscal de la depreciación y amortización"
        formula="Gasto no efectivo = depreciación + amortización · Escudo fiscal = gasto no efectivo × tasa de ISR"
        principal={formatearUsd(indicadores.a.escudoFiscal)}
        principalEtiqueta="Escudo fiscal (efecto en el efectivo)"
      >
        <table className="reporte-tabla indicador-tabla">
          <caption>Escudo fiscal de la depreciación y amortización ({anioT})</caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Línea</th>
              <th scope="col" className="texto">Fórmula</th>
              <th scope="col">Importe</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Gasto no efectivo</th>
              <td className="indicador-formula">depreciación + amortización</td>
              <td className="reporte-num">{formatearUsd(indicadores.a.gastoNoEfectivo)}</td>
            </tr>
            <tr>
              <th scope="row">Escudo fiscal</th>
              <td className="indicador-formula">gasto no efectivo × tasa de ISR</td>
              <td className="reporte-num">{formatearUsd(indicadores.a.escudoFiscal)}</td>
            </tr>
            <tr>
              <th scope="row">Utilidad neta sin esos gastos</th>
              <td className="indicador-formula">utilidad neta + gasto × (1 − tasa)</td>
              <td className="reporte-num">
                {formatearUsd(indicadores.a.utilidadNetaSinGastos)}
              </td>
            </tr>
            <tr>
              <th scope="row">Flujo de operación sin esos gastos</th>
              <td className="indicador-formula">flujo de operación − escudo fiscal</td>
              <td className="reporte-num">
                {formatearUsd(indicadores.a.flujoOperacionSinGastos)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="reporte-nota">
          Sin depreciación ni amortización la utilidad sería mayor, pero se
          pagaría más ISR y el efectivo bajaría en {formatearUsd(indicadores.a.escudoFiscal)}.
          Sin esos gastos significa sin deducirlos, tampoco para efectos
          fiscales; todo lo demás igual.
        </p>
      </Tarjeta>

      {/* b. Costo de los gastos después de impuestos */}
      <Tarjeta
        id="indicador-b"
        titulo="b. Costo de los gastos después de impuestos"
        formula="Gasto después de ISR = gasto × (1 − tasa de ISR)"
        principal={formatearUsd(indicadores.b.total.despues)}
        principalEtiqueta="Total de intereses y arrendamientos después de impuestos"
      >
        <table className="reporte-tabla indicador-tabla">
          <caption>
            Costo de los gastos después de impuestos ({anioT})
            {tasaIsr === null ? "" : ` · tasa de ISR ${formatearPorcentaje(tasaIsr)}`}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Gasto</th>
              <th scope="col">Antes de ISR</th>
              <th scope="col">Después de ISR</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Intereses</th>
              <td className="reporte-num">{formatearUsd(indicadores.b.intereses.antes)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.b.intereses.despues)}</td>
            </tr>
            <tr>
              <th scope="row">Arrendamientos</th>
              <td className="reporte-num">
                {formatearUsd(indicadores.b.arrendamientos.antes)}
              </td>
              <td className="reporte-num">
                {formatearUsd(indicadores.b.arrendamientos.despues)}
              </td>
            </tr>
            <tr className="reporte-subtotal">
              <th scope="row">Total</th>
              <td className="reporte-num">{formatearUsd(indicadores.b.total.antes)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.b.total.despues)}</td>
            </tr>
          </tbody>
        </table>
      </Tarjeta>

      {/* c. Valor en libros por acción y P/U */}
      <Tarjeta
        id="indicador-c"
        titulo="c. Valor en libros por acción y P/U"
        formula="Valor en libros por acción = capital contable ÷ acciones · UPA = utilidad neta ÷ acciones"
        principal={formatearDecimal(indicadores.c.t.valorEnLibrosPorAccion)}
        principalEtiqueta={`Valor en libros por acción (${anioT})`}
      >
        <table className="reporte-tabla indicador-tabla">
          <caption>Valor en libros por acción, UPA y P/U ({anioT} y {anioT1})</caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Indicador</th>
              <th scope="col">{anioT}</th>
              <th scope="col">{anioT1}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Valor en libros por acción</th>
              <td className="reporte-num">
                {formatearDecimal(indicadores.c.t.valorEnLibrosPorAccion)}
              </td>
              <td className="reporte-num">
                {formatearDecimal(indicadores.c.t1.valorEnLibrosPorAccion)}
              </td>
            </tr>
            <tr>
              <th scope="row">Utilidad por acción (UPA)</th>
              <td className="reporte-num">
                {formatearDecimal(indicadores.c.t.utilidadPorAccion)}
              </td>
              <td className="reporte-num">
                {formatearDecimal(indicadores.c.t1.utilidadPorAccion)}
              </td>
            </tr>
            <tr>
              <th scope="row">Dividendo por acción (DPA)</th>
              <td className="reporte-num">
                {formatearDecimal(indicadores.c.t.dividendoPorAccion)}
              </td>
              <td className="reporte-num">
                {formatearDecimal(indicadores.c.t1.dividendoPorAccion)}
              </td>
            </tr>
            <tr>
              <th scope="row">Razón de pago de dividendos</th>
              <td className="reporte-num">
                {formatearPorcentaje(indicadores.c.t.razonPagoDividendos)}
              </td>
              <td className="reporte-num">
                {formatearPorcentaje(indicadores.c.t1.razonPagoDividendos)}
              </td>
            </tr>
            <tr>
              <th scope="row">P/U</th>
              <td className="reporte-num">
                {indicadores.c.t.precioUtilidad === null
                  ? "Ingrese precio de mercado"
                  : formatearDecimal(indicadores.c.t.precioUtilidad)}
              </td>
              <td className="reporte-num">
                {indicadores.c.t1.precioUtilidad === null
                  ? "Ingrese precio de mercado"
                  : formatearDecimal(indicadores.c.t1.precioUtilidad)}
              </td>
            </tr>
            <tr>
              <th scope="row">Precio / valor en libros</th>
              <td className="reporte-num">
                {indicadores.c.t.precioValorEnLibros === null
                  ? "Ingrese precio de mercado"
                  : formatearDecimal(indicadores.c.t.precioValorEnLibros)}
              </td>
              <td className="reporte-num">
                {indicadores.c.t1.precioValorEnLibros === null
                  ? "Ingrese precio de mercado"
                  : formatearDecimal(indicadores.c.t1.precioValorEnLibros)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="reporte-nota">
          El caso no provee precio de mercado; se puede ingresar uno para
          ilustrar el cálculo del P/U y del precio sobre valor en libros.
        </p>
      </Tarjeta>

      {/* d. Conciliación de ventas por producto */}
      <Tarjeta
        id="indicador-d"
        titulo="d. Conciliación de ventas por producto"
        formula="Ventas del producto = unidades × precio · Participación = ventas del producto ÷ total de ventas"
        principal={
          indicadores.d.hayProductos ? formatearUsd(indicadores.d.totalVentas) : "Sin datos"
        }
        principalEtiqueta="Ventas según la tabla de productos"
      >
        {indicadores.d.hayProductos ? (
          <div className="reporte-desplazamiento">
            <table className="reporte-tabla indicador-tabla">
              <caption>Conciliación de ventas por producto ({anioT})</caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Producto</th>
                  <th scope="col">Unidades</th>
                  <th scope="col">Precio</th>
                  <th scope="col">Ventas</th>
                  <th scope="col">Participación</th>
                </tr>
              </thead>
              <tbody>
                {indicadores.d.productos.map((producto, indice) => (
                  <tr key={`${producto.nombre}:${indice}`}>
                    <th scope="row">{producto.nombre}</th>
                    <td className="reporte-num">
                      {new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(
                        producto.unidades,
                      )}
                    </td>
                    <td className="reporte-num">{formatearDecimal(producto.precio)}</td>
                    <td className="reporte-num">{formatearUsd(producto.ventas)}</td>
                    <td className={claseNumero(producto.participacion)}>
                      {formatearPorcentaje(producto.participacion)}
                    </td>
                  </tr>
                ))}
                <tr className="reporte-subtotal">
                  <th scope="row">Total</th>
                  <td className="reporte-num">—</td>
                  <td className="reporte-num">—</td>
                  <td className="reporte-num">{formatearUsd(indicadores.d.totalVentas)}</td>
                  <td className="reporte-num">100.00%</td>
                </tr>
                <tr>
                  <th scope="row" colSpan={3}>
                    Ventas brutas de la balanza
                  </th>
                  <td className="reporte-num">{formatearUsd(indicadores.d.ventasBrutas)}</td>
                  <td className="reporte-num">—</td>
                </tr>
                <tr className={indicadores.d.diferencia === 0 ? "reporte-ok" : "reporte-alerta"}>
                  <th scope="row" colSpan={3}>
                    Diferencia frente a las ventas brutas
                  </th>
                  <td className="reporte-num">{formatearUsd(indicadores.d.diferencia)}</td>
                  <td className="reporte-num">
                    {indicadores.d.diferencia === 0
                      ? "✓ Conciliado"
                      : "⚠ No conciliado"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <p className="reporte-vacio">
            sin datos de productos: capture la tabla de productos en la pantalla
            de captura para conciliar las ventas.
          </p>
        )}
      </Tarjeta>

      {/* e. Utilidad neta frente al flujo de operación */}
      <Tarjeta
        id="indicador-e"
        titulo="e. Utilidad neta frente al flujo de operación"
        formula="Diferencia = flujo de operación − utilidad neta · Capital de trabajo neto = diferencia − gastos no efectivo"
        principal={formatearUsd(indicadores.e.t.diferencia)}
        principalEtiqueta={`Diferencia entre flujo de operación y utilidad neta (${anioT})`}
      >
        <table className="reporte-tabla indicador-tabla">
          <caption>
            Utilidad neta frente a flujo de operación ({anioT} y {anioT1})
          </caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Concepto</th>
              <th scope="col">{anioT}</th>
              <th scope="col">{anioT1}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Utilidad neta</th>
              <td className="reporte-num">{formatearUsd(indicadores.e.t.utilidadNeta)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.e.t1.utilidadNeta)}</td>
            </tr>
            <tr>
              <th scope="row">Flujo neto de operación</th>
              <td className="reporte-num">{formatearUsd(indicadores.e.t.flujoOperacion)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.e.t1.flujoOperacion)}</td>
            </tr>
            <tr>
              <th scope="row">Diferencia (flujo de operación − utilidad neta)</th>
              <td className="reporte-num">{formatearUsd(indicadores.e.t.diferencia)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.e.t1.diferencia)}</td>
            </tr>
            <tr>
              <th scope="row">Gastos no efectivo</th>
              <td className="reporte-num">{formatearUsd(indicadores.e.t.gastosNoEfectivo)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.e.t1.gastosNoEfectivo)}</td>
            </tr>
            <tr>
              <th scope="row">Capital de trabajo neto</th>
              <td className="reporte-num">{formatearUsd(indicadores.e.t.capitalTrabajoNeto)}</td>
              <td className="reporte-num">{formatearUsd(indicadores.e.t1.capitalTrabajoNeto)}</td>
            </tr>
          </tbody>
        </table>

        <h4 className="indicador-subtitulo">
          Partidas de capital de trabajo de mayor valor absoluto ({anioT})
        </h4>
        <table className="reporte-tabla indicador-tabla">
          <caption>Top 3 de partidas de capital de trabajo ({anioT})</caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Partida</th>
              <th scope="col">Aporte al flujo</th>
            </tr>
          </thead>
          <tbody>
            {indicadores.e.t.top3CapitalTrabajo.map((partida, indice) => (
              <tr key={`${partida.concepto}:${indice}`}>
                <th scope="row">{partida.concepto}</th>
                <td className="reporte-num">{formatearUsd(partida.valor)}</td>
              </tr>
            ))}
            {indicadores.e.t.top3CapitalTrabajo.length === 0 && (
              <tr>
                <td colSpan={2} className="reporte-nota">
                  No hay partidas de capital de trabajo con movimiento en este año.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        <p className="reporte-nota">{mensajeAbsorcionCapitalTrabajo(indicadores.e.t)}</p>

        <Grafico
          id="grafico-puente-flujo"
          titulo={`Puente entre la utilidad neta y el flujo de operación (${anioT})`}
          descripcion={
            "Barras flotantes que van de la utilidad neta al flujo de operación: " +
            "primero la utilidad neta, luego el aporte de los gastos no efectivo y " +
            "el del capital de trabajo neto, y al final el flujo de operación. " +
            "Cada barra se dibuja entre el acumulado anterior y el nuevo acumulado, " +
            "de modo que el puente muestra qué concepto explica la diferencia."
          }
          tabla={
            <table className="reporte-tabla">
              <caption>Datos del puente entre utilidad neta y flujo de operación ({anioT})</caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Concepto</th>
                  <th scope="col">Importe</th>
                  <th scope="col">Acumulado</th>
                </tr>
              </thead>
              <tbody>
                {segmentosT.map((segmento, indice) => (
                  <tr key={`${segmento.nombre}:${indice}`}>
                    <th scope="row">{segmento.nombre}</th>
                    <td className="reporte-num">{formatearUsd(segmento.valor)}</td>
                    <td className="reporte-num">{formatearUsd(segmento.hasta)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarChart width={720} height={320} data={datosPuente}>
            <CartesianGrid strokeDasharray="3 3" stroke="#dee1e6" />
            <XAxis dataKey="nombre" tick={{ fontSize: 14 }} interval={0} angle={-15} textAnchor="end" height={70} />
            <YAxis
              tick={{ fontSize: 14 }}
              tickFormatter={(valor: number) => formatearImporte(valor)}
            />
            <Tooltip content={<TooltipPuente />} />
            <Legend wrapperStyle={{ fontSize: 14 }} />
            <Bar
              dataKey={(fila: { min: number; max: number }) => [fila.min, fila.max]}
              name="Importe"
              isAnimationActive={false}
            >
              {datosPuente.map((fila, indice) => (
                <Cell
                  key={`${fila.nombre}:${indice}`}
                  fill={fila.tipo === "total" ? COLORES[0] : fila.valor >= 0 ? COLORES[2] : COLORES[3]}
                />
              ))}
            </Bar>
          </BarChart>
        </Grafico>
      </Tarjeta>

      {/* f. Du Pont descompuesto */}
      <Tarjeta
        id="indicador-f"
        titulo="f. Du Pont descompuesto"
        formula={`Efecto margen = (M${anioT} − M${anioT1}) × R${anioT1} × L${anioT1} · Efecto rotación = M${anioT} × (R${anioT} − R${anioT1}) × L${anioT1} · Efecto endeudamiento = M${anioT} × R${anioT} × (L${anioT} − L${anioT1})`}
        principal={
          indicadores.f.deltaRoe === null
            ? "N/D"
            : `${formatearDecimal(indicadores.f.deltaRoe * 100)} p.p.`
        }
        principalEtiqueta="Variación del ROE (ΔROE)"
      >
        <table className="reporte-tabla indicador-tabla">
          <caption>Descomposición del ΔROE por sustitución secuencial</caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Efecto</th>
              <th scope="col" className="texto">Fórmula</th>
              <th scope="col">p.p. de ROE</th>
              <th scope="col">% de ΔROE</th>
            </tr>
          </thead>
          <tbody>
            {lineasDupont.map((linea, indice) => (
              <tr key={linea.nombre}>
                <th scope="row">{linea.nombre}</th>
                <td className="indicador-formula">{linea.formula}</td>
                <td className={claseNumero(linea.puntos)}>
                  {linea.puntos === null ? "N/D" : `${formatearDecimal(linea.puntos)} p.p.`}
                </td>
                <td className={claseNumero(linea.porcentaje)}>
                  {formatearPorcentaje(linea.porcentaje)}
                </td>
              </tr>
            ))}
            <tr className="reporte-subtotal">
              <th scope="row">ΔROE total</th>
              <td className="indicador-formula">ROE{anioT} − ROE{anioT1}</td>
              <td className="reporte-num">
                {indicadores.f.deltaRoe === null
                  ? "N/D"
                  : `${formatearDecimal(indicadores.f.deltaRoe * 100)} p.p.`}
              </td>
              <td className="reporte-num">100.00%</td>
            </tr>
          </tbody>
        </table>

        <p
          className={
            indicadores.f.coincide
              ? "reporte-control reporte-ok"
              : "reporte-control reporte-alerta"
          }
        >
          Suma de efectos = ΔROE: {indicadores.f.coincide
            ? "Coincide con el ΔROE directo."
            : "No coincide con el ΔROE directo."}
        </p>

        <Grafico
          id="grafico-dupont-efectos"
          titulo="Contribución de cada factor al ΔROE (puntos porcentuales)"
          descripcion="Barras con el efecto de cada factor sobre el ROE en puntos porcentuales. Las barras negativas reducen el ROE y las positivas lo aumentan; la suma de las tres es el ΔROE total."
          tabla={
            <table className="reporte-tabla">
              <caption>Contribución de cada factor al ΔROE en puntos porcentuales</caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Efecto</th>
                  <th scope="col">p.p. de ROE</th>
                </tr>
              </thead>
              <tbody>
                {lineasDupont.map((linea, indice) => (
                  <tr key={linea.nombre}>
                    <th scope="row">{linea.nombre}</th>
                    <td className="reporte-num">
                      {linea.puntos === null ? "N/D" : `${formatearDecimal(linea.puntos)} p.p.`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        >
          <BarChart width={720} height={300} data={datosDupont}>
            <CartesianGrid strokeDasharray="3 3" stroke="#dee1e6" />
            <XAxis dataKey="nombre" tick={{ fontSize: 14 }} interval={0} angle={-15} textAnchor="end" height={60} />
            <YAxis tick={{ fontSize: 14 }} tickFormatter={(valor: number) => `${formatearDecimal(valor)} p.p.`} />
            <Tooltip
              formatter={(valor) =>
                valor === null || valor === undefined
                  ? "N/D"
                  : `${formatearDecimal(valor as number)} p.p.`
              }
            />
            <Legend wrapperStyle={{ fontSize: 14 }} />
            <Bar dataKey="puntos" name="p.p. de ROE" isAnimationActive={false}>
              {datosDupont.map((linea, indice) => (
                <Cell
                  key={linea.nombre}
                  fill={linea.puntos !== null && linea.puntos < 0 ? COLORES[3] : COLORES[2]}
                />
              ))}
            </Bar>
          </BarChart>
        </Grafico>

        <p className="reporte-nota">
          Método: sustitución secuencial en orden fijo margen → rotación →
          endeudamiento. El orden reparte el ΔROE entre los tres efectos, pero no
          cambia la conclusión.
        </p>
      </Tarjeta>

      {/* g. Costo de la política de crédito */}
      <Tarjeta
        id="indicador-g"
        titulo="g. Costo de la política de crédito"
        formula="Efectivo inmovilizado = (PPC real − PPC de industria) × ventas diarias · Ventas diarias = ventas netas ÷ días del año"
        principal={
          indicadores.g.efectivoInmovilizado === null
            ? "N/D"
            : formatearUsd(indicadores.g.efectivoInmovilizado)
        }
        principalEtiqueta="Efectivo inmovilizado en cuentas por cobrar"
      >
        <table className="reporte-tabla indicador-tabla">
          <caption>Costo de la política de crédito ({anioT})</caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Línea</th>
              <th scope="col">Valor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Ventas diarias</th>
              <td className="reporte-num">{formatearUsd(indicadores.g.ventasDiarias)}</td>
            </tr>
            <tr>
              <th scope="row">PPC real</th>
              <td className="reporte-num">{formatearDecimal(indicadores.g.ppcReal)}</td>
            </tr>
            <tr>
              <th scope="row">PPC de la industria</th>
              <td className="reporte-num">{formatearDecimal(indicadores.g.ppcIndustria)}</td>
            </tr>
            <tr className="reporte-subtotal">
              <th scope="row">Efectivo inmovilizado</th>
              <td className="reporte-num">
                {indicadores.g.efectivoInmovilizado === null
                  ? "N/D"
                  : formatearUsd(indicadores.g.efectivoInmovilizado)}
              </td>
            </tr>
          </tbody>
        </table>
        <p className="reporte-nota">
          {indicadores.g.estado === "sinCosto"
            ? "El PPC real no supera al de la industria: sin costo adicional por política de crédito."
            : indicadores.g.estado === "sinReferencia"
              ? "No hay promedio de industria capturado para el PPC: sin referencia para comparar."
              : indicadores.g.estado === "sinDato"
                ? "No hay datos suficientes para calcular el PPC real de este año."
                : "El PPC real supera al de la industria: el efectivo inmovilizado es el costo de la política de crédito."}
        </p>
      </Tarjeta>
    </section>
  );
}
