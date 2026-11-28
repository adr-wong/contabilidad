/**
 * Pantalla 5.5 (parte 2) — Diagrama visual de Du Pont (spec 03 §4).
 *
 * Reglas de presentación:
 *
 * - La única fuente de datos es `resultado.dupont` del backend (interfaz
 *   `DuPont` → `DupontAnual` para t y t−1) y `resultado.empresa` para el
 *   nombre y los años. La vista **no** recalcula el ROA, **no** recalcula el
 *   ROE, **no** recalcula el multiplicador ni **no** recalcula el control de
 *   coincidencia: publica exactamente los valores y el booleano `coincide`
 *   que entrega el DTO.
 * - La ecuación se publica en dos etapas autocontenidas; los conectores SVG
 *   son inline y decorativos, y el texto accesible conserva los operadores.
 * - Unidades: los porcentajes (margen, ROA, participación del capital, ROE) se muestran
 *   con dos decimales; las razones (rotación, multiplicador) también con dos
 *   decimales y con la unidad "veces". Un valor ausente se muestra como
 *   "N/D" en gris; un cero real se muestra como 0.00 (nunca como N/D).
 * - El control "ROE de Du Pont = ROE directo" tiene dos estados y los decide
 *   el backend: si ambos ROE están presentes, el símbolo es ✓ cuando
 *   `coincide` es verdadero y ✗ cuando es falso. Si cualquiera de los dos
 *   falta, **no** se muestra un estado de coincidencia: se muestra N/D,
 *   porque un ✗ sobre datos incompletos sería una alerta falsa.
 * - Un descuadre o una validación fallida nunca bloquea el diagrama: si hay
 *   resultado, el diagrama se muestra completo.
 * - Sin resultado no se pintan cajas de ceros: se muestra un estado
 *   explícito de vacío.
 *
 * No se importa ninguna función financiera de runtime del dominio: solo
 * tipos.
 */

import type { ResultadoEmpresa } from "../api/consultas";
import type { DupontAnual } from "../domain/dupont";
import { formatearRazon } from "./TablaRazones";

/** Datos mínimos que necesita el diagrama, ya calculados por el backend. */
export interface DiagramaDupontProps {
  readonly resultado: Pick<ResultadoEmpresa, "empresa" | "dupont"> | null;
}

/** Operadores de la cadena de Du Pont (spec 03 §4). */
type Operador = "x" | "igual" | "div" | "compara";

const SIMBOLO_OPERADOR: Readonly<Record<Operador, string>> = {
  x: "×",
  igual: "=",
  div: "÷",
  compara: "vs.",
};

/** Nombre legible del operador, para lectores de pantalla. */
const NOMBRE_OPERADOR: Readonly<Record<Operador, string>> = {
  x: "multiplicado por",
  igual: "igual a",
  div: "dividido por",
  compara: "comparado con",
};

/** `true` si el valor no existe y debe mostrarse como N/D en gris. */
function esNoDisponible(valor: number | null | undefined): boolean {
  return typeof valor !== "number" || !Number.isFinite(valor);
}

/**
 * Valor presentado de un nodo del diagrama.
 *
 * - `null` (o un valor no finito) → "N/D" (gris).
 * - Un cero real → "0.00" / "0.00%" (nunca N/D).
 * - Los porcentajes se escalan a escala humana con dos decimales; las
 *   razones se muestran con dos decimales y la unidad "veces".
 */
export function valorPresentado(
  valor: number | null | undefined,
  esPorcentaje: boolean,
): { readonly texto: string; readonly unidad: string; readonly nd: boolean } {
  if (esNoDisponible(valor)) {
    return { texto: "N/D", unidad: esPorcentaje ? "" : "veces", nd: true };
  }
  const numero = valor as number;
  return {
    texto: formatearRazon(numero, esPorcentaje),
    unidad: esPorcentaje ? "" : "veces",
    nd: false,
  };
}

/**
 * Texto accesible de un valor: "no disponible" cuando falta, con la unidad
 * solo cuando el valor existe.
 */
export function textoAccesible(
  valor: number | null | undefined,
  esPorcentaje: boolean,
): string {
  const { texto, unidad, nd } = valorPresentado(valor, esPorcentaje);
  if (nd) return "no disponible";
  return `${texto}${unidad ? ` ${unidad}` : ""}`;
}

/** Una caja del diagrama: etiqueta, valor, unidad y fórmula en palabras. */
function Caja({
  etiqueta,
  valor,
  esPorcentaje,
  formula,
}: {
  readonly etiqueta: string;
  readonly valor: number | null;
  readonly esPorcentaje: boolean;
  readonly formula: string;
}) {
  const { texto, unidad, nd } = valorPresentado(valor, esPorcentaje);
  return (
    <div
      className="dupont-caja"
      aria-label={`${etiqueta}: ${textoAccesible(valor, esPorcentaje)}`}
    >
      <span className="dupont-etiqueta">{etiqueta}</span>
      <span className={`dupont-valor cifra${nd ? " dupont-nd" : ""}`}>{texto}</span>
      {unidad && !nd && <span className="dupont-unidad">{unidad}</span>}
      <span className="dupont-formula">{formula}</span>
    </div>
  );
}

/** Conector decorativo entre dos cajas: flecha SVG inline + operador. */
function Conector({ operador }: { readonly operador: Operador }) {
  return (
    <div className="dupont-conector" aria-hidden="true">
      <svg
        className="dupont-flecha"
        viewBox="0 0 44 20"
        width="44"
        height="20"
        focusable="false"
        role="presentation"
      >
        <title>{NOMBRE_OPERADOR[operador]}</title>
        {/* Conector en el tono de tinta del sistema (--ink); el tono anterior
            (#35616a) pertenecía al tema viejo y ya no está en el sistema. */}
        <line x1="0" y1="10" x2="34" y2="10" stroke="#0a0b0d" strokeWidth="2" />
        <polygon points="34,4 44,10 34,16" fill="#0a0b0d" />
      </svg>
      <span className="dupont-operador">{SIMBOLO_OPERADOR[operador]}</span>
    </div>
  );
}

