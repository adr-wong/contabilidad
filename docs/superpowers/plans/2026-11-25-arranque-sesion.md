# Arranque y sesión mínima — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Configurar empresa y primer admin desde la UI, autenticar y cerrar sesión con persistencia real.
**Architecture:** Migración v2 y repositorios Drizzle; servicio de bootstrap/auth separado del adaptador HTTP y de React. Sesiones en memoria, identidad por petición y transacciones síncronas IMMEDIATE.
**Tech Stack:** Bun 1.4.4, TypeScript strict, bun:sqlite, Drizzle ORM/Kit, Zod, React/Vite y bun:test.
**Spec:** docs/superpowers/specs/2026-11-25-arranque-sesion-design.md; planteamiento/specs/01-fundaciones-contratos.md y 02-arranque-seguridad.md.

## Global Constraints
- M0/validadores ya existen y están staged sin commit: conservarlos, no reinicializar proyecto ni cambiar 0000/hash publicado.
- strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes; nuevas dependencias no necesarias. Assets generados siguen ignorados.
- Drizzle esquema/CRUD/Kit, SQL parametrizado para triggers. STRICT/FK/WAL/timeout 5000/FULL y application_id 1095521362 conservados.
- Un archivo por empresa y una conexión; FK compuestas para todas las relaciones de negocio, permisos globales.
- Empresa nombre trim 1–150, moneda USD fija, ejercicioInicial entero 1900–9999. Primer admin usuario 3–50 [A-Za-z0-9._-], minúsculas para unicidad; clave 12–128 sin trim/normalización; roles de entrada exactamente [].
- Scrypt async N=16384,r=8,p=1,sal aleatoria16,hash64,maxmem>=64MiB, formato scrypt$N$r$p$sal$hash, buffers de igual longitud comparados en tiempo constante. Hash antes de transacción; revalidar dentro sin await.
- Sesiones token32 bytes, inactividad30min/absoluta8h, cookie HttpOnly/SameSite Strict/Path /; Secure solo HTTPS. Cinco fallos por usuario/IP/5min → 429 por5min. Reinicio pierde sesiones.
- Respuestas {ok:true,valor}/{ok:false,error:{codigo,mensaje,campo?,registro?}} sin secretos; errores técnicos neutrales. Host/Origin propio antes de efectos; Vite permitido solo origen configurado de desarrollo.
- Permisos canónicos: catalogo.ver, catalogo.editar, asiento.ver, asiento.editar, asiento.registrar, asiento.revertir, periodo.ver, periodo.crear, periodo.abrir, periodo.cerrar, periodo.reabrir, captura.editar, reporte.ver, benchmark.editar, exportar, respaldo.admin, usuario.admin, bitacora.ver. Admin recibe todos.
- No implementar administración M4 ni catálogo/periodos/libros. Empresa guarda ejercicio inicial; no afirmar que existen periodos/saldos contables todavía.
- No subagentes desde implementadores, no cambios de Git/index/autor, sin push. El padre gestiona GitHub con gh. No HTTP remoto; HTTP local para pruebas es permitido.

## Review Focus
- Backup v1 incluye cambios WAL y abre como snapshot consistente; error de backup deja original sin migrar (Task1).
- Prefijo/hash de migraciones alterado o v3 futura → rechazo sin DDL; repetición idempotente, rollback al fallar sufijo (Task1).
- Dos solicitudes admin solapadas durante scrypt → una201 y otra409, un usuario/rol/auditoría coherentes (Task2).
- Cookie desconocida/vencida, logout de un navegador y cambio de permisos → identidades separadas,401/permiso actualizado, sin token JSON (Task2).
- JSON malformado/campos extra/Origin ajeno → error antes de KDF/escritura; reintento UI no duplica datos y claves no se registran (Task2).

### Task 1: migración v2 y repositorios de seguridad
**Files:** modify src/db/schema.ts, database.ts, migrations.ts; create src/db/security-repository.ts; drizzle/0001_*.sql y meta generados Kit; tests/db.test.ts y tests/migrations.test.ts.
**Interfaces:** openDatabase(path) conserva sqlite,orm,close y añade schemaVersion:number; `CURRENT_SCHEMA_VERSION=2` exportado por módulo de versión. Repo `createSecurityRepository(database)` ofrece lectura empresa/usuarios/roles/permisos y operaciones agrupadas de bootstrap/auditoría vía transacción IMMEDIATE; acordar métodos exactos en reporte para Task2.

