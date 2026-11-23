# Fase 4 — Proyección Pro-forma I (días 5–6)

> Fuente autoritativa: [`New/requisitos.md`](../New/requisitos.md). Referencia de diseño viejo (C, solo histórico): `planteamiento/diseno-c--v2.md` §7. El sistema es Python 3 + SQLite; el diseño en C no aplica más allá de las reglas de cálculo.

## 1. Objetivo

Implementar en el núcleo la **Proyección 2026 — Pro-forma I (F-12)** por el método del porcentaje de ventas:

- Estado de resultados pro-forma I y balance general pro-forma I basados en los supuestos editables de **§A.3**.
- Cálculo del **RNF con la ecuación 4-1 (D-07 cerrado)** en **dos escenarios**: **plena capacidad** (activos fijos crecen con ventas) y **capacidad ociosa** (activos fijos sin cambio).
- El **balance pro-forma debe cuadrar** y el ajuste en **documentos por pagar debe ser idéntico al RNF** (§A.6: «Balance pro-forma I cuadra; documentos por pagar ajustados = RNF»).
- Exponer una operación pura y determinista **`proyectar(datos, supuestos) -> resultados`** que la fase 5 (sensibilidad F-13 y tornado F-15) podrá llamar repetidas veces sin reescrituras.

Ningún valor se digita a mano (NF-10): todo sale del cálculo sobre las cuentas y supuestos de entrada.

## 2. Dependencias (fases 1–3) y advertencia de delicadeza

**Depende de:**

| Fase | Aporte |
|------|--------|
| 1 — Núcleo | Modelo de datos, SQLite, captura F-11 (cuentas + supuestos editables + validación de cuadre T-04/NF-03), clasificación y cierre F-14 |
| 2 — Estados | ER F-06 (estructura: ventas netas → costo → UAII → ingresos financieros → intereses → extraordinarias → ISR → UN → UPA), Balance F-05 (incluye conciliación de retenidas), Flujo F-07 |
| 3 — CLI, razones, H/V | Interfaz CLI sobre el núcleo (NF-07/NF-08), pruebas por CLI (NF-09), razones F-08, análisis T-11/T-12 |

**Alimenta a:** fase 5 (sensibilidad F-13 + tornado F-15), fase de entregables (F-16, T-13, T-14).

**Advertencia de delicadeza — esta es la fase más frágil del proyecto:**

1. **Cuadre exacto:** el balance pro-forma es un balance de cierre forzado por un *plug* contable (documentos por pagar). Un redondeo mal colocado rompe a la vez `A = L + C` y `DPP = RNF` (los dos criterios de §A.6).
2. **Consistencia de la ec. 4-1:** las razones `A/S` y `L/S` deben construirse con **exactamente el mismo conjunto de cuentas espontáneas** que se escala en el balance; si difieren, el RNF calculado por fórmula no será el que cuadra el balance.
3. **P-04 y P-06 abiertos** (§A.8): deben resolverse o asumirse provisionalmente **antes** de codificar (sección 6).
4. **Contrato para la fase 5:** la firma y el diseño de `proyectar` no deben cambiar al llegar la sensibilidad; solo se agregan *overrides* de supuestos.
5. **Sustentación:** el profesor pedirá cambiar supuestos en vivo (NF-05); todo supuesto de §A.3 debe ser editable y el recálculo inmediato.

## 3. Requisitos cubiertos

| ID | Requisito | Qué se hace en esta fase |
|----|-----------|--------------------------|
| **F-12** | Proyección 2026 — Pro-forma I (% de ventas) | ER pro-forma I + BG pro-forma I + RNF ec. 4-1 en escenarios plena capacidad y capacidad ociosa; supuestos §A.3 editables; balance cuadra; ajuste DPP = RNF |
| **§A.3** | Supuestos de Pro-forma I (todos editables) | Tabla de supuestos base (sección 4) aplicada por `proyectar`; todos pasan por parámetros, nunca hardcodeados |
| **§A.6** | «Balance pro-forma I cuadra; documentos por pagar ajustados = RNF» | Verificación automática en ambas rutas (por partida y agregada); fallo → error visible (NF-03), nunca salida silenciosa |
| **D-07 / ec. 4-1** | `RNF = (A/S)(ΔS) − (L/S)(ΔS) − PS₂(1 − D)` (cerrado) | Implementación en dos formas equivalentes (por partida y agregada) con verificación cruzada (sección 5) |
| **P-04** | Rotación inventario base 6.5 vs. real ≈ 4.35 | Resuelto/Supuesto provisional documentado en la sección 6 |
| **P-06** | «Activos fijos que crecen con las ventas» 100/50/0 % | Resuelto/Supuesto provisional documentado en la sección 6 |
| NF-03 / T-04 | Descuadres visibles / validación de cuadre | La verificación de cuadre del pro-forma se reporta explícitamente en el resultado |
| NF-05 | Datos «en vivo» | `proyectar` es pura: cambiar un supuesto y volver a llamar refleja el cambio |
| NF-07 / NF-08 / NF-09 | Núcleo / interfaces / testeabilidad | Toda la lógica vive en el núcleo; la CLI solo invoca `proyectar` y serializa (JSON); pruebas automatizables por CLI |
| NF-10 | Sin valores digitados a mano | Ratios de 2025 (costo/ventas, gastos variables/ventas) se calculan de los datos |
| F-11 | Supuestos editables | La estructura de entrada de `proyectar` es la misma que captura F-11 (fase 1) |

