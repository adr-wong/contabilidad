export type CuentaFixture = {
  nombre: string;
  rubro: string;
  debeT: number;
  haberT: number;
  saldoT1: number;
  saldoT2: number;
};

export type ProductoFixture = { nombre: string; unidadesT: number; precioT: number };
export type IndustriaFixture = { indicador: string; valor: number | null };
export type CasoFixture = {
  empresa: { nombre: string; anioT: number };
  cuentas: CuentaFixture[];
  productos: ProductoFixture[];
  parametros: {
    tasaIsr: number;
    diasAnio: number;
    accionesT: number;
    accionesT1: number;
    valorNominal: number | null;
    precioMercado: number | null;
    umbralAmarillo: number;
    /** Cifras publicadas del año t−1 (entrada opcional E7) para la prueba VA-9. */
    cifrasPublicadasT1?: Record<string, number> | null;
  };
  industria: IndustriaFixture[];
};

export const altamiraFixture: CasoFixture = {
  empresa: { nombre: "Industrias Plásticas Altamira, S.A.", anioT: 2025 },
  cuentas: [
    ["Activos intangibles (software y licencias)","OA-INTANG",410000,0,350000,320000],
    ["Amortización acumulada de intangibles","OA-AMORTACUM",0,194000,150000,110000],
    ["Arrendamientos","ER-ARREND",156000,0,144000,0],
    ["Bonos por pagar","PLP-DEUDA",0,800000,800000,800000],
    ["Caja y bancos","AC-CAJA",337750,0,437250,310000],
    ["Capital común","CAP-SOCIAL",0,1000000,1000000,1000000],
    ["Capital pagado en exceso del valor nominal","CAP-SOCIAL",0,400000,400000,400000],
    ["Costo de materiales","ER-COSTO",3910000,0,3430000,0],
    ["Costos indirectos de fabricación","ER-COSTO",946000,0,857000,0],
    ["Cuentas por cobrar comerciales","AC-CXC",1335000,0,1060000,980000],
    ["Cuentas por pagar a proveedores","PC-CXP",0,780000,655000,610000],
    ["Depreciación acumulada","AF-DEPACUM",0,2662000,2280000,1950000],
    ["Devoluciones y descuentos sobre ventas","ER-DEVOL",229000,0,175000,0],
    ["Dividendos decretados","CAP-DIVDEC",83000,0,183000,0],
    ["Dividendos por pagar","PC-DIVPAGAR",0,40000,46000,40000],
    ["Documentos por pagar (préstamo bancario a corto plazo)","PC-DOCS",0,520000,350000,300000],
    ["Edificios","AF-BRUTO",1800000,0,1800000,1800000],
    ["Equipo de transporte","AF-BRUTO",600000,0,480000,420000],
    ["Estimación para cuentas incobrables","AC-ESTIM",0,40000,32000,29000],
    ["Fletes y distribución","ER-GOP",248000,0,215000,0],
    ["Gasto por amortización de intangibles","ER-AMORT",44000,0,40000,0],
    ["Gasto por depreciación","ER-DEP",382000,0,330000,0],
    ["Gastos acumulados por pagar","PC-GASTACUM",0,214000,198000,185000],
    ["Gastos pagados por anticipado","AC-OTROS",72000,0,65000,60000],
    ["Gastos por intereses","ER-INTERES",214000,0,165000,0],
    ["Honorarios profesionales","ER-GOP",61000,0,52000,0],
    ["Impuesto sobre la renta del periodo","ER-ISR",69500,0,152750,0],
    ["Impuesto sobre la renta por pagar","PC-ISR",0,88000,110000,95000],
    ["Ingresos financieros","ER-INGFIN",0,12000,18000,0],
    ["Inventario de materia prima","AC-INV",540000,0,445000,410000],
    ["Inventario de productos en proceso","AC-INV",165000,0,150000,140000],
    ["Inventario de productos terminados","AC-INV",735000,0,560000,520000],
    ["Inversiones a largo plazo","OA-INVLP",250000,0,250000,250000],
    ["Mano de obra directa","ER-COSTO",1415000,0,1286000,0],
    ["Mantenimiento","ER-GOP",104000,0,86000,0],
    ["Maquinaria y equipo","AF-BRUTO",3480000,0,2850000,2600000],
    ["Mobiliario y equipo de oficina","AF-BRUTO",255000,0,230000,210000],
    ["Otros gastos generales","ER-GOP",57000,0,48000,0],
    ["Pérdidas extraordinarias","ER-NOOP",38000,0,25000,0],
    ["Porción corriente de la deuda a largo plazo","PC-PORCLP",0,250000,200000,200000],
    ["Préstamo bancario a largo plazo","PLP-DEUDA",0,1600000,1250000,1400000],
    ["Publicidad y mercadeo","ER-GOP",215000,0,172000,0],
    ["Seguros","ER-GOP",70000,0,64000,0],
    ["Servicios públicos","ER-GOP",131000,0,118000,0],
    ["Sueldos administrativos","ER-GOP",566000,0,520000,0],
    ["Sueldos y comisiones de ventas","ER-GOP",488000,0,430000,0],
    ["Terrenos","AF-BRUTO",650000,0,650000,650000],
    ["Utilidades retenidas","CAP-UR",0,1976250,1976250,1701000],
    ["Valores negociables","AC-VALNEG",60000,0,120000,150000],
    ["Ventas brutas","ER-VENTAS",0,9540000,8750000,0],
  ].map(([nombre, rubro, debeT, haberT, saldoT1, saldoT2]) => ({ nombre: nombre as string, rubro: rubro as string, debeT: debeT as number, haberT: haberT as number, saldoT1: saldoT1 as number, saldoT2: saldoT2 as number })),
  productos: [
    { nombre: "Garrafones 5 gal", unidadesT: 1160000, precioT: 4.5 },
    { nombre: "Cubetas industriales", unidadesT: 480000, precioT: 9 },
  ],
  parametros: {
    tasaIsr: 0.25,
    diasAnio: 360,
    accionesT: 200000,
    accionesT1: 200000,
    valorNominal: 5,
    precioMercado: null,
    umbralAmarillo: 0.1,
    // Cifras publicadas del año t−1 (2024) de la prueba de validación oficial
    // (SPECS/07 §2 V-2024 y SPECS/01 §4 VA-9): documentadas, no inventadas.
    cifrasPublicadasT1: {
      utilidadNeta: 458_250,
      utilidadPorAccion: 2.29,
      flujoOperacion: 734_250,
      flujoInversion: -330_000,
      flujoFinanciamiento: -277_000,
      variacionNetaEfectivo: 127_250,
      flujoEfectivoLibre: 227_250,
      totalActivos: 6_985_250,
    },
  },
  industria: [
    { indicador: "margenUtilidad", valor: 0.045 }, { indicador: "roa", valor: 0.055 },
    { indicador: "roe", valor: 0.115 }, { indicador: "rotacionCxc", valor: 8 },
    { indicador: "periodoPromedioCobranza", valor: 45 }, { indicador: "rotacionInventario", valor: 7 },
    { indicador: "rotacionActivosFijos", valor: 2.4 }, { indicador: "rotacionActivosTotales", valor: 1.25 },
    { indicador: "razonCirculante", valor: 1.9 }, { indicador: "razonRapida", valor: 1.1 },
    { indicador: "deudasActivos", valor: 0.5 }, { indicador: "interesGanado", valor: 4.5 },
    { indicador: "coberturaCargosFijos", valor: 3 },
  ],
};

