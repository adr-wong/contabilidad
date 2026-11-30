## indice
- El aplicativo es **genérico**: cualquier número de cuentas, cualquier nombre, clasificación por **rubro** de un catálogo fijo (spec 01 §3). Nada depende del nombre, número o posición de una cuenta.
- Datos de la empresa (nombre, año, ISR, días, acciones) y ventas por producto (**N productos**) son entradas.
- Altamira pasa a ser el **juego de datos precargado** (anexo B con saldos de los tres años) y la prueba de validación 2024 sigue siendo la oficial.
- Nuevo **anexo E**: empresa ficticia de 27 cuentas, ISR 30% y 3 productos, con cifras esperadas, para probar que nada está atado a Altamira.
- Semáforo gris para promedios de industria vacíos; ajuste por bajas de activos en el flujo; supuestos S12–S14.
- Límite explícito: genérico **no** es un sistema contable (sin diario, periodos ni usuarios).

## Índice
| Archivo | Contenido | Módulo del enunciado |
|:--|:--|:--|
| `00-alcance-y-principios.md` | Qué entra, qué NO entra, reglas de diseño, plataforma | — |
| `01-captura-y-mapeo.md` | Entradas genéricas, catálogo de rubros, cuadre, cierre, juegos de datos | 1 |
| `02-estados-financieros.md` | Estado de resultados, balance, flujo de efectivo, FEL | 2, 3, 4 |
| `03-razones-y-dupont.md` | 13 razones, industria, semáforo, Du Pont, comentarios | 5 |
| `04-horizontal-vertical.md` | Análisis horizontal, vertical y gráficos | 6 |
| `05-indicadores-complementarios.md` | Incisos a–g | 7 |
| `06-menu-y-cambios-en-vivo.md` | Menú principal y comportamiento ante cambios del profesor | Reglas |
| `07-entregables-y-plan.md` | Manual, informe, pruebas de aceptación, plan al lunes | Entregables |
| `anexo-A-valores-referencia.md` | Cifras esperadas de Altamira 2024 y 2025 (generadas por script) | Pruebas |
| `anexo-B-mapeo-cuentas.md` | Juego de datos Altamira: 50 cuentas con rubro y saldos 2025/2024/2023 | 1 |
| `anexo-C-preguntas-informe.md` | Pregunta → evidencia del aplicativo → idea de respuesta | Informe |
| `anexo-D-supuestos-y-dudas.md` | Supuestos tomados y dudas para el profesor | — |
| `anexo-E-caso-prueba-generico.md` | Empresa ficticia con datos de entrada y cifras esperadas | Pruebas |

## Definición de terminado
1. Con los datos del enunciado, el aplicativo reproduce **todo** el anexo A sin diferencias.
1b. Con el caso del anexo E, reproduce todo el anexo E sin cambiar ninguna fórmula.
2. Ningún resultado está digitado: cambiar cualquier celda de entrada recalcula todos los módulos.
3. Si el balance no cuadra, aparece la alerta **y los resultados siguen visibles**.
4. Menú principal, manual (≤ 3 páginas) e informe (≤ 6 páginas) listos antes del lunes 18:00.
