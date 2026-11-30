import { describe, expect, test } from "bun:test";
import type { ZodType } from "zod";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import {
  cuentaSchema,
  datosEmpresaSchema,
  empresaSchema,
  industriaSchema,
  parametrosSchema,
  productoSchema,
  type CuentaInput,
  type DatosEmpresaInput,
  type EmpresaInput,
  type IndustriaInput,
  type ParametrosInput,
  type ProductoInput,
} from "../src/api/contratos";

function esperaFallo(schema: ZodType, valor: unknown, ruta?: string): void {
  const resultado = schema.safeParse(valor);
  expect(resultado.success).toBe(false);
  if (!resultado.success && ruta !== undefined) {
    expect(resultado.error.issues.map((issue) => issue.path.join("."))).toContain(ruta);
  }
}

function esperaExito<T>(schema: ZodType<T>, valor: unknown): T {
  const resultado = schema.safeParse(valor);
  if (!resultado.success) {
    throw new Error(`Se esperaba éxito: ${resultado.error.message}`);
  }
  return resultado.data;
}

function esperaCampoDesconocido(schema: ZodType, valor: unknown, campo: string): void {
  const resultado = schema.safeParse(valor);
  expect(resultado.success).toBe(false);
  if (!resultado.success) {
    expect(
      resultado.error.issues.some(
        (issue) => issue.code === "unrecognized_keys" && issue.keys.includes(campo),
      ),
    ).toBe(true);
  }
}

function empresaValida() {
  return { nombre: "Comercial Nueva, S.A.", anioT: 2026 };
}

function cuentaValida() {
  return { nombre: "Caja", rubro: "AC-CAJA", debeT: 100, haberT: 0, saldoT1: 80, saldoT2: 70 };
}

function productoValido() {
  return { nombre: "Línea A", unidadesT: 10, precioT: 25.5 };
}

function industriaValida() {
  return { indicador: "roa", valor: 0.07 };
}

function datosValidos() {
  return {
    empresa: empresaValida(),
    cuentas: [cuentaValida()],
    productos: [productoValido()],
    parametros: {
      tasaIsr: 0.3,
      diasAnio: 360,
      accionesT: 1_000,
      accionesT1: 1_000,
      valorNominal: 10,
      precioMercado: 45,
      umbralAmarillo: 0.1,
      cifrasPublicadasT1: { utilidadNeta: 500 },
    },
    industria: [industriaValida()],
  };
}

describe("contratos Zod · fixtures reales", () => {
  test("Altamira se parsea completo y conserva sus cifras publicadas t−1", () => {
    const datos: DatosEmpresaInput = datosEmpresaSchema.parse(altamiraFixture);

    expect(datos.empresa).toEqual({ nombre: "Industrias Plásticas Altamira, S.A.", anioT: 2025 });
    expect(datos.cuentas).toHaveLength(50);
    expect(datos.productos).toHaveLength(2);
    expect(datos.industria).toHaveLength(13);
    expect(datos.parametros.cifrasPublicadasT1).toEqual(
      altamiraFixture.parametros.cifrasPublicadasT1 ?? null,
    );
    expect(datos.parametros.precioMercado).toBeNull();
  });

  test("el caso genérico se parsea completo y normaliza cifras publicadas ausentes a null", () => {
    const datos: DatosEmpresaInput = datosEmpresaSchema.parse(genericFixture);

    expect(datos.empresa.nombre).toBe("Comercial Ejemplo, S.A.");
    expect(datos.cuentas).toHaveLength(27);
    expect(datos.productos).toHaveLength(3);
    expect(datos.industria.map(({ valor }) => valor)).toContain(null);
    expect(datos.parametros.cifrasPublicadasT1).toBeNull();
  });

  test("una empresa nueva vacía es válida y no inventa parámetros", () => {
    const datos: DatosEmpresaInput = datosEmpresaSchema.parse({
      empresa: empresaValida(),
      cuentas: [],
      productos: [],
      parametros: {},
      industria: [],
    });

    expect(datos.cuentas).toEqual([]);
    expect(datos.productos).toEqual([]);
    expect(datos.industria).toEqual([]);
    expect(datos.parametros).toEqual({
      tasaIsr: null,
      diasAnio: null,
      accionesT: null,
      accionesT1: null,
      valorNominal: null,
      precioMercado: null,
      umbralAmarillo: null,
      cifrasPublicadasT1: null,
    });
  });
});

