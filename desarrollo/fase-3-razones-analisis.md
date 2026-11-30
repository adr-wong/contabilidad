# Fase 3 — Razones y análisis (día 4)

> Fuente autoritativa: [`New/requisitos.md`](../New/requisitos.md). Referencia de contexto: [`planteamiento/diseno-c--v2.md`](../planteamiento/diseno-c--v2.md) (diseño viejo en C; el sistema es Python 3 + SQLite, no C).

## 1. Objetivo

Entregar en el núcleo Python (capa 1, NF-07) el motor de análisis financiero del Caso Industrias Plásticas Altamira, S.A.:

- Las **13 razones financieras** (§A.2 / F-08) para **2024 y 2025**, con reglas del enunciado: año de **360 días**, **saldos de fin de año**, **ventas netas** como numerador de las rotaciones, **CxC netas de estimación**, **UAII = utilidad de operación**, arrendamientos como **único cargo fijo distinto de intereses**.
- **Sistema Du Pont** (F-08): `ROA = margen × rotación de activos`; `ROE = ROA ÷ (1 − deudas/activos)`.
- **Semáforo/indicador visual por razón** y **comentario de interpretación por categoría** (liquidez, endeudamiento, productividad, rentabilidad).
- **Análisis horizontal** (T-11): variación absoluta y % **2025 vs 2024** de **cada cuenta**.
- **Análisis vertical** (T-12): Estado de Resultados como % de **ventas netas** y Balance como % de **activo total**, **ambos años**.

El núcleo solo entrega **datos serializables (JSON)**; los gráficos de T-11/T-12 (mínimo dos) quedan para la fase 6/GUI. El **informe ejecutivo F-16** puede iniciarse el día 4 con estas razones.

## 2. Dependencias (fases 1–2) y gate

**Dependencias:**

| Insumo | Origen | Uso en esta fase |
|---|---|---|
| Estado de Resultados 2024 y 2025 (F-06) | Fase 1–2 | Ventas netas, costo de ventas, UAII, intereses, utilidad neta |
| Balance General comparativo 2024–2025 (F-05) | Fase 1–2 | Activos totales, circulantes, fijos netos, inventarios, CxC netas, pasivos, capital contable |
| Cuentas por cobrar netas de estimación | Fase 1–2 (datos de entrada) | Denominador de la rotación de CxC (razón 4) |
| Cargos de arrendamiento | Fase 1–2 (datos de entrada) | Numerador/denominador de la cobertura de cargos fijos (razón 13) |
| Pruebas golden §A.6 (2024/2025) | Fase 1–2 | Validación de consistencia de esta fase |
| CLI + núcleo serializable JSON (NF-08/NF-09) | Fase 1–2 | Expansión de comandos sin tocar la interfaz |

**Gate de entrada (bloquea el día 4):**

1. Los estados 2024 y 2025 se generan desde las cuentas y reproducen **§A.6** (ventas netas, UAII, utilidad neta, total activos, etc.).
2. Balance 2025 cuadra: Activos = Pasivos + Capital (F-11/T-04).
3. Existe una operación del núcleo determinista con entrada/salida JSON (NF-09) que la CLI puede invocar.

Si el gate no se cumple, esta fase no arranca: las razones se alimentan exclusivamente de los estados, nunca de cifras digitadas a mano (NF-10).

## 3. Requisitos cubiertos

| ID | Estado en esta fase | Alcance |
|---|---|---|
| **F-08** | **Completo (datos)** | 13 razones 2024+2025, Du Pont, semáforo por razón, comentario por categoría, comparación vs promedio de industria |
| **§A.2** | **Completo** | Fórmulas exactas, reglas (360 días, saldos fin de año, CxC netas, UAII, arrendamientos) y benchmark sembrado |
| **T-11** | **Parcial (datos)** | Variación absoluta y % 2025 vs 2024 de cada cuenta; **gráficos → fase 6** |
| **T-12** | **Parcial (datos)** | Vertical ER (% ventas netas) y Balance (% activo total), ambos años; **gráficos → fase 6** |
| **§A.6** | **Aplica** | Consistencia: las razones se recalculan sobre los mismos estados golden de 2024/2025 |
| **F-16** | **Habilitado** | El informe ejecutivo puede arrancar el día 4 con estas razones (entrega final fase 7) |
| **NF-07 / NF-08 / NF-09** | **Aplican** | Núcleo sin I/O de usuario, serialización JSON, pruebas por CLI |
| **NF-10** | **Aplican** | Cero cifras digitadas: todo deriva de las cuentas de entrada |
| Gráficos T-11/T-12 (mín. 2) | **Fuera de alcance** | Fase 6 (GUI) |

