# 02 · Módulos 2, 3 y 4 — Estados financieros

Los tres estados se calculan para el año **t** (desde la balanza) y **t−1** (desde los saldos t−1 y t−2) con las mismas fórmulas, sumando **por rubro** (catálogo del spec 01 §3). Los encabezados muestran el nombre de la empresa y los años reales (Altamira: 2025 y 2024). Cifras esperadas: anexo A (Altamira) y anexo E (caso genérico).

## 1. Módulo 2 — Estado de resultados (cap. 2)
| Línea | Fórmula (por rubro) | 2025 |
|:--|:--|--:|
| Ventas brutas | rubro `ER-VENTAS` | 9,540,000 |
| (−) Devoluciones y descuentos | `ER-DEVOL` | 229,000 |
| **Ventas netas** | brutas − devoluciones | **9,311,000** |
| Cuentas de costo (Altamira: materiales, MOD, CIF) | `ER-COSTO`, una línea por cuenta | — |
| **Costo de ventas** | Σ `ER-COSTO` | 6,271,000 |
| **Utilidad bruta** | VN − costo de ventas | 3,040,000 |
| Gastos de operación (una línea por cuenta; incluye arrendamientos, depreciación y amortización) | Σ `ER-GOP` + `ER-ARREND` + `ER-DEP` + `ER-AMORT` | 2,522,000 |
| **UAII (utilidad de operación)** | UB − gastos de operación | **518,000** |
| (+) Ingresos financieros | `ER-INGFIN` | 12,000 |
| (−) Gastos por intereses | `ER-INTERES` | 214,000 |
| (−) Pérdidas extraordinarias | `ER-NOOP` | 38,000 |
| **Utilidad antes de impuestos** | UAII + ing. fin. − intereses − pérdidas | 278,000 |
| ISR (tasa del parámetro; Altamira 25%) | tasa × UAI (ver nota) | 69,500 |
| **Utilidad neta** | UAI − ISR | **208,500** |
| **Utilidad por acción** | UN ÷ acciones del año | **1.04** |
| Dividendos por acción | Σ `CAP-DIVDEC` ÷ acciones | 0.415 |

Notas:
- La UAII es la utilidad de operación, igual que Saxton (ingresos financieros, intereses y pérdidas extraordinarias van debajo).
- ISR: se calcula como tasa × UAI; si UAI ≤ 0, ISR = 0 (supuesto S3). Se muestra junto al rubro `ER-ISR` de la balanza y la diferencia (VA-5).
- 2024: la misma estructura reproduce 8,575,000 / 783,000 / 611,000 / 152,750 / **458,250** / UPA **2.29**.

## 2. Módulo 3 — Balance general comparativo (cap. 2)
Columnas: t · t−1 · (t−2 opcional en pantalla, obligatorio en el cálculo del flujo de t−1).

| Sección | Rubros |
|:--|:--|
| Activos circulantes | `AC-CAJA`, `AC-VALNEG`, `AC-CXC` − `AC-ESTIM`, `AC-INV`, `AC-OTROS` |
| Activos fijos | `AF-BRUTO` − `AF-DEPACUM` → **activos fijos netos** |
| Otros activos | `OA-INTANG` − `OA-AMORTACUM` + `OA-INVLP` + `OA-OTROS` |
| Pasivos circulantes | `PC-CXP`, `PC-GASTACUM`, `PC-ISR`, `PC-OTROS`, `PC-DOCS`, `PC-PORCLP`, `PC-DIVPAGAR` |
| Pasivos a largo plazo | `PLP-DEUDA`, `PLP-OTROS` |
| Capital contable | `CAP-SOCIAL` + utilidades retenidas (**cerradas**, spec 01 §5) |

Dentro de cada sección se muestra una línea por cuenta (con el nombre que escribió el usuario) y el subtotal del rubro.

Totales Altamira 2025: activos circulantes 3,204,750 · activos fijos netos 4,123,000 · otros activos 466,000 · **activos 7,793,750** · pasivos circulantes 1,892,000 · pasivos 4,292,000 · capital 3,501,750.

**Conciliación de utilidades retenidas (visible en pantalla; cifras de Altamira):**

| | 2024 | 2025 |
|:--|--:|--:|
| Saldo inicial | 1,701,000 | 1,976,250 |
| (+) Utilidad neta | 458,250 | 208,500 |
| (−) Dividendos declarados | 183,000 | 83,000 |
| **Saldo final calculado** | **1,976,250** | **2,101,750** |
| Saldo en balance | 1,976,250 | 2,101,750 |
| Diferencia | 0 | 0 |

Indicador de cuadre A = P + C (VA-2) al pie del balance.

## 3. Módulo 4 — Flujo de efectivo, método indirecto (cap. 2)
Se calcula t (balance t vs. t−1) y t−1 (balance t−1 vs. t−2). Todas las líneas son diferencias **de rubros** o partidas del estado de resultados; la columna de ejemplo es Altamira 2025.

