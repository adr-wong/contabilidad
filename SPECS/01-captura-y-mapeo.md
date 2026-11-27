# 01 · Módulo 1 — Captura de datos, clasificación y validación

## 1. Principio
El aplicativo es **genérico**: recibe la balanza de **cualquier empresa comercial o industrial** con la estructura de estados del libro (Saxton), con **cualquier número de cuentas** y cualquier nombre de cuenta. Altamira es el juego de datos **precargado** y el caso que se califica; no es el único que debe funcionar.

Nada en los cálculos puede depender del **nombre**, del **número** ni de la **posición** de una cuenta. Todo depende del **rubro** que el usuario le asigna.

## 2. Entradas (únicas celdas que se escriben a mano)
| Bloque | Contenido | Altamira (precargado) |
|:--|:--|:--|
| E1 · Datos de la empresa | Nombre, año t (año analizado), años t−1 y t−2 se derivan (t−1, t−2) | Industrias Plásticas Altamira, S.A.; t = 2025 |
| E2 · Tabla de cuentas | **N filas** (sin límite fijo): cuenta, rubro (lista desplegable §3), debe t, haber t, saldo t−1, saldo t−2 | 50 cuentas (anexo B) |
| E3 · Parámetros | Tasa de ISR; días del año; acciones en circulación t y t−1; valor nominal; precio de mercado por acción (opcional, vacío) | 25%; 360; 200,000 / 200,000; 5.00; vacío |
| E4 · Ventas por producto | Tabla de **N productos**: nombre, unidades, precio (año t) | 2 productos (garrafones, cubetas) |
| E5 · Promedios de industria | 13 valores; cualquiera puede quedar vacío | Sección 3 del enunciado |
| E6 · Semáforo | Umbral amarillo (10%) | 10% |
| E7 · Publicados t−1 (opcional) | Cifras publicadas del año t−1 para la prueba de validación | UN 458,250; UPA 2.29; FO 734,250; FEL 227,250; etc. |

Reglas de la tabla de cuentas (E2):
- **Una sola tabla** para los tres años. Una cuenta que no existe en un año lleva 0 o vacío.
- Año **t**: balanza antes del cierre (debe/haber), como la sección 2 del enunciado.
- Años **t−1 y t−2**: un solo saldo por cuenta, **positivo según la naturaleza del rubro** (los complementarios como depreciación acumulada se escriben en positivo y el rubro los resta).
- Cuentas de resultados: saldo en t y t−1; t−2 vacío (solo se usa el balance t−2 para el flujo de t−1).
- **Utilidades retenidas** (`CAP-UR`): en t es el saldo **inicial** antes del cierre; en t−1 y t−2 es el saldo **final** de esos balances.
- **Dividendos decretados** (`CAP-DIVDEC`): en t viene de la balanza; en t−1 se escribe el dato del año anterior (Altamira: 183,000).
- Se pueden **agregar, quitar o renombrar** filas sin tocar ninguna fórmula de los estados (en Excel: tabla estructurada; en web/Python: lista).

## 3. Catálogo de rubros (lista fija, parte del aplicativo)
El catálogo es lo único "fijo" del diseño: define cómo se arman los estados. Es corto a propósito; no es un catálogo contable con códigos jerárquicos.

