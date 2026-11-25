# SPEC-02 — Arranque, usuarios y seguridad

**Versión:** 1.1 · **Fecha:** 2026-11-24 · **Estado:** para aprobación · **Fuentes:** General_P3_V2 y diseño compatible §§3.2, 4.2.1, 8; NF-06, T-06. **Depende de:** [01](01-fundaciones-contratos.md). **Hitos:** mínimo M1, completo M4.

## 1. Objetivo y alcance

Configurar un archivo nuevo sin credenciales por defecto, autenticar usuarios y aplicar autoridad en el núcleo. Una sesión no concede acceso por conocer un id ni permite cambiar la empresa de otro archivo. Herramientas públicas de 10 no requieren login; los datos contables sí.

## 2. Flujos y pantalla

1. `primerArranque` informa `necesitaEmpresa` y `necesitaAdmin`.
2. Si falta empresa: formulario nombre (1–150 caracteres tras trim), USD fijo y ejercicio inicial; crear empresa y rol admin en una transacción.
3. Si falta admin: usuario (3–50, letras/números/`._-`), contraseña de 12–128 caracteres y confirmación solo en front. Crear primer admin y deshabilitar bootstrap. Las rutas bootstrap no funcionan tras completarlo.
4. Login: usuario/contraseña; éxito abre menú; fallo da mensaje genérico. Logout invalida token y cookie.
5. Administración: listas de usuarios/roles, alta, activación, asignación de roles/permisos; bitácora filtrable por fechas, actor, acción y recurso.

Estados visibles: asistente pendiente, credenciales inválidas, sesión expirada, acceso prohibido y último admin protegido. Ningún formulario muestra ni devuelve hashes.

## 3. Reglas y persistencia

- Usuario normalizado en minúsculas para unicidad; nombre de presentación no es identidad. Password no se recorta ni normaliza. `scrypt` asíncrono: sal aleatoria 16 bytes, N=16384, r=8, p=1, salida 64 bytes, maxmem ≥64 MiB; formato con parámetros `scrypt$N$r$p$sal$hash`, comparación de buffers de igual longitud en tiempo constante. Conservar parámetros permite migrar el coste.
- Token aleatorio 32 bytes, opaco, memoria de proceso; expiración por 30 minutos de inactividad y máximo absoluto de 8 horas [Decisión]. Reiniciar proceso cierra sesiones. Cookie HttpOnly, SameSite=Strict, Path=/; Secure solo si el transporte es HTTPS, no inutilizar HTTP loopback.
- Se permiten varias sesiones independientes; `ContextoPeticion` transporta actor resuelto. Desactivar usuario o cambiar roles invalida sus sesiones o reevalúa permisos en la siguiente petición; no conserva privilegios retirados.
- Rol admin no eliminable. No desactivar ni quitar privilegios al último administrador activo. Admin cuenta solo si posee el rol reservado admin, no por llamarse así.
- Bootstrap serializado y condicionado al estado real de BD; dos solicitudes simultáneas no crean dos primeros administradores. Tras configurar empresa pero fallar el alta admin se puede continuar el asistente.
- `adminCrear` y `usuarioCrear` son asíncronos igual que login: validan forma, calculan hash fuera de transacción y después ejecutan una transacción síncrona que revalida estado bootstrap, unicidad, roles y autoridad del actor. Si otro admin completó el arranque durante scrypt, la segunda alta falla 409; no insertar primero un usuario sin hash ni mantener una transacción durante el KDF.
- Login: máximo 5 fallos por usuario/IP en 5 minutos, después 429 durante 5 minutos [Decisión]; no registrar contraseña, token ni hash en logs/bitácora. Login fallido sin actor conocido va a log de seguridad sin secreto; la bitácora contable requiere actor válido.
- Escribir bitácora append-only de altas/cambios/roles y login/logout conocidos: actor, acción, entidad, registro, fecha UTC y diferencias sin secretos. No confundir inmutabilidad de aplicación con protección ante edición directa del archivo.

## 4. Permisos canónicos

`catalogo.ver`, `catalogo.editar`, `asiento.ver`, `asiento.editar`, `asiento.registrar`, `asiento.revertir`, `periodo.ver`, `periodo.crear`, `periodo.abrir`, `periodo.cerrar`, `periodo.reabrir`, `captura.editar`, `reporte.ver`, `benchmark.editar`, `exportar`, `respaldo.admin`, `usuario.admin`, `bitacora.ver`. Actualización General_P3_V2 (2026-11-24): se retiran `supuesto.editar` y `proyeccion.ver`; indicadores y evaluaciones temporales requieren reporte.ver, persistir entradas requiere captura.editar.

