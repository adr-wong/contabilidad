/**
 * Estatus de cuadre del balance en la barra superior y banner rojo de
 * descuadre (Fase 5, primer hito).
 *
 * Reglas del dominio que este módulo respeta:
 *
 * - Las diferencias **nunca** se recalculan aquí: se toman tal cual del
 *   backend (`diferencia` de cada validación) y nunca se suman entre sí.
 * - Un descuadre es **no bloqueante**: el banner solo informa; no deshabilita
 *   vistas, no abre modales, no oculta contenido y no impide calcular.
 * - No se importa ninguna función financiera de runtime: solo tipos.
 * - Ante la ausencia de datos no se inventa un balance correcto.
 *
 * Formato de moneda: US$, miles con coma, sin decimales y negativos entre
 * paréntesis. Un importe que redondea a 0 (por ejemplo 0.01) sigue siendo un
 * error y su valor exacto queda disponible en el atributo `title`.
 */

import type { ValidacionEmpresa } from "../api/consultas";
import type { ResultadoVA1 } from "../domain/validaciones";
import type {
  ResultadoVA2,
  ResultadoVA3,
  ResultadoVA4,
} from "../domain/validaciones-balance";
import { nombreValidacion } from "./nombre-validacion";

/** Texto exacto exigido por la especificación del banner. */
export const TEXTO_RESULTADOS_SIGUEN = "Los resultados siguen calculándose.";

/** Validaciones de cuadre que pueden generar un descuadre visible. */
export type ValidacionCuadre = ResultadoVA1 | ResultadoVA2 | ResultadoVA3 | ResultadoVA4;

/** Identificadores de las validaciones de cuadre contempladas. */
export type IdValidacionCuadre = "VA-1" | "VA-2" | "VA-3" | "VA-4";

/**
 * Estado del estatus de balance. No incluye el caso "listo sin VA-2": si el
 * backend no entrega la validación, el estado es "no disponible" y así se
 * refleja en la interfaz.
 */
export type EstadoBalanceDatos =
  | { readonly tipo: "sin-empresa" }
  | { readonly tipo: "cargando" }
  | { readonly tipo: "error"; readonly mensaje: string }
  | {
      readonly tipo: "listo";
      readonly anioT: number;
      readonly validaciones: readonly ValidacionEmpresa[];
    };