## 4. Supuestos base (§A.3) y API `proyectar`

### 4.1 Supuestos base §A.3 (todos editables)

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

Notas de implementación de los supuestos (derivadas de §A.3, sin cifras nuevas):

- **Costo variable:** `% CV = costo de ventas 2025 / ventas netas 2025` (calculado, NF-10).
- **Gastos variables:** `% GV = (gastos de operación 2025 − depreciación − amortización − arrendamientos) / ventas netas 2025`; las partidas fijas listadas arriba se proyectan **iguales a 2025**.
- **ISR y D:** porcentajes editables; valores por defecto 25 % y 40 % (§A.3).

### 4.2 Ecuación 4-1 (D-07, cerrado)

```
RNF = (A/S)(ΔS) − (L/S)(ΔS) − PS₂(1 − D)
```

- `S` = ventas netas 2025; `ΔS = S₂ − S₁`.
- `A` = activos espontáneos del escenario (§A.3; **incluye activos fijos netos solo a plena capacidad**).
- `L` = pasivos espontáneos (cuentas por pagar a proveedores y gastos acumulados por pagar).
- `PS₂` = utilidad neta proyectada 2026 (lectura usada: PS₂ = margen × ventas₂), de modo que `PS₂(1 − D)` = incremento de utilidades retenidas. Esta lectura es la que hace consistente la ec. 4-1 con el balance: `RE₂₆ = RE₂₅ + UN₂₆(1 − D)`.

### 4.3 API

```python
def proyectar(datos: DatosProyeccion, supuestos: Supuestos) -> ResultadoProyeccion
```

| Elemento | Contenido |
|----------|-----------|
| **Entrada `datos`** | Resultados 2025 **ya validados y cuadrados** por las fases 1–3 (ER 2025, balance 2025 con clasificación F-14, datos complementarios: acciones). No se recalcula la balanza cruta dentro de `proyectar` (T-04/NF-03 se resuelve antes) |
| **Entrada `supuestos`** | Todos los supuestos §A.3 editables + parámetros de escenario: `g`, `% CV`, `% GV`, `ISR`, `D`, `prop_af` (activos fijos que crecen con ventas: 100/50/0 %, P-06), `regla_inventario` («espontaneo» \| «rotación» + valor, P-04), `regla_cxc` («%_ventas» \| «ppc» + días, punto de inyección de P-05 para la fase 5), `rotacion_inventario` |
| **Salida `resultado`** | ER pro-forma I; BG pro-forma I; RNF (ec. 4-1, forma por partida y agregada); `dpp_ajuste`; banderas `balance_cuadra`, `dpp_igual_rnf`; todo **serializable a JSON** sin floats (`Decimal`/centavos) |

**Propiedades exigidas (NF-07/08/09):** función **pura y determinista** (misma entrada → salida byte idéntica), sin I/O ni estado global, sin dependencia de interfaz. La fase 5 hará `proyectar(datos, supuestos_con_overrides)` en bucle para escenarios y tornado.

## 5. Diseño del algoritmo

### 5.1 Pasos del pro-forma (un escenario)

