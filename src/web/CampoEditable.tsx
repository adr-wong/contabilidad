import type { ChangeEvent, KeyboardEvent } from "react";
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
  onEditar: (valor: string) => void;
  onGuardar: () => void;
}

export function CampoEditable({ id, etiqueta, estado, tipo = "text", inputMode, min, max, step, disabled = false, nota, onEditar, onGuardar }: Props) {
  const errorId = `${id}-error`;
  const notaId = `${id}-nota`;
  return <div className="dato-campo">
    <label htmlFor={id}>{etiqueta}</label>
    <input id={id} type={tipo} inputMode={inputMode} min={min} max={max} step={step} value={estado.borrador} disabled={disabled || estado.guardando} aria-invalid={!!estado.error} aria-describedby={[nota ? notaId : "", estado.error ? errorId : ""].filter(Boolean).join(" ") || undefined}
      onChange={(evento: ChangeEvent<HTMLInputElement>) => onEditar(evento.target.value)}
      onBlur={onGuardar}
      onKeyDown={(evento: KeyboardEvent<HTMLInputElement>) => { if (evento.key === "Enter") { evento.preventDefault(); evento.currentTarget.blur(); } }} />
    {nota && <small id={notaId}>{nota}</small>}
    {estado.error && <span id={errorId} role="alert">{estado.error} <button type="button" disabled={disabled || estado.guardando} onClick={onGuardar}>Reintentar</button></span>}
  </div>;
}
