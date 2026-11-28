import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { CuentaLeida } from "../api/consultas";
import type { CuentaInput } from "../api/contratos";
import { CATALOGO_RUBROS, esRubroValido } from "../domain/rubros";
import type { ResultadoVA1 } from "../domain/validaciones";
import { crearAltaCuenta, crearStoreFilaCuenta, type CampoCuentaFila } from "./store-fila-cuenta";
import { formatearUsd } from "./EstadoBalance";
export { parsearImporte } from "./store-fila-cuenta";
const camposImporte = ["debeT", "haberT", "saldoT1", "saldoT2"] as const;
interface Props {
  cuentas: readonly CuentaLeida[]; anioT: number; ocupado: boolean;
  totales?: Pick<ResultadoVA1, "totalDebe" | "totalHaber"> | null;
  onActualizar: (id: number, cambios: Partial<CuentaInput>) => Promise<void>;
  onCrear: (datos: CuentaInput) => Promise<void>;
  onEliminar: (id: number) => Promise<void>;
}
function OpcionesRubro({ actual }: { actual: string | null }) {
  return <><option value="">Sin clasificar</option>{actual && !esRubroValido(actual) && <option value={actual}>{actual} (desconocido)</option>}{CATALOGO_RUBROS.map(r => <option key={r.codigo} value={r.codigo}>{r.codigo} · {r.descripcion}</option>)}</>;
}
function FilaCuenta({ cuenta, anioT, ocupado, onActualizar, onEliminar }: Pick<Props, "anioT" | "ocupado" | "onActualizar" | "onEliminar"> & { cuenta: CuentaLeida }) {
  const store = useMemo(() => crearStoreFilaCuenta(cuenta), [cuenta.empresaId, cuenta.id]);
  const estado = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useEffect(() => { store.sincronizar(cuenta); }, [store, cuenta]);
  const etiquetas = [`Debe ${anioT}`, `Haber ${anioT}`, `Saldo ${anioT - 1}`, `Saldo ${anioT - 2}`];
  const deshabilitado = ocupado || estado.eliminando || estado.guardandoFila;
  const campo = (id: CampoCuentaFila, etiqueta: string) => {
    const dato = estado.campos[id];
    return <div className="cuenta-campo"><input aria-label={`${etiqueta} de ${cuenta.nombre}`} type="text" inputMode={id === "nombre" ? undefined : "decimal"} value={dato.borrador} disabled={deshabilitado || dato.guardando} aria-invalid={!!dato.error} onChange={e => { store.editar(id, e.target.value, !deshabilitado && !dato.guardando); }} onBlur={() => { void store.guardarCampo(id, cambios => onActualizar(cuenta.id, cambios), !ocupado); }} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />{dato.error && <span role="alert">{dato.error} <button type="button" disabled={deshabilitado} onClick={() => void store.guardarCampo(id, cambios => onActualizar(cuenta.id, cambios), !ocupado)}>Reintentar</button></span>}</div>;
  };
  const rubro = estado.campos.rubro;
  return <tr className={!esRubroValido(cuenta.rubro) ? "cuenta-sin-clasificar" : undefined}>
    <td>{campo("nombre", "Nombre")}</td>
    <td><select aria-label={`Rubro de ${cuenta.nombre}`} value={rubro.borrador} disabled={deshabilitado || rubro.guardando} onChange={e => { if (store.editar("rubro", e.target.value, !deshabilitado && !rubro.guardando)) void store.guardarCampo("rubro", cambios => onActualizar(cuenta.id, cambios), !ocupado); }}><OpcionesRubro actual={cuenta.rubro} /></select>{rubro.error && <span role="alert">{rubro.error} <button type="button" disabled={deshabilitado} onClick={() => void store.guardarCampo("rubro", cambios => onActualizar(cuenta.id, cambios), !ocupado)}>Reintentar</button></span>}</td>
    {camposImporte.map((id, i) => <td key={id}>{campo(id, etiquetas[i]!)}</td>)}
    <td className="celda-acciones"><div className="acciones-fila"><button type="button" className={estado.confirmarEliminar ? "boton-confirmar" : undefined} aria-label={estado.confirmarEliminar ? `Confirmar eliminación de ${cuenta.nombre}` : undefined} disabled={deshabilitado || Object.values(estado.campos).some(c => c.sucio)} onClick={() => { if (estado.confirmarEliminar) void store.eliminar(() => onEliminar(cuenta.id)); else store.confirmarEliminar(true); }}>{estado.confirmarEliminar ? "¿Confirmar?" : "Eliminar"}</button><button type="button" className="boton-cancelar-fila" aria-label="Cancelar" title="Cancelar" style={{ visibility: estado.confirmarEliminar ? "visible" : "hidden" }} disabled={deshabilitado || !estado.confirmarEliminar} onClick={() => store.confirmarEliminar(false)}>✕</button></div>{estado.errorEliminar && <span role="alert">{estado.errorEliminar}</span>}</td>
  </tr>;
}
export function TablaCuentas({ cuentas, anioT, ocupado, totales, onActualizar, onCrear, onEliminar }: Props) {
  const [nombre, setNombre] = useState(""); const [rubro, setRubro] = useState(""); const [importes, setImportes] = useState(["", "", "", ""]); const [error, setError] = useState(""); const [pendiente, setPendiente] = useState(false); const alta = useMemo(() => crearAltaCuenta(onCrear), [onCrear]);
  const etiquetas = [`Debe ${anioT}`, `Haber ${anioT}`, `Saldo ${anioT - 1}`, `Saldo ${anioT - 2}`];
  async function crear() {
    if (pendiente || ocupado) return;
    setPendiente(true); setError("");
    const resultado = await alta(nombre, rubro, importes, !ocupado);
    if (resultado.estado === "creado") { setNombre(""); setRubro(""); setImportes(["", "", "", ""]); }
    else if (resultado.estado === "invalido") setError("Ingrese un nombre y importes finitos no negativos");
    else if (resultado.estado === "error") setError(resultado.error);
    setPendiente(false);
  }
  const moneda = formatearUsd;
  return <section className="cuentas"><h2>Tabla de cuentas</h2><div className="cuentas-desplazamiento"><table><colgroup><col className="cuentas-col-cuenta" /><col className="cuentas-col-rubro" /><col className="cuentas-col-importe" /><col className="cuentas-col-importe" /><col className="cuentas-col-importe" /><col className="cuentas-col-importe" /><col className="cuentas-col-acciones" /></colgroup><thead><tr><th className="texto">Cuenta</th><th className="texto">Rubro</th>{etiquetas.map(e => <th key={e}>{e}</th>)}<th className="texto">Acciones</th></tr></thead><tbody>{cuentas.map(cuenta => <FilaCuenta key={`${cuenta.empresaId}:${cuenta.id}`} cuenta={cuenta} anioT={anioT} ocupado={ocupado} onActualizar={onActualizar} onEliminar={onEliminar} />)}</tbody><tfoot><tr><th colSpan={2}>Totales de balanza</th><td>{moneda(totales?.totalDebe)}</td><td>{moneda(totales?.totalHaber)}</td><td colSpan={3}></td></tr></tfoot></table></div>
    <form className="cuentas-nueva" onSubmit={e => { e.preventDefault(); void crear(); }}><h3>Agregar cuenta</h3><label>Nombre<input value={nombre} disabled={ocupado || pendiente} onChange={e => setNombre(e.target.value)} /></label><label>Rubro<select value={rubro} disabled={ocupado || pendiente} onChange={e => setRubro(e.target.value)}><OpcionesRubro actual={null} /></select></label>{etiquetas.map((etiqueta, i) => <label key={etiqueta}>{etiqueta}<input inputMode="decimal" value={importes[i]} disabled={ocupado || pendiente} onChange={e => { const copia = [...importes]; copia[i] = e.target.value; setImportes(copia); }} /></label>)}<button disabled={ocupado || pendiente}>Agregar cuenta</button>{error && <span role="alert">{error}</span>}</form>
  </section>;
}
