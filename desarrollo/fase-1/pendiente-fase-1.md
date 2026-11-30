# Pendientes de la Fase 1 — Núcleo Base y Datos de Entrada

> **Proyecto:** Sistema contable — Caso Industrias Plásticas Altamira, S.A. (Parcial 3, UTP, 8402 Administración Financiera).
> **Fecha de corte:** Noviembre 2026.
> **Propósito:** Registro detallado de los componentes pendientes para completar la Fase 1 y superar la puerta de salida (gate §2.3).

---

## Resumen ejecutivo de lo pendiente

Aunque la infraestructura del núcleo (`dinero.py`, `modelo.py`, `validaciones.py`, `clasificacion.py`), el esquema SQLite y las pruebas base (`test_dinero.py`, `test_golden.py`) se encuentran implementados y pasando con éxito (32 pruebas OK), los cálculos numéricos finales y la carga de datos del caso están pendientes de transcripción y desarrollo (Día 2 del plan).

---

## Detalle de Pendientes

### 1. Transcripción y Carga de Datos Reales (JSON)
Los archivos actuales en `datos/` son marcadores de posición (`[]`). Se requiere poblar con los datos exactos del PDF del caso:
- **`catalogo-cuentas.json`**: Las 50 cuentas de 2025 y las cuentas de 2024/2023 con su tipo (`A,P,C,I,K,G`), clasificación (9 valores F-14), naturaleza (`D,A`) y indicador `contra` (0/1).
- **`balanza-2025.json`**: Las 50 filas de la balanza de comprobación 2025 (Debe y Haber en centavos enteros o texto decimal exacto), verificando que $\sum \text{Debe} = \sum \text{Haber} = 20,116,250.00$ (T-04).
- **`estados-2024.json`**: Cuentas en bruto del Estado de Resultados 2024 (§1.1) y Balances Generales 2024 y 2023 (§1.2), sin subtotales digitados (NF-10).
- **`complementarios-2025.json`**: Acciones (200,000), ventas por producto (1,160,000 garrafones × $4.50; 480,000 cubetas × $9.00), constantes y reglas §2.1.

### 2. Motor del Estado de Resultados (F-06) — `resultados.py`
Implementación de la función `calcular_er(dataset, anio)` para generar:
- Ventas brutas y devoluciones $\rightarrow$ Ventas netas ($9,311,000.00$ en 2025; $8,575,000.00$ en 2024).
- Costo de ventas (materiales + MOD + CIF).
- Utilidad bruta.
- Gastos de operación $\rightarrow$ UAII (Utilidad de operación: $518,000.00$ en 2025; $783,000.00$ en 2024).
- Intereses, pérdidas extraordinarias $\rightarrow$ UAI ($278,000.00$ en 2025; $611,000.00$ en 2024).
- ISR al 25% ($69,500.00$ en 2025; $152,750.00$ en 2024).
- Utilidad Neta ($208,500.00$ en 2025; $458,250.00$ en 2024).
- UPA (Utilidad por acción: $\approx 1.04$ en 2025; $2.29$ en 2024).

### 3. Motor del Balance General y Conciliación (F-05) — `resultados.py`
Implementación de la función `calcular_balance(dataset, anio)` para:
- Agrupar activos en circulante, fijos (netos de depreciación acumulada) y otros activos.
- Agrupar pasivos en circulante y largo plazo.
- Agrupar capital contable (capital social y utilidades retenidas).
- **Conciliación de utilidades retenidas:** $\text{Saldo Inicial} + \text{Utilidad Neta} - \text{Dividendos Decretados} = \text{Saldo Final}$ ($2,101,750.00$ tras cierre en 2025).
- Validación estricta $\text{Activos} = \text{Pasivos} + \text{Capital}$ (NF-03 / T-04).

### 4. Motor de Cierre Contable (F-14) — `cierre.py`
- Operación determinista que traslada la utilidad neta del periodo y los dividendos decretados contra las utilidades retenidas.
- Validación del saldo resultante ($2,101,750.00$).

### 5. Flujo de Efectivo 2024 (§A.6 Método Indirecto) — `flujo.py`
Implementación de `calcular_flujo(dataset, 2024)`:
- Operación ($734,250.00$).
- Inversión ($ -330,000.00$).
- Financiamiento ($ -277,000.00$).
- Aumento neto en caja y bancos ($127,250.00$).
- Flujo de efectivo libre ($227,250.00$).

### 6. Integración y Validación Gate (§2.3) — `api.py` y `cli.py`
- Implementación de `calcular_todo(dataset)` que consolida todos los cálculos anteriores.
- Implementación completa del comando CLI `prueba-a6` para comparar el resultado calculado contra el fixture golden `tests/golden/a6-esperado.json` (con código de salida 0 en caso de éxito total).
