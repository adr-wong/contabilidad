# SPEC-11 — Exportación, impresión y respaldos

**Estado:** para aprobación · **Fuentes:** T-09; diseño §§3.2, 4.6–4.7, 10. **Depende de:** 01–02 y DTO de reportes disponibles. **Hitos:** HTML M3, completo M8.

## 1. Objetivo y límites

Entregar archivos fieles al núcleo y recuperar una empresa sin perder transacciones WAL. No calcular versiones alternativas de reportes en el exportador. Exportación no modifica datos; respaldo escribe solo por el repositorio/adaptador autorizado. Sin servicio de archivos arbitrarios por rutas enviadas desde el navegador.

## 2. Reportes y formatos admitidos

Se concreta `ReporteId` para todos los entregables: diario, mayor, balanza, balance, balance_comparativo, resultados, flujo, razones, razones_comparativas, horizontal, vertical, proforma, sensibilidad, escenarios y univariable. Es ampliación explícita del enum abreviado del diseño; sus DTO pertenecen al spec de origen. `razones` es una sola fecha/ejercicio; `razones_comparativas` renderiza RazonesComparativasOut de 07, incluidos DuPont y comentarios; `sensibilidad` renderiza SensibilidadOut individual; `escenarios` renderiza EscenariosComparativosOut de 09, con las tres columnas y sus supuestos.

| Formato | Cobertura | Reglas |
|---|---|---|
| CSV | Todos los reportes tabulares anteriores | UTF-8 con BOM, coma, CRLF, comillas dobles escapadas; encabezados y unidades; secciones con columna tipo/etiqueta, no mezclas de anchos |
| HTML | Todos los reportes anteriores | Documento autónomo, CSS de impresión, sin llamadas externas, código ni fuentes remotas |
| TXT | Diario, Mayor, Balanza, ER, BG y flujo | Columnas y encabezados legibles; importes con dos decimales |
| SVG | Solo GraficoId de 07/09 y flujo | XML seguro, leyenda/unidades, series idénticas al núcleo; no «exportar un Balance entero» como SVG sin gráfico definido |

Combinación no soportada → VALIDACION, no archivo vacío. Diario/Mayor usan rango, Mayor exige cuentaId; Balanza/ER/flujo/razones periodoId; balance_comparativo/razones_comparativas/horizontal/vertical periodoA/B; balance fecha; proforma/sensibilidad/escenarios/univariable periodoBaseId y supuestos efectivos/revisión. Escenarios exporta tres escenarios completos, no solo el seleccionado en pantalla.

Cada archivo lleva empresa, USD, fecha de reporte, estado histórico/proyectado, periodo, método/base y advertencias pertinentes. Proyecciones incluyen supuestos efectivos y diferenciación RNF histórico/ajustado; no exportar un resultado que ya quedó desactualizado sin rotularlo o recalcular.

CSV evita inyección de fórmulas en **texto** que empiece con `=`, `+`, `-`, `@`, tabulación o retorno: anteponer apóstrofo y entrecomillar. No convertir importes negativos numéricos en texto protegido. Nombres se escapan también en HTML/SVG. Fórmulas de Excel no se usan para recomputar resultados exportados.

## 3. Contratos y rutas

`ExportIn={reporte:ReporteId,formato:'csv'|'html'|'svg'|'txt',params:ExportParams}`; `ExportParams` es unión discriminada según reporte, no un objeto de todos opcionales que permita parámetros incompletos. `exportar(ctx,reporte,formato,params):Resultado<Uint8Array>` usa render del DTO completo de origen. HTTP POST `/api/v1/exportaciones`, permiso `exportar` y permiso de consulta del origen.

Respuesta HTTP exitosa: bytes con Content-Type correcto y `Content-Disposition: attachment; filename=...`; para impresión HTML, vista previa segura en pestaña/ventana y acción de imprimir del navegador. Nombre generado por servidor (`altamira-balance-2025.html`), nunca ruta arbitraria. Error conserva JSON de 01, no un binario ilegible.

`graficoGenerar` de 07 produce SVG desde id/params; gráfico `flujo` muestra FEO/FEF/FINF y pertenece a este adaptador visual sobre `FlujoOut`, sin fórmulas propias. SVG de 09 solo con proyeccion.ver.

## 4. Respaldo y verificación

