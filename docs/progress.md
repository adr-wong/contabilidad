# Progreso

## M0 — base técnica validada (2026-11-25)

- Implementación parcial de SPEC-01 y spike de SPEC-12; #2 y #13 permanecen abiertos.
- Windows, Bun 1.4.4: verificación final del coordinador `bun run typecheck` PASS; `bun test` 13 pruebas PASS (120 aserciones); `bun run package` PASS (incluye `bun run build`, bundle 215 módulos); `bun run smoke:package` PASS. El smoke ejecuta el binario fuera del repositorio, usa ruta DB con espacios, consulta API/index/asset y verifica persistencia tras reinicio. `bun install --frozen-lockfile` comprobado sin cambios; `git diff HEAD --check` sin errores.
- `src/db/database.ts` comprueba primero la cabecera de toda base existente no vacía sin abrir SQLite: rechaza identidades ajenas, versiones incompatibles y archivos sin marca, incluso SQLite vacío. Solo crea el esquema en archivo nuevo o de cero bytes. Para cabeceras propias v1 valida de nuevo la identidad mediante SQLite de solo lectura antes de abrir en escritura, pues el WAL puede cambiarla. La inspección no elimina sidecars; no se garantiza preservación de bytes para sidecars de bases propias inspeccionadas por SQLite. Tras abrir, fija y prueba `journal_mode=wal`, `busy_timeout=5000`, `synchronous=FULL` (2) y FK ON.
- `src/server/app.ts` envuelve el handler con un adaptador global: excepciones no controladas devuelven 500 JSON neutral (`INTERNO`, sin stack/SQL/rutas) sin alterar 403/404. El parsing CLI valida pares `--db`/`--port` y rechaza valores de opción o argumentos incompletos con mensaje de uso.
- `src/db/migrations.ts` usa `readMigrationFiles` de Drizzle y un runner propio con `BEGIN IMMEDIATE`: historial `__drizzle_migrations` STRICT (`id INTEGER PK`, `hash TEXT`, `created_at INTEGER`) creado dentro de la transacción, `id` exactamente 1..n y hash/timestamp de Drizzle comparados fila a fila, con rollback completo de esquema, datos, historial y PRAGMAs ante fallo. Migración generada por Drizzle Kit ajustada explícitamente para `STRICT`, `application_id` y `user_version`.
- Limitaciones M0: solo se admite crear esquema v1 y reabrirlo; una base propia de versión anterior se rechaza hasta diseñar respaldo/migración en M1 (no es una migración futura completa). No hay coordinación de instancias concurrentes ni empaquetado genérico para migraciones posteriores a 0000. No se afirma instalación en máquina sin runtime ni pruebas de UI en navegador. Origin de Vite para mutaciones queda para M1; M0 solo expone consulta de estado.
- Revisión independiente: DeepSeek revisó contratos/calidad; Luna verificó los diez hallazgos corregidos y la integración completa. Último bloqueo WAL corregido por Terra y validado por Luna como ADDRESSED, sin regresiones Critical/Important. La comprobación de ausencia de borrado de sidecars es estructural, no una simulación concurrente.
- Hito registrado junto con validación común y arranque web en `dev/mvp`, sin push ni merge. El bloqueo inicial de identidad Git se resolvió con los datos proporcionados por el responsable, configurados solo en este repositorio. #2 y #13 siguen abiertas: los contratos completos 01 y entrega integral 12 no están terminados.

## Decisiones de coordinación y costes si fueran incorrectas

- Trabajar en `dev/mvp` del checkout existente, rama solicitada por el responsable: sin otro worktree; menor aislamiento de directorio.
- Sustituir Node/SEA y suites pesadas históricas por Bun y `bun:test` esenciales, según instrucción directa: conservar integridad/aceptación, con coste de mantener docs históricas interpretadas bajo esa prioridad.
- Ejecutar el M0 aprobado sin otra ronda de preguntas; documentar interfaces concretas: si una elección no sirve en M1, requerirá ajuste explícito, no aceptación financiera supuesta.
- Usar lector y metadatos de Drizzle con runner transaccional propio, porque su helper crea historial fuera de la transacción: mantener pruebas de atomicidad e integridad y ampliar explícitamente al migrar versiones futuras.
- Registrar coordinación en archivos equivalentes a scripts SDD, ya que Bash no estaba disponible en PATH Windows: no cambia el producto, pero la recuperación depende del ledger y Git.
- Tras límites de uso, usar DeepSeek y después Terra/Luna conforme a instrucciones del responsable; Luna hace la revisión final para ahorrar, con verificación adicional del coordinador. Riesgo residual de defectos no detectados, como en cualquier revisión.
- Rechazar archivos SQLite preexistentes no vacíos sin marca propia, incluso vacíos lógicamente: evita tocar sidecars ajenos; el usuario debe elegir otra ruta para bootstrap.

