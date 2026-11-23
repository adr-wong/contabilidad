# Fase 1 — Núcleo base y datos de entrada (Plan de desarrollo)

> **Proyecto:** Sistema contable — Caso Industrias Plásticas Altamira, S.A. (Parcial 3, UTP, 8402 Administración Financiera).
> **Entrega:** lunes 30-nov-2026 antes de las 18:00. Moneda US$; año comercial 360 días; ISR 25 %; 200,000 acciones (VN US$5.00).
> **Fuente autoritativa de requisitos:** `New/requisitos.md` (v2). Referencia de diseño histórico: `planteamiento/diseno-c--v2.md` (**diseño en C — solo referencia**; el sistema es **Python 3**, persistencia con el módulo stdlib `sqlite3`).
> **Alcance de este documento:** día 1–2 del plan. Todo lo demás depende de esta fase; **no se avanza a fase 2 sin cuadre**.

---

## 1. Objetivo

Construir el **núcleo de cálculo** del sistema y el **conjunto de datos de entrada** verificado, de modo que:

1. Las 50 cuentas de la balanza 2025, los estados 2024 (con balance comparativo 2023) y los datos complementarios 2025 vivan en archivos JSON versionables y en tablas SQLite.
2. El sistema **clasifique** cada cuenta (F-14) y **cierre** la utilidad neta y los dividendos decretados contra utilidades retenidas (F-14).
3. Se generen por cálculo —nunca con cifras digitadas a mano (NF-10)— el **Estado de Resultados** y el **Balance General** de 2024 y 2025 (F-06, F-05), con validaciones de cuadre visibles (T-04, NF-03).
4. Se reproduzca **toda la tabla §A.6** (2024 y 2025) como primera prueba, ejecutable por CLI con entradas y salidas serializables en JSON (NF-09), bajo una arquitectura de núcleo sin E/S de usuario (NF-07).

Resultado: una base **cuadrada y verificada** sobre la cual se apoyan razones (F-08), análisis horizontal/vertical (T-11/T-12), flujo 2025 (F-07), pro-forma (F-12) y sensibilidad (F-13).

---

## 2. Dependencias y puerta de salida (gate)

### 2.1 Dependencias de entrada

| Dependencia | Detalle | Estado |
|---|---|---|
| PDF del caso (`Parcial N° 3 – Caso Industrias Plásticas Altamira v1.pdf`) | Única fuente de cifras: §1 estados 2024, §2 balanza 50 cuentas 2025, §2.1 datos complementarios | Disponible |
| `New/requisitos.md` (v2) | IDs y criterios de aceptación §A.6 | Disponible |
| Python 3 + `sqlite3` + `decimal` (stdlib) | Sin dependencias externas obligatorias en fase 1 | Disponible |
| Decisión de dinero (§4.4) | `decimal.Decimal` en núcleo / centavos en SQLite | **Cerrar en día 1** |

### 2.2 Dependencias de salida (qué desbloquea esta fase)

| Fase posterior | Se apoya en fase 1 vía |
|---|---|
| F-07 Flujo 2025 | ER y balance 2024/2025 + datos complementarios (§2.1) |
| F-08 13 razones + DuPont | ER y balance 2024/2025, clasificación de cuentas |
| T-11 / T-12 Horizontal y vertical | Mismas cuentas clasificadas de ambos años |
| F-12 Pro-forma I / RNF | Estados 2025 cerrados + supuestos (fase propia) |
| F-13 / F-15 Sensibilidad y tornado | Salida de F-12 sobre la base de fase 1 |

### 2.3 Puerta de salida (gate)

| Condición de paso a fase 2 | Evidencia obligatoria |
|---|---|
| Balanza 2025: Debe = Haber = **20,116,250** (T-04) | Salida JSON de la validación |
| Cierre F-14 correcto: retenidas 2025 = **2,101,750** | Salida JSON del cierre |
| §A.6 2024 **y** 2025 reproducidos por completo (todas las filas) | Reporte de prueba `prueba-a6` en verde (exit 0) |
| Activos = Pasivos + Capital en 2024 y 2025 (NF-03) | Indicador de cuadre en el JSON de resultados |
| Pruebas ejecutables por CLI sin GUI (NF-09) | Comando documentado + log |

