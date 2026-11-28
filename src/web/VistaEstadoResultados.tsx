/**
 * Pantalla 5.2 — Estado de resultados (módulo 2).
 *
 * Reglas de presentación:
 *
 * - Las filas, su orden y sus importes t / t−1 salen **tal cual** de
 *   `resultado.horizontalVertical.estadoResultados` (backend). La UI no
 *   re-agrega saldos, no recalcula subtotales y no inventa nombres.
 * - UPA y dividendos por acción no vienen en el análisis horizontal/vertical:
 *   se leen del estado de resultados ya calculado, sin dividir nada aquí.
 * - El bloque VA-5 usa exclusivamente `isrCalculado`, `isrBalanza` y
 *   `diferencia` del backend para el año t. No suma el rubro ER-ISR ni
 *   presenta cifras de t−1 para esa validación.
 * - Un descuadre de balance o una validación fallida nunca bloquea la tabla.
 * - Sin resultado no se pinta una tabla de ceros: se muestra un estado
 *   explícito de carga/vacío.
 */

import type { ResultadoEmpresa, ValidacionEmpresa } from "../api/consultas";
import type { FilaAnalisis } from "../domain/horizontal-vertical";
import type { ResultadoVA5 } from "../domain/validaciones-balance";
import { formatearUsd } from "./EstadoBalance";
import { nombreValidacion } from "./nombre-validacion";
import { importe as formatearImporteValidacion } from "./PanelValidaciones";

/** Datos mínimos que necesita la pantalla, ya calculados por el backend. */
export interface VistaEstadoResultadosProps {
  readonly resultado: Pick<
    ResultadoEmpresa,
    "empresa" | "estadoResultados" | "horizontalVertical" | "validaciones"
  > | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

/**
 * Líneas que siempre se muestran aunque ambas cifras sean 0: los totales con
 * significado propio y las dos utilidades destacadas por el diseño (UAII y UN).
 */
const CLAVES_IMPORTANTES: ReadonlySet<string> = new Set([
  "ventasNetas",
  "costoVentas",
  "utilidadBruta",
  "gastosOperacion",
  "utilidadOperacion",
  "utilidadAntesImpuestos",
  "isr",
  "utilidadNeta",
]);

/** Filas que el diseño pide destacar por encima del resto de subtotales. */
const CLAVES_DESTACADAS: ReadonlySet<string> = new Set([
  "utilidadOperacion",
  "utilidadNeta",
]);

const formatoPorAccion = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
});

/**
 * Formatea UPA y dividendos por acción como US$ con dos decimales.
 *
 * Usa `Intl.NumberFormat` con `halfExpand` (0.855 → 0.86, 0.415 → 0.42) en
 * lugar de `toFixed`, que redondea mal esos valores binarios. Los negativos
 * se presentan entre paréntesis y los valores ausentes como N/D.
 */
export function formatearPorAccion(valor: number | null | undefined): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  const magnitud = formatoPorAccion.format(Math.abs(valor));
  return valor < 0 ? `US$ (${magnitud})` : `US$ ${magnitud}`;
}

/** `true` si una fila opcional tiene ambas cifras en cero y puede ocultarse. */
export function filaVisible(fila: FilaAnalisis): boolean {
  return (
    CLAVES_IMPORTANTES.has(fila.clave) ||
    fila.valorT !== 0 ||
    fila.valorT1 !== 0
  );
}

/**
 * Formatea un importe monetario del bloque VA-5.
 *
 * El formato general es el de las demás cifras de la pantalla (US$, miles
 * con coma, sin decimales, negativos entre paréntesis). Pero un importe
 * **no nulo que redondearía a cero** (por ejemplo 0.01 o 0.004) no puede
 * presentarse como `US$ 0`: en ese caso se muestra el importe exacto,
 * reutilizando el formato compartido de validaciones (decimales con el
 * sub-centavo visible y signo entre paréntesis).
 *
 * No se recalcula ni se re-deriva ningún importe: solo se formatea el valor
 * que entrega el backend.
 */
export function formatearImporteMonetario(
  valor: number | null | undefined,
): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  if (valor !== 0 && Math.round(valor) === 0) {
    return `US$ ${formatearImporteValidacion(valor, 2)}`;
  }
  return formatearUsd(valor);
}

function esVA5(validacion: ValidacionEmpresa): validacion is ResultadoVA5 {
  return validacion.id === "VA-5";
}

function clasesDeFila(fila: FilaAnalisis): string | undefined {
  const clases = [
    fila.esSubtotal ? "reporte-subtotal" : "",
    CLAVES_DESTACADAS.has(fila.clave) ? "reporte-destacado" : "",
  ].filter(Boolean);
  return clases.length > 0 ? clases.join(" ") : undefined;
}

