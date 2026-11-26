import { and, eq } from 'drizzle-orm';
import type { openDatabase } from './database';
import { altamiraMapeo, catalogoCuentas, empresa } from './schema';
import { PREFIJO_CODIGO } from '../shared/catalog-contracts';

type Database = ReturnType<typeof openDatabase>;
type Clasificacion = { rubro: string; tipo: 'A' | 'P' | 'C' | 'I' | 'K' | 'G'; naturaleza: 'D' | 'A'; circulante: 'corriente' | 'no_corriente' | null; contra?: boolean };
type Fila2025 = { detalle: string; clasificacion: Clasificacion };

const clasificaciones: Record<string, Clasificacion> = {
  intangible:{rubro:'intangibles',tipo:'A',naturaleza:'D',circulante:'no_corriente'}, amortizacionAc:{rubro:'amortizacion_acumulada',tipo:'A',naturaleza:'A',circulante:'no_corriente',contra:true},
  cargos:{rubro:'cargos_fijos',tipo:'G',naturaleza:'D',circulante:null}, deudaLP:{rubro:'deuda_largo_plazo',tipo:'P',naturaleza:'A',circulante:'no_corriente'}, efectivo:{rubro:'efectivo',tipo:'A',naturaleza:'D',circulante:'corriente'}, capital:{rubro:'capital_social',tipo:'C',naturaleza:'A',circulante:null}, costo:{rubro:'costo_ventas',tipo:'K',naturaleza:'D',circulante:null}, clientes:{rubro:'clientes',tipo:'A',naturaleza:'D',circulante:'corriente'}, proveedores:{rubro:'proveedores',tipo:'P',naturaleza:'A',circulante:'corriente'}, depreciacionAc:{rubro:'depreciacion_acumulada',tipo:'A',naturaleza:'A',circulante:'no_corriente',contra:true}, ventasContra:{rubro:'ventas',tipo:'I',naturaleza:'D',circulante:null,contra:true}, dividendos:{rubro:'dividendos',tipo:'C',naturaleza:'D',circulante:null}, divPagar:{rubro:'dividendos_por_pagar',tipo:'P',naturaleza:'A',circulante:'corriente'}, docsCP:{rubro:'documentos_por_pagar',tipo:'P',naturaleza:'A',circulante:'corriente'}, fijo:{rubro:'activo_fijo',tipo:'A',naturaleza:'D',circulante:'no_corriente'}, estimacion:{rubro:'estimacion_incobrables',tipo:'A',naturaleza:'A',circulante:'corriente',contra:true}, operacion:{rubro:'gastos_operacion',tipo:'G',naturaleza:'D',circulante:null}, amortizacionG:{rubro:'gasto_amortizacion',tipo:'G',naturaleza:'D',circulante:null}, depreciacionG:{rubro:'gasto_depreciacion',tipo:'G',naturaleza:'D',circulante:null}, acumulados:{rubro:'gastos_acumulados',tipo:'P',naturaleza:'A',circulante:'corriente'}, anticipos:{rubro:'otros_activos_corriente',tipo:'A',naturaleza:'D',circulante:'corriente'}, intereses:{rubro:'gastos_financieros',tipo:'G',naturaleza:'D',circulante:null}, impuestos:{rubro:'impuestos',tipo:'G',naturaleza:'D',circulante:null}, isrPagar:{rubro:'isr_por_pagar',tipo:'P',naturaleza:'A',circulante:'corriente'}, ingresosFin:{rubro:'ingresos_financieros',tipo:'I',naturaleza:'A',circulante:null}, inventario:{rubro:'inventarios',tipo:'A',naturaleza:'D',circulante:'corriente'}, inversiones:{rubro:'inversiones_largo_plazo',tipo:'A',naturaleza:'D',circulante:'no_corriente'}, perdidas:{rubro:'perdidas_extraordinarias',tipo:'G',naturaleza:'D',circulante:null}, porcionDeuda:{rubro:'porcion_corriente_deuda',tipo:'P',naturaleza:'A',circulante:'corriente'}, retenidas:{rubro:'utilidades_retenidas',tipo:'C',naturaleza:'A',circulante:null}, valores:{rubro:'valores_negociables',tipo:'A',naturaleza:'D',circulante:'corriente'}, ventas:{rubro:'ventas',tipo:'I',naturaleza:'A',circulante:null},
};
const f = (detalle: string, c: string): Fila2025 => ({ detalle, clasificacion: clasificaciones[c]! });