**Regla:** si alguna fila de §A.6 no cuadra, **no se inicia fase 2**; se corrige la base (datos, clasificación, cierre o cálculo) y se reejecuta el gate completo. Los valores esperados de §A.6 **solo** viven en el fixture de pruebas, nunca como entrada de cálculo (NF-10).

---

## 3. Requisitos cubiertos

| ID requisito | Qué se hace en fase 1 | Dónde queda (§) |
|---|---|---|
| **F-14** Clasificación y cierre contable | Catálogo con clasificación de las 50 cuentas (circulante, fijo, otros activos, pasivo circulante, largo plazo, capital, ingreso, costo, gasto); motor de cierre que traslada utilidad neta y dividendos decretados contra utilidades retenidas; validación Debe = Haber = 20,116,250. Sin Diario/Mayor completos. | 4.3, 4.5, 5, 6 |
| **F-06** Estado de Resultados 2025 (y 2024) | Generación por cálculo: ventas brutas, devoluciones, ventas netas, costo de ventas (materiales + MOD + CIF), utilidad bruta, gastos de operación, UAII, ingresos financieros, intereses, pérdidas extraordinarias, UAI, ISR 25 %, utilidad neta, UPA. | 4.5, 5, 6, 7 |
| **F-05** Balance General 2025 comparativo con 2024 | Agrupación por clasificación (circulante/fijo/otros activos/pasivo circulante/largo plazo/capital), subtotales calculados y conciliación de utilidades retenidas: saldo 2024 + UN 2025 − dividendos = saldo 2025. | 4.5, 5, 6, 7 |
| **T-04** Validación de cuadre | Rechazo/alerta antes de generar estados si Debe ≠ Haber o Activos ≠ Pasivos + Capital; prueba negativa incluida. | 4.5, 7 |
| **NF-03** Detección visible de descuadres | Resultados siempre incluyen objeto `cuadre` con `ok` y lista de errores legibles (serializables). | 5, 7 |
| **NF-07** Separación núcleo / interfaz | Paquete `nucleo/` sin E/S de usuario, sin `sqlite3`, sin rutas de archivo; adaptadores (`datos/`, `persistencia/`, `cli/`) separados. | 5 |
| **NF-08** Interfaces múltiples | API del núcleo pura (dict/dataclass → dict); la CLI de fase 1 es el primer consumidor; una GUI futura no requerirá cambios en el núcleo. | 5 |
| **NF-09** Testeabilidad automatizada | Operación determinista `calcular_todo(dataset) → resultado`; JSON de entrada y salida; prueba §A.6 ejecutable por CLI con código de salida 0/1. | 5, 6, 7 |
| **NF-10** Sin valores digitados a mano | Subtotales, totales, ISR, UPA, cierre y conciliaciones se derivan de las cuentas; los valores §A.6 solo se usan como aserciones. | 4, 7 |
| **§A.6** Criterios de aceptación | Fixture golden con ambas tablas + "otras verificaciones" aplicables a fase 1; gate de paso (§2.3). | 7 |

---

## 4. Modelo de datos

### 4.1 De dónde salen los datos (PDF del caso)

