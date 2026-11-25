# Corte funcional: asistente de arranque y sesión

## Intención y autoridad
Primer flujo visible de aplicación real, solicitado al continuar después de SPEC-01. Sigue SPEC-02 y las reglas transversales 01; no programa respuestas de Altamira ni pretende completar M1 o M4. El responsable ya autorizó seguir los specs y delegar implementación; este corte fue anunciado como siguiente y confirmó «Continúa».

## Diseño
Un servicio de aplicación recibe repositorios Drizzle de la conexión compartida, un almacén de sesiones en memoria y reloj inyectable. No identidad global mutable. UI React presenta asistente empresa → primer administrador → login → panel inicial autenticado con empresa, ejercicio inicial y usuario; logout vuelve a login. La configuración y el hash persisten; los tokens no.

En SQLite se añade una migración v2, sin modificar 0000. Tablas STRICT de empresa única, usuarios, roles, permisos globales, asignaciones con FK compuestas y bitácora append-only. La empresa conserva ejercicio inicial y revision_libro; los periodos/libros se implementarán en SPEC-04, no se simulan con saldos cero. El rol admin reservado recibe los 18 permisos de SPEC-02; no hay UI de administración avanzada todavía.

### Migración
El runner conserva hash/id/timestamp para el prefijo aplicado y añade únicamente el sufijo pendiente. Abre v1 propia solo tras validar identidad/historial, crea un respaldo consistente con bun:sqlite antes de migrar y aplica todo en una transacción IMMEDIATE, sin await. Respaldo fallido impide migración. Versiones futuras y bases ajenas siguen rechazadas. Migraciones SQL y journal se incluyen explícitamente en el binario; tests verifican prefijos, backup y rollback. No se añade mecanismo de restauración pública todavía.

### Seguridad y contratos
Scrypt asíncrono exacto de SPEC-02, hash fuera de transacciones y revalidación dentro. Bootstrap por estado real y no por bandera del navegador. Dos altas concurrentes de primer admin solo permiten una. Password no se trimmea/normaliza. Sesiones separadas por token aleatorio de 32 bytes y permisos resueltos por petición; 30 minutos de inactividad/8 horas absolutas. Cookie HttpOnly/SameSite Strict/Path /, sin Secure en HTTP loopback. Cinco fallos por usuario/IP en cinco minutos bloquean cinco minutos. No usar headers Forwarded/X-Forwarded-For como autoridad de IP.

DTO cerrados por Zod, resultados y errores comunes, 400/401/403/409/422/429/500 coherentes. Guardas Host/Origin antes de leer cuerpos/hashear; permitir únicamente Origin Vite explícito en desarrollo. Front conserva entradas no secretas ante errores, no reenvía doble comando y no almacena token/clave en localStorage.

## Alternativas consideradas
Mantener empresa/seguridad en metadata evitaría tablas pero impediría FK/integridad y evolución: descartado. Introducir un framework de autenticación/servidor añadiría dependencias y cambiaría stack sin necesidad: descartado. Se mantiene servicio pequeño y adaptadores Bun/React con pruebas esenciales.

## Exclusiones y límites
No catálogo, asientos, periodos contables, reportes, multimoneda, recuperación remota, roles editables ni lista de auditoría pública. No E2E pesada. No prometer uso concurrente de dos procesos sobre el archivo ni entorno limpio sin runtime. No cerrar #2/#3/#13 al finalizar este corte. Commit bloqueado por autor Git pendiente; sin push ni merge.
