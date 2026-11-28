/**
 * Pantalla 5.3 — Balance general comparativo (módulo 3).
 *
 * Reglas de presentación:
 *
 * - Las filas, su orden, sus importes t / t−1 y la variación horizontal
 *   salen **tal cual** de `resultado.horizontalVertical.balance` (backend). La
 *   UI no re-agrega saldos, no recalcula subtotales y no inventa nombres.
 * - La conciliación de utilidades retenidas se publica completa (t y t−1)
 *   con los campos que entrega `resultado.conciliacionUtilidades`, incluidas
 *   las diferencias: no se ocultan ni se "arreglan".
 * - El control de cuadre Activos = Pasivos + Capital usa exclusivamente la
 *   validación VA-2 (periodo actual) y VA-3 (periodo anterior) del backend:
 *   su estado, sus totales y su diferencia. La diferencia se publica con la
 *   diferencia real del backend (con precisión sub-dólar cuando corresponde).
 * - Un descuadre **no bloquea**: la tabla, la conciliación y los gráficos
 *   siguen visibles aunque VA-2/VA-3 no cumplan.
 * - Sin resultado no se pinta una tabla de ceros: se muestra un estado
 *   explícito de carga/vacío.
 *
 * No se importa ninguna función financiera de runtime del dominio: solo
 * tipos. Los importes se formatean con los formateadores compartidos del
 * frontend (`formatearUsd` y `formatearImporteMonetario`).
 */

import type { ResultadoEmpresa, ValidacionEmpresa } from "../api/consultas";
import type { ConciliacionUR } from "../domain/balance-general";
import type { FilaAnalisis } from "../domain/horizontal-vertical";
import type { ResultadoVA2, ResultadoVA3 } from "../domain/validaciones-balance";
import { formatearUsd } from "./EstadoBalance";
import { nombreValidacion } from "./nombre-validacion";
import { formatearImporteMonetario } from "./VistaEstadoResultados";

