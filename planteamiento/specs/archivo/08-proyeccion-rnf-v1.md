# SPEC-08 — Proyección 2026 y RNF

> **ARCHIVADO el 2026-11-24. No implementar para General_P3_V2.** Conserva el contrato anterior por trazabilidad; lo sustituye el SPEC-08 activo de indicadores complementarios. Todas las obligaciones, dependencias y rutas de este archivo son históricas.

**Estado:** para aprobación · **Fuentes:** General módulo 7/§4.1; diseño §7.2. **Depende de:** 05–06. **Hito:** M5.

## 1. Objetivo y modos

Generar ER y BG pro-forma I 2026 desde estados finales 2025, con RNF a plena capacidad y capacidad ociosa. Este spec es propietario del motor compartido con 09. Modo `porcentaje_ventas` usa cocientes históricos exactos; modo `sensibilidad` aplica los overrides y objetivos de 09. No mezclar bases ni alterar el libro para proyectar.

Base debe estar cerrada y cuadrada para generar la versión de entrega. Un periodo abierto solo admite vista previa explícitamente rotulada «base sin cerrar», nunca se confunde con resultado definitivo. Si faltan datos esenciales, devolver SUPUESTOS_FALTANTES/VALIDACION con lista de campos, no cero.

## 2. Entradas y dominios

`ProformaIn={periodoBaseId:Id,anioObjetivo:2026,modo:'porcentaje_ventas'|'sensibilidad',escenario:'base'|'pesimista'|'optimista'|'personalizado',pctAfCrecen:number,overrides:SupuestoIn[]}`. Base de aceptación: 2025. Fuera del caso se pueden presentar otros ejercicios solo cuando exista una base compatible, no se inventan datos.

Claves comunes de 05, con unidades: crec_ventas (ratio >−1), pct_costo_ventas y pct_gastos_operacion_variables (0–1), payout/tasa_isr/pct_af_crecen (0–1), dias_cobranza (0–3600), rotacion_inventario (>0), importes fijos ≥0 en centavos. Valores fuera de rango → VALIDACION con campo; no clamp silencioso. Tasa ISR predeterminada 0.25. Número de acciones entero >0.

Dos alternativas obligatorias del modo exacto: `pctAfCrecen=1` (plena) y `0` (ociosa). No es necesario inventar una capacidad de ventas absoluta para distinguirlas. Un control intermedio se reserva para sensibilidad y se rotula como fracción que escala.

## 3. Estado de resultados pro-forma

Base 2025: VN=9,311,000; CV=6,271,000; gastos operativos variables=1,940,000; depreciación=382,000; amortización=44,000; arrendamientos=156,000; intereses=214,000; ingresos financieros=12,000, todos en US$.

```
S1 = redondear(S0 × (1 + crecimiento))
CV1 = redondear((CV0/S0) × S1)
GV1 = redondear((GV0/S0) × S1)
GO1 = GV1 + depreciacionFija + amortizacionFija + arrendamientosFijos
UAII1 = S1 − CV1 − GO1
UAI1 = UAII1 + ingresosFinancierosFijos − interesesFijos − perdidasExtraordinarias
ISR1 = redondear(UAI1 × tasaISR)
UN1 = UAI1 − ISR1
dividendos1 = redondear(UN1 × payout)
retenidas1 = retenidasFinales0 + UN1 − dividendos1
UPA1 = UN1 / acciones
```

Por defecto, los cinco importes fijos siguen 2025 y pérdidas extraordinarias=0. Todos son editables como supuestos, pero no varían automáticamente con ventas. Para pérdidas se conserva cálculo algebraico de ISR del diseño, marcado «efecto fiscal teórico»; no se afirma que una pérdida genere devolución fiscal real ni se implementa liquidación tributaria.

## 4. Balance y ecuación 4-1

Activos que escalan: caja, CxC netas, inventario y anticipos multiplicados por 1+crecimiento; AF **netos** por 1+crecimiento×pctAfCrecen. Pasivos espontáneos: proveedores y gastos acumulados por pagar por 1+crecimiento. Cada partida se redondea a centavos.

Sin cambio: valores negociables, intangibles netos, inversiones LP, ISR por pagar, dividendos por pagar, deuda LP/porción corriente y capital aportado. No aplicar simultáneamente depreciación al AF neto proyectado: el método especifica su crecimiento neto y ya incluye gasto de depreciación en ER. No proyectar una segunda declaración/pago de dividendos histórica.

