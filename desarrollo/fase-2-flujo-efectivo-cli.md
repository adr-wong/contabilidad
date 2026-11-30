# Fase 2 — Flujo de efectivo y CLI mínima (día 3)

> **Proyecto:** Sistema contable — Caso Industrias Plásticas Altamira, S.A. (Parcial 3, 8402 – Administración Financiera, UTP).
> **Fuente autoritativa de requisitos:** `New/requisitos.md` (v2). Este plan cita IDs de esa fuente.
> **Referencia de diseño:** `planteamiento/diseno-c--v2.md` es el diseño viejo en **C** — solo referencia conceptual (hexagonal, SQLite, dinero en enteros). **El sistema ahora es Python 3, no C.** La persistencia sigue siendo **SQLite**.
> **Entrega del examen:** 30-nov-2026 18:00 (§A.7).

---

## 1. Objetivo

Implementar en el día 3 dos entregables acotados:

1. **Estado de Flujo de Efectivo por el método indirecto (F-07)** dentro del núcleo Python: secciones de **operación**, **inversión** y **financiamiento**, **conciliación con el cambio en Caja y bancos** (único renglón de efectivo), **flujo de efectivo libre (FEL)** y las reglas especiales de §A.1/F-07:
   - valores negociables e inversiones a largo plazo → sección de **inversión**;
   - sin ventas ni bajas de activos fijos/intangibles: **el aumento del costo = compras**;
   - **FEL = flujo de operación − compra de activos fijos − dividendos pagados**.
2. **CLI mínima** (argparse, stdlib) que consume **solo la API del núcleo** (NF-07/NF-08), con salida **JSON** y **comparación automática contra los valores esperados de §A.6** (NF-09): desde esta fase las pruebas de flujo se ejecutan por CLI, sin GUI.

Fuera de alcance de esta fase: razones financieras, proyección, sensibilidad, GUI/TUI, gráficos y todo lo de la Parte B.

---

## 2. Dependencias (fase 1) y gate

La fase 2 asume **completada y en verde** la fase 1 (núcleo base), que aporta:

| Dependencia de fase 1 | Uso en esta fase |
|---|---|
| Esquema SQLite + carga de cuentas 2024 y balanza 2025 (50 cuentas) — F-11/T-04 | Entrada de datos del `cargar` |
| F-14: clasificación de las 50 cuentas y cierre (utilidad neta y dividendos contra utilidades retenidas); Debe = Haber = 20,116,250 | Saldos de cierre con los que se deriva el flujo; rubros de clasificación |
| F-06: Estado de Resultados 2024 y 2025 (UAII, utilidad neta, costo de ventas) | Base del método indirecto (partida de partida) |
| F-05: Balance General 2024/2025 y conciliación de utilidades retenidas | ΔCaja y bancos; saldos de activos fijos, valores negociables, deudas, capital |
| Validaciones de cuadre (T-04/NF-03) y API única del núcleo (NF-07) | El flujo se expone por la misma API; los descuadres se marcan igual |
| Convención de dinero: `Decimal` o centavos enteros — **nunca float** | Todos los importes del flujo y del JSON de salida |
| Golden files / pruebas de fase 1 (§A.6 estados 2024/2025) | Se extienden con los golden de flujo |

**Gate de entrada a la fase 2 (todo debe ser verdadero):**

1. `cargar` de fase 1 ingresa 2024 y 2025 sin error de cuadre.
2. ER y Balance 2024 reproducen exactamente las cifras de §A.6 (ventas netas 8,575,000; utilidad neta 458,250; total activos 6,985,250; etc.).
3. ER y Balance 2025 coinciden con §A.6 (ventas netas 9,311,000; utilidad neta 208,500; total activos 7,793,750; capital contable 3,501,750; etc.).
4. Balanza 2025: Debe = Haber = 20,116,250.
5. La API del núcleo es invocable sin interfaz (requisito previo para la CLI, NF-07/NF-09).

Si el gate no se cumple, **no se inicia F-07**: el flujo se deriva de saldos que ya deben estar cuadrados.

---

## 3. Requisitos cubiertos

