# SPEC-12 — Entrega y aceptación integral

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación · **Fuente normativa:** General_P3_V2, entregables/reglas/§4; diseño §§3.4, 9–13 compatible. **Depende de:** 01–09 y 11; 10 es extensión no evaluada en V2. **Hitos:** spike M0, empaquetado M9, aceptación M10.

## 1. Objetivo y alcance final

Entregar aplicativo local reproducible, menú completo, datos Altamira, siete módulos de capítulos 2–3, manual y diagnóstico con respuestas a las siete preguntas de §4. Demostrar funcionamiento sin instalar runtime en la máquina destino. Por instrucción del responsable (2026-11-25), se usa TypeScript/Bun + bun:sqlite/Drizzle + React/Vite/Recharts y Zod; `bun build --compile` sustituye SEA. No se implementan por requisito V2 pro-forma/RNF, sensibilidad de proyecciones, tres escenarios/tornados, C, Estado de Cambios en Patrimonio ni notas NIIF completas. No se confunde «estructura consistente» con un juego NIIF completo.

## 2. Paquete y arranque

- Ejecutable Bun compilado del sistema operativo probado + archivo de empresa o creación guiada en primer uso. Datos editables van en directorio de usuario con permisos; nunca dentro del ejecutable ni junto a él en carpeta de solo lectura por obligación.
- El arranque permite indicar archivo de empresa por opción documentada `--db <ruta>` o elegir ruta configurada; no abre rutas recibidas por HTTP. Un archivo nuevo activa 02. No se distribuyen credenciales admin universales en el ejemplo.
- Puerto local disponible, solo 127.0.0.1; informar URL y abrir navegador mediante argumento seguro de proceso, sin concatenación de shell con entradas. Si falla apertura automática, imprimir/mostrar URL de recuperación desde el adaptador servidor, no desde core.
- Servir build React local sin CDN ni conexión a Internet. Manejar refresh de rutas React con fallback a index solo para páginas, no para `/api/v1` o archivos inexistentes; API desconocida debe devolver 404 JSON.
- Verificar al salir que no queda proceso escribiendo ni backup pendiente. Instancia adicional sobre el mismo archivo se rechaza con mensaje claro o se coordina explícitamente; v1 recomienda una sola instancia, no promete concurrencia segura por compartir runtime.

## 3. Verificación temprana de empaquetado

M0 debe fijar versión exacta compatible y generar ejecutable con `bun build --compile` que sirva index, aplique migraciones Drizzle y abra SQLite mediante `bun:sqlite`. Verificar recursos embebidos, persistencia externa y reinicio desde un directorio ajeno al proyecto. No tratar pseudocódigo como build probado.

Incluir assets React y migraciones mediante mecanismos de embedding realmente soportados por la versión de Bun. Si se necesita distribuir `dist/`, registrar cambio de paquete y pedir aprobación; no declararlo «un solo ejecutable». Evitar dependencias nativas externas salvo decisión justificada, porque el objetivo es instalación cero. Probar Windows como objetivo primario y Linux si se entrega ese binario; macOS no se anuncia compatible sin construir/probar allí.

## 4. Menú y navegación

Menú principal ofrece, con permisos de 02: Captura, Catálogo, Diario, Mayor/Cuenta T, Balanza, Periodos, Estados, Razones, Horizontal/Vertical, **Indicadores complementarios**, **Probar cambios de entradas**, Exportación/Respaldos, Administración y Ayuda. Herramientas accesorias de 10 solo si se entrega la extensión. No hay enlaces obligatorios a Proyección 2026/Sensibilidad retiradas. Se permite agrupar opciones, no ocultar módulos evaluados a un admin.

Siempre visibles empresa, ejercicio activo, usuario y estado de cuadre. No hay selección global de periodo en servidor: cada petición lleva su criterio. Accesos directos/recarga mantienen la misma vista o redirigen al login con destino seguro. Teclado, etiquetas de campos, mensajes de validación asociados y leyendas de gráficos; color no es único indicador.

## 5. Pruebas de aceptación por niveles