function BloqueVA5({ va5, anioT }: { va5: ResultadoVA5; anioT: number }) {
  return (
    <aside
      className={`reporte-validacion ${va5.cumple ? "reporte-ok" : "reporte-alerta"}`}
      aria-label={`ISR del año ${anioT}: ${nombreValidacion("VA-5")}`}
    >
      <h3>ISR del año {anioT} ({nombreValidacion("VA-5")})</h3>
      <p className="reporte-validacion-estado">
        {va5.cumple
          ? "✓ El ISR calculado coincide con el rubro ER-ISR de la balanza."
          : "✗ El ISR calculado no coincide con el rubro ER-ISR de la balanza."}
      </p>
      <dl className="reporte-validacion-cifras">
        <div>
          <dt>ISR calculado</dt>
          <dd>{formatearImporteMonetario(va5.isrCalculado)}</dd>
        </div>
        <div>
          <dt>ISR en balanza (rubro ER-ISR)</dt>
          <dd>{formatearImporteMonetario(va5.isrBalanza)}</dd>
        </div>
        <div>
          <dt>Diferencia</dt>
          <dd>{formatearImporteMonetario(va5.diferencia)}</dd>
        </div>
      </dl>
      <p className="reporte-nota">
        El ISR calculado usa la tasa del parámetro vigente. No se suman cuentas
        del estado de resultados ni se muestran datos de t−1 para esta
        validación.
      </p>
    </aside>
  );
}

function Formulas() {
  return (
    <details className="reporte-formulas">
      <summary>Fórmulas del estado de resultados</summary>
      <ul>
        <li>Ventas netas = ventas brutas − devoluciones y descuentos</li>
        <li>Costo de ventas = suma de las cuentas del rubro de costo</li>
        <li>Utilidad bruta = ventas netas − costo de ventas</li>
        <li>
          Gastos de operación = gastos generales + arrendamientos +
          depreciación + amortización
        </li>
        <li>UAII = utilidad bruta − gastos de operación</li>
        <li>
          Utilidad antes de impuestos = UAII + ingresos financieros − gastos
          por intereses − pérdidas extraordinarias
        </li>
        <li>
          ISR = tasa de ISR × utilidad antes de impuestos (0 si la utilidad
          antes de impuestos es menor o igual a 0)
        </li>
        <li>Utilidad neta = utilidad antes de impuestos − ISR</li>
        <li>UPA = utilidad neta ÷ acciones en circulación del año</li>
        <li>
          Dividendos por acción = dividendos declarados ÷ acciones en
          circulación del año
        </li>
      </ul>
    </details>
  );
}

export function VistaEstadoResultados({
  resultado,
  desactualizada,
  onReintentar,
}: VistaEstadoResultadosProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar el estado de resultados.
        Seleccione una empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa, estadoResultados, horizontalVertical, validaciones } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const filas = horizontalVertical.estadoResultados.filter(filaVisible);
  const va5 = validaciones.find(esVA5) ?? null;

  return (
    <section className="reporte" aria-labelledby="reporte-er-titulo">
      <div className="reporte-encabezado">
        <h2 id="reporte-er-titulo">Estado de resultados</h2>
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

      <div className="reporte-desplazamiento">
        <table className="reporte-tabla">
          <caption>
            {empresa.nombre} — años {anioT} y {anioT1} (cifras en US$)
          </caption>
          <thead>
            <tr>
              <th scope="col">Concepto</th>
              <th scope="col">{anioT}</th>
              <th scope="col">{anioT1}</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((fila, indice) => (
              <tr key={`${fila.clave}:${indice}`} className={clasesDeFila(fila)}>
                <th scope="row">{fila.nombre}</th>
                <td className="reporte-num">{formatearUsd(fila.valorT)}</td>
                <td className="reporte-num">{formatearUsd(fila.valorT1)}</td>
              </tr>
            ))}
            <tr className="reporte-subtotal reporte-por-accion">
              <th scope="row">Utilidad por acción (UPA)</th>
              <td className="reporte-num">
                {formatearPorAccion(estadoResultados.t.utilidadPorAccion)}
              </td>
              <td className="reporte-num">
                {formatearPorAccion(estadoResultados.t1.utilidadPorAccion)}
              </td>
            </tr>
            <tr className="reporte-subtotal reporte-por-accion">
              <th scope="row">Dividendos por acción</th>
              <td className="reporte-num">
                {formatearPorAccion(estadoResultados.t.dividendosPorAccion)}
              </td>
              <td className="reporte-num">
                {formatearPorAccion(estadoResultados.t1.dividendosPorAccion)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {va5 && <BloqueVA5 va5={va5} anioT={anioT} />}

      <Formulas />
    </section>
  );
}
