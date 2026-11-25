# SPEC-04 — Diario, libros y periodos

**Revisión V2:** 2026-11-24, se mantienen integridad e inmutabilidad. **Estado:** para aprobación · **Fuentes:** General_P3_V2 §2 y reglas; diseño compatible §§5–7; F-02/03/04, NF-05, T-01…05/07. **Depende de:** 01–03. **Hitos:** M1/M2.

## 1. Objetivo

El libro registrado es la única fuente de saldos. Borradores y captura pendiente no afectan reportes. Operaciones registradas son inmutables; correcciones conservan el original y su reversión. Sin eliminación de periodos ni asientos registrados.

## 2. DTO y casos de uso

- `LineaIn={cuentaId:Id,debito:Centavos,credito:Centavos,descripcion?:string}`. Exactamente un lado positivo, otro cero; cuenta hoja clasificada de la empresa. Descripción opcional ≤500 caracteres.
- `AsientoIn={periodoId:Id,fecha:Fecha,descripcion:string,lineas:readonly LineaIn[]}`. Descripción 1–500; mínimo dos líneas para registrar; borrador puede estar incompleto. El tipo normal lo asigna el servidor; apertura/cierre/reversión solo por sus comandos autorizados.
- `AsientoOut={id,periodoId,fecha,tipo,estado,numero:number|null,descripcion,usuarioId,revierteId:Id|null,lineas:LineaOut[]}`. `LineaOut` añade id.
- `PeriodoIn={ejercicio:number,fechaIni:Fecha,fechaFin:Fecha}`; año 1900–9999, fechas en ese ejercicio, inicio ≤ fin y sin solaparse. `PeriodoOut` añade id, `estado:'abierto'|'cerrado'|'referencia'` y cierreActivoId nullable. Caso Altamira: ejercicios naturales 2023–2025. Solo abierto permite movimientos; referencia también queda bloqueado en triggers.
- `SaldoIn={cuentaId,debito,credito}` con como máximo un lado positivo; ambos cero permitidos como objetivo de captura pero omitidos al generar líneas. No duplicar cuenta en la misma carga.
- `MovOut={asientoId,numero,fecha,descripcion,debito,credito,saldoFirmado}`; orden por fecha/número/id. `CuentaTOut={cuentaId,saldoInicialFirmado,debitos:MovOut[],creditos:MovOut[],saldoFinalFirmado}`.
- `BalanzaOut={periodoId,filas:[{cuentaId,inicialDebito,inicialCredito,movDebito,movCredito,finalDebito,finalCredito}],totales,cuadrada}`. Los saldos iniciales se derivan de periodos anteriores; no volver a sumar `saldos_iniciales`.

Saldo contable firmado universal = debe − haber; saldo natural = ese saldo para D, su negativo para A. Las columnas débito/crédito de Balanza usan el signo contable universal, no cambian por naturaleza. Advertencia de saldo anómalo si el saldo natural es negativo.

## 3. Reglas de registro y corrección

1. Crear/editar/descartar únicamente borradores de periodo abierto; sin líneas huérfanas. Cambiar fecha o periodo vuelve a comprobar límites y estado. Periodos con registros no permiten cambiar sus fechas.
2. Registrar valida cuentas, rubros, mínimo dos líneas, enteros seguros, sumas iguales y fecha dentro del periodo. En una transacción asigna `MAX(numero)+1` de la empresa, registra y audita. El número no se reserva en borrador; fallo no consume correlativo.
3. No se puede introducir un asiento ya registrado mediante INSERT ni modificar su cabecera o líneas por SQL. Triggers de UPDATE controlan tanto OLD.asiento_id como NEW.asiento_id.
4. Reversión normal: periodo abierto y fecha de corrección dentro del mismo periodo del original; líneas idénticas con lados intercambiados. `ReversionIn={motivo:string,fecha?:Fecha}` y `asientoRevertir(ctx,id,ReversionIn)` usa por defecto la fecha original si se omite fecha; si está cerrado requiere reabrir primero, no elige otro año silenciosamente. Motivo 1–500. Índice único sobre revierteId impide segunda reversión. Un asiento nuevo correcto se registra separadamente.
5. Cambios en un ejercicio anterior se rechazan si existe uno posterior cerrado. Si los posteriores están abiertos, saldos y reportes se recalculan y la UI advierte el efecto en periodos sucesivos. No hay caché financiera persistente.

## 4. Apertura y cierre/reapertura

- `saldosInicialesCargar` solo opera en el primer periodo, antes de apertura registrada. Valida cuadre; `periodoAbrir` genera una apertura en fecha inicial. Solo una por empresa, bajo una transacción. La tabla de entrada queda inerte tras registrar; modificarla después está prohibido.
- Periodos siguientes heredan saldos; abrirlos no genera otra apertura. La captura de 05 genera ajustes a objetivos, no otra apertura.
- `CierreIn={cuentaRetenidasId:Id}` y `periodoCerrar(ctx,periodoId,CierreIn)` exigen periodo abierto, anteriores cerrados o marcados referencia histórica, sin borradores pendientes y con libro cuadrado. La cuenta destino es obligatoria, hoja imputable, de la empresa y rubro utilidades_retenidas; la UI preselecciona si solo hay una, sin elección arbitraria cuando hay varias. Calcula saldos de resultado del ejercicio, genera contrapartidas que los dejan en cero y traslada UN a esa cuenta. Cancela dividendos con débito a la misma retenida y crédito a dividendos. Sin resultados ni dividendos que cancelar: VALIDACION, no crear un asiento vacío. Una pérdida debita retenidas.
- `periodoReabrir` exige permiso y motivo, sin ejercicios posteriores cerrados. En una transacción autoriza internamente el cambio a abierto, registra reversión exacta del cierre y elimina el puntero activo. Si algo falla, queda cerrado y sin reversión parcial. No se habilita un bypass público de periodo cerrado.

