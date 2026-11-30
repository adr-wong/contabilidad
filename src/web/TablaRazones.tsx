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
/** Unidad que acompaña al valor de una razón que no es porcentaje. */
export function unidadRazon(codigo: string): string {
  return codigo === "periodoPromedioCobranza" ? " días" : "×";
}

/** Razón formateada con su unidad junto al valor ("1.77×", "45.00 días"). */
export function formatearRazonConUnidad(
  valor: number | null | undefined,
  esPorcentaje: boolean,
  codigo: string,
): string {
  const texto = formatearRazon(valor, esPorcentaje);
  return esPorcentaje || texto === "N/D" ? texto : `${texto}${unidadRazon(codigo)}`;
}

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

/**
 * Posición relativa (0–100) de la razón frente a la industria para la barra
 * comparativa. Es solo geometría de presentación: la escala va de 0 al mayor
 * de los dos valores absolutos. No interviene en semáforo ni tendencia.
 */
export function escalaComparativa(
  valor: number | null | undefined,
  industria: number | null,
): { readonly valor: number; readonly industria: number } | null {
  if (esNoDisponible(valor) || industria === null || industria === 0) return null;
  const v = Math.abs(valor as number);
  const r = Math.abs(industria);
  const max = Math.max(v, r);
  if (max === 0) return null;
  return { valor: (v / max) * 100, industria: (r / max) * 100 };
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
  // Dato informativo del backend (spec 03 §2 nota S6). La vista no lo calcula.
  const alternativa = lista.find((razon) => razon.codigo === "razonRapida");
  const alternativaT = alternativa?.razonRapidaAlternativa ?? null;
  const alternativaT1 = alternativa?.razonRapidaAlternativaT1 ?? null;

  return (
    <section className="reporte razones" aria-labelledby="razones-titulo">
      <div className="reporte-encabezado razones-encabezado">
        <h2 id="razones-titulo">Razones financieras</h2>
        <p className="razones-resumen">
          {lista.length} razones financieras de {anioT} y {anioT1}
        </p>
      </div>

      <ul className="razones-contador" aria-label={`Semáforo ${anioT}`}>
        <li className="razones-contador-titulo">Semáforo {anioT}</li>
        <li className="razones-chip"><span className="punto punto-rojo" aria-hidden="true" /><span className="semaforo-rojo">{conteo.rojo} rojos</span></li>
        <li className="razones-chip"><span className="punto punto-amarillo" aria-hidden="true" /><span className="semaforo-amarillo">{conteo.amarillo} amarillos</span></li>
        <li className="razones-chip"><span className="punto punto-verde" aria-hidden="true" /><span className="semaforo-verde">{conteo.verde} verdes</span></li>
        <li className="razones-chip"><span className="punto punto-gris" aria-hidden="true" /><span className="semaforo-gris">{conteo.gris} grises</span></li>
      </ul>

      {lista.length === 0 && (
        <p className="reporte-nota">No hay razones calculadas para mostrar.</p>
      )}

      {grupos.map((grupo) => (
        <section key={grupo.categoria} className="razones-grupo" aria-label={grupo.categoria}>
          <h3 className="razon-categoria">{grupo.categoria}</h3>
          <div className="razones-rejilla">
            {grupo.razones.map((razon) => (
              <TarjetaRazon
                key={razon.codigo}
                razon={razon}
                industria={referenciaIndustria(industria, razon.codigo)}
                anioT={anioT}
                anioT1={anioT1}
              />
            ))}
          </div>
        </section>
      ))}

      <aside className="reporte-validacion razones-alternativa" aria-label="Razón rápida alternativa">
        <h3>Razón rápida alternativa (sin pagos anticipados)</h3>
        <p className="reporte-nota">
          (Activos circulantes − inventarios − otros activos circulantes de operación) ÷
          pasivos circulantes. Dato informativo: no altera la razón rápida ni su semáforo.
        </p>
        <p className="razones-alternativa-valor">
          {anioT1}: <strong>{formatearRazonConUnidad(alternativaT1, false, "razonRapida")}</strong> · {anioT}:{" "}
          <strong>{formatearRazonConUnidad(alternativaT, false, "razonRapida")}</strong>
        </p>
        {alternativaT === null || alternativaT1 === null ? (
          <p className="reporte-nota">
            N/D: no hay pasivos circulantes positivos en el año, así que el denominador es 0 o negativo.
          </p>
        ) : null}
      </aside>
    </section>
  );
}

