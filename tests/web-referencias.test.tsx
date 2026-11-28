import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { IndustriaLeida } from "../src/api/consultas";
import { industriaSchema } from "../src/api/contratos";
import type { IndustriaInput, ParametrosInput } from "../src/api/contratos";
import { CLAVES_PUBLICADAS_T1 } from "../src/domain/validaciones-t1";
import {
  CLAVES_PUBLICADAS_UI,
  INDICADORES_INDUSTRIA,
  ReferenciasComparacion,
  construirCifrasPublicadas,
  construirFilasIndustria,
  convertirReferencia,
  mostrarReferencia,
  valoresPublicadas,
} from "../src/web/ReferenciasComparacion";
import { crearStoreCampos } from "../src/web/store-campo";

const industriaBase: readonly IndustriaLeida[] = INDICADORES_INDUSTRIA.map((indicador, indice) => ({
  id: indice + 1,
  empresaId: 1,
  indicador: indicador.codigo,
  valor: indicador.esPorcentaje ? 0.045 : indice + 1,
}));

function confirmadosDe(valores: Record<string, unknown>) {
  return crearStoreCampos<string>(valores).valoresConfirmados();
}

describe("metadatos de referencia E5/E7", () => {
  test("lista los 13 códigos de razón con nombre y unidad", () => {
    expect(INDICADORES_INDUSTRIA.map((fila) => fila.codigo)).toEqual([
      "margenUtilidad",
      "roa",
      "roe",
      "rotacionCxc",
      "periodoPromedioCobranza",
      "rotacionInventario",
      "rotacionActivosFijos",
      "rotacionActivosTotales",
      "razonCirculante",
      "razonRapida",
      "deudasActivos",
      "interesGanado",
      "coberturaCargosFijos",
    ]);
    expect(INDICADORES_INDUSTRIA).toHaveLength(13);
    for (const fila of INDICADORES_INDUSTRIA) {
      expect(fila.nombre.length).toBeGreaterThan(0);
      expect(["%", "días", "veces"]).toContain(fila.unidad);
    }
    expect(INDICADORES_INDUSTRIA.filter((fila) => fila.esPorcentaje).map((fila) => fila.codigo)).toEqual([
      "margenUtilidad",
      "roa",
      "roe",
      "deudasActivos",
    ]);
    expect(INDICADORES_INDUSTRIA.find((fila) => fila.codigo === "periodoPromedioCobranza")?.unidad).toBe("días");
  });

  test("publica las ocho claves conocidas t−1 con etiqueta y unidad", () => {
    expect(CLAVES_PUBLICADAS_UI.map((fila) => fila.clave)).toEqual([
      "utilidadNeta",
      "utilidadPorAccion",
      "flujoOperacion",
      "flujoInversion",
      "flujoFinanciamiento",
      "variacionNetaEfectivo",
      "flujoEfectivoLibre",
      "totalActivos",
    ]);
    expect(CLAVES_PUBLICADAS_UI.find((fila) => fila.clave === "utilidadPorAccion")?.unidad).toBe("UPA");
    expect(CLAVES_PUBLICADAS_UI.find((fila) => fila.clave === "utilidadNeta")?.etiqueta).toBe("Utilidad neta");
  });

  test("los catálogos de la UI coinciden con el dominio y el contrato, sin base de datos", () => {
    expect(CLAVES_PUBLICADAS_UI.map((fila) => fila.clave)).toEqual(Object.keys(CLAVES_PUBLICADAS_T1));
    for (const fila of CLAVES_PUBLICADAS_UI) {
      expect(fila.etiqueta).toBe(CLAVES_PUBLICADAS_T1[fila.clave]?.etiqueta ?? "");
    }
    expect(INDICADORES_INDUSTRIA.map((fila) => fila.codigo)).toEqual([
      ...industriaSchema.shape.indicador.options,
    ]);
  });
});

