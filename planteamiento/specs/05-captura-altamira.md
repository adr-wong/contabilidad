# SPEC-05 — Captura y carga de Altamira

**Estado:** para aprobación · **Fuentes:** General §§1–2 y datos del caso; diseño F-11/§10. **Depende de:** 01–04. **Hitos:** datos reales M3, captura completa M5.

## 1. Objetivo

Recibir las cuentas reales de 2024 y 2025, datos complementarios y supuestos; validar antes de afectar el libro. La entrada es un saldo objetivo por cuenta y ejercicio, no un conjunto de resultados prefabricados. Un usuario puede capturar manualmente o cargar la plantilla Altamira, siempre revisable y confirmable.

## 2. Datos fuente y secuencia obligatoria

1. Crear catálogo con correspondencia fila-fuente → cuentaId según diseño §5.2.1. No deducir la clasificación por coincidencias parciales del nombre.
2. Cargar BG 2023 como apertura histórica: AT US$6,731,000, retenidas US$1,701,000 y caja US$310,000. Ejecutar `periodoMarcarReferencia` de 04, sin inventar ER de 2023. En este caso es el primer periodo de empresa y única apertura.
3. Capturar ER 2024 y balance **antes del cierre** reconstruido desde BG publicado: mantener retenidas en US$1,701,000 y dividendos deudores US$183,000; cuentas de resultado contienen los saldos de ER 2024. El resto de cuentas de BG toma sus saldos finales publicados. El ajuste contra apertura 2023 registra el resumen 2024; cierre traslada UN US$458,250 y deja retenidas US$1,976,250.
4. Capturar exactamente las 50 filas de la balanza 2025 **antes del cierre**, con retenidas iniciales US$1,976,250 y dividendos US$83,000. Calcular diferencia frente al libro tras 2024; registrar un ajuste resumen 2025. El cierre deja retenidas US$2,101,750.
5. Cargar acciones 200,000, ISR 25 %, moneda USD, año de cobranza 360, ausencia de bajas/ventas de AF e intangibles en 2025, y ventas por producto: 1,160,000×US$4.50 y 480,000×US$9.00. Estas ventas brutas suman US$9,540,000, no sustituyen ventas netas.

La carga resume operaciones porque no se dispone de diario original: se identifica como «captura de saldos objetivo del caso», sin afirmar que sean transacciones individuales reales. Nunca volver a cargar el BG 2024 cerrado y sumar su UN de nuevo.

## 3. DTO y validaciones

`CapturaIn={periodoId:Id,saldos:SaldoIn[],modo:'objetivo_pre_cierre',fuente:'manual'|'altamira'}`; `CapturaAplicarIn=CapturaIn & {versionLibro:string}`. Debe incluir explícitamente las cuentas con saldo cero que se desean cancelar; una cuenta omitida **no se lleva a cero**. La plantilla del caso entrega el conjunto completo definido para ese ejercicio, y el preview enumera cuentas omitidas con saldo existente.

`CapturaPreviewOut={sumaDebe,sumaHaber,diferencia,activos,pasivos,capitalSinResultado,utilidad,capitalFinal,cuadrada,ajustes:LineaIn[],advertencias:Advertencia[],versionLibro:string}`. `capitalFinal = capitalSinResultado + utilidad` (capitalSinResultado ya resta dividendos una vez). Se muestra A=P+C final y desglose; no se marca descuadre solo porque la balanza esté antes del cierre.

`DatosCompIn/Out={accionesEnCirculacion:number,capacidadPlenaVentas:Centavos|null,ventasActuales:Centavos|null,anioComercial:360,sinBajasAF2025:boolean,sinBajasIntangibles2025:boolean,productos:[{nombre,unidades:number,precioUnitario:Centavos}]}`. Datos del ejercicio se vinculan al periodo cuando puedan variar; 200,000 acciones se conserva para 2024 y 2025, no se reescribe el histórico si se proyecta otro número.

**Precisión C-06 al diseño:** añadir `capturaPrevisualizar(ctx,CapturaIn):Resultado<CapturaPreviewOut>`; `capturaValidarBalance(ctx)` sigue validando libro persistido, no puede detectar por sí sola un formulario aún no aplicado. La previsualización no requiere una tabla de saldos inválidos: la entrada pendiente vive en formulario, se envía al servidor para calcular y no altera el diario.