const filas2025: Fila2025[] = [
  f('Activos intangibles (software y licencias)','intangible'),f('Amortización acumulada de intangibles','amortizacionAc'),f('Arrendamientos','cargos'),f('Bonos por pagar','deudaLP'),f('Caja y bancos','efectivo'),f('Capital común','capital'),f('Capital pagado en exceso del valor nominal','capital'),f('Costo de materiales','costo'),f('Costos indirectos de fabricación','costo'),f('Cuentas por cobrar comerciales','clientes'),f('Cuentas por pagar a proveedores','proveedores'),f('Depreciación acumulada','depreciacionAc'),f('Devoluciones y descuentos sobre ventas','ventasContra'),f('Dividendos decretados','dividendos'),f('Dividendos por pagar','divPagar'),f('Documentos por pagar (préstamo bancario a corto plazo)','docsCP'),f('Edificios','fijo'),f('Equipo de transporte','fijo'),f('Estimación para cuentas incobrables','estimacion'),f('Fletes y distribución','operacion'),f('Gasto por amortización de intangibles','amortizacionG'),f('Gasto por depreciación','depreciacionG'),f('Gastos acumulados por pagar','acumulados'),f('Gastos pagados por anticipado','anticipos'),f('Gastos por intereses','intereses'),f('Honorarios profesionales','operacion'),f('Impuesto sobre la renta del periodo','impuestos'),f('Impuesto sobre la renta por pagar','isrPagar'),f('Ingresos financieros','ingresosFin'),f('Inventario de materia prima','inventario'),f('Inventario de productos en proceso','inventario'),f('Inventario de productos terminados','inventario'),f('Inversiones a largo plazo','inversiones'),f('Mano de obra directa','costo'),f('Mantenimiento','operacion'),f('Maquinaria y equipo','fijo'),f('Mobiliario y equipo de oficina','fijo'),f('Otros gastos generales','operacion'),f('Pérdidas extraordinarias','perdidas'),f('Porción corriente de la deuda a largo plazo','porcionDeuda'),f('Préstamo bancario a largo plazo','deudaLP'),f('Publicidad y mercadeo','operacion'),f('Seguros','operacion'),f('Servicios públicos','operacion'),f('Sueldos administrativos','operacion'),f('Sueldos y comisiones de ventas','operacion'),f('Terrenos','fijo'),f('Utilidades retenidas (saldo al 1 de enero de 2025, antes del cierre)','retenidas'),f('Valores negociables','valores'),f('Ventas brutas','ventas'),
];

// 2024 incluye 28 renglones de balance, dividendos declarados y 21 de resultados.
// Las 34 filas restantes que muestran oráculos/calculados no forman parte del mapeo.
const filas2024: Array<[string, number]> = [
  ['Caja y bancos',5],['Valores negociables',49],['Cuentas por cobrar comerciales',10],['Estimación para cuentas incobrables',19],['Inventario de materia prima',30],['Inventario de productos en proceso',31],['Inventario de productos terminados',32],['Gastos pagados por anticipado',24],['Terrenos',47],['Edificios',17],['Maquinaria y equipo',36],['Equipo de transporte',18],['Mobiliario y equipo de oficina',37],['Depreciación acumulada',12],['Activos intangibles (software y licencias)',1],['Amortización acumulada de intangibles',2],['Inversiones a largo plazo',33],['Cuentas por pagar a proveedores',11],['Documentos por pagar (préstamo bancario a corto plazo)',16],['Gastos acumulados por pagar',23],['Impuesto sobre la renta por pagar',28],['Porción corriente de la deuda a largo plazo',40],['Dividendos por pagar',15],['Préstamo bancario a largo plazo',41],['Bonos por pagar',4],['Capital común',6],['Capital pagado en exceso del valor nominal',7],['Utilidades retenidas (saldo inicial antes del cierre)',48],['Dividendos declarados',14],['Ventas brutas',50],['Devoluciones y descuentos sobre ventas',13],['Costo de materiales',8],['Mano de obra directa',34],['Costos indirectos de fabricación',9],['Sueldos administrativos',45],['Sueldos y comisiones de ventas',46],['Publicidad y mercadeo',42],['Arrendamientos',3],['Servicios públicos',44],['Seguros',43],['Mantenimiento',35],['Honorarios profesionales',26],['Fletes y distribución',20],['Otros gastos generales',38],['Depreciación',22],['Amortización de intangibles',21],['Ingresos financieros',29],['Gastos por intereses',25],['Pérdidas extraordinarias',39],['Impuesto sobre la renta del periodo',27],
];