export const genericFixture: CasoFixture = {
  empresa: { nombre: "Comercial Ejemplo, S.A.", anioT: 2025 },
  cuentas: [
    ["Ventas","ER-VENTAS",0,4200000,3800000,0], ["Rebajas sobre ventas","ER-DEVOL",84000,0,60000,0],
    ["Costo de mercancías vendidas","ER-COSTO",2730000,0,2394000,0], ["Sueldos","ER-GOP",520000,0,480000,0],
    ["Alquiler de local","ER-ARREND",180000,0,180000,0], ["Gastos generales","ER-GOP",210000,0,190000,0],
    ["Depreciación del periodo","ER-DEP",95000,0,85000,0], ["Intereses bancarios","ER-INTERES",72000,0,40000,0],
    ["Otros ingresos","ER-INGFIN",0,9000,6000,0], ["Bancos","AC-CAJA",870500,0,612900,512000],
    ["Clientes","AC-CXC",610000,0,470000,430000], ["Provisión de incobrables","AC-ESTIM",0,18000,14000,12000],
    ["Mercancías","AC-INV",640000,0,520000,500000], ["Seguros prepagados","AC-OTROS",24000,0,20000,18000],
    ["Mobiliario y equipo","AF-BRUTO",620000,0,520000,480000], ["Vehículos","AF-BRUTO",300000,0,300000,180000],
    ["Depreciación acumulada","AF-DEPACUM",0,415000,320000,235000], ["Proveedores","PC-CXP",0,455000,380000,350000],
    ["Sueldos por pagar","PC-GASTACUM",0,38000,35000,33000], ["Impuesto por pagar","PC-ISR",0,30000,25000,20000],
    ["Anticipos de clientes","PC-OTROS",0,22000,15000,0], ["Préstamo bancario corto plazo","PC-DOCS",0,250000,100000,100000],
    ["Préstamo hipotecario","PLP-DEUDA",0,400000,300000,350000], ["Capital social","CAP-SOCIAL",0,600000,600000,600000],
    ["Dividendos decretados","CAP-DIVDEC",40000,0,30000,0], ["Utilidades retenidas","CAP-UR",0,653900,653900,420000],
    ["ISR del ejercicio","ER-ISR",95400,0,113100,0],
  ].map(([nombre, rubro, debeT, haberT, saldoT1, saldoT2]) => ({ nombre: nombre as string, rubro: rubro as string, debeT: debeT as number, haberT: haberT as number, saldoT1: saldoT1 as number, saldoT2: saldoT2 as number })),
  productos: [
    { nombre: "Línea A", unidadesT: 12000, precioT: 150 },
    { nombre: "Línea B", unidadesT: 8000, precioT: 180 },
    { nombre: "Línea C", unidadesT: 15000, precioT: 64 },
  ],
  parametros: { tasaIsr: 0.3, diasAnio: 360, accionesT: 60000, accionesT1: 60000, valorNominal: null, precioMercado: null, umbralAmarillo: 0.1 },
  industria: [
    { indicador: "margenUtilidad", valor: 0.05 }, { indicador: "roa", valor: null },
    { indicador: "roe", valor: 0.15 }, { indicador: "rotacionCxc", valor: 8 },
    { indicador: "periodoPromedioCobranza", valor: 45 }, { indicador: "rotacionInventario", valor: 5 },
    { indicador: "rotacionActivosFijos", valor: null }, { indicador: "rotacionActivosTotales", valor: 1.8 },
    { indicador: "razonCirculante", valor: 1.5 }, { indicador: "razonRapida", valor: 0.8 },
    { indicador: "deudasActivos", valor: 0.55 }, { indicador: "interesGanado", valor: 5 },
    { indicador: "coberturaCargosFijos", valor: 2 },
  ],
};
