# SPEC-05 — Captura y carga de Altamira

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación · **Fuente normativa:** General_P3_V2 §§1–2, módulo 1 y reglas; diseño F-11/§10 solo como antecedente compatible. **Depende de:** 01–04. **Hitos:** datos reales M3, captura completa M5.

## 1. Objetivo

Recibir las cuentas reales de 2024 y 2025 y datos complementarios; validar antes de afectar el libro. La entrada es un saldo objetivo por cuenta y ejercicio, no un conjunto de resultados prefabricados. Un usuario puede capturar manualmente o cargar la plantilla Altamira, siempre revisable y confirmable. General_P3_V2 ya no pide supuestos de proyección; no se implementan su tabla, endpoints ni formulario. Los cambios de datos en vivo son evaluaciones temporales de [09](09-variaciones-entrada.md).

## 2. Datos fuente y secuencia obligatoria

1. Crear catálogo con correspondencia fila-fuente → cuentaId según diseño §5.2.1. No deducir la clasificación por coincidencias parciales del nombre.
2. Cargar BG 2023 como apertura histórica: AT US$6,731,000, retenidas US$1,701,000 y caja US$310,000. Ejecutar `periodoMarcarReferencia` de 04, sin inventar ER de 2023. En este caso es el primer periodo de empresa y única apertura.
3. Capturar ER 2024 y balance **antes del cierre** reconstruido desde BG publicado: mantener retenidas en US$1,701,000 y dividendos deudores US$183,000; cuentas de resultado contienen los saldos de ER 2024. El resto de cuentas de BG toma sus saldos finales publicados. El ajuste contra apertura 2023 registra el resumen 2024; cierre traslada UN US$458,250 y deja retenidas US$1,976,250.
4. Capturar exactamente las 50 filas de la balanza 2025 **antes del cierre**, con retenidas iniciales US$1,976,250 y dividendos US$83,000. Calcular diferencia frente al libro tras 2024; registrar un ajuste resumen 2025. El cierre deja retenidas US$2,101,750.
5. Cargar acciones 200,000, ISR 25 %, moneda USD, año de cobranza 360, ausencia de bajas/ventas de AF e intangibles en 2025, y ventas por producto: 1,160,000×US$4.50 y 480,000×US$9.00. Estas ventas brutas suman US$9,540,000, no sustituyen ventas netas. No hay precio de mercado de acciones en la fuente: iniciar ese campo en null, sin usar el valor nominal US$5 como cotización.

La carga resume operaciones porque no se dispone de diario original: se identifica como «captura de saldos objetivo del caso», sin afirmar que sean transacciones individuales reales. Nunca volver a cargar el BG 2024 cerrado y sumar su UN de nuevo.

## 3. DTO y validaciones

`CapturaIn={periodoId:Id,saldos:SaldoIn[],modo:'objetivo_pre_cierre',fuente:'manual'|'altamira'}`; `CapturaAplicarIn=CapturaIn & {versionLibro:string}`. Debe incluir explícitamente las cuentas con saldo cero que se desean cancelar; una cuenta omitida **no se lleva a cero**. La plantilla del caso entrega el conjunto completo definido para ese ejercicio, y el preview enumera cuentas omitidas con saldo existente.

`CapturaPreviewOut={sumaDebe,sumaHaber,diferencia,activos,pasivos,capitalSinResultado,utilidad,capitalFinal,cuadrada,ajustes:LineaIn[],advertencias:Advertencia[],versionLibro:string}`. `capitalFinal = capitalSinResultado + utilidad` (capitalSinResultado ya resta dividendos una vez). Se muestra A=P+C final y desglose; no se marca descuadre solo porque la balanza esté antes del cierre.

`ProductoIn={clave:string,nombre:string,unidades:number,precioUnitario:Centavos}`; `DatosCompIn={accionesEnCirculacion:number,anioComercial:360,tasaIsr:0.25,sinBajasAF:boolean|null,sinBajasIntangibles:boolean|null,productos:ProductoIn[],precioMercadoAccion:Centavos|null,fechaPrecioMercado:Fecha|null}`. `DatosCompOut={periodoId:Id,datos:DatosCompIn,revisionDatos:string}`. No hay capacidad de ventas ni variables 2026. Acciones entero >0; los datos se vinculan por ejercicio, conservando 200,000 para 2024/2025.

Productos: claves únicas (1–50 caracteres `[a-z0-9_]+`), nombre 1–150, unidades enteras ≥0 y precio entero ≥0, máximo 100 filas. Plantilla 2025 tiene `garrafon_5g` y `cubeta_industrial`; precios de entrada son 450/900 centavos. Productos 2024 pueden estar vacíos por falta de detalle: no se copian de 2025. Cotización opcional exige precio >0 y fecha válida del mismo ejercicio, o ambos null. No obtener cotización externa por inferencia ni bloquear otros indicadores si falta. Cambio de datos complementarios invalida sus derivados, pero no genera asientos contables.

**Precisión C-06 al diseño:** añadir `capturaPrevisualizar(ctx,CapturaIn):Resultado<CapturaPreviewOut>`; `capturaValidarBalance(ctx,{periodoId})` sigue validando libro persistido, no puede detectar por sí sola un formulario aún no aplicado. La previsualización no requiere una tabla de saldos inválidos: la entrada pendiente vive en formulario, se envía al servidor para calcular y no altera el diario.

