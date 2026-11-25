# SPEC-08 — Indicadores complementarios

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación, no implementado. **Fuente normativa:** [General_P3_V2.md](../General_P3_V2.md), módulo 7 a–g y §4. **Depende de:** 05–07. **Hito:** M7 actualizado.

## 1. Objetivo y límites

Calcular los siete indicadores complementarios de capítulos 2 y 3 desde los estados y entradas de Altamira. Este spec **reemplaza proyección/RNF**, que ya no pertenece al alcance del parcial. No genera estados 2026, supuestos de crecimiento ni escenarios pesimista/base/optimista. No altera el libro por evaluar un contrafactual.

Usar instantánea única de ER/BG/flujo 2024/2025 y datos complementarios por ejercicio (05). Reutilizar las razones y factores DuPont de 07, no fórmulas paralelas en React. Fuentes incompletas producen campos null con motivo; no respuestas inventadas. Importes totales son Centavos; ratios y cocientes por acción conservan el valor crudo y unidad para presentación.

## 2. Indicador a — Escudo fiscal y contrafactual sin gastos no monetarios

Con D=depreciación 2025, Am=amortización 2025 y t=0.25:

```
escudoDepreciacion = redondear(D × t)
escudoAmortizacion = redondear(Am × t)
escudoTotal = redondear((D + Am) × t)
UAI_sinGastos = UAI + D + Am
ISR_sinGastos = redondear(UAI_sinGastos × t)
UN_sinGastos = UAI_sinGastos − ISR_sinGastos
FEO_sinGastos = FEO + (UN_sinGastos − UN) − D − Am
```

El contrafactual elimina los gastos del ER y sus ajustes no monetarios del método indirecto, **manteniendo iguales los movimientos de capital de trabajo y los demás hechos**. Por ello no sumar simplemente D+Am al FEO: desaparece su ahorro fiscal. Para el caso, FEO_sinGastos=FEO−escudoTotal. No se reescribe depreciación acumulada, BG histórico, impuestos por pagar ni pagos reales. Se presenta como análisis algebraico a tasa 25 %, no liquidación tributaria. Si el ISR fuente no coincide con la tasa, mostrar inconsistencia y no certificar el contrafactual como conciliado. Si hay diferencias de redondeo entre componentes y total, mostrarlas explícitamente.

## 3. Indicador b — Costos después de impuestos

Para intereses y arrendamientos por separado: `ahorroFiscal=redondear(gasto×0.25)`; `costoDespues=gasto−ahorroFiscal`. Mostrar importe antes, ahorro y costo después. Son gastos netos de efecto fiscal teórico, no pagos distintos ni flujo deducido dos veces. No compensar intereses con ingresos financieros.

## 4. Indicador c — Cifras por acción y P/U

Para 2024 y 2025: `valorLibros=capitalContableFinal/acciones`, `UPA=UN/acciones`, `DPA=dividendosDeclarados/acciones`. Usar capital y utilidad de 06, no valor nominal ni dividendos pagados. Ambos años tienen 200,000 acciones; dato editable por ejercicio, entero >0.

`PU=precioMercadoAccion/UPA` exige precio de mercado por acción de ese ejercicio. **El enunciado no aporta cotización**: añadir campo opcional `precioMercadoAccion:Centavos|null` y `fechaPrecioMercado:Fecha|null` en 05. Si falta precio: PU=null con motivo `precio_mercado_no_disponible`, sin bloquear VL/UPA/DPA ni el resto de la pantalla. No sustituirlo por US$5 nominal ni por valor en libros. Precio ingresado debe ser >0 y tener fecha del mismo ejercicio; rotularlo como dato aportado por usuario, no cotización observada automáticamente. UPA≤0: PU=null, «no significativo»; acciones ausentes/0 invalidan cocientes.

Los cocientes monetarios por acción viajan como `number` en **centavos por acción sin redondear**, distinto de Centavos totales; se formatean a dos decimales de US$ al final. P/U se calcula desde UPA cruda, no desde US$1.04 redondeado. Conservar también total y denominador en DTO para trazabilidad.

