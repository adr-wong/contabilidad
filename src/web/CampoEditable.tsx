import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import type { EstadoCampo } from "./store-campo";

interface Props {
  id: string;
  etiqueta: string;
  estado: EstadoCampo;
  tipo?: "text" | "number";
  inputMode?: "text" | "decimal" | "numeric";
  min?: number;
  max?: number;
  step?: number | "any";
  disabled?: boolean;
  nota?: string;
  sufijo?: string;
  onEditar: (valor: string) => void;
  onGuardar: () => void;
}

/**
 * Separador de miles para mostrar un número fuera del foco. Solo se aplica a
 * valores con parte entera de 4 o más cifras escritos en notación decimal;
 * el resto se deja tal cual para no perder precisión.
 */
export function formatearMiles(texto: string): string | null {
  const limpio = texto.trim();
  const partes = /^(-?)(\d{4,})(\.\d+)?$/.exec(limpio);
  if (!partes) return null;
  return `${partes[1]}${partes[2]!.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${partes[3] ?? ""}`;
}

export function CampoEditable({ id, etiqueta, estado, tipo = "text", inputMode, min, max, step, disabled = false, nota, sufijo, onEditar, onGuardar }: Props) {
  const [enfocado, setEnfocado] = useState(false);
  const numerico = tipo === "number";
  const formateado = formatearMiles(numerico && !enfocado ? estado.borrador : "");
  const errorId = `${id}-error`;
  const notaId = `${id}-nota`;
  return <div className="dato-campo">
    <label htmlFor={id}>{etiqueta}</label>
    <div className={`dato-entrada${sufijo ? " con-sufijo" : ""}`}>
    <input id={id} type={tipo} inputMode={inputMode} min={min} max={max} step={step} value={estado.borrador} className={`${numerico ? "entrada-numerica" : "entrada-texto"}${formateado !== null ? " con-formato" : ""}`} onFocus={() => setEnfocado(true)} disabled={disabled || estado.guardando} aria-invalid={!!estado.error} aria-describedby={[nota ? notaId : "", estado.error ? errorId : ""].filter(Boolean).join(" ") || undefined}
      onChange={(evento: ChangeEvent<HTMLInputElement>) => onEditar(evento.target.value)}
      onBlur={() => { setEnfocado(false); onGuardar(); }}
      onKeyDown={(evento: KeyboardEvent<HTMLInputElement>) => { if (evento.key === "Enter") { evento.preventDefault(); evento.currentTarget.blur(); } }} />
    {formateado !== null && <span className="dato-formato" aria-hidden="true">{formateado}</span>}
    {sufijo && <span className="dato-sufijo" aria-hidden="true">{sufijo}</span>}
    </div>
    {nota && <small id={notaId}>{nota}</small>}
    {estado.error && <span id={errorId} role="alert">{estado.error} <button type="button" disabled={disabled || estado.guardando} onClick={onGuardar}>Reintentar</button></span>}
  </div>;
}
