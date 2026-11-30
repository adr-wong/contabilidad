# Fase 5 — Sensibilidad (día 6)

> Sistema contable Caso Industrias Plásticas Altamira, S.A. (Parcial 3).
> Fuente autoritativa: [`New/requisitos.md`](../New/requisitos.md). Referencia de diseño viejo (C, solo histórico): `planteamiento/diseno-c--v2.md`.
> Tecnología: Python 3 + SQLite; núcleo serializable sin floats (`Decimal`/centavos); NF-07 / NF-08 / NF-09.

---

## 1. Objetivo

Implementar en el núcleo (Capa 1, NF-07) el **análisis de sensibilidad** del Parcial 3, explotando la API estable que entrega la fase 4 (`proyectar(datos, supuestos)`):

- **F-13:** panel con al menos **6 supuestos editables** — se implementan **los 7 de §A.4** — con **efecto inmediato** en utilidad neta, RNF, saldo de efectivo, ROE y razón circulante (**NF-05**: datos en vivo, sin resultados obsoletos).
- **Tres escenarios** (pesimista, base, optimista) en tabla, con por escenario: utilidad neta, margen de utilidad, RNF (ec. 4-1), **documentos por pagar (DPP) del balance pro-forma I**, ROE, razón circulante y deudas/activos totales.
- **F-15 (tornado):** identificar qué variable tiene mayor impacto en la **utilidad neta** y cuál en el **RNF**, cambiando **una variable a la vez** con las demás en su valor base. El núcleo entrega **datos de tornado** (tabla/JSON) listos para el gráfico futuro en GUI.
- Reproducir la **tabla §A.4 exacta** (7 variables × pesimista/base/optimista).

Diseño clave: la sensibilidad **no duplica lógica de pro-forma**; es un runner que invoca repetidamente `proyectar(datos, supuestos)` con *overrides*. Escenarios y tornado "salen casi gratis".

---

## 2. Dependencias (fase 4 crítica) y gate

| Dependencia | Naturaleza | Condición |
|---|---|---|
| Fase 4 — Pro-forma I | **Crítica** | API `proyectar(datos, supuestos)` **congelada**: mismas entradas → mismas salidas, salidas serializables a JSON, sin floats (`Decimal`/centavos). |
| Datos de entrada (F-11/F-14) | Crítica | `datos` (cuentas 2024/2025, datos complementarios) disponibles y validados (cuadre F-11/T-04/NF-03). |
| Ecuación 4-1 del RNF (D-07) | Crítica | Fórmula ya implementada en fase 4; la sensibilidad solo la reutiliza. |
| SQLite (supuestos por escenario) | De apoyo | Persistencia opcional de supuestos (`escenario IN ('pesimista','base','optimista','personalizado')`); el núcleo funciona en memoria (D-01). |
| GUI / gráficos (T-11/T-12) | **No bloqueante** | El gráfico de escenarios y el tornado pueden esperar a la GUI; esta fase entrega **los datos**. |

**Gate de entrada a la fase 5 (debe pasar antes de empezar):**

1. `proyectar(datos, supuestos)` es callable con un `supuestos` completo y con *overrides* parciales (los no indicados toman valor base).
2. Es **determinista**: dos llamadas idénticas → resultados idénticos (requisito base del tornado y de NF-09).
3. Resultado serializable a JSON sin pérdidas (centavos/`Decimal` como cadenas).
4. Smoke test: un escenario base reproduciendo las cifras de fase 4 (pro-forma I cuadra; DPP ajustado = RNF, §A.6).

Si el gate no pasa → la fase 5 **no inicia**; se regresa a la fase 4.

---

## 3. Requisitos cubiertos