## 5. Indicador d — Conciliación de ventas por producto

Por producto: `ventasProducto=unidades×precioUnitario`, comprobando rango seguro. Suma de productos se compara con **ventas brutas** de la balanza (cuenta 50), no con ventas netas. Mostrar diferencia y alerta si no coincide; no ajustar ventas ni devoluciones para forzar igualdad. Participación=`ventasProducto/sumaVentasProductos`; si suma=0, null explicado. Si hay diferencia, participaciones se rotulan como reparto del detalle capturado, no como conciliación lograda.

Productos tienen id estable por periodo, nombre, unidades enteras ≥0 y precio unitario en centavos ≥0. Fuente 2025: garrafones 1,160,000×US$4.50 y cubetas 480,000×US$9.00. El detalle 2024 no está dado: no copiar automáticamente el de 2025. Este indicador se exige para 2025.

## 6. Indicador e — UN frente a FEO y tres partidas principales

Para cada año: `diferencia=FEO−UN` y puente con D/Am y las seis variaciones operativas de 06: CxC netas, inventarios, anticipos, proveedores, gastos acumulados e ISR por pagar. Cada partida conserva su **contribución con signo al FEO**, saldo inicial/final y fórmula. No incluir caja, deuda financiera ni dividendos en capital de trabajo operativo de este puente.

Top tres por año: ordenar esas seis contribuciones por valor absoluto descendente, empate por clave estable; seleccionar tres y conservar signo. Si hay menos de tres contribuciones no nulas, informar las disponibles y no fabricar causas. D/Am se explica aparte, no compite como partida de capital de trabajo. Verificar `D+Am+sumaContribuciones=diferencia` y mostrar residual cero. Elegir causas desde los datos actuales, no frases fijas sobre crédito si otra partida pesa más.

## 7. Indicador f — Descomposición de la variación de ROE

Método adoptado [Decisión]: **sustitución encadenada en orden margen → rotación → endeudamiento**. M=UN/VN, T=VN/AT, L=AT/CC=1/(1−PT/AT). Índice 0=2024 y 1=2025:

```
efectoMargen = (M1−M0) × T0 × L0
efectoRotacion = M1 × (T1−T0) × L0
efectoEndeudamiento = M1 × T1 × (L1−L0)
variacionROE = ROE1−ROE0 = efectoMargen+efectoRotacion+efectoEndeudamiento
```

No redondear factores intermedios; tolerancia absoluta de conciliación 1e−9. Contribuciones se transportan como ratios y se muestran en **puntos porcentuales**, no porcentajes de variación. Indicar método y orden, pues otro orden puede repartir interacciones de otra forma. Es atribución algebraica, no demostración causal. Si VN/AT/CC impiden factores o hay base patrimonial no positiva, devolver puente no interpretable con motivos, conservando razones calculables de 07.

## 8. Indicador g — Costo de política de crédito

```
ventasDiarias = ventasNetas2025/360
PPC = 360 × CxCnetas2025/ventasNetas2025
excesoDias = PPC−45
diferenciaFirmada = redondear(excesoDias × ventasDiarias)
efectivoAdicionalInmovilizado = max(0,diferenciaFirmada)
```

45 días es referencia normativa de este indicador; se muestra explícita aunque se edite un benchmark de comparación general. Calcular con PPC sin redondear. Forma equivalente de control: `CxCnetas−(45/360)×VN`. Si PPC<45, mostrar diferencia negativa como efectivo liberado respecto a referencia y adicional inmovilizado cero; no denominarlo «costo negativo». VN≤0 → no calculable. No multiplicar por una tasa de interés: se mide **principal inmovilizado**, no gasto financiero anual.

## 9. DTO, API, permisos y pantalla

