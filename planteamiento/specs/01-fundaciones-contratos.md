# SPEC-01 — Fundaciones y contratos comunes

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación · **Fuentes:** General_P3_V2 y arquitectura compatible del diseño v3.2 §§2–5, 9–10. **Depende de:** ninguna. **Hitos:** M0 y transversal.

## 1. Objetivo y límites

Proveer una aplicación local React → HTTP → núcleo → repositorios → SQLite. Un proceso, una conexión escritora, un archivo por empresa. Sin servidor SQL externo, sin C y sin lógica financiera en React. El esquema lógico se basa en §5 del diseño; su migración ejecutable será un entregable de implementación, no de estos specs.

Por instrucción del responsable del 2026-11-25 se usa Bun, con versión exacta y dependencias fijadas en M0/`bun.lock`; se comprobarán `bun:sqlite`, Drizzle ORM/Kit y `bun build --compile` con esa versión. Se usarán el constructor y opciones realmente disponibles, sin copiar pseudocódigo sin validación. Drizzle define esquema, CRUD y migraciones; SQL explícito parametrizado se reserva para reportes complejos/agregaciones y triggers. Empaquetado propietario: [12](12-entrega-aceptacion.md). Esta decisión sustituye Node/SEA, no las reglas de integridad.

## 2. Contratos comunes

| Tipo | Definición contractual |
|---|---|
| `Id` | Entero seguro positivo; nunca id de otra empresa |
| `Centavos` | `number` entero seguro; ingreso HTTP en centavos, visualización USD con dos decimales |
| `Fecha` | Cadena exacta `YYYY-MM-DD` que existe en el calendario; no se aceptan normalizaciones como 30 de febrero |
| `Rango` | `{ desde: Fecha, hasta: Fecha }`, inclusivo, desde ≤ hasta |
| `Resultado<T>` | `{ ok:true, valor:T }` o `{ ok:false, error:ApiError }` |
| `ApiError` | `{ codigo, mensaje, campo?, registro? }`; mensaje neutral, sin SQL, hash ni stack |
| `Sesion` | `{ usuarioId, usuario, roles: readonly Id[], permisos: readonly Permiso[], expiraEn }`; token solo en cookie |
| `Advertencia` | `{ codigo:string, mensaje:string, cuentaId?:Id }`; no sustituye errores que impiden registrar |
| `ContextoPeticion` | Fachada sobre conexión compartida + empresa + sesión resuelta; nunca identidad global mutable |

`Ctx` en las firmas del diseño significa esta fachada autenticada cuando el caso lo exige. Conexión y profundidad de transacción pertenecen al contexto de BD; la identidad pertenece a la petición. No se abre una conexión por usuario.

**C-01:** cálculos, consultas y escrituras contables devuelven `Resultado<T>` síncrono; `login`, `adminCrear`, `usuarioCrear` y `respaldoCrear` devuelven `Promise<Resultado<T>>`. Altas de usuarios calculan scrypt antes de entrar a la transacción y vuelven a comprobar todas las precondiciones dentro de ella; ninguna transacción atraviesa un `await`. Cierre y versión tienen excepciones documentadas: `close():void`, `version():string`, `schemaVersion():number`. **C-02:** JSON v1 sin `tam`; la eliminación del byteSize del diseño requiere aprobación conjunta del índice.

Toda aritmética monetaria comprueba entrada y resultado. Multiplicación por tasa se redondea al centavo, mitad alejándose de cero; `−1.5 → −2`, `1.5 → 2`. Agregados SQL también deben quedar en rango; no se confía solo en el guardián del driver. No se convierten cantidades grandes primero a un `number` ya impreciso. Tasas finitas, sin `NaN` ni infinito. División por cero en indicadores produce `null` explicado, no excepción ni cero inventado.

## 3. Persistencia e integridad