- Validar cuentas existentes, únicas, imputables, importes ≥0 enteros, como máximo un lado positivo, ejercicio abierto y datos complementarios positivos donde corresponde.
- Si faltan cuentas o clasificación, informar filas/campos exactos. No crear cuentas ni «cuentas de cuadre» implícitas.
- Datos desbalanceados: alerta roja con diferencia; se permite corregir el formulario, no aplicar ni cerrar. El servidor vuelve a comprobar aunque el preview estuviera verde.
- Aplicar requiere `versionLibro` del preview: si hubo cambios, 409 y regenerar preview. Sin diferencia, resultado `{asientoId:null,sinCambios:true}`; no registrar asiento vacío ni duplicar importes.
- Aplicar atómico por ejercicio. Una carga posterior no modifica un ajuste ya registrado: genera otro ajuste por diferencia y lo audita. Periodo cerrado exige reapertura explícita según 04.

## 4. API y HTTP

Todas requieren sesión; captura `captura.editar`, persistir supuestos `supuesto.editar`; consulta contable `reporte.ver`.

| API | Ruta |
|---|---|
| `capturaPrevisualizar(ctx,CapturaIn)` | POST `/api/v1/captura/previsualizacion` |
| `capturaCargarCuentas(ctx,CapturaAplicarIn)` | POST `/api/v1/captura/aplicacion` `{...CapturaIn,versionLibro}` |
| `capturaValidarBalance(ctx,{periodoId})` | GET `/api/v1/captura/cuadre?periodoId` |
| `datosComplementariosGuardar/Obtener` | PUT / GET `/api/v1/datos-complementarios?periodoId` |
| `supuestosGuardar(ctx,SupuestosGuardarIn)` | PUT `/api/v1/supuestos` con periodoBaseId/modo/escenario en cuerpo |
| `supuestosListar(ctx,SupuestosFiltro)` | GET `/api/v1/supuestos?periodoBaseId&modo&escenario` |

`SupuestoIn={clave,valor?:number,importeCentavos?:Centavos}`; exactamente uno de valor/importeCentavos. `SupuestosFiltro={periodoBaseId:Id,modo:'porcentaje_ventas'|'sensibilidad',escenario:'base'|'pesimista'|'optimista'|'personalizado'}`; `SupuestosGuardarIn=SupuestosFiltro & {supuestos:SupuestoIn[]}`. Guardar devuelve confirmación con revisión; listar devuelve `{...SupuestosFiltro,supuestos:SupuestoOut[],revision}`, donde `SupuestoOut` agrega unidad. Rechazar ids de base ajena/inexistente y claves duplicadas.

Tasas se almacenan como ratio, días/veces con unidad explícita. `modo` diferencia porcentaje_ventas/sensibilidad: clave persistente `(empresa,periodoBase,modo,escenario,clave)`, precisión del esquema inicial respecto a la tabla simplificada del diseño. Consultar no mezcla las dos bases. Guardar actualiza atómicamente las claves enviadas; no borra las omitidas. Claves monetarias: depreciacion_fija, amortizacion_fija, arrendamientos_fijos, intereses_fijos, ingresos_financieros_fijos, perdidas_extraordinarias.

Persistencia complementaria: `datos_complementarios` se identifica por `(empresa_id,periodo_id)` con FK compuesta al periodo; las colecciones de productos cuelgan del mismo par. `supuestos` añade `periodo_base_id` y `modo` a su clave/FK, con una revisión por conjunto de SupuestosFiltro. Son precisiones de C-07 para la migración inicial; no se dejan como campos sin destino en una fila global de empresa.

Cambiar supuestos nunca registra movimientos históricos. Si faltan claves, `SUPUESTOS_FALTANTES` incluye su lista; no completar con ceros silenciosamente.

## 5. Pantalla

Pestañas «2023 referencia», «2024», «2025», «Datos complementarios», «Supuestos». Tabla editable de cuenta, código, rubro, debe y haber; totales calculados por núcleo y alerta de cuadre. Acciones «Cargar plantilla», «Validar», «Ver ajustes» y «Aplicar». Plantilla llena entradas fuente, no totales calculados.

Preview muestra saldo actual, objetivo y diferencia por cuenta; requiere confirmación explícita. Salir con cambios sin aplicar pide confirmación. UI distingue importes fuente, cálculo de vista previa y registros ya aplicados; no presenta proyección como dato histórico.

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
| 05-H | Guardar escenario base de sensibilidad | No modifica porcentajes exactos de proforma ni estados 2024/2025 |
| 05-I | Guardar mismo escenario/clave para dos periodosBaseId | Cada consulta recupera su valor independiente; ausencia de base explícita devuelve 400 |

**Terminado:** caso reproducible sin transcripciones de respuestas, entradas auditables, captura inválida no contamina el libro y ambos modos de supuestos se conservan sin sobrescribirse.