Mapa genérico rubro → línea del flujo:

| Sección | Rubros |
|:--|:--|
| Operación | UN; + `ER-DEP` + `ER-AMORT`; −Δ (`AC-CXC` − `AC-ESTIM`), −Δ `AC-INV`, −Δ `AC-OTROS`; +Δ `PC-CXP`, +Δ `PC-GASTACUM`, +Δ `PC-ISR`, +Δ `PC-OTROS` |
| Inversión | −Δ `AF-BRUTO`; −Δ `OA-INTANG`; −Δ `AC-VALNEG`; −Δ `OA-INVLP`; −Δ `OA-OTROS`; ajuste por bajas (ver nota) |
| Financiamiento | +Δ `PC-DOCS`; +Δ (`PLP-DEUDA` + `PC-PORCLP`); +Δ `PLP-OTROS`; +Δ `CAP-SOCIAL`; − dividendos pagados |

Nota de bajas: si Δ depreciación acumulada ≠ gasto por depreciación (o lo mismo en amortización), hubo bajas o ventas de activos; la diferencia se muestra como "ajuste por bajas de activos" en inversión para que el flujo concilie. En Altamira y en el anexo E es 0.

| Sección | Línea | Fórmula | 2025 |
|:--|:--|:--|--:|
| Operación | Utilidad neta | ER | 208,500 |
| | (+) Depreciación | gasto del ER | 382,000 |
| | (+) Amortización | gasto del ER | 44,000 |
| | Δ CxC **netas** de estimación | −(CxCn₁ − CxCn₀) | (267,000) |
| | Δ Inventarios (3) | −(Inv₁ − Inv₀) | (285,000) |
| | Δ Gastos pagados por anticipado | −Δ | (7,000) |
| | Δ CxP proveedores | +Δ | 125,000 |
| | Δ Gastos acumulados | +Δ | 16,000 |
| | Δ ISR por pagar | +Δ | (22,000) |
| | **Flujo neto de operación** | | **194,500** |
| Inversión | Compra de activos fijos | −(AF bruto₁ − AF bruto₀) | (775,000) |
| | Compra de intangibles | −(Intang. bruto₁ − bruto₀) | (60,000) |
| | Venta/compra de valores negociables | −Δ valores negociables | 60,000 |
| | Δ Inversiones a largo plazo | −Δ | 0 |
| | **Flujo neto de inversión** | | **(775,000)** |
| Financiamiento | Δ Documentos por pagar | +Δ | 170,000 |
| | Δ Préstamo bancario (LP + porción corriente) | +Δ de la suma | 400,000 |
| | Δ Bonos por pagar | +Δ | 0 |
| | Dividendos pagados | −(div. por pagar₀ + declarados − div. por pagar₁) | (89,000) |
| | **Flujo neto de financiamiento** | | **481,000** |
| | **Variación neta de efectivo** | operación + inversión + financiamiento | **(99,500)** |
| Conciliación | Caja inicio / fin | balance | 437,250 → 337,750 |
| | Cambio en Caja y bancos | Caja₁ − Caja₀ | (99,500) |
| | Diferencia | debe ser 0 | 0 |
| **FEL** | **Flujo de efectivo libre** | operación − compra de activos fijos − dividendos pagados | **(669,500)** |

Reglas de presentación:
- Las líneas con Δ = 0 pueden ocultarse en pantalla pero existen en el cálculo (si el profesor cambia una cuenta, aparecen).
- Compras y ventas se presentan por separado del signo (en 2025 los valores negociables **disminuyen** → entrada de 60,000).
- FEL: operación − Δ `AF-BRUTO` − dividendos pagados; fórmula igual a la del enunciado para 2024 (734,250 − 330,000 − 177,000 = 227,250). Mostrar la fórmula junto al resultado.
- Nota en pantalla (específica de Altamira 2024): el enunciado presenta "Pago de préstamo LP (150,000)"; como la porción corriente 2023 = 2024 = 200,000, la suma da el mismo resultado. En 2025 la porción corriente cambia (200,000 → 250,000), por eso el préstamo se mide **incluyendo** la porción corriente (supuesto S5).

Conciliación 2024 (prueba V-2024): operación 734,250 · inversión (330,000) · financiamiento (277,000) · neto 127,250 = 437,250 − 310,000.

## 4. Criterios de aceptación
- CA-2.1 Todas las líneas de A.1, A.2 y A.3 del anexo A coinciden al dólar.
- CA-2.1b Con el caso del anexo E, los estados coinciden con E.2 (incluida la conciliación de caja en t y t−1).
- CA-2.2 La conciliación de utilidades retenidas y la de caja muestran diferencia 0 con los datos originales.
- CA-2.3 Cambiar "Gastos por intereses" 2025 a 264,000 (+50,000, con contrapartida en Caja −50,000): UAI 228,000, ISR 57,000, UN 171,000, UPA 0.855 (se muestra 0.86); balance cuadra (ver spec 06).
