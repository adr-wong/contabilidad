/**
 * Pantalla 5.5 (parte 1) — Tabla de las 13 razones financieras con semáforo.
 *
 * Reglas de presentación (spec 03 §2–§3 y prompt de diseño §5.5):
 *
 * - Las 13 razones, su orden, sus valores y **su semáforo** salen del
 *   backend (`resultado.razones`). La vista no recalcula ninguna razón, no
 *   recalcula la desviación contra la industria y no recalcula el semáforo:
 *   el color que se muestra es el del DTO, aunque el criterio del motor
 *   cambiara después.
 * - Los promedios de industria llegan como datos capturados (E5) y se
 *   muestran con la misma unidad que la razón a la que corresponden
 *   (porcentaje o razón). Si no hay referencia o es cero, se muestra "N/D"
 *   y el semáforo que el backend asignó ("sin referencia"), nunca un éxito
 *   inventado.
 * - La fórmula de cada razón es **texto** del catálogo de la spec 03 §2,
 *   escrito en palabras y asociado por código, no por posición en la fila.
 * - La tendencia es la del backend. La flecha sigue la dirección "mejor si"
 *   de la razón (una razón que debe bajar y mejora se marca con flecha
 *   hacia abajo) y el color depende de si el movimiento **mejora** o
 *   **empeora**, no de si el número subió.
 * - El contador por color cuenta el semáforo **del año actual** tal como
 *   viene en el DTO.
 * - Un descuadre o una validación fallida nunca bloquea la tabla: si hay
 *   resultado, la tabla se muestra completa.
 * - La razón rápida alternativa (dato informativo, spec 03 §2 nota S6) se
 *   muestra tal como llega del backend, con dos decimales; si el backend no
 *   la publica (N/D), se dice N/D con la nota del denominador 0 y no se
 *   calcula ni se estima nada en la interfaz.
 * - Sin resultado no se pinta una tabla de ceros: se muestra un estado
 *   explícito de vacío.
 */

import type { IndustriaLeida, ResultadoEmpresa } from "../api/consultas";
import type { ColorSemaforo, CodigoRazon, RazonCalculada } from "../domain/razones";

/** Datos mínimos que necesita la tabla, ya calculados por el backend. */
export interface TablaRazonesProps {
  readonly resultado: Pick<ResultadoEmpresa, "empresa" | "razones"> | null;
  /** Promedios de industria capturados (E5); pueden estar vacíos o en cero. */
  readonly industria: readonly IndustriaLeida[];
}

/**
 * Fórmulas del catálogo de la spec 03 §2, escritas en palabras y asociadas
 * por código. Es texto: la vista no calcula nada a partir de él.
 */
export const FORMULAS_RAZONES: Readonly<Record<CodigoRazon, string>> = {
  margenUtilidad: "Utilidad neta ÷ ventas netas",
  roa: "Utilidad neta ÷ activos totales",
  roe: "Utilidad neta ÷ capital contable",
  rotacionCxc: "Ventas netas ÷ cuentas por cobrar netas",
  periodoPromedioCobranza: "Cuentas por cobrar netas ÷ (ventas netas ÷ días del año)",
  rotacionInventario: "Ventas netas ÷ inventario total",
  rotacionActivosFijos: "Ventas netas ÷ activos fijos netos",
  rotacionActivosTotales: "Ventas netas ÷ activos totales",
  razonCirculante: "Activos circulantes ÷ pasivos circulantes",
  razonRapida: "(Activos circulantes − inventarios) ÷ pasivos circulantes",
  deudasActivos: "Pasivo total ÷ activos totales",
  interesGanado: "Utilidad de operación ÷ gastos por intereses",
  coberturaCargosFijos:
    "(Utilidad de operación + arrendamientos) ÷ (gastos por intereses + arrendamientos)",
};

/** Categorías del catálogo, en el orden de la spec 03 §2. */
export const CATEGORIAS_RAZONES: readonly string[] = [
  "Rentabilidad",
  "Utilización de activos",
  "Liquidez",
  "Utilización de deudas",
];

const TEXTO_SEMAFORO: Readonly<Record<ColorSemaforo, string>> = {
  verde: "Verde",
  amarillo: "Amarillo",
  rojo: "Rojo",
  gris: "Sin referencia",
};

const formatoNumero = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
});

/**
 * Formatea el valor de una razón o de la industria.
 *
 * - Los porcentajes se muestran en escala humana con dos decimales
 *   (0.0224 → "2.24%").
 * - Las razones y los días se muestran con dos decimales (1.8 → "1.80").
 * - El signo se conserva; los valores ausentes se muestran como "N/D".
 */
export function formatearRazon(
  valor: number | null | undefined,
  esPorcentaje: boolean,
): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "N/D";
  const base = esPorcentaje ? Number((valor * 100).toPrecision(15)) : valor;
  const texto = formatoNumero.format(base === 0 ? 0 : base);
  return esPorcentaje ? `${texto}%` : texto;
}

