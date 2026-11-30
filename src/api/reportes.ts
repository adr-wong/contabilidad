/**
 * Generadores puros de reportes (Fase 4).
 *
 * Convierten un `ResultadoEmpresa` ya calculado en filas `{seccion, ruta,
 * valor}` y las publican como HTML autónomo, CSV RFC 4180 o texto legible.
 * No leen la base de datos, no recalculan fórmulas y no mutan la entrada.
 *
 * - Los años se muestran con su valor real: `t` → año de la empresa,
 *   `t1` → año − 1 y `t2` → año − 2.
 * - `null` se publica siempre como `N/D`; los números se preservan sin
 *   redondeo (texto decimal exacto de JavaScript).
 * - La sigla interna `VA-` es contrato con el backend y no se publica: tanto
 *   en las rutas como en los valores se muestra "Validación <n>".
 * - En HTML todo valor dinámico se escapa (`& < > " '`) y el documento no
 *   incluye scripts, hojas externas ni recursos de red.
 * - En CSV solo se neutralizan inyecciones de fórmula en textos que empiezan
 *   con `=`, `+`, `-`, `@`, tabulador o retorno de carro; los números
 *   negativos se conservan intactos.
 */

import type { ResultadoEmpresa } from "./consultas";

/** Valor publicado en una fila: número exacto, texto ya convertido o N/D. */
export type ValorReporte = number | string | null;

/** Fila plana del reporte, con su sección y ruta lógica. */
export interface FilaReporte {
  readonly seccion: string;
  readonly ruta: string;
  readonly valor: ValorReporte;
}

interface SeccionReporte {
  readonly clave: keyof ResultadoEmpresa;
  readonly titulo: string;
}

const SECCIONES: readonly SeccionReporte[] = [
  { clave: "empresa", titulo: "Empresa" },
  { clave: "estadoResultados", titulo: "Estado de resultados" },
  { clave: "balanceGeneral", titulo: "Balance general" },
  { clave: "conciliacionUtilidades", titulo: "Conciliación de utilidades retenidas" },
  { clave: "flujoEfectivo", titulo: "Flujo de efectivo" },
  { clave: "razones", titulo: "Razones financieras" },
  { clave: "dupont", titulo: "Du Pont" },
  { clave: "horizontalVertical", titulo: "Análisis horizontal y vertical" },
  { clave: "indicadores", titulo: "Indicadores complementarios" },
  { clave: "comentarios", titulo: "Comentarios" },
  { clave: "validaciones", titulo: "Validaciones" },
  { clave: "alertas", titulo: "Alertas" },
  { clave: "sinClasificar", titulo: "Cuentas sin clasificar" },
  { clave: "lineaBase", titulo: "Línea base" },
  { clave: "comparacion", titulo: "Comparación Antes vs. Después" },
];

