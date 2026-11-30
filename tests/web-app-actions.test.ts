import { describe, expect, test } from "bun:test";
import { crearControlAcciones, type DependenciasAcciones } from "../src/web/acciones-menu";

const datos = (id: number) => ({ empresa: { id, nombre: `Empresa ${id}`, anioT: 2030 }, cuentas: [], productos: [], parametros: { tasaIsr: null, diasAnio: null, accionesT: null, accionesT1: null, valorNominal: null, precioMercado: null, umbralAmarillo: null, cifrasPublicadasT1: null }, industria: [] }) as never;
function setup(overrides: Partial<DependenciasAcciones> = {}) {
  const eventos: unknown[] = [];
  let estado: Record<string, unknown> = {};
  const deps: DependenciasAcciones = {
    restaurarCasoInicial: async () => datos(1), cargarCasoGenerico: async () => datos(2), crearEmpresa: async () => datos(3), fijarLineaBase: async () => ({}) as never,
    listarEmpresas: async () => [{ id: 1, nombre: "Empresa 1", anioT: 2030 }], obtenerResultados: async (id) => ({ empresa: { id, nombre: `Empresa ${id}`, anioT: 2030 } }) as never,
    publicar: (cambio) => { estado = { ...estado, ...cambio }; eventos.push(estado); }, ...overrides,
  };
  return { control: crearControlAcciones(deps), eventos, estado: () => estado };
}

