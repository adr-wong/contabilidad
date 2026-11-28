/**
 * Generador SVG del reporte comparativo de ROE (Fase 4).
 *
 * `renderSvg` es una función pura: recibe un `ResultadoEmpresa` ya calculado y
 * devuelve un documento SVG autónomo con las barras de ROE de `t−1` y `t`.
 *
 * - Años y nombre se publican con su valor real; el archivo no depende de
 *   etiquetas fijas ni de datos de una empresa concreta.
 * - La escala incluye el cero y admite valores negativos, cero y N/D sin
 *   producir `NaN` ni `Infinity`.
 * - Los valores porcentuales se etiquetan con dos decimales y `%`.
 * - Todo texto dinámico se escapa con entidades seguras para XML; el documento
 *   no incluye scripts, hojas externas ni recursos de red.
 * - El gráfico solo publica el nombre de la empresa, los años y el ROE: no
 *   incluye identificadores de validación, así que no publica la sigla `VA-`
 *   (los reportes tabulares de `reportes.ts` sí la sustituyen por
 *   "Validación <n>").
 * - Si el balance no cuadra en algún año se dibuja un banner rojo visible, sin
 *   ocultar el gráfico.
 */

import type { ResultadoEmpresa } from "./consultas";
import { escaparHtml } from "./reportes";

const ANCHO = 520;
const ALTO = 380;
const MARGEN_IZQ = 72;
const MARGEN_DER = 32;
const REGION_SUP = 108;
const REGION_INF = 300;
const ANCHO_BARRA = 112;

interface ValorGrafico {
  readonly valor: number | null;
  readonly etiqueta: string;
  readonly relleno: string;
}

/** Año real de cada barra y su etiqueta lógica. */
function aniosDe(anioT: number): readonly { readonly logico: "t1" | "t"; readonly anio: number }[] {
  return [
    { logico: "t1", anio: anioT - 1 },
    { logico: "t", anio: anioT },
  ];
}

/** Normaliza un valor de razón: solo números finitos son representables. */
function valorFinito(valor: number | null): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** Porcentaje legible con dos decimales; N/D cuando no hay dato. */
function porcentaje(valor: number | null): string {
  if (valor === null) return "N/D";
  return `${(valor * 100).toFixed(2)}%`;
}

interface Escala {
  readonly piso: number;
  readonly tope: number;
  readonly rango: number;
}

/**
 * Escala de barras anclada en cero. Con datos vacíos o todos nulos usa un
 * rango positivo mínimo para que el gráfico siga siendo dibujable.
 */
function calcularEscala(valores: readonly (number | null)[]): Escala {
  let piso = 0;
  let tope = 0;
  for (const valor of valores) {
    if (valor === null) continue;
    if (valor < piso) piso = valor;
    if (valor > tope) tope = valor;
  }

  if (tope > 0) tope *= 1.12;
  if (piso < 0) piso *= 1.12;

  let rango = tope - piso;
  if (!Number.isFinite(rango) || rango <= 0) {
    piso = 0;
    tope = 0.1;
    rango = 0.1;
  }
  return { piso, tope, rango };
}

/** Diferencias de balance por año (no bloqueantes), igual que el reporte HTML. */
function descuadres(
  resultado: ResultadoEmpresa,
): readonly { readonly anio: number; readonly diferencia: number }[] {
  const { anioT } = resultado.empresa;
  return [
    { anio: anioT, balance: resultado.balanceGeneral.t },
    { anio: anioT - 1, balance: resultado.balanceGeneral.t1 },
    { anio: anioT - 2, balance: resultado.balanceGeneral.t2 },
  ]
    .filter(({ balance }) => balance.diferencia !== 0)
    .map(({ anio, balance }) => ({ anio, diferencia: balance.diferencia }));
}

/**
 * Documento SVG autónomo con el ROE comparativo de `t−1` y `t`.
 * `title` y `desc` describen el gráfico para lectores de pantalla.
 */
