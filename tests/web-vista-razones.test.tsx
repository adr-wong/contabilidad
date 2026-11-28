/**
 * Pruebas de composición de la pantalla 5.5 (razones + Du Pont + comentarios).
 *
 * Usan SSR (`renderToStaticMarkup`) y datos deliberadamente distinguibles para
 * comprobar que:
 *
 * - la vista compone las tres partes verificadas con el **mismo** resultado;
 * - la industria E5 sale de `datos.industria` del mismo snapshot/empresa y
 *   nunca se mezcla con la de otra empresa;
 * - sin resultado no se pinta ninguna tabla, caja de Du Pont ni comentario con
 *   números falsos;
 * - el aviso de instantánea anterior mantiene los números y ofrece reintento;
 * - un descuadre de balance no bloquea.
 */

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type {
  DatosEmpresaLeidos,
  EmpresaLeida,
  IndustriaLeida,
  ResultadoEmpresa,
} from "../src/api/consultas";
import type { AnalisisCategorias } from "../src/domain/comentarios";
import type { DupontAnual, DuPont } from "../src/domain/dupont";
import type { RazonCalculada } from "../src/domain/razones";
import { VistaRazones } from "../src/web/VistaRazones";

const EMPRESA: EmpresaLeida = { id: 9, nombre: "Compañía Zeta", anioT: 2031 };

type ResultadoVista = Pick<
  ResultadoEmpresa,
  "empresa" | "razones" | "dupont" | "comentarios" | "validaciones"
>;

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
    razonRapidaAlternativa: null,
    razonRapidaAlternativaT1: null,
    ...cambios,
  };
}

const RAZONES: readonly RazonCalculada[] = [
  razon(),
  razon({
    codigo: "roa",
    numero: 2,
    nombre: "ROA (rendimiento sobre activos)",
    t1: { valor: 0.0656, semaforo: "verde" },
    t: { valor: 0.0268, semaforo: "rojo" },
  }),
  razon({
    codigo: "razonRapida",
    numero: 10,
    nombre: "Razón rápida (prueba del ácido)",
    categoria: "Liquidez",
    esPorcentaje: false,
    t1: { valor: 1.06, semaforo: "amarillo" },
    t: { valor: 0.93, semaforo: "rojo" },
    razonRapidaAlternativa: 0.89,
    razonRapidaAlternativaT1: 1.02,
  }),
];

function industria(
  indicador: string,
  valor: number | null,
  empresaId = EMPRESA.id,
): IndustriaLeida {
  return { id: 1, empresaId, indicador, valor };
}

const INDUSTRIA: readonly IndustriaLeida[] = [
  industria("margenUtilidad", 0.045),
  industria("roa", 0.055),
  industria("razonRapida", 1.1),
];

function anual(cambios: Partial<DupontAnual> = {}): DupontAnual {
  return {
    margen: 0.1,
    rotacionActivos: 2,
    roa: 0.2,
    deudasActivos: 0.5,
    participacionCapital: 0.5,
    multiplicador: 2,
    roe: 0.4,
    roeDirecto: 0.4,
    coincide: true,
    ...cambios,
  };
}

const DUPONT: DuPont = { t: anual(), t1: anual() };

const COMENTARIOS: AnalisisCategorias = {
  comentarios: [
    {
      categoria: "Rentabilidad",
      promedioCambio: -0.5782,
      texto:
        "Compañía Zeta: Por debajo de la industria, en deterioro. La razón con el mayor cambio fue Margen de utilidad.",
    },
    {
      categoria: "Liquidez",
      promedioCambio: -0.0887,
      texto:
        "Compañía Zeta: Por debajo de la industria, sin cambio claro. La razón con el mayor cambio fue Razón circulante.",
    },
  ],
  categoriaQueMasEmpeora: "Rentabilidad",
};

function resultadoCon(cambios: Partial<ResultadoVista> = {}): ResultadoVista {
  return {
    empresa: EMPRESA,
    razones: { razones: RAZONES, porCodigo: {} as never },
    dupont: DUPONT,
    comentarios: COMENTARIOS,
    validaciones: [
      {
        id: "VA-2",
        cumple: false,
        totalActivos: 100,
        totalPasivosYCapital: 90,
        diferencia: 10,
      },
    ],
    ...cambios,
  };
}

function datosCon(
  industriaDatos: readonly IndustriaLeida[] = INDUSTRIA,
  empresa: EmpresaLeida = EMPRESA,
): DatosEmpresaLeidos {
  return {
    empresa,
    cuentas: [],
    productos: [],
    parametros: {
      tasaIsr: 0.3,
      diasAnio: 360,
      accionesT: 10,
      accionesT1: 8,
      valorNominal: 1,
      precioMercado: null,
      umbralAmarillo: 0.05,
      cifrasPublicadasT1: { utilidadNeta: 12 },
    },
    industria: industriaDatos,
  };
}