| ID | Fuente | Qué exige esta fase |
|---|---|---|
| **F-07** | §A.1 | Flujo de efectivo 2025 (y 2024) método indirecto: operación, inversión, financiamiento; concilia con el cambio en Caja y bancos (único renglón de efectivo); valores negociables e inversiones LP en inversión; sin ventas/bajas de activos → aumento del costo = compras; FEL = flujo de operación − compra de activos fijos − dividendos pagados. |
| **NF-03** | §A.5 | Detección **visible** de descuadres: flujo que no concilia con Caja y bancos se reporta como error/advertencia explícita en la salida (JSON `conciliacion.ok = false` + mensaje), nunca silenciosamente. |
| **NF-08** | §A.5 | La CLI y la futura GUI consumen **la misma API del núcleo** y producen resultados idénticos: la CLI no contiene reglas de negocio ni SQL; solo orquesta llamadas al núcleo y serializa. |
| **NF-09** | §A.5 | Operación determinista del núcleo (entradas → resultados serializables en JSON) para pruebas automáticas **sin GUI**: las verificaciones de §A.6 de flujo se ejecutan por CLI. |
| **§A.6 — flujo 2024** | §A.6 | Flujo neto de operación **734,250**; de inversión **(330,000)**; de financiamiento **(277,000)**; aumento en Caja y bancos **127,250**; flujo de efectivo libre **227,250**. Reproducción **exacta**. |
| **§A.6 — flujo 2025** | §A.6 | Conciliación: **337,750 − 437,250 = −99,500** (el flujo 2025 debe conciliar con el cambio en Caja y bancos). |
| **§A.6 — pruebas CLI** | §A.6 | "Pruebas ejecutables por CLI (NF-09)" — el subcomando `validar` de esta fase es el mecanismo. |
| **NF-07** | §A.5 | Separación núcleo/interfaz: la CLI es capa 2; todo el cálculo vive en el núcleo. |
| **NF-10** | §A.5 | Ninguna cifra del flujo se digita a mano: todo se calcula a partir de las cuentas cargadas (los golden de §A.6 son **esperados de comparación**, no datos de entrada). |

---

## 4. Diseño

### 4.1 Módulo de flujo en el núcleo

Nuevo módulo del núcleo (p. ej. `nucleo/flujo.py`), expuesto por la **misma API unificada** del núcleo que ya usa la fase 1 (la que después consumirá la GUI). Firma orientativa:

```
api_flujo_efectivo(año: 2024 | 2025) -> FlujoOut  (o error de negocio)
```

**Entradas** (todas derivadas de datos ya cargados/cerrados en fase 1 — sin nuevas cifras manuales):

- Saldos del Balance 2024 y 2025 (Caja y bancos, valores negociables, inversiones LP, activos fijos netos, pasivos, capital).
- ER 2024/2025 (UAII, depreciación/amortización si consta en las cuentas, utilidad neta).
- Resultado del cierre F-14 (utilidad neta 2025 y dividendos decretados contra utilidades retenidas).
- Clasificación de cuentas de fase 1 (rubro/flujo: `operacion | inversion | financiamiento | efectivo`), heredada del modelo del diseño de referencia (SQLite, columna `flujo`), ajustada a Python.

**Salidas** (`FlujoOut`, serializable a JSON — NF-09):

```json
{
  "anio": 2024,
  "operacion":    { "partidas": [...], "total": "734250" },
  "inversion":    { "partidas": [...], "total": "-330000" },
  "financiamiento": { "partidas": [...], "total": "-277000" },
  "flujo_neto": "127250",
  "caja_fin_anterior": "...",
  "caja_fin_actual": "...",
  "delta_caja": "127250",
  "conciliacion": { "ok": true, "esperado_delta": "127250", "obtenido": "127250", "mensaje": null },
  "flujo_efectivo_libre": "227250",
  "compra_activos_fijos": "...",
  "dividendos_pagados": "..."
}
```

Reglas de cálculo (F-07):

- **Operación:** utilidad neta → ajustes no efectivos (p. ej. depreciación/amortización según cuentas) → variaciones de capital de trabajo (CxC, inventarios, proveedores, gastos acumulados, etc.) → total operación.
- **Inversión:** compra de activos fijos, **valores negociables**, **inversiones a largo plazo**. Como **no hay ventas ni bajas** de activos fijos ni intangibles, **aumento del costo = compras** (no se registra entrada por disposiciones).
- **Financiamiento:** deudas (documentos por pagar, etc.), emisiones/retiros de capital y **dividendos pagados**.
- **Conciliación (NF-03):** `flujo_neto (op + inv + fin) == ΔCaja y bancos (cierre − apertura)`. Si no cuadra: `conciliacion.ok = false` con mensaje visible; la CLI retorna código de salida ≠ 0 en `validar`.
- **FEL:** `flujo de operación − compra de activos fijos − dividendos pagados` (no usa el total de inversión completo: valores negociables e inversiones LP quedan fuera del FEL por definición de F-07).

**Dinero:** importes como `Decimal` con 2 decimales o enteros en centavos; el JSON los emite como **cadenas** para evitar pérdidas. Prohibido `float` en cualquier etapa (NF-10/§7 del diseño de referencia).

### 4.2 CLI mínima (argparse, stdlib)