/**
 * Control "ROE de Du Pont = ROE directo" de un año.
 *
 * - Ambos ROE presentes → el estado lo decide `coincide` del backend (✓/✗).
 * - Falta alguno → N/D, sin estado de coincidencia (sería una alerta falsa).
 */
function Control({
  anio,
  datos,
}: {
  readonly anio: number;
  readonly datos: DupontAnual;
}) {
  const roe = datos.roe;
  const roeDirecto = datos.roeDirecto;
  const hayRoe = !esNoDisponible(roe);
  const hayDirecto = !esNoDisponible(roeDirecto);
  const textoRoe = hayRoe ? valorPresentado(roe, true).texto : "N/D";
  const textoDirecto = hayDirecto ? valorPresentado(roeDirecto, true).texto : "N/D";

  if (!hayRoe || !hayDirecto) {
    return (
      <p className="dupont-control dupont-control-nd" role="status">
        Control {anio} · ROE Du Pont ({textoRoe}) y ROE directo ({textoDirecto}):
        N/D. Falta alguno de los dos, así que no se afirma ni se descarta la
        coincidencia.
      </p>
    );
  }

  const ok = datos.coincide;

  return (
    <p
      className={`dupont-control ${ok ? "reporte-ok" : "reporte-alerta"}`}
      role="status"
    >
      {ok ? "✓" : "✗"} Control {anio} · ROE Du Pont ({textoRoe}){" "}
      {ok ? "coincide con" : "no coincide con"} el ROE directo ({textoDirecto}).
    </p>
  );
}

/** Diagrama completo de un año. */
function DiagramaAnio({
  anio,
  datos,
}: {
  readonly anio: number;
  readonly datos: DupontAnual;
}) {
  return (
    <article className="dupont-anio" aria-label={`Descomposición de Du Pont de ${anio}`}>
      <h3 className="dupont-anio-titulo">Du Pont · {anio}</h3>

      <div className="dupont-cadena" role="group" aria-label="Etapa 1: Margen de utilidad multiplicado por rotación de activos totales es igual a ROA">
        <div className="dupont-etapa dupont-etapa-roa">
        <Caja
          etiqueta="Margen de utilidad"
          valor={datos.margen}
          esPorcentaje
          formula="Utilidad neta ÷ ventas netas"
        />
        <Conector operador="x" />
        <Caja
          etiqueta="Rotación de activos totales"
          valor={datos.rotacionActivos}
          esPorcentaje={false}
          formula="Ventas netas ÷ activos totales"
        />
        <Conector operador="igual" />
        <Caja
          etiqueta="ROA"
          valor={datos.roa}
          esPorcentaje
          formula="Margen × rotación de activos totales"
        />
        </div>
        <div className="dupont-etapa dupont-etapa-roe" role="group" aria-label="Etapa 2: ROA dividido por participación del capital es igual a ROE">
        <Caja etiqueta="ROA" valor={datos.roa} esPorcentaje formula="Margen × rotación de activos totales" />
        <Conector operador="div" />
        <Caja etiqueta="Participación del capital" valor={datos.participacionCapital} esPorcentaje formula="1 − D/A" />
        <Conector operador="igual" />
        <Caja
          etiqueta="ROE"
          valor={datos.roe}
          esPorcentaje
          formula="ROA ÷ participación del capital"
        />
        </div>
        <div className="dupont-etapa dupont-etapa-directo" role="group" aria-label="ROE directo para comparación">
        <Conector operador="compara" />
        <Caja
          etiqueta="ROE directo (razón 3)"
          valor={datos.roeDirecto}
          esPorcentaje
          formula="Utilidad neta ÷ capital contable"
        />
        </div>
        <div className="dupont-informativos" role="group" aria-label={`Datos informativos, no usados como divisor: deudas a activos totales ${textoAccesible(datos.deudasActivos, true)}; multiplicador de apalancamiento ${textoAccesible(datos.multiplicador, false)}`}>
          <span>Dato informativo · Deudas a activos totales: <strong>{valorPresentado(datos.deudasActivos, true).texto}</strong></span>
          <span>Dato informativo · Multiplicador de apalancamiento: <strong>{valorPresentado(datos.multiplicador, false).texto}{esNoDisponible(datos.multiplicador) ? "" : " veces"}</strong></span>
        </div>
      </div>

      <Control anio={anio} datos={datos} />
    </article>
  );
}

export function DiagramaDupont({ resultado }: DiagramaDupontProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar el Du Pont. Seleccione una
        empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa, dupont } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;

  return (
    <section className="reporte dupont" aria-labelledby="dupont-titulo">
      <div className="reporte-encabezado">
        <h2 id="dupont-titulo">Diagrama de Du Pont</h2>
        <p>
          {empresa.nombre} · {anioT} y {anioT1}
        </p>
      </div>

      <p className="reporte-nota">
          Margen × rotación de activos totales = ROA; ROA ÷ participación del
          capital = ROE. D/A y el multiplicador se muestran aparte. Todos los valores y el control de coincidencia los calcula el
        backend: esta vista los publica sin recalcularlos.
      </p>

      <DiagramaAnio anio={anioT1} datos={dupont.t1} />
      <DiagramaAnio anio={anioT} datos={dupont.t} />
    </section>
  );
}
