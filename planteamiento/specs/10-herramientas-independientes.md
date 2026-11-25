# SPEC-10 — Herramientas independientes

> **Revisión General_P3_V2, 2026-11-24:** extensión conservada por trazabilidad del proyecto; no es uno de los siete módulos ni condición para aprobar el parcial V2. No implementar antes de los indicadores/cambios de entradas si pone en riesgo la entrega. No contiene ni sustituye proyección/RNF retirados.

**Estado:** para aprobación; interpretación académica A-06 provisional · **Fuentes:** requisitos F-09/10; diseño §7.5. **Depende de:** tipos/validaciones de 01, sin BD ni sesión. **Hito:** M8, construible en paralelo desde M0.

## 1. Alcance y aislamiento

Evaluar un plan por flujos descontados y calcular interés simple/compuesto entre periodos. No leer ni escribir catálogo, diario o empresa. Disponibles desde pantalla pública local; solo API pura, sin conexión SQL. No son requisitos financieros de General_P3_V2 ni deben retrasar sus siete módulos.

## 2. Sostenibilidad: entradas y reglas

`PlanIn={inversionInicial:Centavos,flujos:readonly Centavos[],tasaDescuento:number}`. Inversión >0, flujos longitud 1–1000, importes enteros seguros (flujos pueden ser negativos), tasa finita >−1. Un flujo ocurre al final de cada periodo; tasa es por ese mismo periodo, no se anualiza. Cálculos intermedios en número fraccional y redondeo monetario de 01 al emitir; rechazar desbordamiento/no finito.

```
VAN = −I0 + Σ(t=1..n) Ft/(1+k)^t
indiceRentabilidad = (VAN_sin_redondear+I0)/I0
```

TIR para flujo convencional (I0 negativo y Ft≥0, al menos uno positivo): buscar raíz de VAN(i)=0 mediante bisección, i>−1. Intervalo inferior −0.999999; superior inicial 1, duplicar hasta cambio de signo o límite 1,000,000; máximo 200 iteraciones y tolerancia de tasa 1e−9. Si no hay bracket o convergencia, `tir=null` y motivo específico. Flujos no convencionales (algún Ft<0): no afirmar unicidad; `tir=null`, motivo `flujo_no_convencional`, aunque VAN sí se calcule. No declarar «no existe TIR» cuando solamente no se ha podido determinar una única.

Recuperación simple/descontada: acumular flujos (descontados para la segunda) hasta recuperar I0; interpolar la fracción del primer periodo que cruza el umbral. Si no recupera en horizonte, null y explicación. Flujos no convencionales muestran advertencia: el primer cruce no garantiza recuperación permanente.

`PlanOut={van:Centavos,tir:number|null,motivoTir:string|null,indiceRentabilidad:number,periodoRecuperacion:number|null,periodoRecuperacionDescontado:number|null,sostenible:boolean,advertencias:Advertencia[]}`. Sostenible según criterio provisional del diseño: VAN>0 y (TIR null o TIR>k). Si TIR null, rotular que el juicio depende de VAN y no confirma TIR. VAN cero no es sostenible bajo este criterio estricto.

## 3. Intereses: entradas y reglas

`InteresIn={capital:Centavos,tasaEsperada:number,periodoContableDias?:number,periodoObjetivoDias:number,capitalizacion:'simple'|'compuesta'}`. Capital≥0, periodo contable>0 (default 360), periodo objetivo≥0, tasa>−1 y finita. Días pueden ser fraccionarios positivos; horizonte cero da interés cero. El año comercial aquí es parámetro de la herramienta, no cambia los 360 días de cobranza de Altamira.

```
r = diasObjetivo/diasContable
interesSimple = redondear(C×i×r)
interesCompuesto = redondear(C×((1+i)^r−1))
tasaVerdadera = i×r, o (1+i)^r−1, según capitalizacion
montoFinal = C + interesElegido
diferenciaTasas = tasaVerdadera − tasaEsperada
```

`InteresOut={interesSimple,interesCompuesto,montoFinal:Centavos,tasaVerdadera:number,diferenciaTasas:number,formula:string}`. Ambos intereses se devuelven aunque se elija uno para monto final. La fórmula indica C, i, r y días realmente usados. No presentar diferencia entre tasas de horizontes distintos como arbitraje o error del banco.

## 4. API, HTTP y pantallas

`sostenibilidad(PlanIn):Resultado<PlanOut>` → POST `/api/v1/herramientas/sostenibilidad`. `intereses(InteresIn):Resultado<InteresOut>` → POST `/api/v1/herramientas/intereses`. Sin sesión; conservan guardias locales Host/Origin y validación del servidor. Tamaño JSON máximo 256 KiB y longitudes anteriores, evitando trabajo ilimitado.

Pantalla Plan: inversión, flujos por periodo, tasa con unidad, VAN/TIR/recuperación y advertencias; agregar/quitar filas no calcula finanzas en React. Pantalla Intereses: capital, tasa, días fuente/objetivo y elección simple/compuesta, resultados paralelos y fórmula. Mostrar criterio provisional y opción de volver al menú sin perder datos accidentalmente.

## 5. Pruebas de aceptación

Importes siguientes en US$, transporte en centavos:

| ID | Entrada | Resultado esperado |
|---|---|---|
| 10-A | I0=100, flujos=[110], k=0.10 | VAN=0; TIR≈0.10; índice=1; sostenible=false |
| 10-B | I0=100, flujos=[121], k=0.10 | VAN=10; TIR≈0.21; índice=1.1; sostenible=true |
| 10-C | I0=100, flujos=[50], k=0 | VAN=−50; recuperación null; sostenible=false |
| 10-D | I0=100, flujos=[230,−132] | VAN calculable; TIR null por no convencional, sin afirmar unicidad |
| 10-E | C=1000, i=0.21, fuente=360, objetivo=180 | Simple=105; compuesto=100; monto compuesto=1100; tasa efectiva=0.10; diferencia=−0.11 |
| 10-F | C=1000, i=0.12, fuente=objetivo=360 | Ambos intereses=120; tasa verdadera=esperada |
| 10-G | Horizonte 0 / días fuente 0 | Interés 0 / VALIDACION, respectivamente |
| 10-H | Inv inicial 0, tasa −1 o flujos >1000 | VALIDACION; no ejecuta bisección inválida |

**Terminado:** pruebas manuales y numéricas, límites de convergencia y mensajes honestos sobre TIR. Modificar este módulo no cambia ningún resultado histórico/proyectado de Altamira.
