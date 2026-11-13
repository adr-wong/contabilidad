# Requisitos del Sistema Contable (Nivel Conceptual)

> Fuente: `Requisitos.txt`. Requisitos expresados en términos de negocio/función, sin atarse a lenguaje, framework ni tecnología de persistencia.

## 1. Visión

Sistema contable capaz de registrar la operación de una entidad, mantener sus libros contables, producir los estados financieros fundamentales y calcular razones financieras, además de ofrecer herramientas de análisis independientes para la toma de decisiones.

**Alcance:** en concepto, el sistema operará para una sola empresa. Sin embargo, se espera un caso de uso futuro en el que pudiera utilizarse para múltiples empresas; el planteamiento debe prever esa evolución (ver NF-04).

## 2. Requisitos Funcionales — Módulos Contables Principales

El sistema debe contar con:

| # | Requisito | Descripción |
|---|-----------|-------------|
| F-01 | Catálogo de cuentas | Registro y administración de las cuentas contables de la entidad, con su clasificación y estructura jerárquica (cuentas y subcuentas). |
| F-02 | Libro Diario | Registro cronológico de las operaciones contables (asientos), cada una con sus débitos y créditos. |
| F-03 | Libro Mayor | Presentación consolidada por cuenta de todos los movimientos y saldos derivados del Libro Diario. |
| F-04 | Cuentas T | Visualización de la cuenta individual en formato de T, mostrando movimientos de débito, crédito y saldo. |
| F-05 | Balance General | Generación del estado de situación financiera: activos, pasivos y capital a una fecha dada. |
| F-06 | Estado de Resultados | Generación del estado de resultados: ingresos, costos, gastos y utilidad o pérdida del periodo. |
| F-07 | Estado de Flujo de Efectivo | Generación del estado de flujo de efectivo de la entidad. |
| F-08 | Razones Financieras | Cálculo y presentación de las 13 razones financieras a partir de la información contable. |

## 3. Requisitos Funcionales — Herramientas Independientes

Herramientas que no dependen del registro contable y funcionan de forma autónoma:

| # | Requisito | Descripción |
|---|-----------|-------------|
| F-09 | Cálculo de sostenibilidad de un plan | Evaluar si un plan/proyecto es sostenible dado un conjunto de variables de entrada: inversión inicial, número de periodos, entre otras. |
| F-10 | Calculadora de intereses | Calcular intereses con periodos variables. Variables de entrada: tasa de interés, periodo contable (opcional/variable), periodo objetivo, tasa esperada y tasa verdadera. |

## 4. Requisitos No Funcionales / Restricciones Críticas

| # | Requisito | Descripción |
|---|-----------|-------------|
| NF-01 | Integridad del catálogo | Todas las cuentas utilizadas en cualquier registro deben estar previamente definidas en el catálogo de cuentas. No se permite registrar movimientos con cuentas inexistentes. |
| NF-02 | Orden e inmutabilidad estructural del catálogo | No debe permitirse insertar una cuenta "en medio" de la estructura existente (preservar el orden/numeración establecida). |
| NF-03 | Detección visible de descuadres | Cuando la información contable general no cuadre (ej. desbalance débitos-créditos, estados inconsistentes), el sistema debe hacerlo visible de forma clara al usuario. |
| NF-04 | Preparación multiempresa | Aunque el alcance actual es de una sola empresa, el diseño debe contemplar la posibilidad futura de operar con múltiples empresas, sin que la información de cada una se mezcle con la de otra. |
| NF-05 | Datos "en vivo" (consistencia reactiva) | Los registros derivados deben reflejar los cambios de los registros de los que dependen: al actualizar o corregir un registro fuente (ej. un asiento del Libro Diario), todos los registros que dependan de él (Libro Mayor, Cuentas T, Balance General, Estado de Resultados, etc.) deben verse afectados y quedar actualizados, sin mantener información obsoleta. |
| NF-06 | Roles de usuario | El sistema debe contar con un rol de administrador (admin). A partir de él, el admin debe poder crear roles con distintos niveles de autoridad y acceso, asignándolos a los usuarios según su función. |

