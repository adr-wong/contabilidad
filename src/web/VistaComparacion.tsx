/**
 * Pantalla 5.9 — Antes vs. después (cambios en vivo).
 *
 * Reglas de presentación (spec 06 §2, CV-5 y CV-7, y prompt de diseño §5.9):
 *
 * - La comparación se alimenta **solo** de la línea base fijada para el juego
 *   de datos cargado (`resultado.comparacion`): nunca contra cifras fijas de
 *   ningún caso concreto.
 * - La tabla publica, por cada indicador, la línea base, el valor actual y el
 *   cambio, con una flecha coloreada por **mejora o empeora**, no por subir o
 *   bajar. La dirección favorable sale de `mejorSi` de cada razón (el mismo
 *   criterio con el que el módulo 5 calcula su tendencia).
 * - Solo se resaltan las filas que cambiaron.
 * - El botón "Fijar línea base" captura el estado actual; la copia guardada
 *   **no incluye fecha ni hora** (el modelo de datos no las almacena), y así
 *   se dice en pantalla.
 * - No hay ninguna pantalla de predicción: la predicción del grupo se dice en
 *   voz alta.
 * - Un descuadre nunca bloquea la pantalla.
 */

import type { ResultadoEmpresa } from "../api/consultas";
import type {
  CodigoIndicadorComparado,
  ComparacionLineaBase,
} from "../domain/comparador-linea-base";
import type { Direccion, Razones } from "../domain/razones";
import { formatearUsd } from "./EstadoBalance";
import { formatearPorcentaje } from "./VistaHorizontalVertical";
import { formatearRazon } from "./TablaRazones";

const formatoDosDecimales = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
});

/** Cómo se presenta cada indicador de la comparación. */
type PresentacionIndicador = "razon" | "importe";

/** Fila de la tabla "antes vs. después". */
export interface FilaComparacion {
  readonly codigo: CodigoIndicadorComparado;
  readonly nombre: string;
  readonly presentacion: PresentacionIndicador;
  /** `true` si el indicador es un porcentaje (ROE, ROA, margen, deuda/activos). */
  readonly esPorcentaje: boolean;
  /** Dirección favorable: "sube" o "baja" (para las razones, `mejorSi`). */
  readonly mejorSi: Direccion;
  readonly antes: number | null;
  readonly despues: number | null;
  readonly cambio: number | null;
  /** "mejora" | "empeora" | "sinCambio" | "sinDato". */
  readonly tendencia: "mejora" | "empeora" | "sinCambio" | "sinDato";
}

/** Nombre y presentación de los tres indicadores que no son razones. */
const MAGNITUDES: Readonly<
  Record<
    "utilidadNeta" | "flujoOperacion" | "flujoEfectivoLibre",
    { readonly nombre: string; readonly presentacion: PresentacionIndicador }
  >
> = {
  utilidadNeta: { nombre: "Utilidad neta", presentacion: "importe" },
  flujoOperacion: { nombre: "Flujo neto de operación", presentacion: "importe" },
  flujoEfectivoLibre: { nombre: "Flujo de efectivo libre", presentacion: "importe" },
};

/** Códigos que son razones del módulo 5 (los trece). */
function esCodigoRazon(
  codigo: CodigoIndicadorComparado,
): codigo is Exclude<
  CodigoIndicadorComparado,
  "utilidadNeta" | "flujoOperacion" | "flujoEfectivoLibre"
> {
  return (
    codigo !== "utilidadNeta" &&
    codigo !== "flujoOperacion" &&
    codigo !== "flujoEfectivoLibre"
  );
}

/**
 * Construye las filas de la tabla "antes vs. después" a partir de la
 * comparación y de las razones: la dirección favorable de cada razón sale de
 * `mejorSi` del módulo 5, de modo que la flecha coincide con la tendencia que
 * ya se explica en la pantalla de razones.
 */
export function filasComparacion(
  comparacion: ComparacionLineaBase,
  razones: Razones,
): FilaComparacion[] {
  return comparacion.indicadores.map((indicador) => {
    const razon = esCodigoRazon(indicador.codigo)
      ? razones.porCodigo[indicador.codigo]
      : undefined;
    const magnitud = esCodigoRazon(indicador.codigo)
      ? null
      : MAGNITUDES[indicador.codigo];

    const mejorSi: Direccion = razon?.mejorSi ?? "sube";
    const tendencia: FilaComparacion["tendencia"] =
      indicador.cambio === null
        ? "sinDato"
        : indicador.cambio === 0
          ? "sinCambio"
          : (indicador.cambio > 0) === (mejorSi === "sube")
            ? "mejora"
            : "empeora";

    return {
      codigo: indicador.codigo,
      nombre: razon?.nombre ?? magnitud?.nombre ?? indicador.codigo,
      presentacion: magnitud?.presentacion ?? "razon",
      esPorcentaje: razon?.esPorcentaje ?? false,
      mejorSi,
      antes: indicador.antes,
      despues: indicador.despues,
      cambio: indicador.cambio,
      tendencia,
    };
  });
}

