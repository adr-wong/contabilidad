# SPEC-09 — Sensibilidad y escenarios

> **ARCHIVADO el 2026-11-24. No implementar para General_P3_V2.** Conserva el contrato anterior por trazabilidad; el SPEC-09 activo trata cambios de entradas históricas en vivo, no sensibilidad de proyecciones. Todas las obligaciones, dependencias y rutas de este archivo son históricas.

**Estado:** para aprobación · **Fuentes:** General módulo 8/§5; diseño §7.2.1. **Depende de:** 07–08. **Hito:** M7.

## 1. Objetivo

Editar siete variables y ver efectos financieros inmediatos; comparar pesimista/base/optimista y aislar el impacto de cada variable. Reutiliza el motor 08, sin cálculos de negocio alternativos en React ni operaciones de diario. Base de sensibilidad es la tabla redondeada del enunciado, distinta del modo exacto.

## 2. Escenarios editables iniciales

| Clave | Pesimista | Base | Optimista |
|---|---:|---:|---:|
| crec_ventas | 0.06 | 0.12 | 0.18 |
| pct_costo_ventas | 0.70 | 0.674 | 0.65 |
| pct_gastos_operacion_variables | 0.22 | 0.208 | 0.195 |
| dias_cobranza | 60 | 50 | 45 |
| rotacion_inventario | 5.5 | 6.5 | 7.0 |
| payout | 0.50 | 0.40 | 0.30 |
| pct_af_crecen | 1.00 | 0.50 | 0.00 |

Partidas fijas predeterminadas = 2025 y tasa ISR=0.25 como 08. Días usa 360 y rotación VN, de acuerdo con interpretación A-02.

## 3. Objetivos de activos y RNF

Sustituir solo dos saldos respecto al modo porcentual: `CxCobjetivo=S1×dias/360`, `InvObjetivo=S1/rotacion`; redondear a centavos. AF netos usa fracción del escenario; caja y anticipos siguen crecimiento. No modificar fuentes históricas para que el escenario parezca haber tenido otra política en 2025.

```
ajusteCxC = CxCobjetivo − CxC0×(1+crecimiento)
ajusteInv = InvObjetivo − Inv0×(1+crecimiento)
RNF_politicas_teorico = RNF_historico_4_1 + ajusteCxC + ajusteInv
Aefectivo = A* + (ajusteCxC+ajusteInv)×S0/ΔS, si ΔS ≠ 0
```

Mostrar ecuación 4-1 histórica, ajustes, coeficiente efectivo y RNF financiable residual con sus diferencias de redondeo. **Aefectivo no es el activo histórico**. Para crecimiento cero no calcular Aefectivo; usar directamente ΔA−ΔL−UN×(1−payout). Financiable satisface exactamente Δdocumentos=RNF y A=P+C. La interpretación A-04 requiere confirmación docente antes de declarar conformidad académica definitiva; no se oculta que las políticas cambian niveles además de crecimiento.

Ocho indicadores en cada resultado: UN, margen, RNF financiable (junto a RNF histórico/ajustes), documentos por pagar, caja, ROE, circulante y deudas/activos. Todos calculados con capital y pasivos finales proyectados, incluyendo documento ajustado. RNF negativo y deuda insuficiente siguen 08.

## 4. Contratos y pantalla

`SensibilidadIn={periodoBaseId,escenario,overrides:SupuestoIn[]}`; claves únicas, unidades y rangos de 08. `SensibilidadOut={escenario,proforma:ProformaOut}`. `EscenarioOut` añade etiqueta, supuestosEfectivos e indicadores del mismo resultado; no hay un motor distinto para la tabla. `EscenariosComparativosOut={periodoBaseId,revisionBase,escenarios:EscenarioOut[]}` agrupa los tres, sobre una sola instantánea del libro y supuestos.

`sensibilidadCalcular(ctx,SensibilidadIn)` → POST `/api/v1/proyecciones/sensibilidad`, devuelve SensibilidadOut. `escenariosComparar(ctx,{periodoBaseId})` → POST `/api/v1/proyecciones/escenarios`, devuelve EscenariosComparativosOut. `sensibilidadUnivariable(ctx,{periodoBaseId})` → POST `/api/v1/proyecciones/univariable`, devuelve UnivariableOut. Permiso `proyeccion.ver`; respuestas envueltas en `Resultado<T>`. Parámetro de base explícito precisa las firmas abreviadas del diseño y evita escoger un año mediante estado global.

