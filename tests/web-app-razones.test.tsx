/**
 * Pruebas de integración de la pantalla 5.5 en `App` (SSR, sin DOM).
 *
 * `App` acepta un estado inicial opcional para poder montar la vista razones
 * sin navegador: los efectos no se ejecutan en SSR y no hay clics. Se comprueba
 * que:
 *
 * - con un resultado del mismo snapshot la vista 5.5 se monta y compone sus
 *   tres partes;
 * - sin resultado no se monta ninguna tabla, caja de Du Pont ni comentario;
 * - el descuadre no bloquea y el banner sigue siendo informativo;
 * - la navegación conserva la vista activa y la captura sigue montada y oculta.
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
import App from "../src/web/App";
import type { EstadoAcciones } from "../src/web/acciones-menu";

const EMPRESA: EmpresaLeida = { id: 9, nombre: "Compañía Zeta", anioT: 2031 };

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

const INDUSTRIA: readonly IndustriaLeida[] = [
  { id: 1, empresaId: EMPRESA.id, indicador: "margenUtilidad", valor: 0.045 },
  { id: 2, empresaId: EMPRESA.id, indicador: "razonRapida", valor: 1.1 },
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
  ],
  categoriaQueMasEmpeora: "Rentabilidad",
};

const RESULTADO = {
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
  indicadores: { d: { hayProductos: false, productos: [], totalVentas: 0, ventasBrutas: 0, diferencia: 0 } },
} as unknown as ResultadoEmpresa;

const DATOS = {
  empresa: EMPRESA,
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
  industria: INDUSTRIA,
} as unknown as DatosEmpresaLeidos;

function estadoInicial(cambios: Partial<EstadoAcciones> = {}): EstadoAcciones {
  return {
    empresas: [EMPRESA],
    empresaId: EMPRESA.id,
    resultados: RESULTADO,
    datosEmpresa: DATOS,
    capturaDesactualizada: false,
    revisionCaptura: 0,
    ocupado: false,
    mensaje: "",
    error: "",
    cargandoEmpresas: false,
    errorEmpresas: "",
    cargandoResultados: false,
    errorResultados: "",
    ...cambios,
  };
}

const render = (estado: EstadoAcciones): string =>
  renderToStaticMarkup(
    <App estadoInicial={estado} vistaInicial="razones" />,
  );

describe("integración de la pantalla 5.5 en App", () => {
  test("con resultado y datos del mismo snapshot monta la vista completa", () => {
    const html = render(estadoInicial());
    expect(html).toContain("Razones financieras y Du Pont");
    expect(html).toContain("<table");
    expect(html).toContain("Diagrama de Du Pont");
    expect(html).not.toContain("Comentarios de interpretación por categoría");
    expect(html).not.toContain('class="reporte comentarios-razones"');
    expect(html).toContain("Razón rápida alternativa");
    expect(html).toContain("4.50%");
    expect(html).not.toContain("Cargando resultados");
  });

  test("sin resultados no monta tablas ni cajas: muestra el estado vacío honesto", () => {
    const html = render(estadoInicial({ resultados: null }));
    expect(html).toContain("No hay resultados disponibles para mostrar las razones");
    expect(html).not.toContain("<table");
    expect(html).not.toContain("dupont-caja");
    expect(html).not.toContain("Comentarios de interpretación");
    expect(html).not.toContain("Razón rápida alternativa");
  });

  test("un descuadre no bloquea la vista 5.5 y el banner sigue informativo", () => {
    const html = render(estadoInicial());
    expect(html).toContain("Se detectó un descuadre");
    expect(html).toContain("Los resultados siguen calculándose");
    expect(html).toContain("Margen de utilidad");
    expect(html).toContain("Diagrama de Du Pont");
  });

  test("la navegación conserva la vista activa y la captura sigue montada y oculta", () => {
    const html = render(estadoInicial());
    expect(html).toMatch(
      /aria-current="page"[^>]*>Razones y Du Pont<\/button>/,
    );
    // La captura se renderiza siempre que el snapshot esté completo, pero
    // queda oculta porque la vista activa es razones.
    expect(html).toContain("Datos de la empresa y parámetros");
    expect(html).toContain('hidden=""');
  });
});
