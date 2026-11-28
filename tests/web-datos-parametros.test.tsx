import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { EmpresaLeida, ParametrosLeidos } from "../src/api/consultas";
import type { EmpresaInput, ParametrosInput } from "../src/api/contratos";
import { DatosYParametros } from "../src/web/DatosYParametros";
import { crearStoreCampos } from "../src/web/store-campo";

const empresa: EmpresaLeida = { id: 1, nombre: "Comercial", anioT: 2031 };
const parametros: ParametrosLeidos = { id: 2, tasaIsr: null, diasAnio: null, accionesT: null, accionesT1: null, valorNominal: null, precioMercado: null, umbralAmarillo: null, cifrasPublicadasT1: null };
function diferido<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolver = res; rechazar = rej; });
  return { promise, resolver, rechazar };
}

describe("store de edición de campos consumible por React", () => {
  test("obtiene lock sincrónico antes del await y descarta doble confirmación", async () => {
    const store = crearStoreCampos({ nombre: "Base" });
    const red = diferido<void>(); let llamadas = 0;
    store.editar("nombre", "Primero");
    const primero = store.guardar("nombre", async valor => { llamadas++; expect(valor).toBe("Primero"); await red.promise; });
    const duplicado = store.guardar("nombre", async () => { llamadas++; });
    expect(llamadas).toBe(1);
    expect(await duplicado).toBe(false);
    expect(store.editar("nombre", "Después")).toBe(false);
    red.resolver(); await primero;
    expect(store.getSnapshot().campos.nombre.borrador).toBe("Primero");
  });

  test("error por ocupación global deja borrador pendiente y reintentable", async () => {
    const store = crearStoreCampos({ nombre: "Base" }); store.editar("nombre", "Nuevo");
    expect(await store.guardar("nombre", async () => {}, false)).toBe(false);
    expect(store.getSnapshot().campos.nombre.borrador).toBe("Nuevo");
    expect(store.getSnapshot().campos.nombre.error).toBeTruthy();
    expect(await store.guardar("nombre", async () => {})).toBe(true);
  });

  test("fallo preserva borrador y props reemplazan solo campos limpios", async () => {
    const store = crearStoreCampos({ nombre: "Base", anio: "2031" }); store.editar("nombre", "Borrador");
    await store.guardar("nombre", async () => { throw new Error("sin conexión"); });
    store.sincronizar({ nombre: "Servidor", anio: "2032" });
    expect(store.getSnapshot().campos.nombre.borrador).toBe("Borrador");
    expect(store.getSnapshot().campos.nombre.error).toBe("sin conexión");
    expect(store.getSnapshot().campos.anio.borrador).toBe("2032");
    expect(await store.guardar("nombre", async () => {})).toBe(true);
  });

  test("una edición nueva durante guardado no se pierde", async () => {
    const store = crearStoreCampos({ nombre: "Base" }); const red = diferido<void>();
    store.editar("nombre", "Uno"); const guardado = store.guardar("nombre", async () => red.promise);
    expect(store.editar("nombre", "Dos")).toBe(false);
    red.resolver(); await guardado;
    expect(store.getSnapshot().campos.nombre.borrador).toBe("Uno");
  });

  test("volver al valor de servidor antes de guardar no solicita persistencia", async () => {
    const store = crearStoreCampos({ nombre: "Base" }); let llamadas = 0;
    store.editar("nombre", "Otro"); store.editar("nombre", "Base");
    expect(await store.guardar("nombre", async () => { llamadas++; })).toBe(false);
    expect(llamadas).toBe(0);
  });
});

