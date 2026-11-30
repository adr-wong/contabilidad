import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { EmpresaLeida, ParametrosLeidos } from "../api/consultas";
import type { EmpresaInput, ParametrosInput } from "../api/contratos";
import { CampoEditable } from "./CampoEditable";
import { crearStoreCampos } from "./store-campo";

type CampoEmpresa = "nombre" | "anioT";
type CampoParametro = "tasaIsr" | "diasAnio" | "accionesT" | "accionesT1" | "valorNominal" | "precioMercado" | "umbralAmarillo";
type Campo = CampoEmpresa | CampoParametro;
type Resultado<P> = { ok: true; patch: P } | { ok: false; error: string };
type ValorCampo = string | null;

function numero(texto: string): number | null {
  if (!texto.trim()) return null;
  const valor = Number(texto);
  return Number.isFinite(valor) ? valor : null;
}

export function convertirCampoEmpresa(campo: CampoEmpresa, texto: string): Resultado<Partial<EmpresaInput>> {
  if (campo === "nombre") {
    const nombre = texto.trim();
    return nombre ? { ok: true, patch: { nombre } } : { ok: false, error: "El nombre es obligatorio" };
  }
  const anioT = numero(texto);
  return anioT !== null && Number.isInteger(anioT) && anioT >= 3 && anioT <= 9999
    ? { ok: true, patch: { anioT } }
    : { ok: false, error: "Ingrese un año entero entre 3 y 9999" };
}

export function convertirCampoParametro(campo: CampoParametro, texto: string): Resultado<Partial<ParametrosInput>> {
  const valor = numero(texto);
  if (valor === null) {
    if (!texto.trim()) return { ok: true, patch: { [campo]: null } as Partial<ParametrosInput> };
    return { ok: false, error: "Ingrese un número finito válido" };
  }
  if (campo === "tasaIsr" || campo === "umbralAmarillo") {
    if (valor < 0 || valor > 100) return { ok: false, error: "Ingrese un porcentaje entre 0 y 100" };
    return { ok: true, patch: { [campo]: valor / 100 } as Partial<ParametrosInput> };
  }
  if (valor < 0 || (campo === "diasAnio" && valor <= 0)) return { ok: false, error: campo === "diasAnio" ? "Los días deben ser mayores que cero" : "Ingrese un valor no negativo" };
  return { ok: true, patch: { [campo]: valor } as Partial<ParametrosInput> };
}

function inicial(empresa: EmpresaLeida, parametros: ParametrosLeidos): Record<Campo, ValorCampo> {
  return { nombre: empresa.nombre, anioT: String(empresa.anioT), tasaIsr: mostrarPorcentaje(parametros.tasaIsr), diasAnio: mostrar(parametros.diasAnio), accionesT: mostrar(parametros.accionesT), accionesT1: mostrar(parametros.accionesT1), valorNominal: mostrar(parametros.valorNominal), precioMercado: mostrar(parametros.precioMercado), umbralAmarillo: mostrarPorcentaje(parametros.umbralAmarillo) };
}
function mostrar(valor: number | null): string { return valor == null ? "" : String(valor); }
function mostrarPorcentaje(valor: number | null): string { return valor == null ? "" : String(Number((valor * 100).toPrecision(15))); }

interface Props {
  empresa: EmpresaLeida;
  parametros: ParametrosLeidos;
  ocupado: boolean;
  onEmpresa: (cambios: Partial<EmpresaInput>) => Promise<void>;
  onParametros: (cambios: Partial<ParametrosInput>) => Promise<void>;
}

export function DatosYParametros({ empresa, parametros, ocupado, onEmpresa, onParametros }: Props) {
  const valores = inicial(empresa, parametros);
  const store = useMemo(() => crearStoreCampos(valores), [empresa.id]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useEffect(() => { store.sincronizar(valores); }, [store, empresa.nombre, empresa.anioT, parametros.tasaIsr, parametros.diasAnio, parametros.accionesT, parametros.accionesT1, parametros.valorNominal, parametros.precioMercado, parametros.umbralAmarillo]);

  const campo = (id: Campo, etiqueta: string, grupo: "empresa" | "parametro", opciones: { tipo?: "text" | "number"; min?: number; max?: number; step?: number | "any"; nota?: string; sufijo?: string } = {}) => {
    const estado = snapshot.campos[id];
    const persistir = async (texto: string) => {
      const convertido = grupo === "empresa"
        ? convertirCampoEmpresa(id as CampoEmpresa, texto)
        : convertirCampoParametro(id as CampoParametro, texto);
      if (!convertido.ok) {
        // La validación ocurre antes de cualquier callback de persistencia.
        throw new Error(convertido.error);
      }
      const patch = convertido.patch;
      if (grupo === "empresa") await onEmpresa(patch as Partial<EmpresaInput>);
      else await onParametros(patch as Partial<ParametrosInput>);
      return grupo === "empresa" && id === "nombre" ? (patch as Partial<EmpresaInput>).nombre : undefined;
    };
    return <CampoEditable key={id} id={`dato-${id}`} etiqueta={etiqueta} estado={estado} tipo={opciones.tipo} inputMode={opciones.tipo === "number" ? "decimal" : undefined} min={opciones.min} max={opciones.max} step={opciones.step} nota={opciones.nota} sufijo={opciones.sufijo} disabled={ocupado || snapshot.ocupado} onEditar={valor => { store.editar(id, valor, !ocupado && !snapshot.ocupado); }} onGuardar={() => { void store.guardar(id, persistir, !ocupado); }} />;
  };

  return <section className="datos-parametros">
    <h2>Datos de la empresa y parámetros</h2>
    <div className="datos-parametros-bloque"><h3>Empresa</h3><div className="datos-parametros-campos">
      {campo("nombre", "Nombre de la empresa", "empresa")}
      {campo("anioT", "Año analizado", "empresa", { tipo: "number", min: 3, max: 9999, step: 1 })}
      <div className="dato-campo dato-derivado"><label htmlFor="dato-anio-t1">Año t−1</label><input id="dato-anio-t1" readOnly value={empresa.anioT - 1} tabIndex={-1} /></div><div className="dato-campo dato-derivado"><label htmlFor="dato-anio-t2">Año t−2</label><input id="dato-anio-t2" readOnly value={empresa.anioT - 2} tabIndex={-1} /></div>
    </div></div>
    <div className="datos-parametros-bloque"><h3>Parámetros</h3><div className="datos-parametros-campos">
      {campo("tasaIsr", "Tasa de ISR", "parametro", { tipo: "number", min: 0, max: 100, step: "any", sufijo: "%" })}
      {campo("diasAnio", "Días del año", "parametro", { tipo: "number", step: "any" })}
      {campo("accionesT", "Acciones en circulación t", "parametro", { tipo: "number", min: 0, step: "any" })}
      {campo("accionesT1", "Acciones en circulación t−1", "parametro", { tipo: "number", min: 0, step: "any" })}
      {campo("valorNominal", "Valor nominal", "parametro", { tipo: "number", min: 0, step: "any", nota: "Si se proporciona, debe ser mayor que cero." })}
      {campo("precioMercado", "Precio de mercado", "parametro", { tipo: "number", min: 0, step: "any", nota: "Si el caso no lo proporciona, deje este campo vacío (no proporcionado)." })}
      {campo("umbralAmarillo", "Umbral amarillo", "parametro", { tipo: "number", min: 0, max: 100, step: "any", sufijo: "%" })}
    </div></div>
  </section>;
}
