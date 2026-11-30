/**
 * Módulo 5 (continuación) — Comentarios dinámicos por categoría
 * (SPECS/03-razones-y-dupont.md §5).
 *
 * Arma un comentario automático por cada una de las 4 categorías a partir de
 * los semáforos (año t) y las tendencias (t−1 → t) de las razones ya
 * calculadas por `calcularRazones`. El texto se construye con reglas y
 * concatenación de cifras y del nombre de la empresa; no es un texto fijo y no
 * menciona cuentas ni productos de ninguna empresa en particular.
 *
 * Reglas (spec 03 §5):
 * - Un comentario por categoría, que cambia con los datos.
 * - Nivel contra la industria según cuántas razones están en rojo/verde.
 * - Tendencia según si la mayoría de las razones empeora o mejora.
 * - Cita la razón con el mayor cambio (y sus cifras) y el nombre de la empresa.
 * - La categoría con el menor promedio de "cambio favorable" es la que más
 *   empeora.
 */

import type { CategoriaRazon, RazonCalculada, Razones } from "./razones";

/** Comentario automático de una categoría. */
export interface ComentarioCategoria {
  readonly categoria: CategoriaRazon;
  /** Promedio del cambio favorable t−1 → t de la categoría (null si no hay dato). */
  readonly promedioCambio: number | null;
  /** Texto automático (reglas + cifras + nombre de la empresa). */
  readonly texto: string;
}

export interface AnalisisCategorias {
  /** Un comentario por cada una de las 4 categorías, en el orden del catálogo. */
  readonly comentarios: readonly ComentarioCategoria[];
  /** Categoría con el menor promedio de cambio favorable (la que más empeora). */
  readonly categoriaQueMasEmpeora: CategoriaRazon | null;
}

const CATEGORIAS: readonly CategoriaRazon[] = [
  "Rentabilidad",
  "Utilización de activos",
  "Liquidez",
  "Utilización de deudas",
];

/** Formatea un valor para citarlo en el comentario (porcentaje o número). */
function formatear(valor: number | null, esPorcentaje: boolean): string {
  if (valor === null) return "N/D";
  return esPorcentaje ? `${(valor * 100).toFixed(2)}%` : valor.toFixed(2);
}

/** Nivel contra la industria según los semáforos del año t (spec 03 §5). */
function nivelContraIndustria(rojos: number, amarillos: number, verdes: number): string {
  if (rojos >= 2) return "Por debajo de la industria";
  if (rojos === 1) return "Ligeramente por debajo de la industria";
  if (verdes >= 1 && amarillos === 0) return "Por encima de la industria";
  if (amarillos >= 1) return "Cerca de la industria";
  return "Sin referencia de industria";
}

/** Tendencia t−1 → t según la mayoría de las razones (spec 03 §5). */
function fraseTendencia(empeoran: number, mejoran: number): string {
  if (empeoran > mejoran) return "en deterioro";
  if (mejoran > empeoran) return "en mejora";
  return "sin cambio claro";
}

/** Razón con el menor cambio favorable (la que más empeoró); null si no hay dato. */
function razonPeor(razones: readonly RazonCalculada[]): RazonCalculada | null {
  let peor: RazonCalculada | null = null;
  let minimo = Infinity;
  for (const r of razones) {
    const c = r.cambioFavorable;
    if (c === null) continue;
    if (c < minimo) {
      minimo = c;
      peor = r;
    }
  }
  return peor;
}

/**
 * Comentarios automáticos por categoría.
 *
 * @param razones resultado de `calcularRazones` (mismo juego de datos).
 * @param nombreEmpresa nombre de la empresa (dato de entrada), citado en el texto.
 */
export function generarComentarios(razones: Razones, nombreEmpresa: string): AnalisisCategorias {
  const comentarios = CATEGORIAS.map((categoria) => {
    const del = razones.razones.filter((r) => r.categoria === categoria);

    const rojos = del.filter((r) => r.t.semaforo === "rojo").length;
    const amarillos = del.filter((r) => r.t.semaforo === "amarillo").length;
    const verdes = del.filter((r) => r.t.semaforo === "verde").length;
    const empeoran = del.filter((r) => r.tendencia === "empeora").length;
    const mejoran = del.filter((r) => r.tendencia === "mejora").length;

    const cambios = del
      .map((r) => r.cambioFavorable)
      .filter((c): c is number => c !== null);
    const promedioCambio =
      cambios.length === 0 ? null : cambios.reduce((s, c) => s + c, 0) / cambios.length;

    const nivel = nivelContraIndustria(rojos, amarillos, verdes);
    const tendencia = fraseTendencia(empeoran, mejoran);
    const peor = razonPeor(del);

    let texto = `${nombreEmpresa}: ${nivel}, ${tendencia}.`;
    if (peor !== null) {
      texto += ` La razón con el mayor cambio fue ${peor.nombre} (${formatear(peor.t1.valor, peor.esPorcentaje)} → ${formatear(peor.t.valor, peor.esPorcentaje)}).`;
    }

    return { categoria, promedioCambio, texto };
  });

  let categoriaQueMasEmpeora: CategoriaRazon | null = null;
  let minimo = Infinity;
  for (const c of comentarios) {
    if (c.promedioCambio !== null && c.promedioCambio < minimo) {
      minimo = c.promedioCambio;
      categoriaQueMasEmpeora = c.categoria;
    }
  }

  const final = comentarios.map((c) =>
    c.categoria === categoriaQueMasEmpeora
      ? { ...c, texto: `${c.texto} Es la categoría que más empeora.` }
      : c,
  );

  return { comentarios: final, categoriaQueMasEmpeora };
}
