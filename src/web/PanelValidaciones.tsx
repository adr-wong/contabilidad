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
export function importe(valor: number, decimales: number): string {
  const magnitud = Math.abs(valor);
  const numero = decimales === 2 && magnitud > 0 && magnitud < 0.005
    ? (magnitud < 0.000001 ? magnitud.toExponential() : magnitud.toLocaleString("en-US", { maximumFractionDigits: 12 }))
    : magnitud.toLocaleString("en-US", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  return valor < 0 ? `(${numero})` : numero;
}

function detalle(validacion: ValidacionEmpresa) {
  if ((validacion.id === "VA-6" || validacion.id === "VA-9") && !validacion.aplica) return null;
  switch (validacion.id) {
    case "VA-1":
      return <p>Debe: US$ {importe(validacion.totalDebe, 0)} · Haber: US$ {importe(validacion.totalHaber, 0)} · Diferencia: US$ {importe(validacion.diferencia, 2)}</p>;
    case "VA-2": case "VA-3": case "VA-4": case "VA-5": case "VA-6":
      return <p>Diferencia: US$ {importe(validacion.diferencia, 2)}</p>;
    case "VA-7":
      return validacion.sinClasificar.length > 0 ? <p>Cuentas sin clasificar: {validacion.sinClasificar.map((cuenta) => cuenta.nombre || "Sin nombre").join(", ")}</p> : null;
    case "VA-8":
      return validacion.faltantes.length > 0 ? <p>Rubros faltantes: {validacion.faltantes.join(", ")}</p> : null;
    case "VA-9":
      return <p>{validacion.numeroDiferencias} diferencias</p>;
  }
}

export function PanelValidaciones({ resultado }: PanelValidacionesProps) {
  const tituloId = useId();
  return <aside className="panel-validaciones" aria-labelledby={tituloId}>
    <h2 id={tituloId}>Validaciones</h2>
    <p>Las alertas no bloquean los resultados.</p>
    <ol className="panel-validaciones-lista" role="list">
      {etiquetas.map(([id, etiqueta]) => {
        const validacion = resultado?.validaciones.find((item) => item.id === id);
        const noAplica = validacion && (validacion.id === "VA-6" || validacion.id === "VA-9") && !validacion.aplica;
        const estado = !validacion ? "Pendiente" : noAplica ? (id === "VA-9" ? "Sin referencia" : "No aplica") : validacion.cumple ? "✓ Cumple" : (id === "VA-5" || id === "VA-6") ? "⚠ Aviso" : "✗ Alerta";
        const color = !validacion || noAplica ? "gris" : validacion.cumple ? "verde" : (id === "VA-5" || id === "VA-6") ? "amarillo" : "rojo";
        return <li key={id}>
          <div className="panel-validaciones-cabecera"><strong className="panel-validaciones-titulo">{nombreValidacion(id)} · {etiqueta}</strong> <span className={`panel-validaciones-estado semaforo-${color} badge`}>{estado}</span></div>
          {validacion && detalle(validacion)}
        </li>;
      })}
    </ol>
  </aside>;
}