## 4. Diseño

### 4.1 Módulos del núcleo (capa 1)

```
nucleo/
  razones/          # F-08: 13 razones + benchmark
  dupont/           # F-08: descomposición ROA/ROE
  semaforo/         # F-08: indicador visual + comentarios por categoría
  analisis/         # T-11 horizontal, T-12 vertical
```

| Módulo | Responsabilidad | Entrada | Salida |
|---|---|---|---|
| `razones` | Calcular las 13 razones para un año dado, aplicando las reglas de §A.2 | Estados (ER + Balance) de un año + CxC netas + arrendamientos | `RazonOut[13]` |
| `dupont` | Verificar/descomponer ROA y ROE con las identidades de F-08 | Mismas entradas + resultado de `razones` | `DuPontOut` |
| `semaforo` | Asignar indicador por razón (vs benchmark) y comentario por categoría | `RazonOut` + `benchmark_industria` | `SemaforoOut`, `comentarios[4]` |
| `analisis.horizontal` | Variación absoluta y % 2025 vs 2024 de **cada cuenta** | Ambos años, emparejadas por código de cuenta | `HorizontalOut` |
| `analisis.vertical` | ER % ventas netas; Balance % activo total; ambos años | Ambos años | `VerticalOut` |

Reglas transversales:

- **Sin floats:** importes en **centavos** (`int`); razones y porcentajes en **`Decimal`** serializados como **cadena** (p. ej. `"1.9231"`), nunca `float` (NF-09/NF-10).
- **Precisión:** un solo contexto `Decimal` compartido (precisión y modo de redondeo definidos como constante del núcleo; redondeo documentado).
- **Determinismo:** mismas entradas → misma salida JSON; sin I/O de usuario en el núcleo (NF-07/NF-09).
- Los módulos consumen **exactamente** los objetos de estados de la fase 1–2 (misma fuente de verdad; NF-05: al cambiar un dato, razones y análisis se recalculan).

### 4.2 Benchmark de industria (dato sembrado)

Tabla `benchmark_industria` en SQLite (o constante sembrada al crear la BD), con las 13 filas de §A.2: `id_razon`, `valor` (Decimal como texto), `unidad` (`pct` | `veces` | `dias`), `direccion` (`mayor_mejor` | `menor_mejor`). **Dato de referencia, no se recalcula** (§A.2 aclaración final). Los valores sembrados son exactamente los de la tabla de §A.2 (ver §5); edición solo vía configuración, nunca digitada en la interfaz de razones.

### 4.3 Estructura de resultados JSON

```json
{
  "fase": "razones_analisis",
  "anios": [2024, 2025],
  "razones": [
    {
      "id": 1,
      "nombre": "Margen de utilidad",
      "categoria": "rentabilidad",
      "valores": { "2024": "0.0534", "2025": "0.0224" },
      "industria": "0.045",
      "unidad": "pct",
      "direccion": "mayor_mejor",
      "semaforo": { "2024": "verde", "2025": "rojo" }
    }
  ],
  "dupont": {
    "2024": {
      "margen": "...", "rotacion_activos": "...", "roa": "...",
      "deudas_activos": "...", "roe": "...",
      "identidad_roa_ok": true, "identidad_roe_ok": true
    },
    "2025": { "...": "..." }
  },
  "comentarios": {
    "liquidez": "...", "endeudamiento": "...",
    "productividad": "...", "rentabilidad": "..."
  },
  "horizontal": {
    "2025_vs_2024": [
      { "codigo": "...", "nombre": "...",
        "v_2024": 0, "v_2025": 0,
        "variacion_abs": 0, "variacion_pct": "..." }
    ]
  },
  "vertical": {
    "estado_resultados": { "2024": [ { "partida": "...", "pct_ventas_netas": "..." } ],
                            "2025": [ { "partida": "...", "pct_ventas_netas": "..." } ] },
    "balance":          { "2024": [ { "partida": "...", "pct_activo_total": "..." } ],
                          "2025": [ { "partida": "...", "pct_activo_total": "..." } ] }
  },
  "avisos": []
}
```

Notas de serialización:

- `valores`, `industria`, `pct_*`, `variacion_pct`: **cadenas Decimal**; importes de `horizontal`: **centavos enteros**.
- División por cero → campo `"no_definida"` (o `null`) + entrada en `avisos` (NF-03); nunca excepción no controlada.
- `variacion_pct` nulo si la base 2024 es 0.
- `avisos` también marca razones no aplicables (p. ej. denominador 0 en 2025).

### 4.4 Semáforo y comentarios