| Fuente en el PDF | Pág. | Contenido | Archivo propuesto |
|---|---|---|---|
| §1.1 Estado de resultados 2024 | 2–3 | Líneas del ER 2024 (ventas → utilidad neta) | `datos/estados-2024.json` (bloque `resultados`) |
| §1.2 Balance general 2024 (comparativo 2023) | 3–4 | Cuentas de balance 2024 y 2023 **en bruto** (sin subtotales: "Activos fijos netos" es subtotal, se recalcula) | `datos/estados-2024.json` (bloque `balance_2024`, `balance_2023`) |
| §1.3 Flujo de efectivo 2024 | 4–5 | **No es entrada**: es parte del golden §A.6; se recalcula | `tests/golden/a6-esperado.json` |
| §2 Balanza de comprobación 2025 (50 cuentas) | 5–6 | 50 renglones con Debe/Haber, orden alfabético, antes del cierre; totales 20,116,250 | `datos/balanza-2025.json` |
| §2.1 Datos complementarios 2025 | 7 | Acciones 200,000; ventas por producto (1,160,000 garrafones × US$4.50; 480,000 cubetas × US$9.00); reglas de flujo (sin ventas/bajas de activos fijos ni intangibles; valores negociables e inversiones → inversión; caja único efectivo; arrendamientos único cargo fijo; UAII = utilidad de operación) | `datos/complementarios-2025.json` |
| §3 Promedios de la industria | 7 | Benchmark de las 13 razones | **No es fase 1** (va en fase F-08) |
| §4 Supuestos pro-forma I | 7–8 | Supuestos de proyección | **No es fase 1** (va en fase F-12) |
| §5 Análisis de sensibilidad | 8 | Escenarios | **No es fase 1** (va en fase F-13) |
| `New/requisitos.md` §A.6 | — | Valores esperados 2024 y 2025 | `tests/golden/a6-esperado.json` (solo aserciones) |

Constantes del caso (US$, 360 días, ISR 25 %, 200,000 acciones VN US$5.00) se registran en `datos/complementarios-2025.json` como metadatos del dataset.

### 4.2 Archivos de entrada (JSON)

| Archivo | Contenido mínimo | Validación de carga |
|---|---|---|
| `datos/catalogo-cuentas.json` | Uniones de cuentas 2023/2024/2025: `nombre`, `tipo`, `clasificacion`, `naturaleza`, `contra`, `rubro` (opcional fase 1) | Nombre único; clasificación en el catálogo de 9 valores de F-14; cobertura 50/50 para 2025 |
| `datos/balanza-2025.json` | 50 filas `{n, cuenta, debe, haber}` (importes enteros en centavos o texto decimal, §4.4) | ΣDebe = ΣHaber = 20,116,250 (T-04); toda cuenta existe en el catálogo |
| `datos/estados-2024.json` | Cuentas P&L 2024 (§1.1) + cuentas de balance 2024 y 2023 (§1.2, en bruto) | Cuentas en bruto suman a los totales publicados; sin subtotales digitados (NF-10) |
| `datos/complementarios-2025.json` | Acciones, ventas por producto, reglas §2.1, constantes | Acciones > 0; producto de ventas = 9,540,000 (§A.6) |
| `tests/golden/a6-esperado.json` | Tablas §A.6 2024 y 2025 + verificaciones aplicables a fase 1 | **Fixture de prueba**: nunca se carga como entrada de cálculo |

Política: JSON como fuente canónica (versionable en git, serializable para NF-09); SQLite como persistencia de trabajo (§4.3). Un cargador único convierte JSON → estructuras del núcleo con validación de forma **antes** de calcular.

### 4.3 Esquema SQLite propuesto (fase 1)

Todas las tablas en el esquema (`persistencia/esquema.sql`); solo la capa de repositorio emite SQL (NF-07).