/** Agrupa los dígitos de thousands con comas, sin depender del locale. */
function conMiles(entero: string): string {
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** `true` si el importe es utilizable (no nulo y finito). */
function importeUtilizable(valor: number | null | undefined): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

/**
 * Formatea un importe en US$: miles con coma, sin decimales y negativos entre
 * paréntesis. Devuelve `N/D` para `null`, `undefined` o valores no finitos.
 */
export function formatearUsd(valor: number | null | undefined): string {
  if (!importeUtilizable(valor)) return "N/D";
  const redondeado = Math.round(valor);
  const miles = conMiles(String(Math.abs(redondeado)));
  return redondeado < 0 ? `−US$ ${miles}` : `US$ ${miles}`;
}

/**
 * Formatea el importe exacto (dos decimales) que se muestra en el `title`
 * para no ocultar diferencias pequeñas como 0.01.
 */
export function formatearUsdExacto(valor: number | null | undefined): string {
  if (!importeUtilizable(valor)) return "N/D";
  const [entero, decimal] = Math.abs(valor).toFixed(2).split(".");
  const miles = conMiles(entero ?? "0");
  const decimalTexto = decimal ?? "00";
  return valor < 0 ? `−US$ ${miles}.${decimalTexto}` : `US$ ${miles}.${decimalTexto}`;
}

/** Texto del `title` con el importe exacto de la diferencia. */
export function tituloDiferencia(valor: number | null | undefined): string {
  return `Diferencia exacta: ${formatearUsdExacto(valor)}`;
}

/** `true` si la validación es una de cuadre (VA-1…VA-4). */
export function esValidacionCuadre(
  validacion: ValidacionEmpresa,
): validacion is ValidacionCuadre {
  return (
    validacion.id === "VA-1" ||
    validacion.id === "VA-2" ||
    validacion.id === "VA-3" ||
    validacion.id === "VA-4"
  );
}

/** Busca una validación de cuadre por id dentro de la lista del backend. */
export function buscarValidacionCuadre(
  validaciones: readonly ValidacionEmpresa[],
  id: IdValidacionCuadre,
): ValidacionCuadre | null {
  for (const validacion of validaciones) {
    if (esValidacionCuadre(validacion) && validacion.id === id) return validacion;
  }
  return null;
}

/** Descuadre visible: una validación de cuadre que no cumple. */
export interface DescuadreMostrado {
  readonly id: IdValidacionCuadre;
  /** Año al que se refiere la validación, ya calculado sobre `anioT`. */
  readonly anio: number;
  /** Etiqueta del año relativa a `t` (VA-2 → t, VA-3 → t−1, VA-4 → t−2). */
  readonly etiquetaAnio: string;
  /** Diferencia monetaria tomada del backend, sin recalcular. */
  readonly diferencia: number;
  /** Texto descriptivo con la diferencia ya formateada. */
  readonly mensaje: string;
}

/**
 * Etiqueta del año de cada validación de cuadre. VA-1 es la balanza del año
 * `t`; VA-2, VA-3 y VA-4 son los balances de `t`, `t−1` y `t−2`.
 */
function etiquetaDe(id: IdValidacionCuadre): string {
  switch (id) {
    case "VA-1":
      return "t";
    case "VA-2":
      return "t";
    case "VA-3":
      return "t−1";
    case "VA-4":
      return "t−2";
  }
}

/** Año absoluto al que se refiere cada validación de cuadre. */
function anioDe(id: IdValidacionCuadre, anioT: number): number {
  switch (id) {
    case "VA-1":
    case "VA-2":
      return anioT;
    case "VA-3":
      return anioT - 1;
    case "VA-4":
      return anioT - 2;
  }
}

/**
 * Recolecta los descuadres visibles (VA-1…VA-4 que no cumplen) con su año y
 * su diferencia del backend. Las diferencias se listan por separado: nunca se
 * suman.
 */
export function recolectarDescuadres(datos: EstadoBalanceDatos): readonly DescuadreMostrado[] {
  if (datos.tipo !== "listo") return [];
  const ids: readonly IdValidacionCuadre[] = ["VA-1", "VA-2", "VA-3", "VA-4"];
  const descuadres: DescuadreMostrado[] = [];
  for (const id of ids) {
    const validacion = buscarValidacionCuadre(datos.validaciones, id);
    if (!validacion || validacion.cumple) continue;
    const anio = anioDe(id, datos.anioT);
    const etiqueta = etiquetaDe(id);
    const diferencia = validacion.diferencia;
    descuadres.push({
      id,
      anio,
      etiquetaAnio: etiqueta,
      diferencia,
      mensaje:
        id === "VA-1"
          ? `Balanza descuadrada (año ${anio}, ${etiqueta}): diferencia ${formatearUsd(diferencia)}`
          : `Balance descuadrado (año ${anio}, ${etiqueta}): diferencia ${formatearUsd(diferencia)}`,
    });
  }
  return descuadres;
}

/** `true` si hay al menos un descuadre visible: el banner debe mostrarse. */
export function hayDescuadre(datos: EstadoBalanceDatos): boolean {
  return recolectarDescuadres(datos).length > 0;
}

/**
 * Años absolutos afectados por los descuadres, sin repetir y en orden
 * ascendente. Se usan para rotular el indicador de la barra superior, de
 * modo que se vea en qué año (t, t−1 o t−2) está el descuadre.
 */
export function aniosDescuadre(datos: EstadoBalanceDatos): readonly number[] {
  const anios = new Set<number>();
  for (const descuadre of recolectarDescuadres(datos)) anios.add(descuadre.anio);
  return [...anios].sort((a, b) => a - b);
}

/** Etiqueta de los años afectados: `(2031)` o `(2030, 2029)`. */
export function etiquetaAniosDescuadre(datos: EstadoBalanceDatos): string {
  const anios = aniosDescuadre(datos);
  if (anios.length === 0) return "";
  return ` (${anios.join(", ")})`;
}

/**
 * Estatus de balance para la barra superior.
 *
 * - Sin descuadre (ninguna de VA-1…VA-4 incumple) → `✓ Balance cuadra`.
 * - Con descuadre en cualquiera de VA-1…VA-4 → `✗ Descuadre de US$ X` con
 *   la diferencia tomada del backend (nunca sumada) y los años afectados.
 * - Sin empresa, cargando, error o sin validación → estado neutro, nunca un
 *   balance correcto inventado.
 *
 * El indicador y el banner rojo comparten la misma fuente de verdad
 * (`recolectarDescuadres`), así que nunca puede mostrarse "cuadra" en la
 * misma pantalla que un aviso de descuadre.
 */
export function EstadoBalance({ datos }: { datos: EstadoBalanceDatos }) {
  if (datos.tipo === "sin-empresa") {
    return (
      <span className="estado-estado estado-indisponible badge" role="status">
        Sin empresa seleccionada
      </span>
    );
  }
  if (datos.tipo === "cargando") {
    return (
      <span className="estado-estado estado-indisponible badge" role="status">
        Validando balance…
      </span>
    );
  }
  if (datos.tipo === "error") {
    return (
      <span className="estado-estado estado-indisponible badge" role="status">
        Balance no disponible
      </span>
    );
  }
  const descuadres = recolectarDescuadres(datos);
  const principal = descuadres.at(0);
  if (principal) {
    const anios = aniosDescuadre(datos);
    const titulo =
      descuadres.length === 1
        ? tituloDiferencia(principal.diferencia)
        : descuadres
            .map((item) => `${nombreValidacion(item.id)}: ${tituloDiferencia(item.diferencia)}`)
            .join(" · ");
    return (
      <span
        className="estado-estado estado-error badge estado-abre-panel"
        role="status"
        title={titulo}
        aria-label={`Descuadre de ${formatearUsd(principal.diferencia)} en el año ${anios.join(", ")}. Activar para ver la lista de descuadres.`}
        onClick={() => {
          if (typeof document === "undefined") return;
          const panel = document.getElementById("panel-descuadres") as HTMLDetailsElement | null;
          if (panel) panel.open = !panel.open;
        }}
      >
        ✗ Descuadre de {formatearUsd(principal.diferencia)}
        {etiquetaAniosDescuadre(datos)}
      </span>
    );
  }
  const va2 = buscarValidacionCuadre(datos.validaciones, "VA-2");
  if (!va2) {
    return (
      <span className="estado-estado estado-indisponible badge" role="status">
        Balance no disponible
      </span>
    );
  }
  return (
    <span className="estado-estado estado-ok badge" role="status">
      ✓ Balance cuadra
    </span>
  );
}

/**
 * Banner rojo de descuadre. Solo aparece cuando hay descuadres; es
 * informativo y no bloqueante: no deshabilita vistas ni oculta resultados.
 */
export function BannerBalance({ datos }: { datos: EstadoBalanceDatos }) {
  const descuadres = recolectarDescuadres(datos);
  if (descuadres.length === 0) return null;
  const titulo =
    descuadres.length === 1
      ? "Se detectó un descuadre:"
      : `Se detectaron ${descuadres.length} descuadres:`;
  const contador = descuadres.length === 1 ? "1 descuadre" : `${descuadres.length} descuadres`;
  return (
    <details className="banner-descuadre" id="panel-descuadres" role="alert">
      <summary className="banner-resumen" title="Mostrar u ocultar la lista de descuadres">
        <span aria-hidden="true">⚠</span> {contador}
      </summary>
      <div className="banner-cuerpo">
        <p className="banner-titulo">{titulo}</p>
        <ul className="banner-lista">
          {descuadres.map((descuadre) => (
            <li key={descuadre.id} title={tituloDiferencia(descuadre.diferencia)}>
              {nombreValidacion(descuadre.id)}: {descuadre.mensaje}
            </li>
          ))}
        </ul>
        <p className="banner-nota">{TEXTO_RESULTADOS_SIGUEN}</p>
      </div>
    </details>
  );
}