1. **Validar entradas:** datos 2025 cuadrados; supuestos completos y en rango (p. ej. `0 ≤ D ≤ 1`, `prop_af ∈ {0, 50, 100} %` o rango 0–100 %). Fallo → error explícito (NF-03).
2. **ER pro-forma I:**
   - `ventas₂ = ventas₂₅ × (1 + g)`; `ΔS = ventas₂ − ventas₂₅`.
   - Costo de ventas₂ = `% CV × ventas₂`; gastos variables₂ = `% GV × ventas₂`.
   - Partidas fijas (depreciación, amortización, arrendamientos, intereses, ingresos financieros) = 2025; pérdidas extraordinarias = 0 (§A.3).
   - `UAII₂` → `UAI₂` → `ISR₂ = tasa × UAI₂` → `UN₂` → `UPA₂ = UN₂ / acciones`.
   - **Adición a retenidas** `= UN₂ × (1 − D)` (base del término `PS₂(1 − D)`).
3. **Clasificar el balance 2025** (reutiliza F-14): espontáneos (§A.3), fijos, cuenta de ajuste (DPP), resto sin cambio.
4. **Escalar espontáneos:** cada cuenta espontánea `i`: `valor₂ᵢ = valor₁ᵢ × (1 + ΔS/S)` con su regla (inventario/CxC según `regla_*`); **activos fijos:** `AF₂ = AF₁ × (1 + prop_af × g)` (P-06; ver sección 6).
5. **Demás cuentas** sin cambio respecto a 2025, **excepto** utilidades retenidas (`RE₂₆ = RE₂₅ + UN₂(1 − D)`) y documentos por pagar (paso 7).
6. **RNF — ec. 4-1 en dos formas (verificación cruzada):**
   - **Por partida (principal):** `RNF = Σ Δactivos_espontáneos − Σ Δpasivos_espontáneos − UN₂(1 − D)`. Es la forma discreta de la ec. 4-1 (`(A/S)ΔS = Σ Aᵢ·ΔS/S`) y usa **exactamente los mismos incrementos** que el balance del paso 4.
   - **Agregada (control):** `RNF = (A/S)(ΔS) − (L/S)(ΔS) − PS₂(1 − D)` con aritmética racional/`Decimal` de alta precisión y una sola política de redondeo.
   - Ambas formas deben coincidir (igualdad exacta con la política por partida; en caso contrario, tolerancia de redondeo documentada y acotada).
7. **Ajuste de la cuenta de ajuste:** `DPP₂₆ = DPP₂₅ + RNF` (§A.3: «El RNF se financia con documentos por pagar»).
8. **Verificación de cuadre (§A.6):**
   - `A₂₆ = L₂₆ + C₂₆` en centavos, **exacto** — se cumple por construcción: el cuadre algebraico exige `ΔDPP = ΔA_esp − ΔL_esp − UN₂(1−D)`, que es justamente el RNF del paso 6.
   - `DPP₂₆ − DPP₂₅ = RNF` idéntico.
   - Cualquier fallo → resultado con `balance_cuadra = False` y mensaje visible (NF-03); **nunca** se publica un pro-forma descuadrado como si estuviera bien.
9. **Política de dinero:** sin floats; importes en centavos (`int`) o `Decimal` con contexto fijo; el redondeo se aplica **por partida** con una sola política, y los totales se derivan de las partidas (nunca se redondean por separado) para que el cuadre sea exacto.

### 5.2 Los dos escenarios de F-12

| Escenario | `prop_af` (P-06) | Tratamiento de activos fijos | Efecto en `A/S` |
|-----------|------------------|------------------------------|------------------|
| **Plena capacidad** | 100 % | Espontáneo: `AF₂ = AF₁ × (1 + g)` (§A.3: «a plena capacidad, activos fijos netos») | Incluye activos fijos → RNF mayor |
| **Capacidad ociosa** | 0 % | Sin cambio: `AF₂ = AF₁` | Excluye activos fijos → RNF menor |

F-12 se sirve con **dos llamadas** a `proyectar` (`prop_af = 100` y `prop_af = 0`). El valor intermedio 50 % de §A.4 pertenece a la sensibilidad (fase 5) y ya es soportado por el mismo parámetro.

## 6. P-04 y P-06: resolución o supuesto provisional

> Ambos puntos están abiertos en §A.8. Se resuelven aquí como **supuesto provisional documentado** para desbloquear la codificación; ambos quedan detrás de un interruptor editable para absorber un cambio de criterio del profesor sin tocar la estructura.

### P-04 — Rotación del inventario base (6.5 veces vs. real ≈ 4.35)

**Problema (§A.8/P-04):** con los datos reales, `costo de ventas / inventario total` da ≈ **4.35** en 2025 (≈ 4.83 en 2024), no 6.5. No está claro si el supuesto de rotación sustituye la regla «inventarios varían con ventas» y cómo interactúa con ella.

**Supuesto provisional (a confirmar con el profesor):**