| Tabla | Columnas | Notas |
|---|---|---|
| `dataset` | `id` PK, `nombre`, `fuente_pdf`, `anio_base`, `creado_en` | Un dataset = una carga verificada del caso |
| `catalogo_cuentas` | `id` PK, `dataset_id` FK, `nombre` UNIQUE, `tipo` CHECK (`A,P,C,I,K,G`), `clasificacion` CHECK (los 9 valores F-14), `naturaleza` CHECK (`D,A`), `contra` CHECK (0,1), `rubro` NULL | Clasificación = dato maestro; cobertura validada por código |
| `saldos` | `dataset_id` FK, `anio` (2023/2024/2025), `cuenta_id` FK, `debe` INTEGER centavos, `haber` INTEGER centavos, PK (`dataset_id`,`anio`,`cuenta_id`) | Importes en centavos enteros (§4.4); sin floats |
| `cierre` | `dataset_id`, `anio`, `utilidad_neta`, `dividendos_decretados`, `retenidas_inicial`, `retenidas_final`, `ok` | Resultado del cierre F-14 por año |
| `resultado_estado` | `dataset_id`, `anio`, `clave` (p. ej. `ventas_netas`, `uaii`, `isr`), `valor` INTEGER centavos | ER calculado, reutilizable por fases posteriores |
| `balance_linea` | `dataset_id`, `anio`, `seccion` (`circulante`,`fijo`,`otros_activos`,`pasivo_circulante`,`largo_plazo`,`capital`), `clave`, `valor` | Subtotales derivados, nunca digitados |
| `validacion` | `dataset_id`, `codigo` (p. ej. `DEBE_HABER`, `A_PC`, `RETENIDAS`), `esperado`, `obtenido`, `ok` | Evidencia del gate (NF-03) |

Fuera de fase 1 pero previsto en el mismo esquema (no se implementan ahora): `supuestos`, `benchmark_industria`, `flujo_linea`.

### 4.4 Dinero: decisión

**Decisión: `decimal.Decimal` en el núcleo; `INTEGER` en centavos en SQLite.**

| Capa | Tipo | Justificación |
|---|---|---|
| Núcleo de cálculo | `decimal.Decimal` (stdlib), con cuantización a 2 decimales en frontera | Aritmética decimal exacta: `Debe = Haber` y `A = P + C` se comparan sin tolerancias; sin errores de binario (NF-10 exige precisión, no redondeos fantasma) |
| SQLite | `INTEGER` centavos | Comparación, suma y orden exactos en SQL; mismo criterio que el diseño de referencia (P5: dinero entero, nunca punto flotante) |
| JSON de entrada/salida | Texto decimal (`"8575000.00"`) o enteros de centavos, **nunca números JSON con punto flotante** | `json.dumps` no serializa `Decimal`; convertir a string evita que un `float` se cuele por accidente |
| Tasas/razones (futuro) | `Decimal` (p. ej. `0.25`), UPA redondeada a 2 decimales half-up | §A.6: UPA 2.29 y ≈1.04; ISR = UAI × 25 % |

Prohibido `float`/`double` en el paquete `nucleo/` (verificado por grep en el DoD).

### 4.5 Clasificación y cierre (F-14)

**Clasificación.** Cada cuenta del catálogo recibe uno de los 9 valores de F-14: `circulante`, `fijo`, `otros_activos`, `pasivo_circulante`, `largo_plazo`, `capital`, `ingreso`, `costo`, `gasto`. La clasificación es **dato maestro** (no es una cifra; NF-10 no aplica) y el motor **valida cobertura 50/50** antes de calcular. Casos especiales (transcribir del PDF §2 en el día 1):

| Cuenta (PDF §2) | Clasificación | Tratamiento |
|---|---|---|
| Depreciación acumulada | `fijo` + `contra=1` | Netea activos fijos en el balance |
| Amortización acumulada de intangibles | `otros_activos` + `contra=1` | Netea intangibles |
| Estimación para cuentas incobrables | `circulante` + `contra=1` | Netea cuentas por cobrar |
| Devoluciones y descuentos sobre ventas | `ingreso` + `contra=1` | Reduce ventas netas (F-06) |
| Dividendos decretados | `capital` + `contra=1` | Se cierra contra utilidades retenidas |
| Impuesto sobre la renta del periodo | `gasto` | Línea de ISR del ER (F-06) |
| Arrendamientos | `gasto` | Cargo fijo (base de la razón 13, fase F-08) |
| Pérdidas extraordinarias | `gasto` | Resta antes de ISR |
| Utilidades retenidas (saldo al 1-ene-2025) | `capital` | Punto de partida del cierre |
| Inversiones a largo plazo | `otros_activos` | §2.1: se clasifica en inversión (F-07, fase posterior) |

**Cierre (F-14), año 2025** — operación determinista sobre saldos ya clasificados:

1. ER → utilidad neta 2025 (F-06) = **208,500** (§A.6).
2. Utilidades retenidas: saldo inicial **1,976,250** (cuenta 48, antes del cierre) + utilidad neta **208,500** − dividendos decretados **83,000** (cuenta 14) = **2,101,750** (§A.6, "tras cierre").
3. Cuentas de ingreso, costo y gasto quedan en cero para el balance; capital contable 2025 = 1,000,000 + 400,000 + 2,101,750 = **3,501,750** (§A.6).
4. El cierre se registra en la tabla `cierre` y en la salida JSON (`cierre.retenidas_final`, `cierre.ok`); no se simulan libros Diario/Mayor (explícitamente fuera de F-14).

---

## 5. Diseño del núcleo

### 5.1 Estructura de paquetes (Python 3)

```
contab/
  nucleo/            # NF-07: sin E/S de usuario, sin sqlite3, sin rutas
    dinero.py        # Decimal, parseo estricto, cuantización
    modelo.py        # Dataset, Cuenta, Saldo (dataclasses, inmutables)
    clasificacion.py # F-14: cobertura y validación del catálogo
    cierre.py        # F-14: utilidad neta y dividendos → retenidas
    validaciones.py  # T-04 / NF-03: cuadres, A=P+C, conciliación
    resultados.py    # F-06 / F-05: ER y balance (subtotales derivados)
    flujo.py         # solo flujo 2024 (§A.6); F-07 completo es fase posterior
    api.py           # contrato público: calcular_* / calcular_todo
  adaptadores/
    datos.py         # JSON → Dataset (validación de forma)
    sqlite_repo.py   # única capa SQL; Dataset ↔ SQLite
    cli.py           # NF-08/NF-09: comandos, código de salida, emisión JSON
  persistencia/esquema.sql
  datos/*.json
  tests/golden/a6-esperado.json
```

### 5.2 API del núcleo (determinista, serializable)

| Operación | Entrada | Salida | Requisito |
|---|---|---|---|
| `validar_dataset(dataset)` | Dataset | `{"cuadre": …, "errores": […]}` | T-04, NF-03 |
| `clasificar(dataset)` | Dataset | Cobertura y clasificación por cuenta | F-14 |
| `cerrar(dataset, anio)` | Dataset + año | `{"utilidad_neta", "dividendos", "retenidas_inicial", "retenidas_final", "ok"}` | F-14 |
| `calcular_er(dataset, anio)` | Dataset + año | ER con todas las líneas y subtotales | F-06 |
| `calcular_balance(dataset, anio)` | Dataset + año | Balance por sección + conciliación de retenidas | F-05 |
| `calcular_flujo(dataset, 2024)` | Dataset (2024 + 2023) | Flujo indirecto 2024 | §A.6 |
| `calcular_todo(dataset)` | Dataset | Resultado completo JSON-serializable | NF-09 |
| *futuro* `proyectar(dataset, supuestos)` | + supuestos | Pro-forma I y RNF | F-12 |
| *futuro* `sensibilizar(dataset, overrides)` | + overrides | KPIs por escenario | F-13, F-15 |

Esqueleto de la salida (JSON; importes como texto decimal):

```json
{
  "meta": {"version_esquema": 1, "anio": 2025},
  "cuadre": {"debe": "20116250.00", "haber": "20116250.00",
             "activos": "7793750.00", "pasivos": "4292000.00",
             "capital": "3501750.00", "ok": true, "errores": []},
  "resultados": {"ventas_netas": "9311000.00", "costo_ventas": "6271000.00",
                 "uaii": "518000.00", "uai": "278000.00",
                 "isr": "69500.00", "utilidad_neta": "208500.00", "upa": "1.04"},
  "balance": {"total_activos": "7793750.00", "total_pasivos": "4292000.00",
              "total_capital": "3501750.00", "retenidas": "2101750.00"},
  "cierre": {"retenidas_inicial": "1976250.00", "dividendos": "83000.00", "ok": true}
}
```