| ID | Requisito (New/requisitos.md) | Qué entrega esta fase |
|---|---|---|
| **F-13** | §A.1 — Panel con ≥6 supuestos editables (los 7 de §A.4); efecto inmediato en utilidad neta, RNF, saldo de efectivo, ROE y razón circulante; tres escenarios en tabla y gráfico; por escenario: utilidad neta, margen de utilidad, RNF (ec. 4-1), DPP del balance pro-forma I, ROE, razón circulante y deudas/activos totales | Núcleo: 7 supuestos + runner de escenarios + métricas por escenario. Gráfico: datos listos; render en GUI (fuera de esta fase) |
| **F-15** | §A.1 — Impacto por variable (tornado): mayor impacto en utilidad neta y en RNF, una variable a la vez con las demás en base; gráfico de tornado **o tabla de datos** | Núcleo: cálculo tornado determinista + estructura de datos para gráfico futuro |
| **NF-05** | §A.5 — Datos "en vivo": al cambiar un dato o supuesto, todos los resultados derivados se recalculan | Sensibilidad = llamadas frescas a `proyectar` en cada cambio; sin caché de resultados obsoletos |
| **§A.4** | §A.4 — Escenarios de sensibilidad (7 variables × pesimista/base/optimista) | Tabla §A.4 **exacta** como fuente de defaults/rangos de los supuestos |
| NF-07 / NF-08 / NF-09 | §A.5 — Núcleo sin I/O de usuario; CLI y GUI sobre la misma API; operación determinista entradas→resultados serializables | Toda la lógica vive en el núcleo; la CLI expone la operación para pruebas automáticas |
| NF-03 / §A.6 | Cuadre visible del balance pro-forma | Cada escenario valida: balance pro-forma cuadra y DPP ajustado = RNF |

---

## 4. Modelo de supuestos (los 7 de §A.4)

Todos los supuestos son **editables** (F-11/F-13), se almacenan como `Decimal` (nunca `float`) y se mapean a las **entradas de `proyectar(datos, supuestos)`**. Rangos = extremos pesimista/optimista de §A.4; default = valor base de §A.4.

**Tabla §A.4 (exacta, fuente de defaults y rangos):**

| Variable | Pesimista | Base | Optimista |
|----------|-----------|------|-----------|
| Crecimiento de ventas (Pro-forma I) | 6 % | 12 % | 18 % |
| Costo de ventas / ventas netas | 70.0 % | 67.4 % | 65.0 % |
| Gastos de operación variables / ventas netas | 22.0 % | 20.8 % | 19.5 % |
| Periodo promedio de cobranza | 60 días | 50 días | 45 días |
| Rotación del inventario | 5.5 veces | 6.5 veces | 7.0 veces |
| Razón de pago de dividendos | 50 % | 40 % | 30 % |
| Activos fijos que crecen con las ventas | 100 % | 50 % | 0 % |

### 4.1 Mapeo supuesto → entrada de `proyectar` → efecto

| # | Supuesto (clave en `supuestos`) | Tipo/rango (§A.4) | Mapeo a la proyección (sin duplicar lógica) | KPIs de F-13 que afecta |
|---|---|---|---|---|
| 1 | `crecimiento_ventas` | % : 6–18, default 12 | `ΔS` = ventas₂₅ × g; entra al ER y BG pro-forma y al término `(A/S)(ΔS) − (L/S)(ΔS)` de la ec. 4-1 | UN, RNF, efectivo, ROE, RC |
| 2 | `pct_costo_ventas` | % ventas : 65.0–70.0, default 67.4 | Sustituye "costo de ventas = mismo % de ventas que 2025" (§A.3) en el ER pro-forma | UN, margen, RNF (vía UN/PS₂), ROE |
| 3 | `pct_gastos_variables` | % ventas : 19.5–22.0, default 20.8 | Sustituye el % de gastos variables de operación; el resto de gastos/partidas fijas siguen §A.3 | UN, margen, RNF, ROE |
| 4 | `ppc_dias` (periodo promedio de cobranza) | días : 45–60, default 50 | CxC netas pro-forma = ventas netas₂₆ × PPC ÷ 360 (año comercial 360, §A.2); activo espontáneo §A.3 — **ver P-05** | RNF (A/S), RC, efectivo |
| 5 | `rotacion_inventario` | veces : 5.5–7.0, default 6.5 | Inventario pro-forma = costo de ventas₂₆ ÷ rotación; activo espontáneo §A.3 — **ver P-04** | RNF (A/S), RC, efectivo |
| 6 | `razon_dividendos` (D) | % UN : 30–50, default 40 | Dividendos pro-forma = D × UN; término `PS₂(1 − D)` de la ec. 4-1; utilidades retenidas del BG pro-forma | RNF, efectivo, RC (vía capital) |
| 7 | `pct_af_crecen` (activos fijos con ventas) | % : 0–100, default 50 | Fracción del crecimiento aplicada a activos fijos netos (100 % = plena capacidad, 0 % = capacidad ociosa) — **ver P-06**; entra como activo espontáneo "a plena capacidad" (§A.3) | RNF (A/S), RC, efectivo |

