# Requisitos del Sistema Contable (Nivel Conceptual) — v2

> Fuentes: `Requisitos.txt`, `validacion-requisitos.md` y el enunciado del **Examen Parcial N° 3 – Caso Industrias Plásticas Altamira, S.A.** (8402 – Administración Financiera, UTP).
> Requisitos expresados en términos de negocio/función, sin atarse a lenguaje, framework ni persistencia.
> **Cambio principal respecto a v1:** los requisitos se separan en **Parte A (alcance del examen, obligatorio, entrega 30-nov-2026 18:00)** y **Parte B (alcance extendido, no prioritario)**. Los IDs originales se conservan para trazabilidad (ver Parte C).

## 1. Visión

Aplicativo que recibe los estados financieros 2024 y la balanza de comprobación 2025 (50 cuentas) de Industrias Plásticas Altamira, S.A., y produce automáticamente (con código/fórmulas, nunca con valores digitados a mano) los estados financieros, el análisis de razones, el análisis horizontal y vertical, la proyección 2026 y el análisis de sensibilidad.

**Moneda:** US$. **Año comercial:** 360 días. **ISR:** 25 %. **Acciones en circulación:** 200,000 (VN US$5.00).

**Alcance:** una sola empresa. La preparación multiempresa (NF-04) queda en la Parte B.

---

# PARTE A — ALCANCE DEL EXAMEN (obligatorio)

## A.1 Requisitos funcionales

| # | Requisito | Descripción |
|---|-----------|-------------|
| F-11 | Captura de datos y supuestos | Pantalla/formulario (o archivo de entrada equivalente) para ingresar las cuentas 2024 y 2025, los datos complementarios (acciones, ventas por producto, etc.) y los supuestos de proyección. **Valida que el balance cuadre (Activos = Pasivos + Capital) y muestra alerta si no cuadra.** Todos los supuestos son editables. |
| F-14 | Clasificación y cierre contable *(nuevo)* | La balanza 2025 llega **sin cerrar**. El sistema clasifica cada una de las 50 cuentas (circulante, fijo, otros activos, pasivo circulante, largo plazo, capital, ingreso, costo, gasto) y **cierra la utilidad neta y los dividendos decretados contra utilidades retenidas**. Valida Debe = Haber en la balanza (Totales 20,116,250). Es un motor contable mínimo; no incluye Diario/Mayor completos. |
| F-06 | Estado de Resultados 2025 (y 2024) | Ventas brutas, devoluciones, **ventas netas**, costo de ventas (materiales + MOD + CIF), utilidad bruta, gastos de operación, **UAII** (= utilidad de operación), ingresos financieros, intereses, pérdidas extraordinarias, utilidad antes de impuestos, **ISR 25 %**, utilidad neta y **utilidad por acción**. |
| F-05 | Balance General 2025 comparativo con 2024 | Activos circulantes, activos fijos netos, otros activos, pasivos circulantes, pasivos a largo plazo y capital contable. **Conciliación de utilidades retenidas:** saldo 2024 + utilidad neta 2025 − dividendos declarados = saldo 2025. |
| F-07 | Estado de Flujo de Efectivo 2025 (método indirecto) | Operación, inversión y financiamiento. **Debe conciliar con el cambio en Caja y bancos** (único renglón de efectivo). Valores negociables e inversiones a largo plazo van en inversión. Sin ventas/bajas de activos fijos ni intangibles: el aumento del costo = compras. Calcula el **flujo de efectivo libre** = flujo de operación − compra de activos fijos − dividendos pagados. |
| F-08 | 13 razones financieras (2024 y 2025) | Ver §A.2. Comparadas con el promedio de la industria. Incluye **sistema Du Pont** (ROA = margen × rotación de activos; ROE = ROA ÷ (1 − deudas/activos)), **semáforo/indicador visual por razón** y **comentario de interpretación por categoría** (liquidez, endeudamiento, productividad, rentabilidad). |
| T-11 / T-12 | Análisis horizontal y vertical | **Horizontal:** variación absoluta y porcentual 2025 vs. 2024 de **cada cuenta**. **Vertical:** cada partida del estado de resultados como % de ventas netas y cada partida del balance como % del activo total, **para ambos años**. **Mínimo dos gráficos** (SVG u otro formato). |
| F-12 | Proyección 2026 — Pro-forma I (porcentaje de ventas) | Estado de resultados pro-forma I, balance general pro-forma I y cálculo del **RNF con la ecuación 4-1** en dos escenarios: **plena capacidad** (activos fijos crecen con ventas) y **capacidad ociosa** (activos fijos sin cambio). Supuestos en §A.3. El balance pro-forma debe cuadrar y el ajuste en documentos por pagar debe coincidir con el RNF. |
| F-13 | Análisis de sensibilidad | Panel con **al menos 6 supuestos** editables (los 7 de §A.4) y efecto inmediato en utilidad neta, RNF, saldo de efectivo, ROE y razón circulante. **Tres escenarios** (pesimista, base, optimista) en tabla y gráfico. Por escenario se reporta: utilidad neta, margen de utilidad, RNF (ec. 4-1), documentos por pagar del balance pro-forma I, ROE, razón circulante y deudas/activos totales. |
| F-15 | Impacto por variable (tornado) *(nuevo)* | Identificar qué variable tiene mayor impacto en la **utilidad neta** y cuál en el **RNF**, cambiando **una variable a la vez** con las demás en su valor base. Presentación: gráfico de tornado o tabla de datos. |

