/**
 * Pruebas de la pantalla 5.9 — Antes vs. después (cambios en vivo).
 *
 * Pruebas SSR (`renderToStaticMarkup`): la vista se monta con una comparación
 * **deliberadamente incoherente** para comprobar que publica la línea base,
 * el valor actual y el cambio tal como llegan, y que la flecha se colorea
 * por mejora o empeora usando la dirección "mejor si" de cada razón.
 */

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { EmpresaLeida, ResultadoEmpresa } from "../src/api/consultas";
import type { ComparacionLineaBase } from "../src/domain/comparador-linea-base";
import type { Razones, RazonCalculada } from "../src/domain/razones";
import App from "../src/web/App";
import type { EstadoAcciones } from "../src/web/acciones-menu";
import { VistaComparacion } from "../src/web/VistaComparacion";

const EMPRESA: EmpresaLeida = { id: 5, nombre: "Comercial Ejemplo, S.A.", anioT: 2031 };

const COMPARACION: ComparacionLineaBase = {
  indicadores: [
    { codigo: "roe", antes: 0.0595, despues: 0.0793, cambio: 0.0198, direccion: "sube" },
    {
      codigo: "periodoPromedioCobranza",
      antes: 50.07,
      despues: 53.94,
      cambio: 3.87,
      direccion: "sube",
    },
    { codigo: "utilidadNeta", antes: 208500, despues: 250000, cambio: 41500, direccion: "sube" },
    { codigo: "roa", antes: 0.0268, despues: 0.0268, cambio: 0, direccion: "sinCambio" },
    { codigo: "flujoOperacion", antes: null, despues: 194500, cambio: null, direccion: "sinDato" },
  ],
  descuadre: { antes: 0, despues: 100000 },
};

function razon(partial: Partial<RazonCalculada>): RazonCalculada {
  return {
    codigo: "roe",
    numero: 1,
    nombre: "ROE",
    categoria: "Rentabilidad",
    mejorSi: "sube",
    esPorcentaje: true,
    t1: { valor: 0, semaforo: "gris" },
    t: { valor: 0, semaforo: "gris" },
    tendencia: "sinCambio",
    cambioFavorable: null,
    razonRapidaAlternativa: null,
    razonRapidaAlternativaT1: null,
    ...partial,
  };
}

const RAZONES = {
  razones: [],
  porCodigo: {
    roe: razon({
      codigo: "roe",
      numero: 3,
      nombre: "ROE (rendimiento sobre capital)",
      mejorSi: "sube",
      esPorcentaje: true,
    }),
    periodoPromedioCobranza: razon({
      codigo: "periodoPromedioCobranza",
      numero: 5,
      nombre: "Periodo promedio de cobranza (días)",
      categoria: "Utilización de activos",
      mejorSi: "baja",
      esPorcentaje: false,
    }),
    roa: razon({
      codigo: "roa",
      numero: 2,
      nombre: "ROA (rendimiento sobre activos)",
      mejorSi: "sube",
      esPorcentaje: true,
    }),
  },
} as unknown as Razones;

const RESULTADO = {
  empresa: EMPRESA,
  razones: RAZONES,
  comparacion: COMPARACION,
  lineaBase: { indicadores: {}, diferenciaBalance: 0 },
} as unknown as Pick<ResultadoEmpresa, "empresa" | "razones" | "comparacion" | "lineaBase">;

describe("pantalla 5.9 — antes vs. después", () => {
  test("publica la línea base, el valor actual y el cambio de cada indicador", () => {
    const salida = renderToStaticMarkup(<VistaComparacion resultado={RESULTADO} />);
    expect(salida).toContain("ROE (rendimiento sobre capital)");
    expect(salida).toContain("Periodo promedio de cobranza (días)");
    expect(salida).toContain("5.95%");
    expect(salida).toContain("7.93%");
    expect(salida).toContain("1.98 p.p.");
    expect(salida).toContain("US$ 208,500");
    expect(salida).toContain("US$ 250,000");
    expect(salida).toContain("US$ 41,500");
  });

  test("colorea la flecha por mejora o empeora según la dirección de cada razón", () => {
    const salida = renderToStaticMarkup(<VistaComparacion resultado={RESULTADO} />);
    // ROE sube y "mejor si sube": mejora.
    expect(salida).toContain("mejora");
    // El PPC sube pero "mejor si baja": empeora.
    expect(salida).toContain("empeora");
    expect(salida).toContain("↑");
    expect(salida).toContain("→");
  });

  test("marca como sin cambio y como sin dato lo que no cambió o no se puede comparar", () => {
    const salida = renderToStaticMarkup(<VistaComparacion resultado={RESULTADO} />);
    expect(salida).toContain("Sin cambio");
    expect(salida).toContain("N/D");
  });

  test("resalta solo las filas que cambiaron", () => {
    const salida = renderToStaticMarkup(<VistaComparacion resultado={RESULTADO} />);
    expect(salida).toContain("comparacion-cambiada");
  });

  test("ofrece fijar línea base sin texto técnico", () => {
    const salida = renderToStaticMarkup(
      <VistaComparacion resultado={RESULTADO} onFijarLineaBase={() => undefined} />,
    );
    expect(salida).toContain("Fijar línea base");
    expect(salida).not.toContain("modelo de datos");
    expect(salida).not.toContain("juego de datos");
  });

  test("sin línea base la vista explica cómo crearla", () => {
    const sinBase = {
      ...RESULTADO,
      comparacion: null,
      lineaBase: null,
    } as unknown as Pick<
      ResultadoEmpresa,
      "empresa" | "razones" | "comparacion" | "lineaBase"
    >;
    const salida = renderToStaticMarkup(<VistaComparacion resultado={sinBase} />);
    expect(salida).toContain("No hay línea base fijada");
  });

  test("sin resultado la vista muestra un estado vacío honesto", () => {
    const salida = renderToStaticMarkup(<VistaComparacion resultado={null} />);
    expect(salida).toContain("No hay resultados disponibles");
  });

  test("la navegación alcanza la pantalla desde el menú", () => {
    const estado = {
      empresas: [EMPRESA],
      empresaId: EMPRESA.id,
      resultados: null,
      datosEmpresa: null,
      capturaDesactualizada: false,
      revisionCaptura: 0,
      ocupado: false,
      mensaje: "",
      error: "",
      cargandoEmpresas: false,
      errorEmpresas: "",
      cargandoResultados: false,
      errorResultados: "",
    } as EstadoAcciones;
    const salida = renderToStaticMarkup(
      <App estadoInicial={estado} vistaInicial="comparacion" />,
    );
    expect(salida).toContain("Antes vs. después");
  });
});