**Reglas del modelo:**

- **Supuestos no listados** se mantienen en §A.3 (partidas fijas = 2025, ISR 25 %, pérdidas extraordinarias 0, demás cuentas sin cambio, RNF se financia con DPP). Esta fase **no** los toca.
- Un *override* parcial en `proyectar` cambia solo las claves indicadas; el resto queda en valor base (permite el tornado de una variable a la vez).
- **Rangos de edición:** el núcleo valida que el valor esté dentro del rango pesimista–optimista de §A.4 (o lo marca como escenario `personalizado`); la interfaz solo traduce la acción del usuario (NF-07).
- **KPIs derivados** (no son supuestos, se recalculan siempre): utilidad neta, margen de utilidad (UN ÷ ventas netas, razón 1 §A.2), RNF (ec. 4-1), DPP del balance pro-forma I, ROE (razón 3), razón circulante (razón 9), deudas/activos totales (razón 11), saldo de efectivo — **definición de "saldo de efectivo" pendiente de P-07**.

---

## 5. Diseño

### 5.1 Runner de escenarios (F-13)

```
sensibilidad_escenarios(datos, tabla_a4) -> ResultadoEscenarios
  para cada escenario en (pesimista, base, optimista):
      supuestos_i = tabla_a4[escenario]          # los 7 supuestos de §A.4
      proy_i = proyectar(datos, supuestos_i)      # UNA llamada; sin lógica de pro-forma propia
      kpis_i = extraer_kpis(proy_i)               # ver 5.3
      validar_cuadre(proy_i)                      # NF-03: BG pro-forma cuadra; DPP = RNF
  return ResultadoEscenarios (3 filas + tabla §A.4)
```

- **Efecto inmediato (NF-05):** el panel (CLI/GUI) llama a `sensibilidad_escenarios` o a `proyectar` con el supuesto editado **en cada cambio**; no se cachean resultados derivados. La interfaz nunca calcula: solo invoca el núcleo y repinta (NF-07).
- **No duplicar pro-forma:** cero fórmulas de ER/BG/RNF en este módulo; solo composición de `supuestos`, llamada a `proyectar` y extracción de KPIs.

### 5.2 Cálculo tornado — una variable a la vez (F-15)

```
sensibilidad_tornado(datos, tabla_a4) -> ResultadoTornado
  base = tabla_a4.base                                  # los 7 en valor base
  for v in tabla_a4 (orden fijo: 1..7):                 # determinismo
      s_pes = base con solo v = pesimista
      s_opt = base con solo v = optimista
      p_pes = proyectar(datos, s_pes)                   # 2 llamadas por variable
      p_opt = proyectar(datos, s_opt)
      for métrica in (utilidad_neta, rnf):              # F-15: UN y RNF
          delta_métrica = valor(s_opt) − valor(s_pes)   # amplitud del impacto
  return filas ordenadas por |delta| descendente por métrica
```

