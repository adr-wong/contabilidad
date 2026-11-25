# SPEC-09 — Cambios de entradas y recálculo en vivo

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación, no implementado. **Fuente normativa:** [General_P3_V2.md](../General_P3_V2.md), reglas de sustentación y módulo 1. **Depende de:** 05–08. **Hitos:** soporte M3, aceptación M7/M10.

## 1. Objetivo y alcance

Permitir que el profesor cambie datos de entrada de 2024/2025, que el grupo explique qué razones cambian antes de revelar el resultado y que el aplicativo recalcule con alertas de integridad. **No es sensibilidad de proyecciones**, no genera 2026/RNF ni escenarios de crecimiento. Es una vista previa temporal de entradas históricas, separada del libro confirmado.

Editar una sola cuenta puede descuadrar la balanza: no eliminar la alerta, inventar una cuenta de ajuste ni modificar efectivo/ISR/capital silenciosamente. Recalcular no autoriza sobrescribir asientos registrados; persistir requiere el flujo de captura/reapertura de 04/05.

## 2. Flujo de demostración

1. Seleccionar ejercicio y revisión; leer la captura **pre-cierre** reconstruida, incluso si el periodo está cerrado. No editar el saldo cero de resultados después del cierre como si fuera entrada original.
2. Crear copia en memoria de esa entrada; cambios son saldos objetivo por cuenta, no incrementos implícitos. Mostrar original y candidato, con lista explícita de todas las cuentas modificadas.
3. Antes de revelar números, registrar en pantalla una predicción del grupo (texto y razones esperadas ↑/↓/igual/indeterminada). No se califica automáticamente; se puede omitir con acción explícita para uso normal, sin fingir que se hizo la predicción.
4. Validar forma/cuadre e ISR. Mostrar alerta de diferencia ante cambio aislado. Para revelar resultados completos, solicitar contrapartidas y corrección fiscal **explícitas**; el sistema puede sugerir el ISR al 25 % como cálculo rotulado, pero no lo aplica sin confirmar el cambio de esa cuenta.
5. Evaluar la entrada completa coherente con el mismo motor de 06–08, marcando todos los resultados como «vista previa no aplicada». Comparar antes/después y razones afectadas. Descartar restaura pantalla base sin escribir BD.
6. Si el usuario decide guardar: permiso captura.editar y guardia de versión; si está cerrado, reapertura autorizada primero; validar/aplicar ajustes por diferencia y cerrar de nuevo cuando corresponda. No guardar el contrafactual fiscal del indicador a como si fuera operación real.

No se permite simular silenciosamente desde una base contablemente inválida. Si hay descuadre o incoherencia fiscal, la evaluación devuelve alertas y `resultadosCompletos=null`. Puede devolver **impactos directos parciales** de fórmulas cuyo conjunto de inputs esté definido (por ejemplo, cobertura de intereses o PPC), rotulados «parcial, no estado financiero válido». No publicar un DuPont global conciliado ni indicadores globales válidos sobre un BG incoherente.

## 3. Contratos y seguridad

`CambiosPeriodoIn={periodoId:Id,cambios:SaldoIn[],datosComplementarios?:DatosCompIn}`; `VariacionEntradaIn=CambiosPeriodoIn & {versionLibro:string,periodosRelacionados?:CambiosPeriodoIn[]}`. Cambios reemplaza solo las cuentas listadas, sin ids duplicados ni cuentas ajenas. Se puede editar el ejercicio elegido (2024 o 2025) y opcionalmente el otro como relacionado, máximo dos ejercicios distintos; 2023 referencia no se edita en esta evaluación. Validar forma, unidades y ámbito de datos complementarios igual que 05, **no su permiso de escritura**: reporte.ver permite sustituir cotización/productos/acciones solo dentro de esta copia. Guardarlos realmente sigue requiriendo captura.editar y revisionDatos de 05.

`VariacionEntradaOut={periodoId,revisionBase,cambiosNormalizados,cuadre:CapturaPreviewOut,inconsistenciasFiscales:Advertencia[],inconsistenciasContinuidad:Advertencia[],prediccionesDisponibles:ClaveRazon[],impactosDirectos:[{clave,antes:number|null,despues:number|null,motivo,parcial:true}],resultadoPeriodoEvaluado:null|{estados,razones},resultadosCompletos:null|{estados,razones,complementarios},advertencias}`. Si hay relacionados, cambiosNormalizados y validaciones incluyen su periodoId y diferencias, no los ocultan bajo el principal. resultadoPeriodoEvaluado puede existir cuando ese ejercicio es coherente, aunque falle continuidad con el otro; resultadosCompletos comparativos exige ejercicios/fiscalidad/continuidad coherentes.

**Política de continuidad 2024→2025 [Decisión]:** mantener por defecto todos los **saldos objetivo pre-cierre 2025 sin cambios**, no propagar automáticamente el ajuste 2024 a caja o retenidas 2025. Los saldos iniciales usados para flujos/continuidad sí proceden del cierre candidato 2024, no de un caché anterior. Si las retenidas iniciales de la captura 2025 ya no coinciden con retenidas finales candidatas 2024, marcar inconsistencia con ambos importes y diferencia; no emitir el conjunto comparativo como válido ni un flujo conciliado que ignore esa discontinuidad. Se puede mostrar el año editado válido por separado y comparaciones directas rotuladas parciales. El usuario puede aportar cambios explícitos al año relacionado mediante periodosRelacionados y volver a validar ambos. Todos los cálculos leen el mismo snapshot; no se escribe ni corrige silenciosamente el ejercicio posterior.