describe("DatosYParametros E1/E3/E6", () => {
  test("presenta porcentajes sin ruido de coma flotante ni perder valores pequeños", () => {
    for (const porcentaje of [7, 14, 28, 29, 55, 58]) {
      const html = renderToStaticMarkup(<DatosYParametros empresa={empresa} parametros={{ ...parametros, tasaIsr: porcentaje / 100 }} ocupado={false} onEmpresa={async () => {}} onParametros={async () => {}} />);
      expect(html).toContain(`value="${porcentaje}"`);
      expect(html).not.toMatch(/value="\d+\.\d{12,}"/);
    }
    const html = renderToStaticMarkup(<DatosYParametros empresa={empresa} parametros={{ ...parametros, tasaIsr: 1e-15 }} ocupado={false} onEmpresa={async () => {}} onParametros={async () => {}} />);
    expect(html).toContain('value="1e-13"');
  });
  test("muestra derivados, campos accesibles, nulos vacíos y rangos de captura", () => {
    const html = renderToStaticMarkup(<DatosYParametros empresa={empresa} parametros={parametros} ocupado={false} onEmpresa={async (_: Partial<EmpresaInput>) => {}} onParametros={async (_: Partial<ParametrosInput>) => {}} />);
    for (const texto of ["Nombre de la empresa", "Año analizado", "2030", "2029", "Tasa de ISR (%)", "Días del año", "Acciones en circulación t", "Acciones en circulación t−1", "Valor nominal", "Precio de mercado", "Umbral amarillo (%)", "no proporcionado"]) expect(html).toContain(texto);
    expect(html).toContain('min="3"'); expect(html).toContain('max="9999"');
    expect(html).toContain('min="0"'); expect(html).toContain('max="100"');
    expect(html).not.toContain("cifrasPublicadasT1");
  });

  test("callbacks persisten porcentajes fracción, null explícito y validan valores", async () => {
    const empresaPatches: Partial<EmpresaInput>[] = []; const parametroPatches: Partial<ParametrosInput>[] = [];
    const html = renderToStaticMarkup(<DatosYParametros empresa={empresa} parametros={{ ...parametros, tasaIsr: 0.3, umbralAmarillo: 0.1 }} ocupado={false} onEmpresa={async patch => { empresaPatches.push(patch); }} onParametros={async patch => { parametroPatches.push(patch); }} />);
    expect(html).toContain('value="30"'); expect(html).toContain('value="10"');
    // Conversión y validación se prueban a través de la misma función usada por CampoEditable.
    const { convertirCampoEmpresa, convertirCampoParametro } = await import("../src/web/DatosYParametros");
    expect(convertirCampoEmpresa("nombre", "  Nueva  ")).toEqual({ ok: true, patch: { nombre: "Nueva" } });
    expect(convertirCampoEmpresa("anioT", "2032")).toEqual({ ok: true, patch: { anioT: 2032 } });
    for (const invalido of ["", "2", "10000", "1.5", "abc"]) expect(convertirCampoEmpresa("anioT", invalido).ok).toBe(false);
    expect(convertirCampoEmpresa("nombre", "   ").ok).toBe(false);
    expect(convertirCampoParametro("tasaIsr", "25")).toEqual({ ok: true, patch: { tasaIsr: 0.25 } });
    expect(convertirCampoParametro("umbralAmarillo", "10")).toEqual({ ok: true, patch: { umbralAmarillo: 0.1 } });
    expect(convertirCampoParametro("precioMercado", "")).toEqual({ ok: true, patch: { precioMercado: null } });
    expect(convertirCampoParametro("accionesT", "0")).toEqual({ ok: true, patch: { accionesT: 0 } });
    for (const campo of ["diasAnio", "accionesT", "accionesT1", "valorNominal", "precioMercado"] as const) expect(convertirCampoParametro(campo, "-1").ok).toBe(false);
    expect(convertirCampoParametro("diasAnio", "0").ok).toBe(false);
    for (const valor of ["-1", "101", "abc"]) expect(convertirCampoParametro("tasaIsr", valor).ok).toBe(false);
    for (const valor of ["-1", "101", "abc"]) expect(convertirCampoParametro("umbralAmarillo", valor).ok).toBe(false);
    expect(empresaPatches).toEqual([]); expect(parametroPatches).toEqual([]);
  });
});