- **Semáforo por razón y año:** `verde` / `amarillo` / `rojo` comparando el valor calculado contra el benchmark de §A.2, respetando `direccion` (`mayor_mejor` para razones 1–4, 6–10, 12–13; `menor_mejor` para 5 y 11). Criterio: mejor que industria → verde; peor → rojo; dentro de una tolerancia relativa (constante del núcleo, decisión de diseño) → amarillo. Si la razón es `no_definida` → indicador `"n/a"`.
- **Comentario por categoría** (texto generado en el núcleo, NF-07), con las 4 categorías de F-08:

| Categoría | Razones |
|---|---|
| Liquidez | 9, 10 |
| Endeudamiento | 11 |
| Productividad | 4, 5, 6, 7, 8 |
| Rentabilidad | 1, 2, 3, 12, 13 |

Cada comentario resume la posición 2025 vs industria y la tendencia 2024→2025 (mejora/empeora), citando los valores correspondientes de `razones`.

## 5. Tabla de referencia: las 13 fórmulas exactas (§A.2)

Reglas comunes: **saldos de fin de año**; **ventas netas** numerador de rotaciones; **CxC netas de estimación**; **año 360 días**; **UAII = utilidad de operación**; arrendamientos = único cargo fijo distinto de intereses.

| # | Razón | Fórmula (numerador / denominador) | Industria | Dirección |
|---|-------|-----------------------------------|-----------|-----------|
| 1 | Margen de utilidad | Utilidad neta / Ventas netas | 4.5 % | mayor mejor |
| 2 | ROA | Utilidad neta / Activos totales | 5.5 % | mayor mejor |
| 3 | ROE | Utilidad neta / Capital contable | 11.5 % | mayor mejor |
| 4 | Rotación de cuentas por cobrar | Ventas netas / CxC netas | 8.0 veces | mayor mejor |
| 5 | Periodo promedio de cobranza | **360** / Rotación de CxC | 45 días | menor mejor |
| 6 | Rotación del inventario | Costo de ventas / Inventario total | 7.0 veces | mayor mejor |
| 7 | Rotación de activos fijos | Ventas netas / Activos fijos netos | 2.4 veces | mayor mejor |
| 8 | Rotación de activos totales | Ventas netas / Activos totales | 1.25 veces | mayor mejor |
| 9 | Razón circulante | Activos circulantes / Pasivos circulantes | 1.9 veces | mayor mejor |
| 10 | Razón rápida | (Activos circulantes − Inventarios) / Pasivos circulantes | 1.1 veces | mayor mejor |
| 11 | Deudas a activos totales | Pasivos totales / Activos totales | 50 % | menor mejor |
| 12 | Rotación del interés ganado | **UAII / Intereses** | 4.5 veces | mayor mejor |
| 13 | Cobertura de cargos fijos | **(UAII + Arrendamientos) / (Intereses + Arrendamientos)** | 3.0 veces | mayor mejor |

**Du Pont (F-08):**

- `ROA = margen × rotación de activos`, con `margen = utilidad neta / ventas netas` (razón 1) y `rotación de activos = ventas netas / activos totales` (razón 8) → identidad = razón 2.
- `ROE = ROA ÷ (1 − deudas/activos)`, con `deudas/activos = pasivos totales / activos totales` (razón 11) → identidad = razón 3.

## 6. Tareas paso a paso (día 4)

1. **Gate:** verificar §A.6 y cuadre del balance en la CLI de la fase 1–2 (§2).
2. **Benchmark:** crear/sembrar `benchmark_industria` con las 13 filas de §A.2 (valores, unidades, dirección).
3. **Módulo `razones`:** implementar las 13 fórmulas con `Decimal`/centavos, reglas §A.2, entrada = estados del año; salida por año.
4. **Módulo `dupont`:** calcular margen, rotación, ROA, D/A y ROE; flag `identidad_*_ok` por año.
5. **Módulo `semaforo`:** indicador por razón y año vs benchmark (con dirección) + generación de los 4 comentarios de categoría.
6. **`analisis.horizontal`:** emparejar cada cuenta 2024↔2025 por código; variación absoluta (centavos) y % (Decimal); cuentas sin par → aviso.
7. **`analisis.vertical`:** ER % ventas netas y Balance % activo total para 2024 y 2025.
8. **Integración JSON + CLI:** operación única del núcleo que devuelva el objeto de §4.3; comando CLI nuevo (sin lógica en la interfaz, NF-07/NF-08).
9. **Pruebas automáticas por CLI (NF-09):** ver §7.
10. **Nota de alcance:** registrar en el plan que los **gráficos T-11/T-12** (mínimo dos) y el **informe F-16** no se cierran aquí; F-16 puede redactarse desde el día 4 con esta salida.