/**
 * Texto del semáforo del backend. El gris significa "sin referencia"
 * (falta el promedio de industria o la razón es N/D).
 */
export function textoSemaforo(color: ColorSemaforo): string {
  return TEXTO_SEMAFORO[color] ?? TEXTO_SEMAFORO.gris;
}

/**
 * Cuenta por color el semáforo **del año actual** de las razones recibidas.
 * No recalcula nada: cuenta el color que viene en el DTO.
 */
export function contarSemaforos(
  razones: readonly RazonCalculada[],
): Readonly<Record<ColorSemaforo, number>> {
  const conteo: Record<ColorSemaforo, number> = { verde: 0, amarillo: 0, rojo: 0, gris: 0 };
  for (const razon of razones) {
    conteo[razon.t.semaforo] += 1;
  }
  return conteo;
}

interface TendenciaPresentada {
  readonly flecha: string;
  readonly texto: string;
  readonly clase: string;
  readonly descripcion: string;
}

/**
 * Flecha, texto y color de la tendencia.
 *
 * La flecha sigue la dirección "mejor si" de la razón: si la razón mejora,
 * la flecha apunta al sentido favorable (↑ en las que deben subir, ↓ en las
 * que deben bajar); si empeora, apunta al sentido contrario. El color depende
 * de la mejora, nunca de que el número haya subido.
 */
export function tendenciaPresentada(razon: RazonCalculada): TendenciaPresentada {
  const sube = razon.mejorSi === "sube";
  switch (razon.tendencia) {
    case "mejora":
      return {
        flecha: sube ? "↑" : "↓",
        texto: "Mejora",
        clase: "semaforo-verde",
        descripcion: sube
          ? "Mejora: la razón sube respecto de t−1"
          : "Mejora: la razón baja respecto de t−1",
      };
    case "empeora":
      return {
        flecha: sube ? "↓" : "↑",
        texto: "Empeora",
        clase: "semaforo-rojo",
        descripcion: sube
          ? "Empeora: la razón baja respecto de t−1"
          : "Empeora: la razón sube respecto de t−1",
      };
    case "sinCambio":
      return {
        flecha: "→",
        texto: "Sin cambio",
        clase: "semaforo-gris",
        descripcion: "Sin cambio respecto de t−1",
      };
    default:
      return {
        flecha: "",
        texto: "Sin dato",
        clase: "semaforo-gris",
        descripcion: "Sin dato: no hay valores comparables de t−1 y t",
      };
  }
}

/** `true` si el valor no existe y debe mostrarse como N/D en gris. */
function esNoDisponible(valor: number | null | undefined): boolean {
  return typeof valor !== "number" || !Number.isFinite(valor);
}

/**
 * Clase de una celda numérica: alineada a la derecha, en tipografía mono
 * tabular (`numero`) cuando hay cifra y gris si es N/D.
 */
function claseNumero(valor: number | null | undefined): string {
  return esNoDisponible(valor) ? "reporte-num razon-nd" : "reporte-num numero";
}

/** Referencia de industria de una razón; `null` si no hay promedio capturado. */
function referenciaIndustria(
  industria: readonly IndustriaLeida[],
  codigo: string,
): number | null {
  const encontrada = industria.find((fila) => fila.indicador === codigo);
  return encontrada?.valor ?? null;
}

/**
 * Agrupa las razones por categoría conservando la numeración del backend
 * dentro de cada grupo. Las categorías del catálogo se muestran en su
 * orden; cualquier categoría desconocida se añade al final.
 */
function agruparPorCategoria(
  razones: readonly RazonCalculada[],
): readonly { categoria: string; razones: RazonCalculada[] }[] {
  const grupos = new Map<string, RazonCalculada[]>();
  for (const razon of razones) {
    const lista = grupos.get(razon.categoria);
    if (lista) lista.push(razon);
    else grupos.set(razon.categoria, [razon]);
  }
  const ordenadas = [...grupos.entries()].map(([categoria, lista]) => ({
    categoria,
    razones: [...lista].sort((a, b) => a.numero - b.numero),
  }));
  return [
    ...CATEGORIAS_RAZONES.flatMap((categoria) =>
      ordenadas.filter((grupo) => grupo.categoria === categoria),
    ),
    ...ordenadas.filter((grupo) => !CATEGORIAS_RAZONES.includes(grupo.categoria)),
  ];
}