- **Una variable a la vez:** las otras 6 permanecen exactamente en valor base (verificable en la salida: campo `supuestos_aplicados` por corrida).
- **Determinista:** sin aleatoriedad; orden fijo de variables; misma entrada → misma salida (NF-09). Idéntico entre CLI y GUI (NF-08).
- **Volumen de llamadas:** 3 (escenarios) + 7 × 2 (tornado) + 1 (base ya incluida) ≈ 17 llamadas a `proyectar` — despreciable; no justifica optimización ni paralelismo.
- **Interpretación:** el tornado es *one-at-a-time*; no captura interacciones entre variables (p.ej. P-04/P-05). Documentar este límite en el resultado (`nota`), no ocultarlo.
- **Gráfico:** el núcleo entrega solo **datos**; el SVG/barras del tornado y de escenarios es tarea de la GUI posterior (F-13 pide "gráfico o tabla de datos" — esta fase cumple con la tabla + datos serializados).

### 5.3 Estructura de resultados JSON (serializable, NF-09)

Salida única de la operación del núcleo; `Decimal`/centavos serializados como **cadenas** (sin floats). Incluye datos listos para gráficos futuros:

```json
{
  "version": 1,
  "tabla_a4": {
    "crecimiento_ventas":       {"pesimista": "0.06",  "base": "0.12",  "optimista": "0.18"},
    "pct_costo_ventas":         {"pesimista": "0.700", "base": "0.674", "optimista": "0.650"},
    "pct_gastos_variables":     {"pesimista": "0.220", "base": "0.208", "optimista": "0.195"},
    "ppc_dias":                 {"pesimista": "60",    "base": "50",    "optimista": "45"},
    "rotacion_inventario":      {"pesimista": "5.5",   "base": "6.5",   "optimista": "7.0"},
    "razon_dividendos":         {"pesimista": "0.50",  "base": "0.40",  "optimista": "0.30"},
    "pct_af_crecen":            {"pesimista": "1.00",  "base": "0.50",  "optimista": "0.00"}
  },
  "escenarios": [
    {
      "nombre": "pesimista",
      "supuestos": { "...los 7 claves...": "..." },
      "kpis": {
        "utilidad_neta": "...",
        "margen_utilidad": "...",
        "rnf_ec_4_1": "...",
        "dpp_balance_proforma": "...",
        "roe": "...",
        "razon_circulante": "...",
        "deudas_activos_totales": "...",
        "saldo_efectivo": "..."
      },
      "cuadre": {"balance_cuadra": true, "dpp_igual_rnf": true}
    },
    { "nombre": "base", "...": "..." },
    { "nombre": "optimista", "...": "..." }
  ],
  "tornado": {
    "utilidad_neta": [
      {"variable": "pct_costo_ventas",
       "valor_pesimista": "...", "valor_base": "...", "valor_optimista": "...",
       "metrica_pesimista": "...", "metrica_base": "...", "metrica_optimista": "...",
       "delta": "...", "impacto_abs": "..."}
    ],
    "rnf_ec_4_1": [ "...mismo formato, 7 filas ordenadas por impacto_abs... " ]
  },
  "graficos_listos": {
    "escenarios": {"eje_x": ["pesimista","base","optimista"], "series": ["utilidad_neta","rnf_ec_4_1","roe","razon_circulante"]},
    "tornado": {"orden_variables_por_impacto": ["..."]}
  },
  "nota": "Tornado one-at-a-time: no modela interacciones entre variables (ver P-04/P-05)."
}
```

### 5.4 Exposición por interfaz (NF-07/NF-08)

- **CLI (NF-09):** operación única `sensibilidad` → imprime/serializa el JSON; es la que ejecutan las pruebas automáticas.
- **Panel F-13 (GUI, posterior):** 7 controles editables + tabla §A.4 + tabla de 3 escenarios + tabla de datos tornado; cada evento de edición = una llamada al núcleo (NF-05).
- Ninguna regla de negocio ni fórmula en la interfaz.

---

## 6. Tareas paso a paso (día 6)

