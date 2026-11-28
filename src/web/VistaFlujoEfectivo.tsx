/**
 * Pantalla 5.4 — Flujo de efectivo, método indirecto (módulo 4).
 *
 * Reglas de presentación:
 *
 * - La única fuente de datos es `resultado.flujoEfectivo.t` y
 *   `resultado.flujoEfectivo.t1` del backend (interfaz `FlujoEfectivoAnual`).
 *   La vista **no** re-agrega líneas, **no** recalcula secciones ni totales y
 *   **no** inventa rubros: si el DTO no trae una partida, no aparece.
 * - Las líneas de detalle que valen cero en ambos años se pueden ocultar
 *   (spec 02 §3); los totales de sección, la variación neta, la conciliación
 *   de caja y el FEL son **siempre** visibles.
 * - Los importes se presentan con el signo que entrega el backend (los
 *   dividendos pagados y las compras ya vienen firmados) y con el formato
 *   compartido `formatearImporteMonetario`: negativos entre paréntesis y sin
 *   ceros falsos cuando el importe es sub-dólar.
 * - La conciliación de caja muestra los cinco campos del backend
 *   (caja inicio, flujo neto, caja fin, cambio de caja y diferencia). El
 *   backend no expone una validación propia de esa conciliación, así que el
 *   estado correcto/alerta llega calculado por el backend en
 *   `conciliacionCumple`; la vista no define tolerancias financieras.
 * - El FEL se publica tal cual lo entrega el backend, junto con el desglose
 *   de las líneas **firmadas** del DTO (operación, compra de activos fijos y
 *   dividendos pagados). La vista no vuelve a restar ni a sumar.
 * - Un descuadre no bloquea: la tabla, la conciliación y el FEL siguen
 *   visibles. Sin resultado se muestra un estado explícito de carga/vacío.
 *
 * No se importa ninguna función financiera de runtime del dominio: solo
 * tipos. Los importes se formatean con los formateadores compartidos del
 * frontend.
 */

import type { ResultadoEmpresa } from "../api/consultas";
import type { FlujoEfectivoAnual } from "../domain/flujo-efectivo";
import { formatearImporteMonetario } from "./VistaEstadoResultados";

