/**
 * Pantalla 5.8 — Prueba de validación del año t−1 (VA-9).
 *
 * Reglas de presentación (spec 01 §4 y prompt de diseño §5.8):
 *
 * - La fuente única es el resultado de **VA-9** que el backend calculó
 *   (`resultado.validaciones`): cada fila trae la cifra calculada de t−1, la
 *   cifra publicada (entrada E7), la diferencia y si cumple. La vista no
 *   recalcula ni redondea por su cuenta: usa la precisión de publicación de
 *   cada clave (montos al dólar, utilidad por acción con dos decimales).
 * - El **resumen es dinámico**: "N de M cifras coinciden", con el número de
 *   diferencias y el estado ✓/✗.
 * - Las claves publicadas que no pertenecen al catálogo se **reportan**, no se
 *   silencian: son diferencias de la prueba.
 * - Cuando E7 está vacío la prueba **no aplica**: se dice con claridad y no
 *   se muestra una tabla de ceros.
 * - La prueba nunca bloquea: los números del resto de la aplicación siguen
 *   visibles aunque la validación falle.
 */

import type { ResultadoEmpresa } from "../api/consultas";
import {
  CLAVES_PUBLICADAS_T1,
  type FilaVA9,
  type ResultadoVA9,
} from "../domain/validaciones-t1";
import { formatearUsd } from "./EstadoBalance";

const formatoDosDecimales = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
});

/** `true` si el resultado de validación corresponde a VA-9. */
function esVA9(validacion: { readonly id: string }): validacion is ResultadoVA9 {
  return validacion.id === "VA-9";
}

/**
 * Decimales con los que se publica una cifra: los del catálogo explícito de
 * claves (0 para los montos, 2 para la utilidad por acción).
 */
function decimalesDe(clave: string): number {
  return CLAVES_PUBLICADAS_T1[clave]?.decimales ?? 0;
}

/** Formatea una cifra de la prueba según su precisión de publicación. */
function formatearCifra(valor: number | null, decimales: number): string {
  if (valor === null) return "N/D";
  if (decimales > 0) return formatoDosDecimales.format(valor);
  return formatearUsd(valor);
}

export interface VistaValidacionT1Props {
  readonly resultado: Pick<ResultadoEmpresa, "empresa" | "validaciones"> | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

export function VistaValidacionT1({
  resultado,
  desactualizada,
  onReintentar,
}: VistaValidacionT1Props) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar la prueba de validación t−1.
        Seleccione una empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa, validaciones } = resultado;
  const anioT1 = empresa.anioT - 1;
  const va9 = validaciones.find(esVA9) ?? null;

  return (
    <section className="reporte validacion-t1" aria-labelledby="validacion-t1-titulo">
      <div className="reporte-encabezado">
        <h2 id="validacion-t1-titulo">Prueba de validación del año anterior</h2>
        <p>
          {empresa.nombre} · cifras calculadas de {anioT1} contra las cifras
          publicadas de {anioT1}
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

      {!va9 ? (
        <p className="reporte-vacio" role="status">
          No hay resultado de la prueba de validación t−1 para esta empresa.
        </p>
      ) : !va9.aplica ? (
        <p className="reporte-vacio" role="status">
          La prueba de validación t−1 no aplica: no hay cifras publicadas de {anioT1}
          capturadas. Capture las cifras publicadas en la pantalla de captura
          para compararlas con las calculadas.
        </p>
      ) : (
        <>
          <p
            className={
              va9.cumple ? "reporte-control reporte-ok" : "reporte-control reporte-alerta"
            }
          >
            {va9.filas.filter((fila) => fila.cumple).length} de {va9.filas.length} cifras
            coinciden · {va9.numeroDiferencias} diferencias
          </p>

          <div className="reporte-desplazamiento">
            <table className="reporte-tabla validacion-t1-tabla">
              <caption>
                Cifras calculadas contra cifras publicadas de {anioT1}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="texto">Concepto</th>
                  <th scope="col">Calculado</th>
                  <th scope="col">Publicado</th>
                  <th scope="col">Diferencia</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {va9.filas.map((fila) => (
                  <FilaValidacion key={fila.clave} fila={fila} />
                ))}
                {va9.clavesDesconocidas.map((clave) => (
                  <tr key={`desconocida:${clave}`} className="reporte-alerta">
                    <th scope="row">Clave publicada sin catálogo: {clave}</th>
                    <td className="reporte-num">N/D</td>
                    <td className="reporte-num">N/D</td>
                    <td className="reporte-num">N/D</td>
                    <td className="reporte-num">✗ No coincide (clave desconocida)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="reporte-nota">
            La comparación respeta la precisión de publicación de cada cifra:
            los montos se comparan al dólar y la utilidad por acción con dos
            decimales. Las claves publicadas que no pertenecen al catálogo se
            reportan como diferencia y no se descartan.
          </p>
        </>
      )}
    </section>
  );
}

/** Una fila de la tabla de la prueba de validación. */
function FilaValidacion({ fila }: { readonly fila: FilaVA9 }) {
  const decimales = decimalesDe(fila.clave);
  return (
    <tr className={fila.cumple ? "reporte-ok" : "reporte-alerta"}>
      <th scope="row">{fila.etiqueta}</th>
      <td className="reporte-num">{formatearCifra(fila.calculado, decimales)}</td>
      <td className="reporte-num">{formatearCifra(fila.publicado, decimales)}</td>
      <td className="reporte-num">{formatearCifra(fila.diferencia, decimales)}</td>
      <td className="reporte-num">
        {fila.cumple ? "✓ Coincide" : "✗ No coincide"}
      </td>
    </tr>
  );
}