Un único entry point `python -m contab.cli` (paquete `contab/`, ver fase 1 §5.1) que **solo llama a la API del núcleo** (NF-07/NF-08). Subcomandos:

| Subcomando | Acción | Salida |
|---|---|---|
| `cargar` | Ingresa los datos de entrada (cuentas 2024, balanza 2025, datos complementarios) a SQLite vía API de fase 1. Valida cuadre (T-04) antes de aceptar. | JSON de estado (`ok`, errores de cuadre visibles, NF-03) |
| `calcular` | Corre el núcleo para el año indicado (`--anio 2024|2025`), incluido F-07 (y los estados de fase 1 que el flujo requiere). | JSON completo a stdout (o `--salida archivo.json`) |
| `validar` | Compara la salida de `calcular` contra los **golden files de §A.6**; reporta coincidencia por clave. | JSON de reporte (`clave`, `esperado`, `obtenido`, `ok`) + **exit code 0/1** |

Notas de diseño de la CLI:

- `--base ruta.db` para elegir la base SQLite (una por ejercicio/empresa, como en el diseño de referencia).
- Idioma de mensajes: español; sin reglas contables en la CLI (NF-07): la CLI solo traduce argumentos → llamadas API → impresión JSON.
- Determinismo (NF-09): misma entrada → mismo JSON byte a byte (claves ordenadas, sin timestamps en el cuerpo de resultados).

### 4.3 Golden files de §A.6

Archivos de referencia en, p. ej., `tests/golden/`:

| Archivo | Contenido (solo cifras de §A.6) |
|---|---|
| `flujo-2024.json` | `operacion_total: 734250`, `inversion_total: -330000`, `financiamiento_total: -277000`, `aumento_caja: 127250`, `fel: 227250` |
| `flujo-2025.json` | `delta_caja: -99500` (337,750 − 437,250) y bandera `concilia: true` |
| `flujo-2025-parcial.json` (opcional) | Restricciones internas: `operacion + inversion + financiamiento == delta_caja`; FEL = op − compra AF − div. pagados. §A.6 **no** publica el desglose 2025 por sección: solo se golden-compara el total de conciliación; el desglose se verifica por **identidad interna**, no inventando cifras. |

Los golden contienen **únicamente** valores presentes en §A.6. Ninguna cifra fuera de §A.6 se hardcodea como esperado.

---

## 5. Tareas paso a paso (día 3)

1. **Gate:** ejecutar la batería de fase 1 (§2) y confirmar verde antes de tocar F-07.
2. **Preparar datos de flujo:** verificar en el esquema/cierre F-14 que existen los saldos de Caja y bancos 2023/2024 (apertura 2024), 2024 y 2025, activos fijos, valores negociables, inversiones LP, deudas y dividendos; sin esto F-07 no es derivable.
3. **Implementar `nucleo/flujo.py`:** secciones op/inv/fin con las reglas de §A.1 (indirecto, aumento del costo = compras, VN e inv. LP en inversión), conciliación con ΔCaja (NF-03) y FEL.
4. **Exponer por la API del núcleo:** `api_flujo_efectivo` con el mismo patrón de errores/serialización que el resto de la API (NF-07/NF-08); sin I/O de usuario en el núcleo.
5. **Crear golden files de §A.6** (`flujo-2024.json`, `flujo-2025.json`) transcribiendo solo las cifras publicadas.
6. **Implementar CLI:** subcomandos `cargar`, `calcular`, `validar` con argparse; JSON de salida; códigos de salida 0/1 en `validar`.
7. **Ejecutar y comparar 2024:** `calcular --anio 2024` → `validar` contra golden: 734,250 / (330,000) / (277,000) / 127,250 / FEL 227,250 — **exactos**.
8. **Ejecutar y comparar 2025:** `calcular --anio 2025` → conciliación con ΔCaja = **−99,500** (337,750 − 437,250) y `conciliacion.ok = true`.
9. **Probar NF-03 a mano:** forzar/detectar un caso descuadrado (p. ej. entrada alterada en una copia de la BD) y verificar que `validar`/`calcular` marcan el descuadre visible y salen con error.
10. **Probar NF-08:** invocar la misma función de API desde un script Python mínimo y confirmar JSON idéntico al de la CLI (la GUI futura hará lo mismo).
11. **Documentar en este archivo** cualquier desviación y dejar la batería `cargar → calcular → validar` como comando único de prueba (NF-09).

---

## 6. Validaciones y criterios de aceptación

