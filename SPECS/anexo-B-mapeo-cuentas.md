# Anexo B — Juego de datos Altamira: las 50 cuentas con su rubro

Este es el **juego de datos precargado** del aplicativo. Cada cuenta del enunciado lleva un rubro del catálogo del spec 01 §3; el aplicativo no reconoce ninguna cuenta por su nombre ni por su número. El orden es el alfabético de la balanza del enunciado.

Saldos t−1 (2024) y t−2 (2023) en positivo según la naturaleza del rubro; cuentas de resultados sin saldo t−2. Utilidades retenidas: en 2025 es el saldo inicial (antes del cierre); en 2024 y 2023, el saldo final. Dividendos decretados 2024 (183,000) viene del estado de resultados 2024 del enunciado.

| N.º | Cuenta | Rubro | Debe 2025 | Haber 2025 | Saldo 2024 | Saldo 2023 | Uso |
|:--:|:--|:--|--:|--:|--:|--:|:--|
| 1 | Activos intangibles (software y licencias) | `OA-INTANG` | 410,000 |  | 350,000 | 320,000 | Otros activos; inversión |
| 2 | Amortización acumulada de intangibles | `OA-AMORTACUM` |  | 194,000 | 150,000 | 110,000 | Resta de intangibles |
| 3 | Arrendamientos | `ER-ARREND` | 156,000 |  | 144,000 |  | Gasto de operación y cargo fijo |
| 4 | Bonos por pagar | `PLP-DEUDA` |  | 800,000 | 800,000 | 800,000 | Pasivo LP; financiamiento |
| 5 | Caja y bancos | `AC-CAJA` | 337,750 |  | 437,250 | 310,000 | Conciliación del flujo |
| 6 | Capital común | `CAP-SOCIAL` |  | 1,000,000 | 1,000,000 | 1,000,000 | Capital |
| 7 | Capital pagado en exceso del valor nominal | `CAP-SOCIAL` |  | 400,000 | 400,000 | 400,000 | Capital |
| 8 | Costo de materiales | `ER-COSTO` | 3,910,000 |  | 3,430,000 |  | Costo de ventas |
| 9 | Costos indirectos de fabricación | `ER-COSTO` | 946,000 |  | 857,000 |  | Costo de ventas |
| 10 | Cuentas por cobrar comerciales | `AC-CXC` | 1,335,000 |  | 1,060,000 | 980,000 | Se presenta neta |
| 11 | Cuentas por pagar a proveedores | `PC-CXP` |  | 780,000 | 655,000 | 610,000 | Pasivo circulante; operación |
| 12 | Depreciación acumulada | `AF-DEPACUM` |  | 2,662,000 | 2,280,000 | 1,950,000 | Resta de activos fijos |
| 13 | Devoluciones y descuentos sobre ventas | `ER-DEVOL` | 229,000 |  | 175,000 |  | Resta de ventas |
| 14 | Dividendos decretados | `CAP-DIVDEC` | 83,000 |  | 183,000 |  | Cierre; no va al balance |
| 15 | Dividendos por pagar | `PC-DIVPAGAR` |  | 40,000 | 46,000 | 40,000 | Dividendos pagados |
| 16 | Documentos por pagar (préstamo bancario a corto plazo) | `PC-DOCS` |  | 520,000 | 350,000 | 300,000 | Financiamiento |
| 17 | Edificios | `AF-BRUTO` | 1,800,000 |  | 1,800,000 | 1,800,000 | Activos fijos; capex |
| 18 | Equipo de transporte | `AF-BRUTO` | 600,000 |  | 480,000 | 420,000 | Activos fijos; capex |
| 19 | Estimación para cuentas incobrables | `AC-ESTIM` |  | 40,000 | 32,000 | 29,000 | Resta de CxC |
| 20 | Fletes y distribución | `ER-GOP` | 248,000 |  | 215,000 |  | Gasto de operación |
| 21 | Gasto por amortización de intangibles | `ER-AMORT` | 44,000 |  | 40,000 |  | No efectivo; se suma en el flujo |
| 22 | Gasto por depreciación | `ER-DEP` | 382,000 |  | 330,000 |  | No efectivo; se suma en el flujo |
| 23 | Gastos acumulados por pagar | `PC-GASTACUM` |  | 214,000 | 198,000 | 185,000 | Pasivo circulante; operación |
| 24 | Gastos pagados por anticipado | `AC-OTROS` | 72,000 |  | 65,000 | 60,000 | Activo circulante; operación |
| 25 | Gastos por intereses | `ER-INTERES` | 214,000 |  | 165,000 |  | Debajo de UAII |
| 26 | Honorarios profesionales | `ER-GOP` | 61,000 |  | 52,000 |  | Gasto de operación |
| 27 | Impuesto sobre la renta del periodo | `ER-ISR` | 69,500 |  | 152,750 |  | Control VA-5 |
| 28 | Impuesto sobre la renta por pagar | `PC-ISR` |  | 88,000 | 110,000 | 95,000 | Pasivo circulante; ajuste S2 |
| 29 | Ingresos financieros | `ER-INGFIN` |  | 12,000 | 18,000 |  | Debajo de UAII |
| 30 | Inventario de materia prima | `AC-INV` | 540,000 |  | 445,000 | 410,000 | Inventarios |
| 31 | Inventario de productos en proceso | `AC-INV` | 165,000 |  | 150,000 | 140,000 | Inventarios |
| 32 | Inventario de productos terminados | `AC-INV` | 735,000 |  | 560,000 | 520,000 | Inventarios |
| 33 | Inversiones a largo plazo | `OA-INVLP` | 250,000 |  | 250,000 | 250,000 | Otros activos; inversión |
| 34 | Mano de obra directa | `ER-COSTO` | 1,415,000 |  | 1,286,000 |  | Costo de ventas |
| 35 | Mantenimiento | `ER-GOP` | 104,000 |  | 86,000 |  | Gasto de operación |
| 36 | Maquinaria y equipo | `AF-BRUTO` | 3,480,000 |  | 2,850,000 | 2,600,000 | Activos fijos; capex |
| 37 | Mobiliario y equipo de oficina | `AF-BRUTO` | 255,000 |  | 230,000 | 210,000 | Activos fijos; capex |
| 38 | Otros gastos generales | `ER-GOP` | 57,000 |  | 48,000 |  | Gasto de operación |
| 39 | Pérdidas extraordinarias | `ER-NOOP` | 38,000 |  | 25,000 |  | Debajo de UAII |
| 40 | Porción corriente de la deuda a largo plazo | `PC-PORCLP` |  | 250,000 | 200,000 | 200,000 | Se suma a deuda LP en el flujo |
| 41 | Préstamo bancario a largo plazo | `PLP-DEUDA` |  | 1,600,000 | 1,250,000 | 1,400,000 | Pasivo LP; financiamiento |
| 42 | Publicidad y mercadeo | `ER-GOP` | 215,000 |  | 172,000 |  | Gasto de operación |
| 43 | Seguros | `ER-GOP` | 70,000 |  | 64,000 |  | Gasto de operación |
| 44 | Servicios públicos | `ER-GOP` | 131,000 |  | 118,000 |  | Gasto de operación |
| 45 | Sueldos administrativos | `ER-GOP` | 566,000 |  | 520,000 |  | Gasto de operación |
| 46 | Sueldos y comisiones de ventas | `ER-GOP` | 488,000 |  | 430,000 |  | Gasto de operación |
| 47 | Terrenos | `AF-BRUTO` | 650,000 |  | 650,000 | 650,000 | Activos fijos; capex |
| 48 | Utilidades retenidas | `CAP-UR` |  | 1,976,250 | 1,976,250 | 1,701,000 | Saldo inicial en t; final en t−1 y t−2 |
| 49 | Valores negociables | `AC-VALNEG` | 60,000 |  | 120,000 | 150,000 | Inversión en el flujo |
| 50 | Ventas brutas | `ER-VENTAS` |  | 9,540,000 | 8,750,000 |  | Ingreso; conciliación con productos |

**Totales 2025:** Σ debe = 20,116,250 · Σ haber = 20,116,250.  Conteo por estado: ER = 21, BG = 28, CIERRE = 1.

Rubros del catálogo que Altamira **no usa**: `OA-OTROS`, `PC-OTROS` y `PLP-OTROS` (suman 0). `AC-OTROS` solo tiene los gastos pagados por anticipado. Los bonos y el préstamo LP comparten `PLP-DEUDA` (se muestran en líneas separadas porque son cuentas distintas).

Ventas por producto 2025: Garrafones 5 gal 1,160,000 × 4.50; Cubetas industriales 480,000 × 9.00.
