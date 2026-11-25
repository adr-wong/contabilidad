# SPEC-07 — Razones y análisis comparativos

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación · **Fuente normativa:** General_P3_V2 módulos 5–6/§3 y preguntas 4–7; diseño §§5.2.2, 7.3.1 compatible. **Depende de:** 06. **Hitos:** razones M6, análisis M7.

## 1. Objetivo

Calcular 13 razones de 2024/2025, compararlas con industria, explicar DuPont y producir análisis horizontal por cuenta y vertical por partida. Todo cálculo procede de 06 y conserva trazabilidad a cuentas fuente. Usar saldos finales, no promedios; CxC netas de estimación; año comercial 360.

## 2. Fórmulas y benchmarks

`VN` ventas netas; `UN` utilidad neta; `AT` activo neto total; `CC` capital final; `PT` pasivo total; `AC/PC` corriente; `Inv` inventarios; `AFN` fijo neto; `CxC` neta; `Arr` arrendamientos; `Int` gasto por intereses (sin netear ingreso financiero).

| Clave | Fórmula | Benchmark | Unidad / mejor |
|---|---|---:|---|
| margen_utilidad | UN/VN | 0.045 | % / mayor |
| roa | UN/AT | 0.055 | % / mayor |
| roe | UN/CC | 0.115 | % / mayor |
| rotacion_cxc | VN/CxC | 8.0 | veces / mayor |
| periodo_cobranza | 360×CxC/VN | 45 | días / menor |
| rotacion_inventario | **VN/Inv** | 7.0 | veces / mayor |
| rotacion_af | VN/AFN | 2.4 | veces / mayor |
| rotacion_at | VN/AT | 1.25 | veces / mayor |
| razon_circulante | AC/PC | 1.9 | veces / mayor |
| razon_rapida | (AC−Inv)/PC | 1.1 | veces / mayor |
| deudas_activos | PT/AT | 0.50 | % / menor |
| cobertura_intereses | UAII/Int | 4.5 | veces / mayor |
| cobertura_cargos_fijos | (UAII+Arr)/(Int+Arr) | 3.0 | veces / mayor |

La razón 6 aplica literalmente la nota del enunciado; no cambiar a costo sin registrar aclaración A-02. Porcentajes viajan como ratio, no como 4.5 para 4.5 %. DuPont: `ROA=(UN/VN)×(VN/AT)`; `ROE=ROA/(1−PT/AT)`. Comparar contra cálculo directo sin redondeos intermedios.

Clasificación obligatoria en las cuatro categorías del libro: razones **1–3 rentabilidad**, **4–8 utilización de activos**, **9–10 liquidez** y **11–13 utilización de deudas**. Cada RazonOut incluye `categoria` con clave canónica `rentabilidad|utilizacion_activos|liquidez|utilizacion_deudas`; las etiquetas de comentarios usan estos nombres, no una quinta categoría inventada.

## 3. Semáforo e interpretación

`d=(valor−benchmark)/abs(benchmark)`. Mayor es mejor: verde d>0.10, amarillo |d|≤0.10, rojo d<−0.10. Menor es mejor invierte rojo/verde; límites exactos son amarillos. Benchmark cero o divisor cero → valor/semáforo «no comparable», con explicación; nunca verde por ausencia de datos. Negativos conservan advertencia financiera.

Comentarios por las cuatro categorías anteriores: como mínimo citar un cambio entre años y una comparación con industria, con nombre, valor y unidad de la razón involucrada. Se generan desde los resultados, no diagnósticos fijos que ignoran los datos. Un semáforo es comparación mecánica, no prueba automática de salud financiera ni decisión bancaria. La valoración de categoría que empeoró más debe justificar el criterio y los datos, no sumar porcentajes, veces y días en un promedio sin sentido.

## 4. Análisis horizontal y vertical

- Horizontal por **cuenta**, con estado al que pertenece, código, nombre, valor2024, valor2025, variación absoluta y ratio `(2025−2024)/2024`. Subtotales aparte, sin sustituir detalle. Para ingresos/gastos usar saldos previos a cierre, aunque ambos años estén cerrados. Contra presentadas en signo de reporte.
- Cuenta nueva sin saldo 2024: base cero, variación absoluta válida, variación porcentual null y motivo «sin base comparable»; no inventar 100 %. Cuenta eliminada del uso conserva cero 2025 y comparativo. No hacer join interno que descarte cuentas.
- Vertical de cada partida ER sobre VN de su año y BG sobre AT neto de su año. Totales ER/VN y BG/AT deben incluir ventas/activo al 100 %, contra en porcentaje negativo y capital según 06. Base cero → null explicado.
- Requeridos al menos dos SVG de análisis: `balance_horizontal` (barras de variación de rubros principales) y `balance_vertical` (estructura comparativa de activo y financiación). El detalle completo permanece en tablas, aunque el gráfico resuma rubros.

