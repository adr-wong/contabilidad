# SPEC-03 — Catálogo de cuentas

**Revisión V2:** 2026-11-24, sin cambios de clasificación. **Estado:** para aprobación · **Fuentes:** General_P3_V2 §2 y diseño compatible §§5.2–5.6; F-01, NF-01/02/04, R-01, T-08. **Depende de:** 01 y sesión mínima de 02. **Hito:** M1.

## 1. Alcance

Crear y consultar cuentas y subcuentas; editar nombre y clasificación solo si no compromete historia. No eliminar cuentas en v1. Jerarquía y código son inmutables; los saldos son derivados por 04/06. La clasificación exhaustiva de las 50 cuentas está en diseño §5.2.1 y debe convertirse en datos, no en condicionales por nombre de cuenta.

## 2. Modelo y validaciones

`CuentaIn={codigo,nombre,tipo,naturaleza,padreId:Id|null,circulante:'corriente'|'no_corriente'|null,rubro:Rubro|null,contra:boolean}`. `CuentaOut` añade `{id,imputable:boolean}`; la condición de hoja se deriva, no se almacena. `CuentaCambios` admite nombre y, solo sin movimientos/saldos/hijos, clasificación; nunca codigo ni padreId. Nombre 1–150 caracteres.

- Código exactamente siete caracteres `[1-6][0-9A-F]{6}`; rechazar minúsculas, sin normalización. Mapa de tipo: 1=A, 2=P, 3=C, 4=I, 5=K, 6=G; `padreId` existente de la misma empresa y mismo tipo.
- Cuenta agrupadora: rubro null, no imputable. Cuenta hoja con rubro válido: imputable. Una hoja sin rubro es agrupadora vacía y tampoco recibe movimientos.
- Nueva hija debe tener código mayor a todas sus hermanas existentes, según diseño §5.6. Las raíces conservan unicidad y código inmutable, sin añadirles una restricción de orden no prevista. No renumerar cuentas existentes. Las cargas semilla insertan ordenadas por nivel y código.
- Prohibido añadir hijos a una cuenta con líneas de diario, aun borradores, o saldos de entrada. Prohibido cambiar clasificación tras esos usos: los reportes históricos no se reetiquetan accidentalmente. Nombre sí puede corregirse con bitácora.
- Integridad en BD y API: cuenta inexistente, padre imputado, otra empresa y código duplicado producen errores explícitos. La clasificación invalidada no puede entrar por SQL directo sin que las pruebas de esquema lo detecten.

## 3. Catálogo de rubros y coherencia

Los 32 valores son exactamente los de la tabla y CHECK del diseño v3.2, no cadenas abiertas. Familias:

| Familia | Rubros | Tipo / naturaleza / contra |
|---|---|---|
| Activo corriente | efectivo, valores_negociables, clientes, inventarios, otros_activos_corriente | A / D / false; circulante corriente |
| Contra corriente | estimacion_incobrables | A / A / true; corriente; resta de clientes |
| Fijos | activo_fijo | A / D / false; no corriente |
| Contra fijo | depreciacion_acumulada | A / A / true; no corriente |
| Otros activos | intangibles, inversiones_largo_plazo, otros_activos | A / D / false; no corriente |
| Contra intangible | amortizacion_acumulada | A / A / true; no corriente |
| Pasivo CP | proveedores, gastos_acumulados, isr_por_pagar, documentos_por_pagar, porcion_corriente_deuda, dividendos_por_pagar | P / A / false; corriente |
| Pasivo LP | deuda_largo_plazo | P / A / false; no corriente |
| Capital | capital_social, utilidades_retenidas | C / A / false; circulante null |
| Dividendos | dividendos | C / D / false; circulante null; deducción de capital |
| Ingresos | ventas, ingresos_financieros | I / A / false; circulante null |
| Devoluciones | ventas | I / D / true; resta de ingreso |
| Costo | costo_ventas | K / D / false; circulante null |
| Gastos | gastos_operacion, gasto_depreciacion, gasto_amortizacion, cargos_fijos, gastos_financieros, perdidas_extraordinarias, impuestos | G / D / false; circulante null |

Solo ventas admite los dos patrones anteriores. Dividendos no se trata como contra regularizadora aunque su signo de presentación sea negativo. No se netean ingresos financieros contra intereses. Múltiples cuentas pueden compartir un rubro, conservando ids y renglones individuales.

## 4. API, rutas y permisos

| Caso | HTTP | Permiso |
|---|---|---|
| `cuentaListar({tipo?,padreId?,texto?,soloImputables?})` | GET `/api/v1/cuentas` | catalogo.ver |
| `cuentaObtener(id)` | GET `/api/v1/cuentas/:id` | catalogo.ver |
| `cuentaCrear(CuentaIn)` | POST `/api/v1/cuentas` | catalogo.editar |
| `cuentaActualizar(id,CuentaCambios)` | PATCH `/api/v1/cuentas/:id` | catalogo.editar |

Listar devuelve cuentas ordenadas por código; consulta individual puede añadir saldo solo si se pide un reporte 04, no lo persiste en catálogo. En error: `CODIGO_INVALIDO`, `DUPLICADO`, `CUENTA_INEXISTENTE`, `VALIDACION`, `PERMISO` o conflicto de inmutabilidad (409/VALIDACION con campo).

## 5. Pantalla

Árbol/lista por código con nombre, tipo, rubro, naturaleza y distintivo agrupadora/imputable. Búsqueda, filtro por tipo y formulario de alta. Selector de padre excluye cuentas usadas; clasificación muestra descripción del efecto contable. Cambio de tipo propone familias válidas pero nunca registra automáticamente sin confirmación. Códigos/padre se muestran bloqueados al editar.

Al seleccionar una cuenta se puede abrir Mayor/Cuenta T de 04, con su permiso. Sin datos muestra instrucción para crear agrupadoras/hojas; un error de alta no elimina los campos digitados.

## 6. Pruebas de aceptación

| ID | Entrada / acción | Resultado esperado |
|---|---|---|
| 03-A | `1000000`, `3D40000` coherentes con tipo | Aceptados |
| 03-B | `0000000`, `7000000`, `100000`, `1000000G`, `3d40000` | CODIGO_INVALIDO; no normalizar |
| 03-C | Cuenta raíz con dos hijas | Raíz no recibe líneas; ambas hojas clasificadas sí |
| 03-D | Nueva hermana inferior al máximo | Rechazo sin renumerar |
| 03-E | Modificar código/padre o clasificación de cuenta usada | Rechazo por API y defensa SQL aplicable |
| 03-F | Estimación de incobrables como A/D/false | VALIDACION con clasificación correcta sugerida |
| 03-G | Mapeo de las filas 1–50 del caso | Exactamente 50 filas únicas, con rubro permitido y sin pérdida de detalle |
| 03-H | Crear hija bajo cuenta con saldo inicial | Rechazo aunque todavía no haya asiento registrado |

**Terminado:** catálogo navegable, reglas probadas por API/SQL y semilla contable insertable respetando orden. Confirmación académica de códigos se registra en A-05 del índice; no se cambia en secreto.