1. **Gate fase 4:** verificar `proyectar(datos, supuestos)` congelada, determinista y serializable (§2). Si falla → detener.
2. **Modelo de supuestos:** definir las 7 claves, tipos `Decimal`, rangos/default de §A.4 y validación de rango; tabla §A.4 como constante de datos (exacta, sin cifras inventadas).
3. **Extracción de KPIs:** función pura `extraer_kpis(proformas)` → los 8 campos de `kpis` (UN, margen, RNF ec. 4-1, DPP, ROE, RC, deudas/activos, saldo de efectivo) leyendo la salida de `proyectar` (cálculo de razones reutiliza el módulo de razones existente, §A.2).
4. **Validación por escenario:** cuadre del BG pro-forma (NF-03) y DPP ajustado = RNF en cada corrida.
5. **Runner de escenarios:** `sensibilidad_escenarios(datos)` → 3 llamadas a `proyectar` + tabla §A.4 + JSON (§5.1).
6. **Tornado:** `sensibilidad_tornado(datos)` → 14 llamadas a `proyectar` (7 × 2), una variable a la vez, métricas UN y RNF, orden determinista (§5.2).
7. **Operación única de núcleo:** componer escenarios + tornado en un solo resultado serializable (§5.3); exponer por CLI (NF-09).
8. **Panel F-13 (mínimo funcional en CLI primero):** 7 supuestos editables con recálculo inmediato de los 5 KPIs de F-13 (NF-05).
9. **Pruebas automatizables (NF-09):** ver §7; correr por CLI.
10. **Handoff GUI:** documentar en el JSON `graficos_listos` los datos para el gráfico de escenarios y el tornado (pendiente de fase de interfaz).

---

## 7. Validaciones y criterios de aceptación

| # | Criterio | Verificación |
|---|---|---|
| 1 | **7 supuestos editables** (F-13 exige ≥6; se dan los 7 de §A.4) | CLI: listar supuestos → 7 claves con rango y default de §A.4 |
| 2 | **Efecto inmediato (NF-05):** cambiar un supuesto recalcula utilidad neta, RNF, saldo de efectivo, ROE y razón circulante **sin resultados obsoletos** | Test: `proyectar` con override de `crecimiento_ventas` → los 5 KPIs cambian respecto a la corrida base; segunda llamada idéntica → idéntico resultado (determinismo) |
| 3 | **3 escenarios × métricas completas** (F-13) | JSON tiene exactamente `pesimista`, `base`, `optimista`; cada uno con los 7 KPIs: utilidad neta, margen de utilidad, RNF (ec. 4-1), DPP del balance pro-forma I, ROE, razón circulante, deudas/activos totales (+ saldo de efectivo) |
| 4 | **Cuadre por escenario** (NF-03/§A.6) | En los 3 escenarios: `balance_cuadra = true` y `dpp_igual_rnf = true` |
| 5 | **Tornado determinista y one-at-a-time** (F-15) | Dos ejecuciones → JSON byte a byte igual; por cada fila, las 6 variables no probadas están en valor base (`supuestos_aplicados` lo prueba); 7 filas por métrica (UN y RNF) |
| 6 | **Tornado identifica máximos** (F-15) | El JSON indica la variable de mayor `impacto_abs` en utilidad neta y en RNF (salida ordenada) |
| 7 | **Tabla §A.4 exacta** | Los valores de `tabla_a4` coinciden cifra por cifra con §A.4 de `New/requisitos.md` (sin inventar cifras) |
| 8 | **Sin floats** | Todo importe/razón en `Decimal`/centavos; JSON con cadenas; ni un `float` en el módulo de sensibilidad |
| 9 | **NF-07/NF-08** | El módulo no importa CLI/GUI; CLI y (luego) GUI producen resultados idénticos sobre la misma API |
| 10 | **NF-09** | Pruebas de los puntos 1–8 se ejecutan por CLI sin GUI y quedan en la suite automatizada |
| 11 | **Sin duplicación de pro-forma** | Revisión: el módulo `sensibilidad/` no contiene fórmulas de ER/BG/RNF; solo llama a `proyectar` |

---

## 8. Riesgos