/** Claves de año lógico y su etiqueta real dentro de una sección. */
function etiquetasAnio(anioT: number): Readonly<Record<string, string>> {
  return {
    t: String(anioT),
    t1: String(anioT - 1),
    t2: String(anioT - 2),
  };
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

/** `true` cuando el objeto es un conjunto t/t1(/t2) de un mismo indicador. */
function esConjuntoAnual(objeto: Record<string, unknown>): boolean {
  return "t" in objeto && esObjeto(objeto.t);
}

/** Forma de los identificadores internos de validación (`VA-1`…`VA-9`). */
const ID_VALIDACION = /^VA-(\d+)$/;

/**
 * Etiqueta visible de un identificador interno.
 *
 * La sigla `VA-` es el contrato con el backend y no se publica: los reportes
 * escritos muestran "Validación 1", tanto en las rutas como en los valores.
 * Cualquier otro texto se devuelve tal cual.
 */
function etiquetaVisible(texto: string): string {
  const coincidencia = ID_VALIDACION.exec(texto);
  return coincidencia ? `Validación ${coincidencia[1]}` : texto;
}

/** Etiqueta estable de un elemento de arreglo (código, nombre, id…). */
function etiquetaElemento(elemento: unknown, indice: number): string {
  if (esObjeto(elemento)) {
    for (const clave of ["codigo", "clave", "nombre", "categoria", "concepto", "etiqueta", "id"]) {
      const valor = elemento[clave];
      if (typeof valor === "string" && valor.length > 0) return etiquetaVisible(valor);
      if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
    }
  }
  return String(indice);
}

function unirRuta(base: string, segmento: string): string {
  return base.length === 0 ? segmento : `${base}.${segmento}`;
}

function agregarValor(
  filas: FilaReporte[],
  seccion: string,
  ruta: string,
  valor: unknown,
  anios: Readonly<Record<string, string>>,
): void {
  if (valor === null || valor === undefined) {
    filas.push({ seccion, ruta: ruta.length === 0 ? "valor" : ruta, valor: null });
    return;
  }
  if (typeof valor === "number") {
    filas.push({
      seccion,
      ruta: ruta.length === 0 ? "valor" : ruta,
      valor: Number.isFinite(valor) ? valor : null,
    });
    return;
  }
  if (typeof valor === "string") {
    // El identificador interno (`VA-<n>`) es contrato con el backend: el
    // documento publicado muestra "Validación <n>", nunca la sigla.
    filas.push({
      seccion,
      ruta: ruta.length === 0 ? "valor" : ruta,
      valor: etiquetaVisible(valor),
    });
    return;
  }
  if (typeof valor === "boolean") {
    filas.push({ seccion, ruta: ruta.length === 0 ? "valor" : ruta, valor: valor ? "Sí" : "No" });
    return;
  }
  if (Array.isArray(valor)) {
    if (valor.length === 0) {
      // Una lista vacía sigue siendo una sección publicada: se marca sin datos
      // en vez de desaparecer del reporte.
      filas.push({ seccion, ruta: unirRuta(ruta, "(sin registros)"), valor: null });
      return;
    }
    for (const [indice, elemento] of valor.entries()) {
      agregarValor(
        filas,
        seccion,
        `${ruta}[${etiquetaElemento(elemento, indice)}]`,
        elemento,
        anios,
      );
    }
    return;
  }
  if (esObjeto(valor)) {
    const conjuntoAnual = esConjuntoAnual(valor);
    for (const [clave, hijo] of Object.entries(valor)) {
      const segmento =
        conjuntoAnual && Object.prototype.hasOwnProperty.call(anios, clave)
          ? anios[clave]!
          : clave;
      agregarValor(filas, seccion, unirRuta(ruta, segmento), hijo, anios);
    }
    return;
  }
  // Defensivo: símbolos, funciones y otros valores no serializables no existen
  // en `ResultadoEmpresa`; se publican como N/D en vez de inventar texto.
  filas.push({ seccion, ruta: ruta.length === 0 ? "valor" : ruta, valor: null });
}

/**
 * Recorre `ResultadoEmpresa` por secciones y devuelve sus filas planas.
 * Incluye datos financieros, comentarios, validaciones, alertas, cuentas sin
 * clasificar, línea base y comparación.
 */
export function filasReporte(resultado: ResultadoEmpresa): readonly FilaReporte[] {
  const anios = etiquetasAnio(resultado.empresa.anioT);
  const filas: FilaReporte[] = [];

  for (const { clave, titulo } of SECCIONES) {
    agregarValor(filas, titulo, "", resultado[clave], anios);
  }

  return filas;
}

/** Diferencias de balance por año (no bloqueantes), con su año real. */
function descuadres(resultado: ResultadoEmpresa): readonly { anio: number; diferencia: number }[] {
  const { anioT } = resultado.empresa;
  const anios = [
    { anio: anioT, balance: resultado.balanceGeneral.t },
    { anio: anioT - 1, balance: resultado.balanceGeneral.t1 },
    { anio: anioT - 2, balance: resultado.balanceGeneral.t2 },
  ];
  return anios
    .filter(({ balance }) => balance.diferencia !== 0)
    .map(({ anio, balance }) => ({ anio, diferencia: balance.diferencia }));
}

function textoValor(valor: ValorReporte): string {
  return valor === null ? "N/D" : String(valor);
}

/** Escapa todo valor dinámico para insertarlo como texto o atributo HTML. */
export function escaparHtml(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const ESTILO = `
  :root { color-scheme: light; }
  body { margin: 0; padding: 24px; font-family: Arial, Helvetica, sans-serif; color: #1f2937; background: #f8fafc; }
  h1 { margin: 0 0 4px; font-size: 24px; }
  h2 { margin: 28px 0 8px; font-size: 18px; color: #0f172a; border-bottom: 2px solid #cbd5e1; padding-bottom: 4px; }
  .subtitulo { margin: 0 0 20px; color: #475569; font-size: 14px; }
  .banner-descuadre { margin: 16px 0; padding: 12px 16px; border: 2px solid #b91c1c; border-radius: 6px; background: #fee2e2; color: #7f1d1d; font-weight: bold; }
  table { width: 100%; border-collapse: collapse; margin: 0 0 12px; background: #ffffff; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #e2e8f0; }
  td.numero { text-align: right; font-variant-numeric: tabular-nums; }
  td.ruta { width: 55%; }
  .nota { margin-top: 24px; color: #64748b; font-size: 12px; }
`;

/**
 * Reporte HTML autónomo (un solo documento, sin scripts ni red).
 * Incluye un banner rojo persistente cuando algún año del balance no cuadra.
 */
export function renderHtml(resultado: ResultadoEmpresa): string {
  const filas = filasReporte(resultado);
  const nombre = escaparHtml(resultado.empresa.nombre);
  const anioT = resultado.empresa.anioT;
  const diferencias = descuadres(resultado);

  const partes: string[] = [
    "<!DOCTYPE html>",
    '<html lang="es">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${nombre} — Reporte financiero</title>`,
    `<style>${ESTILO}</style>`,
    "</head>",
    "<body>",
    `<h1>${nombre}</h1>`,
    `<p class="subtitulo">Reporte financiero · Año ${anioT} (t), ${anioT - 1} (t−1) y ${anioT - 2} (t−2)</p>`,
  ];

  if (diferencias.length > 0) {
    const detalle = diferencias
      .map(({ anio, diferencia }) => `${anio}: ${String(diferencia)}`)
      .join(" · ");
    partes.push(
      `<div class="banner-descuadre" role="alert">Descuadre contable: activos ≠ pasivos + capital. Diferencia en US$ → ${escaparHtml(detalle)}</div>`,
    );
  }

  let seccionActual: string | null = null;
  for (const fila of filas) {
    if (fila.seccion !== seccionActual) {
      if (seccionActual !== null) partes.push("</tbody>", "</table>");
      seccionActual = fila.seccion;
      partes.push(
        `<h2>${escaparHtml(fila.seccion)}</h2>`,
        "<table>",
        "<thead><tr><th>Ruta</th><th>Valor</th></tr></thead>",
        "<tbody>",
      );
    }
    const esNumero = typeof fila.valor === "number";
    partes.push(
      `<tr><td class="ruta">${escaparHtml(fila.ruta)}</td><td class="${esNumero ? "numero" : ""}">${escaparHtml(textoValor(fila.valor))}</td></tr>`,
    );
  }
  if (seccionActual !== null) partes.push("</tbody>", "</table>");

  partes.push(
    '<p class="nota">N/D = no disponible o denominador cero. Los importes se muestran sin redondeo.</p>',
    "</body>",
    "</html>",
    "",
  );

  return partes.join("\n");
}

const PREFIJOS_FORMULA = ["=", "+", "-", "@", "\t", "\r"] as const;

/** Neutraliza una inyección de fórmula manteniendo intactos los números. */
function neutralizarFormula(texto: string): string {
  return PREFIJOS_FORMULA.some((prefijo) => texto.startsWith(prefijo)) ? `'${texto}` : texto;
}

/** Campo CSV RFC 4180: comillas dobles, comas y saltos de línea entrecomillados. */
function campoCsv(valor: ValorReporte): string {
  if (valor === null) return "N/D";
  if (typeof valor === "number") return String(valor);
  const neutralizado = neutralizarFormula(valor);
  return /[",\r\n]/.test(neutralizado)
    ? `"${neutralizado.replaceAll('"', '""')}"`
    : neutralizado;
}

/**
 * Reporte CSV RFC 4180 con columnas `seccion,ruta,valor`.
 * Los textos que empiezan con `=`, `+`, `-`, `@`, tabulador o CR se prefijan
 * con apóstrofo para neutralizar fórmulas; los números negativos no cambian.
 */
export function renderCsv(resultado: ResultadoEmpresa): string {
  const lineas = ["seccion,ruta,valor"];
  for (const fila of filasReporte(resultado)) {
    lineas.push(
      [campoCsv(fila.seccion), campoCsv(fila.ruta), campoCsv(fila.valor)].join(","),
    );
  }
  return `${lineas.join("\r\n")}\r\n`;
}

/** Reporte de texto legible, agrupado por sección y sin truncar cifras. */
export function renderTxt(resultado: ResultadoEmpresa): string {
  const { anioT } = resultado.empresa;
  const diferencias = descuadres(resultado);
  const lineas: string[] = [
    "REPORTE FINANCIERO",
    `Empresa: ${resultado.empresa.nombre}`,
    `Años: ${anioT} (t), ${anioT - 1} (t−1) y ${anioT - 2} (t−2)`,
    "=".repeat(60),
  ];

  if (diferencias.length > 0) {
    for (const { anio, diferencia } of diferencias) {
      lineas.push(
        `*** DESCUADRE ${anio}: activos - (pasivos + capital) = ${String(diferencia)} US$ ***`,
      );
    }
    lineas.push("=".repeat(60));
  }

  let seccionActual: string | null = null;
  for (const fila of filasReporte(resultado)) {
    if (fila.seccion !== seccionActual) {
      lineas.push("", `[${fila.seccion}]`);
      seccionActual = fila.seccion;
    }
    lineas.push(`${fila.ruta}: ${textoValor(fila.valor)}`);
  }

  lineas.push("", "N/D = no disponible o denominador cero.", "");
  return lineas.join("\n");
}