Reglas: el núcleo nunca imprime ni lee archivos (NF-07); la CLI orquesta `datos.py → api.py → JSON` (NF-09); misma API servirá a la GUI futura sin cambios (NF-08).

---

## 6. Tareas paso a paso

### Día 1 — Datos, esquema y validaciones

| # | Tarea | Requisito | Verificación de salida |
|---|---|---|---|
| 1.1 | Esqueleto de paquetes + `dinero.py` (Decimal, parseo estricto de "20,116,250") | NF-07, NF-10 | Prueba unitaria: parsea/cuantiza sin `float` |
| 1.2 | Transcribir del PDF: `catalogo-cuentas.json` (50 cuentas 2025 + cuentas 2024/2023) | F-14 | Cobertura 50/50; clasificación en los 9 valores |
| 1.3 | Transcribir `balanza-2025.json` con doble verificación (dos personas / doble lectura) | T-04 | ΣDebe = ΣHaber = 20,116,250 |
| 1.4 | Transcribir `estados-2024.json` (§1.1 y §1.2 en bruto, sin subtotales) | F-06, F-05, NF-10 | Sumas en bruto = totales publicados del PDF §1 |
| 1.5 | Transcribir `complementarios-2025.json` (acciones, ventas por producto, reglas §2.1, constantes) | F-06 | 1,160,000 × 4.50 + 480,000 × 9.00 = 9,540,000 (§A.6) |
| 1.6 | `esquema.sql` + `sqlite_repo.py`; carga JSON → SQLite en transacción única | NF-07 | Recarga limpia idéntica (determinismo) |
| 1.7 | `validaciones.py`: Debe=Haber, A=P+C, cobertura de clasificación, conciliación de retenidas | T-04, NF-03, F-14 | Prueba **negativa**: dataset alterado → `ok:false` + errores en JSON |
| 1.8 | Fixture `tests/golden/a6-esperado.json` con las tablas §A.6 (copiadas, no calculadas) | §A.6, NF-10 | Revisión cruzada contra `New/requisitos.md` |

### Día 2 — Cálculo, estados y gate

| # | Tarea | Requisito | Verificación de salida |
|---|---|---|---|
| 2.1 | `clasificacion.py`: motor de clasificación + validación 50/50 | F-14 | Informe de cobertura sin huecos |
| 2.2 | `cierre.py`: cierre 2025 (UN + dividendos → retenidas) | F-14 | retenidas_final = 2,101,750; capital = 3,501,750 (§A.6) |
| 2.3 | `resultados.py` ER 2024 y 2025 (ventas netas, costo, gastos, UAII, UAI, ISR 25 %, UN, UPA) | F-06 | Filas §A.6 de ER coinciden en ambos años |
| 2.4 | `resultados.py` Balance 2024 y 2025 por secciones + conciliación de retenidas | F-05 | Filas §A.6 de balance coinciden; A=P+C ambos años |
| 2.5 | `flujo.py`: flujo indirecto **2024** desde cuentas 2024/2023 (requisito §A.6) | §A.6 | Filas de flujo §A.6 2024 coinciden (op. 734,250; inv. (330,000); fin. (277,000); Δcaja 127,250; FCL 227,250) |
| 2.6 | `api.py` + `cli.py`: `calcular_todo` y comando `prueba-a6` (compara salida vs. golden; exit 0/1) | NF-08, NF-09 | `python -m contab.cli prueba-a6` → exit 0 |
| 2.7 | Ejecutar el gate completo (§2.3) y dejar evidencia JSON en `tests/evidencias/fase1/` | Gate | Todas las condiciones en verde; si no, no se avanza |
| 2.8 | Revisión: grep de `float` y de E/S en `nucleo/`; documentar cómo correr la prueba | NF-07, NF-10 | Cero coincidencias; instrucción en el DoD |

---

## 7. Validaciones y criterios de aceptación

### 7.1 Golden §A.6 — 2024 (reproducir exacto)