| Rubro | Estado | Naturaleza | Qué agrupa | Dónde se usa |
|:--|:--|:--:|:--|:--|
| `ER-VENTAS` | ER | A | Ventas brutas / ingresos de operación | ER; conciliación con ventas por producto |
| `ER-DEVOL` | ER | D | Devoluciones, rebajas y descuentos | Resta de ventas |
| `ER-COSTO` | ER | D | Costo de ventas (materiales, MOD, CIF o mercancías) | ER; las cuentas se muestran desglosadas |
| `ER-GOP` | ER | D | Gastos de operación en efectivo | ER |
| `ER-ARREND` | ER | D | Arrendamientos | Gasto de operación **y** cargo fijo (razón 13, inciso b) |
| `ER-DEP` | ER | D | Gasto por depreciación | Gasto de operación; se suma en el flujo; escudo fiscal |
| `ER-AMORT` | ER | D | Gasto por amortización | Igual que depreciación |
| `ER-INGFIN` | ER | A | Ingresos financieros / otros ingresos no operativos | Debajo de UAII |
| `ER-INTERES` | ER | D | Gastos por intereses | Debajo de UAII; razones 12 y 13; inciso b |
| `ER-NOOP` | ER | D | Pérdidas extraordinarias / otros gastos no operativos | Debajo de UAII |
| `ER-ISR` | ER | D | ISR del periodo según la balanza | **Control** (VA-5); el ER usa tasa × UAI |
| `AC-CAJA` | BG | D | Caja y bancos | Conciliación del flujo |
| `AC-VALNEG` | BG | D | Valores negociables | Activo circulante; inversión en el flujo |
| `AC-CXC` | BG | D | Cuentas por cobrar comerciales (brutas) | Se presentan netas |
| `AC-ESTIM` | BG | A (resta) | Estimación para incobrables | Resta de CxC |
| `AC-INV` | BG | D | Inventarios (una o varias cuentas) | Razones 6 y 10; flujo |
| `AC-OTROS` | BG | D | Otros activos circulantes de operación (pagados por anticipado, etc.) | Activo circulante; flujo de operación |
| `AF-BRUTO` | BG | D | Propiedad, planta y equipo al costo | Activos fijos; compra de activos fijos (FEL) |
| `AF-DEPACUM` | BG | A (resta) | Depreciación acumulada | Activos fijos netos |
| `OA-INTANG` | BG | D | Intangibles al costo | Otros activos; inversión |
| `OA-AMORTACUM` | BG | A (resta) | Amortización acumulada | Otros activos |
| `OA-INVLP` | BG | D | Inversiones a largo plazo | Otros activos; inversión |
| `OA-OTROS` | BG | D | Otros activos no circulantes | Otros activos; inversión |
| `PC-CXP` | BG | A | Cuentas por pagar a proveedores | Pasivo circulante; flujo de operación |
| `PC-GASTACUM` | BG | A | Gastos acumulados por pagar | Pasivo circulante; flujo de operación |
| `PC-ISR` | BG | A | ISR por pagar | Pasivo circulante; flujo de operación; recibe el ajuste S2 |
| `PC-OTROS` | BG | A | Otros pasivos circulantes de operación (anticipos de clientes, etc.) | Pasivo circulante; flujo de operación |
| `PC-DOCS` | BG | A | Documentos / préstamos bancarios a corto plazo | Pasivo circulante; financiamiento |
| `PC-PORCLP` | BG | A | Porción corriente de la deuda a largo plazo | Pasivo circulante; en el flujo se suma a la deuda LP (S5) |
| `PC-DIVPAGAR` | BG | A | Dividendos por pagar | Pasivo circulante; dividendos pagados |
| `PLP-DEUDA` | BG | A | Deuda a largo plazo (préstamos, bonos, hipotecas) | Pasivo LP; financiamiento |
| `PLP-OTROS` | BG | A | Otros pasivos a largo plazo | Pasivo LP; financiamiento |
| `CAP-SOCIAL` | BG | A | Capital común, preferente, pagado en exceso | Capital; emisión/recompra en financiamiento |
| `CAP-UR` | BG | A | Utilidades retenidas | Cierre (§5) |
| `CAP-DIVDEC` | CIERRE | D | Dividendos decretados del año | Cierre; dividendos pagados; DPA |

**Saldo con signo (año t):** `saldo = debe − haber` si la naturaleza es D y `haber − debe` si es A. Los rubros "resta" se restan en su subtotal.

**Fórmula tipo (Excel):** `=SUMIFS(Cuentas[Saldo t], Cuentas[Rubro], "AC-INV")`. Ninguna fórmula de estados apunta a una fila concreta.

Rubros que pueden quedar **vacíos** sin error: todos menos `ER-VENTAS`, `AC-CAJA` y `CAP-UR`. Un rubro vacío suma 0 y su línea se oculta en pantalla.