## Próximo corte

M1 según índice: contratos transversales pendientes 01, empresa/sesión mínima 02, catálogo 03 y diario/libros de 04. Cada issue se cerrará solo al cumplir sus criterios completos. SPEC-10 sigue siendo extensión opcional.

## Higiene Git antes de publicar

- Auditoría de Luna: `src/server/assets.ts` (~400KB de base64 generado) era el único artefacto de build preparado. Retirado del índice, conservado localmente e ignorado; `typecheck` y `dev` ejecutan el build antes de usarlo. Terra comprobó ambos flujos comenzando sin ese módulo.
- `.gitignore` cubre dependencias, dist/binarios, assets generados, scratch de agentes, env privados (permite plantillas `.env.example`), logs/cachés y archivos SQLite con sidecars. `bun.lock`, migraciones y snapshots/journal Drizzle permanecen versionables; no se ignoran SQL/JSON globalmente.
- Verificación posterior a la exclusión: coordinador ejecutó `bun run typecheck`, `bun test` (13 pass/120 aserciones), `bun run package` y `bun run smoke:package`, todos PASS. El smoke completo consulta HTTP local únicamente para validar la app.
- GitHub se gestiona con CLI `gh`, autenticado; sin llamadas HTTP directas para publicar/gestionar el repositorio. Los commits locales y el transporte de commits son operaciones Git. Autor configurado localmente con los datos del responsable; no se hizo push.

## SPEC-01 — corte incremental de validación

- Esquemas compartidos `id` (entero seguro positivo sin coerción) y `rango` (objeto cerrado, fechas canónicas existentes, desde ≤ hasta y error en `hasta`), con tipos `Id`, `Fecha`, `Centavos` y `Rango` inferidos por Zod. `fecha` y `centavos` conservan sus contratos.
- DeepSeek falló por límite sin editar; Luna implementó el fallback autorizado. Verificación del coordinador: `bun test` 15 pass/137 aserciones; `bun run typecheck` PASS. Revisión independiente Luna aprobó cumplimiento funcional y calidad sin defectos concretos; el RED reportado fue un export ausente, no un fallo conductual, y no se acredita por el diff final.
- Issue #2 actualizada mediante `gh issue comment`; no se cierra por este avance. No implica todavía aislamiento por empresa, permisos, aritmética monetaria completa ni aceptación de los contratos contables.

## SPEC-02 — arranque y sesión, en implementación

- Persistencia v2 lista y revisada: esquema Drizzle STRICT para empresa/usuarios/roles/permisos/bitácora, claves compuestas y auditoría append-only. Upgrade v1 con respaldo consistente incluyendo WAL antes de DDL; error real de escritura y prefijos alterados/futuros rechazados en pruebas. La inspección y el fallo de bootstrap ya no eliminan archivos por inferir su propiedad; main nuevo/cero bytes con sidecars preexistentes se rechaza.
- Núcleo interno de bootstrap/auth implementado: scrypt asíncrono, sesiones independientes en memoria, expiración inactiva/absoluta, permisos/estado activo reconsultados y logout seguro. Límite de cinco fallos por usuario/IP corregido para solicitudes concurrentes con cola por clave. Verificación del coordinador: `bun test` 34 pass/272 aserciones, `bun run typecheck` PASS. Luna aprobó núcleo sin hallazgos importantes.
- Rutas HTTP y pantallas React de arranque, sesión y panel inicial implementadas. La interfaz recupera la sesión del servidor y no guarda tokens en el navegador; el panel no simula módulos contables. La interacción visual aún no se ha probado en navegador y esto no acredita SPEC-02 completo. No se hicieron nuevas comprobaciones de empaquetado en este corte. M4 (administración avanzada) sigue fuera de alcance. Tokens/contadores son locales al proceso, no sistema de autenticación distribuido.