| # | Criterio | Fuente | Cómo se verifica |
|---|---|---|---|
| V1 | Flujo 2024: operación = **734,250** | §A.6 | `validar` vs golden, exacto |
| V2 | Flujo 2024: inversión = **(330,000)** | §A.6 | ídem |
| V3 | Flujo 2024: financiamiento = **(277,000)** | §A.6 | ídem |
| V4 | Aumento en Caja y bancos 2024 = **127,250** y conciliación `ok` | §A.6, F-07, NF-03 | op+inv+fin = ΔCaja; ΔCaja = golden |
| V5 | FEL 2024 = **227,250** con FEL = op − compra AF − div. pagados | §A.6, F-07 | `validar` + identidad interna |
| V6 | Flujo 2025 concilia: **337,750 − 437,250 = −99,500** | §A.6, F-07 | `conciliacion.ok = true`, ΔCaja exacto |
| V7 | Desglose 2025: op + inv + fin = ΔCaja (identidad); VN e inv. LP en inversión; aumento del costo = compras | F-07 | revisión de código + prueba unitaria; **sin cifras nuevas fuera de §A.6** |
| V8 | Descuadre de flujo visible (NF-03): mensaje + exit ≠ 0 | §A.5 | prueba negativa (V9) |
| V9 | Prueba negativa: alterar un dato de caja en una BD de prueba → `conciliacion.ok = false` y `validar` falla | NF-03, T-04 | ejecución por CLI |
| V10 | CLI sin reglas de negocio: diff de lógica contable = 0 en la CLI; misma API que usará la GUI | NF-07, NF-08 | revisión de código + comparación de JSON CLI vs llamada directa |
| V11 | Pruebas de flujo 100 % automáticas por CLI (sin GUI), deterministas | NF-09, §A.6 | batería `cargar → calcular → validar` en un solo pipeline |
| V12 | Cero floats en importes; JSON con importes como cadenas/centavos | NF-10 | revisión de código / grep de `float` en el módulo |

**Definición de éxito numérico:** los cinco valores 2024 (V1–V5) y la conciliación 2025 (V6) coinciden **exactamente** con §A.6; cualquier diferencia es bloqueante.

---

## 7. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Fase 1 no deja saldos de apertura/cierre de Caja completos (2023→2024→2025) | F-07 no concilia | Gate §2; verificar ΔCaja antes de codificar secciones |
| El desglose 2025 por sección **no está en §A.6** | Tentación de inventar cifras | Solo golden-comparar ΔCaja 2025; el resto por identidad interna (V7) |
| Mezclar "dividendos decretados" (cierre F-14) con "dividendos pagados" (FEL) | FEL 2024 falla (227,250) | Definir en el módulo de dónde sale cada uno; si difieren, usar los pagados en FEL y documentar |
| Floats por descuido en JSON/sumas | Errores de centavos | Decimal/centavos + V12; importes como strings en JSON |
| Reglas de negocio filtradas a la CLI (NF-07/08) | Rehacer al añadir GUI | Regla dura: la CLI solo llama API; code review en paso 10 |
| Conciliación "cuadra" por redondeo o por ajustar a mano el ΔCaja | Falsa aprobación | ΔCaja siempre derivado de saldos de Caja; golden solo de §A.6 |
| Dependencia de la fase 1 atrasada | Bloquea el día 3 | Gate explícito; si falla, atender fase 1 primero (esta fase no arranca) |
| Ambigüedad en composición de "compra de activos fijos" vs. total inversión | FEL o inversión mal clasificados | Inversión = compra AF + VN + inv. LP; FEL descuenta **solo** compra AF y dividendos pagados |

---

## 8. Definición de terminado (DoD)

La fase 2 está terminada cuando **todos** los ítems son verdaderos:

- [ ] Gate de fase 1 (§2) en verde.
- [ ] `nucleo/flujo.py` expuesto por la API del núcleo, sin E/S de usuario ni SQL en la CLI (NF-07).
- [ ] F-07 completo: op/inv/fin, conciliación con ΔCaja, VN e inv. LP en inversión, aumento del costo = compras, FEL.
- [ ] CLI con `cargar`, `calcular`, `validar`, salida JSON y exit codes (NF-08/NF-09).
- [ ] Golden files de §A.6 creados **solo** con cifras publicadas.
- [ ] `validar --anio 2024` reproduce **exactamente** 734,250 / (330,000) / (277,000) / 127,250 / FEL 227,250.
- [ ] `validar --anio 2025` confirma conciliación **−99,500** (337,750 − 437,250).
- [ ] Prueba negativa NF-03: descuadre visible y exit ≠ 0.
- [ ] JSON de la CLI idéntico al de una llamada directa a la API (NF-08).
- [ ] Cero `float` en importes; importes serializados como cadena/centavos.
- [ ] Batería completa `cargar → calcular → validar` ejecutable de punta a punta sin GUI (NF-09, §A.6).
