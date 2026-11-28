import type { CuentaLeida } from "../api/consultas";
import type { CuentaInput } from "../api/contratos";

export type CampoCuentaFila = "nombre" | "rubro" | "debeT" | "haberT" | "saldoT1" | "saldoT2";
type EstadoCampo = { borrador: string; sucio: boolean; guardando: boolean; error: string };
type Snapshot = { campos: Record<CampoCuentaFila, EstadoCampo>; guardandoFila: boolean; eliminando: boolean; confirmarEliminar: boolean; errorEliminar: string };
const CAMPOS: CampoCuentaFila[] = ["nombre", "rubro", "debeT", "haberT", "saldoT1", "saldoT2"];
const texto = (v: unknown) => v == null ? "" : String(v);

export function parsearImporte(texto: string): number | null {
  if (!texto.trim()) return 0;
  const valor = Number(texto);
  return Number.isFinite(valor) && valor >= 0 ? valor : null;
}

export function crearStoreFilaCuenta(cuenta: CuentaLeida) {
  let original = cuenta;
  let snapshot: Snapshot = { campos: Object.fromEntries(CAMPOS.map(c => [c, { borrador: texto(cuenta[c]), sucio: false, guardando: false, error: "" }])) as Record<CampoCuentaFila, EstadoCampo>, guardandoFila: false, eliminando: false, confirmarEliminar: false, errorEliminar: "" };
  const listeners = new Set<() => void>();
  let lock = false;
  const publicar = (cambios: Partial<Snapshot>) => { snapshot = { ...snapshot, ...cambios }; listeners.forEach(fn => fn()); };
  const cambiarCampo = (campo: CampoCuentaFila, cambios: Partial<EstadoCampo>) => publicar({ campos: { ...snapshot.campos, [campo]: { ...snapshot.campos[campo], ...cambios } } });
  return {
    subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },
    getSnapshot: () => snapshot,
    editar(campo: CampoCuentaFila, borrador: string, disponible = true) {
      if (!disponible || lock || snapshot.eliminando) return false;
      cambiarCampo(campo, { borrador, sucio: true, error: "" }); return true;
    },
    sincronizar(nueva: CuentaLeida) {
      original = nueva;
      const campos = { ...snapshot.campos };
      for (const campo of CAMPOS) if (!campos[campo].sucio && !campos[campo].guardando) campos[campo] = { ...campos[campo], borrador: texto(nueva[campo]), error: "" };
      publicar({ campos });
    },
    async guardarCampo(campo: CampoCuentaFila, guardar: (cambios: Partial<CuentaInput>) => Promise<void>, disponible = true) {
      const estado = snapshot.campos[campo];
      if (!estado.sucio) return false;
      if (!disponible || lock || snapshot.eliminando) { cambiarCampo(campo, { error: "Cambio pendiente: reintente cuando termine la otra operación" }); return false; }
      const valor: unknown = campo === "nombre" ? estado.borrador.trim() : campo === "rubro" ? estado.borrador || null : parsearImporte(estado.borrador);
      if (campo === "nombre" && !valor) { cambiarCampo(campo, { error: "El nombre es obligatorio" }); return false; }
      if ((campo === "debeT" || campo === "haberT" || campo === "saldoT1" || campo === "saldoT2") && (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0)) { cambiarCampo(campo, { error: "Ingrese un importe finito no negativo" }); return false; }
      const version = estado.borrador; lock = true; publicar({ guardandoFila: true }); cambiarCampo(campo, { guardando: true, error: "" });
      try {
        await guardar({ [campo]: valor } as Partial<CuentaInput>);
        const actual = snapshot.campos[campo];
        cambiarCampo(campo, { guardando: false, sucio: actual.borrador !== version, error: "", ...actual.borrador === version ? { borrador: texto(valor) } : {} });
        return true;
      } catch (e) { cambiarCampo(campo, { guardando: false, sucio: true, error: e instanceof Error ? e.message : "No se pudo guardar" }); return false; }
      finally { lock = false; publicar({ guardandoFila: false }); }
    },
    confirmarEliminar(valor: boolean) { publicar({ confirmarEliminar: valor, ...(valor ? {} : { errorEliminar: "" }) }); },
    async eliminar(onEliminar: () => Promise<void>) {
      if (!snapshot.confirmarEliminar || lock || snapshot.eliminando || CAMPOS.some(c => snapshot.campos[c].sucio)) return false;
      lock = true; publicar({ eliminando: true, errorEliminar: "" });
      try { await onEliminar(); publicar({ confirmarEliminar: false }); return true; }
      catch (e) { publicar({ errorEliminar: e instanceof Error ? e.message : "No se pudo eliminar" }); return false; }
      finally { lock = false; publicar({ eliminando: false }); }
    },
    getCuenta: () => original,
  };
}

export function crearAltaCuenta(onCrear: (datos: CuentaInput) => Promise<void>) {
  let ocupada = false;
  return async (nombre: string, rubro: string, importes: readonly string[], disponible: boolean) => {
    if (ocupada || !disponible) return { estado: "ocupado" as const };
    const valores = importes.map(parsearImporte);
    if (!nombre.trim() || valores.length !== 4 || valores.some(v => v === null)) return { estado: "invalido" as const };
    ocupada = true;
    try {
      await onCrear({ nombre: nombre.trim(), rubro: rubro || null, debeT: valores[0]!, haberT: valores[1]!, saldoT1: valores[2]!, saldoT2: valores[3]! });
      return { estado: "creado" as const };
    } catch (error) { return { estado: "error" as const, error: error instanceof Error ? error.message : "No se pudo guardar" }; }
    finally { ocupada = false; }
  };
}
