import type { DatosEmpresaLeidos, EmpresaLeida, ResultadoEmpresa } from "../api/consultas";
import type { CuentaInput, DatosEmpresaInput, EmpresaInput, IndustriaInput, ParametrosInput, ProductoInput } from "../api/contratos";
import type { CuentaLeida, IndustriaLeida, ParametrosLeidos, ProductoLeido } from "../api/consultas";

export interface EstadoAcciones {
  empresas: readonly EmpresaLeida[];
  empresaId: number | null;
  resultados: ResultadoEmpresa | null;
  datosEmpresa: DatosEmpresaLeidos | null;
  capturaDesactualizada: boolean;
  revisionCaptura: number;
  ocupado: boolean;
  mensaje: string;
  error: string;
  cargandoEmpresas: boolean;
  errorEmpresas: string;
  cargandoResultados: boolean;
  errorResultados: string;
}

export interface DependenciasAcciones {
  restaurarCasoInicial: () => Promise<DatosEmpresaLeidos>;
  cargarCasoGenerico: () => Promise<DatosEmpresaLeidos>;
  crearEmpresa: (datos: DatosEmpresaInput) => Promise<DatosEmpresaLeidos>;
  fijarLineaBase: (id: number) => Promise<unknown>;
  listarEmpresas: () => Promise<EmpresaLeida[]>;
  obtenerResultados: (id: number) => Promise<ResultadoEmpresa>;
  obtenerDatosEmpresa?: (id: number) => Promise<DatosEmpresaLeidos>;
  actualizarEmpresa?: (id: number, cambios: Partial<EmpresaInput>) => Promise<unknown>;
  actualizarParametros?: (id: number, cambios: Partial<ParametrosInput>) => Promise<ParametrosLeidos>;
  crearCuenta?: (id: number, datos: CuentaInput) => Promise<CuentaLeida>;
  actualizarCuenta?: (id: number, filaId: number, cambios: Partial<CuentaInput>) => Promise<CuentaLeida>;
  eliminarCuenta?: (id: number, filaId: number) => Promise<void>;
  crearProducto?: (id: number, datos: ProductoInput) => Promise<ProductoLeido>;
  actualizarProducto?: (id: number, filaId: number, cambios: Partial<ProductoInput>) => Promise<ProductoLeido>;
  eliminarProducto?: (id: number, filaId: number) => Promise<void>;
  guardarIndustria?: (id: number, filas: readonly IndustriaInput[]) => Promise<IndustriaLeida[]>;
  publicar: (estado: Partial<EstadoAcciones>) => void;
}