const render = (
  resultado: ResultadoVista | null = resultadoCon(),
  datos: DatosEmpresaLeidos | null = datosCon(),
  props: { desactualizada?: boolean; onReintentar?: () => void } = {},
): string =>
  renderToStaticMarkup(
    <VistaRazones
      resultado={resultado}
      datos={datos}
      desactualizada={props.desactualizada}
      onReintentar={props.onReintentar}
    />,
  );

describe("composición de la pantalla 5.5", () => {
  test("compone título, subtítulo, tabla de razones, Du Pont y comentarios del mismo resultado", () => {
    const html = render();
    expect(html).toContain("Razones financieras y Du Pont");
    expect(html).toContain("Compañía Zeta");
    expect(html).toContain("2031");
    expect(html).toContain("2030");
    expect(html).toContain("razon-tarjeta");
    expect(html).toContain("3 razones financieras");
    expect(html).toContain("Diagrama de Du Pont");
    expect(html).toContain("Comentarios de interpretación por categoría");
    expect(html).toContain("Razón rápida alternativa");
    // El dato informativo S6 sale de la razón del mismo DTO.
    expect(html).toContain("0.89");
    expect(html).toContain("1.02");
  });

  test("la industria E5 se toma de los datos de la misma empresa y snapshot", () => {
    const html = render();
    // 0.045 y 0.055 de los promedios capturados, con la unidad de la razón.
    expect(html).toContain("4.50%");
    expect(html).toContain("5.50%");
  });

  test("no mezcla la industria de otra empresa: la tabla sigue y la industria no se inventa", () => {
    const otraEmpresa: EmpresaLeida = { id: 77, nombre: "Otra Empresa", anioT: 2040 };
    const html = render(
      resultadoCon(),
      datosCon([industria("margenUtilidad", 0.999, otraEmpresa.id)], otraEmpresa),
    );
    expect(html).toContain("razon-tarjeta");
    expect(html).toContain("Margen de utilidad");
    expect(html).not.toContain("99.90%");
    expect(html).not.toContain("Otra Empresa");
    expect(html).toContain("otra empresa");
  });

  test("sin datos de empresa la tabla sigue visible y no publica una industria falsa", () => {
    const html = render(resultadoCon(), null);
    expect(html).toContain("razon-tarjeta");
    expect(html).toContain("Margen de utilidad");
    expect(html).not.toContain("4.50%");
    expect(html).not.toContain("5.50%");
    expect(html).toContain("industria");
  });

  test("sin resultado muestra un estado vacío honesto y ningún número falso", () => {
    const html = render(null);
    expect(html).toContain("No hay resultados disponibles");
    expect(html).toContain("razones");
    expect(html).not.toContain("razon-tarjeta");
    expect(html).not.toContain("dupont-caja");
    expect(html).not.toContain("Comentarios de interpretación");
    expect(html).not.toContain("US$ 0");
  });

  test("un descuadre de balance no bloquea la tabla, el Du Pont ni los comentarios", () => {
    const html = render();
    expect(html).toContain("Margen de utilidad");
    expect(html).toContain("dupont-caja");
    expect(html).toContain("Comentarios de interpretación");
  });

  test("un aviso de instantánea anterior mantiene los números y ofrece reintento", () => {
    const html = render(resultadoCon(), datosCon(), {
      desactualizada: true,
      onReintentar: () => {},
    });
    expect(html).toContain("instantánea anterior");
    expect(html).toContain("Reintentar lecturas");
    expect(html).toContain("razon-tarjeta");
    expect(html).toContain("2.24%");
  });

  test("sin onReintentar el aviso no inventa un botón inerte", () => {
    const html = render(resultadoCon(), datosCon(), { desactualizada: true });
    expect(html).toContain("instantánea anterior");
    expect(html).not.toContain("<button");
  });

  test("no usa años fijos: el subtítulo sale de la empresa del resultado", () => {
    const comentariosDeOtra: AnalisisCategorias = {
      ...COMENTARIOS,
      comentarios: COMENTARIOS.comentarios.map((comentario) => ({
        ...comentario,
        texto: comentario.texto.replace("Compañía Zeta", "Otra Compañía"),
      })),
    };
    const html = render(
      resultadoCon({
        empresa: { id: 12, nombre: "Otra Compañía", anioT: 2045 },
        comentarios: comentariosDeOtra,
      }),
      datosCon(INDUSTRIA, { id: 12, nombre: "Otra Compañía", anioT: 2045 }),
    );
    expect(html).toContain("Otra Compañía");
    expect(html).toContain("2045");
    expect(html).toContain("2044");
    expect(html).not.toContain("Compañía Zeta");
    expect(html).not.toContain("2025");
  });
});
