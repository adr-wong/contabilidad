import { useEffect, useMemo, useRef, useState } from "react";
import type { DatosEmpresaLeidos, EmpresaLeida, ResultadoEmpresa } from "../api/consultas";
import { cargarCasoGenerico, crearEmpresa, fijarLineaBase, listarEmpresas, obtenerResultados, restaurarCasoInicial } from "./api";
import * as capturaApi from "./api-captura";
import { AppLayout } from "./AppLayout";
import { BannerBalance, EstadoBalance, hayDescuadre, type EstadoBalanceDatos } from "./EstadoBalance";
import { vistas, type Vista } from "./navegacion";
import { crearControlAcciones, type EstadoAcciones } from "./acciones-menu";
import { MenuPrincipal } from "./MenuPrincipal";
import { CapturaDatos } from "./CapturaDatos";
import { VistaEstadoResultados } from "./VistaEstadoResultados";
import { VistaBalanceGeneral } from "./VistaBalanceGeneral";
import { VistaFlujoEfectivo } from "./VistaFlujoEfectivo";
import { VistaRazones } from "./VistaRazones";
import { VistaHorizontalVertical } from "./VistaHorizontalVertical";
import { VistaIndicadores } from "./VistaIndicadores";
import { VistaValidacionT1 } from "./VistaValidacionT1";
import { VistaComparacion } from "./VistaComparacion";
import { mensajeCargaCaptura } from "./presentacion-captura";

const inicial: EstadoAcciones = { empresas: [], empresaId: null, resultados: null, datosEmpresa: null, capturaDesactualizada: false, revisionCaptura: 0, ocupado: false, mensaje: "", error: "", cargandoEmpresas: true, errorEmpresas: "", cargandoResultados: false, errorResultados: "" };

/**
 * Estado inicial inyectable para pruebas de integración SSR.
 *
 * En producción `App` se monta sin props y arranca en el menú con el estado
 * normal. Las pruebas no tienen DOM ni efectos, así que solo pueden comprobar
 * la composición de una vista concreta si el estado ya está cargado.
 */
export interface AppProps {
  readonly estadoInicial?: EstadoAcciones;
  readonly vistaInicial?: Vista;
}