export function crearControlAcciones(deps: DependenciasAcciones) {
  let ocupado = false;
  let vigente = true;
  let generacion = 0;
  let seleccion = null as number | null;
  let empresas: readonly EmpresaLeida[] = [];
  let revisionCaptura = 0;
  let capturaDesactualizada = false;
  let snapshotId: number | null = null;
  const publicar = (estado: Partial<EstadoAcciones>) => { if (vigente) deps.publicar(estado); };
  const actual = (token: number) => vigente && token === generacion;
  const cargarLista = async (token: number, elegirInicial: boolean) => {
    const lista = await deps.listarEmpresas();
    if (!actual(token)) return;
    empresas = lista;
    publicar({ empresas: lista, cargandoEmpresas: false, errorEmpresas: "" });
    if (elegirInicial && seleccion === null && lista.length) seleccion = lista[0]!.id;
    if (seleccion !== null && !lista.some((item) => item.id === seleccion) && elegirInicial) seleccion = lista[0]?.id ?? null;
    if (elegirInicial && seleccion !== null && snapshotId !== seleccion) publicar({ empresaId: seleccion, resultados: null, datosEmpresa: null, cargandoResultados: true, errorResultados: "" });
    return seleccion;
  };
  const cargarSnapshot = async (id: number, token: number, incluirLista: boolean) => {
    if (!deps.obtenerDatosEmpresa) {
      const resultado = await deps.obtenerResultados(id);
      if (!actual(token) || seleccion !== id) return;
      publicar({ empresaId: id, resultados: resultado, cargandoResultados: false, errorResultados: "" });
      return;
    }
    const peticiones = await Promise.all([
      incluirLista ? deps.listarEmpresas() : Promise.resolve(empresas),
      deps.obtenerResultados(id),
      deps.obtenerDatosEmpresa ? deps.obtenerDatosEmpresa(id) : Promise.resolve(null),
    ]);
    if (!actual(token) || seleccion !== id) return;
    const [lista, resultado, raw] = peticiones;
    if (resultado.empresa.id !== id || (raw !== null && raw.empresa.id !== id)) throw new Error("La respuesta de lectura no corresponde a la empresa seleccionada");
    empresas = lista;
    snapshotId = id;
    capturaDesactualizada = false;
    publicar({ empresaId: id, empresas: lista, resultados: resultado, datosEmpresa: raw, capturaDesactualizada: false, revisionCaptura, cargandoEmpresas: false, cargandoResultados: false, errorEmpresas: "", errorResultados: "" });
  };
  const liberar = () => { ocupado = false; if (vigente) publicar({ ocupado: false }); };
  const ejecutar = async (mutacion: () => Promise<DatosEmpresaLeidos | void>, idFallback?: number, reemplazo = false) => {
    if (!vigente || ocupado) return;
    ocupado = true;
    const token = ++generacion;
    publicar({ ocupado: true, error: "", mensaje: "", cargandoEmpresas: false, cargandoResultados: false });
    try {
      let respuesta: DatosEmpresaLeidos | void;
      try { respuesta = await mutacion(); }
      catch (error) {
        if (!actual(token)) return;
        let id = seleccion;
      publicar({ error: mensajeError(error), capturaDesactualizada: true, cargandoEmpresas: true, cargandoResultados: id !== null, errorEmpresas: "", errorResultados: "" });
        try {
          await cargarLista(token, id === null);
          if (id === null) id = seleccion;
          if (id !== null && actual(token)) await cargarSnapshot(id, token, false);
        } catch (lecturaError) {
          if (actual(token)) publicar({ empresaId: id, errorEmpresas: mensajeError(lecturaError), cargandoEmpresas: false, errorResultados: id === null ? "" : mensajeError(lecturaError), cargandoResultados: false });
        }
        return;
      }
      if (!actual(token)) return;
      if (reemplazo) revisionCaptura++;
      const id = respuesta?.empresa.id ?? idFallback ?? seleccion;
      if (id === null || id === undefined) throw new Error("No se obtuvo la empresa seleccionada");
      seleccion = id;
      publicar({ empresaId: id, revisionCaptura, ...(reemplazo ? { resultados: null, datosEmpresa: null } : {}), capturaDesactualizada: !reemplazo, cargandoResultados: true, cargandoEmpresas: true });
      try {
        if (deps.obtenerDatosEmpresa) await cargarSnapshot(id, token, true);
        else await cargarLista(token, false);
      } catch (error) {
        if (actual(token)) publicar({ empresaId: id, cargandoEmpresas: false, cargandoResultados: false, errorEmpresas: mensajeError(error), errorResultados: mensajeError(error), error: `La operación se aplicó, pero no se pudieron recargar los datos: ${mensajeError(error)}` });
        return;
      }
      if (!actual(token)) return;
      try {
        if (!deps.obtenerDatosEmpresa) await cargarSnapshot(id, token, false);
        if (actual(token)) publicar({ mensaje: "", error: "" });
      } catch (error) {
        if (actual(token)) publicar({ empresaId: id, resultados: null, cargandoResultados: false, errorResultados: mensajeError(error), error: `La operación se aplicó, pero no se pudieron recargar los datos: ${mensajeError(error)}` });
      }
    } catch (error) { if (actual(token)) publicar({ error: mensajeError(error) }); }
    finally { liberar(); }
  };
  const datosEmpresa = (nombre: string, anioT: number): DatosEmpresaInput => ({
    empresa: { nombre, anioT }, cuentas: [], productos: [],
    parametros: { tasaIsr: null, diasAnio: null, accionesT: null, accionesT1: null, valorNominal: null, precioMercado: null, umbralAmarillo: null, cifrasPublicadasT1: null }, industria: [],
  });
  const iniciar = async () => {
    if (!vigente || ocupado) return;
    const token = ++generacion;
    publicar({ cargandoEmpresas: true, capturaDesactualizada: snapshotId !== null, errorEmpresas: "", cargandoResultados: false, errorResultados: "" });
    let id: number | null | undefined;
    try { id = await cargarLista(token, true); }
    catch (error) {
      if (actual(token)) publicar({ cargandoEmpresas: false, capturaDesactualizada: snapshotId !== null, errorEmpresas: mensajeError(error), cargandoResultados: false, errorResultados: snapshotId !== null ? mensajeError(error) : "" });
      return;
    }
    if (id != null && actual(token)) {
      try { await cargarSnapshot(id, token, true); }
      catch (error) { if (actual(token)) publicar({ empresaId: id, cargandoResultados: false, errorResultados: mensajeError(error) }); }
    }
  };
  const recargarLecturas = async (id: number) => {
    if (!vigente || ocupado) return;
    ocupado = true;
    const token = ++generacion;
    seleccion = id;
    publicar({ ocupado: true, empresaId: id, capturaDesactualizada: true, cargandoEmpresas: true, cargandoResultados: true, error: "", errorEmpresas: "", errorResultados: "" });
      try {
        try { if (!deps.obtenerDatosEmpresa) await cargarLista(token, false); }
      catch (error) {
        if (actual(token)) publicar({ empresaId: id, cargandoEmpresas: false, cargandoResultados: false, errorEmpresas: mensajeError(error), errorResultados: mensajeError(error), error: `No se pudieron recargar los datos: ${mensajeError(error)}` });
        return;
      }
      if (!actual(token)) return;
      try { if (deps.obtenerDatosEmpresa) await cargarSnapshot(id, token, true); else await cargarSnapshot(id, token, false); }
      catch (error) { if (actual(token)) publicar({ empresaId: id, cargandoEmpresas: false, cargandoResultados: false, capturaDesactualizada: true, errorResultados: mensajeError(error), error: `No se pudieron recargar los datos: ${mensajeError(error)}` }); }
    } finally { liberar(); }
  };
  const capturar = async <T,>(id: number, mutacion: () => Promise<T>): Promise<T> => {
    if (!vigente || ocupado || capturaDesactualizada || seleccion !== id) throw new Error("La captura está ocupada o requiere recargar datos");
    ocupado = true;
    const token = ++generacion;
    capturaDesactualizada = true;
    publicar({ ocupado: true, capturaDesactualizada: true, error: "", mensaje: "" });
    let respuesta: T;
    try { respuesta = await mutacion(); }
    catch (error) {
      capturaDesactualizada = false;
      if (actual(token)) publicar({ error: mensajeError(error), capturaDesactualizada: false });
      liberar();
      throw error;
    }
    try {
      await cargarSnapshot(id, token, true);
      if (actual(token)) publicar({ error: "", mensaje: "" });
    } catch (error) {
      if (actual(token)) publicar({ errorEmpresas: mensajeError(error), errorResultados: mensajeError(error), cargandoEmpresas: false, cargandoResultados: false, error: `La operación se aplicó, pero no se pudieron recargar los datos: ${mensajeError(error)}` });
    } finally { liberar(); }
    return respuesta;
  };
  const requerida = <T,>(nombre: string, llamada: (() => Promise<T>) | undefined): Promise<T> => llamada ? llamada() : Promise.reject(new Error(`Acción no disponible: ${nombre}`));
  return {
    iniciar,
    seleccionar: async (id: number) => {
      if (!vigente || ocupado || id === seleccion) return;
      ocupado = true;
      const token = ++generacion;
      seleccion = id;
      publicar({ ocupado: true, empresaId: id, capturaDesactualizada: true, cargandoResultados: true, errorResultados: "", error: "" });
      try { await cargarSnapshot(id, token, true); }
      catch (error) { if (actual(token)) publicar({ empresaId: id, cargandoResultados: false, errorResultados: mensajeError(error) }); }
      finally { liberar(); }
    },
    reintentarEmpresas: iniciar,
    reintentarResultados: () => seleccion === null ? iniciar() : recargarLecturas(seleccion),
    restaurar: () => ejecutar(deps.restaurarCasoInicial, undefined, true),
    cargar: () => ejecutar(deps.cargarCasoGenerico, undefined, true),
    crear: (nombre: string, anioT: number) => ejecutar(() => deps.crearEmpresa(datosEmpresa(nombre, anioT))),
    lineaBase: (id: number) => ejecutar(async () => { await deps.fijarLineaBase(id); }, id),
    recargarLecturas,
    actualizarEmpresa: (cambios: Partial<EmpresaInput>) => capturar(seleccion!, () => requerida("actualizar empresa", deps.actualizarEmpresa && (() => deps.actualizarEmpresa!(seleccion!, cambios)))),
    actualizarParametros: (cambios: Partial<ParametrosInput>) => capturar(seleccion!, () => requerida("actualizar parámetros", deps.actualizarParametros && (() => deps.actualizarParametros!(seleccion!, cambios)))),
    crearCuenta: (datos: CuentaInput) => capturar(seleccion!, () => requerida("crear cuenta", deps.crearCuenta && (() => deps.crearCuenta!(seleccion!, datos)))),
    actualizarCuenta: (filaId: number, cambios: Partial<CuentaInput>) => capturar(seleccion!, () => requerida("actualizar cuenta", deps.actualizarCuenta && (() => deps.actualizarCuenta!(seleccion!, filaId, cambios)))),
    eliminarCuenta: (filaId: number) => capturar(seleccion!, () => requerida("eliminar cuenta", deps.eliminarCuenta && (() => deps.eliminarCuenta!(seleccion!, filaId)))),
    crearProducto: (datos: ProductoInput) => capturar(seleccion!, () => requerida("crear producto", deps.crearProducto && (() => deps.crearProducto!(seleccion!, datos)))),
    actualizarProducto: (filaId: number, cambios: Partial<ProductoInput>) => capturar(seleccion!, () => requerida("actualizar producto", deps.actualizarProducto && (() => deps.actualizarProducto!(seleccion!, filaId, cambios)))),
    eliminarProducto: (filaId: number) => capturar(seleccion!, () => requerida("eliminar producto", deps.eliminarProducto && (() => deps.eliminarProducto!(seleccion!, filaId)))),
    guardarIndustria: (filas: readonly IndustriaInput[]) => capturar(seleccion!, () => requerida("guardar industria", deps.guardarIndustria && (() => deps.guardarIndustria!(seleccion!, filas)))),
    actualizarPublicados: (cambios: Pick<ParametrosInput, "cifrasPublicadasT1">) => capturar(seleccion!, () => requerida("guardar cifras publicadas", deps.actualizarParametros && (() => deps.actualizarParametros!(seleccion!, cambios)))),
    estaOcupado: () => ocupado,
    invalidar: () => { generacion++; },
    desmontar: () => { vigente = false; generacion++; },
  };
}

function mensajeError(error: unknown): string {
  if (!(error instanceof Error)) return "Error inesperado";
  if (/propiedad de origen|marcador/i.test(error.message)) {
    return "No se pudo restaurar el caso: los datos originales de esta empresa no se pueden identificar con seguridad. Cree una empresa nueva o cargue el caso de prueba.";
  }
  return error.message;
}