## 5. Reglas de Negocio

| # | Regla | Descripción |
|---|-------|-------------|
| R-01 | Código de cuenta | El código de cada cuenta debe ser un número hexadecimal de 7 dígitos, diseñado para soportar subcuentas. Solo puede comenzar con los dígitos 1 al 6 (ej: `1000000`, `3D4000`). |
| R-02 | Cálculo de utilidad | El sistema debe calcular la utilidad (o pérdida) resultante de la operación. |

## 6. Decisiones Abiertas / Temas por Investigar

Pendientes de definición antes de la implementación:

| # | Tema | Detalle |
|---|------|---------|
| D-01 | Medio de persistencia | Definir si se usará base de datos o si los datos residirán únicamente en memoria. |
| D-02 | Modelado del Libro Diario | Investigar/definir cómo debe manejarse el Libro Diario para los distintos tipos de cuentas. |
| D-03 | Casos borde de saldos negativos | Investigar cómo tratar activos, pasivos y capital cuando resultan en valores negativos. |
| D-04 | Especificación de las 13 razones financieras | Detalar cuáles son exactamente las 13 razones financieras requeridas y su fórmula. |
| D-05 | Variables de sostenibilidad | Preciar el listado completo de variables de entrada del cálculo de sostenibilidad de un plan. |
| D-06 | Definición de "tasa esperada" y "tasa verdadera" | Aclarar el significado y la relación entre estos conceptos en la calculadora de intereses. |

## 7. Requisitos Tentativos

Propuestos a partir de la validación contra la práctica estándar del dominio (`validacion-requisitos.md`). **Pendientes de confirmación** por el superior antes de considerarse obligatorios:

| # | Requisito | Descripción |
|---|-----------|-------------|
| T-01 | Balanza de comprobación | Reporte de sumas y saldos por cuenta (saldo inicial, movimientos de débito/crédito y saldo final) que permite verificar que la contabilidad cuadra antes de generar los estados financieros. |
| T-02 | Periodos contables | Definición de periodos/ejercicio contable con apertura y cierre; los periodos cerrados no deben aceptar nuevos movimientos y solo deben reabrirse de forma controlada. |
| T-03 | Saldos iniciales | Carga de saldos de apertura por cuenta para iniciar la contabilidad de una empresa con información existente, incluido el asiento de apertura. |
| T-04 | Validación de cuadre por asiento | Todo asiento debe rechazarse si sus débitos no igualan sus créditos antes de ser registrado (complementa la visibilidad de descuadres de NF-03). |
| T-05 | Asientos de ajuste y de cierre | Mecanismo para registrar ajustes (ej. depreciaciones, acumulados) y el asiento de cierre que traslada ingresos y gastos a la utilidad al final del periodo. |
| T-06 | Bitácora (audit trail) | Registro de quién realizó cada alta, modificación o borrado, cuándo y sobre qué, de forma que los cambios no queden sin rastro. |
| T-07 | Política de corrección de asientos | Definir cómo se corrige un asiento ya registrado: edición directa, reversión/asiento de corrección u otro mecanismo (complementa D-02). |
| T-08 | Cuentas imputables | Solo las cuentas hoja (último nivel del catálogo) pueden recibir movimientos; las cuentas de agrupación suman sus hijas pero no se asientan directamente. |
| T-09 | Exportación e impresión | Posibilidad de exportar e imprimir los libros (Diario, Mayor, Balanza) y los estados financieros. |
| T-10 | Estado de Cambios en Patrimonio y Notas | Completar el set de estados financieros si aplica el marco contable exigido (junto con Balance, Resultados y Flujo de Efectivo). |
| T-11 | Análisis horizontal | Comparación de las cifras de los estados financieros entre periodos, expresando la variación absoluta y el % de crecimiento/decrecimiento de cada concepto respecto al periodo anterior. |
| T-12 | Análisis vertical | Análisis de estructura (common-size): expresar cada concepto de los estados financieros como porcentaje sobre una base (total del activo en el Balance; ingresos netos en el Estado de Resultados). |
