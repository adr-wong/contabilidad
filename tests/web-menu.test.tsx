import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa } from "../src/api/consultas";
import { MenuPrincipal } from "../src/web/MenuPrincipal";
import { mensajeCargaCaptura } from "../src/web/presentacion-captura";
import { crearControlAcciones, type EstadoAcciones } from "../src/web/acciones-menu";

const props = { onNavegar: () => {}, onRestaurar: () => {}, onCargarCaso: () => {}, onFijarLineaBase: () => {}, onCrearEmpresa: () => {}, onRecargar: () => {}, ocupado: false };
const resultado = {
  empresa: { id: 1, nombre: "Empresa ejemplo", anioT: 2031 },
  estadoResultados: { t: { ventasNetas: 1200, utilidadNeta: -300 }, t1: { ventasNetas: 1000, utilidadNeta: 200 } },
  flujoEfectivo: { t: { flujoEfectivoLibre: -500 }, t1: { flujoEfectivoLibre: 100 } },
  razones: { porCodigo: { roe: { t: { valor: .125, semaforo: "rojo" }, t1: { valor: .1, semaforo: "gris" } } } },
  validaciones: [{ id: "VA-9", aplica: true, cumple: true, numeroDiferencias: 0 }], lineaBase: null,
} as unknown as ResultadoEmpresa;
const render = (r: ResultadoEmpresa | null, ocupado = false) => renderToStaticMarkup(<MenuPrincipal {...props} resultado={r} ocupado={ocupado} />);

describe("menú principal", () => {
  test("no muestra el bloque de grupo e integrantes", () => {
    const html = render(null);
    expect(html).not.toContain("Datos del grupo");
    expect(html).not.toContain("Integrantes");
  });
  test("la lista vacía real del controlador no deja carga de captura permanente", async () => {
    let estado = { empresaId: null, cargandoEmpresas: true, cargandoResultados: false, errorEmpresas: "", errorResultados: "" } as Pick<EstadoAcciones, "empresaId" | "cargandoEmpresas" | "cargandoResultados" | "errorEmpresas" | "errorResultados">;
    const sinUso = async (): Promise<never> => { throw new Error("No debe consultarse sin empresa"); };
    const control = crearControlAcciones({
      listarEmpresas: async () => [], obtenerResultados: sinUso,
      restaurarCasoInicial: sinUso, cargarCasoGenerico: sinUso,
      crearEmpresa: sinUso, fijarLineaBase: sinUso,
      publicar: (cambio) => { estado = { ...estado, ...cambio }; },
    });
    await control.iniciar();
    expect(estado.empresaId).toBeNull();
    expect(estado.cargandoEmpresas).toBe(false);
    expect(mensajeCargaCaptura("captura", false, estado)).toBe("Seleccione o cree una empresa para capturar datos.");
  });
  test("presentación de captura no confunde empresa vacía con carga ni muestra carga en otras vistas", () => {
    const estado = { empresaId: null, cargandoEmpresas: true, cargandoResultados: false, errorEmpresas: "", errorResultados: "" };
    expect(mensajeCargaCaptura("captura", false, estado)).toBe("Cargando captura…");
    expect(mensajeCargaCaptura("captura", false, { ...estado, cargandoEmpresas: false, errorEmpresas: "Lectura fallida" })).toBeNull();
    expect(mensajeCargaCaptura("captura", false, { ...estado, errorResultados: "Lectura fallida" })).toBeNull();
    expect(mensajeCargaCaptura("menu", false, estado)).toBeNull();
    expect(mensajeCargaCaptura("captura", true, estado)).toBeNull();
  });
  test("muestra cifras dinámicas, diferencias absolutas y semáforo textual", () => {
    const html = render(resultado);
    for (const texto of ["2031", "2030", "1,200", "−US$ 300", "12.50%", "2.50", "rojo", "0 diferencias"]) expect(html).toContain(texto);
  });
  test("sin resultado conserva los accesos rápidos y muestra N/D sin éxito falso", () => {
    const html = render(null);
    expect(html).toContain("N/D");
    expect(html).toContain("Sin referencia");
    expect(html).toContain("Antes vs. después");
    expect(html).toContain("Razones y Du Pont");
    expect(html).toContain("disabled");
  });
  test("distingue validación con diferencias y no aplicable", () => {
    const fallo = { ...resultado, validaciones: [{ id: "VA-9", aplica: true, cumple: false, numeroDiferencias: 3, filas: [], clavesDesconocidas: [] }] } as ResultadoEmpresa;
    const sinReferencia = { ...resultado, validaciones: [{ id: "VA-9", aplica: false, cumple: true, numeroDiferencias: 0, filas: [], clavesDesconocidas: [] }] } as ResultadoEmpresa;
    expect(render(fallo)).toContain("Validación 9 (t−1):");
    expect(render(fallo)).toContain("3 diferencias");
    expect(render(sinReferencia)).toContain("Sin referencia");
    expect(render(sinReferencia)).toContain("Validación 9 (t−1):");
  });
  test("deshabilita acciones ocupadas y expone formulario sin año predeterminado", () => {
    const html = render(resultado, true);
    expect(html).toContain("Restaurar caso inicial");
    expect(html).toContain("Cargar caso de prueba");
    expect(html).toContain("Empresa nueva");
    expect(html).toContain("disabled");
    expect(html).toContain('type="number"');
    expect(html).toContain('min="3"');
    expect(html).toContain('max="9999"');
    const accesos = html.match(/<section aria-label="Accesos rápidos">(.*?)<\/section>/)?.[1] ?? "";
    expect(accesos.match(/<button /g)).toHaveLength(3);
    expect(accesos).not.toContain("disabled");
    expect(html).toContain('semaforo-rojo');
    expect(html).toContain('<details class="menu-formula">');
  });
});
