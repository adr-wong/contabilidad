import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { TablaCuentas, parsearImporte } from "../src/web/TablaCuentas";
import { crearAltaCuenta, crearStoreFilaCuenta } from "../src/web/store-fila-cuenta";
import type { CuentaInput } from "../src/api/contratos";
import type { CuentaLeida } from "../src/api/consultas";

const cuenta: CuentaLeida = { id: 8, empresaId: 1, nombre: "Primera", rubro: "AC-CAJA", debeT: 1, haberT: 0, saldoT1: 2, saldoT2: 3 };
function diferido<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolver = res; rechazar = rej; });
  return { promise, resolver, rechazar };
}

describe("coordinación real de fila de cuenta", () => {
  test("el guardado numérico real rechaza inválidos y convierte vacío en cero", async () => {
    const s = crearStoreFilaCuenta(cuenta);
    const cambios: Partial<CuentaInput>[] = [];
    const guardar = async (dato: Partial<CuentaInput>) => { cambios.push(dato); };
    for (const invalido of ["-1", "Infinity", "abc"]) {
      s.editar("debeT", invalido);
      expect(await s.guardarCampo("debeT", guardar)).toBe(false);
      expect(s.getSnapshot().campos.debeT.error).toBeTruthy();
    }
    expect(cambios).toHaveLength(0);
    s.editar("debeT", "");
    expect(await s.guardarCampo("debeT", guardar)).toBe(true);
    expect(cambios).toEqual([{ debeT: 0 }]);
  });
  test("edición concurrente con PATCH conserva la versión mostrada y la reintenta", async () => {
    const s = crearStoreFilaCuenta(cuenta); const patch = diferido<void>(); const llamadas: Partial<CuentaInput>[] = [];
    s.editar("nombre", "Primera editada"); const guardado = s.guardarCampo("nombre", async cambios => { llamadas.push(cambios); await patch.promise; });
    expect(s.editar("nombre", "Última edición")).toBe(false); patch.resolver(); await guardado;
    expect(s.getSnapshot().campos.nombre.borrador).toBe("Primera editada");
    expect(s.getSnapshot().campos.nombre.sucio).toBe(false);
    await s.guardarCampo("nombre", async cambios => { llamadas.push(cambios); });
    expect(llamadas).toEqual([{ nombre: "Primera editada" }]);
  });

  test("cambio de rubro durante bloqueo queda visible y con reintento", async () => {
    const s = crearStoreFilaCuenta(cuenta);
    s.editar("rubro", "AC-BANCO");
    expect(await s.guardarCampo("rubro", async () => {}, false)).toBe(false);
    expect(s.getSnapshot().campos.rubro.borrador).toBe("AC-BANCO");
    expect(s.getSnapshot().campos.rubro.error).toBeTruthy();
    expect(await s.guardarCampo("rubro", async () => {})).toBe(true);
  });

  test("fallo PATCH permite reintentar; sincronizar props solo reemplaza campos limpios", async () => {
    const s = crearStoreFilaCuenta(cuenta); s.editar("nombre", "Nuevo");
    await s.guardarCampo("nombre", async () => { throw new Error("fallo"); });
    s.sincronizar({ ...cuenta, nombre: "Servidor", debeT: 9 });
    expect(s.getSnapshot().campos.nombre.borrador).toBe("Nuevo");
    expect(s.getSnapshot().campos.nombre.error).toBe("fallo");
    expect(s.getSnapshot().campos.debeT.borrador).toBe("9");
    await s.guardarCampo("nombre", async () => {});
    expect(s.getSnapshot().campos.nombre.sucio).toBe(false);
  });

  test("delete comparte lock con PATCH, cancelación no altera errores de rubro", async () => {
    const s = crearStoreFilaCuenta(cuenta); const patch = diferido<void>(); let deletes = 0;
    s.editar("rubro", "INVALIDO"); await s.guardarCampo("rubro", async () => { throw new Error("rubro falla"); });
    s.confirmarEliminar(false);
    expect(s.getSnapshot().campos.rubro.error).toBe("rubro falla");
    s.editar("nombre", "Otro"); const guardado = s.guardarCampo("nombre", async () => patch.promise);
    s.confirmarEliminar(true);
    s.confirmarEliminar(true);
    expect(await s.eliminar(async () => { deletes++; })).toBe(false);
    expect(deletes).toBe(0);
    patch.resolver(); await guardado;
    s.confirmarEliminar(false);
    expect(s.getSnapshot().campos.rubro.error).toBe("rubro falla");
    await s.guardarCampo("rubro", async () => {});
    s.confirmarEliminar(true);
    expect(await s.eliminar(async () => { deletes++; })).toBe(true);
    expect(deletes).toBe(1);
  });

  test("alta valida nombre, convierte importes vacíos a cero y bloquea doble submit", async () => {
    const patch = diferido<void>(); const payloads: CuentaInput[] = [];
    const alta = crearAltaCuenta(async datos => { payloads.push(datos); await patch.promise; });
    expect((await alta("   ", "", ["", "", "", ""], true)).estado).toBe("invalido");
    const primera = alta("  Nueva  ", "AC-CAJA", ["", "2", "", "4"], true);
    expect((await alta("Otra", "", ["1", "1", "1", "1"], true)).estado).toBe("ocupado");
    expect(payloads).toEqual([{ nombre: "Nueva", rubro: "AC-CAJA", debeT: 0, haberT: 2, saldoT1: 0, saldoT2: 4 }]);
    patch.resolver(); expect((await primera).estado).toBe("creado");
  });
});

describe("tabla de cuentas", () => {
  test("muestra filas, años derivados, rubros, totales y selección desconocida", () => {
    const desconocida: CuentaLeida = { ...cuenta, rubro: "DESCONOCIDO" };
    const html = renderToStaticMarkup(<TablaCuentas cuentas={[desconocida]} anioT={2031} ocupado={false} totales={{ totalDebe: 33, totalHaber: 44 }} onActualizar={async () => {}} onCrear={async () => {}} onEliminar={async () => {}} />);
    for (const texto of ["Primera", "2031", "2030", "2029", "DESCONOCIDO", "AC-CAJA", "US$ 33", "US$ 44"]) expect(html).toContain(texto);
    expect(html).toContain('value="DESCONOCIDO" selected');
  });
  test("acepta vacío como cero y rechaza importes inválidos", () => {
    expect(parsearImporte("")).toBe(0);
    expect(parsearImporte(" 12.5 ")).toBe(12.5);
    for (const valor of ["-1", "Infinity", "1e999", "abc"]) expect(parsearImporte(valor)).toBeNull();
  });
});