export function renderSvg(resultado: ResultadoEmpresa): string {
  const { nombre, anioT } = resultado.empresa;
  const roe = resultado.razones.porCodigo.roe;
  const anios = aniosDe(anioT);

  const valores: readonly ValorGrafico[] = anios.map(({ logico, anio }) => ({
    valor: valorFinito(logico === "t" ? roe.t.valor : roe.t1.valor),
    etiqueta: String(anio),
    relleno: logico === "t" ? "#1d4ed8" : "#64748b",
  }));

  const escala = calcularEscala(valores.map(({ valor }) => valor));
  const anchoRegion = ANCHO - MARGEN_IZQ - MARGEN_DER;
  const altoRegion = REGION_INF - REGION_SUP;

  const y = (valor: number): number =>
    REGION_SUP + ((escala.tope - valor) / escala.rango) * altoRegion;
  const yCero = y(0);

  const centro = (indice: number): number =>
    MARGEN_IZQ + anchoRegion * (indice === 0 ? 0.3 : 0.7);

  const diferencias = descuadres(resultado);
  const descripcion = valores
    .map(({ etiqueta, valor }) => `${etiqueta}: ${porcentaje(valor)}`)
    .join("; ");

  const partes: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}" role="img" aria-labelledby="titulo-grafico descripcion-grafico">`,
    `<title id="titulo-grafico">ROE de ${escaparHtml(nombre)}: ${anios[0]!.anio} vs ${anios[1]!.anio}</title>`,
    `<desc id="descripcion-grafico">Gráfico de barras del ROE. ${escaparHtml(descripcion)}. Los importes se expresan en porcentaje; N/D = no disponible o denominador cero.</desc>`,
    `<rect x="0" y="0" width="${ANCHO}" height="${ALTO}" fill="#ffffff"/>`,
    `<text x="${MARGEN_IZQ}" y="32" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="bold" fill="#0f172a">${escaparHtml(nombre)}</text>`,
    `<text x="${MARGEN_IZQ}" y="54" font-family="Arial, Helvetica, sans-serif" font-size="14" fill="#475569">ROE comparativo · ${anios[0]!.anio} (t−1) vs ${anios[1]!.anio} (t)</text>`,
  ];

  if (diferencias.length > 0) {
    const detalle = diferencias
      .map(({ anio, diferencia }) => `${anio}: ${String(diferencia)}`)
      .join(" · ");
    partes.push(
      `<rect x="${MARGEN_IZQ - 32}" y="64" width="${ANCHO - (MARGEN_IZQ - 32) - MARGEN_DER}" height="32" rx="6" fill="#fee2e2" stroke="#b91c1c" stroke-width="2"/>`,
      `<text x="${MARGEN_IZQ - 20}" y="85" font-family="Arial, Helvetica, sans-serif" font-size="12" font-weight="bold" fill="#7f1d1d">Descuadre contable · diferencia US$ → ${escaparHtml(detalle)}</text>`,
    );
  }

  // Eje y línea base en cero.
  partes.push(
    `<line x1="${MARGEN_IZQ}" y1="${REGION_INF}" x2="${ANCHO - MARGEN_DER}" y2="${REGION_INF}" stroke="#cbd5e1" stroke-width="1"/>`,
    `<line x1="${MARGEN_IZQ}" y1="${y(escala.tope)}" x2="${ANCHO - MARGEN_DER}" y2="${y(escala.tope)}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="4 4"/>`,
    `<line x1="${MARGEN_IZQ}" y1="${yCero}" x2="${ANCHO - MARGEN_DER}" y2="${yCero}" stroke="#475569" stroke-width="2"/>`,
    `<text x="${MARGEN_IZQ - 12}" y="${yCero + 4}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="11" fill="#475569">0%</text>`,
    `<text x="${MARGEN_IZQ - 12}" y="${y(escala.tope) + 4}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="11" fill="#64748b">${escaparHtml(porcentaje(escala.tope))}</text>`,
  );

  valores.forEach(({ valor, etiqueta, relleno }, indice) => {
    const x = centro(indice) - ANCHO_BARRA / 2;

    if (valor === null) {
      partes.push(
        `<rect x="${x}" y="${yCero - 46}" width="${ANCHO_BARRA}" height="46" rx="4" fill="#f1f5f9" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 4"/>`,
        `<text x="${centro(indice)}" y="${yCero - 18}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="bold" fill="#475569">N/D</text>`,
      );
    } else {
      const yValor = y(valor);
      const altura = Math.max(0, Math.abs(yCero - yValor));
      const yBarra = Math.min(yCero, yValor);
      if (altura > 0) {
        partes.push(
          `<rect x="${x}" y="${yBarra}" width="${ANCHO_BARRA}" height="${altura}" rx="3" fill="${relleno}"/>`,
        );
      }
      const yTexto = valor >= 0 ? yValor - 10 : yValor + 20;
      partes.push(
        `<text x="${centro(indice)}" y="${yTexto}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="15" font-weight="bold" fill="#0f172a">${escaparHtml(porcentaje(valor))}</text>`,
      );
    }

    partes.push(
      `<text x="${centro(indice)}" y="${REGION_INF + 26}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="14" fill="#1f2937">${escaparHtml(etiqueta)}</text>`,
    );
  });

  partes.push(
    `<text x="${ANCHO / 2}" y="${ALTO - 18}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12" fill="#64748b">ROE = utilidad neta ÷ capital contable · valores en porcentaje</text>`,
    "</svg>",
    "",
  );

  return partes.join("\n");
}