### Cierre del corte web

- Verificación final del coordinador: `bun test` **40 pass, 0 fail, 315 aserciones**; `bun run typecheck` **PASS** (incluye build Vite). `db:generate` sin drift en la etapa de persistencia.
- Proceso Bun real con `--port 0`, DB temporal externa y contraseña generada: index y JS React servidos; esquema v2; bootstrap de empresa/admin; login con cookie; consultas autenticadas; logout; límite de intentos no evadible cambiando X-Forwarded-For. **PASS**, proceso terminado y temporales propios limpiados. No es una prueba de interacción de navegador ni del nuevo binario compilado.
- Luna aprobó persistencia, núcleo, HTTP y revisión final UI/integración, sin Critical/Important abiertos. Menores conocidos: cobertura de interacción React no realizada; si en el futuro las sesiones exceden el máximo de un temporizador habrá que rearmarlo (la duración actual de 8h no lo alcanza).
- Para usar la web: `bun run dev` y abrir `http://127.0.0.1:5173`. El asistente opera sobre el archivo por defecto de usuario; no hay contraseña universal. Un archivo ya configurado lleva a login, no borra datos ni permite otro bootstrap.
- Issue #3 sigue abierta para administración M4/criterios restantes; #2/#13 también siguen abiertas. Corte registrado en el commit funcional de esta entrega tras resolver la identidad local del autor; no se hizo push. Verificación previa al commit repetida: 40 pruebas/315 aserciones y typecheck/Vite PASS.

### Decisiones de este corte

- El ejercicio inicial se guarda en empresa, sin crear todavía un periodo contable (lo controla SPEC-04). Coste: ese siguiente corte debe crear/seleccionar un periodo antes de admitir asientos.
- El evento de configuración se registra al completar bootstrap con actor primer admin; no se inventa un usuario antes de existir. Coste: los pasos preadmin fallidos no forman parte de la bitácora contable y un log de seguridad separado podrá ampliarse.
- El runner interno confía en el callback de upgrade proporcionado por openDatabase, que crea/verifica el respaldo; no es un endpoint público. La opción interna backupPath permite verificar fallo real de disco, siempre con escritura exclusiva. Coste: futuros llamadores internos deben respetar ese contrato.
- Task2 se dividió en núcleo, HTTP y UI tras una entrega parcial; se conservó lo ya probado sin repetir persistencia. Se priorizó web y se difirió un nuevo empaquetado, conforme a la dirección del responsable.
- Se eliminó la limpieza automática de archivos en inicialización fallida: main/sidecars preexistentes no se borran por inferencia. Coste: puede quedar un archivo parcial para inspección; es preferible a destruir datos ajenos.

## SPEC-03 — catálogo, en implementación

- Contratos y matriz declarativa32rubros publicados en `c3a6a99`; códigos `[1-6][0-9A-F]{6}` sin normalizar y correspondencia tipo/clasificación. A-05 sigue como confirmación académica pendiente.
- Persistencia v3 implementada/revisada: catalogo_cuentas STRICT, FKcompuesta de padre, orden entre hermanas (sin imponerlo a raíces), código/padre inmutables, clasificación de grupos protegida y no eliminación. Imputabilidad derivada, sin saldos materializados ni banderas de uso.
- Repositorio Drizzle con listado filtrado/paginado/literal y creación/edición auditadas atómicamente con revision_libro. Backup de upgradesv1/v2 validado contra versión original, incluye WAL y conserva autenticación.
- Verificación del coordinador: `bun test`49pass/468aserciones y `bun run typecheck`PASS. `db:generate`sin drift reportado por implementador. Luna aprobó persistencia sin Critical/Important. Cobertura representativa, no exhaustiva, de32rubros/filtros.
- Aún pendientes API autorizada y pantalla. Guardas de cuentas con líneas/saldos se integrarán en SPEC04 antes de admitir el primer movimiento; no se afirma aceptación completa03-C/E/H ni mapeo50fuente por este corte. Issue#4 permanece abierta.
