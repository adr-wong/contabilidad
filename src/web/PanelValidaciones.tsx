import { useId } from "react";
import type { ResultadoEmpresa, ValidacionEmpresa } from "../api/consultas";
import { nombreValidacion } from "./nombre-validacion";

export interface PanelValidacionesProps {
  resultado: Pick<ResultadoEmpresa, "validaciones"> | null;
}

const etiquetas = [
  ["VA-1", "Cuadre de la balanza"],
  ["VA-2", "Balance del periodo actual"],
  ["VA-3", "Balance del periodo anterior"],
  ["VA-4", "Balance de dos periodos anteriores"],
  ["VA-5", "ISR calculado y de balanza"],
  ["VA-6", "Ventas por producto y ventas brutas"],
  ["VA-7", "Clasificación de cuentas"],
  ["VA-8", "Rubros mínimos"],
  ["VA-9", "Cifras del periodo anterior"],
] as const;

/**
 * Formato compartido de importes para las validaciones: magnitud con miles
 * por coma, decimales fijos y negativos entre paréntesis. Cuando el importe
 * es un sub-centavo no nulo se muestran sus decimales exactos para no
 * presentarlo como un cero falso.
 *
 * Se exporta para que otras vistas (p. ej. el bloque VA-5 del estado de
 * resultados) reutilicen el mismo formato sin duplicar la lógica.
 */
/** Importe con prefijo US$ y signo menos delante cuando es negativo. */
export function importeUsd(valor: number, decimales: number): string {
  const texto = importe(Math.abs(valor), decimales);
  return valor < 0 ? `−US$ ${texto}` : `US$ ${texto}`;
}

export function importe(valor: number, decimales: number): string {
  const magnitud = Math.abs(valor);
  const numero = decimales === 2 && magnitud > 0 && magnitud < 0.005
    ? (magnitud < 0.000001 ? magnitud.toExponential() : magnitud.toLocaleString("en-US", { maximumFractionDigits: 12 }))
    : magnitud.toLocaleString("en-US", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  return valor < 0 ? `−${numero}` : numero;
}

function detalle(validacion: ValidacionEmpresa) {
  if ((validacion.id === "VA-6" || validacion.id === "VA-9") && !validacion.aplica) return null;
  switch (validacion.id) {
    case "VA-1":
      return <p>Debe: {importeUsd(validacion.totalDebe, 0)} · Haber: {importeUsd(validacion.totalHaber, 0)} · Diferencia: {importeUsd(validacion.diferencia, 2)}</p>;
    case "VA-2": case "VA-3": case "VA-4": case "VA-5": case "VA-6":
      return <p>Diferencia: {importeUsd(validacion.diferencia, 2)}</p>;
    case "VA-7":
      return validacion.sinClasificar.length > 0 ? <p>Cuentas sin clasificar: {validacion.sinClasificar.map((cuenta) => cuenta.nombre || "Sin nombre").join(", ")}</p> : null;
    case "VA-8":
      return validacion.faltantes.length > 0 ? <p>Rubros faltantes: {validacion.faltantes.join(", ")}</p> : null;
    case "VA-9":
      return <p>{validacion.numeroDiferencias} diferencias</p>;
  }
}

const ORDEN_COLOR = { rojo: 0, amarillo: 1, verde: 2, gris: 3 } as const;
const GRUPOS: ReadonlyArray<{ readonly color: keyof typeof ORDEN_COLOR; readonly titulo: string }> = [
  { color: "rojo", titulo: "Alertas" },
  { color: "amarillo", titulo: "Avisos" },
  { color: "verde", titulo: "Cumplen" },
  { color: "gris", titulo: "Sin datos o no aplica" },
];

export function PanelValidaciones({ resultado }: PanelValidacionesProps) {
  const tituloId = useId();
  const filas = etiquetas.map(([id, etiqueta]) => {
    const validacion = resultado?.validaciones.find((item) => item.id === id);
    const noAplica = validacion && (validacion.id === "VA-6" || validacion.id === "VA-9") && !validacion.aplica;
    const estado = !validacion ? "Pendiente" : noAplica ? (id === "VA-9" ? "Sin referencia" : "No aplica") : validacion.cumple ? "✓ Cumple" : (id === "VA-5" || id === "VA-6") ? "⚠ Aviso" : "✗ Alerta";
    const color: keyof typeof ORDEN_COLOR = !validacion || noAplica ? "gris" : validacion.cumple ? "verde" : (id === "VA-5" || id === "VA-6") ? "amarillo" : "rojo";
    return { id, etiqueta, validacion, estado, color };
  });
  return <aside className="panel-validaciones" aria-labelledby={tituloId}>
    <h2 id={tituloId}>Validaciones</h2>
    <p>Las alertas no bloquean los resultados.</p>
    {GRUPOS.map((grupo) => {
      const delGrupo = filas.filter((fila) => fila.color === grupo.color);
      if (delGrupo.length === 0) return null;
      return <section className={`panel-validaciones-grupo grupo-${grupo.color}`} key={grupo.color} aria-label={grupo.titulo}>
        <h3 className="panel-validaciones-grupo-titulo">{grupo.titulo} <span className="panel-validaciones-contador">{delGrupo.length}</span></h3>
        <ol className="panel-validaciones-lista" role="list">
          {delGrupo.map(({ id, etiqueta, validacion, estado, color }) => <li key={id}>
            <div className="panel-validaciones-cabecera"><strong className="panel-validaciones-titulo">{nombreValidacion(id)} · {etiqueta}</strong> <span className={`panel-validaciones-estado semaforo-${color} badge`}>{estado}</span></div>
            {validacion && <div className="panel-validaciones-detalle">{detalle(validacion)}</div>}
          </li>)}
        </ol>
      </section>;
    })}
  </aside>;
}