```
A* = caja0 + CxCnetas0 + inventario0 + anticipos0 + pctAfCrecen × AFnetos0
L* = proveedores0 + gastosAcumulados0
ΔS = S1 − S0
M = UN1 / S1
RNF_teorico = (A*/S0) × ΔS − (L*/S0) × ΔS − M×S1×(1−payout)
CC1 = capitalAportado0 + retenidas1
documentos1 = totalActivo1 − CC1 − pasivos1ExcluyendoDocumentos
RNF_financiable = documentos1 − documentos0
```

Caja no se usa como residual. Devuelve ambos RNF y `ajusteRedondeo=RNF_financiable−RNF_teorico`. Exigir A=P+C y Δdocumentos=RNF_financiable **exactos**. La tolerancia teórico/financiable es la de diseño §7.4, calculada por número de partidas redondeadas; no tapa errores de clasificación. Con S0=0 o S1=0, rechazar método porcentual con explicación.

RNF negativo representa reducción de documentos. Si documentos1<0, mantener cálculo y advertencia `financiacion_no_factible`: no reubicar automáticamente excedente en caja ni afirmar deuda negativa viable.

## 5. DTO y rutas

`IndicadoresProyeccion` es el tipo del diseño v3.2 con ocho campos: utilidadNeta, margenUtilidad, rnf, documentosPorPagar, saldoEfectivo, roe, razonCirculante, deudasActivos. Los ratios pueden ser null con explicación; importes son centavos enteros.

`ProformaOut={periodoBaseId,anioObjetivo,modo,escenario,revisionBase,supuestosEfectivos,er:EROutProyectado,balance:BalanceOutProyectado,rnf:{Aestrella,Lestrella,deltaVentas,margen,payout,teorico,financiable,ajusteRedondeo},indicadores:IndicadoresProyeccion,advertencias}`. Las filas proyectadas conservan claves del reporte 06, pero se rotulan proyección, no ids de asientos. Revisión identifica la instantánea contable para reproducir resultados.

`proformaGenerar(ctx,ProformaIn):Resultado<ProformaOut>` → POST `/api/v1/proyecciones/proforma`; permiso `proyeccion.ver`. Editar/persistir supuestos es 05 con `supuesto.editar`; calcular un override temporal no necesita escribirlos. Ambos casos de capacidad se pueden pedir con dos llamadas sobre la misma revisión.

## 6. Pantalla

Panel «Base exacta 2026», periodo fuente cerrado, tabla de supuestos con origen (histórico/editado), ER, BG y dos columnas de capacidad. Mostrar RNF y documento inicial/final, caja proyectada y ecuación con coeficientes. Avisar si base o supuestos cambian desde el cálculo; recalcular antes de exportar. Los campos no válidos conservan último resultado como «desactualizado», no como cálculo del valor inválido.

## 7. Pruebas de aceptación (US$)

| Magnitud | Plena capacidad | Capacidad ociosa |
|---|---:|---:|
| Ventas | 10,428,320 | 10,428,320 |
| Costo / gasto variable | 7,023,520 / 2,172,800 | iguales |
| Gasto operativo total | 2,754,800 | 2,754,800 |
| UAII / UAI | 650,000 / 448,000 | iguales |
| ISR / UN | 112,000 / 336,000 | iguales |
| Dividendos / adición retenidas | 134,400 / 201,600 | iguales |
| Caja | 378,280 | 378,280 |
| Activo fijo neto | 4,617,760 | 4,123,000 |
| RNF financiable | 551,250 | 56,490 |
| Documentos por pagar | 1,071,250 | 576,490 |
| Total activo | 8,665,880 | 8,171,120 |
| Capital final | 3,703,350 | 3,703,350 |

**08-A:** comprobar tabla y cada partida conservada. **08-B:** diferencias entre RNF de capacidad = 494,760, igual crecimiento AF netos. **08-C:** aumentar interés fijo US$1 reduce UAI US$1, no altera caja como ajuste. **08-D:** ambos balances cuadran al centavo y no crean asientos. **08-E:** rechazar base cero y supuestos faltantes; RNF negativo no se fuerza a cero. **08-F:** consultar histórico después de proyectar entrega exactamente los mismos datos de 06.

**Terminado:** proyección reproducible, dos capacidades, coeficientes correctos y trazabilidad de redondeo/financiación sin mutar el libro.