describe("contratos Zod · empresa", () => {
  test("acepta el año mínimo y máximo del rango", () => {
    expect(empresaSchema.parse({ nombre: "A", anioT: 3 }).anioT).toBe(3);
    expect(empresaSchema.parse({ nombre: "A", anioT: 9999 }).anioT).toBe(9999);
  });

  test("recorta espacios del nombre y rechaza nombres vacíos o solo espacios", () => {
    const empresa: EmpresaInput = empresaSchema.parse({ nombre: "  Acme  ", anioT: 2025 });
    expect(empresa.nombre).toBe("Acme");
    esperaFallo(empresaSchema, { nombre: "", anioT: 2025 }, "nombre");
    esperaFallo(empresaSchema, { nombre: "   ", anioT: 2025 }, "nombre");
    esperaFallo(empresaSchema, { nombre: 42, anioT: 2025 }, "nombre");
  });

  test("rechaza años no enteros o fuera de rango", () => {
    esperaFallo(empresaSchema, { nombre: "Acme", anioT: 2025.5 }, "anioT");
    esperaFallo(empresaSchema, { nombre: "Acme", anioT: 2 }, "anioT");
    esperaFallo(empresaSchema, { nombre: "Acme", anioT: 10_000 }, "anioT");
    esperaFallo(empresaSchema, { nombre: "Acme", anioT: "2025" }, "anioT");
    esperaCampoDesconocido(empresaSchema, { nombre: "Acme", anioT: 2025, id: 1 }, "id");
    esperaCampoDesconocido(empresaSchema, { nombre: "Acme", anioT: 2025, empresaId: 1 }, "empresaId");
    esperaCampoDesconocido(empresaSchema, { nombre: "Acme", anioT: 2025, extra: true }, "extra");
  });
});

describe("contratos Zod · cuentas", () => {
  test("aplica cero por omisión a los importes", () => {
    const cuenta: CuentaInput = cuentaSchema.parse({ nombre: "Caja", rubro: null });
    expect(cuenta).toEqual({ nombre: "Caja", rubro: null, debeT: 0, haberT: 0, saldoT1: 0, saldoT2: 0 });
  });

  test("acepta rubro vacío o desconocido para que VA-7 lo reporte sin bloquear", () => {
    const sinRubro = cuentaSchema.parse({ ...cuentaValida(), rubro: "" });
    const desconocido = cuentaSchema.parse({ ...cuentaValida(), rubro: "ZZ-OTRO" });
    const nulo = cuentaSchema.parse({ ...cuentaValida(), rubro: null });
    expect(sinRubro.rubro).toBe("");
    expect(desconocido.rubro).toBe("ZZ-OTRO");
    expect(nulo.rubro).toBeNull();
  });

  test("acepta datos descuadrados (debe ≠ haber) sin bloquear", () => {
    const cuenta = cuentaSchema.parse({ ...cuentaValida(), debeT: 1_000, haberT: 0 });
    expect(cuenta.debeT).toBe(1_000);
    expect(cuenta.haberT).toBe(0);
  });

  test("rechaza importes no finitos, negativos o de texto", () => {
    for (const campo of ["debeT", "haberT", "saldoT1", "saldoT2"] as const) {
      esperaFallo(cuentaSchema, { ...cuentaValida(), [campo]: Number.NaN }, campo);
      esperaFallo(cuentaSchema, { ...cuentaValida(), [campo]: Number.POSITIVE_INFINITY }, campo);
      esperaFallo(cuentaSchema, { ...cuentaValida(), [campo]: -1 }, campo);
      esperaFallo(cuentaSchema, { ...cuentaValida(), [campo]: "100" }, campo);
    }
    esperaFallo(cuentaSchema, { ...cuentaValida(), nombre: "  " }, "nombre");
    esperaCampoDesconocido(cuentaSchema, { ...cuentaValida(), id: 5 }, "id");
    esperaCampoDesconocido(cuentaSchema, { ...cuentaValida(), empresaId: 5 }, "empresaId");
    esperaCampoDesconocido(cuentaSchema, { ...cuentaValida(), otra: 1 }, "otra");
  });
});