export function TablaRazones({ resultado, industria }: TablaRazonesProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar las razones financieras.
        Seleccione una empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  const { empresa, razones } = resultado;
  const anioT = empresa.anioT;
  const anioT1 = anioT - 1;
  const lista = razones.razones;
  const conteo = contarSemaforos(lista);
  const grupos = agruparPorCategoria(lista);
  // Dato informativo del backend (spec 03 §2 nota S6): razón rápida
  // alternativa, que además resta los otros activos circulantes de operación.
  // La vista no lo calcula: solo muestra el valor que llega en el DTO.
  const alternativa = lista.find((razon) => razon.codigo === "razonRapida");
  const alternativaT = alternativa?.razonRapidaAlternativa ?? null;
  const alternativaT1 = alternativa?.razonRapidaAlternativaT1 ?? null;

  return (
    <section className="reporte razones" aria-labelledby="razones-titulo">
      <div className="reporte-encabezado">
        <h2 id="razones-titulo">Razones financieras</h2>
        <p>
          {empresa.nombre} · {anioT} y {anioT1}
        </p>
      </div>

      <p className="razones-contador">
        Semáforo {anioT}:{" "}
        <span className="semaforo-rojo">{conteo.rojo} rojos</span> ·{" "}
        <span className="semaforo-amarillo">{conteo.amarillo} amarillos</span> ·{" "}
        <span className="semaforo-verde">{conteo.verde} verdes</span> ·{" "}
        <span className="semaforo-gris">{conteo.gris} grises</span>
      </p>

      <div className="reporte-desplazamiento">
        <table className="reporte-tabla razones-tabla">
          <caption>
            {empresa.nombre} — {lista.length} razones financieras de {anioT} y {anioT1}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="texto">Razón</th>
              <th scope="col" className="texto">Fórmula</th>
              <th scope="col">{anioT1}</th>
              <th scope="col">{anioT}</th>
              <th scope="col">Industria</th>
              <th scope="col">Semáforo {anioT1}</th>
              <th scope="col">Semáforo {anioT}</th>
              <th scope="col" className="texto">Tendencia</th>
            </tr>
          </thead>
          {grupos.map((grupo) => (
            <tbody key={grupo.categoria}>
              <tr>
                <th scope="colgroup" colSpan={8} className="razon-categoria">
                  {grupo.categoria}
                </th>
              </tr>
              {grupo.razones.map((razon) => (
                <FilaRazon
                  key={razon.codigo}
                  razon={razon}
                  industria={referenciaIndustria(industria, razon.codigo)}
                />
              ))}
            </tbody>
          ))}
          {lista.length === 0 && (
            <tbody>
              <tr>
                <td colSpan={8} className="reporte-nota">
                  No hay razones calculadas para mostrar.
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>

      <aside className="reporte-validacion razones-alternativa" aria-label="Razón rápida alternativa">
        <h3>Razón rápida alternativa (sin pagos anticipados)</h3>
        <p className="reporte-nota">
          (Activos circulantes − inventarios − otros activos circulantes de operación) ÷
          pasivos circulantes. Dato informativo: no altera la razón rápida ni su semáforo.
        </p>
        <p className="razones-alternativa-valor">
          {anioT}: <strong>{formatearRazon(alternativaT, false)}</strong> · {anioT1}:{" "}
          <strong>{formatearRazon(alternativaT1, false)}</strong>
        </p>
        {alternativaT === null || alternativaT1 === null ? (
          <p className="reporte-nota">
            N/D: no hay pasivos circulantes en el año, así que el denominador es 0.
          </p>
        ) : null}
      </aside>
    </section>
  );
}

function FilaRazon({
  razon,
  industria,
}: {
  readonly razon: RazonCalculada;
  readonly industria: number | null;
}) {
  const valorT1 = formatearRazon(razon.t1.valor, razon.esPorcentaje);
  const valorT = formatearRazon(razon.t.valor, razon.esPorcentaje);
  // Un promedio de industria en cero no es una referencia: se muestra N/D.
  const referencia =
    industria === null || industria === 0
      ? null
      : formatearRazon(industria, razon.esPorcentaje);
  const formula = FORMULAS_RAZONES[razon.codigo] ?? "Fórmula no publicada";
  const tendencia = tendenciaPresentada(razon);

  return (
    <tr className="razon-fila">
      <th scope="row" className="razon-nombre">
        {razon.nombre}
        <span className="razon-numero">{razon.numero}</span>
      </th>
      <td className="razon-formula" title={formula}>
        {formula}
      </td>
      <td className={claseNumero(razon.t1.valor)}>{valorT1}</td>
      <td className={claseNumero(razon.t.valor)}>{valorT}</td>
      <td className={claseNumero(referencia === null ? null : industria)}>{referencia ?? "N/D"}</td>
      <td className="razon-tabla-sem-t1">
        <span className={`semaforo-${razon.t1.semaforo}`}>{textoSemaforo(razon.t1.semaforo)}</span>
      </td>
      <td className="razon-tabla-sem-t">
        <span className={`semaforo-${razon.t.semaforo}`}>{textoSemaforo(razon.t.semaforo)}</span>
      </td>
      <td className="razon-tendencia">
        <span className={tendencia.clase} aria-label={tendencia.descripcion}>
          {tendencia.flecha ? `${tendencia.flecha} ${tendencia.texto}` : tendencia.texto}
        </span>
      </td>
    </tr>
  );
}