/** Datos mínimos que necesita la pantalla, ya calculados por el backend. */
export interface VistaFlujoEfectivoProps {
  readonly resultado: Pick<
    ResultadoEmpresa,
    "empresa" | "flujoEfectivo"
  > | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

/** Texto exacto de la diferencia (para el `title` de la celda). */
export function textoDiferenciaExacta(valor: number): string {
  return `Diferencia exacta: US$ ${String(valor)}`;
}

/** Una línea de detalle del flujo. */
interface LineaFlujo {
  readonly concepto: string;
  readonly valor: (flujo: FlujoEfectivoAnual) => number;
}

/** Una sección del flujo con su total. */
interface SeccionFlujo {
  readonly titulo: string;
  readonly lineas: readonly LineaFlujo[];
  readonly total: LineaFlujo;
}

/**
 * Mapa genérico rubro → línea del flujo (spec 02 §3). El orden y los nombres
 * son de presentación; los importes salen del DTO.
 */
const SECCIONES: readonly SeccionFlujo[] = [
  {
    titulo: "Actividades de operación",
    lineas: [
      { concepto: "Utilidad neta", valor: (f) => f.utilidadNeta },
      { concepto: "(+) Depreciación", valor: (f) => f.depreciacion },
      { concepto: "(+) Amortización", valor: (f) => f.amortizacion },
      { concepto: "(−) Δ Cuentas por cobrar netas", valor: (f) => f.deltaCuentasPorCobrarNetas },
      { concepto: "(−) Δ Inventarios", valor: (f) => f.deltaInventarios },
      { concepto: "(−) Δ Otros activos circulantes", valor: (f) => f.deltaOtrosActivosCirculantes },
      { concepto: "(+) Δ Cuentas por pagar", valor: (f) => f.deltaCuentasPorPagar },
      { concepto: "(+) Δ Gastos acumulados", valor: (f) => f.deltaGastosAcumulados },
      { concepto: "(+) Δ ISR por pagar", valor: (f) => f.deltaIsrPorPagar },
      { concepto: "(+) Δ Otros pasivos circulantes", valor: (f) => f.deltaOtrosPasivosCirculantes },
    ],
    total: { concepto: "Flujo neto de operación", valor: (f) => f.flujoOperacion },
  },
  {
    titulo: "Actividades de inversión",
    lineas: [
      { concepto: "(−) Compra de activos fijos", valor: (f) => f.compraActivosFijos },
      { concepto: "(−) Compra de intangibles", valor: (f) => f.compraIntangibles },
      { concepto: "Variación neta de valores negociables", valor: (f) => f.variacionValoresNegociables },
      { concepto: "(−) Δ Inversiones a largo plazo", valor: (f) => f.variacionInversionesLargoPlazo },
      { concepto: "(−) Δ Otros activos no circulantes", valor: (f) => f.variacionOtrosActivosNoCirculantes },
      { concepto: "(±) Ajuste por bajas de activos", valor: (f) => f.ajusteBajas },
    ],
    total: { concepto: "Flujo neto de inversión", valor: (f) => f.flujoInversion },
  },
  {
    titulo: "Actividades de financiamiento",
    lineas: [
      { concepto: "(+) Δ Documentos por pagar", valor: (f) => f.deltaDocumentosPorPagar },
      { concepto: "(+) Δ Deuda a largo plazo, incluida su porción corriente", valor: (f) => f.deltaDeudaLargoPlazoMasPorcion },
      { concepto: "(+) Δ Otros pasivos a largo plazo", valor: (f) => f.deltaOtrosPasivosLargoPlazo },
      { concepto: "(+) Δ Capital social", valor: (f) => f.deltaCapitalSocial },
      { concepto: "(−) Dividendos pagados", valor: (f) => f.dividendosPagados },
    ],
    total: { concepto: "Flujo neto de financiamiento", valor: (f) => f.flujoFinanciamiento },
  },
];

/**
 * `true` si la línea es cero en ambos años y por tanto puede ocultarse.
 * Los totales nunca se ocultan: se muestran siempre.
 */
export function lineaVisible(linea: LineaFlujo, t: FlujoEfectivoAnual, t1: FlujoEfectivoAnual): boolean {
  return linea.valor(t) !== 0 || linea.valor(t1) !== 0;
}

/** Conciliación de caja de un solo año (los cinco campos del backend). */
function BloqueConciliacion({ anio, flujo }: { anio: number; flujo: FlujoEfectivoAnual }) {
  const estado = flujo.conciliacionCumple ? "ok" : "alerta";
  return (
    <aside
      className={`reporte-validacion ${estado === "ok" ? "reporte-ok" : "reporte-alerta"}`}
      aria-label={`Conciliación de caja de ${anio}`}
    >
      <h3>Conciliación de caja · {anio}</h3>
      <p className="reporte-validacion-estado">
        {estado === "ok"
          ? "✓ La conciliación de caja cuadra: la variación neta de efectivo coincide con el cambio en caja."
          : "✗ La conciliación de caja no cuadra: la variación neta de efectivo no coincide con el cambio en caja."}
      </p>
      <dl className="reporte-validacion-cifras">
        <div>
          <dt>Caja y bancos al inicio</dt>
          <dd>{formatearImporteMonetario(flujo.cajaInicio)}</dd>
        </div>
        <div>
          <dt>Variación neta de efectivo</dt>
          <dd>{formatearImporteMonetario(flujo.variacionNetaEfectivo)}</dd>
        </div>
        <div>
          <dt>Caja y bancos al final</dt>
          <dd>{formatearImporteMonetario(flujo.cajaFin)}</dd>
        </div>
        <div>
          <dt>Cambio en caja y bancos</dt>
          <dd>{formatearImporteMonetario(flujo.cambioCaja)}</dd>
        </div>
        <div>
          <dt>Diferencia</dt>
          <dd title={textoDiferenciaExacta(flujo.diferencia)}>
            {formatearImporteMonetario(flujo.diferencia)}
          </dd>
        </div>
      </dl>
      <p className="reporte-nota">
        La diferencia es informativa: no oculta el flujo ni impide calcular los
        demás módulos.
      </p>
    </aside>
  );
}

/**
 * Flujo de efectivo libre de un año, con el desglose de las líneas firmadas
 * del DTO. El FEL se publica tal como lo entrega el backend: la vista no
 * vuelve a restar ni a sumar.
 */
function BloqueFEL({
  anio,
  flujo,
}: {
  anio: number;
  flujo: FlujoEfectivoAnual;
}) {
  return (
    <div className="reporte-desplazamiento">
      <table className="reporte-tabla">
        <caption>Flujo de efectivo libre · {anio} (cifras en US$)</caption>
        <thead>
          <tr>
            <th scope="col">Concepto</th>
            <th scope="col">{anio}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Flujo de operación</th>
            <td className="reporte-num">{formatearImporteMonetario(flujo.flujoOperacion)}</td>
          </tr>
          <tr>
            <th scope="row">Compra de activos fijos (flujo firmado)</th>
            <td className="reporte-num">{formatearImporteMonetario(flujo.compraActivosFijos)}</td>
          </tr>
          <tr>
            <th scope="row">Dividendos pagados (flujo firmado)</th>
            <td className="reporte-num">{formatearImporteMonetario(flujo.dividendosPagados)}</td>
          </tr>
          <tr className="reporte-subtotal reporte-destacado">
            <th scope="row">Flujo de efectivo libre (FEL)</th>
            <td className="reporte-num">{formatearImporteMonetario(flujo.flujoEfectivoLibre)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Formulas() {
  return (
    <details className="reporte-formulas">
      <summary>Fórmulas del flujo de efectivo</summary>
      <ul>
        <li>
          Flujo neto de operación = utilidad neta + depreciación + amortización
          ± variaciones de activos y pasivos circulantes
        </li>
        <li>
          Flujo neto de inversión = compras de activos fijos e intangibles ±
          variaciones de inversiones ± ajuste por bajas de activos
        </li>
        <li>
          Flujo neto de financiamiento = variaciones de documentos por pagar,
          deuda a largo plazo (incluida su porción corriente, supuesto S5), otros
          pasivos a largo plazo y capital social − dividendos pagados
        </li>
        <li>
          Variación neta de efectivo = flujo de operación + flujo de inversión +
          flujo de financiamiento
        </li>
        <li>
          Cambio en caja y bancos = caja y bancos al final − caja y bancos al
          inicio
        </li>
        <li>
          Diferencia de conciliación = variación neta de efectivo − cambio en
          caja y bancos (debe ser 0)
        </li>
        <li>
          Flujo de efectivo libre = flujo de operación − compras de activos
          fijos − dividendos pagados. Los importes de compra y dividendos del
          desglose ya llevan signo; para reproducir la fórmula se suman sus
          aportes firmados (sin volver a restarlos).
        </li>
      </ul>
    </details>
  );
}

export function VistaFlujoEfectivo({
  resultado,
  desactualizada,
  onReintentar,
}: VistaFlujoEfectivoProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar el flujo de efectivo.
        Seleccione una empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa, flujoEfectivo } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const t = flujoEfectivo.t;
  const t1 = flujoEfectivo.t1;

  return (
    <section className="reporte" aria-labelledby="reporte-flujo-titulo">
      <div className="reporte-encabezado">
        <h2 id="reporte-flujo-titulo">Flujo de efectivo (método indirecto)</h2>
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
            {SECCIONES.map((seccion) => (
              <SeccionTabla key={seccion.titulo} seccion={seccion} t={t} t1={t1} />
            ))}
            <tr className="reporte-subtotal reporte-destacado">
              <th scope="row">Variación neta de efectivo</th>
              <td className="reporte-num">{formatearImporteMonetario(t.variacionNetaEfectivo)}</td>
              <td className="reporte-num">{formatearImporteMonetario(t1.variacionNetaEfectivo)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Conciliación de caja</h3>
      <BloqueConciliacion anio={anioT} flujo={t} />
      <BloqueConciliacion anio={anioT1} flujo={t1} />

      <h3>Flujo de efectivo libre (FEL)</h3>
      <p className="reporte-nota">
        Fórmula: flujo de operación menos compras de activos fijos menos
        dividendos pagados. La tabla presenta compras y dividendos con su signo
        de flujo; por ello se suman esos aportes firmados, sin volver a
        restarlos.
      </p>
      <BloqueFEL anio={anioT} flujo={t} />
      <BloqueFEL anio={anioT1} flujo={t1} />

      <Formulas />
    </section>
  );
}

/** Sección del flujo: encabezado, líneas visibles y total siempre visible. */
function SeccionTabla({
  seccion,
  t,
  t1,
}: {
  seccion: SeccionFlujo;
  t: FlujoEfectivoAnual;
  t1: FlujoEfectivoAnual;
}) {
  const lineas = seccion.lineas.filter((linea) => lineaVisible(linea, t, t1));
  return (
    <>
      <tr className="reporte-seccion">
        <th scope="rowgroup" colSpan={3}>{seccion.titulo}</th>
      </tr>
      {lineas.map((linea) => (
        <tr key={linea.concepto}>
          <th scope="row">{linea.concepto}</th>
          <td className="reporte-num">{formatearImporteMonetario(linea.valor(t))}</td>
          <td className="reporte-num">{formatearImporteMonetario(linea.valor(t1))}</td>
        </tr>
      ))}
      <tr className="reporte-subtotal">
        <th scope="row">{seccion.total.concepto}</th>
        <td className="reporte-num">{formatearImporteMonetario(seccion.total.valor(t))}</td>
        <td className="reporte-num">{formatearImporteMonetario(seccion.total.valor(t1))}</td>
      </tr>
    </>
  );
}
