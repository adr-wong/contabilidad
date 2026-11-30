import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ProductoLeido } from "../api/consultas";
import type { ProductoInput } from "../api/contratos";
import type { ConciliacionVentasProducto } from "../domain/indicadores-complementarios";
import { CampoEditable } from "./CampoEditable";
import { formatearUsd } from "./EstadoBalance";
import { nombreValidacion } from "./nombre-validacion";
import { parsearImporte } from "./store-fila-cuenta";
import { crearStoreCampos } from "./store-campo";

export type CampoProducto = "nombre" | "unidadesT" | "precioT";
type ResultadoConversion = { ok: true; patch: Partial<ProductoInput> } | { ok: false; error: string };

/** Convierte un borrador al PATCH parcial del producto; vacío numérico vale 0. */
export function convertirCampoProducto(campo: CampoProducto, texto: string): ResultadoConversion {
  if (campo === "nombre") {
    const nombre = texto.trim();
    return nombre ? { ok: true, patch: { nombre } } : { ok: false, error: "El nombre es obligatorio" };
  }
  const valor = parsearImporte(texto);
  return valor !== null
    ? { ok: true, patch: { [campo]: valor } as Partial<ProductoInput> }
    : { ok: false, error: "Ingrese un valor finito no negativo" };
}

/**
 * Importe calculado por el backend para el producto **guardado**. La tabla de
 * conciliación no trae id, así que se empareja por nombre/unidades/precio. Dos
 * productos idénticos comparten importe por definición; sin coincidencia → N/D.
 */
export function importeProducto(producto: ProductoLeido, conciliacion: ConciliacionVentasProducto | null): number | null {
  if (!conciliacion) return null;
  const fila = conciliacion.productos.find(
    (candidata) => candidata.nombre === producto.nombre && candidata.unidades === producto.unidadesT && candidata.precio === producto.precioT,
  );
  return fila ? fila.ventas : null;
}

type ResultadoAlta = { estado: "creado" } | { estado: "invalido"; error: string } | { estado: "error"; error: string } | { estado: "ocupado" };

/** Alta con lock síncrono: nunca duplica el POST ni pierde el borrador si falla. */
export function crearAltaProducto(onCrear: (datos: ProductoInput) => Promise<void>) {
  let ocupada = false;
  return async (nombre: string, unidades: string, precio: string, disponible: boolean): Promise<ResultadoAlta> => {
    if (ocupada || !disponible) return { estado: "ocupado" };
    const convertidoNombre = convertirCampoProducto("nombre", nombre);
    if (!convertidoNombre.ok) return { estado: "invalido", error: convertidoNombre.error };
    const convertidoUnidades = convertirCampoProducto("unidadesT", unidades);
    if (!convertidoUnidades.ok) return { estado: "invalido", error: convertidoUnidades.error };
    const convertidoPrecio = convertirCampoProducto("precioT", precio);
    if (!convertidoPrecio.ok) return { estado: "invalido", error: convertidoPrecio.error };
    ocupada = true;
    try {
      await onCrear({ ...convertidoNombre.patch, ...convertidoUnidades.patch, ...convertidoPrecio.patch } as ProductoInput);
      return { estado: "creado" };
    } catch (error) {
      return { estado: "error", error: error instanceof Error ? error.message : "No se pudo guardar" };
    } finally {
      ocupada = false;
    }
  };
}

interface Props {
  productos: readonly ProductoLeido[];
  anioT: number;
  ocupado: boolean;
  conciliacion: ConciliacionVentasProducto | null;
  onActualizar: (id: number, cambios: Partial<ProductoInput>) => Promise<void>;
  onCrear: (datos: ProductoInput) => Promise<void>;
  onEliminar: (id: number) => Promise<void>;
}