`variacionEntradaEvaluar(ctx,VariacionEntradaIn):Resultado<VariacionEntradaOut>` → POST `/api/v1/evaluaciones-entrada`; permiso `reporte.ver`. Validar límites y datos antes de cálculo. No hay endpoint de escritura propio: aplicación de cambios usa 05. Guardar el libro exige permisos de captura/periodo; visualizar una evaluación no los concede. Estados abiertos/cerrados del libro no se cambian por evaluar.

Métodos internos reciben una fuente de datos de solo lectura (snapshot de libro o candidato) para reutilizar fórmulas de 06–08. No crear una segunda implementación en HTTP/React ni una tabla de saldos fuente paralela. HTTP debe rechazar versionLibro obsoleta con 409 antes de mezclar candidato con otra revisión. Datos complementarios temporales no se guardan por este endpoint; al persistirlos se usa revisionDatos de 05.

## 4. Pantalla y actualización

Acción «Probar cambio de entradas» desde captura o reportes; original/candidato lado a lado, cuenta, debe/haber y diferencia. Paso de predicción y botón «Revelar cálculo»; después de revelar, cambios válidos se evalúan tras 250 ms y las respuestas antiguas se descartan por secuencia. Estado pendiente/desactualizado visible, sin mostrar resultado anterior como válido para nueva entrada.

Con descuadre, mantener entradas y alerta; mostrar únicamente impactos directos parciales con contexto, más opción «Completar contrapartidas». Mostrar todos los cambios, incluyendo ISR si el usuario lo ajusta. Acciones «Descartar» y «Volver a captura para aplicar» distintas; ningún cambio de preview invalida una sesión ni reemplaza el caso fuente en disco. Sin obligación de tres escenarios ni tornados.

## 5. Pruebas de aceptación (US$)

| ID | Edición | Resultado esperado |
|---|---|---|
| 09-A | Solo CxC brutas +10,000 | Alerta de descuadre por 10,000; PPC parcial sube y rotación CxC parcial baja; resultados completos null; libro intacto |
| 09-B | CxC brutas +10,000 y caja −10,000 | Candidato cuadrado; CxC netas=1,305,000, caja=327,750; UN/AT/CC sin cambio; PPC sube, rotación CxC baja, circulante/rápida iguales; costo de crédito=141,125; FEO=184,500 |
| 09-C | Solo intereses +10,000 | Descuadre e incoherencia de ISR; cobertura intereses parcial=518000/224000 y cargos fijos=674000/380000; no se inventa contrapartida ni resultado global válido |
| 09-D | Intereses +10,000, gasto ISR −2,500 y caja −7,500, cambios explícitos de prueba | Candidato cuadrado; UAI=268,000; ISR=67,000; UN=201,000; AT=7,786,250; CC=3,494,250; FEO=187,000; caja=330,250; coberturas y margen bajan; bases de 2024 intactas |
| 09-E | Descartar cualquiera de las evaluaciones anteriores | Estados originales 2025 conservan UN=208,500 y caja=337,750; ninguna línea/asiento adicional |
| 09-F | Aplicar preview sobre periodo cerrado o revisión antigua | PERIODO_CERRADO / 409; evaluación no evita guardas del libro |
| 09-G | Precio de mercado 2025 aportado o cambiado | P/U se recalcula desde UPA cruda; balance no cambia y no se inventa cotización |
| 09-H | Respuestas llegan fuera de orden y se revela una predicción | Se conserva la última entrada y se distingue lo predicho de lo calculado; no afirmar predicción acertada automáticamente |
| 09-I | En 2024 intereses +10,000, ISR −2,500 y caja −7,500; sin relacionados | UN2024=450,750; retenidas finales2024=1,968,750; 2025 objetivo conserva retenidas iniciales1,976,250; alerta de continuidad por7,500, comparativo completo null y libro intacto |
| 09-J | 09-I más cambios relacionados explícitos 2025: retenidas iniciales −7,500 y caja −7,500 | Ambas entradas cuadran; UN2025=208,500; retenidas finales2025=2,094,250; caja2025=330,250; diferencia caja2025 sigue −99,500; continuidad ya conciliada |
| 09-K | Lector con reporte.ver prueba precio/productos/acciones, luego intenta guardarlos | Evaluación temporal permitida; PUT de datos sin captura.editar responde 403 y no modifica metadatos ni libro |

Las contrapartidas de 09-B/09-D pertenecen al **caso de prueba declarado**, no son una regla para completar automáticamente cualquier cambio del profesor. El grupo debe explicar la dirección de las razones con referencia a sus numeradores/denominadores antes del cálculo; el software aporta comparativo y trazabilidad, no una conclusión memorizada independiente de la edición real.

**Terminado:** cambios interactivos con contexto, descuadre honesto y resultados de las mismas fórmulas, sin pérdida de la fuente ni edición ilegal de asientos cerrados.