### A.2 Las 13 razones financieras (D-04 cerrado)

Reglas del enunciado: fórmulas del capítulo 3, **saldos de fin de año**, ventas netas como numerador de las rotaciones, cuentas por cobrar **netas de estimación**, **año de 360 días**.

| # | Razón | Fórmula | Industria |
|---|-------|---------|-----------|
| 1 | Margen de utilidad | Utilidad neta / Ventas netas | 4.5 % |
| 2 | ROA | Utilidad neta / Activos totales | 5.5 % |
| 3 | ROE | Utilidad neta / Capital contable | 11.5 % |
| 4 | Rotación de cuentas por cobrar | Ventas netas / CxC netas | 8.0 veces |
| 5 | Periodo promedio de cobranza | **360** / Rotación de CxC | 45 días |
| 6 | Rotación del inventario | Costo de ventas / Inventario total | 7.0 veces |
| 7 | Rotación de activos fijos | Ventas netas / Activos fijos netos | 2.4 veces |
| 8 | Rotación de activos totales | Ventas netas / Activos totales | 1.25 veces |
| 9 | Razón circulante | Activos circulantes / Pasivos circulantes | 1.9 veces |
| 10 | Razón rápida | (Activos circulantes − Inventarios) / Pasivos circulantes | 1.1 veces |
| 11 | Deudas a activos totales | Pasivos totales / Activos totales | 50 % |
| 12 | Rotación del interés ganado | **UAII / Intereses** | 4.5 veces |
| 13 | Cobertura de cargos fijos | **(UAII + Arrendamientos) / (Intereses + Arrendamientos)** | 3.0 veces |

Aclaraciones del enunciado: UAII = utilidad de operación; los arrendamientos son el único cargo fijo distinto de los intereses. El promedio de la industria es dato de referencia sembrado en el sistema.

### A.3 Supuestos de Pro-forma I (todos editables)

| Supuesto | Valor base |
|----------|-----------|
| Crecimiento de ventas netas 2026 | 12 % sobre ventas netas 2025 |
| Costo de ventas y gastos de operación variables | Mismo % de ventas netas que en 2025 |
| Partidas fijas | Depreciación, amortización, arrendamientos, intereses e ingresos financieros: igual que 2025 |
| Pérdidas extraordinarias | 0 |
| Tasa de ISR | 25 % |
| Razón de pago de dividendos (D) | 40 % de la utilidad neta |
| Activos espontáneos | Caja y bancos, CxC netas, inventarios, gastos pagados por anticipado y, a plena capacidad, activos fijos netos |
| Pasivos espontáneos | Cuentas por pagar a proveedores y gastos acumulados por pagar |
| Demás cuentas | Sin cambio respecto a 2025 (excepto utilidades retenidas) |
| Cuenta de ajuste | El RNF se financia con documentos por pagar |

