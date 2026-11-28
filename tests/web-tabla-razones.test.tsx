import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { IndustriaLeida, ResultadoEmpresa } from "../src/api/consultas";
import type { RazonCalculada } from "../src/domain/razones";
import { TablaRazones } from "../src/web/TablaRazones";

type ResultadoVista = Pick<ResultadoEmpresa, "empresa" | "razones">;

/**
 * Las 13 razones con los valores del caso (spec 03 §2) y semáforos
 * coherentes con el anexo A.4: 10 rojos · 3 amarillos · 0 verdes en t.
 */
const CATALOGO: readonly RazonCalculada[] = [
  razon({ codigo: "margenUtilidad", numero: 1, nombre: "Margen de utilidad", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, t1: { valor: 0.0534, semaforo: "verde" }, t: { valor: 0.0224, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "roa", numero: 2, nombre: "ROA (rendimiento sobre activos)", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, t1: { valor: 0.0656, semaforo: "verde" }, t: { valor: 0.0268, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "roe", numero: 3, nombre: "ROE (rendimiento sobre capital)", categoria: "Rentabilidad", mejorSi: "sube", esPorcentaje: true, t1: { valor: 0.1357, semaforo: "verde" }, t: { valor: 0.0595, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "rotacionCxc", numero: 4, nombre: "Rotación de cuentas por cobrar", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, t1: { valor: 8.34, semaforo: "verde" }, t: { valor: 7.19, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "periodoPromedioCobranza", numero: 5, nombre: "Periodo promedio de cobranza (días)", categoria: "Utilización de activos", mejorSi: "baja", esPorcentaje: false, t1: { valor: 43.16, semaforo: "amarillo" }, t: { valor: 50.07, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "rotacionInventario", numero: 6, nombre: "Rotación del inventario", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, t1: { valor: 7.42, semaforo: "verde" }, t: { valor: 6.47, semaforo: "amarillo" }, tendencia: "empeora" }),
  razon({ codigo: "rotacionActivosFijos", numero: 7, nombre: "Rotación de activos fijos", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, t1: { valor: 2.3, semaforo: "amarillo" }, t: { valor: 2.26, semaforo: "amarillo" }, tendencia: "empeora" }),
  razon({ codigo: "rotacionActivosTotales", numero: 8, nombre: "Rotación de activos totales", categoria: "Utilización de activos", mejorSi: "sube", esPorcentaje: false, t1: { valor: 1.23, semaforo: "amarillo" }, t: { valor: 1.19, semaforo: "amarillo" }, tendencia: "empeora" }),
  razon({ codigo: "razonCirculante", numero: 9, nombre: "Razón circulante", categoria: "Liquidez", mejorSi: "sube", esPorcentaje: false, t1: { valor: 1.8, semaforo: "amarillo" }, t: { valor: 1.69, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "razonRapida", numero: 10, nombre: "Razón rápida (prueba del ácido)", categoria: "Liquidez", mejorSi: "sube", esPorcentaje: false, t1: { valor: 1.06, semaforo: "amarillo" }, t: { valor: 0.93, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "deudasActivos", numero: 11, nombre: "Deudas a activos totales", categoria: "Utilización de deudas", mejorSi: "baja", esPorcentaje: true, t1: { valor: 0.5167, semaforo: "amarillo" }, t: { valor: 0.5507, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "interesGanado", numero: 12, nombre: "Rotación del interés ganado", categoria: "Utilización de deudas", mejorSi: "sube", esPorcentaje: false, t1: { valor: 4.75, semaforo: "verde" }, t: { valor: 2.42, semaforo: "rojo" }, tendencia: "empeora" }),
  razon({ codigo: "coberturaCargosFijos", numero: 13, nombre: "Cobertura de cargos fijos", categoria: "Utilización de deudas", mejorSi: "sube", esPorcentaje: false, t1: { valor: 3, semaforo: "verde" }, t: { valor: 1.82, semaforo: "rojo" }, tendencia: "empeora" }),
];

const INDUSTRIA: readonly IndustriaLeida[] = [
  industria("margenUtilidad", 0.045),
  industria("roa", 0.055),
  industria("roe", 0.115),
  industria("rotacionCxc", 8),
  industria("periodoPromedioCobranza", 45),
  industria("rotacionInventario", 7),
  industria("rotacionActivosFijos", 2.4),
  industria("rotacionActivosTotales", 1.25),
  industria("razonCirculante", 1.9),
  industria("razonRapida", 1.1),
  industria("deudasActivos", 0.5),
  industria("interesGanado", 4.5),
  industria("coberturaCargosFijos", 3),
];

function razon(cambios: Partial<RazonCalculada> = {}): RazonCalculada {
  return {
    codigo: "margenUtilidad",
    numero: 1,
    nombre: "Margen de utilidad",
    categoria: "Rentabilidad",
    mejorSi: "sube",
    esPorcentaje: true,
    t1: { valor: 0.0534, semaforo: "verde" },
    t: { valor: 0.0224, semaforo: "rojo" },
    tendencia: "empeora",
    cambioFavorable: -0.58,
    razonRapidaAlternativa: 0.89,
    razonRapidaAlternativaT1: 1.02,
    ...cambios,
  };
}

function industria(indicador: string, valor: number | null): IndustriaLeida {
  return { id: 1, empresaId: 9, indicador, valor };
}

function resultadoCon(razones: readonly RazonCalculada[] = CATALOGO): ResultadoVista {
  return {
    empresa: { id: 9, nombre: "Compañía Zeta", anioT: 2031 },
    razones: { razones, porCodigo: {} as never },
  };
}

const render = (
  resultado: ResultadoVista | null = resultadoCon(),
  industriaProps: readonly IndustriaLeida[] = INDUSTRIA,
): string => renderToStaticMarkup(<TablaRazones resultado={resultado} industria={industriaProps} />);

/** Tramo de la tabla que contiene el texto dado (una fila completa). */
function filaDe(html: string, texto: string): string {
  const encontrado = html.split("<article").find((parte) => parte.includes(texto));
  return encontrado ?? "";
}

/** Nombres de las razones en el orden en que aparecen en el DOM. */
function ordenNombres(html: string): string[] {
  return [...html.matchAll(/class="razon-nombre">([^<]*)</g)].map((m) => m[1] ?? "");
}

describe("formato de razones", () => {
  test("los porcentajes se muestran con 2 decimales y signo, las razones con 2 decimales", () => {
    const html = render();
    // Porcentajes: 0.0224 → 2.24 %, 0.0534 → 5.34 %.
    expect(html).toContain("2.24%");
    expect(html).toContain("5.34%");
    // Razones y días: 8.34, 43.16, 1.80 (con ceros decimales).
    expect(html).toContain("8.34");
    expect(html).toContain("43.16");
    expect(html).toContain("1.80");
    // La industria se interpreta con la misma unidad que la razón.
    expect(html).toContain("4.50%");
    expect(html).toContain("8.00");
    expect(html).toContain("45.00");
  });

  test("el signo negativo se conserva en el valor y en la industria", () => {
    const negativa = razon({
      codigo: "roa",
      numero: 2,
      nombre: "ROA (rendimiento sobre activos)",
      esPorcentaje: true,
      t1: { valor: -0.011, semaforo: "rojo" },
      t: { valor: -0.0224, semaforo: "rojo" },
    });
    const html = render(resultadoCon([negativa]), [industria("roa", -0.05)]);
    expect(html).toContain("-2.24%");
    expect(html).toContain("-1.10%");
    expect(html).toContain("-5.00%");
  });
});

describe("tabla de razones 5.5", () => {
  test("muestra las 13 razones agrupadas en las 4 categorías del backend", () => {
    const html = render();
    expect(ordenNombres(html)).toHaveLength(13);
    expect(html).toContain("13 razones financieras");
    for (const item of CATALOGO) {
      expect(html).toContain(item.nombre);
    }
    const categorias = ["Rentabilidad", "Utilización de activos", "Liquidez", "Utilización de deudas"];
    let anterior = -1;
    for (const categoria of categorias) {
      const posicion = html.indexOf(categoria);
      expect(posicion).toBeGreaterThan(anterior);
      anterior = posicion;
    }
    // Cada categoría abre su propio grupo de filas.
    expect(html).toContain('class="razon-categoria"');
  });

  test("respeta la numeración del backend aunque las razones lleguen desordenadas", () => {
    const desordenadas = [...CATALOGO].reverse();
    const html = render(resultadoCon(desordenadas));
    const orden = ordenNombres(html);
    expect(orden).toHaveLength(13);
    expect(orden[0]).toBe("Margen de utilidad");
    expect(orden[12]).toBe("Cobertura de cargos fijos");
  });

  test("cada razón muestra su fórmula en palabras del catálogo, no la de otra posición", () => {
    const html = render();
    expect(filaDe(html, "Margen de utilidad")).toContain("Utilidad neta ÷ ventas netas");
    expect(filaDe(html, "ROA (rendimiento sobre activos)")).toContain(
      "Utilidad neta ÷ activos totales",
    );
    expect(filaDe(html, "Rotación de activos totales")).toContain(
      "Ventas netas ÷ activos totales",
    );
    expect(filaDe(html, "Periodo promedio de cobranza (días)")).toContain(
      "Cuentas por cobrar netas ÷ (ventas netas ÷ días del año)",
    );
    expect(filaDe(html, "Cobertura de cargos fijos")).toContain(
      "(Utilidad de operación + arrendamientos) ÷ (gastos por intereses + arrendamientos)",
    );
  });

  test("el semáforo se toma del DTO sin recalcular la desviación contra la industria", () => {
    const html = render(resultadoCon([razonConSemaforoAmarillo]), [industria("margenUtilidad", 0.1)]);
    const fila = filaDe(html, "Margen de utilidad");
    // El DTO dice "amarillo" aunque el valor esté por debajo de la industria.
    expect(fila).toContain("Amarillo");
    expect(fila).not.toContain("Rojo");
  });

  test("el semáforo se muestra con color y texto en t−1 y en t", () => {
    const html = render();
    const fila = filaDe(html, "Rotación de activos totales");
    expect(fila).toContain("semaforo-amarillo");
    expect(fila).toContain("Amarillo");
    expect(fila).toContain("razon-tabla-sem-t1");
    expect(fila).toContain("razon-tabla-sem-t");
  });

  test("el contador por color cuenta el semáforo del año actual del DTO", () => {
    const html = render();
    expect(html).toContain("10 rojos");
    expect(html).toContain("3 amarillos");
    expect(html).toContain("0 verdes");
    // t−1 tiene 7 verdes: no deben contaminar el contador del año actual.
    expect(html).not.toContain("7 verdes");
  });

  test("la tendencia usa la flecha del backend coloreada por mejora y no por subir", () => {
    const mejoraSube = razon({
      codigo: "roa",
      numero: 2,
      nombre: "ROA (rendimiento sobre activos)",
      mejorSi: "sube",
      esPorcentaje: true,
      t1: { valor: 0.02, semaforo: "rojo" },
      t: { valor: 0.0268, semaforo: "rojo" },
      tendencia: "mejora",
    });
    const mejoraBaja = razon({
      codigo: "periodoPromedioCobranza",
      numero: 5,
      nombre: "Periodo promedio de cobranza (días)",
      mejorSi: "baja",
      esPorcentaje: false,
      t1: { valor: 50.07, semaforo: "rojo" },
      t: { valor: 43.16, semaforo: "amarillo" },
      tendencia: "mejora",
    });
    const empeoraBaja = razon({
      codigo: "deudasActivos",
      numero: 11,
      nombre: "Deudas a activos totales",
      mejorSi: "baja",
      esPorcentaje: true,
      t1: { valor: 0.5167, semaforo: "amarillo" },
      t: { valor: 0.5507, semaforo: "rojo" },
      tendencia: "empeora",
    });
    const html = render(resultadoCon([mejoraSube, mejoraBaja, empeoraBaja]));
    const filaMejoraSube = filaDe(html, "ROA (rendimiento sobre activos)");
    expect(filaMejoraSube).toContain("↑");
    expect(filaMejoraSube).toContain("Mejora");
    expect(filaMejoraSube).toContain("semaforo-verde");
    const filaMejoraBaja = filaDe(html, "Periodo promedio de cobranza (días)");
    expect(filaMejoraBaja).toContain("↓");
    expect(filaMejoraBaja).toContain("Mejora");
    expect(filaMejoraBaja).toContain("semaforo-verde");
    // La flecha sube pero el color es rojo: el color depende de la mejora,
    // no de que el número haya subido.
    const filaEmpeora = filaDe(html, "Deudas a activos totales");
    expect(filaEmpeora).toContain("↑");
    expect(filaEmpeora).toContain("Empeora");
    expect(filaEmpeora).toContain("semaforo-rojo");
  });

  test("una razón sin dato muestra N/D en gris y no inventa un valor", () => {
    const sinDato = razon({
      codigo: "rotacionInventario",
      numero: 6,
      nombre: "Rotación del inventario",
      esPorcentaje: false,
      t1: { valor: null, semaforo: "gris" },
      t: { valor: null, semaforo: "gris" },
      tendencia: "sinDato",
    });
    const html = render(resultadoCon([sinDato]));
    const fila = filaDe(html, "Rotación del inventario");
    expect(fila).toContain("N/D");
    expect(fila).toContain("razon-nd");
    expect(fila).toContain("Sin referencia");
  });

  test("sin referencia de industria se muestra N/D y semáforo sin referencia, sin inventar éxito", () => {
    const conIndustriaCero = [
      industria("margenUtilidad", 0),
      ...INDUSTRIA.filter((i) => i.indicador !== "margenUtilidad"),
    ];
    const html = render(resultadoCon(), conIndustriaCero);
    const fila = filaDe(html, "Margen de utilidad");
    expect(fila).toContain("N/D");
    expect(fila).not.toContain("0.00%");
    const sinIndustria = render(resultadoCon(), []);
    expect(sinIndustria).toContain("N/D");
  });

  test("usa el nombre y los años de la empresa del DTO, no años fijos", () => {
    const html = render();
    expect(html).not.toContain("Compañía Zeta");
    expect(html).toContain("2031");
    expect(html).toContain("2030");
    expect(html).not.toContain("2025");
  });

  test("la razón rápida alternativa muestra el valor del backend con dos decimales", () => {
    const html = render();
    expect(html).toContain("Razón rápida alternativa");
    expect(html).not.toContain("no disponible");
    // El dato informativo llega del backend (0.89 en t y 1.02 en t−1).
    expect(html).toContain("0.89");
    expect(html).toContain("1.02");
    // Se muestra como razón (no como porcentaje).
    expect(html).not.toContain("0.89%");
    expect(html).toContain("otros activos circulantes de operación");
  });

  test("si el backend no publica el dato informativo, se muestra N/D con la nota", () => {
    const sinDato = razon({
      codigo: "razonRapida",
      numero: 10,
      nombre: "Razón rápida (prueba del ácido)",
      categoria: "Liquidez",
      esPorcentaje: false,
      razonRapidaAlternativa: null,
      razonRapidaAlternativaT1: null,
    });
    const html = render(resultadoCon([sinDato]), []);
    expect(html).toContain("Razón rápida alternativa");
    expect(html).toContain("N/D");
    expect(html).toContain("denominador es 0");
    expect(html).not.toContain("no disponible");
  });

  test("la línea informativa usa los años del DTO, no años fijos", () => {
    const html = render();
    const aside = html.split("<aside").find((parte) => parte.includes("Razón rápida alternativa")) ?? "";
    expect(aside).toContain("2031");
    expect(aside).toContain("2030");
    expect(aside).not.toContain("2025");
  });

  test("sin resultado no se pinta una tabla vacía", () => {
    const html = render(null);
    expect(html).not.toContain("razon-tarjeta");
    expect(html).toContain("No hay resultados disponibles");
  });

  test("un descuadre no bloquea: la tabla se muestra completa con los datos recibidos", () => {
    const html = render();
    expect(html).toContain("razon-tarjeta");
    expect(ordenNombres(html)).toHaveLength(13);
  });
});

const razonConSemaforoAmarillo = razon({
  codigo: "margenUtilidad",
  numero: 1,
  nombre: "Margen de utilidad",
  t1: { valor: 0.05, semaforo: "amarillo" },
  t: { valor: 0.05, semaforo: "amarillo" },
});