## 4. Validaciones y alertas
| ID | Validación | Altamira | Si falla |
|:--|:--|:--|:--|
| VA-1 | Σ debe = Σ haber de la balanza t | 20,116,250 = 20,116,250 | Alerta roja con la diferencia |
| VA-2 | Activos t = Pasivos + Capital t (después del cierre) | 7,793,750 | Alerta roja con la diferencia, **visible en todas las pantallas** |
| VA-3 | Activos t−1 = Pasivos + Capital t−1 | 6,985,250 | Alerta |
| VA-4 | Activos t−2 = Pasivos + Capital t−2 | 6,731,000 | Alerta |
| VA-5 | ISR calculado t (tasa × UAI) vs. suma del rubro `ER-ISR` | 69,500 = 69,500 | Aviso amarillo con la diferencia |
| VA-6 | Σ ventas por producto = ventas brutas t (solo si la tabla de productos tiene filas) | 9,540,000 = 9,540,000 | Aviso amarillo |
| VA-7 | **Toda** cuenta con importe tiene rubro válido del catálogo | n/n (Altamira 50/50) | Alerta: "cuenta sin clasificar" con su nombre; su importe se excluye y se muestra aparte |
| VA-8 | Rubros mínimos presentes: `ER-VENTAS`, `AC-CAJA`, `CAP-UR` | ✓ | Alerta |
| VA-9 | Cifras t−1 calculadas = cifras publicadas (solo si E7 tiene datos) | 0 diferencias | Alerta en la prueba de validación |

Propiedad útil: con un cambio de una sola cuenta del año t sin contrapartida, la diferencia de VA-2 es igual a la de VA-1.

## 5. Cierre contable (dentro del cálculo, sin módulo de diario)
1. Utilidad neta t = resultado del estado de resultados (spec 02).
2. Utilidades retenidas finales t = `CAP-UR` (saldo inicial) + utilidad neta − `CAP-DIVDEC`. Altamira: 1,976,250 + 208,500 − 83,000 = **2,101,750**.
3. Las cuentas de resultados y `CAP-DIVDEC` no aparecen en el balance.
4. **ISR:** el ER usa tasa × UAI. Si difiere de `ER-ISR`, la diferencia se suma a `PC-ISR` del balance t (supuesto S2). Altamira: diferencia 0.

## 6. Juegos de datos
- **Altamira (precargado):** los datos del enunciado. Es el que se califica y el que se usa en el informe.
- **Caso de prueba genérico (anexo E):** empresa ficticia de 27 cuentas, ISR 30% y 3 productos. Sirve para demostrar que nada está atado a Altamira.
- **Empresa nueva:** tabla vacía para capturar otra empresa.
- Botón o enlace **"Restaurar Altamira"** (vuelve a los datos del enunciado tras una prueba en vivo) y **"Cargar caso de prueba"**. En Excel: hojas con la copia de cada juego y una macro corta o copiar/pegar documentado en el manual.

## 7. Pantalla de captura
- Datos de la empresa y parámetros arriba.
- Tabla de cuentas editable con la columna de rubro como **lista desplegable** y botón para agregar filas.
- Tabla de productos editable.
- Panel fijo de validaciones VA-1 a VA-9 con ✓ / ✗ y la diferencia.

## 8. Criterios de aceptación
- CA-1.1 Con Altamira, VA-1 a VA-9 en verde.
- CA-1.2 Cambiar "Cuentas por cobrar comerciales" a 1,435,000 → VA-1 y VA-2 muestran diferencia de 100,000 y los 7 módulos siguen mostrando resultados.
- CA-1.3 "Restaurar Altamira" devuelve todo el anexo A.
- CA-1.4 Con el caso del anexo E (27 cuentas, otros nombres) VA-1 a VA-8 en verde y los resultados coinciden con el anexo E.
- CA-1.5 Agregar una cuenta nueva (p. ej. "Inventario en tránsito", `AC-INV`, 10,000 contra Caja) cambia inventarios y razones sin editar ninguna fórmula.
- CA-1.6 Renombrar una cuenta o cambiar su orden no altera ningún resultado.
- CA-1.7 Dejar una cuenta sin rubro dispara VA-7 con el nombre de la cuenta.