La tabla conserva el inventario de evidencia previsto originalmente. **Actualización del responsable (2026-11-25):** usar Bun y solo `bun:test` para unitarias y API esenciales, incluidas guardas de BD; no crear suites E2E pesadas ni scripts vacíos para aparentar cumplimiento. Los comandos realmente existentes y su evidencia se registran en cada plan/hito; `npm run` se sustituye por `bun run`. El alcance contable de aceptación no se reduce por simplificar las herramientas de pruebas.

| Script previsto | Evidencia requerida |
|---|---|
| `npm run typecheck` | TypeScript strict, noUncheckedIndexedAccess y exactOptionalPropertyTypes sin errores |
| `npm run lint` | Límites de capas, SQL parametrizado, sin console en core/repo, sin promesas flotantes |
| `npm run test:unit` | Dinero/fechas, indicadores a–g, límites y herramientas si se incluyen |
| `npm run test:api` | Cada función pública y cada permiso, incluyendo errores/rollback |
| `npm run test:db` | Violaciones por SQL directo y migraciones, incluso UPDATE origen/destino |
| `npm run test:propiedades` | Partida doble, corrección por reversión y A=P+C, con semilla de fallo reproducible |
| `npm run test:golden` | Capas núcleo/escala/Altamira, indicadores a–g y referencias independientes de V2 |
| `npm run test:http` | Rutas/DTO, cookies, Host/Origin, errores y descargas |
| `npm run test:e2e` | Pantallas reales sobre caso, cambios en vivo y resultados mostrados |
| `npm run schema:check` | Migración → dump generado sin drift |
| `npm run build` / `npm run package` | Front/servidor y ejecutable reproducibles con lockfile |

El plan de implementación deberá crear estos scripts y comandos específicos por prueba; este spec no reemplaza ese plan. La evidencia de cada hito registra revisión, comandos, plataforma y resultado; no marcar pruebas «pasadas» por estar descritas aquí.

## 6. Recorrido integral obligatorio

1. Máquina sin Node instalado: ejecutar paquete, configurar empresa y admin.
2. Cargar Altamira con secuencia 2023/2024/2025 del spec 05; mostrar alerta al introducir un descuadre y corregirlo.
3. Reproducir **cada renglón** de estados 2024 fuente; construir y cerrar 2025 conservando UN/retención/flujo correctos de 06.
4. Verificar Mayor, Balanza y Cuenta T; ciclo cierre → reapertura → corrección → cierre con valores reconstruidos.
5. Mostrar 13 razones de dos años, industria, semáforos, comentarios y DuPont con tolerancia relativa 1e−9 sin redondear.
6. Analizar cada cuenta y cada partida de ambos estados y mostrar dos SVG de análisis.
7. Ejecutar los siete bloques complementarios de 08: escudo US$106,500, UN contrafactual US$528,000, FEO contrafactual US$88,000; costos netos de ISR; VL/UPA/DPA, P/U null sin cotización y calculable con precio de prueba; productos conciliados, puente UN/FEO, variación ROE y costo de crédito US$131,125.
8. Antes de revelar resultados, explicar las razones afectadas por cambios de CxC e intereses. Ejecutar 09-A/C para ver alertas del cambio aislado y luego 09-B/D con contrapartidas explícitas para recálculo completo; comprobar reversibilidad de la vista previa y fuente intacta. No se sustituyen por cambios de supuestos 2026.
9. Exportar reportes; crear/verificar respaldo, restaurarlo en directorio nuevo y cotejar cifras. Comprobar permisos con un lector y un admin.
10. Abrir ayuda/manual e informe. No usar respuestas precargadas en lugar de fórmulas: al cambiar datos fuente debe cambiar el resultado y conservar las identidades.

## 7. Manual, informe y sustentación

**Manual, máximo 3 páginas:** arranque sin runtime, acceso/asistente, captura/alerta, menú/estados, indicadores a–g, precio de mercado opcional, evaluación de entradas sin guardar, exportación y recuperación. Capturas legibles y pasos mínimos del recorrido; no intentar documentar todas las pantallas con detalle enciclopédico.

**Informe ejecutivo, máximo 6 páginas:** diagnóstico 2025 vs 2024 e industria; ventas/márgenes, cobranza/inventarios, liquidez/endeudamiento, flujo/FCL e indicadores complementarios; recomendaciones concretas a gerencia/banco y respuestas explícitas a las **siete preguntas de §4**, dentro del límite de seis páginas (no anexos que oculten respuestas requeridas). Cifras rastreables al aplicativo; separar evidencia, interpretación y recomendaciones. No sustituir preguntas nuevas por necesidades de fondos 2026.

