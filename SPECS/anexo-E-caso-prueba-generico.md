# Anexo E — Caso de prueba genérico (empresa FICTICIA)

**Esta empresa no existe.** Sus datos los inventamos para comprobar que el aplicativo funciona con **otra empresa**, con otra cantidad de cuentas, otros nombres, otra tasa de ISR y otro número de productos. No se usa en el informe. Las cifras esperadas se calcularon con el mismo script de verificación que reproduce Altamira.

Diferencias deliberadas frente a Altamira: empresa comercial (un solo costo de ventas), **27 cuentas**, nombres distintos ("Bancos", "Clientes", "Mercancías"), ISR **30%**, **60,000** acciones, **3 productos**, una cuenta de rubro `PC-OTROS` (anticipos de clientes) y **sin** valores negociables, intangibles, inversiones LP, bonos, pérdidas extraordinarias ni dividendos por pagar. Dos promedios de industria vacíos (ROA y rotación de AF) para probar el semáforo "sin referencia".

## E.1 Datos de entrada

Parámetros: empresa *Comercial Ejemplo, S.A.*; año t = 2025; ISR 30%; 360 días; acciones 60,000 (t y t−1); precio de mercado vacío.

| Cuenta | Rubro | Debe t | Haber t | Saldo t−1 | Saldo t−2 |
|:--|:--|--:|--:|--:|--:|
| Ventas | `ER-VENTAS` |  | 4,200,000 | 3,800,000 |  |
| Rebajas sobre ventas | `ER-DEVOL` | 84,000 |  | 60,000 |  |
| Costo de mercancías vendidas | `ER-COSTO` | 2,730,000 |  | 2,394,000 |  |
| Sueldos | `ER-GOP` | 520,000 |  | 480,000 |  |
| Alquiler de local | `ER-ARREND` | 180,000 |  | 180,000 |  |
| Gastos generales | `ER-GOP` | 210,000 |  | 190,000 |  |
| Depreciación del periodo | `ER-DEP` | 95,000 |  | 85,000 |  |
| Intereses bancarios | `ER-INTERES` | 72,000 |  | 40,000 |  |
| Otros ingresos | `ER-INGFIN` |  | 9,000 | 6,000 |  |
| Bancos | `AC-CAJA` | 870,500 |  | 612,900 | 512,000 |
| Clientes | `AC-CXC` | 610,000 |  | 470,000 | 430,000 |
| Provisión de incobrables | `AC-ESTIM` |  | 18,000 | 14,000 | 12,000 |
| Mercancías | `AC-INV` | 640,000 |  | 520,000 | 500,000 |
| Seguros prepagados | `AC-OTROS` | 24,000 |  | 20,000 | 18,000 |
| Mobiliario y equipo | `AF-BRUTO` | 620,000 |  | 520,000 | 480,000 |
| Vehículos | `AF-BRUTO` | 300,000 |  | 300,000 | 180,000 |
| Depreciación acumulada | `AF-DEPACUM` |  | 415,000 | 320,000 | 235,000 |
| Proveedores | `PC-CXP` |  | 455,000 | 380,000 | 350,000 |
| Sueldos por pagar | `PC-GASTACUM` |  | 38,000 | 35,000 | 33,000 |
| Impuesto por pagar | `PC-ISR` |  | 30,000 | 25,000 | 20,000 |
| Anticipos de clientes | `PC-OTROS` |  | 22,000 | 15,000 | 0 |
| Préstamo bancario corto plazo | `PC-DOCS` |  | 250,000 | 100,000 | 100,000 |
| Préstamo hipotecario | `PLP-DEUDA` |  | 400,000 | 300,000 | 350,000 |
| Capital social | `CAP-SOCIAL` |  | 600,000 | 600,000 | 600,000 |
| Dividendos decretados | `CAP-DIVDEC` | 40,000 |  | 30,000 |  |
| Utilidades retenidas | `CAP-UR` |  | 653,900 | 653,900 | 420,000 |
| ISR del ejercicio | `ER-ISR` | 95,400 |  | 113,100 |  |

Σ debe = Σ haber = 7,090,900. Las celdas vacías son 0 o no aplican (cuentas de resultados no tienen saldo t−2).

Ventas por producto (t):