describe("presentación y conversión de referencias", () => {
  test("distingue vacío de cero y no redondea la entrada", () => {
    expect(mostrarReferencia(null, false)).toBe("");
    expect(mostrarReferencia(0, false)).toBe("0");
    expect(mostrarReferencia(-0, false)).toBe("0");
    expect(mostrarReferencia(1e-15, true)).toBe("1e-13");
    expect(mostrarReferencia(0.045, true)).toBe("4.5");
    expect(mostrarReferencia(-0.05, true)).toBe("-5");
    for (const porcentaje of [4.5, 5.5, 11.5, 50, 7, 14, 28, 29]) {
      expect(mostrarReferencia(porcentaje / 100, true)).toBe(String(porcentaje));
    }
    expect(mostrarReferencia(1.25, false)).toBe("1.25");
  });

  test("convierte porcentajes de presentación y acepta cualquier finito, incluido negativo", () => {
    expect(convertirReferencia("", true)).toEqual({ ok: true, valor: null });
    expect(convertirReferencia("   ", false)).toEqual({ ok: true, valor: null });
    expect(convertirReferencia("4.5", true)).toEqual({ ok: true, valor: 0.045 });
    expect(convertirReferencia("0", false)).toEqual({ ok: true, valor: 0 });
    expect(convertirReferencia("-5", true)).toEqual({ ok: true, valor: -0.05 });
    expect(convertirReferencia("-2.5", false)).toEqual({ ok: true, valor: -2.5 });
    expect(convertirReferencia("1e-5", false)).toEqual({ ok: true, valor: 0.00001 });
    for (const invalido of ["abc", "Infinity", "-Infinity", "NaN"]) {
      expect(convertirReferencia(invalido, false).ok).toBe(false);
    }
    expect(convertirReferencia("abc", true).ok).toBe(false);
  });
});

