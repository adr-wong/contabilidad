/**
 * Pruebas de la pantalla 5.8 — Prueba de validación t−1 (VA-9).
 *
 * Pruebas SSR (`renderToStaticMarkup`): la vista se monta con un resultado
 * VA-9 **deliberadamente incoherente** para comprobar que publica las filas
 * del DTO (calculado, publicado, diferencia y estado) sin recalcular nada.
 */

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { EmpresaLeida, ResultadoEmpresa } from "../src/api/consultas";
import type { ResultadoVA9 } from "../src/domain/validaciones-t1";
import App from "../src/web/App";
import type { EstadoAcciones } from "../src/web/acciones-menu";
import { VistaValidacionT1 } from "../src/web/VistaValidacionT1";

const EMPRESA: EmpresaLeida = { id: 3, nombre: "Comercial Ejemplo, S.A.", anioT: 2031 };

const VALIDACION: ResultadoVA9 = {
  id: "VA-9",
  cumple: false,
  aplica: true,
  filas: [
    {
      clave: "utilidadNeta",
      etiqueta: "Utilidad neta",
      calculado: 458250,
      publicado: 458250,
      diferencia: 0,
      cumple: true,
    },
    {
      clave: "flujoOperacion",
      etiqueta: "Flujo neto de operación",
      calculado: 734250,
      publicado: 700000,
      diferencia: 34250,
      cumple: false,
    },
    {
      clave: "utilidadPorAccion",
      etiqueta: "Utilidad por acción",
      calculado: 2.29,
      publicado: 2.29,
      diferencia: 0,
      cumple: true,
    },
  ],
  clavesDesconocidas: ["inventarioFinal"],
  numeroDiferencias: 2,
};

const RESULTADO = {
  empresa: EMPRESA,
  validaciones: [VALIDACION],
} as unknown as Pick<ResultadoEmpresa, "empresa" | "validaciones">;

describe("pantalla 5.8 — prueba de validación t−1", () => {
  test("resume cuántas cifras coinciden", () => {
    const salida = renderToStaticMarkup(<VistaValidacionT1 resultado={RESULTADO} />);
    expect(salida).toContain("2 de 3 cifras coinciden");
    expect(salida).toContain("2 diferencias");
  });

  test("publica cada fila con calculado, publicado, diferencia y estado", () => {
    const salida = renderToStaticMarkup(<VistaValidacionT1 resultado={RESULTADO} />);
    expect(salida).toContain("Utilidad neta");
    expect(salida).toContain("Flujo neto de operación");
    expect(salida).toContain("US$ 458,250");
    expect(salida).toContain("US$ 700,000");
    expect(salida).toContain("US$ 34,250");
    expect(salida).toContain("✓ Coincide");
    expect(salida).toContain("✗ No coincide");
  });

  test("publica la utilidad por acción con dos decimales", () => {
    const salida = renderToStaticMarkup(<VistaValidacionT1 resultado={RESULTADO} />);
    expect(salida).toContain("2.29");
  });

  test("reporta las claves publicadas desconocidas", () => {
    const salida = renderToStaticMarkup(<VistaValidacionT1 resultado={RESULTADO} />);
    expect(salida).toContain("inventarioFinal");
    expect(salida).toContain("clave desconocida");
  });

  test("sin cifras publicadas la prueba no aplica y no muestra tabla de ceros", () => {
    const noAplica = {
      ...RESULTADO,
      validaciones: [
        {
          id: "VA-9",
          cumple: true,
          aplica: false,
          filas: [],
          clavesDesconocidas: [],
          numeroDiferencias: 0,
        } satisfies ResultadoVA9,
      ],
    } as unknown as Pick<ResultadoEmpresa, "empresa" | "validaciones">;
    const salida = renderToStaticMarkup(<VistaValidacionT1 resultado={noAplica} />);
    expect(salida).toContain("no aplica");
    expect(salida).toContain("cifras publicadas");
    expect(salida).not.toContain("✓ Coincide");
  });

  test("sin resultado la vista muestra un estado vacío honesto", () => {
    const salida = renderToStaticMarkup(<VistaValidacionT1 resultado={null} />);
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
      <App estadoInicial={estado} vistaInicial="validacion" />,
    );
    expect(salida).toContain("Prueba de validación");
  });
});
