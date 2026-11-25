# SPEC-06 — Estados financieros históricos

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación · **Fuente normativa:** General_P3_V2 módulos 2–4/§§1–2; diseño §7 compatible. **Depende de:** 03–05. **Hitos:** ER/BG M3, flujo M5.

## 1. Alcance y fuentes

Estado de resultados por ejercicio, Balance a fecha y comparativo 2024/2025, conciliación de retenidas, flujo indirecto y FCL del caso. Solo libro registrado; no tomar totales de fixtures como resultados de producción. ER cerrado desde cierre activo de 04; abierto desde actividad excluyendo cierres y sus reversiones. BG incluye toda la actividad vigente hasta fecha, también cierres/reversiones que se netean.

Para una fecha previa al cierre, la utilidad acumulada hasta esa fecha se incorpora una vez al capital; el estado actual «cerrado» del periodo no autoriza omitir utilidad de una fecha histórica anterior al cierre. Para fecha final cerrada, la utilidad ya está en retenidas. No emitir ER/flujo 2023 sin fuente disponible.

## 2. Estado de resultados

Orden fijo, con detalle individual y subtotales:

1. Ventas brutas − devoluciones/descuentos = ventas netas.
2. Materiales + mano de obra + costos indirectos = costo de ventas.
3. Ventas netas − costo = utilidad bruta.
4. Gastos operativos variables + arrendamientos + depreciación + amortización = gasto operativo.
5. Utilidad bruta − gasto operativo = UAII.
6. UAII + ingresos financieros − intereses − pérdidas extraordinarias = UAI.
7. ISR histórico contabilizado, validado contra 25 % de UAI = impuesto del periodo.
8. UN = UAI − ISR; UPA cruda = UN / acciones; presentación dos decimales.

Una diferencia de impuesto se muestra como inconsistencia de fuente: no reescribir el libro automáticamente ni modificar la cuenta ISR silenciosamente al probar otra cuenta. Si faltan acciones, UPA null con advertencia, no dividir por cero. Para Altamira los datos obligatorios deben estar completos antes de aceptación. Datos de cotización ausentes solo afectan P/U de 08, no UPA ni los estados.

## 3. Balance y retenidas

Activos circulantes netos de estimación; AF brutos menos depreciación acumulada; intangibles menos amortización acumulada e inversiones LP en otros activos. PC incluye todos los pasivos corrientes, aunque sus flujos pertenezcan a actividades distintas. PLP separado; capital común, prima y retenidas conservan renglones.

Capital abierto = cuentas C **excluyendo dividendos** − saldo de dividendos + utilidad acumulada no transferida. Cerrado: dividendos cero y utilidad en retenidas. No restar dos veces el dividendo por ser cuenta deudora.

Conciliación: `retenidasFinales2024 + UN2025 − dividendosDeclarados2025 = retenidasFinales2025`. Antes de cerrar, informar retenidas calculadas «sin cerrar» y saldo de libro por separado; no afirmar que el saldo contabilizado ya fue transferido. Diferencia distinta de cero es alerta roja y se incluye en `CuadreOut`.

## 4. Flujo indirecto y efectivo libre

Solo Caja y bancos es efectivo. Signos de variaciones = final menos inicial, en magnitud natural neta. Usar dos balances comparables y ER del ejercicio:

```
FEO = UN + depreciacion + amortizacion
    − ΔCxC_netas − Δinventarios − Δanticipos
    + Δproveedores + Δgastos_acumulados + ΔISR_por_pagar
FEF = − compras_AF − compras_intangibles − Δvalores_negociables − Δinversiones_LP
dividendos_pagados = declarados − Δdividendos_por_pagar
FINF = Δdocumentos_CP + Δ(deuda_LP + porcion_corriente) + aportes_netos − dividendos_pagados
FCL = FEO − compras_AF − dividendos_pagados
```

En Altamira aumento del costo bruto de AF/intangibles = compras por ausencia de ventas/bajas; 2024 se verifica contra los renglones fuente. Depreciación/amortización se ajustan una vez desde ER; contra de clientes se netea una vez, no se suma además como ajuste. Retenidas no se toma como flujo de financiamiento. Agregar deuda LP y su porción corriente evita tomar reclasificación como pago monetario.

Comprobar al centavo: FEO+FEF+FINF = caja final−inicial y caja inicial+Δ = caja final. Además verificar clasificación y detalle: cuadrar el total no demuestra que cada actividad sea correcta. Si el usuario desmarca condiciones de ausencia de bajas/ventas y no aporta información suficiente, devolver VALIDACION; no inferir compras por diferencia.