describe("cuerpos de persistencia E5/E7", () => {
  test("construye las 13 filas con solo indicador y valor, sin inventar ceros", () => {
    const filas = construirFilasIndustria(industriaBase, confirmadosDe({}));
    expect(filas).toHaveLength(13);
    for (const fila of filas) {
      expect(Object.keys(fila).sort()).toEqual(["indicador", "valor"]);
      expect(INDICADORES_INDUSTRIA.some((meta) => meta.codigo === fila.indicador)).toBe(true);
    }
    expect(filas.find((fila) => fila.indicador === "margenUtilidad")?.valor).toBe(0.045);
  });

  test("un valor ausente se publica como null, no como 0", () => {
    const filas = construirFilasIndustria([], confirmadosDe({}));
    expect(filas).toHaveLength(13);
    expect(filas.every((fila) => fila.valor === null)).toBe(true);
  });

  test("guardar un campo usa confirmados y no persiste un borrador ajeno válido", () => {
    const store = crearStoreCampos<string>({
      margenUtilidad: "4.5",
      roa: "5.5",
      roe: "11.5",
      deudasActivos: "50",
    });
    expect(store.editar("roa", "6.25")).toBe(true);
    const filas = construirFilasIndustria(industriaBase, store.valoresConfirmados(), {
      codigo: "roe",
      valor: 0.12,
    });
    const porCodigo = Object.fromEntries(filas.map((fila) => [fila.indicador, fila.valor]));
    expect(porCodigo.margenUtilidad).toBe(0.045);
    expect(porCodigo.roa).toBe(0.055);
    expect(porCodigo.roe).toBe(0.12);
    expect(porCodigo.razonCirculante).toBe(9);
    expect(porCodigo.coberturaCargosFijos).toBe(13);

    const borradorRoa = store.getSnapshot().campos.roa;
    expect(borradorRoa?.borrador).toBe("6.25");
    expect(borradorRoa?.sucio).toBe(true);
  });

  test("un borrador ajeno inválido no revierte el valor guardado ni las props atrasadas", async () => {
    const store = crearStoreCampos<string>({ margenUtilidad: "4.5", roa: "5.5" });
    store.editar("margenUtilidad", "6");
    expect(await store.guardar("margenUtilidad", async () => "6")).toBe(true);
    store.editar("margenUtilidad", "-");

    const filas = construirFilasIndustria(industriaBase, store.valoresConfirmados(), {
      codigo: "roa",
      valor: 0.0625,
    });
    const porCodigo = Object.fromEntries(filas.map((fila) => [fila.indicador, fila.valor]));
    expect(porCodigo.margenUtilidad).toBe(0.06);
    expect(porCodigo.roa).toBe(0.0625);

    const borradorMargen = store.getSnapshot().campos.margenUtilidad;
    expect(borradorMargen?.borrador).toBe("-");
    expect(borradorMargen?.sucio).toBe(true);
  });

  test("usa el valor sincronizado del store aunque las props de industria estén atrasadas", () => {
    const store = crearStoreCampos<string>({ margenUtilidad: "4.5" });
    store.sincronizar({ margenUtilidad: "6" });
    const filas = construirFilasIndustria(industriaBase, store.valoresConfirmados(), {
      codigo: "margenUtilidad",
      valor: 0.07,
    });
    expect(filas.find((fila) => fila.indicador === "margenUtilidad")?.valor).toBe(0.07);

    const otraFila = construirFilasIndustria(industriaBase, store.valoresConfirmados(), {
      codigo: "roa",
      valor: 0.02,
    });
    expect(otraFila.find((fila) => fila.indicador === "margenUtilidad")?.valor).toBe(0.06);
  });

  test("preserva claves publicadas desconocidas y otros valores al guardar una conocida", () => {
    const publicadas: Readonly<Record<string, number>> = {
      utilidadNeta: 458250,
      claveRara: -5,
      utilidadPorAccion: 2.29,
    };
    const store = crearStoreCampos<string>({
      utilidadNeta: "458250",
      claveRara: "-5",
      utilidadPorAccion: "2.29",
    });
    const mapa = construirCifrasPublicadas(publicadas, store.valoresConfirmados(), {
      clave: "utilidadNeta",
      valor: 460000,
    });
    expect(mapa).toEqual({ utilidadNeta: 460000, claveRara: -5, utilidadPorAccion: 2.29 });
  });

  test("guardar una cifra no persiste un borrador ajeno válido y lo deja visible", () => {
    const publicadas: Readonly<Record<string, number>> = { utilidadNeta: 1, totalActivos: 2 };
    const store = crearStoreCampos<string>({ utilidadNeta: "1", totalActivos: "2" });
    expect(store.editar("totalActivos", "3")).toBe(true);

    const mapa = construirCifrasPublicadas(publicadas, store.valoresConfirmados(), {
      clave: "utilidadNeta",
      valor: 5,
    });
    expect(mapa).toEqual({ utilidadNeta: 5, totalActivos: 2 });

    const borrador = store.getSnapshot().campos.totalActivos;
    expect(borrador?.borrador).toBe("3");
    expect(borrador?.sucio).toBe(true);
  });

  test("una clave nueva se conserva confirmada aunque su borrador ajeno sea inválido", () => {
    const propsAtrasadas: Readonly<Record<string, number>> = { utilidadNeta: 458250 };
    const store = crearStoreCampos<string>({
      utilidadNeta: "458250",
      claveNueva: "9",
      totalActivos: "100",
    });
    expect(store.editar("claveNueva", "-")).toBe(true);

    const mapa = construirCifrasPublicadas(propsAtrasadas, store.valoresConfirmados(), {
      clave: "utilidadNeta",
      valor: 460000,
    });
    expect(mapa).toEqual({ utilidadNeta: 460000, claveNueva: 9, totalActivos: 100 });

    const borrador = store.getSnapshot().campos.claveNueva;
    expect(borrador?.borrador).toBe("-");
    expect(borrador?.sucio).toBe(true);
  });

  test("eliminar una clave la quita del mapa y un mapa vacío se envía como null", () => {
    const publicadas: Readonly<Record<string, number>> = { utilidadNeta: 458250 };
    expect(construirCifrasPublicadas(publicadas, {}, { clave: "utilidadNeta", valor: null })).toBeNull();

    const dos = crearStoreCampos<string>({ utilidadNeta: "1", totalActivos: "2" });
    expect(construirCifrasPublicadas({ utilidadNeta: 1, totalActivos: 2 }, dos.valoresConfirmados(), {
      clave: "utilidadNeta",
      valor: null,
    })).toEqual({ totalActivos: 2 });
  });

  test("conserva valores negativos y evita inventar ceros en claves ausentes", () => {
    const mapa = construirCifrasPublicadas(
      { flujoInversion: -30000, claveRara: 0 },
      confirmadosDe({}),
      { clave: "totalActivos", valor: -1.5 },
    );
    expect(mapa).toEqual({ flujoInversion: -30000, claveRara: 0, totalActivos: -1.5 });
  });
});

