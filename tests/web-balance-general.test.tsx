import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa, ValidacionEmpresa } from "../src/api/consultas";
import type {
  ConciliacionUR,
  ConciliacionUtilidadesRetenidas,
} from "../src/domain/balance-general";
import type { FilaAnalisis } from "../src/domain/horizontal-vertical";
import type { RubroCodigo } from "../src/domain/rubros";
import type { ResultadoVA2, ResultadoVA3 } from "../src/domain/validaciones-balance";
import { genericFixture } from "../src/db/seed-fixtures";
import { agregarPorRubro } from "../src/domain/rubros";
import { calcularEstadoResultados } from "../src/domain/estado-resultados";
import { calcularBalanceGeneral, conciliarUtilidadesRetenidas } from "../src/domain/balance-general";
import { calcularAnalisisHorizontalVertical } from "../src/domain/horizontal-vertical";
import { validarVA2, validarVA3 } from "../src/domain/validaciones-balance";
import { VistaBalanceGeneral } from "../src/web/VistaBalanceGeneral";

type ResultadoVista = Pick<
  ResultadoEmpresa,
  "empresa" | "horizontalVertical" | "conciliacionUtilidades" | "validaciones"
>;

function fila(
  clave: string,
  nombre: string,
  esSubtotal: boolean,
  rubro: RubroCodigo | null,
  valorT: number,
  valorT1: number,
  absoluta?: number,
): FilaAnalisis {
  return {
    clave,
    nombre,
    esSubtotal,
    rubro,
    valorT,
    valorT1,
    horizontal: {
      absoluta: absoluta ?? valorT - valorT1,
      porcentual: null,
      resaltada: false,
    },
    vertical: { t: null, t1: null, diferenciaPuntos: null },
  };
}

/**
 * Filas del balance deliberadamente **desiguales** entre sí: la suma de las
 * cuentas NO reproduce los subtotales y la variación absoluta NO coincide con
 * `valorT − valorT1`. Si la vista re-agregara o re-calculara, los importes
 * visibles no coincidirían con los de la fuente.
 */
const filasBase: readonly FilaAnalisis[] = [
  fila("cuenta:AC-CAJA:Caja general", "Caja general", false, "AC-CAJA", 100000, 90000),
  fila("cuenta:AC-CAJA:Caja general", "Caja general", false, "AC-CAJA", 50000, 40000),
  fila("cuenta:AC-VALNEG:Valores negociables", "Valores negociables", false, "AC-VALNEG", 24000, 22000),
  fila("cuenta:AC-CXC:Clientes", "Clientes", false, "AC-CXC", 30000, 24500, 1234),
  fila("cuenta:AC-ESTIM:Estimación incobrable", "Estimación incobrable", false, "AC-ESTIM", -5000, -4000),
  fila("cuenta:AC-INV:Inventarios", "Inventarios", false, "AC-INV", 70000, 60000),
  fila("cuentasPorCobrarNetas", "Cuentas por cobrar netas", true, null, 24777, 21000),
  fila("activosCirculantes", "Total activos circulantes", true, null, 269777, 262000),
  fila("cuenta:AF-BRUTO:Maquinaria", "Maquinaria", false, "AF-BRUTO", 150000, 140000),
  fila("cuenta:AF-DEPACUM:Depreciación acumulada", "Depreciación acumulada", false, "AF-DEPACUM", -40000, -30000),
  fila("activosFijosNetos", "Activos fijos netos", true, null, 110000, 110000),
  fila("totalActivos", "Total activos", true, null, 500000, 450000),
  fila("cuenta:PC-CXP:Proveedores", "Proveedores", false, "PC-CXP", 120000, 110000),
  fila("isrPorPagar", "ISR por pagar", true, "PC-ISR", 12346, 11000),
  fila("cuenta:PC-OTROS:Otros pasivos circulantes", "Otros pasivos circulantes", false, "PC-OTROS", 15000, 14000),
  fila("pasivosCirculantes", "Total pasivos circulantes", true, null, 147346, 135000),
  fila("totalPasivos", "Total pasivos", true, null, 147346, 135000),
  fila("cuenta:CAP-SOCIAL:Capital social", "Capital social", false, "CAP-SOCIAL", 200000, 200000),
  fila("utilidadesRetenidas", "Utilidades retenidas", true, "CAP-UR", 152654, 115000),
  fila("totalCapital", "Total capital contable", true, null, 352654, 315000),
  fila("totalPasivosYCapital", "Total pasivos y capital", true, null, 500000, 450000),
];