- Tablas `STRICT`; FK activas verificadas por conexión; WAL, timeout 5000 ms, `synchronous=FULL`, extensiones desactivadas. `application_id` se valida antes de escribir; no se marca una base ajena como propia.
- `user_version` solo cambia al crear/migrar. Versión futura → rechazo sin escrituras; anterior → respaldo previo y migraciones ordenadas/atómicas. No se sobrescribe `001_init.sql` después de publicar esa versión: cambios posteriores van en nuevas migraciones.
- FK compuestas por empresa en todos los vínculos de negocio; `permisos` es referencia global. Una sola fila empresa operativa por archivo en v1.
- Fechas en BD: `date(fecha) IS NOT NULL` y coincidencia canónica, además de validación de calendario en API; un CHECK que da NULL no basta.
- Dinero total, precios unitarios y cotizaciones se almacenan en INTEGER de centavos, nunca REAL. Los cocientes por acción son números fraccionales derivados, no saldos almacenados. SQL parametrizado y repositorios como único emisor de SQL. No implementar tabla/endpoints de supuestos de proyección de la norma anterior.
- La empresa mantiene `revision_libro` entero que incrementa en la misma transacción de toda modificación que afecta saldos/cierres. Datos complementarios de cada periodo tienen revisiones separadas. `versionLibro` es la revisión del libro como cadena opaca; `revisionBase` de un cálculo compuesto identifica libro + datos de cada ejercicio consultado + revisión de benchmark cuando intervenga. No usar solo un timestamp de precisión insuficiente para detectar cambios. Escritura SQL externa no soportada por la aplicación no recibe garantía de concurrencia mediante estas revisiones.
- `BEGIN IMMEDIATE`; las operaciones internas se unen a la transacción exterior. Un error interno aborta toda la unidad; no se captura un fallo para confirmar cambios parciales. Registrar bitácora relevante en esa misma unidad.
- SQL directo debe rechazar descuadres al registrar, inserción de asientos ya registrados, modificación de cabeceras/líneas registradas, imputación en padres y enlaces cruzados. En UPDATE de línea se protegen tanto asiento origen como destino.
- `drizzle/` contiene las migraciones versionadas generadas/revisadas con Drizzle Kit; `src/db/schema.ts` define el esquema ORM y se comprobará su correspondencia con la BD migrada. SQL de triggers/restricciones se incluye en migraciones revisadas. Sin saldos materializados que compitan con el libro.

## 4. HTTP y errores

Prefijo `/api/v1`. DTO de entrada cerrado: propiedades desconocidas → 400. JSON válido con tipos/forma inválidos → 400; negocio inválido → 422; conflicto de estado/duplicado → 409; sin sesión → 401; permiso insuficiente → 403; inexistente dentro del ámbito autorizado → 404; error técnico → 500. Nunca se revela que existe un registro de otra empresa. Errores usan `{ok:false,error}`; éxitos JSON `{ok:true,valor}`. Creación 201; lectura/acción 200; descargas según 11.

Códigos públicos: los del diseño, excepto `SUPUESTOS_FALTANTES` retirado del alcance activo, más `AUTENTICACION`; límites/errores numéricos usan `VALIDACION` o `DESBORDAMIENTO`. Dato analítico ausente produce null/motivo según 08, no cero inventado; no se exige cotización inexistente para consultar el resto de indicadores. Errores de triggers se traducen sin filtrar SQL. Todas las rutas pasan por el mismo adaptador de errores. `GET /api/v1/sistema` entrega versión, versión de esquema y estado mínimo de arranque, sin rutas locales ni secretos.

Servidor enlazado solo a `127.0.0.1`, puerto disponible validado y Host propio. Peticiones mutadoras requieren Origin propio; se admite ausencia de Origin únicamente en GET/HEAD del navegador local. En desarrollo se admite solo el origen Vite configurado, sin `*` con credenciales. React escapa texto; SVG según 07. Listados usan `limite` 1–200 (default 50), `offset` ≥0 y orden estable por código o fecha/número/id según recurso; los reportes completos no se recortan silenciosamente.

## 5. Pantallas y estados transversales

Menú visible tras login, empresa y periodo actuales, usuario, indicador de cuadre y accesos por permiso. Cada vista distingue cargando, sin datos, lista, advertencia y error recuperable. Formularios conservan entradas ante 400/422; doble envío de comandos queda deshabilitado mientras espera. El servidor sigue validando aunque el botón esté oculto.

No se presenta «0» cuando faltan datos. En éxito se invalida cualquier resultado mostrado que dependa de lo escrito; NF-05 se resuelve consultando de nuevo, no recalculando finanzas en el navegador.

## 6. Pruebas de aceptación

| ID | Entrada / condición | Resultado esperado |
|---|---|---|
| 01-A | US$123.45 digitados | Transporte/BD `12345`, pantalla `US$123.45` |
| 01-B | `2025-02-30`, id 0, dinero 1.5 centavos | Rechazo con campo, sin escritura |
| 01-C | `9007199254740991 + 1` centavos | `DESBORDAMIENTO`, transacción revertida |
| 01-D | BD con versión mayor o application_id ajeno | Apertura rechazada; archivo sin cambios |
| 01-E | Fallo al escribir bitácora al final de un registro | No queda asiento registrado ni número consumido |
| 01-F | Línea empresa A → cuenta empresa B por SQL directo | FK rechaza; no basta validación HTTP |
| 01-G | Entrada desconocida o JSON corrupto | 400 con envoltorio de error consistente |
| 01-H | Host/Origin ajeno en POST | Rechazo antes del núcleo; sin efectos |

**Terminado:** migración y guardas probadas, DTO/HTTP coherentes, lint/tipos sin reglas de capas violadas y un corte HTTP/UI verificable. Un spike técnico fallido abre una decisión registrada; no se oculta cambiando de stack.