describe("store-campo con claves dinámicas para E7", () => {
  test("agrega claves nuevas, actualiza limpias y conserva borradores sucios", () => {
    const store = crearStoreCampos<string>({ utilidadNeta: "1" });
    store.editar("utilidadNeta", "2");
    store.sincronizarClaves({ utilidadNeta: "3", claveRara: "4" });
    expect(store.getSnapshot().campos.utilidadNeta?.borrador).toBe("2");
    expect(store.getSnapshot().campos.utilidadNeta?.sucio).toBe(true);
    expect(store.getSnapshot().campos.claveRara?.borrador).toBe("4");
    expect(store.getSnapshot().campos.claveRara?.sucio).toBe(false);

    store.sincronizarClaves({ utilidadNeta: "3" });
    expect(store.getSnapshot().campos.claveRara).toBeUndefined();
    expect(store.getSnapshot().campos.utilidadNeta?.borrador).toBe("2");
  });

  test("elimina claves ausentes aunque su nombre exista en Object.prototype", () => {
    const store = crearStoreCampos<string>({ toString: "3", constructor: "4", utilidadNeta: "1" });
    store.sincronizarClaves({ utilidadNeta: "1" });
    expect(Object.hasOwn(store.getSnapshot().campos, "toString")).toBe(false);
    expect(Object.hasOwn(store.getSnapshot().campos, "constructor")).toBe(false);
    expect(store.getSnapshot().campos.utilidadNeta?.borrador).toBe("1");
  });
});

describe("claves reservadas en E7", () => {
  test("crear, editar, guardar y eliminar conserva __proto__, constructor y toString sin mutar prototipos", async () => {
    const datos = JSON.parse('{"__proto__":1,"constructor":2,"toString":3}') as Record<string, unknown>;
    const store = crearStoreCampos<string>(datos);
    const inicial = store.getSnapshot();
    expect(Object.getPrototypeOf(inicial.campos)).toBeNull();
    for (const clave of ["__proto__", "constructor", "toString"]) {
      expect(Object.hasOwn(inicial.campos, clave)).toBe(true);
      expect(inicial.campos[clave]?.borrador).toBe(String(datos[clave]));
    }

    expect(store.editar("__proto__", "7")).toBe(true);
    expect(await store.guardar("__proto__", async () => "7")).toBe(true);
    const serializadoCampos = JSON.parse(JSON.stringify(store.getSnapshot().campos)) as Record<string, { borrador: string }>;
    expect(Object.hasOwn(serializadoCampos, "__proto__")).toBe(true);
    expect(serializadoCampos["__proto__"]?.borrador).toBe("7");
    expect(Object.hasOwn(serializadoCampos, "constructor")).toBe(true);
    expect(Object.hasOwn(serializadoCampos, "toString")).toBe(true);
    const confirmados = store.valoresConfirmados();
    expect(Object.hasOwn(confirmados, "__proto__")).toBe(true);
    expect(confirmados["__proto__"]).toBe("7");

    const mapa = construirCifrasPublicadas({}, confirmados, { clave: "constructor", valor: 20 });
    expect(mapa).not.toBeNull();
    const cifras = mapa ?? {};
    expect(Object.getPrototypeOf(cifras)).toBe(Object.prototype);
    expect(Object.hasOwn(cifras, "__proto__")).toBe(true);
    expect(cifras["__proto__"]).toBe(7);
    expect(cifras["constructor"]).toBe(20);
    expect(cifras["toString"]).toBe(3);

    const serializado = JSON.parse(JSON.stringify(cifras)) as Record<string, number>;
    expect(Object.hasOwn(serializado, "__proto__")).toBe(true);
    expect(serializado["__proto__"]).toBe(7);
    expect(serializado["constructor"]).toBe(20);
    expect(serializado["toString"]).toBe(3);

    store.sincronizarClaves({ constructor: "2", toString: "3" });
    expect(Object.hasOwn(store.getSnapshot().campos, "__proto__")).toBe(false);
    expect(Object.hasOwn(store.getSnapshot().campos, "constructor")).toBe(true);

    store.sincronizarClaves({});
    expect(Object.hasOwn(store.getSnapshot().campos, "constructor")).toBe(false);
    expect(Object.hasOwn(store.getSnapshot().campos, "toString")).toBe(false);
    expect(Object.getPrototypeOf(store.getSnapshot().campos)).toBeNull();

    const valores = valoresPublicadas(
      JSON.parse('{"__proto__":8,"constructor":9,"toString":10}') as ParametrosInput["cifrasPublicadasT1"],
    );
    expect(Object.hasOwn(valores, "__proto__")).toBe(true);
    expect(valores["__proto__"]).toBe("8");
    expect(valores["constructor"]).toBe("9");
    expect(valores["toString"]).toBe("10");

    expect(({} as Record<string, unknown>).borrador).toBeUndefined();
    expect(({} as Record<string, unknown>)["7"]).toBeUndefined();
  });
});