## 5. DTO, API y rutas

`RazonOut={clave,etiqueta,categoria,valor:number|null,unidad,benchmark:number,polaridad,semaforo:'verde'|'amarillo'|'rojo'|'no_comparable',advertencias}`. `RazonComparativaOut={clave,anioA:RazonOut,anioB:RazonOut}`. `RazonesComparativasOut` agrega `razones`, `duPont:{roaDirecto,roaDescompuesto,roeDirecto,roeDescompuesto,factores:{margen,rotacionAT,multiplicadorPatrimonial}}` por año y `comentarios:[{categoria,texto,clavesRazon:string[]}]`. Los factores alimentan el puente de variación de 08, cuya metodología no se duplica aquí.

`HorizontalOut={periodoA,periodoB,filas:[{cuentaId,estado,codigo,nombre,valorA,valorB,variacion,variacionRatio:number|null,motivo:null|string}],subtotales}`. `VerticalOut` contiene filas con clave/cuenta/estado, importeA/B, baseA/B y ratioA/B nullable.

| API | Ruta con `/api/v1` | Permiso |
|---|---|---|
| razones | GET `/reportes/razones?periodoId` | reporte.ver |
| razonesComparativas | GET `/reportes/razones-comparativas?periodoA&periodoB` | reporte.ver |
| analisisHorizontal / Vertical | GET `/reportes/horizontal` / `/reportes/vertical?periodoA&periodoB` | reporte.ver |
| benchmarkListar / Actualizar | GET / PUT `/benchmark` | reporte.ver / benchmark.editar |
| graficoGenerar | POST `/graficos` `{id,params}` | reporte.ver |

Benchmark actualizar recibe `{valores:[{claveRazon,valor}]}`, claves únicas conocidas y valor finito >0; sustitución de los valores enviados en una transacción con bitácora. No cambia cifras históricas, solo comparación. `razonesComparativas` devuelve el agregado descrito, precisión sobre la lista simplificada del diseño.

SVG retorna `Resultado<string>` en núcleo; HTTP gráfico entrega `image/svg+xml; charset=utf-8`. Solo elementos y atributos generados de una lista segura: svg/g/rect/line/path/circle/text/title/desc; nunca scripts, eventos, foreignObject, recursos externos ni HTML arbitrario. Escapar nombres de cuentas. Título, leyenda, unidades y texto alternativo; paleta no es único medio de distinguir series.

`GraficoId` activo: balance_horizontal, balance_vertical, razones y flujo (render de 11 sobre DTO de 06). Se retiran sensibilidad/tornado_un/tornado_rnf de la versión anterior. Parámetros de periodos explícitos; no se exigen gráficos adicionales para 08/09 ni se trasladan sus antiguos mínimos al nuevo parcial.

## 6. Pantallas

Tabla de 13 filas con dos años, benchmark, semáforo textual y fórmula consultable; panel DuPont y comentarios. Vista de benchmark solo editable con permiso. Análisis tiene selector ER/BG, tablas de detalle y gráficos; mostrar orden de comparación «2025 respecto a 2024» para evitar invertir signos.

## 7. Pruebas de aceptación

| ID | Entrada | Resultado esperado sin redondear |
|---|---|---|
| 07-A | Altamira 2024 | Margen=458250/8575000; cobranza=360×1028000/8575000; rotInv=8575000/1155000 |
| 07-B | Altamira 2025 | ROE=208500/3501750; coberturaInt=518000/214000; coberturaFija=674000/370000 |
| 07-C | Ambos años | 13 claves exactas; DuPont coincide con directo, tolerancia relativa 1e−9 |
| 07-D | Benchmark 10 y valores 9/11/11.01, mayor mejor | amarillo/amarillo/verde |
| 07-E | Cobranza mejora y deudas/activo baja | Polaridad menor es mejor; no invertirla |
| 07-F | Caja 437250→337750 | Δ=−99500; porcentaje=−99500/437250 |
| 07-G | VN 2025 en análisis vertical del ER | Ratio 1; activo total 2025 en BG ratio 1 |
| 07-H | Base 0 y etiqueta con `<script>` | Porcentaje null; SVG bien formado, texto escapado, sin ejecución |
| 07-I | Cuentas contra y cierre completado | CxC neta 2025=1,295,000; gastos/ventas de análisis no se vuelven cero por cierre |
| 07-J | Clasificación completa y reutilización en 08/09 | 3 razones de rentabilidad, 5 de utilización de activos, 2 de liquidez, 3 de utilización de deudas; mismos factores crudos de DuPont |

**Terminado:** fórmulas, comentarios y gráficos verificados con valores fuente; XML parseable y series correctas, no una prueba superficial de que el archivo contiene `<svg>`.
