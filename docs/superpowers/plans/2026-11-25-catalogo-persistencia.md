# Catálogo persistido — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guardar, consultar y editar cuentas con integridad/auditoría reales, preparando API y pantalla de SPEC-03.
**Architecture:** Drizzle esquema/repositorio y migraciónv3; clasificación declarativa compartida. Integrar servicio autorizado/HTTP y React en cortes siguientes, sin reescribir seguridad existente.
**Tech Stack:** TypeScript strict, Bun/bun:sqlite, Drizzle ORM/Kit, Zod y bun:test existentes.
**Spec:** planteamiento/specs/03-catalogo-cuentas.md, contratos src/shared/catalog-contracts.ts y reglas transversales SPEC01. Subcorte del desarrollo ya autorizado; no cambia fórmulas ni alcance financiero.

## Global Constraints
- Conservar migraciones publicadas0000/0001 y su hash, datos/auth/metadata; añadir0002 con user_version3 y backup previo para upgrades propiosv1/v2.
- CURRENT_SCHEMA_VERSION3; validar snapshot contra versión ORIGINAL de la conexión, no constante1 (el códigoactual requiere extenderlo). Respaldo consistente incluyendo WAL, wx,integrity_check y sin borrar sidecars. No schema drift Kit.
- Tabla catalogo_cuentas STRICT: id entero seguropositivo PK,empresaId FKempresa, codigo,nombre,tipo,naturaleza,padreIdnullable,circulantenullable,rubronullable,contraINTEGERboolean; UNIQUEempresa/codigo y empresa/id, FKcompuesta padre en misma empresa. Todas reglas de forma/clasificación de CuentaIn y matriz32 en CHECK reales.
- CHECK debe rechazar también NULL inválidos de clasificación: usar IS o COALESCE(...,0), no permitir que expresiónNULL pase. rubronull permite agrupadora vacía, nunca imputable.
- Código/padre inmutables porSQL, noDELETEen v1. Padre existente mismotipo; nueva hija código mayor a máximohermanas; raíces sin reglaorden. Padre debe tener rubronull para añadirhija: si era hoja clasificada no usada, el usuario primero la convierte explícitamente aagrupadora, no se borra rubro silenciosamente.
- Con hijos, permitir nombre, impedir cambios reales de clasificación; cambiosnoop no se tratan como reetiquetado. Imputable se deriva de rubro!=null y ausenciahijos; no columna/banderasaldos.
- Escrituras/bitácora/revisionLibro atómicas IMMEDIATE, sin await, actoridFK válido y datosantes/después sin secretos. Incrementar revisionLibro en cambioefectivo para invalidar consultas/captura futuras; rechazar overflowseguro sin efectos.
- No inventar tablasmovimientos/saldos ni cachédeusos: SPEC04 añadirá guardas de usoANTES de primer asiento. No cerrar#4 ni afirmar03-C/E/Hcompletos por este subcorte.
- Sin nuevas dependencias; no package/binario/browser; no cambios Git/index/commits/subagentes por worker. RevisoresLuna, implementacióncomplejaTerra, padre integra/commitea y usa gh paraGitHub.

## Review Focus
- Upgradev2 con WAL+datosauth: backupv2 abre y preserva datos, esquemaactual3, v1 tambiénmigrable; futuro4 rechaza (Task2).
- ClasificaciónconcirculanteNULL inválido no evade CHECK; rubro/naturaleza/contra incoherentes rechazados porSQL/APIinterna (Task2).
- Padrecruzado/mismotipo incorrecto/códigohermana inferior/UPDATEcodigo/padre/classconhijos/DELETE bloqueados (Task2).
- Fallo auditoría/overflow revisión aborta cuenta y revisión; actor inexistente no deja escritura (Task2).
- Listado estable y paginado explícito, literaltexto parametrizado, imputable derivado; no saldos ficticios (Task2).

### Task 2: migración y repositorio
**Files:** modify src/db/schema.ts/database.ts/migrations.ts/version.ts; create src/db/catalog-repository.ts, opcional src/db/catalog-classification.ts paraSQLdeconstantes; drizzle/0002_*.sql y metagenerados; tests/catalog-repository.test.ts y tests/migrations.test.ts/db.test.ts solo actualizar versiones dinámicas sin quitar aserciones previas.
**Interfaces:** `createCatalogRepository(db)` retorna `listar(filtros?)`, `obtener(id)`, `crear(input:CuentaIn,actorId:number)` y `actualizar(id,cambios:CuentaCambios,actorId:number)`. obtener→CuentaOut|undefined; listar→CuentaOut[]; crear/actualizar→CuentaOut. `CatalogError` con codigo/mensaje/campo? para negocio conocido (CODIGO_INVALIDO,DUPLICADO,CUENTA_INEXISTENTE,VALIDACION,DESBORDAMIENTO); SQL desconocido no exponer. Filtros{tipo?,padreId?:number|null,texto?,soloImputables?,limite?,offset?}, limites1–200default50/offset>=0. WHEREempresa1 y ORDER BYcodigo,id siempre. Lecturas no llevanactor; autorización de API se añadeenTask3.

- [x] Tests de cuenta raíz+hijas, agrupadora/imputable, representantes independientes de clasificación y casosNULL; raíz fueraorden aceptada y hermana inferior rechazada; patchnombre, inmutabilidadcodigo/padre, clasificación de grupo, filtros/paginado, rollbackaudit/revisión. RED honesto registrado, cobertura no exhaustiva de32rubros/filtros.
- [x] Extender esquema con Kit y revisar SQLSTRICT+CHECK+triggers. Patrones estáticos compartidos para CHECK SQLdeconstantes, sin generarSQL desde entradascliente ni condicionales por nombrecuenta.
- [x] Extender manifest/upgrade3 y backupfuenteoriginal. Tests v2→v3 y v1→v3, conservaciónauth/metadata, backupfallido e idempotencia; futura definida como CURRENT+1.
- [x] RepoDrizzle con validación/erroresesperados y transaccionesaudit/revisión. Error de auditoría aborta actualización y alta; nombres/id/contra tipados y datosanterioresnuevos seguros.
- [x] bun test49pass/468aserciones, bun run typecheck PASS; db:generate sin drift reportado. Sin package/smoke. Interfaces/reportes y revisiónLuna sin Critical/Important, verificación propia del coordinador.
- [x] Subcorte registrado con código/tests/evidencia en commit de persistencia; publicación dev/mvp, sin cerrar#4 antes de aceptación completa.

## Cortes siguientes
Task3 servicio/HTTP: sesión y permisosreconsultados, catalogo.ver/editar, GETcuentas/:id/POST/PATCH, erroresHTTP y bitácora garantizada enrepo; noautorizaciónsoloReact. Task4 UI: lista/árbol por código, filtros/paginado, alta/edición, selectorpadregrupo, erroresconservanentrada, clasificación explicada y cambio explícito sin guardadoautomático; no saldos/gráficos ficticios. Sus briefs se fijarán con las interfaces reales deTask2 antes de ejecutar.

## Límites de aceptación
El mapeo50fuente y guardas de cuentas con líneas/saldos se verificarán al integrarSPEC04/05; no preinsertar respuestas financieras ni banderasdeuso artificiales. A-05 sigue pendiente de confirmaciónacadémica, no cambiacódigos silenciosamente.