- Validar cuentas existentes, únicas, imputables, importes ≥0 enteros, como máximo un lado positivo, ejercicio abierto y datos complementarios positivos donde corresponde.
- Si faltan cuentas o clasificación, informar filas/campos exactos. No crear cuentas ni «cuentas de cuadre» implícitas.
- Datos desbalanceados: alerta roja con diferencia; se permite corregir el formulario, no aplicar ni cerrar. El servidor vuelve a comprobar aunque el preview estuviera verde.
- Aplicar requiere `versionLibro` del preview: si hubo cambios, 409 y regenerar preview. Sin diferencia, resultado `{asientoId:null,sinCambios:true}`; no registrar asiento vacío ni duplicar importes.
- Aplicar atómico por ejercicio. Una carga posterior no modifica un ajuste ya registrado: genera otro ajuste por diferencia y lo audita. Periodo cerrado exige reapertura explícita según 04.

## 4. API y HTTP

Todas requieren sesión; modificar captura/datos complementarios `captura.editar`; consulta contable `reporte.ver`. La evaluación de una copia temporal de entradas usa 09 y no concede permisos de escritura del libro.

| API | Ruta |
|---|---|
| `capturaPrevisualizar(ctx,CapturaIn)` | POST `/api/v1/captura/previsualizacion` |
| `capturaCargarCuentas(ctx,CapturaAplicarIn)` | POST `/api/v1/captura/aplicacion` `{...CapturaIn,versionLibro}` |
| `capturaValidarBalance(ctx,{periodoId})` | GET `/api/v1/captura/cuadre?periodoId` |
| `datosComplementariosObtener(ctx,{periodoId})` | GET `/api/v1/datos-complementarios?periodoId` |
| `datosComplementariosGuardar(ctx,{periodoId,revisionDatos,datos:DatosCompIn})` | PUT `/api/v1/datos-complementarios` con el mismo cuerpo |

Persistencia complementaria: `datos_complementarios` tiene PK `(empresa_id,periodo_id)`, FK compuesta al periodo, acciones INTEGER, precio de mercado INTEGER nullable, fecha TEXT nullable, condiciones operativas y revisión INTEGER. Productos en tabla hija con PK `(empresa_id,periodo_id,clave)`, FK al mismo par, unidades/precio INTEGER. Las revisiones se incrementan atómicamente al guardar. Ausencia inicial se representa con revisión opaca `0`; el PUT revalida revisionDatos y rechaza 409 si cambió. Esta precisión C-07 sustituye los datos globales/supuestos del diseño; no se implementa tabla de supuestos del capítulo 4.

Guardar datos devuelve DatosCompOut sobre la nueva revisión. Consultar/guardar exige periodo existente de la empresa. Cotización/productos son datos complementarios revisables incluso si el periodo contable está cerrado: quedan auditados, con revisión nueva, sin alterar el diario, el cierre ni las cifras históricas. Cambiar un saldo de cuenta sí requiere reapertura/captura según 04. No confundir permitir un dato analítico revisable con permiso de editar asientos cerrados.

## 5. Pantalla

Pestañas «2023 referencia», «2024», «2025» y «Datos complementarios» por ejercicio. Tabla editable de cuenta, código, rubro, debe y haber; totales calculados por núcleo y alerta de cuadre. Acciones «Cargar plantilla», «Validar», «Ver ajustes», «Aplicar» y «Probar cambio sin aplicar» (09). Datos complementarios muestra acciones, productos y cotización opcional con aviso de ausencia en la fuente. No hay pestaña Supuestos/2026. Plantilla llena entradas fuente, no totales calculados.

Preview muestra saldo actual, objetivo y diferencia por cuenta; requiere confirmación explícita. Salir con cambios sin aplicar pide confirmación. UI distingue importes fuente, cálculo de vista previa y registros ya aplicados; datos de prueba no sustituyen los del libro ni las cotizaciones ausentes.

## 6. Pruebas de aceptación

| ID | Entrada / acción | Resultado esperado |
|---|---|---|
| 05-A | Las 50 filas 2025 intactas | Debe=haber=US$20,116,250; 50 ids fuente únicos |
| 05-B | Reducir caja 2025 US$1 sin contrapartida | Diferencia US$1; no se registra ajuste |
| 05-C | Secuencia 2023 → 2024 → cierre → 2025 | Retenidas 2024 US$1,976,250; 2025 cierre US$2,101,750 |
| 05-D | Aplicar dos veces la misma captura sin cambios intermedios | Segunda sinCambios; totales no se duplican |
| 05-E | Cuenta repetida/inexistente/padre o dos lados positivos | Error de fila; nada aplicado |
| 05-F | Aplicar preview después de otro asiento | 409; se exige recalcular diferencias |
| 05-G | Productos 2025 y acciones | Ventas brutas US$9,540,000; 200,000 acciones; no se confunde con VN US$9,311,000 |
| 05-H | Precio mercado null / US$20 ficticios con fecha 2025 válida | No se inventa precio / se guarda por ejercicio y P/U usa ese dato con procedencia usuario |
| 05-I | Editar productos/acciones de 2025 y conservar 2024 | Cada consulta recupera su dato independiente; sin periodoId devuelve 400 |
| 05-J | Guardar datos con revisionDatos antigua | 409 sin pérdida de cambios de otro usuario |

**Terminado:** caso reproducible sin transcripciones de respuestas, entradas auditables, captura inválida no contamina el libro y productos/cotización por ejercicio alimentan 08 sin valores inventados. La entrada de un solo cambio no balanceado sigue mostrando alerta durante la sustentación.
