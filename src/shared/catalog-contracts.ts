import { z } from 'zod';
import { id } from './validation';

export const RUBROS = [
  'efectivo', 'valores_negociables', 'clientes', 'inventarios', 'otros_activos_corriente',
  'estimacion_incobrables', 'activo_fijo', 'depreciacion_acumulada', 'intangibles',
  'inversiones_largo_plazo', 'otros_activos', 'amortizacion_acumulada', 'proveedores',
  'gastos_acumulados', 'isr_por_pagar', 'documentos_por_pagar', 'porcion_corriente_deuda',
  'dividendos_por_pagar', 'deuda_largo_plazo', 'capital_social', 'utilidades_retenidas',
  'dividendos', 'ventas', 'ingresos_financieros', 'costo_ventas', 'gastos_operacion',
  'gasto_depreciacion', 'gasto_amortizacion', 'cargos_fijos', 'gastos_financieros',
  'perdidas_extraordinarias', 'impuestos',
] as const;

export type Rubro = typeof RUBROS[number];
export type TipoCuenta = 'A' | 'P' | 'C' | 'I' | 'K' | 'G';
export type Naturaleza = 'D' | 'A';
export const PREFIJO_CODIGO: Readonly<Record<TipoCuenta, string>> = { A:'1', P:'2', C:'3', I:'4', K:'5', G:'6' };

type Patron = { tipo: TipoCuenta; naturaleza: Naturaleza; circulante: 'corriente' | 'no_corriente' | null; contra: boolean };
type Metadata = { etiqueta: string; efecto: string; patrones: readonly Patron[] };
const pattern = (tipo: TipoCuenta, naturaleza: Naturaleza, circulante: Patron['circulante'], contra = false): Patron => ({ tipo, naturaleza, circulante, contra });
const normal = (tipo: TipoCuenta, naturaleza: Naturaleza, circulante: Patron['circulante'], etiqueta: string, efecto: string): Metadata => ({ etiqueta, efecto, patrones: [pattern(tipo, naturaleza, circulante)] });
const contra = (circulante: Patron['circulante'], etiqueta: string, efecto: string): Metadata => ({ etiqueta, efecto, patrones: [pattern('A', 'A', circulante, true)] });

export const CLASIFICACIONES: Readonly<Record<Rubro, Metadata>> = {
  efectivo: normal('A', 'D', 'corriente', 'Efectivo', 'Activo corriente'),
  valores_negociables: normal('A', 'D', 'corriente', 'Valores negociables', 'Activo corriente'),
  clientes: normal('A', 'D', 'corriente', 'Clientes', 'Activo corriente'),
  inventarios: normal('A', 'D', 'corriente', 'Inventarios', 'Activo corriente'),
  otros_activos_corriente: normal('A', 'D', 'corriente', 'Otros activos corriente', 'Activo corriente'),
  estimacion_incobrables: contra('corriente', 'Estimación de incobrables', 'Resta de clientes'),
  activo_fijo: normal('A', 'D', 'no_corriente', 'Activo fijo', 'Activo fijo'),
  depreciacion_acumulada: contra('no_corriente', 'Depreciación acumulada', 'Contra activo fijo'),
  intangibles: normal('A', 'D', 'no_corriente', 'Intangibles', 'Otros activos'),
  inversiones_largo_plazo: normal('A', 'D', 'no_corriente', 'Inversiones largo plazo', 'Otros activos'),
  otros_activos: normal('A', 'D', 'no_corriente', 'Otros activos', 'Otros activos'),
  amortizacion_acumulada: contra('no_corriente', 'Amortización acumulada', 'Contra intangible'),
  proveedores: normal('P', 'A', 'corriente', 'Proveedores', 'Pasivo corriente'),
  gastos_acumulados: normal('P', 'A', 'corriente', 'Gastos acumulados', 'Pasivo corriente'),
  isr_por_pagar: normal('P', 'A', 'corriente', 'ISR por pagar', 'Pasivo corriente'),
  documentos_por_pagar: normal('P', 'A', 'corriente', 'Documentos por pagar', 'Pasivo corriente'),
  porcion_corriente_deuda: normal('P', 'A', 'corriente', 'Porción corriente de deuda', 'Pasivo corriente'),
  dividendos_por_pagar: normal('P', 'A', 'corriente', 'Dividendos por pagar', 'Pasivo corriente'),
  deuda_largo_plazo: normal('P', 'A', 'no_corriente', 'Deuda largo plazo', 'Pasivo largo plazo'),
  capital_social: normal('C', 'A', null, 'Capital social', 'Capital'),
  utilidades_retenidas: normal('C', 'A', null, 'Utilidades retenidas', 'Capital'),
  dividendos: normal('C', 'D', null, 'Dividendos', 'Deducción de capital'),
  ventas: { etiqueta: 'Ventas', efecto: 'Ingreso o devolución; resta de ingreso en patrón contra', patrones: [pattern('I', 'A', null), pattern('I', 'D', null, true)] },
  ingresos_financieros: normal('I', 'A', null, 'Ingresos financieros', 'Ingresos'),
  costo_ventas: normal('K', 'D', null, 'Costo de ventas', 'Costo'),
  gastos_operacion: normal('G', 'D', null, 'Gastos de operación', 'Gastos'),
  gasto_depreciacion: normal('G', 'D', null, 'Gasto de depreciación', 'Gastos'),
  gasto_amortizacion: normal('G', 'D', null, 'Gasto de amortización', 'Gastos'),
  cargos_fijos: normal('G', 'D', null, 'Cargos fijos', 'Gastos'),
  gastos_financieros: normal('G', 'D', null, 'Gastos financieros', 'Gastos'),
  perdidas_extraordinarias: normal('G', 'D', null, 'Pérdidas extraordinarias', 'Gastos'),
  impuestos: normal('G', 'D', null, 'Impuestos', 'Gastos'),
};