- [x] Escribir tests de migrar v1 real (SQL 0000 + historial exacto), backup previo y reapertura con metadata preservada, backup fallido sin migración, prefijo alterado, repetición y rollback completo ante sufijo inválido. Registrar los RED observados sin afirmar RED individual en cada negativo añadido después.
- [x] Extender runner para validar historial como prefijo exacto (id1..n,hash,timestamp) y aplicar sufijo. Nuevas versiones -> user_version2; no editar 0000. Nuevo archivo aplica todas sin backup; upgrade propia requiere backup válido antes de DDL. Snapshot consistente de SQLite incluyendo WAL, no copyFile de archivo vivo. Puede usar serialize nativo Bun confirmado en tipos; registrar/probar opciones y ruta backup con creación exclusiva, sin borrar backups previos.
- [x] Generar esquema Kit: empresa(id PK CHECK id=1,nombre,moneda USD,ejercicioInicial,revisionLibro default0); usuarios(id,empresaId,usuario,hash,activo), roles(id,empresaId,nombre,reservado), permisos(clave), rolPermiso(empresaId,rolId,permisoClave), usuarioRol(empresaId,usuarioId,rolId), bitacora(id,empresaId,usuarioId,accion,tabla,registroId nullable,datos JSON seguro,creadoEn UTC). Unique empresa/id donde destino FK; usuario único por empresa; restricciones de forma/límites USD/activo; triggers bitácora UPDATE/DELETE abortan. STRICT añadido revisadamente si Kit no lo soporta. Revision_libro aún sin operaciones contables.
- [x] Repositorio CRUD Drizzle con métodos síncronos, transacciones IMMEDIATE de creación empresa+rol admin+permisos, alta primer admin+asignación+bitácora. Rollback si auditoría falla. Configuración inicial sin actor se resume en evento bootstrap_completado cuando primer admin existe; ningún hash/clave/token va a datos de bitácora.
- [x] Tests direct SQL rechazan segunda empresa, enlaces cruzados, edición bitácora; pruebas repositorio revalidan bootstrap y no dejan admin sin rol. bun test y typecheck PASS. Registrar interfaces exactas y evidencia.
- [x] Revisión acotada Luna aprobada tras corregir limpieza automática de sidecars; evidencia registrada e incluida en el commit funcional del corte.

### Task 2: servicio, rutas y asistente React

**Ejecución refinada tras entrega parcial:** dividir esta tarea en 2A núcleo/contratos, 2B adaptador HTTP, 2C UI e integración final. `hayUsuarios()` ya implementado y probado, no repetir. Cada subentrega tiene un brief acotado. Por prioridad posterior de aplicación web primero, el paquete/smoke de binario se difiere: se verifica proceso Bun real HTTP y assets Vite, sin nueva compilación de ejecutable. Mismos requisitos y alcance funcional aprobados; no ampliar funcionalidades.

**Files:** create src/core/auth.ts, password.ts, sessions.ts; src/shared/auth-contracts.ts; src/server/auth-routes.ts; src/web/api.ts y pantallas/componentes pequeños de setup/login/panel; modify app.ts,index.ts,contracts.ts,App.tsx,styles.css,vite.config.ts y scripts/dev.ts según origen; tests/auth.test.ts, auth-api.test.ts.
**Interfaces:** consume repo de Task1; `createAuthService(repo,options?)` entrega primerArranque()/empresaConfigurar(in) síncronos y adminCrear(in)/login(...) asíncronos más sesionActual(token)/logout(token). Retornos Resultado tipados, LoginOut interno contiene token que servidor convierte a cookie y elimina del JSON. Sesion pública {usuarioId,usuario,roles,permisos,expiraEn:string ISO UTC}. No métodos async dentro de transacción.

- [x] Tests de recorrido DB nueva→GET arranque→POST empresa→POST admin→login→GET/DELETE sesion, bootstrap bloqueado tras completar, doble admin Promise.all, credenciales genéricas, límite login y expiración con reloj controlado, sesiones independientes, permisos/activo revalidados por petición, rollback al fallar auditoría. RED reportados honestamente (incluye fallos de módulos); caso de carrera login tuvo RED conductual observado.
- [x] Implementar servicio y password/sesiones conforme restricciones. Token opaco no en URL/storage/logs. Usuarios desconocidos no saltan KDF por completo; no filtrar existencia en mensaje. IP desde Bun requestIP real/inyección explícita en test, no X-Forwarded-For. Limitar tamaño cuerpo razonablemente (16KiB) sin suite compleja.
- [x] Rutas /api/v1/arranque GET; /arranque/empresa POST; /arranque/admin POST; /sesion POST,GET,DELETE. POST creaciones201, acciones200; forma400,conflicto409,sin sesión401,Origin403,429 rate limit,500 neutral; 422 reservado para futuras reglas de negocio distintas de forma/conflicto. Admin roles cerrados vacíos. Sesion GET pública sin token. Panel recibe empresa mediante endpoint autenticado GET /api/v1/empresa (solo datos mínimos), adición de lectura, no escritura administrativa.
- [x] Adaptar createApp a Promise<Response> capturando rechazos async; preservar guardas y404/assets M0. Crear servicio UNA vez por proceso, no en cada fetch. Sistema informa schemaVersion real2. Origen Vite explícito opcional solo en modo dev; no wildcard ni reflejar Origin arbitrario.
- [x] Implementar asistente React con labels, loading/error/reintento, confirmación clave solo frontend, submit bloqueado mientras espera y manejo409 de admin recargando estado. Login/logout y panel empresa/ejercicio inicial/usuario; estado contable «Sin libro todavía», no cero ficticio ni pantallas inexistentes. Rutas recuperan sesión o login al recargar. No lógica financiera ni tokens en React.
- [x] bun test (40 pass/315 aserciones), typecheck/Vite PASS; db:generate sin drift comprobado en Task1. Proceso Bun real --port0 con DB temporal: index/JS React, schema2, bootstrap/login/empresa/logout y anti-XForwardedFor PASS, sin credenciales universales/procesos vivos. No E2E/browser ni nuevo package/smoke binario por prioridad web.
- [x] Actualizar README/progreso con evidencia, revisión independiente Luna de persistencia/core/HTTP/UI e integración final aprobada y verificación propia del coordinador. Issue3 sigue abierta para administración M4; no cerrar2/13.
- [x] Commit funcional del corte tras configurar identidad local y repetir tests/typecheck; sin push ni merge.
