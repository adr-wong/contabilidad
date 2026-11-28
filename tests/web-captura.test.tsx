import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { DatosEmpresaLeidos, ResultadoEmpresa } from "../src/api/consultas";
import { CapturaDatos } from "../src/web/CapturaDatos";

const raw = {
  empresa: { id: 7, nombre: "Empresa de prueba", anioT: 2032 }, cuentas: [{ id: 12, empresaId: 7, nombre: "Cuenta visible", rubro: "efectivo", debeT: 50, haberT: 0, saldoT1: 40, saldoT2: 30 }],
  productos: [{ id: 22, empresaId: 7, nombre: "Producto visible", unidadesT: 2, precioT: 5 }],
  parametros: { tasaIsr: .3, diasAnio: 360, accionesT: 10, accionesT1: 8, valorNominal: 1, precioMercado: null, umbralAmarillo: .05, cifrasPublicadasT1: { utilidadNeta: 12 } },
  industria: [{ id: 1, empresaId: 7, indicador: "roa", valor: .1 }],
} as unknown as DatosEmpresaLeidos;
const resultado = {
  empresa: raw.empresa,
  validaciones: [{ id: "VA-1", cumple: false, totalDebe: 50, totalHaber: 0, diferencia: 50 }],
  indicadores: { d: { hayProductos: true, productos: [{ nombre: "Producto visible", unidades: 2, precio: 5, ventas: 10, participacion: 1 }], totalVentas: 10, ventasBrutas: 10, diferencia: 0 } },
} as unknown as ResultadoEmpresa;

describe("composición de captura 5.1", () => {
  test("SSR presenta E1–E7, panel backend y total VA-1 sin cálculos de UI", () => {
    const html = renderToStaticMarkup(<CapturaDatos empresaId={7} datos={raw} resultado={resultado} ocupado={false} desactualizada={false} error="" onReintentar={() => {}}
      onEmpresa={async () => {}} onParametros={async () => {}} onCrearCuenta={async () => {}} onActualizarCuenta={async () => {}} onEliminarCuenta={async () => {}}
      onCrearProducto={async () => {}} onActualizarProducto={async () => {}} onEliminarProducto={async () => {}} onIndustria={async () => {}} onPublicados={async () => {}} />);
    for (const texto of ["Datos de la empresa y parámetros", "Nombre de la empresa", "Tasa de ISR", "Cuenta visible", "Producto visible", "roa", "Utilidad neta", "Validaciones", "Validación 1 · Cuadre de la balanza", "Diferencia: US$ 50.00", "US$ 10"]) expect(html).toContain(texto);
    // La sigla interna de la validación no se muestra en pantalla.
    expect(html).not.toContain("VA-");
  });
});
