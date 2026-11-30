# 00 · Alcance y principios

## 1. Objetivo
Una herramienta **genérica** que reciba la balanza del año t de cualquier empresa comercial o industrial (con cualquier número de cuentas), los saldos de t−1 y t−2 y los datos complementarios, y genere automáticamente los 7 módulos del enunciado para t y t−1.

**Altamira es el juego de datos precargado** y el caso que se califica e informa: balanza 2025 de 50 cuentas, estados 2024 y balance 2023. El enunciado solo exige que funcione con Altamira y con cualquier cambio de sus cuentas; el grupo decide hacerlo genérico porque protege mejor los cambios en vivo y se defiende mejor en la sustentación.

**Qué significa "genérico" aquí:** cualquier empresa con la estructura de estados del libro (Saxton), clasificando cada cuenta en un rubro de un catálogo corto y fijo (spec 01 §3). **No** significa un sistema contable con catálogo jerárquico, diario o periodos.

## 2. Dentro del alcance
| # | Módulo | Spec |
|:--|:--|:--|
| 1 | Captura de datos genérica (N cuentas con rubro) + validación de cuadre con alerta | 01 |
| 2 | Estado de resultados 2025 (y 2024 reconstruido) + UPA | 02 |
| 3 | Balance general comparativo 2025 vs. 2024 + conciliación de utilidades retenidas | 02 |
| 4 | Flujo de efectivo indirecto 2025 (y 2024) + conciliación con Caja y bancos + flujo de efectivo libre | 02 |
| 5 | 13 razones 2024/2025 vs. industria + Du Pont + semáforo + comentario por categoría | 03 |
| 6 | Horizontal y vertical + ≥ 2 gráficos | 04 |
| 7 | Indicadores complementarios a–g (N productos) | 05 |
| — | Menú principal | 06 |
| — | Manual ≤ 3 págs. e informe ejecutivo ≤ 6 págs. | 07 |

## 3. Fuera del alcance (explícitamente NO se construye)
- Usuarios, contraseñas, roles, permisos, bitácora.
- Catálogo de cuentas jerárquico con códigos; libro diario, mayor, cuentas T; periodos, cierres y reaperturas formales.
- Base de datos, API, servidor, migraciones.
- VAN, TIR, interés simple/compuesto, proyecciones 2026, escenarios, tornado.
- Respaldo/restauración, exportaciones múltiples, ejecutable empaquetado.
- Pantalla para "registrar la predicción" del grupo (la predicción en la sustentación es **oral**).

Si sobra tiempo, la prioridad es pulir la presentación y ensayar cambios en vivo, no agregar funciones.

## 4. Principios de diseño
| ID | Principio |
|:--|:--|
| P1 | **Cero valores digitados en resultados.** Solo las celdas de entrada contienen números escritos. Todo lo demás es fórmula o código. |
| P2 | **Clasificación por rubro, no por nombre, número ni posición.** Cada cuenta lleva un rubro del catálogo (spec 01 §3). Los totales suman por rubro. Agregar, quitar, renombrar o reordenar cuentas no requiere tocar fórmulas. |
| P3 | **Recalculo inmediato.** Cambiar una entrada actualiza los 7 módulos sin pasos intermedios. |
| P4 | **La alerta no bloquea.** Un descuadre muestra alerta y diferencia, pero todos los estados y razones siguen calculándose. |
| P5 | **Mismo motor para t y t−1.** t−1 se calcula con las mismas fórmulas y, si hay cifras publicadas, se compara contra ellas (Altamira 2024: prueba de validación oficial). |
| P9 | **Todo dato de la empresa es entrada.** Nombre, años, tasa de ISR, días, acciones, productos y promedios de industria son celdas de entrada; ningún texto ni fórmula menciona Altamira. |
| P10 | **Probado con dos empresas.** Altamira (anexo A) y una empresa ficticia distinta (anexo E). |
| P6 | **Entradas separadas de resultados.** Celdas de entrada con un color distinto; resultados protegidos contra edición accidental. |
| P7 | **Trazabilidad visible.** Cada cifra clave puede explicarse en la sustentación: fórmula visible (Excel) o desglose en pantalla (web/Python). |
| P8 | **Diseño propio.** Para evitar la regla de "aplicativos idénticos = cero", el grupo define su propio diseño visual, nombres de hojas/pantallas y textos. |

## 5. Plataforma
El enunciado permite Excel/VBA, Access, Python, web u otra. Los specs son neutrales. Recomendación por plazo y por la necesidad de mostrar fórmulas en vivo:

| Opción | A favor | En contra |
|:--|:--|:--|
| **Excel (con VBA mínimo o sin VBA)** — recomendada | Recalculo nativo, fórmulas visibles al profesor, gráficos inmediatos, todos los integrantes lo dominan | Usar una tabla estructurada para las cuentas (crece sola) y `SUMIFS` por rubro; validación de datos para el rubro desplegable. Las líneas desglosadas de los estados con `FILTER` (Excel 365) o con una columna de orden |
| Web estática (HTML + JS, un archivo) | Presentación más vistosa | Más código que probar en 4 días; las fórmulas no se ven |
| Python (Streamlit/Tkinter) | Lógica clara y testeable | Instalación en la PC de la sustentación; riesgo el día de la presentación |

Decisión: **la toma el grupo el jueves 26**; el resto de specs no cambia.

## 6. Convenciones
- Moneda US$. Montos sin decimales; negativos entre paréntesis.
- Razones en veces con 2 decimales; porcentajes con 2 decimales; días con 2 decimales.
- Valores de Altamira: año comercial 360 días, ISR 25%, 200,000 acciones (son parámetros, no constantes).
- Todos los parámetros (tasa, días, acciones, promedios de industria, umbrales del semáforo, precio por acción) son **celdas de entrada** con nombre, no constantes ocultas en fórmulas.