const va2 = (cambios: Partial<ResultadoVA2> = {}): ResultadoVA2 => ({
  id: "VA-2",
  cumple: true,
  totalActivos: 500000,
  totalPasivosYCapital: 500000,
  diferencia: 0,
  ...cambios,
});

const va3 = (cambios: Partial<ResultadoVA3> = {}): ResultadoVA3 => ({
  id: "VA-3",
  cumple: true,
  totalActivos: 450000,
  totalPasivosYCapital: 450000,
  diferencia: 0,
  ...cambios,
});

function conciliacion(cambios: Partial<ConciliacionUR> = {}): ConciliacionUR {
  return {
    saldoInicial: 1000000,
    utilidadNeta: 208500,
    dividendosDeclarados: 83000,
    saldoFinalCalculado: 1125500,
    saldoEnBalance: 1125500,
    diferencia: 0,
    ...cambios,
  };
}

function resultadoCon(
  filas: readonly FilaAnalisis[] = filasBase,
  validaciones: readonly ValidacionEmpresa[] = [va2(), va3()],
  conciliacionUtilidades: ConciliacionUtilidadesRetenidas = {
    t: conciliacion(),
    t1: conciliacion({
      saldoInicial: 900000,
      utilidadNeta: 458250,
      dividendosDeclarados: 183000,
      saldoFinalCalculado: 1175250,
      saldoEnBalance: 1175000,
      diferencia: 250,
    }),
  },
): ResultadoVista {
  return {
    empresa: { id: 7, nombre: "Distribuidora Delta", anioT: 2042 },
    horizontalVertical: { estadoResultados: [], balance: filas },
    conciliacionUtilidades,
    validaciones,
  };
}

const contar = (texto: string, buscado: string): number =>
  texto.split(buscado).length - 1;

/** Posición de la celda de encabezado de fila con ese texto exacto. */
const posicionFila = (html: string, nombre: string): number =>
  html.indexOf(`<th scope="row">${nombre}</th>`);

/** Texto de la celda «Diferencia» del primer bloque de control de cuadre. */
const diferenciaDeControl = (html: string): string | null => {
  const coincidencia = /<dt>Diferencia<\/dt><dd[^>]*>([^<]*)<\/dd>/.exec(html);
  return coincidencia ? (coincidencia[1] ?? null) : null;
};

