/**
 * Pantalla 5.5 — Razones financieras, Du Pont y comentarios por categoría.
 *
 * Esta vista es solo composición: publica las tres partes ya verificadas
 * (`TablaRazones`, `DiagramaDupont` y `ComentariosRazones`) con el **mismo**
 * resultado del backend.
 *
 * Reglas de presentación:
 *
 * - La tabla recibe la industria E5 desde `datos.industria` únicamente cuando
 *   `datos.empresa` y `resultado.empresa` son la **misma** empresa. Si no
 *   coinciden, no se mezcla nada: la tabla se muestra con la industria como
 *   N/D y se avisa de que los promedios recibidos son de otra empresa.
 * - Si los datos crudos todavía no están disponibles, la tabla y el Du Pont
 *   siguen visibles; la columna de industria se muestra como N/D, sin inventar
 *   referencias.
 * - Sin resultado no se pinta ninguna tabla, caja de Du Pont ni comentario:
 *   se muestra un estado vacío honesto.
 * - Un descuadre o una validación fallida nunca bloquea la pantalla.
 * - El aviso de instantánea anterior mantiene visibles los números y ofrece el
 *   reintento global de lecturas cuando existe.
 * - El nombre y los años salen de la empresa del resultado; no hay valores
 *   fijos ni años quemados.
 *
 * No se importa ninguna función financiera de runtime del dominio: solo tipos
 * y los componentes presentacionales ya revisados.
 */

import type {
  DatosEmpresaLeidos,
  IndustriaLeida,
  ResultadoEmpresa,
} from "../api/consultas";
import { ComentariosRazones } from "./comentariosRazones";
import { DiagramaDupont } from "./DiagramaDupont";
import { TablaRazones } from "./TablaRazones";

/** Datos mínimos que necesita la pantalla, ya calculados por el backend. */
export interface VistaRazonesProps {
  readonly resultado: Pick<
    ResultadoEmpresa,
    "empresa" | "razones" | "dupont" | "comentarios"
  > | null;
  /**
   * Datos crudos de la empresa, de donde sale la industria E5. Debe
   * corresponder al mismo snapshot que `resultado`; si la empresa no coincide,
   * la vista no mezcla los promedios.
   */
  readonly datos: DatosEmpresaLeidos | null;
  /** `true` cuando la vista muestra una instantánea anterior a la última edición. */
  readonly desactualizada?: boolean;
  /** Reintento global de lecturas; si falta, el aviso no ofrece un botón inerte. */
  readonly onReintentar?: () => void;
}

/**
 * Industria que se puede mostrar junto al resultado.
 *
 * Devuelve la lista solo cuando los datos crudos pertenecen a la misma empresa
 * que el resultado. En cualquier otro caso devuelve una lista vacía: la tabla
 * mostrará N/D y el aviso correspondiente, sin mezclar empresas.
 */
export function industriaDelSnapshot(
  resultado: Pick<ResultadoEmpresa, "empresa">,
  datos: DatosEmpresaLeidos | null,
): readonly IndustriaLeida[] {
  if (!datos || datos.empresa.id !== resultado.empresa.id) return [];
  return datos.industria;
}

export function VistaRazones({
  resultado,
  datos,
  desactualizada,
  onReintentar,
}: VistaRazonesProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar las razones financieras, el
        Du Pont y los comentarios. Seleccione una empresa o espere a que
        terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const datosDelResultado =
    datos && datos.empresa.id === resultado.empresa.id ? datos : null;
  const industria = industriaDelSnapshot(resultado, datos);
  const datosDeOtraEmpresa = datos !== null && datosDelResultado === null;

  return (
    <section className="razones-vista" aria-labelledby="reporte-razones-titulo">
      <div className="reporte-encabezado">
        <h2 id="reporte-razones-titulo">Razones financieras y Du Pont</h2>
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

      {datosDeOtraEmpresa && (
        <p className="reporte-nota" role="status">
          Los promedios de industria recibidos pertenecen a otra empresa y no se
          mezclan con este resultado; la columna de industria se muestra como
          N/D.
        </p>
      )}
      {!datos && (
        <p className="reporte-nota" role="status">
          Los promedios de industria todavía no están disponibles; la columna de
          industria se muestra como N/D hasta que se carguen los datos de la
          empresa.
        </p>
      )}

      <TablaRazones resultado={resultado} industria={industria} />
      <DiagramaDupont resultado={resultado} />
      <ComentariosRazones resultado={resultado} />
    </section>
  );
}