/** Formatea el valor de una celda según el tipo de indicador. */
function formatearValor(
  valor: number | null,
  presentacion: PresentacionIndicador,
  esPorcentaje: boolean,
): string {
  if (valor === null) return "N/D";
  if (presentacion === "importe") return formatearUsd(valor);
  return esPorcentaje ? formatearPorcentaje(valor) : formatearRazon(valor, false);
}

/** Formatea el cambio de una celda según el tipo de indicador. */
function formatearCambio(
  cambio: number | null,
  presentacion: PresentacionIndicador,
  esPorcentaje: boolean,
): string {
  if (cambio === null) return "N/D";
  if (presentacion === "importe") return formatearUsd(cambio);
  if (esPorcentaje) return `${formatoDosDecimales.format(cambio * 100)} p.p.`;
  return formatoDosDecimales.format(cambio);
}

/** Flecha de la columna de tendencia. */
function flecha(tendencia: FilaComparacion["tendencia"]): string {
  switch (tendencia) {
    case "mejora":
      return "↑";
    case "empeora":
      return "↓";
    case "sinCambio":
      return "→";
    default:
      return "—";
  }
}

/** Texto de la columna de tendencia. */
function textoTendencia(tendencia: FilaComparacion["tendencia"]): string {
  switch (tendencia) {
    case "mejora":
      return "Mejora";
    case "empeora":
      return "Empeora";
    case "sinCambio":
      return "Sin cambio";
    default:
      return "N/D";
  }
}

export interface VistaComparacionProps {
  readonly resultado: Pick<
    ResultadoEmpresa,
    "empresa" | "razones" | "comparacion" | "lineaBase"
  > | null;
  /** Fija la línea base con el estado actual; si falta, no se ofrece el botón. */
  readonly onFijarLineaBase?: () => void;
  readonly ocupado?: boolean;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

export function VistaComparacion({
  resultado,
  onFijarLineaBase,
  ocupado = false,
  desactualizada,
  onReintentar,
}: VistaComparacionProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar la comparación antes vs.
        después. Seleccione una empresa o espere a que terminen de cargarse los
        datos.
      </p>
    );
  }

  const { empresa, razones, comparacion, lineaBase } = resultado;
  const filas = comparacion ? filasComparacion(comparacion, razones) : [];
  const cambiadas = filas.filter(
    (fila) => fila.cambio !== null && fila.cambio !== 0,
  ).length;

  return (
    <section className="reporte comparacion-vista" aria-labelledby="comparacion-titulo">
      <div className="reporte-encabezado">
        <h2 id="comparacion-titulo">Antes vs. después</h2>
        <p>
          {empresa.nombre} · {empresa.anioT} · {lineaBase ? "línea base fijada" : "sin línea base"}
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

      <div className="comparacion-acciones">
        {onFijarLineaBase && (
          <button type="button" disabled={ocupado} onClick={onFijarLineaBase}>
            Fijar línea base
          </button>
        )}
        <p className="reporte-nota">
          La copia fijada no incluye fecha ni hora: el modelo de datos no las
          almacena. La comparación es siempre contra el estado actual del
          juego de datos cargado, nunca contra cifras fijas.
        </p>
      </div>

      {!comparacion ? (
        <p className="reporte-vacio" role="status">
          No hay línea base fijada para esta empresa. Pulse «Fijar línea base»
          para capturar el estado actual y, después de cambiar una cuenta,
          ver qué se movió.
        </p>
      ) : (
        <>
          <p className="reporte-control">
            {cambiadas === 0
              ? "Ningún indicador cambió respecto de la línea base."
              : `${cambiadas} de ${filas.length} indicadores cambiaron respecto de la línea base.`}
          </p>

          <div className="reporte-desplazamiento">
            <table className="reporte-tabla comparacion-tabla">
              <caption>
                Línea base contra valores actuales ({empresa.anioT})
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Indicador</th>
                  <th scope="col">Línea base</th>
                  <th scope="col">Actual</th>
                  <th scope="col">Cambio</th>
                  <th scope="col" className="texto">Tendencia</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((fila) => (
                  <tr
                    key={fila.codigo}
                    className={
                      fila.cambio !== null && fila.cambio !== 0
                        ? "comparacion-cambiada"
                        : undefined
                    }
                  >
                    <th scope="row">{fila.nombre}</th>
                    <td className="reporte-num">
                      {formatearValor(fila.antes, fila.presentacion, fila.esPorcentaje)}
                    </td>
                    <td className="reporte-num">
                      {formatearValor(fila.despues, fila.presentacion, fila.esPorcentaje)}
                    </td>
                    <td className="reporte-num">
                      {formatearCambio(fila.cambio, fila.presentacion, fila.esPorcentaje)}
                    </td>
                    <td className="reporte-num comparacion-tendencia-celda">
                      <span className={`comparacion-tendencia comparacion-${fila.tendencia}`}>
                        {flecha(fila.tendencia)} {textoTendencia(fila.tendencia)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="reporte-nota">
            Descuadre del balance: línea base {formatearUsd(comparacion.descuadre.antes)},
            actual {formatearUsd(comparacion.descuadre.despues)}. La flecha se
            colorea por mejora o empeora (no por subir o bajar): las razones que
            "mejor si bajan", como el periodo promedio de cobranza, empeoran
            cuando suben.
          </p>
        </>
      )}
    </section>
  );
}