describe("balance general 5.3", () => {
  test("usa las filas, el orden y los importes del backend sin re-agregar", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(posicionFila(html, "(−) Estimación incobrable (estimación que se resta)"))
      .toBeLessThan(posicionFila(html, "Cuentas por cobrar netas (subtotal)"));
    expect(posicionFila(html, "Depreciación acumulada (cuenta DTO: saldo acreedor negativo)"))
      .toBeLessThan(posicionFila(html, "Activos fijos netos"));
    expect(html.indexOf(">Activos circulantes</th>")).toBeLessThan(html.indexOf(">Activos fijos</th>"));
    expect(html.indexOf(">Activos fijos</th>")).toBeLessThan(html.indexOf(">Pasivos circulantes</th>"));
    expect(html.indexOf(">Pasivos circulantes</th>")).toBeLessThan(html.indexOf(">Capital contable</th>"));
    // La CxC neta del fixture (24,777) no es 30,000 − 5,000: si la vista
    // re-agregara, aparecería 25,000.
    expect(html).toContain("US$ 24,777");
    expect(html).not.toMatch(/(?<!−)US\$ 25,000(?![\d,])/);
    expect(html).toContain("US$ 500,000");
    expect(html).toContain("US$ 450,000");
  });

  test("la variación muestra la absoluta del backend, no valorT − valorT1", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("Variación");
    expect(html).toContain("US$ 1,234");
    expect(html).not.toMatch(/(?<!−)US\$ 5,000(?![\d,])/);
  });

  test("admite N cuentas, nombres duplicados y no pierde filas por la key", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(contar(html, "Caja general")).toBe(2);
    expect(contar(html, "Clientes (cuenta por cobrar bruta)")).toBe(1);
    expect(html).toContain("<table");
  });

  test("presenta la CxC neta y el ISR ajustado tal como vienen del backend", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("Cuentas por cobrar netas");
    expect(html).toContain("US$ 24,777");
    expect(html).toContain("ISR por pagar");
    expect(html).toContain("US$ 12,346");
  });

  test("marca los subtotales con la clase de totales", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toMatch(
      /class="reporte-subtotal"[^>]*>\s*<th scope="row">Total activos<\/th>/,
    );
    expect(html).toMatch(
      /class="reporte-subtotal"[^>]*>\s*<th scope="row">Total pasivos y capital<\/th>/,
    );
  });

  test("usa nombre y años del DTO, no años ni nombres fijos", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("Distribuidora Delta");
    expect(html).toContain("2042");
    expect(html).toContain("2041");
    expect(html).not.toContain("2025");
    expect(html).not.toContain("2024");
    expect(html).not.toContain("Altamira");
  });

  test("presenta importes negativos entre paréntesis y sin decimales", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("−US$ 5,000");
    expect(html).toContain("−US$ 4,000");
    expect(html).toContain("−US$ 40,000");
  });

  test("el control VA-2 muestra el cuadre real de activos contra pasivos y capital", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("Validación 2");
    expect(html).toContain("Activos = Pasivos + Capital");
    expect(html).toContain("✓");
    expect(html).toContain("US$ 500,000");
    expect(html).not.toContain("✗");
    // El nombre accesible del control incluye el periodo y el año del bloque.
    expect(html).toContain('aria-label="Control de cuadre: Validación 2 del balance (t, 2042)"');
  });

  test("un descuadre de VA-2 muestra la diferencia del backend y no bloquea la tabla", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral
        resultado={resultadoCon(filasBase, [
          va2({ cumple: false, totalActivos: 500000, totalPasivosYCapital: 480000, diferencia: 20000 }),
          va3(),
        ])}
      />,
    );
    expect(html).toContain("✗");
    expect(html).toContain("US$ 20,000");
    expect(html).toContain("<table");
    expect(html).toContain("Total activos");
  });

  test("una diferencia sub-dólar de VA-2 no se presenta como cero", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral
        resultado={resultadoCon(filasBase, [
          va2({ cumple: false, totalActivos: 500000, totalPasivosYCapital: 499999.996, diferencia: 0.004 }),
          va3(),
        ])}
      />,
    );
    expect(diferenciaDeControl(html)).toBe("US$ 0.004");
    expect(html).toContain('title="Diferencia exacta: US$ 0.004"');
    expect(html).toContain("<table");
  });

  test("el control VA-3 informa el cuadre del periodo anterior", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral
        resultado={resultadoCon(filasBase, [
          va2(),
          va3({ cumple: false, totalActivos: 450000, totalPasivosYCapital: 449000, diferencia: 1000 }),
        ])}
      />,
    );
    expect(html).toContain("Validación 3");
    expect(html).toContain("US$ 1,000");
    expect(html).toContain('aria-label="Control de cuadre: Validación 3 del balance (t−1, 2041)"');
  });

  test("sin validaciones de cuadre la tabla sigue visible", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral resultado={resultadoCon(filasBase, [])} />,
    );
    expect(html).toContain("Validación 2 (cuadre del periodo actual): N/D; sin resultado de la validación.");
    expect(html).toContain("Validación 3 (cuadre del periodo anterior): N/D; sin resultado de la validación.");
    expect(html).not.toContain("validación ausente");
    expect(html).toContain("<table");
    expect(html).toContain("Total activos");
  });

  test("la conciliación de utilidades retenidas muestra todos los campos de t y t−1", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("Conciliación de utilidades retenidas");
    for (const concepto of [
      "Saldo inicial",
      "Utilidad neta",
      "Dividendos declarados",
      "Saldo final calculado",
      "Saldo en balance",
      "Diferencia",
    ]) {
      expect(html).toContain(concepto);
    }
    expect(html).toContain("US$ 1,000,000");
    expect(html).toContain("US$ 208,500");
    expect(html).toContain("US$ 83,000");
    expect(html).toContain("US$ 1,125,500");
    expect(html).toContain("US$ 900,000");
    expect(html).toContain("US$ 458,250");
    expect(html).toContain("US$ 183,000");
    expect(html).toContain("US$ 1,175,250");
    expect(html).toContain("US$ 1,175,000");
  });

  test("la conciliación muestra la diferencia de t−1 sin ocultarla", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("US$ 250");
  });

  test("el signo de los dividendos se presenta como lo entrega el backend", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral
        resultado={resultadoCon(filasBase, [va2(), va3()], {
          t: conciliacion({ dividendosDeclarados: -83000 }),
          t1: conciliacion({ dividendosDeclarados: -183000 }),
        })}
      />,
    );
    expect(html).toContain("(−) Dividendos declarados");
    expect(html).toContain("−US$ 83,000");
    expect(html).toContain("−US$ 183,000");
    expect(html).not.toMatch(/(?<!−)US\$ 83,000(?![\d,])/);
  });

  test("incluye las fórmulas en un details/summary accesible en palabras", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultadoCon()} />);
    expect(html).toContain("<details");
    expect(html).toContain("<summary>Fórmulas del balance general</summary>");
    expect(html).toContain("Cuentas por cobrar netas = cuentas por cobrar − estimación incobrable");
    expect(html).toContain("Activos fijos netos = activos fijos brutos − depreciación acumulada");
    expect(html).toContain("Saldo final de utilidades retenidas = saldo inicial + utilidad neta − dividendos declarados");
  });
});

