# Contratos del catálogo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Definir contratos reutilizables del catálogo para construir su API y formulario, sin datos financieros prefijados.
**Architecture:** Metadatos y esquemas Zod en shared, sin React/SQL ni cálculos financieros; validación de jerarquía/uso y permisos pertenece a siguientes cortes de persistencia/servicio.
**Tech Stack:** TypeScript strict, Zod y bun:test; stack y lock existentes sin nuevas dependencias.
**Spec:** planteamiento/specs/03-catalogo-cuentas.md §§2–3 y aceptación03-A/B/F; fuente de contratos aprobada por responsable al ordenar seguir los specs y continuar desarrollo.

## Global Constraints
- Código `[1-6][0-9A-F]{6}`, sin normalización; tipo obligatorio con mapa 1=A,2=P,3=C,4=I,5=K,6=G. A-05 sigue como confirmación académica pendiente, no afirmar que se recibió.
- DTO CuentaIn cerrado: codigo,nombre,tipo,naturaleza,padreId,circulante,rubro,contra; nombre trim1–150; Id validado con esquema común, padreId nullable; naturaleza D|A, circulante corriente|no_corriente|null, contra boolean sin coerción.
- Existen exactamente32 rubros de SPEC03 §3; clasificación debe coincidir con matriz, no condiciones por nombres de cuentas. Solo ventas admite ambos patrones I/A/false e I/D/true.
- rubro null identifica agrupadora vacía/no imputable; puede contener subgrupos de distintas clases, por eso no inventar restricción de clasificación de hoja para rubro null. Código/tipo sí deben coincidir siempre.
- CuentaCambios admite nombre y campos de clasificación opcionales, nunca codigo/padreId. Es objeto cerrado no vacío; coherencia de clasificación parcial se valida tras merge con cuenta actual en el servicio futuro.
- No tablas/migraciones/auth/UI todavía en esta pequeña tarea. No declarar imputabilidad/uso/historia protegida sin persistencia. Mantener tests previos.
- DeepSeek primero; si límite, Luna; Terra para integración compleja. Sin subagentes desde implementador ni comandos Git/index/push; coordinador revisa/commitea/publica con gh para GitHub.

## Review Focus
- Código minúsculo/longitud/prefijo/tipo discordante → rechazo, nunca convertir a mayúscula.
- Estimación A/D/false incorrecta → rechazo con campo de clasificación; patrón A/A/true/corriente correcto → aceptación.
- Ventas admite dos patrones y rechaza los otros; dividendos C/D/false, no contra.
- Patch código/padre, campo desconocido y objeto vacío → rechazo; patch parcial legítimo aceptado sin inventar valores ausentes.
- Matriz contiene32 claves únicas y coincide con las32 del spec; dinero/saldos no pertenecen al DTO.

### Task 1: metadatos y esquemas compartidos
**Files:** create src/shared/catalog-contracts.ts; tests/catalog-contracts.test.ts. No tocar otros archivos de producto.
**Interfaces:** exportar RUBROS tuple readonly de32 strings, CLASIFICACIONES como metadatos por rubro con etiqueta/efecto y patrones permitidos {tipo,naturaleza,circulante,contra}; codigoCuentaSchema, cuentaInSchema, cuentaCambiosSchema; tipos Rubro,TipoCuenta,Naturaleza,CuentaIn,CuentaCambios,CuentaOut=CuentaIn&{id:number,imputable:boolean}. No saldos materializados.

- [x] Tests de códigos válidos `1000000`,`3D40000`, rechazo de `0000000`,`7000000`,`100000`,`1000000G`,`3d40000` y tipo incompatible. Matriz32 única, patrones y agrupadora rubro null. RED reportado por módulo inexistente, no fallo conductual.
- [ ] Ampliar cobertura independiente de todas las familias (depreciación/amortización, activo fijo, pasivo CP/LP, capital/dividendos y costos/gastos), trasladada a pruebas de persistencia del siguiente corte. Ya probados estimación incorrecta/correcta, ventas ambos patrones, campos extra y patch vacío/codigo/padre prohibidos.
- [x] Implementar tabla declarativa que refleje EXACTAMENTE SPEC03 §3, Zod cerrado y chequeo código/tipo/clasificación; errores con path específico de campo. Sin condicionales por nombre de cuenta ni normalizar código. Mantener metadata compatible con UI futura.
- [x] bun test44pass/434aserciones y bun run typecheck PASS; reporte real, sin package/binario/browser/E2E.
- [x] Revisión Luna aprobada con mejoras menores de cobertura trasladadas a persistencia, avance #4 mediante gh y commit del subcorte; sin cerrar #4 por contratos solamente.

## Próximos cortes (plan detallado antes de implementar)
1. Catálogo persistido migraciónv3 y repositorios auditados: extender respaldo para fuentev2 (actual chequeo debackup fijo1 debe generalizarse), SQLSTRICT/clasificación/jerarquía/orden hermanas/inmutabilidad y listado estable/paginado. No editar migraciones publicadas.
2. Servicio/rutas con catalogo.ver/catalogo.editar por sesión actual, respuestas cerradas y errores neutros; auditoría atómica en cada cambio, sin autorización solo enReact.
3. Lista/árbol y formulario React reales, filtros/búsqueda/paginación, código/padre bloqueados al editar, sin saldos ficticios. Sin semilla automática obligatoria; mapeo50fuente como datos/fixture revisado, no algoritmo por nombres.

Las guardas de cuentas usadas por líneas/saldos y acceptance03-C/E/H se completarán con SPEC04 antes de permitir el primer movimiento. No inventar tablas de uso o banderas imputable que compitan con los libros. #4 permanece abierta hasta la aceptación conjunta, incluido mapeo50.