Admin recibe todos. Un rol lector puede recibir `catalogo.ver`, `asiento.ver`, `periodo.ver`, `reporte.ver`; no obtiene escrituras implícitas por evaluar un cambio en memoria. Exportación requiere además permiso para el reporte origen. Permisos desconocidos → VALIDACION; unión de permisos de roles, sin denegaciones explícitas en v1.

## 5. Contratos y rutas

| API / DTO | HTTP | Resultado |
|---|---|---|
| `primerArranque` | GET `/arranque` | `{necesitaEmpresa, necesitaAdmin}` |
| `empresaConfigurar({nombre,moneda:'USD',ejercicioInicial})` | POST `/arranque/empresa` | Empresa configurada; solo bootstrap |
| `adminCrear({usuario,clave,roles:[]})` asíncrono | POST `/arranque/admin` | Id; rol admin impuesto por servidor, no por cliente |
| `login(usuario,clave)` asíncrono | POST `/sesion` | Sesion pública + Set-Cookie; nunca token en JSON |
| `sesionActual` / `logout` | GET / DELETE `/sesion` | Sesion / confirmación |
| `usuarioListar` / `usuarioCrear` asíncrono | GET / POST `/usuarios` | `UsuarioOut[]` / id |
| `usuarioActivar` | PATCH `/usuarios/:id` `{activo:boolean}` | Confirmación |
| `usuarioRolAsignar/Quitar` | PUT / DELETE `/usuarios/:id/roles/:rolId` | Confirmación idempotente |
| `rolListar/Crear` | GET / POST `/roles` | `RolOut[]` / id |
| `rolPermisosAsignar` | PUT `/roles/:id/permisos` `{permisos:Permiso[]}` | Sustitución atómica |
| `permisosListar` | GET `/permisos` | Códigos y etiquetas |
| `bitacoraListar` | GET `/bitacora?desde&hasta&usuarioId&accion&tabla` | Página de `BitOut` |

Todas las rutas anteriores llevan `/api/v1`. `UsuarioIn={usuario,clave,roles:Id[]}`; `UsuarioOut={id,usuario,activo,roles:Id[]}`. `RolIn={nombre,permisos:Permiso[]}`; `RolOut={id,nombre,reservado,permisos}`. `BitOut={id,usuarioId,accion,tabla,registroId:null|Id,datos:objetoSeguro,creadoEn}`. Fechas de bitácora son instantes UTC; filtros diarios se interpretan UTC y se muestran rotulados.

Contrato interno de login: `LoginOut={sesion:Sesion,token:string}` y `login(ctx,usuario,clave):Promise<Resultado<LoginOut>>`. El servidor consume el token para Set-Cookie y elimina ese campo del JSON público, que solo contiene Sesion. Al entrar una petición resuelve la cookie contra el almacén de sesiones del proceso y construye ContextoPeticion; token desconocido/vencido no crea contexto autenticado. No se serializan tokens en DTO de consultas ni se pasan por parámetros URL.

## 6. Pruebas de aceptación

| ID | Acción | Resultado esperado |
|---|---|---|
| 02-A | Nuevo archivo → empresa → admin | Sin password por defecto; asistente deja de estar disponible |
| 02-B | Dos POST de primer admin | Solo uno tiene éxito; otro 409, no segundo bootstrap |
| 02-C | Usuario lector llama `periodoCerrar` directamente | 403/PERMISO, sin cambios |
| 02-D | Dos navegadores con usuarios distintos | Cada operación audita su actor; logout de uno no cambia al otro |
| 02-E | Retirar rol mientras el usuario está conectado | Próxima operación ya no tiene el permiso |
| 02-F | Desactivar último admin | 409; queda al menos un admin activo |
| 02-G | UPDATE/DELETE sobre bitácora por SQL | Rechazo |
| 02-H | Login incorrecto y vencimiento de sesión | Mensaje genérico / 401; no se muestran datos privados anteriores |

**Terminado:** mínimo M1 permite configurar y entrar; M4 verifica matriz de permisos y administración completa. Sin cifrado del archivo ni recuperación remota de contraseña en v1; documentar custodia local del archivo.