describe("ReferenciasComparacion SSR", () => {
  const props = {
    empresaId: 7,
    anioT: 2031,
    industria: industriaBase,
    cifrasPublicadasT1: {
      utilidadNeta: 458250,
      utilidadPorAccion: 2.29,
      claveRara: -5,
    } as ParametrosInput["cifrasPublicadasT1"],
    ocupado: false,
    onIndustria: async (_: readonly IndustriaInput[]) => {},
    onPublicados: async (_: Pick<ParametrosInput, "cifrasPublicadasT1">) => {},
  };

  test("muestra las 13 referencias de industria con código, nombre y unidad", () => {
    const html = renderToStaticMarkup(<ReferenciasComparacion {...props} />);
    for (const indicador of INDICADORES_INDUSTRIA) {
      expect(html).toContain(indicador.codigo);
      expect(html).toContain(indicador.nombre);
    }
    expect(html).toContain("Promedios de industria");
    expect(html).toContain("días");
    expect(html).toContain("veces");
    expect(html).toContain('value="4.5"');
    expect(html).toContain('value="9"');
  });

  test("muestra las ocho cifras conocidas, el año t−1 derivado y las claves desconocidas sin borrarlas", () => {
    const html = renderToStaticMarkup(<ReferenciasComparacion {...props} />);
    for (const clave of CLAVES_PUBLICADAS_UI) {
      expect(html).toContain(clave.clave);
      expect(html).toContain(clave.etiqueta);
    }
    expect(html).toContain("2030");
    expect(html).toContain("claveRara");
    expect(html).toContain("La validación 9 las reporta como claves desconocidas");
    expect(html).toContain("Quitar");
    expect(html).toContain('value="458250"');
    expect(html).toContain('value="2.29"');
    expect(html).toContain('value="-5"');
    expect(html).not.toContain("cifrasPublicadasT1");
  });

  test("vacío se presenta vacío, cero se presenta como cero y ocupado deshabilita la captura", () => {
    const html = renderToStaticMarkup(
      <ReferenciasComparacion
        {...props}
        industria={industriaBase.map((fila) => (fila.indicador === "roa" ? { ...fila, valor: null } : fila.indicador === "roe" ? { ...fila, valor: 0 } : fila))}
        cifrasPublicadasT1={null}
        ocupado
      />,
    );
    expect(html).toMatch(/id="industria-roa"[^>]*value=""/);
    expect(html).toMatch(/id="industria-roe"[^>]*value="0"/);
    expect(html).toContain("disabled");
    expect(html).not.toContain("claveRara");
  });
});