| ID / origen | Riesgo | Impacto en esta fase | Mitigación |
|---|---|---|---|
| **P-04** (§A.8) | Rotación de inventario base 6.5 vs. real ≈4.35 (2025): **no está confirmado si el supuesto sustituye la regla "inventarios varían con ventas"** en escenarios y cómo interactúa con ella | Cambia inventario pro-forma → razón circulante, A/S y **RNF** en los 3 escenarios y en el tornado (variable `rotacion_inventario`) | Implementar la interpretación provisional documentada (sustitución en escenarios) y marcar `[Confirmar]`; una vez resuelto P-04, solo cambia el mapeo de la clave, no el runner |
| **P-05** (§A.8) | Confirmar que el periodo de cobranza (50 días base, coincide con 2025) **sustituye al % de ventas de las CxC** en escenarios | Igual que P-04 pero para CxC → A/S, RC, RNF, efectivo | Igual: mapeo aislado en `ppc_dias` + `[Confirmar]` |
| **P-06** (§A.8) | Significado exacto de "activos fijos que crecen con las ventas" (100/50/0 %) | Define Δ activos fijos → plena capacidad vs. ociosa, RNF y RC | Interpreta como fracción del crecimiento aplicada a AF netos (§4.1) y confirma; la clave `pct_af_crecen` aísla el cambio |
| **P-07** (§A.8) | **Qué "saldo de efectivo"** se reporta en sensibilidad (caja y bancos es espontánea en Pro-forma I) | El 5.º KPI de F-13 puede no tener definición única | Reportar caja y bancos del BG pro-forma por escenario y documentar la decisión; ajustar si el profesor indica otra |
| **Interacciones** | El tornado OAT no refleja efectos combinados (p.ej. P-04 + P-05 juntos) | El ranking puede sobreestimar/subestimar variables correlacionadas | Incluir `nota` en el JSON (§5.3); no prometer aditividad |
| **Rendimiento / determinismo** | ~17 llamadas a `proyectar`; riesgo si la fase 4 tuviera estado mutable internamente | Corridas no reproducibles romperían F-15 y NF-09 | Gate §2 exige pureza; si `proyectar` muta estado, corregir en fase 4 (bloqueante) |
| **Redondeo** | Acumulado de `Decimal` en margen/ROE/RC | Diferencias de centavos entre CLI/GUI o entre corridas | Política única de redondeo definida en fase 4 y reutilizada; nunca `float` |
| **Cronograma** | La GUI del panel/gráficos no está lista hoy | F-13 pide tabla **y** gráfico | Cumplir con tabla + JSON (`graficos_listos`); gráfico delegado a la fase de GUI sin rediseñar el núcleo |

---

## 9. Definición de terminado (DoD)

- [ ] Gate de fase 4 superado (§2) y registrado.
- [ ] Los **7 supuestos de §A.4** son editables en el panel/CLI, con rangos y defaults **exactos** de §A.4 (tabla §A.4 reproducida sin cifras inventadas).
- [ ] Cambiar cualquier supuesto produce **efecto inmediato** (NF-05) en utilidad neta, RNF, saldo de efectivo, ROE y razón circulante, sin resultados obsoletos.
- [ ] Tabla de **3 escenarios** (pesimista, base, optimista) con las **7 métricas** completas por escenario (UN, margen, RNF ec. 4-1, DPP pro-forma I, ROE, RC, deudas/activos) + saldo de efectivo; balance pro-forma cuadra y DPP = RNF en cada uno.
- [ ] **Tornado F-15** calculado para utilidad neta y RNF: 7 variables, una a la vez, demás en base, determinista; identifica la variable de mayor impacto en cada métrica; datos en JSON listos para el gráfico futuro.
- [ ] Resultado **serializable a JSON** sin `float` (`Decimal`/centavos como cadenas), expuesto por CLI y ejecutable como prueba automatizada (NF-09), sin dependencia de interfaz (NF-07) y con resultados idénticos entre interfaces (NF-08).
- [ ] **Sin lógica de pro-forma duplicada**: todo pasa por `proyectar(datos, supuestos)` (revisión de código del punto 11 de §7).
- [ ] Riesgos P-04/P-05/P-06/P-07 documentados con su interpretación provisional `[Confirmar]`.
- [ ] Suite de pruebas de §7 en verde por CLI.