function TarjetaRazon({
  razon,
  industria,
  anioT,
  anioT1,
}: {
  readonly razon: RazonCalculada;
  readonly industria: number | null;
  readonly anioT: number;
  readonly anioT1: number;
}) {
  const valorT1 = formatearRazonConUnidad(razon.t1.valor, razon.esPorcentaje, razon.codigo);
  const valorT = formatearRazonConUnidad(razon.t.valor, razon.esPorcentaje, razon.codigo);
  // Un promedio de industria en cero no es una referencia: se muestra N/D.
  const industriaValida = industria === null || industria === 0 ? null : industria;
  const referencia =
    industriaValida === null
      ? null
      : formatearRazonConUnidad(industriaValida, razon.esPorcentaje, razon.codigo);
  const formula = FORMULAS_RAZONES[razon.codigo] ?? "Fórmula no publicada";
  const tendencia = tendenciaPresentada(razon);
  const escala = escalaComparativa(razon.t.valor, industriaValida);

  return (
    <article className={`razon-tarjeta razon-tarjeta-${razon.t.semaforo}`} aria-label={razon.nombre}>
      <header className="razon-tarjeta-cabecera">
        <span className="razon-numero">{razon.numero}</span>
        <h4 className="razon-nombre">{razon.nombre}</h4>
        <span className="razon-tabla-sem-t">
          <span className={`razon-pastilla semaforo-${razon.t.semaforo}`}>{textoSemaforo(razon.t.semaforo)}</span>
        </span>
      </header>

      <div className="razon-valor-principal">
        <span className={`razon-valor-t ${claseNumero(razon.t.valor)}`}>{valorT}</span>
        <span className={`razon-tendencia ${tendencia.clase}`} aria-label={tendencia.descripcion}>
          {tendencia.flecha ? `${tendencia.flecha} ${tendencia.texto}` : tendencia.texto}
        </span>
      </div>
      <p className="razon-anio-actual">{anioT}</p>

      {escala ? (
        <div className="razon-barras" aria-hidden="true">
          <div className="razon-barra"><span className="razon-barra-l">Empresa</span><span className="razon-barra-t"><span className={`razon-barra-v razon-barra-${razon.t.semaforo}`} style={{ width: `${escala.valor}%` }} /></span></div>
          <div className="razon-barra"><span className="razon-barra-l">Industria</span><span className="razon-barra-t"><span className="razon-barra-v razon-barra-industria" style={{ width: `${escala.industria}%` }} /></span></div>
        </div>
      ) : null}

      <dl className="razon-datos">
        <div>
          <dt>{anioT1}</dt>
          <dd className={claseNumero(razon.t1.valor)}>{valorT1}</dd>
        </div>
        <div>
          <dt>Industria</dt>
          <dd className={claseNumero(referencia === null ? null : industriaValida)}>{referencia ?? "N/D"}</dd>
        </div>
        <div className="razon-tabla-sem-t1">
          <dt>Semáforo {anioT1}</dt>
          <dd><span className={`semaforo-${razon.t1.semaforo}`}>{textoSemaforo(razon.t1.semaforo)}</span></dd>
        </div>
      </dl>

      <p className="razon-formula" title={formula}>
        <span aria-hidden="true">ⓘ </span>{formula}
      </p>
    </article>
  );
}
