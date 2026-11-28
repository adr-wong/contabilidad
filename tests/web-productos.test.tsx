import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ProductoLeido } from "../src/api/consultas";
import type { ProductoInput } from "../src/api/contratos";
import type { ConciliacionVentasProducto } from "../src/domain/indicadores-complementarios";
import { TablaProductos, convertirCampoProducto, crearAltaProducto, importeProducto } from "../src/web/TablaProductos";
import { crearStoreCampos } from "../src/web/store-campo";

const alfa: ProductoLeido = { id: 8, empresaId: 1, nombre: "Alfa", unidadesT: 2, precioT: 10 };
const beta: ProductoLeido = { id: 9, empresaId: 1, nombre: "Beta", unidadesT: 3, precioT: 4 };
const conciliacion: ConciliacionVentasProducto = {
  hayProductos: true,
  productos: [
    { nombre: "Alfa", unidades: 2, precio: 10, ventas: 999, participacion: 0.75 },
    { nombre: "Beta", unidades: 3, precio: 4, ventas: 111, participacion: 0.25 },
  ],
  totalVentas: 12345,
  ventasBrutas: 12345,
  diferencia: 0,
};

function diferido<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolver = res; rechazar = rej; });
  return { promise, resolver, rechazar };
}

const props = { anioT: 2031, ocupado: false, conciliacion, onActualizar: async (_id: number, _cambios: Partial<ProductoInput>) => {}, onCrear: async (_datos: ProductoInput) => {}, onEliminar: async (_id: number) => {} };

describe("tabla de productos E4", () => {
  test("renderiza N filas con ids por empresa/id y años reales", () => {
    const html = renderToStaticMarkup(<TablaProductos productos={[alfa, beta]} {...props} />);
    expect(html).toContain("Alfa");
    expect(html).toContain("Beta");
    expect(html).toContain('id="producto-1-8-nombre"');
    expect(html).toContain('id="producto-1-9-precioT"');
    expect(html).toContain('id="producto-1-8-unidadesT"');
    expect(html).toContain("Unidades 2031");
    expect(html).toContain("Precio 2031");
    expect(html).toContain("Ventas 2031");
    expect(html).not.toContain("2030");
  });

  test("usa importes y total del backend; sin coincidencia muestra N/D", () => {
    const huerfano: ProductoLeido = { ...alfa, id: 10, nombre: "Gamma" };
    const html = renderToStaticMarkup(<TablaProductos productos={[alfa, huerfano]} {...props} />);
    expect(html).toContain("US$ 999");
    expect(html).toContain("US$ 12,345");
    expect(html).toContain("N/D");
    expect(html).not.toContain("US$ 20");
    expect(html).not.toContain("US$ 1,110");
    const sinConciliacion = renderToStaticMarkup(<TablaProductos productos={[alfa]} {...props} conciliacion={null} />);
    expect(sinConciliacion).toContain("N/D");
    expect(sinConciliacion).not.toContain("US$ 20");
    expect(sinConciliacion).not.toContain("US$ 0");
  });

  test("productos idénticos comparten el importe emparejado por nombre/unidades/precio", () => {
    const copia: ProductoLeido = { ...alfa, id: 11 };
    expect(importeProducto(alfa, conciliacion)).toBe(999);
    expect(importeProducto(copia, conciliacion)).toBe(999);
    expect(importeProducto(beta, conciliacion)).toBe(111);
    expect(importeProducto({ ...alfa, precioT: 11 }, conciliacion)).toBeNull();
    const html = renderToStaticMarkup(<TablaProductos productos={[alfa, copia]} {...props} />);
    expect(html.match(/US\$ 999/g)).toHaveLength(2);
  });

  test("vacío explica que VA-6 no aplica", () => {
    const html = renderToStaticMarkup(<TablaProductos productos={[]} {...props} conciliacion={null} />);
    expect(html).toContain("la validación 6 no aplica");
  });
});