**Ecuación 4-1 (D-07 cerrado):** `RNF = (A/S)(ΔS) − (L/S)(ΔS) − PS₂(1 − D)`

### A.4 Escenarios de sensibilidad

| Variable | Pesimista | Base | Optimista |
|----------|-----------|------|-----------|
| Crecimiento de ventas (Pro-forma I) | 6 % | 12 % | 18 % |
| Costo de ventas / ventas netas | 70.0 % | 67.4 % | 65.0 % |
| Gastos de operación variables / ventas netas | 22.0 % | 20.8 % | 19.5 % |
| Periodo promedio de cobranza | 60 días | 50 días | 45 días |
| Rotación del inventario | 5.5 veces | 6.5 veces | 7.0 veces |
| Razón de pago de dividendos | 50 % | 40 % | 30 % |
| Activos fijos que crecen con las ventas | 100 % | 50 % | 0 % |

## A.5 Requisitos no funcionales y de arquitectura

| # | Requisito | Descripción |
|---|-----------|-------------|
| NF-03 | Detección visible de descuadres | Todo desbalance (Debe ≠ Haber, Activos ≠ Pasivos + Capital, flujo que no concilia con Caja, balance pro-forma que no cuadra) se hace visible de forma clara. |
| T-04 | Validación de cuadre | La balanza o el conjunto de datos de entrada que no cuadre se rechaza/alerta antes de generar estados. |
| NF-05 | Datos "en vivo" | Al cambiar un dato o supuesto, todos los resultados derivados se recalculan sin información obsoleta. Es lo que exige el efecto inmediato del panel de sensibilidad y los cambios de supuestos en vivo durante la sustentación. |
| NF-07 | Separación núcleo / interfaz *(nuevo)* | **Capa 1 (núcleo):** datos y lógica de negocio (clasificación, cierre, estados, razones, análisis, proyección, sensibilidad, validaciones). No contiene entrada/salida de usuario ni dependencia de la interfaz. **Capa 2 (interfaz):** solo interacción; traduce acciones del usuario en llamadas al núcleo y presenta sus resultados. Ninguna regla de negocio vive en la interfaz. |
| NF-08 | Interfaces múltiples sobre un mismo núcleo *(nuevo)* | El núcleo debe poder ser operado por una **CLI** y una **GUI** sin cambios. Ambas consumen la misma API del núcleo y deben producir resultados idénticos. |
| NF-09 | Testeabilidad automatizada *(nuevo)* | El núcleo expone una operación determinista (entradas → resultados) con entradas y salidas serializables (ej. JSON), de modo que la CLI permita ejecutar pruebas automáticas sin GUI. Las pruebas de §A.6 se ejecutan por CLI. |
| NF-10 | Sin valores digitados a mano *(nuevo)* | Toda cifra de estados, razones y proyecciones se genera por cálculo a partir de las cuentas de entrada. |

## A.6 Criterios de aceptación (prueba de validación)

**2024 debe reproducirse exactamente** a partir de sus cuentas:

| Resultado | Valor esperado |
|-----------|----------------|
| Ventas netas | 8,575,000 |
| Costo de ventas | 5,573,000 |
| Utilidad bruta | 3,002,000 |
| UAII | 783,000 |
| Utilidad antes de impuestos | 611,000 |
| ISR | 152,750 |
| Utilidad neta | 458,250 |
| UPA | 2.29 |
| Total activos | 6,985,250 |
| Utilidades retenidas | 1,976,250 (= 1,701,000 + 458,250 − 183,000) |
| Flujo neto de operación | 734,250 |
| Flujo neto de inversión | (330,000) |
| Flujo neto de financiamiento | (277,000) |
| Aumento en Caja y bancos | 127,250 |
| Flujo de efectivo libre | 227,250 |

**2025 (comprobación calculada a mano desde la balanza; el aplicativo debe coincidir):**

| Resultado | Valor esperado |
|-----------|----------------|
| Ventas netas | 9,311,000 |
| Costo de ventas | 6,271,000 |
| UAII | 518,000 |
| Utilidad antes de impuestos | 278,000 |
| ISR | 69,500 |
| Utilidad neta | 208,500 |
| UPA | ≈ 1.04 |
| Total activos | 7,793,750 |
| Total pasivos | 4,292,000 |
| Utilidades retenidas (tras cierre) | 2,101,750 |
| Total capital contable | 3,501,750 |