1. **En el Pro-forma I (§A.3) rige la regla espontánea:** los inventarios son activo espontáneo y **crecen con las ventas**. La rotación **no interviene** en el pro-forma base de esta fase.
2. **En la sensibilidad (F-13, §A.4), la variable «Rotación del inventario» sustituye a la regla espontánea** cuando se evalúa: `inventario₂₆ = costo de ventas₂₆ / rotación`. Es decir, en lugar de escalar con ventas, el inventario se fija por la rotación pedida.
3. **Escenario base de sensibilidad:** se usa el valor **6.5** de §A.4 (fuente autoritativa), aceptando la discontinuidad frente al comportamiento real (≈ 4.35 en 2025). *Alternativa anotada:* si el profesor confirma que la rotación solo actúa en escenarios no base, el base usará la regla espontánea y 6.5 quedará como referencia.

**Mecanismo de amortiguación:** `supuestos.regla_inventario ∈ {"espontaneo", "rotacion"}` con valor asociado; fase 4 lo fija en `"espontaneo"` y fase 5 lo cambia por *overrides*. Si cambia el criterio del profesor, solo se toca este interruptor, no `proyectar`.

### P-06 — «Activos fijos que crecen con las ventas» (100/50/0 %)

**Problema (§A.8/P-06):** confirmar el significado exacto del porcentaje.

**Supuesto provisional (a confirmar con el profesor):** el porcentaje `p` es **la fracción del crecimiento de ventas aplicada al activo fijo neto**:

```
AF₂ = AF₁ × (1 + p × g)      con g = ΔS/S, p ∈ {100 %, 50 %, 0 %}
```

- `p = 100 %` → **plena capacidad**: `AF₂ = AF₁ × (1 + g)` — los activos fijos son espontáneos (coincide con §A.3: «a plena capacidad, activos fijos netos»).
- `p = 0 %` → **capacidad ociosa**: `AF₂ = AF₁` — sin cambio.
- `p = 50 %` → intermedio; es el valor **base** de la variable en §A.4 (sensibilidad, fase 5). **F-12 solo reporta 100 % y 0 %** (F-12).

Esta lectura es la que exige la propia §A.3 y hace que los dos escenarios de F-12 sean exactamente los extremos del parámetro.

## 7. Tareas paso a paso (días 5–6)

### Día 5 — núcleo de la proyección

1. Crear el módulo `proyeccion/` en el núcleo (NF-07): tipos `Supuestos`, `DatosProyeccion`, `ResultadoProyeccion` serializables (JSON), importes en centavos/`Decimal` (sin floats).
2. Mapeo de cuentas 2025 → espontáneas / fijas / ajuste / sin cambio, **reutilizando la clasificación F-14** (no duplicar criterios).
3. Implementar el **ER pro-forma I** (paso 2 de la sección 5) con ratios `% CV` y `% GV` calculados de los datos (NF-10).
4. Implementar la **ec. 4-1 en las dos formas** (por partida y agregada) + prueba unitaria de equivalencia entre ambas.
5. Documentar/ajustar la política de redondeo por partida (paso 9) y sus pruebas.

### Día 6 — balance, escenarios e integración

6. Implementar el **balance pro-forma I** con escalado de espontáneos y el *plug* `DPP₂₆ = DPP₂₅ + RNF` (pasos 4–7).
7. Implementar la **verificación de cuadre** (paso 8): `A = L + C` exacto y `DPP = RNF`; fallo → error visible (NF-03).
8. Ejecutar F-12 en los **dos escenarios** (`prop_af` 100 % y 0 %) con una sola función.
9. Integrar en la **CLI** (NF-08): comando que llama `proyectar` y emite JSON (NF-09); sin lógica de negocio en la interfaz.
10. Pruebas automatizables por CLI: cuadre, `DPP = RNF`, determinismo (misma entrada → salida idéntica).
11. Dejar el contrato de supuestos preparado para la fase 5 (`regla_inventario`, `regla_cxc`, `prop_af`, todos los overrides de §A.4).
12. Revisar que P-04/P-06 quedaron reflejados en el código vía interruptores (esta sección 6).

## 8. Validaciones y criterios de aceptación

