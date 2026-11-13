# Validación de Requisitos vs. Práctica Estándar del Dominio

> Objetivo: contrastar la imagen formada en `requisitos.md` con lo que un sistema contable típico cubre según fuentes externas, para anticipar carencias antes de recibir los requisitos del superior.
>
> Fuentes consultadas: checklists de requisitos de software contable (NetSuite, deployopen), guías de auditoría (Tally), legislación de registros contables (Bulgaria, India, Nueva Zelanda), manuales de sistemas contables (NCERT, jaquesoftware, Astra, Softech) y literatura de razones financieras (HBS, Gerencie, Cofide).

## 1. Veredicto general

La imagen **es sólida en el núcleo contable** (catálogo → diario → mayor → estados → razones) y en sus restricciones críticas. Sin embargo, **falta el ciclo contable completo**: no hay balanza de comprobación, ni periodos/apertura-cierre, ni saldos iniciales, ni bitácora. Un sistema contable real no empieza ni termina solo con los estados financieros.

## 2. Cobertura confirmada (coincide con el estándar)

| Requisito actual | Evidencia en fuentes |
|---|---|
| Catálogo de cuentas jerárquico | Estándar en todos los sistemas (plan de cuentas con niveles/subcuentas) |
| Libro Diario y Libro Mayor | Libros legales universales |
| Balance General, Estado de Resultados, Flujo de Efectivo | Set mínimo de estados financieros |
| Cuentas T | Visualización válida (más didáctica que contable, no conflictiva) |
| Integridad: cuentas solo las del catálogo | Control básico de validación |
| Descuadres visibles | Coherente con "trial balance" y controles de error |
| Datos en vivo / reactividad | GL en tiempo real (NetSuite: "updating the GL in real time") |
| Cálculo de utilidad | Implícito en Estado de Resultados |
| Multiempresa futuro | Tendencia estándar (multi-entity en ERPs) |

## 3. Carencias detectadas (probables gaps)

### Críticas — casi toda checklist las exige

| # | Gap | Por qué importa |
|---|---|---|
| G-01 | **Balanza de Comprobación (sumas y saldos)** | Puente normal entre Diario y estados; es libro legal en varias jurisdicciones. NF-03 solo cubre "hacer visible el descuadre", no el reporte en sí. |
| G-02 | **Periodos contables: apertura, cierre y bloqueo** | Sin periodo no hay Estado de Resultados utilidadaria ni "periodo contable" en la calculadora de intereses. Los periodos cerrados no deben aceptar movimientos. |
| G-03 | **Saldos iniciales / asiento de apertura** | Sin saldos de arranque no se puede arrancar la contabilidad de una empresa existente. |
| G-04 | **Validación de cuadre por asiento** | NF-03 es reactiva/visible; el estándar es **rechazar** un asiento cuyos débitos no igualen créditos antes de registrarlo. |
| G-05 | **Asientos de ajuste y de cierre** | Mecanismo para depreciaciones, acumulados, cierre de ingresos/gastos a utilidad. Sin esto la utilidad real no cuadra. |
| G-06 | **Bitácora / audit trail** | Quién cambió qué y cuándo; obligatorio por reguladores en varios países (ej. India exige edit log no deshabilitable). Ligado a D-02 (¿edición o reversión?). |

### Importantes

| # | Gap | Nota |
|---|---|---|
| G-07 | Control de acceso (usuarios/roles) | Aunque sea 1 empresa, auditores lo piden; separación de funciones. |
| G-08 | Política de corrección de asientos ya registrados | Edición directa vs. reversión/asiento de corrección (parte de D-02). |
| G-09 | Cuentas imputables (solo hojas reciben movimientos) | Regla estructural del catálogo que no está escrita; evita asientos en cuentas de agrupación. |
| G-10 | Exportación/impresión de libros y estados | Funcionalidad presente en prácticamente todos los sistemas revisados. |
| G-11 | Estado de Cambios en Patrimonio y Notas | Set completo NIIF; confirmar si aplica al alcance. |

### Posiblemente fuera de alcance (confirmar con el superior)

Módulos típicos de ERP que **no** están en la imagen actual: cuentas por cobrar/pagar (subdiarios), inventarios, nómina, impuestos, conciliación bancaria, multicuenta bancaria, presupuestos, centros de costo. Si el sistema es solo "libro mayor + reportes", está bien excluirlos — pero debe ser decisión explícita, no omisión.

## 4. Sobre las "13 razones financieras"

No existe una lista universal de exactamente 13. Coincidencias encontradas:

- **HBS**: lista 13 *financial performance measures* (márgenes, liquidez, leverage, rotaciones, ROE, ROA, flujo operativo, estacionalidad).
- **Gerencie**: 16 tradicionales + complementarias (25 en total).
- **Cofide/otros**: agrupaciones en liquidez, endeudamiento, productividad, rentabilidad.

**Acción:** mantener D-04 como pendiente; pedir al superior la lista exacta de las 13 con sus fórmulas.

## 5. Resumen de similitud con la realidad

| Dimensión | Grado |
|---|---|
| Núcleo funcional (libros y estados) | ~85% — completo salvo balanza de comprobación |
| Ciclo contable (periodos, apertura/cierre, ajustes) | ~20% — casi ausente |
| Controles y trazabilidad | ~40% — integridad y descuadres sí; validación por asiento, bitácora y roles no |
| Herramientas de análisis (sostenibilidad, intereses, razones) | ~70% — presentes; faltan definiciones (D-04, D-05, D-06) |
| Alcance operativo (AR/AP, inventario, nómina, impuestos) | 0% — probablemente intencional; confirmar |

**Conclusión:** la imagen se asemeja al **módulo de contabilidad general (GL) + reportes**, no a un sistema contable integral. Los gaps G-01 a G-06 son los que con mayor probabilidad aparecerán en los requisitos del superior; los demás son candidatos a confirmar como fuera de alcance.