**Otras verificaciones:**
- Balanza 2025: Debe = Haber = 20,116,250.
- Ventas brutas 2025 = 1,160,000 × 4.50 + 480,000 × 9.00 = 9,540,000.
- Balance pro-forma I cuadra; documentos por pagar ajustados = RNF.
- Flujo 2025 concilia con el cambio en Caja y bancos (337,750 − 437,250 = −99,500).
- Pruebas ejecutables por CLI (NF-09).

## A.7 Entregables

| # | Entregable | Detalle |
|---|------------|---------|
| T-14 | Menú principal | Hoja o pantalla de menú principal del aplicativo funcionando. |
| T-13 | Manual breve de uso | Máximo 3 páginas. |
| F-16 | Informe ejecutivo *(nuevo)* | Máximo 6 páginas: diagnóstico financiero de Altamira y recomendaciones a la gerencia (el banco evalúa renovar la línea de crédito). |
| — | Sustentación | Máx. 10 min por grupo + 7 min de preguntas. El profesor elige quién responde y pide **cambiar supuestos en vivo**; todos los integrantes deben dominar el aplicativo. |

**Fechas:** entrega lunes 30-nov-2026 antes de las 18:00; sustentación: primeros 6 grupos el 30-nov, segundos 6 grupos el jueves "3 de noviembre" (probable error; se interpreta como 3 de diciembre — confirmar). Aplicativos idénticos entre grupos se califican con cero. Ponderación: 50 % entregable, 50 % sustentación.

## A.8 Puntos por confirmar con el profesor

| # | Tema | Detalle |
|---|------|---------|
| P-01 | "Siete módulos" vs. ocho listados | El enunciado dice siete pero enumera ocho. Se asumen los ocho. |
| P-02 | Fecha de sustentación del segundo grupo | "Jueves 3 de noviembre" parece ser 3 de diciembre. |
| P-03 | Pro-forma II (presupuestos, caso Goldman) | Se menciona en el texto pero las instrucciones solo listan Pro-forma I. **Se excluye por defecto.** |
| P-04 | Rotación del inventario base (6.5 veces) | Con los datos reales, costo de ventas / inventario total da ≈ 4.35 veces en 2025 (≈ 4.83 en 2024), no 6.5. Confirmar si el supuesto sustituye la regla de "inventarios varían con ventas" en los escenarios y cómo debe interactuar con ella. |
| P-05 | Periodo de cobranza base (50 días) | Coincide con 2025 (CxC netas 1,295,000 / ventas netas × 360 ≈ 50 días). Confirmar que en escenarios sustituye al % de ventas de las CxC. |
| P-06 | "Activos fijos que crecen con las ventas" (100/50/0 %) | Confirmar que es la proporción del crecimiento de ventas aplicada a los activos fijos netos (100 % = plena capacidad, 0 % = capacidad ociosa). |
| P-07 | Saldo de efectivo en proyección | Caja y bancos es espontánea en Pro-forma I; confirmar qué "saldo de efectivo" se reporta en sensibilidad. |

## A.9 Decisiones abiertas (técnicas, libres)

| # | Tema | Detalle |
|---|------|---------|
| D-01 | Persistencia | Base de datos o solo memoria con archivos de entrada/salida. Basta memoria + archivo (JSON/CSV) dado el volumen. |
| D-03 | Saldos negativos | Solo tratarlo si aparece algún saldo negativo en los datos o en escenarios extremos. |
| D-08 | Tecnología | Lenguaje y tecnología de GUI/CLI libres (el enunciado permite Excel/VBA, Access, Python, web u otra). Deben respetar NF-07 a NF-09. |

---

# PARTE B — ALCANCE EXTENDIDO (no prioritario; no aporta nota del examen)

Solo si sobra tiempo, o si lo pide quien definió el planteamiento original. **Confirmar con esa persona antes de eliminar o priorizar.**

## B.1 Módulos contables completos