describe("contratos Zod · productos", () => {
  test("aplica cero por omisión a unidades y precio", () => {
    const producto: ProductoInput = productoSchema.parse({ nombre: "Línea A" });
    expect(producto).toEqual({ nombre: "Línea A", unidadesT: 0, precioT: 0 });
  });

  test("rechaza valores no finitos, negativos, texto y nombres vacíos", () => {
    esperaFallo(productoSchema, { ...productoValido(), unidadesT: Number.NaN }, "unidadesT");
    esperaFallo(productoSchema, { ...productoValido(), precioT: Number.NEGATIVE_INFINITY }, "precioT");
    esperaFallo(productoSchema, { ...productoValido(), precioT: -0.01 }, "precioT");
    esperaFallo(productoSchema, { ...productoValido(), unidadesT: "10" }, "unidadesT");
    esperaFallo(productoSchema, { nombre: "", unidadesT: 1, precioT: 1 }, "nombre");
    esperaCampoDesconocido(productoSchema, { ...productoValido(), id: 3 }, "id");
    esperaCampoDesconocido(productoSchema, { ...productoValido(), empresaId: 3 }, "empresaId");
  });
});

describe("contratos Zod · parámetros", () => {
  test("admite todos los campos opcionales como null", () => {
    const parametros: ParametrosInput = parametrosSchema.parse({});
    expect(parametros).toEqual({
      tasaIsr: null,
      diasAnio: null,
      accionesT: null,
      accionesT1: null,
      valorNominal: null,
      precioMercado: null,
      umbralAmarillo: null,
      cifrasPublicadasT1: null,
    });
  });

  test("acepta los límites de las tasas y días mayores que cero", () => {
    expect(parametrosSchema.parse({ tasaIsr: 0 }).tasaIsr).toBe(0);
    expect(parametrosSchema.parse({ tasaIsr: 1 }).tasaIsr).toBe(1);
    expect(parametrosSchema.parse({ umbralAmarillo: 0 }).umbralAmarillo).toBe(0);
    expect(parametrosSchema.parse({ umbralAmarillo: 1 }).umbralAmarillo).toBe(1);
    expect(parametrosSchema.parse({ diasAnio: 0.5 }).diasAnio).toBe(0.5);
    expect(parametrosSchema.parse({ accionesT: 0 }).accionesT).toBe(0);
  });

  test("rechaza tasas fuera de rango, días no positivos e importes negativos", () => {
    esperaFallo(parametrosSchema, { tasaIsr: -0.01 }, "tasaIsr");
    esperaFallo(parametrosSchema, { tasaIsr: 1.01 }, "tasaIsr");
    esperaFallo(parametrosSchema, { umbralAmarillo: -0.1 }, "umbralAmarillo");
    esperaFallo(parametrosSchema, { umbralAmarillo: 1.1 }, "umbralAmarillo");
    esperaFallo(parametrosSchema, { diasAnio: 0 }, "diasAnio");
    esperaFallo(parametrosSchema, { diasAnio: -360 }, "diasAnio");
    esperaFallo(parametrosSchema, { accionesT: -1 }, "accionesT");
    esperaFallo(parametrosSchema, { accionesT1: -1 }, "accionesT1");
    esperaFallo(parametrosSchema, { valorNominal: -1 }, "valorNominal");
    esperaFallo(parametrosSchema, { precioMercado: -1 }, "precioMercado");
    esperaFallo(parametrosSchema, { tasaIsr: Number.NaN }, "tasaIsr");
    esperaFallo(parametrosSchema, { umbralAmarillo: Number.POSITIVE_INFINITY }, "umbralAmarillo");
    esperaFallo(parametrosSchema, { diasAnio: "360" }, "diasAnio");
  });

  test("valida las cifras publicadas t−1 como registro de números finitos", () => {
    expect(parametrosSchema.parse({ cifrasPublicadasT1: { utilidadNeta: 458_250 } }).cifrasPublicadasT1)
      .toEqual({ utilidadNeta: 458_250 });
    expect(parametrosSchema.parse({ cifrasPublicadasT1: null }).cifrasPublicadasT1).toBeNull();
    esperaFallo(parametrosSchema, { cifrasPublicadasT1: { utilidadNeta: "458250" } }, "cifrasPublicadasT1.utilidadNeta");
    esperaFallo(parametrosSchema, { cifrasPublicadasT1: { utilidadNeta: Number.NaN } }, "cifrasPublicadasT1.utilidadNeta");
    esperaFallo(parametrosSchema, { cifrasPublicadasT1: [1, 2] }, "cifrasPublicadasT1");
  });

  test("rechaza id, empresaId y propiedades desconocidas", () => {
    esperaCampoDesconocido(parametrosSchema, { id: 1 }, "id");
    esperaCampoDesconocido(parametrosSchema, { empresaId: 1 }, "empresaId");
    esperaCampoDesconocido(parametrosSchema, { tasaIsr: 0.3, otro: 1 }, "otro");
  });
});