| Resultado | Valor esperado | Fase 1 |
|---|---|---|
| Ventas netas | 8,575,000 | Sí |
| Costo de ventas | 5,573,000 | Sí |
| Utilidad bruta | 3,002,000 | Sí |
| UAII | 783,000 | Sí |
| Utilidad antes de impuestos | 611,000 | Sí |
| ISR | 152,750 | Sí |
| Utilidad neta | 458,250 | Sí |
| UPA | 2.29 | Sí |
| Total activos | 6,985,250 | Sí |
| Utilidades retenidas | 1,976,250 (= 1,701,000 + 458,250 − 183,000) | Sí |
| Flujo neto de operación | 734,250 | Sí (día 2, tarea 2.5) |
| Flujo neto de inversión | (330,000) | Sí (día 2, tarea 2.5) |
| Flujo neto de financiamiento | (277,000) | Sí (día 2, tarea 2.5) |
| Aumento en Caja y bancos | 127,250 | Sí (día 2, tarea 2.5) |
| Flujo de efectivo libre | 227,250 | Sí (día 2, tarea 2.5) |

### 7.2 Golden §A.6 — 2025

| Resultado | Valor esperado | Fase 1 |
|---|---|---|
| Ventas netas | 9,311,000 | Sí |
| Costo de ventas | 6,271,000 | Sí |
| UAII | 518,000 | Sí |
| Utilidad antes de impuestos | 278,000 | Sí |
| ISR | 69,500 | Sí |
| Utilidad neta | 208,500 | Sí |
| UPA | ≈ 1.04 | Sí |
| Total activos | 7,793,750 | Sí |
| Total pasivos | 4,292,000 | Sí |
| Utilidades retenidas (tras cierre) | 2,101,750 | Sí (F-14) |
| Total capital contable | 3,501,750 | Sí |

### 7.3 Otras verificaciones de §A.6

| Verificación | Valor esperado | Fase 1 |
|---|---|---|
| Balanza 2025: Debe = Haber | 20,116,250 | **Sí (gate)** |
| Ventas brutas 2025 por producto | 1,160,000 × 4.50 + 480,000 × 9.00 = 9,540,000 | Sí |
| Cierre F-14: 1,976,250 + 208,500 − 83,000 = 2,101,750 | 2,101,750 | **Sí (gate)** |
| Activos = Pasivos + Capital (2024 y 2025) | 6,985,250 / 7,793,750 | Sí |
| Pruebas ejecutables por CLI (NF-09) | exit 0 | Sí |
| Balance pro-forma I cuadra; documentos por pagar = RNF | — | No (fase F-12) |
| Flujo 2025 concilia con cambio en Caja (337,750 − 437,250 = −99,500) | −99,500 | No (fase F-07) |

### 7.4 Validaciones de código (T-04 / NF-03 / NF-10)

| # | Regla | Comportamiento exigido |
|---|---|---|
| V1 | ΣDebe = ΣHaber en la balanza de entrada | Si falla: rechazo **antes** de generar estados; error `DEBE_HABER` con ambos totales |
| V2 | Activos = Pasivos + Capital (post-cierre) | Si falla: `ok:false` visible en el JSON (NF-03) |
| V3 | Conciliación de retenidas F-05 | saldo24 + UN25 − div25 = saldo25; discrepancia → error `RETENIDAS` |
| V4 | ISR = 25 % × utilidad antes de impuestos | Calculado, no digitado (NF-10) |
| V5 | UPA = utilidad neta ÷ 200,000 | Redondeo 2 decimales half-up |
| V6 | Toda cuenta 2025 clasificada | 50/50; faltantes → error de cobertura (F-14) |
| V7 | Mismo dataset → mismo JSON de salida | Determinismo (NF-09); sin dependencia de orden de claves |
| V8 | Cero `float` y cero E/S en `nucleo/` | Verificación por grep en el DoD |

---

## 8. Riesgos y decisiones abiertas