| # | Requisito | Descripción |
|---|-----------|-------------|
| F-01 | Catálogo de cuentas | Cuentas con clasificación y estructura jerárquica. *Versión mínima ya cubierta en F-14 (clasificación de las 50 cuentas).* |
| F-02 | Libro Diario | Registro cronológico de asientos con débitos y créditos. |
| F-03 | Libro Mayor | Movimientos y saldos por cuenta derivados del Diario. |
| F-04 | Cuentas T | Visualización de la cuenta en formato de T. |

## B.2 Herramientas independientes

| # | Requisito | Descripción |
|---|-----------|-------------|
| F-09 | Sostenibilidad de un plan | Evaluar si un plan es sostenible (inversión inicial, número de periodos, etc.). Pendiente D-05. |
| F-10 | Calculadora de intereses | Intereses con periodos variables: tasa, periodo contable, periodo objetivo, tasa esperada y verdadera. Pendiente D-06. |

## B.3 Restricciones del sistema contable completo

| # | Requisito | Descripción |
|---|-----------|-------------|
| NF-01 | Integridad del catálogo | Solo cuentas previamente definidas en el catálogo. |
| NF-02 | Orden del catálogo | No insertar cuentas "en medio" de la estructura. |
| NF-04 | Preparación multiempresa | Diseño que permita varias empresas sin mezclar información. |
| NF-06 | Roles de usuario | Rol admin y creación de roles con distintos niveles de acceso. |
| R-01 | Código de cuenta | Hexadecimal de 7 dígitos, solo inicia con 1–6. |

## B.4 Requisitos tentativos del ciclo contable completo

| # | Requisito | Nota |
|---|-----------|------|
| T-02 | Periodos contables (apertura, cierre, bloqueo) | |
| T-03 | Saldos iniciales y asiento de apertura | |
| T-06 | Bitácora (audit trail) | |
| T-07 | Política de corrección de asientos (ligada a D-02) | |
| T-08 | Cuentas imputables (solo hojas reciben movimientos) | |
| T-09 | Exportación e impresión de libros y estados | |
| T-10 | Estado de Cambios en Patrimonio y Notas | |
| P-03 | Pro-forma II (método de presupuestos, caso Goldman) | Solo si el profesor lo confirma. |

## B.5 Decisiones abiertas del alcance extendido

D-02 (modelado del Libro Diario), D-05 (variables de sostenibilidad), D-06 (tasa esperada y tasa verdadera).

---

# PARTE C — Trazabilidad v1 → v2

| ID v1 | Estado en v2 | Dónde |
|-------|--------------|-------|
| F-05, F-06, F-07, F-08, F-11, F-12, F-13 | Conservados y precisados | A.1 |
| T-11, T-12 | Conservados (parte del examen) | A.1 |
| T-13, T-14 | Conservados como entregables | A.7 |
| T-01 (balanza) | Absorbido: la balanza 2025 es la entrada | F-14, F-11 |
| T-05 (asientos de ajuste y cierre) | Versión mínima: cierre de utilidad y dividendos | F-14 |
| T-04, NF-03 | Conservados | A.5 |
| NF-05 | Conservado (lo exige el panel de sensibilidad) | A.5 |
| F-01 | Reducido a clasificación de las 50 cuentas | F-14; completo en B.1 |
| F-02, F-03, F-04 | Movidos a extendido | B.1 |
| F-09, F-10 | Movidos a extendido | B.2 |
| NF-01, NF-02, NF-04, NF-06, R-01 | Movidos a extendido | B.3 |
| T-02, T-03, T-06, T-07, T-08, T-09, T-10 | Movidos a extendido | B.4 |
| R-02 (cálculo de utilidad) | Cubierto | F-06, F-14 |
| D-01, D-03 | Conservados como decisión técnica libre | A.9 |
| D-04 | Cerrado | A.2 |
| D-07 | Cerrado (ecuación 4-1) | A.3 |
| D-02, D-05, D-06 | Movidos a extendido | B.5 |
| Razón 5 (365 días) | **Corregida a 360** | A.2 |
| Razones 12 y 13 ("[Confirmar]") | **Cerradas** con UAII y arrendamientos | A.2 |
| Nuevos | F-14, F-15, F-16, NF-07 a NF-10, criterios de aceptación, puntos P-01 a P-07 | A.1, A.5–A.8 |