Panel con siete controles, unidades, restaurar valores de tabla, guardar escenario (05), tres columnas de resultados, ecuación desplegable y gráfica de escenarios. Al editar un campo válido enviar tras 250 ms de inactividad [Decisión]; no esperar guardar para calcular. Invalidar resultados anteriores con etiqueta «calculando»; descartar respuestas con secuencia menor a la última solicitada. Error de validación no borra inputs. Pantalla muestra diferencia «base exacta» / «base de sensibilidad».

Gráfico `sensibilidad` presenta UN y RNF en series/escala claramente rotuladas, tabla accesible equivalente. No combinar porcentajes y dólares en un eje sin indicarlo. Solicitar SVG por ruta común de 07, con periodoBaseId, modo y escenarios. Permiso servidor independiente de botones UI.

## 5. Análisis univariable y tornados

Tomar escenario base de sensibilidad y evaluar 14 perturbaciones: cada una de siete variables se sustituye por el valor pesimista y el optimista, manteniendo todo lo demás fijo, incluso importes fijos. Overrides se aplican a una copia; no persisten ni contaminan la evaluación siguiente.

`ImpactoSupuestoOut={clave,valorBase,valorPesimista,valorOptimista,deltaUnPesimista,deltaUnOptimista,deltaRnfPesimista,deltaRnfOptimista}`. `UnivariableOut={base:IndicadoresProyeccion,impactos:ImpactoSupuestoOut[],dominantesUN:string[],dominantesRNF:string[]}`.

Ordenar cada tornado por `max(abs(deltaPesimista),abs(deltaOptimista))` de su indicador; empate conserva todas las dominantes y orden estable por clave. SVG `tornado_un` y `tornado_rnf`, valores relativos a base y etiquetas de extremos. No sustituirlo por modificar simultáneamente siete variables: eso es comparación de escenarios, no aislamiento de impacto.

## 6. Pruebas de aceptación (US$; redondeo de 01)

| Magnitud | Pesimista | Base sensibilidad | Optimista |
|---|---:|---:|---:|
| Ventas | 9,869,660.00 | 10,428,320.00 | 10,986,980.00 |
| UN | 4,179.60 | 334,906.32 | 689,236.42 |
| RNF financiable | 914,662.17 | 294,060.91 | −379,689.42 |
| Documentos por pagar | 1,434,662.17 | 814,060.91 | 140,310.58 |
| Caja | 358,015.00 | 378,280.00 | 398,545.00 |
| Activo total | 8,770,141.97 | 8,408,034.70 | 8,075,446.07 |
| Capital final | 3,503,839.80 | 3,702,693.79 | 3,984,215.49 |

Ratios se verifican desde esos importes y partidas del balance, no desde valores ya redondeados en UI. Diferencias de RNF teórico se explican por 08; la tabla anterior fija el residual financiable de partidas redondeadas.

**09-A:** tres escenarios reproducen tabla y ocho indicadores. **09-B:** aumentar días manteniendo ventas conserva UN pero aumenta CxC y RNF; no se exige que toda variable cambie todos los indicadores. **09-C:** solo payout cambia retenidas/RNF y no la UN. **09-D:** 14 perturbaciones con base restaurada; como oráculo, cambios exclusivos de días/inventario/AF/payout tienen deltaUN cero. **09-E:** costo y gasto variable sí afectan UN y se identifica dominancia con empates según magnitud. **09-F:** usuario puede alterar el orden pesimista/base/optimista; no se fuerza orden artificial. **09-G:** respuestas fuera de orden no sustituyen el último resultado; crecimiento cero no divide por cero. **09-H:** tres SVG de este módulo son XML válido, contienen las series/etiquetas y no ejecutan contenido del usuario.

**Terminado:** panel, tabla, gráfico y tornados usan el mismo motor y revisión del libro; políticas y RNF quedan transparentes; resultados son reproducibles al guardar los supuestos efectivos.