export const codigoCuentaSchema = z.string().regex(/^[1-6][0-9A-F]{6}$/);
const tipoCuentaSchema = z.enum(['A', 'P', 'C', 'I', 'K', 'G']);
const naturalezaSchema = z.enum(['D', 'A']);
const circulanteSchema = z.enum(['corriente', 'no_corriente']).nullable();
const rubroSchema = z.enum(RUBROS).nullable();

const clasificacion = (value: { codigo: string; tipo: TipoCuenta; naturaleza: Naturaleza; circulante: Patron['circulante']; rubro: Rubro | null; contra: boolean }, ctx: z.RefinementCtx) => {
  const codeType = Object.fromEntries(Object.entries(PREFIJO_CODIGO).map(([tipo, prefix]) => [prefix, tipo])) as Record<string, TipoCuenta>;
  const prefix = value.codigo[0];
  if (prefix === undefined || codeType[prefix] !== value.tipo) ctx.addIssue({ code: 'custom', path: ['tipo'], message: 'El tipo no coincide con el prefijo del código' });
  if (value.rubro !== null && !CLASIFICACIONES[value.rubro].patrones.some(p => p.tipo === value.tipo && p.naturaleza === value.naturaleza && p.circulante === value.circulante && p.contra === value.contra)) {
    ctx.addIssue({ code: 'custom', path: ['rubro'], message: 'Clasificación incompatible con el rubro' });
  }
};

export const cuentaInSchema = z.object({
  codigo: codigoCuentaSchema,
  nombre: z.string().trim().min(1).max(150),
  tipo: tipoCuentaSchema,
  naturaleza: naturalezaSchema,
  padreId: id.nullable(),
  circulante: circulanteSchema,
  rubro: rubroSchema,
  contra: z.boolean(),
}).strict().superRefine(clasificacion);

const cambiosShape = {
  nombre: z.string().trim().min(1).max(150).optional(),
  tipo: tipoCuentaSchema.optional(),
  naturaleza: naturalezaSchema.optional(),
  circulante: circulanteSchema.optional(),
  rubro: rubroSchema.optional(),
  contra: z.boolean().optional(),
};
export const cuentaCambiosSchema = z.object(cambiosShape).strict().refine(value => Object.keys(value).length > 0, { message: 'El patch debe contener cambios' });

export type CuentaIn = z.infer<typeof cuentaInSchema>;
export type CuentaCambios = z.infer<typeof cuentaCambiosSchema>;
export type CuentaOut = CuentaIn & { id: number; imputable: boolean };