`respaldoCrear(ctx,destinoControlado):Promise<Resultado<RespaldoOut>>`; `RespaldoOut={nombreArchivo,creadoEn,bytes,versionEsquema,verificado:boolean}`. `respaldoVerificar(ctx,rutaControlada):Resultado<VerificacionRespaldo>`; `VerificacionRespaldo={integridadOk,fkOk,applicationIdOk,versionCompatible,empresaIdentificada,errores:string[]}`.

HTTP POST `/api/v1/respaldos` genera nombre en directorio de respaldos configurado; GET `/api/v1/respaldos/:nombre/descarga` permite solo nombres existentes generados por la aplicación. POST `/api/v1/respaldos/:nombre/verificacion` comprueba copia en modo lectura. Permiso `respaldo.admin`. El navegador no puede pasar `C:\...`, `../` ni rutas de red para que el servidor las abra.

- Usar API nativa backup y esperar su finalización; si no está disponible en la versión fijada, alternativa VACUUM INTO documentada/probada. No copiar solo `.db` mientras hay WAL activo.
- No ejecutar dentro de una transacción contable abierta. Backup puede representar una instantánea anterior a escrituras concurrentes: el resultado declara su revisión/fecha; no mezcla páginas.
- Verificar copia: integrity_check devuelve exactamente `ok`, foreign_key_check sin filas, application_id y user_version compatibles. Si falla, marcar no verificado y no ofrecerlo como respaldo válido.
- No sobrescribir silenciosamente un respaldo existente; nombre único por fecha/hora y sufijo. Error de disco/permisos → INTERNA sanitizada, sin archivo final presentado como correcto.

## 5. Restauración controlada

V1 entrega procedimiento local/offline, no un endpoint que sobrescriba el archivo abierto:

1. Seleccionar copia y validarla, incluyendo versión/esquema/empresa.
2. Cerrar aplicación y conexiones por completo, confirmar que el proceso terminó.
3. Conservar copia del archivo original y sus auxiliares como conjunto de recuperación; no descartar un WAL no consolidado ni mezclar auxiliares viejos con la copia restaurada.
4. Colocar respaldo validado en un directorio nuevo de empresa, sin `-wal/-shm` de la anterior; arrancar indicando ese `.db`.
5. Verificar nuevamente integridad, FK, empresa, login, últimos asientos y cifras de control.

No restaurar versión futura ni migrar destructivamente la única copia. El manual explica que durante ejecución existen `.db`, `-wal` y `-shm`; «un ejecutable + un archivo empresa» es paquete inicial, no promesa de ausencia de auxiliares en ejecución.

## 6. Pantallas

Acción exportar en cada reporte con formatos realmente soportados; estado generando/listo/error y descarga sin rutas locales expuestas. Pantalla Respaldo para admin: crear, listar copias del directorio propio, verificar, descargar y abrir instrucciones de restauración. No ofrecer botón «restaurar sobre BD abierta».

## 7. Pruebas de aceptación

| ID | Condición | Resultado esperado |
|---|---|---|
| 11-A | Exportar BG 2025 y ER 2024 | HTML/CSV contienen US$7,793,750 de AT y US$458,250 de UN, según reporte, sin recalcular |
| 11-B | Nombre `=HYPERLINK(...)` o comillas/saltos | CSV protegido y parseable; HTML/SVG escapados |
| 11-C | TXT proforma no soportado | VALIDACION, no archivo falso |
| 11-D | Registrar asiento, dejar WAL activo, hacer backup | Copia incluye una instantánea consistente y pasa integrity/FK |
| 11-E | Ruta `../../otra.db` o nombre no generado | Rechazo antes de acceso al disco |
| 11-F | Respaldo con FK inválida o versión futura | Verificación negativa; restauración no autorizada |
| 11-G | Restaurar copia en directorio nuevo | Mismos asientos y cifras de la revisión respaldada, sin mezclar WAL original |
| 11-H | Usuario sin exportar/respaldo.admin llama API | 403 y ningún archivo escrito |
| 11-I | Exportar razones_comparativas y escenarios en HTML/CSV | Dos años y DuPont/comentarios; tres escenarios y ocho indicadores, respectivamente, sin truncar al activo |

**Terminado:** render verificado contra DTO, descargas seguras y al menos una restauración real ensayada. Una copia no verificada/restaurada no satisface recuperación.