describe("validación y alta de productos", () => {
  test("convierte nombre/unidades/precio con vacío a cero y rechaza inválidos", () => {
    expect(convertirCampoProducto("nombre", "  Nuevo  ")).toEqual({ ok: true, patch: { nombre: "Nuevo" } });
    expect(convertirCampoProducto("nombre", "   ").ok).toBe(false);
    expect(convertirCampoProducto("unidadesT", "")).toEqual({ ok: true, patch: { unidadesT: 0 } });
    expect(convertirCampoProducto("precioT", " 2.5 ")).toEqual({ ok: true, patch: { precioT: 2.5 } });
    expect(convertirCampoProducto("unidadesT", "0")).toEqual({ ok: true, patch: { unidadesT: 0 } });
    for (const valor of ["-1", "Infinity", "1e999", "abc"]) {
      expect(convertirCampoProducto("unidadesT", valor).ok).toBe(false);
      expect(convertirCampoProducto("precioT", valor).ok).toBe(false);
    }
  });

  test("alta envía payload limpio, bloquea doble submit y conserva el intento tras rechazo", async () => {
    const red = diferido<void>();
    const payloads: ProductoInput[] = [];
    const alta = crearAltaProducto(async (datos) => { payloads.push(datos); await red.promise; });
    expect((await alta("   ", "", "", true)).estado).toBe("invalido");
    expect((await alta("Malo", "-1", "", true)).estado).toBe("invalido");
    expect(payloads).toHaveLength(0);
    const primera = alta("  Nuevo  ", "", "2.5", true);
    expect((await alta("Otro", "1", "1", true)).estado).toBe("ocupado");
    expect(payloads).toEqual([{ nombre: "Nuevo", unidadesT: 0, precioT: 2.5 }]);
    red.resolver();
    expect((await primera).estado).toBe("creado");
    expect((await alta("Otro", "1", "1", false)).estado).toBe("ocupado");

    const falla = crearAltaProducto(async () => { throw new Error("sin conexión"); });
    expect(await falla("Reintento", "1", "1", true)).toEqual({ estado: "error", error: "sin conexión" });
    expect((await falla("Reintento", "1", "1", true)).estado).toBe("error");
  });
});

describe("eliminación de fila de producto compartiendo lock con el PATCH", () => {
  test("no elimina con PATCH en curso, con borrador sucio ni con ocupación global", async () => {
    const store = crearStoreCampos({ nombre: "Alfa", unidadesT: 2, precioT: 10 });
    store.editar("nombre", "Alfa editada");
    let eliminados = 0;
    store.confirmarEliminar(true);
    expect(await store.eliminar(async () => { eliminados++; })).toBe(false);
    expect(eliminados).toBe(0);
    await store.guardar("nombre", async () => {});

    const patch = diferido<void>();
    store.editar("precioT", "11");
    const guardado = store.guardar("precioT", async () => { await patch.promise; });
    expect(await store.eliminar(async () => { eliminados++; })).toBe(false);
    expect(eliminados).toBe(0);
    patch.resolver();
    await guardado;

    store.confirmarEliminar(true);
    expect(await store.eliminar(async () => { eliminados++; }, false)).toBe(false);
    expect(eliminados).toBe(0);
    expect(store.getSnapshot().errorEliminar).toBeTruthy();
  });

  test("cancelar no borra el error de un campo; confirmar sí elimina cuando está limpio", async () => {
    const store = crearStoreCampos({ nombre: "Alfa", unidadesT: 2, precioT: 10 });
    store.editar("nombre", "Alfa mala");
    await store.guardar("nombre", async () => { throw new Error("fallo de nombre"); });
    store.confirmarEliminar(true);
    store.confirmarEliminar(false);
    expect(store.getSnapshot().campos.nombre.error).toBe("fallo de nombre");
    store.confirmarEliminar(true);
    let eliminados = 0;
    expect(await store.eliminar(async () => { eliminados++; })).toBe(false);
    expect(eliminados).toBe(0);
    await store.guardar("nombre", async () => {});
    expect(await store.eliminar(async () => {}, false)).toBe(false);
    expect(store.getSnapshot().errorEliminar).toBeTruthy();
    expect(await store.eliminar(async () => { eliminados++; })).toBe(true);
    expect(eliminados).toBe(1);
    expect(store.getSnapshot().confirmarEliminar).toBe(false);
  });
});