## 5. DTO, rutas y permisos

`FilaEstado={clave:string,etiqueta:string,cuentaId:Id|null,nivel:number,importe:Centavos,esSubtotal:boolean}`. Contra se presenta como importe negativo, sin alterar su saldo natural fuente. `EROut={periodoId,filas,ventasNetas,UAII,UAI,ISR,utilidadNeta,acciones,upa:number|null,advertencias}`.

`BalanceOut={fecha,filas,totalActivo,totalPasivo,totalCapital,utilidadNoTransferida,diferencia,advertencias}`. `BalanceComparativoOut={periodoA,periodoB,balanceA,balanceB,retenidas:{inicial,utilidad,dividendos,finalCalculada,finalLibro,diferencia,sinCerrar}}`.

`FlujoOut={periodoId,operacion:FilaEstado[],inversion:FilaEstado[],financiamiento:FilaEstado[],FEO,FEF,FINF,FCL,dividendosPagados,cajaInicial,cajaFinal,variacionCaja,diferencia,advertencias}`. `CuadreOut={sumasDiarioIguales,balanceIgual,balanzaIgual,retenidasIguales,diferencias,estado:'ok'|'alerta'|'sin_datos'}`; periodo no identificado explícitamente usa el seleccionado en UI y se envía en HTTP, no una variable global del servidor.

| API | GET `/api/v1/...` |
|---|---|
| estadoResultados | `reportes/resultados?periodoId` |
| balanceGeneral | `reportes/balance?fecha` |
| balanceComparativo | `reportes/balance-comparativo?periodoA&periodoB` |
| flujoEfectivo | `reportes/flujo?periodoId` |
| estadoCuadre | `reportes/cuadre?periodoId` |

Todas requieren `reporte.ver`; parámetros de ejercicio/rango validados. Snapshot coherente de lectura para reportes compuestos: dos partes de un mismo resultado no pueden proceder de revisiones distintas del libro.

El evaluador de entradas de 09 puede usar los mismos cálculos con una copia coherente de saldos pre-cierre. Es una fuente de solo lectura distinta del libro, no un mecanismo para editar asientos cerrados. El puente UN/FEO y el contrafactual fiscal de 08 consumen los renglones del mismo FlujoOut; no calculan flujos con una fórmula alternativa.

## 6. Pantallas

Selector de ejercicio, cabecera empresa/USD/fecha y estado de cierre. ER con renglones y UPA; BG comparativo con dos columnas y panel retenidas; flujo con tres actividades, caja inicial/final y FCL. Indicador global de cuadre siempre visible, texto además de color. Exportar/Imprimir delega a 11 sin recalcular.

## 7. Pruebas de aceptación (importes en US$, transporte ×100)

| Magnitud | 2024 | 2025 |
|---|---:|---:|
| Ventas netas | 8,575,000 | 9,311,000 |
| Costo de ventas | 5,573,000 | 6,271,000 |
| Gasto operativo | 2,219,000 | 2,522,000 |
| UAII / UAI | 783,000 / 611,000 | 518,000 / 278,000 |
| ISR / UN | 152,750 / 458,250 | 69,500 / 208,500 |
| UPA cruda / presentada | 2.29125 / 2.29 | 1.0425 / 1.04 |
| Activo total | 6,985,250 | 7,793,750 |
| Pasivo total | 3,609,000 | 4,292,000 |
| Capital final | 3,376,250 | 3,501,750 |
| Retenidas finales | 1,976,250 | 2,101,750 |
| FEO | 734,250 | 194,500 |
| FEF | −330,000 | −775,000 |
| FINF | −277,000 | 481,000 |
| Dividendos pagados | 177,000 | 89,000 |
| Cambio de caja | 127,250 | −99,500 |
| FCL | 227,250 | −669,500 |

**06-A:** reproducir cada renglón publicado 2024, no solo tabla anterior. **06-B:** 2025 retenidas = 1,976,250+208,500−83,000. **06-C:** ER antes de cierre = ER desde cierre activo, incluso tras segundo ciclo. **06-D:** consultar BG antes de la fecha de cierre conserva utilidad no transferida correcta. **06-E:** mover documentos CP a operación debe fallar comparación de actividades aunque caja total cuadre. **06-F:** acciones ausentes/denominadores cero devuelven advertencia, no números ficticios.

**Terminado:** valores históricos y detalle comprobados por núcleo y pantalla; cierre no destruye la capacidad de consultar ER y flujo; probar cambios de entradas o un contrafactual de 08 no modifica el libro. El FCL negativo 2025 debe conservar su signo y permitir sustentar la pregunta 1 de V2.