export default function App({ estadoInicial = inicial, vistaInicial = "menu" }: AppProps = {}) {
  const [estado, setEstado] = useState<EstadoAcciones>(estadoInicial);
  const [vista, setVista] = useState<Vista>(vistaInicial);
  const controlRef = useRef<ReturnType<typeof crearControlAcciones> | null>(null);
  if (!controlRef.current) controlRef.current = crearControlAcciones({
    restaurarCasoInicial, cargarCasoGenerico, crearEmpresa, fijarLineaBase, listarEmpresas, obtenerResultados,
    ...capturaApi,
    publicar: (cambio) => setEstado((anterior) => ({ ...anterior, ...cambio })),
  });
  useEffect(() => { const control = controlRef.current!; void control.iniciar(); return () => control.desmontar(); }, []);
  const control = controlRef.current;
  const empresaId = estado.empresaId;
  const resultadoActual = estado.resultados?.empresa.id === empresaId ? estado.resultados : null;
  const datosActuales: DatosEmpresaLeidos | null = estado.datosEmpresa?.empresa.id === empresaId ? estado.datosEmpresa : null;
  const datosBalance = useMemo<EstadoBalanceDatos>(() => {
    if (empresaId === null) return { tipo: "sin-empresa" };
    if (!resultadoActual) return estado.cargandoResultados ? { tipo: "cargando" } : estado.errorResultados ? { tipo: "error", mensaje: estado.errorResultados } : { tipo: "cargando" };
    return { tipo: "listo", anioT: resultadoActual.empresa.anioT, validaciones: resultadoActual.validaciones };
  }, [empresaId, resultadoActual, estado.cargandoResultados, estado.errorResultados]);
  const titulo = vistas.find((item) => item.id === vista)?.nombre ?? "Menú";
  const capturaLista = datosActuales && resultadoActual && datosActuales.empresa.id === resultadoActual.empresa.id;
  const mensajeCaptura = mensajeCargaCaptura(vista, Boolean(capturaLista), estado);
  return <AppLayout empresas={estado.empresas} empresaId={empresaId} vista={vista} onSeleccionarEmpresa={(id) => { void control.seleccionar(id); }} onNavegar={setVista} selectorDisabled={estado.ocupado} estadoBalance={<EstadoBalance datos={datosBalance} />} banner={hayDescuadre(datosBalance) ? <BannerBalance datos={datosBalance} /> : undefined}>
    <h1>{titulo}</h1>
    {vista !== "menu" && <button type="button" className="volver boton-terciario" onClick={() => setVista("menu")}>Volver al menú</button>}
    {estado.cargandoEmpresas && <p role="status">Cargando empresas…</p>}
    {!!estado.errorEmpresas && <div role="alert"><p>No se pudieron cargar las empresas: {estado.errorEmpresas}</p><button type="button" disabled={estado.ocupado} onClick={() => { void control.reintentarEmpresas(); }}>Reintentar</button></div>}
    {estado.empresas.length === 0 && !estado.cargandoEmpresas && !estado.errorEmpresas && <p>No hay empresas disponibles.</p>}
    {empresaId !== null && (estado.cargandoResultados || !resultadoActual) && !estado.errorResultados && <p role="status">Cargando resultados…</p>}
    {!!estado.errorResultados && <div role="alert"><p>No se pudieron cargar los datos: {estado.errorResultados}</p><button type="button" disabled={estado.ocupado} onClick={() => { void control.reintentarResultados(); }}>Reintentar lecturas</button></div>}
    {vista === "menu" && <MenuPrincipal resultado={resultadoActual} onNavegar={setVista} onRestaurar={() => { void control.restaurar(); }} onCargarCaso={() => { void control.cargar(); }} onFijarLineaBase={() => { if (empresaId !== null) void control.lineaBase(empresaId); }} onCrearEmpresa={(nombre, anioT) => { void control.crear(nombre, anioT); }} onRecargar={() => { if (empresaId !== null) void control.recargarLecturas(empresaId); }} ocupado={estado.ocupado} mensaje={estado.mensaje} error={estado.error} />}
    {capturaLista && datosActuales && resultadoActual && <div key={`${empresaId}:${estado.revisionCaptura}`} hidden={vista !== "captura"}>
      <CapturaDatos empresaId={empresaId!} datos={datosActuales} resultado={resultadoActual} ocupado={estado.ocupado} desactualizada={estado.capturaDesactualizada} error={estado.error} onReintentar={() => { if (empresaId !== null) void control.recargarLecturas(empresaId); }}
        onEmpresa={async (cambios) => { await control.actualizarEmpresa(cambios); }} onParametros={async (cambios) => { await control.actualizarParametros(cambios); }}
        onCrearCuenta={async (datos) => { await control.crearCuenta(datos); }} onActualizarCuenta={async (id, cambios) => { await control.actualizarCuenta(id, cambios); }} onEliminarCuenta={async (id) => { await control.eliminarCuenta(id); }}
        onCrearProducto={async (datos) => { await control.crearProducto(datos); }} onActualizarProducto={async (id, cambios) => { await control.actualizarProducto(id, cambios); }} onEliminarProducto={async (id) => { await control.eliminarProducto(id); }}
        onIndustria={async (filas) => { await control.guardarIndustria(filas); }} onPublicados={async (cambios) => { await control.actualizarPublicados(cambios); }} />
    </div>}
    {vista === "resultados" && <VistaEstadoResultados resultado={resultadoActual} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "balance" && <VistaBalanceGeneral resultado={resultadoActual} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "flujo" && <VistaFlujoEfectivo resultado={resultadoActual} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "razones" && <VistaRazones resultado={resultadoActual} datos={datosActuales} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "horizontal" && <VistaHorizontalVertical resultado={resultadoActual} datos={datosActuales} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "indicadores" && <VistaIndicadores resultado={resultadoActual} datos={datosActuales} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "validacion" && <VistaValidacionT1 resultado={resultadoActual} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} />}
    {vista === "comparacion" && <VistaComparacion resultado={resultadoActual} desactualizada={estado.capturaDesactualizada} onReintentar={empresaId !== null ? () => { void control.recargarLecturas(empresaId); } : undefined} onFijarLineaBase={empresaId !== null ? () => { void control.lineaBase(empresaId); } : undefined} ocupado={estado.ocupado} />}
    {mensajeCaptura && <p role="status">{mensajeCaptura}</p>}
  </AppLayout>;
}