describe("contratos Zod · industria", () => {
  test("solo acepta los 13 códigos reales de razón y valor finito o null", () => {
    const industria: IndustriaInput = industriaSchema.parse({ indicador: "coberturaCargosFijos", valor: null });
    expect(industria).toEqual({ indicador: "coberturaCargosFijos", valor: null });
    expect(industriaSchema.parse({ indicador: "roa", valor: 1.25 }).valor).toBe(1.25);
  });

  test("rechaza indicadores desconocidos y valores no finitos", () => {
    esperaFallo(industriaSchema, { indicador: "otraRazon", valor: 1 }, "indicador");
    esperaFallo(industriaSchema, { indicador: "ROA", valor: 1 }, "indicador");
    esperaFallo(industriaSchema, { indicador: "roa", valor: Number.NaN }, "valor");
    esperaFallo(industriaSchema, { indicador: "roa", valor: Number.POSITIVE_INFINITY }, "valor");
    esperaFallo(industriaSchema, { indicador: "roa", valor: "1" }, "valor");
    esperaCampoDesconocido(industriaSchema, { indicador: "roa", valor: 1, id: 2 }, "id");
    esperaCampoDesconocido(industriaSchema, { indicador: "roa", valor: 1, empresaId: 2 }, "empresaId");
  });

  test("el conjunto rechaza un indicador duplicado", () => {
    esperaFallo(
      datosEmpresaSchema,
      { ...datosValidos(), industria: [industriaValida(), industriaValida()] },
      "industria.1.indicador",
    );
  });
});

describe("contratos Zod · conjunto de la empresa", () => {
  test("acepta el conjunto válido y rechaza id/empresaId o campos extra en la raíz", () => {
    expect(datosEmpresaSchema.parse(datosValidos()).industria).toHaveLength(1);
    esperaCampoDesconocido(datosEmpresaSchema, { ...datosValidos(), id: 1 }, "id");
    esperaCampoDesconocido(datosEmpresaSchema, { ...datosValidos(), empresaId: 1 }, "empresaId");
    esperaCampoDesconocido(datosEmpresaSchema, { ...datosValidos(), extra: 1 }, "extra");
  });

  test("propaga los rechazos de cada sección", () => {
    esperaFallo(datosEmpresaSchema, { ...datosValidos(), empresa: { nombre: " ", anioT: 2025 } }, "empresa.nombre");
    esperaFallo(
      datosEmpresaSchema,
      { ...datosValidos(), cuentas: [{ ...cuentaValida(), debeT: -5 }] },
      "cuentas.0.debeT",
    );
    esperaFallo(
      datosEmpresaSchema,
      { ...datosValidos(), productos: [{ ...productoValido(), precioT: Number.NaN }] },
      "productos.0.precioT",
    );
    esperaFallo(
      datosEmpresaSchema,
      { ...datosValidos(), parametros: { tasaIsr: 1.5 } },
      "parametros.tasaIsr",
    );
    esperaFallo(
      datosEmpresaSchema,
      { ...datosValidos(), industria: [{ indicador: "margenUtilidad", valor: 0.1 }, { indicador: "margenUtilidad", valor: 0.2 }] },
      "industria.1.indicador",
    );
  });
});