**Sustentación:** grupo 3–4; exposición ≤10 minutos y preguntas ≤7; cualquier integrante debe operar y explicar fórmulas. Ensayo con selección aleatoria de quien responde una pregunta §4 y predice dirección de razones al editar una cuenta **antes** de mostrar resultados. Distinguir cambio aislado desbalanceado de edición coherente con contrapartidas. Aplicativo e informe propios; registrar autoría y fuentes, no copiar entregables de otro grupo.

### 7.1 Matriz de preguntas del informe y evidencia

| Pregunta V2 | Evidencia mínima del aplicativo / interpretación a redactar |
|---|---|
| 1. Maquinaria, préstamos y FCL | 06 inversión por compras AF separada de financiamiento por deuda; FCL 2025 **−US$669,500** y dividendos pagados US$89,000. Explicar limitación de autofinanciar inversión/dividendos, sin inferir asignaciones de cada préstamo no detalladas |
| 2. Libros frente a mercado de terrenos/edificios | BG a costo histórico/depreciación, política contable y explicación de limitación ante banco. No inventar tasación de activos ni confundir cotización de acciones con valor de mercado de inmuebles |
| 3. Calidad operativa del efectivo | UN US$208,500, FEO US$194,500 y puente 08-e con no monetarios +426,000 y capital de trabajo −440,000; CxC/inventarios/proveedores. Explicar política de crédito y acumulación de inventarios según evidencia, sin afirmar que una sola partida explica todo |
| 4. Categorías y deterioro | 07 clasifica 13 razones en cuatro categorías; comparar evolución y benchmark, justificar cuál empeora más con criterio explícito, sin sumar unidades incompatibles |
| 5. Calidad de utilidades | Pérdida extraordinaria US$38,000, CxC netas, cobros y al menos **dos razones concretas** con valores 2024/2025; justificar opinión, no una etiqueta fija |
| 6. Renovación de crédito | Cobertura interés=518000/214000 y cargos fijos=674000/370000 frente a 4.5/3.0; incorporar liquidez, flujo y condiciones recomendadas. Decisión argumentada del grupo, no aprobación bancaria automática |
| 7. Explicación de ROE | Puente 08-f en puntos porcentuales, distinguiendo operación (margen/rotación) de financiación (multiplicador), y recomendaciones coherentes con magnitud/signos. El mayor endeudamiento puede elevar ROE algebraico mientras empeora riesgo |

La matriz define cobertura, no respuestas memorizadas: las cifras deben cambiar si cambian entradas. El informe lo redacta el equipo y puede utilizar tablas/exportaciones; no se exige un generador automático de opiniones. En la aceptación se revisa presencia de respuestas 1–7, fuentes, coherencia con datos y límites de páginas.

**Fecha documental:** 2026-11-30 antes de las 18:00. Confirmar segundo bloque de sustentación: el enunciado contiene una fecha/mes incompatible; no cambiarla unilateralmente. Redactar manual/informe desde M3; terminar interfaz no equivale a haber terminado el entregable académico.

## 8. Condición de terminado

- Los **siete módulos evaluados** pasan el recorrido y sus criterios específicos, incluidos indicadores a–g y reglas de cambios de datos, no solo arranca el ejecutable.
- Todas las pruebas previstas existen, se ejecutan y mantienen verdes las anteriores; respaldos se restauran realmente.
- Precisión de importes totales: centavos exactos; ratios/cocientes crudos tolerancia 1e−9; puente ROE absoluto 1e−9; balance y puentes monetarios al centavo, sin tapar descuadres con tolerancia.
- Rotación de inventario según nota literal, P/U sin precio y metodología del contrafactual/puente ROE se explican honestamente; no se inventa confirmación académica ni dato de mercado. Interpretaciones antiguas de RNF ya no bloquean V2.
- Manual/informe cumplen límites y las siete preguntas se responden; paquete ejecutado en entorno limpio documentado.

**Fuera de esta etapa:** estos specs no crean código, migraciones, fixtures ejecutables, pruebas implementadas, binarios ni informes con conclusiones ya validadas. Su siguiente paso es aprobación y, después, planes de implementación por módulo/hito.