| # | Riesgo / decisión | Impacto | Mitigación / estado |
|---|---|---|---|
| R1 | Errores de transcripción del PDF (50 cuentas + estados 2024) | Gate rojo al final del día 2 | Doble verificación de cada archivo; checksum ΣDebe/Haber y totales §1; transcripción con lectura cruzada |
| R2 | Subtotales digitados por error en `estados-2024.json` | Viola NF-10 y rompe la prueba | Regla: solo cuentas en bruto; subtotales siempre derivados (revisión 1.4) |
| R3 | Clasificación discutible de cuentas contra, ISR del periodo, arrendamientos y dividendos decretados | Balance mal agrupado (F-05) | Tabla de casos especiales §4.5; dudas → decisión documentada aquí antes de calcular |
| R4 | Alcance del flujo 2024 dentro de fase 1 (§A.6 lo exige; el resumen de fase menciona ER y balance) | Gate incompleto | **Decisión:** se incluye el flujo 2024 mínimo (día 2, tarea 2.5) para cumplir "toda la tabla §A.6"; el flujo 2025 (F-07) queda para su fase |
| R5 | Redondeo de UPA y futuras razones | 1.04 vs 1.0425 | Política: UPA a 2 decimales half-up; razones documentan su precisión en fase F-08 |
| R6 | JSON con `Decimal` no serializable | Prueba NF-09 rota | Serializar importes como texto decimal; capa única de conversión |
| R7 | Saldos negativos o contra naturaleza (D-03) | Presentación rara | Solo observar y marcar en fase 1; no reclasificar (decisión D-03 abierta) |
| R8 | Persistencia: D-01 decía "basta memoria + archivos" | Conflicto con el mandato tecnológico | **Cerrado por el encargo:** SQLite + JSON; el JSON es la fuente canónica versionable |
| D1 | Clasificación sembrada en catálogo vs. motor de reglas puro | F-14 dice "el sistema clasifica" | **Propuesto:** catálogo sembrado (dato maestro) + validación obligatoria de cobertura; si el profesor exige reglas, se agrega `clasificacion.py` derivando de tipo/naturaleza sin tocar las cifras |
| D2 | Formato de importes en JSON (texto decimal vs. centavos) | Consistencia | Definir en tarea 1.1 y usarlo en todos los archivos (un solo formato) |
| D3 | ¿Se cargan saldos 2023 completos o solo los necesarios para el flujo 2024? | Complejidad | **Propuesto:** cargar solo las cuentas de balance 2023 (§1.2) |

---

## 9. Definición de terminado (DoD)

- [ ] `datos/catalogo-cuentas.json`, `datos/balanza-2025.json`, `datos/estados-2024.json`, `datos/complementarios-2025.json` creados desde el PDF con doble verificación; balanza = 20,116,250.
- [ ] `tests/golden/a6-esperado.json` contiene **todas** las filas de §A.6 2024 y 2025, copiadas de `New/requisitos.md`.
- [ ] Esquema SQLite cargado vía `persistencia/esquema.sql`; importes en centavos; cero `float` en `nucleo/` (grep en blanco).
- [ ] F-14: clasificación 50/50 y cierre con retenidas 2025 = 2,101,750 y capital = 3,501,750.
- [ ] F-06 y F-05: ER y balance 2024 **y** 2025 reproducen la tabla §A.6 completa; A = P + C en ambos años.
- [ ] §A.6 2024: las cinco filas de flujo reproducidas (tarea 2.5).
- [ ] T-04/NF-03: prueba negativa demostrando rechazo con `ok:false` y errores serializados.
- [ ] NF-07: `nucleo/` sin `import sqlite3`, sin `sys.argv`, sin `input`, sin rutas de archivo.
- [ ] NF-09: `python -m contab.cli prueba-a6` termina con exit 0 en entorno limpio y emite JSON estable (dos corridas idénticas).
- [ ] Evidencia del gate guardada en `tests/evidencias/fase1/` y revisada por el equipo.
- [ ] **Gate firmado:** sin estos puntos no se inicia la fase 2 (flujo 2025 y CLI) ni ninguna posterior (razones, pro-forma, sensibilidad, GUI, documentos).