`ComplementariosIn={periodoA:Id,periodoB:Id}`; para aceptación A=2024, B=2025. `ComplementariosOut={periodoA,periodoB,revisionBase,escudoFiscal,costosDespuesIsr,porAccion:PorAccionOut[],ventasProductos,puentesUnFeo:PuenteUnFeoOut[],duPontVariacion,politicaCredito,advertencias}`. Cada bloque contiene inputs fuente, resultados de las fórmulas anteriores y `estado:'calculado'|'no_calculable'|'inconsistente'`, `motivos:string[]`. Un bloque incompleto no convierte otros en cero. `PorAccionOut` contiene ejercicio, capital, UN, dividendosDeclarados, acciones, VL/UPA/DPA crudos en centavos por acción, precio/fecha opcionales y PU nullable. `PuenteUnFeoOut` contiene ejercicio, UN, FEO, diferencia, D, Am, seis contribuciones, topTres y residual. `duPontVariacion` incluye M/T/L de ambos años, método/orden, tres efectos, cambio total y residual.

`indicadoresComplementarios(ctx,ComplementariosIn):Resultado<ComplementariosOut>` → GET `/api/v1/reportes/indicadores-complementarios?periodoA&periodoB`; permiso `reporte.ver`. Endpoint de lectura, sin asientos ni cambios de supuestos. Precio/productos se guardan por 05 con permiso `captura.editar`. `revisionBase` identifica libro+datos de ambos años; misma instantánea para todos los bloques.

Pantalla «Indicadores complementarios»: siete paneles a–g con fórmulas, años/unidades y datos fuente; tabla por acción 2024/2025, control para precio opcional en captura, conciliaciones y advertencias. Mostrar UN y FEO reales junto a contrafactual, nunca sustituir los históricos. Puente DuPont en tabla de contribuciones y explicación del orden; gráfico adicional opcional, no aumenta el mínimo obligatorio de dos de 07. Exportaciones CSV/HTML a cargo de 11.

## 10. Pruebas de aceptación (US$, ratios crudos salvo indicación)

| ID | Referencia | Resultado esperado |
|---|---|---|
| 08-A | D=382,000; Am=44,000; t=25 % | Escudos 95,500 + 11,000 = **106,500**; UN sin gastos **528,000**; FEO sin gastos **88,000** |
| 08-B | Intereses/arrendamientos 2025 | Antes 214,000/156,000; después **160,500/117,000**; ahorros 53,500/39,000 |
| 08-C | Acciones 200,000, 2024/2025 | VL **16.88125/17.50875**; UPA **2.29125/1.0425**; DPA declarada **0.915/0.415** |
| 08-D | Sin precio de mercado; luego precio ficticio de prueba US$20 en 2025 | PU null con motivo; luego **20/1.0425** veces. US$20 no es dato del caso ni valor predeterminado |
| 08-E | Productos 2025 | Ventas **5,220,000 + 4,320,000 = 9,540,000**; diferencia cero; participaciones **29/53** y **24/53** |
| 08-F | FEO−UN 2024/2025 | **276,000 / −14,000**; topTres2024: Inv −85,000, CxC −77,000, proveedores +45,000; topTres2025: Inv −285,000, CxC −267,000, proveedores +125,000 |
| 08-G | Puente ROE 2024→2025 | ROE **0.135727508330248→0.059541657742557**; efectos ratios margen **−0.078854098874902**, rotación **−0.001524770574680**, deuda **+0.004193018861891**; suma **−0.076185850587691** |
| 08-H | Política crédito 2025 | PPC **50.0698099022661 días**; ventas diarias VN/360; adicional inmovilizado **131,125** |
| 08-I | Producto descuadrado, precio ausente o UPA≤0 | Alertas/PU null según caso; sin datos inventados ni cambios del libro |
| 08-J | PPC menor de 45 y edición de datos fuente | Diferencia firmada/liberación y adicional cero; recalcular bloques afectados sobre nueva revisión |

**Terminado:** siete bloques verificables, método DuPont explícito, estados no calculables honestos y referencias actualizadas al cambiar datos. La ausencia legítima de cotización no impide entregar los demás indicadores, pero P/U debe mostrar la fórmula y permitir calcularlo cuando se aporte precio.