describe("acciones del menú 5.0", () => {
  test("cada error de resultados publica su ID para que React salga de carga y ofrezca reintento", async () => {
    for (const camino of ["iniciar", "seleccionar", "recargarLecturas", "restaurar"] as const) {
      const publicaciones: Partial<import("../src/web/acciones-menu").EstadoAcciones>[] = [];
      const { control } = setup({
        obtenerResultados: async () => { throw new Error("GET falló"); },
        publicar: (cambio) => publicaciones.push(cambio),
      });
      if (camino === "seleccionar" || camino === "recargarLecturas") await control[camino](1);
      else await control[camino]();
      const errores = publicaciones.filter((cambio) => cambio.errorResultados);
      expect(errores.length).toBeGreaterThan(0);
      for (const error of errores) {
        expect(error.empresaId).toBe(1);
        expect(error.cargandoResultados).toBe(false);
      }
    }
  });
  test("carga datos crudos y resultados en paralelo y publica el snapshot solo si ambos pertenecen a la selección", async () => {
    const publicaciones: Partial<import("../src/web/acciones-menu").EstadoAcciones>[] = [];
    const { control } = setup({
      obtenerDatosEmpresa: async (id: number) => ({ empresa: { id, nombre: `Raw ${id}`, anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never,
      obtenerResultados: async (id: number) => ({ empresa: { id, nombre: `Calc ${id}`, anioT: 2030 } }) as never,
      publicar: (cambio: Partial<import("../src/web/acciones-menu").EstadoAcciones>) => publicaciones.push(cambio),
    });
    await control.iniciar();
    const snapshot = publicaciones.find((item) => item.datosEmpresa && item.resultados);
    expect(snapshot?.empresaId).toBe(1);
    expect(snapshot?.datosEmpresa?.empresa.nombre).toBe("Raw 1");
    expect(snapshot?.resultados?.empresa.nombre).toBe("Calc 1");
  });
  test("POST de captura fallido rechaza, conserva raw confirmado y permite reintento", async () => {
    let llamadas = 0;
    const { control, estado } = setup({
      obtenerDatosEmpresa: async (id: number) => ({ empresa: { id, nombre: "Confirmada", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never,
      actualizarEmpresa: async () => { llamadas++; throw new Error("POST rechazado"); },
    });
    await control.iniciar();
    await expect(control.actualizarEmpresa({ nombre: "Borrador" })).rejects.toThrow("POST rechazado");
    expect(estado()).toMatchObject({ datosEmpresa: { empresa: { nombre: "Confirmada" } }, capturaDesactualizada: false, ocupado: false });
    await expect(control.actualizarEmpresa({ nombre: "Reintento" })).rejects.toThrow("POST rechazado");
    expect(llamadas).toBe(2);
  });
  test("no publica datos crudos o resultados que respondieron con otro ID", async () => {
    const publicaciones: Partial<import("../src/web/acciones-menu").EstadoAcciones>[] = [];
    const { control } = setup({
      obtenerDatosEmpresa: async (id: number) => ({ empresa: { id: id + 1, nombre: "Respuesta incorrecta", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never,
      publicar: (cambio: Partial<import("../src/web/acciones-menu").EstadoAcciones>) => publicaciones.push(cambio),
    });
    await control.iniciar();
    expect(publicaciones.some((item) => item.datosEmpresa || item.resultados)).toBe(false);
    expect(publicaciones.at(-1)).toMatchObject({ empresaId: 1, errorResultados: expect.any(String), cargandoResultados: false });
  });
  test("POST aplicado con GET fallido no se repite y bloquea escrituras hasta recarga GET", async () => {
    let post = 0;
    let get = 0;
    const { control, estado } = setup({
      obtenerDatosEmpresa: async (id: number) => { get++; if (get === 2) throw new Error("GET caído"); return { empresa: { id, nombre: "Confirmada", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] } as never; },
      actualizarCuenta: async () => { post++; return {} as never; },
    });
    await control.iniciar();
    await control.actualizarCuenta(42, { nombre: "Actualizada" });
    expect(post).toBe(1);
    expect(estado()).toMatchObject({ capturaDesactualizada: true, error: expect.stringContaining("se aplicó") });
    await expect(control.actualizarCuenta(42, { nombre: "Otra" })).rejects.toThrow();
    expect(post).toBe(1);
    await control.recargarLecturas(1);
    expect(estado()).toMatchObject({ capturaDesactualizada: false, ocupado: false });
    await control.actualizarCuenta(42, { nombre: "Posterior a recarga" });
    expect(post).toBe(2);
  });
  test("mutex síncrono de captura rechaza una escritura simultánea antes del siguiente render", async () => {
    let terminar!: (value: never) => void;
    let escrituras = 0;
    const { control } = setup({
      obtenerDatosEmpresa: async (id: number) => ({ empresa: { id, nombre: "Empresa", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never,
      actualizarCuenta: () => { escrituras++; return new Promise((resolve) => { terminar = resolve; }); },
    });
    await control.iniciar();
    const primera = control.actualizarCuenta(4, { nombre: "Primera" });
    await expect(control.actualizarCuenta(4, { nombre: "Duplicada" })).rejects.toThrow();
    expect(escrituras).toBe(1);
    terminar({} as never);
    await primera;
    expect(escrituras).toBe(1);
  });
  test("restaurar incrementa revisión de captura para reiniciar borradores incluso con el mismo ID", async () => {
    const { control, estado } = setup();
    await control.iniciar();
    const revision = (estado() as { revisionCaptura?: number }).revisionCaptura;
    await control.restaurar();
    expect(estado()).toMatchObject({ empresaId: 1, revisionCaptura: (revision ?? 0) + 1 });
  });
  test("el reintento de lista no invalida una mutación en curso antes del render", async () => {
    let terminar!: (valor: never) => void;
    let lecturas = 0;
    const { control, estado } = setup({
      restaurarCasoInicial: () => new Promise((resolve) => { terminar = resolve; }),
      listarEmpresas: async () => { lecturas++; return [{ id: 1, nombre: "Empresa 1", anioT: 2030 }]; },
    });
    const accion = control.restaurar();
    await control.reintentarEmpresas();
    expect(lecturas).toBe(0);
    terminar(datos(1));
    await accion;
    expect(estado()).toMatchObject({ empresaId: 1, ocupado: false, resultados: { empresa: { id: 1 } } });
  });
  test("restaurar, cargar, crear y fijar línea base recargan lista y resultados", async () => {
    for (const accion of ["restaurar", "cargar", "crear", "lineaBase"] as const) {
      const { control, estado } = setup();
      if (accion === "crear") await control.crear("Nueva", 2040);
      else if (accion === "lineaBase") await control.lineaBase(1);
      else await control[accion]();
      expect(estado()).toMatchObject({ empresaId: accion === "restaurar" ? 1 : accion === "cargar" ? 2 : accion === "crear" ? 3 : 1, resultados: { empresa: { id: accion === "restaurar" ? 1 : accion === "cargar" ? 2 : accion === "crear" ? 3 : 1 } }, mensaje: "" });
    }
  });
  test("un fallo HTTP no borra los últimos datos y libera ocupado", async () => {
    const { control, estado } = setup({ cargarCasoGenerico: async () => { throw new Error("HTTP 500"); } });
    await control.cargar();
    expect(estado()).toMatchObject({ ocupado: false, error: "HTTP 500" });
  });
  test("un fallo al leer resultados tras mutación conserva empresa anterior", async () => {
    const { control, estado } = setup({ obtenerResultados: async () => { throw new Error("resultados caídos"); } });
    await control.cargar();
    expect(estado()).toMatchObject({ error: expect.stringContaining("se aplicó"), ocupado: false });
    expect(estado()).toHaveProperty("resultados", null);
  });
  test("si falla el refresco informa que la operación se aplicó y no la repite", async () => {
    let escrituras = 0;
    const { control, estado } = setup({ restaurarCasoInicial: async () => { escrituras++; return datos(1); }, listarEmpresas: async () => { throw new Error("lectura fallida"); } });
    await control.restaurar();
    expect(escrituras).toBe(1);
    expect(estado()).toMatchObject({ error: expect.stringContaining("se aplicó"), ocupado: false });
  });
  test("invalidar durante el refresco siempre libera el mutex y permite una nueva acción", async () => {
    let terminar!: (value: never) => void;
    let avisoRefresco!: () => void;
    const refrescoIniciado = new Promise<void>((resolve) => { avisoRefresco = resolve; });
    let escrituras = 0;
    const { control, estado } = setup({
      cargarCasoGenerico: async () => { escrituras++; return datos(2); },
      obtenerResultados: (() => { let llamadas = 0; return () => { llamadas++; return llamadas === 1 ? new Promise((resolve) => { terminar = resolve; avisoRefresco(); }) : Promise.resolve({ empresa: { id: 2 } } as never); }; })(),
    });
    const primera = control.cargar();
    await refrescoIniciado;
    control.invalidar();
    terminar({ empresa: { id: 2 } } as never);
    await primera;
    expect(estado()).toMatchObject({ ocupado: false });
    await control.cargar();
    expect(escrituras).toBe(2);
  });
  test("una acción rechazada no impide recargar solo lecturas sin repetir la escritura", async () => {
    let escrituras = 0;
    let lecturas = 0;
    const { control } = setup({
      restaurarCasoInicial: async () => { escrituras++; throw new Error("POST falló"); },
      listarEmpresas: async () => { lecturas++; return [{ id: 1, nombre: "Empresa 1", anioT: 2030 }]; },
      obtenerResultados: async (id) => ({ empresa: { id, nombre: `Empresa ${id}`, anioT: 2030 } }) as never,
    });
    await control.restaurar();
    await control.recargarLecturas(1);
    expect(escrituras).toBe(1);
    expect(lecturas).toBe(2);
  });
  test("el mutex síncrono rechaza la segunda acción simultánea", async () => {
    let terminar!: (value: never) => void;
    let escrituras = 0;
    const { control } = setup({ cargarCasoGenerico: () => { escrituras++; return new Promise((resolve) => { terminar = resolve; }); }, restaurarCasoInicial: async () => { escrituras++; return datos(1); } });
    const primera = control.cargar();
    await control.restaurar();
    terminar(datos(2));
    await primera;
    expect(escrituras).toBe(1);
  });
  test("una respuesta de refresco invalidada no publica datos obsoletos", async () => {
    let terminar!: (value: never) => void;
    let iniciado!: () => void;
    const listo = new Promise<void>((resolve) => { iniciado = resolve; });
    const { control, eventos } = setup({ obtenerResultados: () => new Promise((resolve) => { terminar = resolve; iniciado(); }) });
    const tarea = control.cargar();
    await listo;
    control.invalidar();
    terminar({ empresa: { id: 2 } } as never);
    await tarea;
    expect(eventos.some((evento) => (evento as { resultados?: { empresa?: { id?: number } } }).resultados?.empresa?.id === 2)).toBe(false);
  });
  test("desmontaje ignora la respuesta tardía", async () => {
    let terminar!: (value: never) => void;
    const { control, eventos } = setup({ restaurarCasoInicial: () => new Promise((resolve) => { terminar = resolve; }) });
    const tarea = control.restaurar();
    control.desmontar();
    terminar(datos(1));
    await tarea;
    expect(eventos).toHaveLength(1);
  });
  test("una lista inicial tardía no borra una empresa creada ni cambia su selección", async () => {
    let terminarLista!: (lista: never) => void;
    let llamadasLista = 0;
    const { control, estado } = setup({
      listarEmpresas: () => ++llamadasLista === 1
        ? new Promise((resolve) => { terminarLista = resolve; })
        : Promise.resolve([{ id: 1, nombre: "Vieja", anioT: 2030 }, { id: 3, nombre: "Empresa 3", anioT: 2040 }]),
    });
    const inicio = control.iniciar();
    await control.crear("Nueva", 2040);
    terminarLista([{ id: 1, nombre: "Vieja", anioT: 2030 }] as never);
    await inicio;
    expect(estado()).toMatchObject({ empresaId: 3, empresas: [{ id: 1 }, { id: 3 }] });
  });
  test("GET anterior al POST para el mismo id no sobrescribe el resultado posterior", async () => {
    let terminarLectura!: (resultado: never) => void;
    let llamadas = 0;
    let listo!: () => void;
    const lecturaIniciada = new Promise<void>((resolve) => { listo = resolve; });
    const { control, estado } = setup({
      obtenerResultados: (id) => {
        llamadas++;
        return llamadas === 1
          ? new Promise((resolve) => { terminarLectura = resolve; listo(); })
          : Promise.resolve({ empresa: { id, nombre: "Nuevo", anioT: 2040 } } as never);
      },
      restaurarCasoInicial: async () => datos(1),
    });
    const anterior = control.iniciar();
    await lecturaIniciada;
    await control.restaurar();
    terminarLectura({ empresa: { id: 1, nombre: "Viejo", anioT: 2030 } } as never);
    await anterior;
    expect(estado()).toMatchObject({ resultados: { empresa: { nombre: "Nuevo" } } });
  });
  test("lecturas iniciales tienen reintento solo GET, también desde lista vacía", async () => {
    let lecturas = 0;
    const { control, estado } = setup({
      listarEmpresas: async () => { lecturas++; return lecturas === 1 ? [] : [{ id: 1, nombre: "Empresa 1", anioT: 2030 }]; },
    });
    await control.iniciar();
    await control.reintentarEmpresas();
    expect(lecturas).toBe(2);
    expect(estado()).toMatchObject({ empresaId: 1 });
  });
  test("un resultado inicial fallido reintenta lecturas sin escribir", async () => {
    let resultadosLeidos = 0;
    const { control, estado } = setup({
      obtenerResultados: async (id) => {
        resultadosLeidos++;
        if (resultadosLeidos === 1) throw new Error("lectura fallida");
        return { empresa: { id, nombre: `Empresa ${id}`, anioT: 2030 } } as never;
      },
    });
    await control.iniciar();
    expect(estado()).toMatchObject({ errorResultados: "lectura fallida", cargandoResultados: false });
    await control.reintentarResultados();
    expect(resultadosLeidos).toBe(2);
    expect(estado()).toMatchObject({ resultados: { empresa: { id: 1 } }, ocupado: false });
  });
  test("recarga falla y queda recuperable mediante GET sin repetir POST", async () => {
    let escrituras = 0;
    let lecturas = 0;
    const { control, estado } = setup({
      restaurarCasoInicial: async () => { escrituras++; return datos(1); },
      listarEmpresas: async () => { lecturas++; if (lecturas === 1) throw new Error("caída"); return [{ id: 1, nombre: "Empresa 1", anioT: 2030 }]; },
    });
    await control.restaurar();
    await control.reintentarResultados();
    expect(escrituras).toBe(1);
    expect(estado()).toMatchObject({ ocupado: false, resultados: { empresa: { id: 1 } } });
  });
  test("recarga toma el mutex síncrono y serializa selección y mutaciones", async () => {
    let terminarLista!: (lista: never) => void;
    let escrituras = 0;
    const { control, estado } = setup({
      listarEmpresas: () => new Promise((resolve) => { terminarLista = resolve; }),
      restaurarCasoInicial: async () => { escrituras++; return datos(1); },
    });
    const recarga = control.recargarLecturas(1);
    expect(control.estaOcupado()).toBe(true);
    const seleccion = control.seleccionar(2);
    const mutacion = control.restaurar();
    expect(escrituras).toBe(0);
    terminarLista([{ id: 1, nombre: "Empresa 1", anioT: 2030 }] as never);
    await Promise.all([recarga, seleccion, mutacion]);
    expect(control.estaOcupado()).toBe(false);
    expect(estado()).toMatchObject({ empresaId: 1 });
  });
  test("POST fallido durante el GET inicial recupera estado con nuevas lecturas", async () => {
    let terminarLista!: (lista: never) => void;
    let listaCalls = 0;
    const { control, estado } = setup({
      listarEmpresas: () => ++listaCalls === 1
        ? new Promise((resolve) => { terminarLista = resolve; })
        : Promise.resolve([{ id: 1, nombre: "Empresa 1", anioT: 2030 }]),
      restaurarCasoInicial: async () => { throw new Error("POST falló"); },
    });
    const inicio = control.iniciar();
    await control.restaurar();
    terminarLista([{ id: 9, nombre: "Lista obsoleta", anioT: 2030 }] as never);
    await inicio;
    expect(estado()).toMatchObject({ empresaId: 1, cargandoEmpresas: false, cargandoResultados: false, ocupado: false, error: "POST falló" });
  });
  test("POST fallido mientras se lee resultado no deja la carga perpetua", async () => {
    let terminarResultado!: (resultado: never) => void;
    let avisar!: () => void;
    const resultadoIniciado = new Promise<void>((resolve) => { avisar = resolve; });
    let resultadoCalls = 0;
    const { control, estado } = setup({
      obtenerResultados: (id) => ++resultadoCalls === 1
        ? new Promise((resolve) => { terminarResultado = resolve; avisar(); })
        : Promise.resolve({ empresa: { id, nombre: `Empresa ${id}`, anioT: 2030 } } as never),
      restaurarCasoInicial: async () => { throw new Error("POST falló"); },
    });
    const inicio = control.iniciar();
    await resultadoIniciado;
    await control.restaurar();
    terminarResultado({ empresa: { id: 1, nombre: "Tardío", anioT: 2030 } } as never);
    await inicio;
    expect(estado()).toMatchObject({ error: "POST falló", cargandoEmpresas: false, cargandoResultados: false, resultados: { empresa: { nombre: "Empresa 1" } } });
  });
  test("una recarga invalidada termina y libera el mutex sin publicar su respuesta", async () => {
    let terminarLista!: (lista: never) => void;
    let llamadas = 0;
    const { control, estado } = setup({ listarEmpresas: () => ++llamadas === 1
      ? new Promise((resolve) => { terminarLista = resolve; })
      : Promise.resolve([{ id: 1, nombre: "Empresa 1", anioT: 2030 }]) });
    const recarga = control.recargarLecturas(1);
    control.invalidar();
    terminarLista([{ id: 1, nombre: "Obsoleta", anioT: 2030 }] as never);
    await recarga;
    expect(control.estaOcupado()).toBe(false);
    expect(estado()).toMatchObject({ ocupado: false });
    await control.restaurar();
  });
  test("recarga GET fallida conserva snapshot y revision, apaga ambas cargas y deja recuperar solo GET", async () => {
    let calls = 0;
    const { control, estado, eventos } = setup({
      obtenerDatosEmpresa: async (id) => ({ empresa: { id, nombre: "Raw", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never,
      obtenerResultados: async (id) => ({ empresa: { id, nombre: "Calc", anioT: 2030 } }) as never,
      listarEmpresas: async () => { calls++; if (calls === 3) throw new Error("GET lista falló"); return [{ id: 1, nombre: "Empresa 1", anioT: 2030 }]; },
    });
    await control.iniciar();
    const antes = estado() as unknown as import("../src/web/acciones-menu").EstadoAcciones;
    await control.recargarLecturas(1);
    expect(estado()).toMatchObject({ datosEmpresa: antes.datosEmpresa, resultados: antes.resultados, revisionCaptura: antes.revisionCaptura, capturaDesactualizada: true, cargandoEmpresas: false, cargandoResultados: false, error: expect.any(String) });
    expect(eventos.filter((item) => (item as { empresaId?: number }).empresaId === 1).every((item) => !(item as { datosEmpresa?: unknown; resultados?: unknown }).datosEmpresa || (item as { resultados?: unknown }).resultados)).toBe(true);
    await control.recargarLecturas(1);
    expect(estado()).toMatchObject({ capturaDesactualizada: false, revisionCaptura: antes.revisionCaptura });
  });
  test("línea base no remonta captura ni pierde snapshot", async () => {
    const { control, estado } = setup({ obtenerDatosEmpresa: async (id) => ({ empresa: { id, nombre: "Raw", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never });
    await control.iniciar();
    const antes = estado() as unknown as import("../src/web/acciones-menu").EstadoAcciones;
    await control.lineaBase(1);
    expect(estado()).toMatchObject({ datosEmpresa: antes.datosEmpresa, resultados: antes.resultados, revisionCaptura: antes.revisionCaptura, capturaDesactualizada: false });
  });
  test("fallo de reintento de empresas limpia cargas y mantiene último snapshot", async () => {
    let listas = 0;
    const { control, estado } = setup({
      obtenerDatosEmpresa: async (id) => ({ empresa: { id, nombre: "Raw", anioT: 2030 }, cuentas: [], productos: [], parametros: {}, industria: [] }) as never,
      listarEmpresas: async () => { if (++listas === 3) throw new Error("GET falló"); return [{ id: 1, nombre: "Empresa 1", anioT: 2030 }]; },
    });
    await control.iniciar();
    const antes = estado() as unknown as import("../src/web/acciones-menu").EstadoAcciones;
    await control.reintentarEmpresas();
    expect(estado()).toMatchObject({ datosEmpresa: antes.datosEmpresa, resultados: antes.resultados, revisionCaptura: antes.revisionCaptura, cargandoEmpresas: false, cargandoResultados: false, errorEmpresas: "GET falló" });
  });
});