**C-03, precisión al diseño:** un periodo tiene **un cierre activo**, no un solo cierre durante toda su vida. `periodos.cierre_activo_id` enlaza un asiento de cierre registrado de la misma empresa/periodo, nullable. Cada ciclo conserva su cierre/reversión; el repositorio exige que no haya otro activo. Se retira el índice único perpetuo `ux_asiento_cierre_periodo` al implementar la migración aprobada. El ER cerrado usa el cierre apuntado, no «el primer cierre». El ER abierto y el flujo excluyen todos los cierres y sus reversiones; otros asientos normales y sus reversiones se netean normalmente.

La referencia inicial 2023 de Altamira es un periodo histórico sin ER disponible. `periodoMarcarReferencia(ctx,id,{motivo}):Resultado<void>` admite únicamente el primer periodo abierto de la empresa, con su única apertura registrada y sin ningún otro asiento (ni borrador) ni resultados/dividendos. En una transacción comprueba esas condiciones, estadoCuadre, cambia estado a referencia y audita el motivo; no genera cierre ni establece cierreActivoId. Requiere periodo.cerrar. Referencia es terminal en v1: no admite edición, nuevas líneas ni reapertura; corregir una carga inicial errónea antes de marcarla, o crear un archivo nuevo, sin sobrescribir historia. Cierre 2024 acepta referencia 2023 como antecedente. No puede solicitarse un ER 2023 como si fuera cero. Esta transición explícita se registra como C-09 del índice.

## 5. API y rutas

Todas con prefijo `/api/v1`; escrituras requieren el permiso del verbo y lecturas `asiento.ver`/`periodo.ver`, libros `reporte.ver`.

| API | HTTP | Permiso de escritura |
|---|---|---|
| asientoCrearBorrador / Listar | POST / GET `/asientos` | asiento.editar |
| asientoBorradorActualizar / Descartar | PUT / DELETE `/asientos/:id` | asiento.editar |
| asientoRegistrar | POST `/asientos/:id/registro` | asiento.registrar |
| asientoRevertir | POST `/asientos/:id/reversion` `{motivo,fecha?}` | asiento.revertir |
| periodoCrear / Listar | POST / GET `/periodos` | periodo.crear |
| saldosInicialesCargar | PUT `/periodos/:id/saldos-iniciales` `{saldos}` | periodo.abrir |
| periodoAbrir / Cerrar | POST `/periodos/:id/apertura` / `/cierre` (cierre lleva `{cuentaRetenidasId}`) | periodo.abrir / periodo.cerrar |
| periodoReabrir | POST `/periodos/:id/reapertura` `{motivo}` | periodo.reabrir |
| periodoMarcarReferencia | POST `/periodos/:id/referencia` `{motivo}` | periodo.cerrar |
| mayor / cuentaT | GET `/reportes/mayor` / `/reportes/cuenta-t?cuentaId&desde&hasta` | — |
| balanza | GET `/reportes/balanza?periodoId` | — |

Filtros de diario: periodoId, desde/hasta, estado, tipo; no incluir borradores en reportes financieros por opción del usuario. Apertura/registro/reversión/cierre devuelven id de asiento; reapertura confirmación con id de reversión en el DTO de resultado.

## 6. Pantallas

Diario con filtros y estado/número; editor de líneas con total debe/haber y diferencia visible, sin calcular resultados financieros. Acciones registrar/revertir con confirmación y fecha editable de reversión. Periodos muestra fechas, abierto/cerrado/referencia, cierre activo e historial de ciclos; cierre exige confirmar cuenta destino retenidas. Marcar referencia muestra condición terminal y pide motivo/confirmación. Mayor, Cuenta T y Balanza permiten navegar al asiento fuente. Advertencias de periodos previos quedan visibles antes de confirmar.

## 7. Pruebas de aceptación

| ID | Condición | Resultado esperado |
|---|---|---|
| 04-A | D=10000 caja, H=10000 capital | Registro con número 1; Mayor caja +10000; Balanza cuadra |
| 04-B | D=10000, H=9999 | DESCUADRE; sin número ni líneas parciales |
| 04-C | Registrar una línea o cuenta agrupadora | Rechazo; SQL directo tampoco lo permite |
| 04-D | Registrar y revertir un asiento normal | Saldos vuelven al inicio; original permanece visible |
| 04-E | Segunda apertura de empresa / segunda reversión del mismo asiento | DUPLICADO |
| 04-F | Cerrar → reabrir → corregir → cerrar | Dos cierres históricos, uno activo; ER coincide con actividad vigente y no con cierre viejo |
| 04-G | Revertir cierre mientras sigue cerrado por endpoint normal | PERIODO_CERRADO; solo comando de reapertura puede componer la operación |
| 04-H | Fallo en la reversión interna de reapertura | Periodo sigue cerrado y sin cambios parciales |
| 04-I | Apertura primer año + periodo siguiente | Saldo inicial segundo año coincide con final anterior, sin duplicación |
| 04-J | Marcar 2023 solo con apertura; luego cerrar 2024 | 2023 referencia sin cierre ficticio; no admite movimientos ni reapertura; 2024 sí puede cerrar |
| 04-K | Dos cuentas retenidas y destino omitido/inválido | VALIDACION; no se elige una por orden de id |
| 04-L | Fecha de reversión dentro/fuera del ejercicio original | Se usa la fecha solicitada en Mayor / rechazo sin escrituras |

**Terminado:** ciclo completo probado por API, defensas SQL, UI y propiedades de partida doble, incluyendo dos ciclos de cierre y periodos posteriores.