| # | Criterio | Cómo se verifica |
|---|----------|------------------|
| 1 | **El balance pro-forma cuadra** en ambos escenarios: `A₂₆ = L₂₆ + C₂₆` exacto en centavos | Aserción en núcleo + prueba CLI (§A.6) |
| 2 | **`DPP ajustado = RNF`** en ambos escenarios: `DPP₂₆ − DPP₂₅ ≡ RNF` | Por construcción (sección 5) + prueba que lo comprueba en la salida |
| 3 | **Ec. 4-1 reproducida:** la forma agregada `(A/S)(ΔS) − (L/S)(ΔS) − PS₂(1 − D)` coincide con la forma por partida (tolerancia de redondeo documentada) | Prueba unitaria de equivalencia |
| 4 | **§A.6 «donde aplique»:** los goldens 2024/2025 de las fases 1–3 siguen pasando (insumo intacto) y el ítem pro-forma de §A.6 (cuadre + DPP = RNF) pasa por CLI | Suite de pruebas de fases 1–4 |
| 5 | **Determinismo (NF-09):** `proyectar(datos, supuestos)` dos veces → JSON byte idéntico; sin floats en la salida | Prueba de repetición + revisión de tipos |
| 6 | **Supuestos §A.3 todos editables (F-11/NF-05):** cambiar cualquier supuesto y volver a llamar cambia los resultados sin datos obsoletos | Prueba de sensibilidad mínima (adelanto de fase 5) |
| 7 | **Sin cifras digitadas (NF-10):** ratios y proyecciones derivados de las cuentas de entrada | Revisión + prueba con datos distintos |
| 8 | **Descuadre visible (NF-03):** si la verificación falla, el resultado lo dice explícitamente | Prueba negativa (supuesto inválido forzado) |
| 9 | **Determinismo de escenarios:** F-12 reporta exactamente plena capacidad (100 %) y capacidad ociosa (0 %) | Prueba CLI de F-12 |

## 9. Riesgos

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Redondeo por partida rompe `A = L + C` o `DPP = RNF` | Falla §A.6 | Totales derivados de partidas; DPP como residuo definido = RNF; una sola política de redondeo (sección 5, paso 9) |
| `A/S` de la ec. 4-1 ≠ conjunto escalado en el balance | RNF que no cuadra | Calcular ambas formas del **mismo** mapa de espontáneos; prueba de equivalencia |
| P-04/P-06 cambian de criterio en la sustentación | Retrabajo | Supuestos provisionales documentados (sección 6) + interruptores `regla_inventario` y `prop_af` |
| Duplicar lógica con fase 5 | Bugs de divergencia | `proyectar` pura y única; fase 5 solo agrega *overrides* y bucles |
| RNF negativo → `DPP₂₆` por debajo de cero | Saldo negativo (D-03) | Presentar tal cual con advertencia `saldo_anomalo`; no reclasificar (D-03) |
| Valores base de §A.4 (p. ej. 67.4 %, 20.8 %) no coinciden exactamente con los % calculados de 2025 | Confusión en fase 5 | Fase 4 rige §A.3 (calcular desde datos); fase 5 documentará si los overrides usan el valor de §A.4 o el calculado |
| Costos de fase 4 sobre la fase 5 (re-ejecutar pro-forma por escenario/tornado) | Rendimiento | `proyectar` sin I/O ni recálculo de la balanza base; solo se reescalan espontáneos |

## 10. Definición de terminado (DoD)

- [ ] `proyectar(datos, supuestos) -> resultados` implementada en el núcleo: **pura, determinista, serializable, sin floats** (NF-07/NF-09).
- [ ] ER pro-forma I y balance general pro-forma I generados con **todos los supuestos §A.3 editables** (F-11/NF-05).
- [ ] **RNF por ec. 4-1 (D-07)** en los **dos escenarios** (plena capacidad 100 % / capacidad ociosa 0 %), con verificación forma por partida vs. agregada.
- [ ] **Balance pro-forma cuadra exacto** y **DPP ajustado = RNF** en ambos escenarios (§A.6) — verificado por pruebas de núcleo **y** CLI.
- [ ] Prueba de **determinismo** (misma entrada → salida idéntica) en verde.
- [ ] **P-04 y P-06** resueltos como supuesto provisional y documentados en la sección 6, con sus interruptores implementados.
- [ ] Contrato de supuestos listo para la fase 5: `prop_af`, `regla_inventario`, `regla_cxc` y los overrides de §A.4 sin cambios de firma posteriores.
- [ ] Suite de pruebas de las fases 1–3 sigue en verde (goldens 2024/2025 intactos) y comando de verificación del proyecto (lint + tests, según lo definido en fase 1) en verde.
- [ ] Interfaz CLI invoca el núcleo sin lógica de negocio embebida (NF-08); ninguna cifra digitada a mano (NF-10).
