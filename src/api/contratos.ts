/**
 * Contratos Zod de la API (Fase 4).
 *
 * Validan las entradas de captura/edición de la empresa (SPECS/01 §2, E1–E7)
 * antes de tocar la base de datos. Los objetos son estrictos: `id` y
 * `empresaId` los asigna la persistencia, nunca el cliente, y cualquier
 * propiedad desconocida se rechaza para no perder datos en silencio.
 *
 * Las validaciones contables (VA-1…VA-9) NO viven aquí: son alertas no
 * bloqueantes del motor. Por eso este contrato acepta un rubro vacío o ajeno
 * al catálogo (VA-7 lo reporta) y acepta cuentas descuadradas (VA-1/VA-2).
 */

import { z } from "zod";
import type { CodigoRazon } from "../domain/razones";

/** Los 13 códigos reales del catálogo de razones (SPECS/03 §1). */
const CODIGOS_RAZON = [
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
] as const satisfies readonly [CodigoRazon, ...CodigoRazon[]];

/** Nombre obligatorio, sin espacios exteriores y con al menos un carácter. */
const nombreSchema = z.string().trim().min(1, "El nombre es obligatorio");

/** Importe finito (ni NaN ni ±Infinity) y no negativo. */
const importeSchema = z.number().finite().nonnegative();

/** Fracción entre 0 y 1 inclusive. */
const fraccionSchema = z.number().finite().min(0).max(1);

/** E1 · Datos de la empresa. */
export const empresaSchema = z.strictObject({
  nombre: nombreSchema,
  anioT: z.number().int().min(3).max(9999),
});

/** E2 · Una fila de la tabla de cuentas. */
export const cuentaSchema = z.strictObject({
  nombre: nombreSchema,
  /**
   * Rubro del catálogo fijo o `null`. Se acepta también una cadena vacía o un
   * código desconocido: VA-7 los reporta como "cuenta sin clasificar" sin
   * bloquear el resto de los cálculos.
   */
  rubro: z.string().nullable(),
  debeT: importeSchema.default(0),
  haberT: importeSchema.default(0),
  saldoT1: importeSchema.default(0),
  saldoT2: importeSchema.default(0),
});

/** E4 · Ventas de un producto en el año t. */
export const productoSchema = z.strictObject({
  nombre: nombreSchema,
  unidadesT: importeSchema.default(0),
  precioT: importeSchema.default(0),
});

/**
 * E3 + E6 + E7 · Parámetros de la empresa.
 *
 * Todos los campos son opcionales y valen `null` cuando no se capturan (empresa
 * nueva): no se inventan tasas, días, acciones ni cifras publicadas.
 */
export const parametrosSchema = z.strictObject({
  tasaIsr: fraccionSchema.nullable().default(null),
  diasAnio: z.number().finite().positive().nullable().default(null),
  accionesT: importeSchema.nullable().default(null),
  accionesT1: importeSchema.nullable().default(null),
  valorNominal: importeSchema.nullable().default(null),
  precioMercado: importeSchema.nullable().default(null),
  umbralAmarillo: fraccionSchema.nullable().default(null),
  cifrasPublicadasT1: z
    .record(z.string(), z.number().finite())
    .nullable()
    .default(null),
});

/** E5 · Un promedio de industria; `valor` nulo = sin referencia. */
export const industriaSchema = z.strictObject({
  indicador: z.enum(CODIGOS_RAZON),
  valor: z.number().finite().nullable(),
});

/** Contrato completo de captura de una empresa (E1–E7). */
export const datosEmpresaSchema = z
  .strictObject({
    empresa: empresaSchema,
    cuentas: z.array(cuentaSchema),
    productos: z.array(productoSchema),
    parametros: parametrosSchema,
    industria: z.array(industriaSchema),
  })
  .superRefine((datos, ctx) => {
    const vistos = new Set<string>();
    datos.industria.forEach((fila, indice) => {
      if (vistos.has(fila.indicador)) {
        ctx.addIssue({
          code: "custom",
          message: `Indicador de industria duplicado: ${fila.indicador}`,
          path: ["industria", indice, "indicador"],
        });
      }
      vistos.add(fila.indicador);
    });
  });

export type EmpresaInput = z.infer<typeof empresaSchema>;
export type CuentaInput = z.infer<typeof cuentaSchema>;
export type ProductoInput = z.infer<typeof productoSchema>;
export type ParametrosInput = z.infer<typeof parametrosSchema>;
export type IndustriaInput = z.infer<typeof industriaSchema>;
export type DatosEmpresaInput = z.infer<typeof datosEmpresaSchema>;