| Producto | Unidades | Precio | Ventas |
|:--|--:|--:|--:|
| Línea A | 12,000 | 150.00 | 1,800,000 |
| Línea B | 8,000 | 180.00 | 1,440,000 |
| Línea C | 15,000 | 64.00 | 960,000 |
| **Total** | | | **4,200,000** = ventas brutas 4,200,000 ✓ |

Promedios de industria: margen 5%; ROA vacío; ROE 15%; rot. CxC 8.0; PPC 45; rot. inventario 5.0; rot. AF vacío; rot. AT 1.8; circulante 1.5; rápida 0.8; D/A 55%; interés ganado 5.0; cargos fijos 2.0.

## E.2 Resultados esperados

| Concepto | t−1 (2024) | t (2025) |
|:--|--:|--:|
| Ventas netas | 3,740,000 | 4,116,000 |
| Costo de ventas | 2,394,000 | 2,730,000 |
| Utilidad bruta | 1,346,000 | 1,386,000 |
| Gastos de operación | 935,000 | 1,005,000 |
| UAII | 411,000 | 381,000 |
| UAI | 377,000 | 318,000 |
| ISR (30%) | 113,100 | 95,400 |
| Utilidad neta | 263,900 | 222,600 |
| UPA | 4.3983 | 3.7100 |
| Activos circulantes | 1,608,900 | 2,126,500 |
| Activos fijos netos | 500,000 | 505,000 |
| Total activos | 2,108,900 | 2,631,500 |
| Pasivos circulantes | 555,000 | 795,000 |
| Total pasivos | 855,000 | 1,195,000 |
| Utilidades retenidas (cerradas) | 653,900 | 836,500 |
| Capital contable | 1,253,900 | 1,436,500 |
| Total activos t−2 (balance de apertura) | 1,873,000 | |
| Flujo neto de operación | 340,900 | 147,600 |
| Flujo neto de inversión | (160,000) | (100,000) |
| Flujo neto de financiamiento | (80,000) | 210,000 |
| Variación neta de efectivo | 100,900 | 257,600 |
| Cambio en Bancos (balance) | 100,900 | 257,600 |
| Dividendos pagados | 30,000 | 40,000 |
| Flujo de efectivo libre | 150,900 | 7,600 |

## E.3 Razones

| Razón | t−1 | t | Industria |
|:--|--:|--:|--:|
| Margen de utilidad | 7.06% | 5.41% | 5.00% |
| ROA | 12.51% | 8.46% | vacío → sin referencia |
| ROE | 21.05% | 15.50% | 15.00% |
| Rotación CxC | 8.20 | 6.95 | 8.00 |
| PPC (días) | 43.89 | 51.78 | 45.00 |
| Rotación inventario | 7.19 | 6.43 | 5.00 |
| Rotación AF | 7.48 | 8.15 | vacío → sin referencia |
| Rotación AT | 1.77 | 1.56 | 1.80 |
| Circulante | 2.90 | 2.67 | 1.50 |
| Rápida | 1.96 | 1.87 | 0.80 |
| Deudas/activos | 40.54% | 45.41% | 55.00% |
| Interés ganado | 10.28 | 5.29 | 5.00 |
| Cargos fijos | 2.69 | 2.23 | 2.00 |

## E.4 Du Pont descompuesto y complementarios (t)

| Concepto | Valor |
|:--|--:|
| ΔROE | -5.55 p.p. |
| Efecto margen | -4.92 p.p. |
| Efecto rotación | -1.90 p.p. |
| Efecto endeudamiento | 1.27 p.p. |
| a. Escudo fiscal (D&A 95,000 × 30%) | 28,500 |
| b. Intereses + arrendamientos antes / después de ISR | 252,000 / 176,400 |
| c. Valor en libros por acción t−1 / t | 20.90 / 23.94 |
| c. DPA t−1 / t | 0.5000 / 0.6667 |
| e. FO − UN (t) | (75,000) |
| e. Top 3 capital de trabajo (t) | CxC netas (136,000) · Inventarios (120,000) · CxP proveedores 75,000 |
| g. Efectivo inmovilizado ((PPC − 45) × ventas diarias) | 77,500 |

## E.5 Cómo se usa
1. Cargar este juego de datos (botón o pestaña "Caso de prueba").
2. Verificar E.2–E.4 al dólar y a 2 decimales; todas las validaciones en verde.
3. Volver a cargar Altamira y verificar el anexo A.
4. Si algo de E falla y Altamira no, hay una fórmula atada a Altamira (nombre, posición o número de cuenta).