function FilaProducto({ producto, anioT, ocupado, conciliacion, onActualizar, onEliminar }: Pick<Props, "anioT" | "ocupado" | "conciliacion" | "onActualizar" | "onEliminar"> & { producto: ProductoLeido }) {
  const store = useMemo(
    () => crearStoreCampos<CampoProducto>({ nombre: producto.nombre, unidadesT: producto.unidadesT, precioT: producto.precioT }),
    [producto.empresaId, producto.id],
  );
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useEffect(() => {
    store.sincronizar({ nombre: producto.nombre, unidadesT: producto.unidadesT, precioT: producto.precioT });
  }, [store, producto.nombre, producto.unidadesT, producto.precioT]);

  const deshabilitado = ocupado || snapshot.ocupado || snapshot.eliminando;
  const sucio = Object.values(snapshot.campos).some((campo) => campo.sucio);
  const campo = (id: CampoProducto, etiqueta: string, numerico: boolean) => {
    const estado = snapshot.campos[id];
    const persistir = async (texto: string) => {
      const convertido = convertirCampoProducto(id, texto);
      if (!convertido.ok) throw new Error(convertido.error);
      await onActualizar(producto.id, convertido.patch);
      const valor = convertido.patch[id];
      return String(valor);
    };
    return <CampoEditable
      key={id}
      id={`producto-${producto.empresaId}-${producto.id}-${id}`}
      etiqueta={etiqueta}
      estado={estado}
      tipo={numerico ? "number" : "text"}
      inputMode={numerico ? "decimal" : undefined}
      min={numerico ? 0 : undefined}
      step={numerico ? "any" : undefined}
      disabled={deshabilitado}
      onEditar={(valor) => { store.editar(id, valor, !deshabilitado); }}
      onGuardar={() => { void store.guardar(id, persistir, !ocupado && !snapshot.eliminando); }}
    />;
  };

  return <tr>
    <td>{campo("nombre", "Nombre", false)}</td>
    <td>{campo("unidadesT", `Unidades ${anioT}`, true)}</td>
    <td>{campo("precioT", `Precio ${anioT}`, true)}</td>
    <td className="producto-importe">{formatearUsd(importeProducto(producto, conciliacion))}</td>
    <td className="celda-acciones">
      <div className="acciones-fila"><button type="button" className={snapshot.confirmarEliminar ? "boton-confirmar" : undefined} aria-label={snapshot.confirmarEliminar ? `Confirmar eliminación de ${producto.nombre}` : undefined} disabled={deshabilitado || sucio} onClick={() => { if (snapshot.confirmarEliminar) void store.eliminar(() => onEliminar(producto.id), !ocupado); else store.confirmarEliminar(true); }}>{snapshot.confirmarEliminar ? "¿Confirmar?" : "Eliminar"}</button><button type="button" className="boton-cancelar-fila" aria-label="Cancelar" title="Cancelar" style={{ visibility: snapshot.confirmarEliminar ? "visible" : "hidden" }} disabled={deshabilitado || !snapshot.confirmarEliminar} onClick={() => store.confirmarEliminar(false)}>✕</button></div>
      {snapshot.errorEliminar && <span role="alert">{snapshot.errorEliminar}</span>}
    </td>
  </tr>;
}

export function TablaProductos({ productos, anioT, ocupado, conciliacion, onActualizar, onCrear, onEliminar }: Props) {
  const [nombre, setNombre] = useState("");
  const [unidades, setUnidades] = useState("");
  const [precio, setPrecio] = useState("");
  const [error, setError] = useState("");
  const [pendiente, setPendiente] = useState(false);
  const crearRef = useRef(onCrear);
  crearRef.current = onCrear;
  // El lock vive en el helper estable, no en el callback mutable de props.
  const alta = useMemo(() => crearAltaProducto((datos) => crearRef.current(datos)), []);

  async function crear() {
    if (pendiente || ocupado) return;
    setPendiente(true);
    setError("");
    const resultado = await alta(nombre, unidades, precio, !ocupado);
    if (resultado.estado === "creado") {
      setNombre("");
      setUnidades("");
      setPrecio("");
    } else if (resultado.estado === "invalido" || resultado.estado === "error") {
      setError(resultado.error);
    } else {
      setError("Operación en curso: espere para agregar el producto");
    }
    setPendiente(false);
  }

  const vacio = productos.length === 0;
  return <section className="productos">
    <h2>Ventas por producto</h2>
    {vacio
      ? <p className="productos-vacio">No hay productos registrados: la {nombreValidacion("VA-6").toLowerCase()} no aplica (no se compara Σ unidades × precio contra las ventas brutas).</p>
      : <div className="productos-desplazamiento">
          <table>
            <thead><tr><th className="texto">Producto</th><th>Unidades {anioT}</th><th>Precio {anioT}</th><th>Ventas {anioT}</th><th className="texto">Acciones</th></tr></thead>
            <tbody>{productos.map((producto) => <FilaProducto key={`${producto.empresaId}:${producto.id}`} producto={producto} anioT={anioT} ocupado={ocupado} conciliacion={conciliacion} onActualizar={onActualizar} onEliminar={onEliminar} />)}</tbody>
            <tfoot><tr><th colSpan={3}>Total de ventas por producto</th><td className="producto-importe">{formatearUsd(conciliacion ? conciliacion.totalVentas : null)}</td><td></td></tr></tfoot>
          </table>
        </div>}
    <form className="productos-nuevo" onSubmit={(evento) => { evento.preventDefault(); void crear(); }}>
      <h3>Agregar producto</h3>
      <label>Nombre<input value={nombre} disabled={ocupado || pendiente} onChange={(evento) => setNombre(evento.target.value)} /></label>
      <label>Unidades {anioT}<input type="number" inputMode="decimal" min={0} step="any" value={unidades} disabled={ocupado || pendiente} onChange={(evento) => setUnidades(evento.target.value)} /></label>
      <label>Precio {anioT}<input type="number" inputMode="decimal" min={0} step="any" value={precio} disabled={ocupado || pendiente} onChange={(evento) => setPrecio(evento.target.value)} /></label>
      <button disabled={ocupado || pendiente}>Agregar producto</button>
      {error && <span role="alert">{error}</span>}
    </form>
  </section>;
}
