import { describe, expect, test } from "bun:test";
import { altamiraFixture, genericFixture } from "../src/db/seed-fixtures";
import {
  CATALOGO_RUBROS,
  RUBRO_CODIGOS,
  agregarPorRubro,
  esRubroValido,
  saldoAnioT,
  saldoDeRubro,
} from "../src/domain/rubros";

const CODIGOS_ORDENADOS = [
  "AC-CAJA", "AC-CXC", "AC-ESTIM", "AC-INV", "AC-OTROS", "AC-VALNEG",
  "AF-BRUTO", "AF-DEPACUM",
  "CAP-DIVDEC", "CAP-SOCIAL", "CAP-UR",
  "ER-AMORT", "ER-ARREND", "ER-COSTO", "ER-DEP", "ER-DEVOL", "ER-GOP",
  "ER-INGFIN", "ER-INTERES", "ER-ISR", "ER-NOOP", "ER-VENTAS",
  "OA-AMORTACUM", "OA-INTANG", "OA-INVLP", "OA-OTROS",
  "PC-CXP", "PC-DIVPAGAR", "PC-DOCS", "PC-GASTACUM", "PC-ISR", "PC-OTROS",
  "PC-PORCLP", "PLP-DEUDA", "PLP-OTROS",
] as const;

describe("catálogo fijo de rubros", () => {
  test("contiene exactamente los 35 rubros del spec y ninguno repetido", () => {
    expect(RUBRO_CODIGOS).toHaveLength(35);
    expect([...RUBRO_CODIGOS].sort()).toEqual([...CODIGOS_ORDENADOS].sort());
    expect(new Set(RUBRO_CODIGOS).size).toBe(RUBRO_CODIGOS.length);
  });

  test("cada rubro declara estado, naturaleza y el flag de resta", () => {
    for (const def of CATALOGO_RUBROS) {
      expect(def.estado).toMatch(/^(ER|BG|CIERRE)$/);
      expect(def.naturaleza).toMatch(/^(D|A)$/);
      expect(typeof def.esResta).toBe("boolean");
    }
  });

  test("los únicos rubros de resta son devoluciones y los tres complementarios", () => {
    expect(
      CATALOGO_RUBROS.filter(({ esResta }) => esResta).map(({ codigo }) => codigo).sort(),
    ).toEqual(
      (["AC-ESTIM", "AF-DEPACUM", "ER-DEVOL", "OA-AMORTACUM"] as const).slice().sort(),
    );
  });

  test("los rubros mínimos obligatorios (VA-8) están en el catálogo", () => {
    for (const codigo of ["ER-VENTAS", "AC-CAJA", "CAP-UR"] as const) {
      expect(RUBRO_CODIGOS).toContain(codigo);
    }
  });

  test("esRubroValido reconoce códigos válidos y rechaza nulos, vacíos o inventados", () => {
    expect(esRubroValido("AC-CAJA")).toBe(true);
    expect(esRubroValido("CAP-DIVDEC")).toBe(true);
    expect(esRubroValido("AC-CAJAX")).toBe(false);
    expect(esRubroValido("RUBRO-INEXISTENTE")).toBe(false);
    expect(esRubroValido("")).toBe(false);
    expect(esRubroValido(null)).toBe(false);
    expect(esRubroValido(undefined)).toBe(false);
  });
});

describe("agregación de saldos por rubro", () => {
  test("suma varias cuentas del mismo rubro en los tres años", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    // Tres cuentas AC-INV: 540000 + 165000 + 735000 en t
    expect(porRubro["AC-INV"]).toEqual({ t: 1_440_000, t1: 1_155_000, t2: 1_070_000 });
  });

  test("respeta la naturaleza D (debe − haber) y A (haber − debe) en el año t", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    expect(porRubro["AC-CAJA"]).toEqual({ t: 337_750, t1: 437_250, t2: 310_000 });
    expect(porRubro["ER-VENTAS"]).toEqual({ t: 9_540_000, t1: 8_750_000, t2: 0 });
  });

  test("conserva los saldos históricos t−1 y t−2 tal cual se almacenan", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    expect(porRubro["CAP-UR"]).toEqual({ t: 1_976_250, t1: 1_976_250, t2: 1_701_000 });
    expect(porRubro["CAP-DIVDEC"]).toEqual({ t: 83_000, t1: 183_000, t2: 0 });
  });

  test("un rubro de resta se agrega con su valor positivo (sin negarlo)", () => {
    const { porRubro } = agregarPorRubro(altamiraFixture.cuentas);
    expect(porRubro["AC-ESTIM"]).toEqual({ t: 40_000, t1: 32_000, t2: 29_000 });
    expect(porRubro["AF-DEPACUM"]).toEqual({ t: 2_662_000, t1: 2_280_000, t2: 1_950_000 });
  });

  test("excluye cuentas sin clasificar o con rubro inválido y las reporta aparte", () => {
    const cuentas = [
      { rubro: "AC-CAJA", debeT: 100, haberT: 0, saldoT1: 90, saldoT2: 80 },
      { rubro: null, debeT: 500, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "RUBRO-INEXISTENTE", debeT: 300, haberT: 0, saldoT1: 0, saldoT2: 0 },
      { rubro: "", debeT: 50, haberT: 0, saldoT1: 0, saldoT2: 0 },
    ];
    const { porRubro, sinClasificar } = agregarPorRubro(cuentas);
    expect(porRubro["AC-CAJA"]).toEqual({ t: 100, t1: 90, t2: 80 });
    expect(sinClasificar).toHaveLength(3);
    expect(sinClasificar.map(({ debeT }) => debeT).sort((a, b) => a - b)).toEqual([50, 300, 500]);
  });

  test("es independiente de los nombres de las cuentas", () => {
    const cuentas = [
      { nombre: "Banco Alfa", rubro: "AC-CAJA", debeT: 1_000, haberT: 0, saldoT1: 900, saldoT2: 800 },
      { nombre: "Banco Beta", rubro: "AC-CAJA", debeT: 2_000, haberT: 0, saldoT1: 1_800, saldoT2: 1_600 },
    ];
    expect(agregarPorRubro(cuentas).porRubro["AC-CAJA"]).toEqual({ t: 3_000, t1: 2_700, t2: 2_400 });
  });

  test("clasifica por completo el caso genérico de 27 cuentas sin descartar ninguna", () => {
    const { porRubro, sinClasificar } = agregarPorRubro(genericFixture.cuentas);
    expect(sinClasificar).toHaveLength(0);
    expect(porRubro["ER-VENTAS"]).toEqual({ t: 4_200_000, t1: 3_800_000, t2: 0 });
    expect(porRubro["CAP-UR"]).toEqual({ t: 653_900, t1: 653_900, t2: 420_000 });
  });

  test("clasifica por completo Altamira sin descartar ninguna de sus 50 cuentas", () => {
    const { sinClasificar } = agregarPorRubro(altamiraFixture.cuentas);
    expect(sinClasificar).toHaveLength(0);
  });

  test("saldoDeRubro devuelve cero para rubros ausentes y saldoAnioT aplica la naturaleza", () => {
    expect(saldoDeRubro({}, "ER-VENTAS")).toEqual({ t: 0, t1: 0, t2: 0 });
    expect(saldoAnioT("AC-CAJA", 337_750, 0)).toBe(337_750);
    expect(saldoAnioT("ER-VENTAS", 0, 9_540_000)).toBe(9_540_000);
    expect(saldoAnioT("AC-ESTIM", 0, 40_000)).toBe(40_000);
  });
});