## 7. Validaciones y criterios de aceptación

| # | Criterio | Verificación |
|---|----------|--------------|
| 1 | **Consistencia con estados de fase 1** | Las razones se calculan solo desde los objetos ER/Balance golden §A.6; ninguna cifra de entrada manual (NF-10). Ej.: razón 1 de 2024 usa utilidad neta y ventas netas de §A.6. |
| 2 | **§A.6 cruzado** | Con los estados golden, las 13 razones de ambos años son reproducibles por la CLI y estables entre ejecuciones (NF-09). |
| 3 | **Sin división por cero** | Denominador 0 → valor `no_definida` + `avisos`; la CLI no truena. Casos: intereses = 0 (razón 12), intereses+arrendamientos = 0 (razón 13), pasivos circulantes = 0 (9/10), inventario = 0 (6), capital = 0 (3), base 2024 = 0 en horizontal. |
| 4 | **Identidades Du Pont** | `ROA = margen × rotación` y `ROE = ROA ÷ (1 − D/A)` verificadas con igualdad Decimal exacta (redondeo documentado) para ambos años; bandera `identidad_*_ok = true`. |
| 5 | **Semáforo vs industria** | Dirección correcta: razones 5 y 11 invierten el signo del "mejor"; benchmark idéntico al de §A.2; razón no definida → `"n/a"`. |
| 6 | **Horizontal completo** | Cada cuenta de ambos años aparece con `variacion_abs` y `variacion_pct`; suma de variaciones = diferencia de totales de cada estado. |
| 7 | **Vertical completo** | Ambos años; ER sobre ventas netas; balance sobre activo total; el lado de activos suma 100 % (salvo redondeo documentado). |
| 8 | **NF-07/NF-08** | Núcleo sin dependencias de UI; misma operación invocable por CLI (y luego GUI sin cambios) con salida JSON idéntica. |
| 9 | **Sin floats** | Ningún `float`/`double` en `nucleo/razones|dupont|semaforo|analisis`; revisión de código + pruebas. |

## 8. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| **Intereses o cargos fijos = 0 en 2025** (razones 12 y 13) | Razón `no_definida`; semáforo `"n/a"`; posible confusión en sustentación | Manejo explícito de denominador 0 (§7.3) + aviso en JSON; comentar en el informe F-16 si aplica |
| **Rotación de inventario real muy por debajo del benchmark** (§A.8 P-04: ≈4.35 en 2025 vs 7.0 industria) | Semáforo rojo esperado, no es bug | Prueba debe aceptar rojo; documentar que el benchmark es referencia sembrada (§A.2), no meta del caso |
| **Periodo de cobranza 2025 ≈ 50 días vs 45 de industria** (§A.8 P-05) | Semáforo amarillo/rojo según tolerancia | No "ajustar" el resultado; la fórmula es 360 / rotación de CxC |
| **Conjuntos de cuentas 2024 ≠ 2025** en horizontal | Cuentas sin par | Emparejar por código; ausentes → `variacion_pct` nulo + aviso |
| **Saldos negativos** (D-03) | Razones con signo contraintuitivo | Presentar tal cual con `avisos`; no reclasificar |
| **Redondeo Decimal** | Falsos positivos en identidades Du Pont | Contexto Decimal único + tolerancia de comparación documentada |
| **Gráficos T-11/T-12 pendientes** | Requisito incompleto si se cierra la fase sin ellos | Alcance declarado: datos día 4, gráficos fase 6 (§3) |

## 9. Definición de terminado (DoD)

- [ ] Las **13 razones × 2 años** se obtienen por CLI desde las cuentas/estados, en JSON, sin floats y sin cifras digitadas (F-08, §A.2, NF-09/NF-10).
- [ ] **Du Pont** calculado y con identidades verificadas para 2024 y 2025 (F-08).
- [ ] **Semáforo** por razón/año y **comentarios** de las 4 categorías generados por el núcleo (F-08).
- [ ] **Benchmark** de las 13 razones sembrado exactamente según §A.2 (F-08).
- [ ] **Horizontal** con absoluta y % de cada cuenta 2025 vs 2024; **vertical** ER % ventas netas y balance % activo total en ambos años (T-11/T-12, datos).
- [ ] Pruebas en verde por CLI: consistencia §A.6, sin división por cero, direcciones del semáforo, identidades Du Pont, sumas de horizontal/vertical.
- [ ] Núcleo sin dependencias de interfaz; operación serializable invocable idénticamente desde CLI (NF-07/NF-08).
- [ ] Sin gráficos en esta fase (quedan para fase 6) y F-16 habilitado para arrancar con estos datos (§1, tarea 10 de §6).