/** Datos mínimos que necesita la pantalla, ya calculados por el backend. */
export interface VistaBalanceGeneralProps {
  readonly resultado: Pick<
    ResultadoEmpresa,
    "empresa" | "horizontalVertical" | "conciliacionUtilidades" | "validaciones"
  > | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

function esVA2(validacion: ValidacionEmpresa): validacion is ResultadoVA2 {
  return validacion.id === "VA-2";
}

function esVA3(validacion: ValidacionEmpresa): validacion is ResultadoVA3 {
  return validacion.id === "VA-3";
}

/** Clase CSS de la fila: los subtotales llevan la marca de total. */
function clasesDeFila(fila: FilaAnalisis): string | undefined {
  return fila.esSubtotal ? "reporte-subtotal" : undefined;
}

interface SeccionPresentacion {
  readonly titulo: string;
  readonly elementos: readonly ({ readonly rubro: RubroNoNulo } | { readonly clave: string })[];
}

type RubroNoNulo = Exclude<FilaAnalisis["rubro"], null>;

const SECCIONES_BALANCE: readonly SeccionPresentacion[] = [
  { titulo: "Activos circulantes", elementos: [
    { rubro: "AC-CAJA" }, { clave: "caja" },
    { rubro: "AC-VALNEG" }, { clave: "valoresNegociables" },
    { rubro: "AC-CXC" }, { rubro: "AC-ESTIM" }, { clave: "cuentasPorCobrarNetas" },
    { rubro: "AC-INV" }, { clave: "inventarios" },
    { rubro: "AC-OTROS" }, { clave: "otrosActivosCirculantes" },
    { clave: "activosCirculantes" },
  ] },
  { titulo: "Activos fijos", elementos: [
    { rubro: "AF-BRUTO" }, { clave: "activosFijosBrutos" },
    { rubro: "AF-DEPACUM" }, { clave: "depreciacionAcumulada" },
    { clave: "activosFijosNetos" },
  ] },
  { titulo: "Otros activos", elementos: [
    { rubro: "OA-INTANG" }, { clave: "intangiblesBrutos" },
    { rubro: "OA-AMORTACUM" }, { clave: "amortizacionAcumulada" },
    { rubro: "OA-INVLP" }, { clave: "inversionesLargoPlazo" },
    { rubro: "OA-OTROS" }, { clave: "otrosActivosNoCirculantes" },
    { clave: "otrosActivos" }, { clave: "totalActivos" },
  ] },
  { titulo: "Pasivos circulantes", elementos: [
    { rubro: "PC-CXP" }, { clave: "cuentasPorPagar" },
    { rubro: "PC-DOCS" }, { clave: "documentosPorPagar" },
    { rubro: "PC-GASTACUM" }, { clave: "gastosAcumulados" },
    { rubro: "PC-ISR" }, { clave: "isrPorPagar" },
    { rubro: "PC-PORCLP" }, { clave: "porcionCorrienteDeudaLP" },
    { rubro: "PC-DIVPAGAR" }, { clave: "dividendosPorPagar" },
    { rubro: "PC-OTROS" }, { clave: "otrosPasivosCirculantes" },
    { clave: "pasivosCirculantes" },
  ] },
  { titulo: "Pasivos a largo plazo", elementos: [
    { rubro: "PLP-DEUDA" }, { clave: "deudaLargoPlazo" },
    { rubro: "PLP-OTROS" }, { clave: "otrosPasivosLargoPlazo" },
    { clave: "pasivosLargoPlazo" }, { clave: "totalPasivos" },
  ] },
  { titulo: "Capital contable", elementos: [
    { rubro: "CAP-SOCIAL" }, { clave: "capitalSocial" },
    { rubro: "CAP-UR" }, { clave: "utilidadesRetenidas" },
    { clave: "totalCapital" }, { clave: "totalPasivosYCapital" },
  ] },
];

const ETIQUETAS_SUBTOTALES: Readonly<Record<string, string>> = {
  caja: "Caja y bancos (subtotal)",
  valoresNegociables: "Valores negociables (subtotal)",
  cuentasPorCobrarNetas: "Cuentas por cobrar netas (subtotal)",
  inventarios: "Inventarios (subtotal)",
  otrosActivosCirculantes: "Otros activos circulantes (subtotal)",
  activosFijosBrutos: "Activos fijos brutos (subtotal)",
  depreciacionAcumulada: "(−) Depreciación acumulada (subtotal DTO: magnitud a restar)",
  intangiblesBrutos: "Activos intangibles brutos (subtotal)",
  amortizacionAcumulada: "(−) Amortización acumulada (subtotal DTO: magnitud a restar)",
  inversionesLargoPlazo: "Inversiones a largo plazo (subtotal)",
  otrosActivosNoCirculantes: "Otros activos no circulantes (subtotal)",
  cuentasPorPagar: "Cuentas por pagar (subtotal)",
  documentosPorPagar: "Documentos por pagar (subtotal)",
  gastosAcumulados: "Gastos acumulados (subtotal)",
  isrPorPagar: "ISR por pagar (subtotal; ajuste S2 incorporado solo en t)",
  porcionCorrienteDeudaLP: "Porción corriente deuda LP (subtotal)",
  dividendosPorPagar: "Dividendos por pagar (subtotal)",
  otrosPasivosCirculantes: "Otros pasivos circulantes (subtotal)",
  deudaLargoPlazo: "Deuda a largo plazo (subtotal)",
  otrosPasivosLargoPlazo: "Otros pasivos a largo plazo (subtotal)",
  capitalSocial: "Capital social (subtotal)",
  utilidadesRetenidas: "Utilidades retenidas (saldo cerrado en t; saldo final almacenado en t−1)",
};

function nombrePresentacion(fila: FilaAnalisis): string {
  if (fila.esSubtotal) return ETIQUETAS_SUBTOTALES[fila.clave] ?? fila.nombre;
  if (fila.rubro === "AC-CXC") return `${fila.nombre} (cuenta por cobrar bruta)`;
  if (fila.rubro === "AC-ESTIM") return `(−) ${fila.nombre} (estimación que se resta)`;
  if (fila.rubro === "AF-DEPACUM") return `${fila.nombre} (cuenta DTO: saldo acreedor negativo)`;
  if (fila.rubro === "OA-AMORTACUM") return `${fila.nombre} (cuenta DTO: saldo acreedor negativo)`;
  if (fila.rubro === "CAP-UR") return `${fila.nombre} (saldo inicial antes del cierre en t)`;
  if (fila.rubro === "PC-ISR") return `${fila.nombre} (saldo de balanza; el ajuste S2 se incorpora al subtotal de t)`;
  return fila.nombre;
}

type FilaPresentada = { readonly tipo: "seccion"; readonly titulo: string } | { readonly tipo: "fila"; readonly fila: FilaAnalisis };

function filasEnOrdenDeBalance(filas: readonly FilaAnalisis[]): readonly FilaPresentada[] {
  const cuentasPorRubro = new Map<string, FilaAnalisis[]>();
  const subtotales = new Map<string, FilaAnalisis>();
  for (const fila of filas) {
    if (fila.esSubtotal) subtotales.set(fila.clave, fila);
    else if (fila.rubro) {
      const grupo = cuentasPorRubro.get(fila.rubro) ?? [];
      grupo.push(fila);
      cuentasPorRubro.set(fila.rubro, grupo);
    }
  }
  const ordenadas: FilaPresentada[] = [];
  const usadas = new Set<FilaAnalisis>();
  for (const seccion of SECCIONES_BALANCE) {
    ordenadas.push({ tipo: "seccion", titulo: seccion.titulo });
    for (const elemento of seccion.elementos) {
      if ("rubro" in elemento) {
        for (const fila of cuentasPorRubro.get(elemento.rubro) ?? []) {
          ordenadas.push({ tipo: "fila", fila });
          usadas.add(fila);
        }
      } else {
        const fila = subtotales.get(elemento.clave);
        if (fila) {
          ordenadas.push({ tipo: "fila", fila });
          usadas.add(fila);
        }
      }
    }
  }
  // Mantiene cualquier rubro/campo futuro visible en lugar de descartarlo.
  for (const fila of filas) if (!usadas.has(fila)) ordenadas.push({ tipo: "fila", fila });
  return ordenadas;
}

function textoDiferenciaExacta(valor: number): string {
  return `Diferencia exacta: US$ ${String(valor)}`;
}

/**
 * Control de cuadre de un periodo: Activos = Pasivos + Capital.
 *
 * Todos los importes y el estado (cumple / no cumple) se toman de la
 * validación del backend. La diferencia se muestra con precisión suficiente
 * para que un descuadre sub-dólar no aparezca como un cero falso.
 */
function BloqueCuadre({
  validacion,
  anio,
  etiquetaAnio,
}: {
  validacion: ResultadoVA2 | ResultadoVA3;
  anio: number;
  etiquetaAnio: string;
}) {
  return (
    <aside
      className={`reporte-validacion ${validacion.cumple ? "reporte-ok" : "reporte-alerta"}`}
      aria-label={`Control de cuadre: ${nombreValidacion(validacion.id)} del balance (${etiquetaAnio}, ${anio})`}
    >
      <h3>
        Activos = Pasivos + Capital · {nombreValidacion(validacion.id)} · {etiquetaAnio} ({anio})
      </h3>
      <p className="reporte-validacion-estado">
        {validacion.cumple
          ? "✓ El balance cuadra: los activos igualan a los pasivos más el capital."
          : "✗ El balance no cuadra: los activos no igualan a los pasivos más el capital."}
      </p>
      <dl className="reporte-validacion-cifras">
        <div>
          <dt>Total activos</dt>
          <dd>{formatearUsd(validacion.totalActivos)}</dd>
        </div>
        <div>
          <dt>Total pasivos y capital</dt>
          <dd>{formatearUsd(validacion.totalPasivosYCapital)}</dd>
        </div>
        <div>
          <dt>Diferencia</dt>
          <dd title={textoDiferenciaExacta(validacion.diferencia)}>
            {formatearImporteMonetario(validacion.diferencia)}
          </dd>
        </div>
      </dl>
      <p className="reporte-nota">
        El descuadre es informativo: no oculta el balance ni impide calcular
        los demás módulos.
      </p>
    </aside>
  );
}

/** Una línea de la conciliación de utilidades retenidas de un año. */
interface LineaConciliacion {
  readonly concepto: string;
  readonly valor: (datos: ConciliacionUR) => number;
}

const LINEAS_CONCILIACION: readonly LineaConciliacion[] = [
  { concepto: "Saldo inicial", valor: (datos) => datos.saldoInicial },
  { concepto: "(+) Utilidad neta", valor: (datos) => datos.utilidadNeta },
  { concepto: "(−) Dividendos declarados", valor: (datos) => datos.dividendosDeclarados },
  { concepto: "Saldo final calculado", valor: (datos) => datos.saldoFinalCalculado },
  { concepto: "Saldo en balance", valor: (datos) => datos.saldoEnBalance },
  { concepto: "Diferencia", valor: (datos) => datos.diferencia },
];

/**
 * Conciliación de utilidades retenidas de t y t−1.
 *
 * Los seis campos de cada año se muestran tal como los entrega el backend,
 * diferencias incluidas. El signo de los dividendos declarados no se altera:
 * se presenta el valor recibido.
 */
function BloqueConciliacion({
  empresa,
  anioT,
  anioT1,
  conciliacion,
}: {
  empresa: string;
  anioT: number;
  anioT1: number;
  conciliacion: { readonly t: ConciliacionUR; readonly t1: ConciliacionUR };
}) {
  return (
    <div className="reporte-desplazamiento">
      <table className="reporte-tabla">
        <caption>
          Conciliación de utilidades retenidas — {empresa} (cifras en US$)
        </caption>
        <thead>
          <tr>
            <th scope="col">Concepto</th>
            <th scope="col">{anioT}</th>
            <th scope="col">{anioT1}</th>
          </tr>
        </thead>
        <tbody>
          {LINEAS_CONCILIACION.map((linea) => (
            <tr
              key={linea.concepto}
              className={
                linea.concepto === "Saldo final calculado" || linea.concepto === "Diferencia"
                  ? "reporte-subtotal"
                  : undefined
              }
            >
              <th scope="row">{linea.concepto}</th>
              <td className="reporte-num">
                {formatearImporteMonetario(linea.valor(conciliacion.t))}
              </td>
              <td className="reporte-num">
                {formatearImporteMonetario(linea.valor(conciliacion.t1))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Formulas() {
  return (
    <details className="reporte-formulas">
      <summary>Fórmulas del balance general</summary>
      <ul>
        <li>
          Cuentas por cobrar netas = cuentas por cobrar − estimación incobrable
        </li>
        <li>
          Activos fijos netos = activos fijos brutos − depreciación acumulada
        </li>
        <li>
          Otros activos = intangibles brutos − amortización acumulada +
          inversiones a largo plazo + otros activos no circulantes
        </li>
        <li>
          Total activos = activos circulantes + activos fijos netos + otros
          activos
        </li>
        <li>
          Total pasivos = pasivos circulantes + pasivos a largo plazo
        </li>
        <li>
          Total capital contable = capital social + utilidades retenidas
        </li>
        <li>
          Saldo final de utilidades retenidas = saldo inicial + utilidad neta −
          dividendos declarados
        </li>
      </ul>
    </details>
  );
}

export function VistaBalanceGeneral({
  resultado,
  desactualizada,
  onReintentar,
}: VistaBalanceGeneralProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar el balance general.
        Seleccione una empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa, horizontalVertical, conciliacionUtilidades, validaciones } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const filas = filasEnOrdenDeBalance(horizontalVertical.balance);
  const controlT = validaciones.find(esVA2) ?? null;
  const controlT1 = validaciones.find(esVA3) ?? null;

  return (
    <section className="reporte" aria-labelledby="reporte-balance-titulo">
      <div className="reporte-encabezado">
        <h2 id="reporte-balance-titulo">Balance general comparativo</h2>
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
              <th scope="col">Variación</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((item, indice) => item.tipo === "seccion" ? (
              <tr key={`seccion:${item.titulo}`} className="reporte-seccion">
                <th scope="rowgroup" colSpan={4}>{item.titulo}</th>
              </tr>
            ) : (
              <tr key={`${item.fila.clave}:${indice}`} className={clasesDeFila(item.fila)}>
                <th scope="row">{nombrePresentacion(item.fila)}</th>
                <td className="reporte-num">{formatearImporteMonetario(item.fila.valorT)}</td>
                <td className="reporte-num">{formatearImporteMonetario(item.fila.valorT1)}</td>
                <td className="reporte-num">
                  {formatearImporteMonetario(item.fila.horizontal.absoluta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {controlT && (
        <BloqueCuadre validacion={controlT} anio={anioT} etiquetaAnio="t" />
      )}
      {!controlT && <p role="status" className="reporte-nota">{nombreValidacion("VA-2")} (cuadre del periodo actual): N/D; sin resultado de la validación.</p>}
      {controlT1 && (
        <BloqueCuadre validacion={controlT1} anio={anioT1} etiquetaAnio="t−1" />
      )}
      {!controlT1 && <p role="status" className="reporte-nota">{nombreValidacion("VA-3")} (cuadre del periodo anterior): N/D; sin resultado de la validación.</p>}

      <h3>Conciliación de utilidades retenidas</h3>
      <BloqueConciliacion
        empresa={empresa.nombre}
        anioT={anioT}
        anioT1={anioT1}
        conciliacion={conciliacionUtilidades}
      />

      <Formulas />
    </section>
  );
}