function codigoPorFila(filas: Fila2025[]): string[] {
  const contadores: Record<string, number> = { '1':0,'2':0,'3':0,'4':0,'5':0,'6':0 };
  return filas.map(({ clasificacion }) => {
    const p = PREFIJO_CODIGO[clasificacion.tipo];
    contadores[p] = contadores[p]! + 1;
    return `${p}${contadores[p]!.toString(16).toUpperCase().padStart(6,'0')}`;
  });
}

export function seedAltamira(db: Database): void {
  const result = db.transaction(() => {
    if (!db.orm.select({ id:empresa.id }).from(empresa).where(eq(empresa.id,1)).get()) throw new Error('Configure la empresa antes de cargar el catálogo Altamira');
    const codes = codigoPorFila(filas2025);
    const existentes = db.orm.select().from(altamiraMapeo).where(eq(altamiraMapeo.empresaId,1)).all();
    if (existentes.length) {
      if (existentes.length !== 100) throw new Error('Seed Altamira parcial; no se sobrescribieron datos existentes');
      const esperadas = [
        ...filas2025.map((fila, i) => ({ ejercicio:2025, filaFuente:`2025:${String(i + 1).padStart(2,'0')}`, detalle:fila.detalle, cuentaNumero:i + 1 })),
        ...filas2024.map(([detalle, cuentaNumero], i) => ({ ejercicio:2024, filaFuente:`2024:${String(i + 1).padStart(3,'0')}`, detalle, cuentaNumero })),
      ];
      for (const expected of esperadas) {
        const mapping = existentes.find(x => x.ejercicio === expected.ejercicio && x.filaFuente === expected.filaFuente && x.detalleFuente === expected.detalle);
        const cuenta = mapping && db.orm.select().from(catalogoCuentas).where(and(eq(catalogoCuentas.empresaId,1),eq(catalogoCuentas.id,mapping.cuentaId))).get();
        if (!mapping || !cuenta || cuenta.codigo !== codes[expected.cuentaNumero - 1]) throw new Error('Seed Altamira existente incompatible');
      }
      return;
    }
    const cuentaIds: number[] = [];
    filas2025.forEach(({ detalle, clasificacion }, index) => {
      const cuenta = db.orm.insert(catalogoCuentas).values({ empresaId:1,codigo:codes[index]!,nombre:detalle,tipo:clasificacion.tipo,naturaleza:clasificacion.naturaleza,padreId:null,circulante:clasificacion.circulante,rubro:clasificacion.rubro,contra:Number(clasificacion.contra ?? false) }).returning({ id:catalogoCuentas.id }).get();
      cuentaIds.push(cuenta.id);
    });
    for (const [i, fila] of filas2025.entries()) db.orm.insert(altamiraMapeo).values({ empresaId:1,ejercicio:2025,filaFuente:`2025:${String(i + 1).padStart(2,'0')}`,cuentaId:cuentaIds[i]!,detalleFuente:fila.detalle }).run();
    for (const [i, [detalle, cuentaNumero]] of filas2024.entries()) db.orm.insert(altamiraMapeo).values({ empresaId:1,ejercicio:2024,filaFuente:`2024:${String(i + 1).padStart(3,'0')}`,cuentaId:cuentaIds[cuentaNumero - 1]!,detalleFuente:detalle }).run();
  });
  if (!result.ok) {
    // Keep the seed's public throwing behavior while using the DB transaction wrapper.
    if (result.error.codigo === 'ERROR_INTERNO') throw new Error(result.error.mensaje);
    throw new Error(result.error.mensaje);
  }
}
