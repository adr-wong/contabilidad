# SPEC-12 — Entrega y aceptación integral

**Estado:** para aprobación · **Fuentes:** General, entregables/reglas; diseño §§3.4, 9–13. **Depende de:** specs 01–11. **Hitos:** spike M0, empaquetado M9, aceptación M10.

## 1. Objetivo y alcance final

Entregar aplicativo local reproducible, menú completo, datos Altamira, manual y diagnóstico financiero. Demostrar funcionamiento sin instalar Node en la máquina destino. Se conserva TypeScript/Node + SQLite + React; no se implementa C, Pro-forma II, Estado de Cambios en Patrimonio ni notas NIIF completas. Esas exclusiones se declaran; no se confunde «estructura consistente» con un juego NIIF completo.

## 2. Paquete y arranque

- Ejecutable SEA del sistema operativo probado + archivo de empresa o creación guiada en primer uso. Datos editables van en directorio de usuario con permisos; nunca dentro de VFS ni junto a ejecutable en carpeta de solo lectura por obligación.
- El arranque permite indicar archivo de empresa por opción documentada `--db <ruta>` o elegir ruta configurada; no abre rutas recibidas por HTTP. Un archivo nuevo activa 02. No se distribuyen credenciales admin universales en el ejemplo.
- Puerto local disponible, solo 127.0.0.1; informar URL y abrir navegador mediante argumento seguro de proceso, sin concatenación de shell con entradas. Si falla apertura automática, imprimir/mostrar URL de recuperación desde el adaptador servidor, no desde core.
- Servir build React local sin CDN ni conexión a Internet. Manejar refresh de rutas React con fallback a index solo para páginas, no para `/api/v1` o archivos inexistentes; API desconocida debe devolver 404 JSON.
- Verificar al salir que no queda proceso escribiendo ni backup pendiente. Instancia adicional sobre el mismo archivo se rechaza con mensaje claro o se coordina explícitamente; v1 recomienda una sola instancia, no promete concurrencia segura por compartir runtime.

## 3. Verificación temprana de empaquetado

M0 debe fijar versión exacta compatible y generar SEA mínimo que sirva index y abra SQLite. El diseño propone Node≥26.9 para VFS: comprobar disponibilidad/opciones reales de `useVfs`, `vfsArchive`, `--build-sea` y acceso a estáticos en esa versión antes de adoptar el camino. No tratar pseudocódigo como build probado.

Si VFS falla, preferir assets SEA con `sea.getAsset()` y rutas explícitas para mantener binario único. Si se necesita distribuir `dist/`, registrar cambio de paquete y pedir aprobación; no declararlo «un solo ejecutable». Evitar dependencias nativas externas salvo decisión justificada, porque el objetivo es instalación cero. Probar Windows como objetivo primario y Linux si se entrega ese binario; macOS no se anuncia compatible sin construir/probar allí.

## 4. Menú y navegación

Menú principal ofrece, con permisos de 02: Captura, Catálogo, Diario, Mayor/Cuenta T, Balanza, Periodos, Estados, Razones, Horizontal/Vertical, Proyección 2026, Sensibilidad, Herramientas, Exportación/Respaldos, Administración y Ayuda. Se permite agrupar opciones, no ocultar módulos evaluados a un admin.

Siempre visibles empresa, ejercicio activo, usuario y estado de cuadre. No hay selección global de periodo en servidor: cada petición lleva su criterio. Accesos directos/recarga mantienen la misma vista o redirigen al login con destino seguro. Teclado, etiquetas de campos, mensajes de validación asociados y leyendas de gráficos; color no es único indicador.

## 5. Pruebas de aceptación por niveles

Los nombres siguientes son **scripts requeridos para la futura implementación**, no comandos existentes ni ejecutados en esta etapa documental:

| Script previsto | Evidencia requerida |
|---|---|
| `npm run typecheck` | TypeScript strict, noUncheckedIndexedAccess y exactOptionalPropertyTypes sin errores |
| `npm run lint` | Límites de capas, SQL parametrizado, sin console en core/repo, sin promesas flotantes |
| `npm run test:unit` | Dinero/fechas, cálculos puros, herramientas y límites numéricos |
| `npm run test:api` | Cada función pública y cada permiso, incluyendo errores/rollback |
| `npm run test:db` | Violaciones por SQL directo y migraciones, incluso UPDATE origen/destino |
| `npm run test:propiedades` | Partida doble, corrección por reversión y A=P+C, con semilla de fallo reproducible |
| `npm run test:golden` | Capas núcleo/escala/Altamira, filas reales y referencias independientes |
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
7. Ejecutar pro-forma exacta de dos capacidades: RNF US$551,250 y US$56,490, documentos iniciales+RNF y balances cuadrados.
8. Ejecutar tres escenarios publicados, ocho indicadores, gráfico comparativo, 14 perturbaciones y dos tornados; cambiar supuestos en vivo sin reiniciar ni guardar el libro.
9. Exportar reportes; crear/verificar respaldo, restaurarlo en directorio nuevo y cotejar cifras. Comprobar permisos con un lector y un admin.
10. Abrir ayuda/manual e informe. No usar respuestas precargadas en lugar de fórmulas: al cambiar datos fuente debe cambiar el resultado y conservar las identidades.

## 7. Manual, informe y sustentación

**Manual, máximo 3 páginas:** arranque sin runtime, acceso/asistente, captura y alerta, menú y estados, supuestos/escenarios y exportación, respaldo/restauración y limitaciones. Capturas legibles y pasos mínimos del recorrido; no intentar documentar todas las pantallas con detalle enciclopédico.

**Informe ejecutivo, máximo 6 páginas:** diagnóstico 2025 vs 2024 e industria; ventas/márgenes, cobranza/inventarios, liquidez/endeudamiento, flujo/FCL y necesidades 2026; recomendaciones concretas a gerencia/banco y variables dominantes en UN/RNF. Cifras y supuestos rastreables al aplicativo; separar datos, interpretación y recomendaciones. Mostrar RNF histórico/ajustado y aclaraciones docentes aplicables, sin ocultar ambigüedades.

**Sustentación:** grupo 3–4; exposición ≤10 minutos y preguntas ≤7; cualquier integrante debe operar y explicar fórmulas. Ensayo con selección aleatoria de quien cambia un supuesto, verifica cuadre e interpreta una razón. Aplicativo e informe propios; registrar autoría y fuentes, no copiar entregables de otro grupo.

**Fecha documental:** 2026-11-30 antes de las 18:00. Confirmar segundo bloque de sustentación: el enunciado contiene una fecha/mes incompatible; no cambiarla unilateralmente. Redactar manual/informe desde M3; terminar interfaz no equivale a haber terminado el entregable académico.

## 8. Condición de terminado

- Los ocho módulos evaluados pasan el recorrido y sus criterios específicos, no solo arranca el ejecutable.
- Todas las pruebas previstas existen, se ejecutan y mantienen verdes las anteriores; respaldos se restauran realmente.
- Precisión de importes: centavos exactos; ratios crudos tolerancia 1e−9; ajustes de RNF documentados y sin tolerancia en identidad del balance.
- Ambigüedades A-02/A-03/A-04 se muestran con decisión vigente y evidencia de aclaración si existe; no se anuncia confirmación académica inexistente.
- Manual/informe cumplen límites; paquete ejecutado en entorno limpio documentado.

**Fuera de esta etapa:** estos specs no crean código, migraciones, fixtures ejecutables, pruebas implementadas, binarios ni informes con conclusiones ya validadas. Su siguiente paso es aprobación y, después, planes de implementación por módulo/hito.