describe("estados vacíos y datos desactualizados del balance", () => {
  test("sin resultado muestra un estado explícito y nunca una tabla de ceros", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={null} />);
    expect(html).toContain("role=\"status\"");
    expect(html).not.toContain("<table");
    expect(html).not.toMatch(/(?<!−)US\$ 0(?![\d,])/);
    expect(html).not.toContain("Total activos");
  });

  test("un aviso de instantánea anterior mantiene visibles los números y el reintento", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral resultado={resultadoCon()} desactualizada onReintentar={() => {}} />,
    );
    expect(html).toContain("instantánea anterior");
    expect(html).toContain("Reintentar lecturas");
    expect(html).toContain("<table");
    expect(html).toContain("US$ 24,777");
  });

  test("sin onReintentar el aviso no inventa un botón inerte", () => {
    const html = renderToStaticMarkup(
      <VistaBalanceGeneral resultado={resultadoCon()} desactualizada />,
    );
    expect(html).toContain("instantánea anterior");
    expect(html).not.toContain("<button");
  });
});

describe("balance 5.3 con DTO calculado desde el fixture genérico", () => {
  const cuentas = genericFixture.cuentas.map((cuenta) => cuenta.rubro === "ER-ISR"
    ? { ...cuenta, debeT: cuenta.debeT - 5_000 }
    : cuenta);
  const { porRubro } = agregarPorRubro(cuentas);
  const estado = calcularEstadoResultados(porRubro, {
    tasaIsr: genericFixture.parametros.tasaIsr,
    accionesT: genericFixture.parametros.accionesT,
    accionesT1: genericFixture.parametros.accionesT1,
  });
  const balance = calcularBalanceGeneral(porRubro, estado);
  const resultado: ResultadoVista = {
    empresa: { id: 1, nombre: genericFixture.empresa.nombre, anioT: genericFixture.empresa.anioT },
    horizontalVertical: calcularAnalisisHorizontalVertical(
      cuentas, estado, balance, { umbral: 0.1 },
    ),
    conciliacionUtilidades: conciliarUtilidadesRetenidas(porRubro, estado),
    validaciones: [validarVA2(balance), validarVA3(balance)],
  };

  test("intercala cuentas y subtotales por sección sin perder cuentas ni cambiar importes", () => {
    const html = renderToStaticMarkup(<VistaBalanceGeneral resultado={resultado} />);
    expect(posicionFila(html, "Activos fijos brutos (subtotal)")).toBeLessThan(posicionFila(html, "Activos fijos netos"));
    expect(posicionFila(html, "Total activos circulantes")).toBeLessThan(posicionFila(html, "Total activos"));
    expect(contar(html, "Mobiliario y equipo")).toBe(1);
    expect(html).toContain("(−) Provisión de incobrables");
    expect(html).toContain("saldo de balanza");
    expect(html).toContain("ajuste S2 incorporado");
    expect(html).toContain("saldo inicial antes del cierre");
    expect(html).toContain("saldo cerrado");
    expect(balance.t.isrPorPagar).toBe(35_000);
    expect(balance.t1.isrPorPagar).toBe(25_000);
    expect(balance.t.utilidadesRetenidas).toBeGreaterThan(650_000);
    expect(html).toContain("US$ 35,000");
    expect(html).toContain("US$ 30,000");
    const tablaBalance = html.slice(html.indexOf("<tbody>"), html.indexOf("</tbody>"));
    expect((tablaBalance.match(/<tr><th scope="row">/g) ?? []).length).toBe(
      resultado.horizontalVertical.balance.filter((fila) => !fila.esSubtotal).length,
    );
  });
});
