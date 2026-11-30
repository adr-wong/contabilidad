# Fase 7-8 — Documentos y ensayo de sustentación

> **Proyecto:** Sistema contable — Caso Industrias Plásticas Altamira, S.A. (Examen Parcial N° 3, 8402 Administración Financiera, UTP).
> **Fuente autoritativa:** `New/requisitos.md` (Parte A).
> **Tecnología:** Python + SQLite (el diseño viejo en C de `planteamiento/diseno-c--v2.md` es solo referencia; la persistencia sí es SQLite).
> **Alcance de esta fase:** documentación (T-13, F-16) + ensayo de sustentación. Sin código nuevo, salvo ajustes menores que el ensayo revele.

---

## 1. Objetivo

Producir los dos entregables documentales del examen —**Manual breve de uso (T-13, máx. 3 pp.)** e **Informe ejecutivo (F-16, máx. 6 pp.)**— y preparar al grupo completo para la **sustentación en vivo (A.7)**: demostración del aplicativo en ≤ 10 min, respuesta de preguntas en 7 min, y **cambio de supuestos en vivo** (exigido por NF-05), con todos los integrantes dominando el sistema. La calidad de esta fase incide directamente en el **50 % de la nota correspondiente a la sustentación** y en el **50 % del entregable**.

---

## 2. Dependencias (fases 1-6) y calendario

### 2.1 Dependencias

| Fase | Qué aporta a esta fase | Estado requerido antes de… |
|---|---|---|
| Fase 1 — Núcleo base y datos | Datos JSON/SQLite, clasificación y cierre (F-14), ER y balance 2024/2025 (F-05, F-06), validaciones de cuadre (T-04, NF-03), gate §A.6 | Redacción del Manual (día 4) y ejemplos del Informe |
| Fase 2 — Flujo de efectivo y CLI | Flujo indirecto 2025 + conciliación Caja + FEL (F-07); CLI con pruebas automáticas §A.6 (NF-09) | Ejemplos del Manual (comandos CLI) |
| Fase 3 — Razones y análisis | 13 razones + DuPont + semáforo (F-08), horizontal/vertical (T-11, T-12) | **Arranque del F-16 (día 4)** |
| Fase 4 — Pro-forma I | ER/BG pro-forma y RNF ec. 4-1 en dos escenarios (F-12); P-04/P-06 documentados | Sección pro-forma del F-16 |
| Fase 5 — Sensibilidad | Panel ≥ 6 supuestos, 3 escenarios (F-13) y tornado (F-15) | Sección de sensibilidad del F-16 y el ensayo en vivo |
| Fase 6 — GUI | Menú principal (T-14), captura con alerta (F-11), vistas de módulos, ≥ 2 gráficos, panel en vivo; GUI ≡ CLI (NF-07, NF-08) | Demo en vivo y respaldo sin red |

### 2.2 Calendario (día 4 paralelo vs. días 7-8)

> **Supuesto de calendario:** día 1 = lunes 23-nov-2026 → día 4 = jueves 26-nov → día 7 = domingo 29-nov → **día 8 = lunes 30-nov (entrega antes de 18:00)**. Confirmar con el grupo.

| Día | Trabajo de esta fase (paralelo al desarrollo) |
|---|---|
| **Día 4** (jue 26-nov) — *paralelo* | **Arrancar el F-16** en cuanto la fase 3 entregue razones (F-08): esquema de 6 páginas, resumen ejecutivo y tablas de diagnóstico 2024 vs 2025. Redactar el borrador del **T-13** sobre el flujo ya funcional de fases 1-3. |
| Días 5-6 | Completar en el F-16 las secciones de análisis (T-11/T-12), pro-forma (F-12) y sensibilidad (F-13/F-15) a medida que las fases correspondientes terminan. |
| **Día 7** (dom 29-nov) | Terminar T-13 (≤ 3 pp.) y F-16 (≤ 6 pp.). **Día entero de ensayo de sustentación** (ver §6): demo cronometrada, cambios de supuestos en vivo, preguntas P-01..P-07, respaldo sin red. |
| **Día 8** (lun 30-nov) | Re-ensayo exprés por la mañana, pulido final, **empaquetado y entrega antes de las 18:00**. Sustentación (si el grupo es de los primeros 6, ese mismo día; si no, prepararse para el 3-dic — ver P-02 y §9). |

---

## 3. Requisitos cubiertos

| ID | Requisito (fuente) | Qué exige | Dónde se cumple en esta fase |
|---|---|---|---|
| **T-13** | Manual breve de uso (A.7) | Máximo **3 páginas** | §4 de este plan |
| **F-16** | Informe ejecutivo (A.7) | Máximo **6 páginas**: diagnóstico financiero de Altamira y recomendaciones a la gerencia (el banco evalúa renovar la línea de crédito) | §5 de este plan |
| **A.7 — Sustentación** | Entregable de sustentación (A.7) | Máx. 10 min grupo + 7 min preguntas; el profesor elige quién responde; pide **cambiar supuestos en vivo**; **todos** los integrantes deben dominar el aplicativo | §6 de este plan |
| **A.7 — Fechas** | Entrega y sustentación (A.7) | Entrega **lunes 30-nov-2026 antes de 18:00**; primeros 6 grupos sustentan el 30-nov, segundos 6 el "jueves 3 de nov." (interpretado como **3-dic**, confirmar: P-02) | §7.3, §9 |
| **A.7 — Ponderación** | Nota (A.7) | 50 % entregable + 50 % sustentación; **aplicativos idénticos entre grupos = cero** | §8, §9 |
| NF-05 | Datos "en vivo" (A.5) | Cambiar un supuesto → recálculo inmediato de resultados derivados | Demo en vivo (§6.3) |
| NF-08 / NF-09 | CLI y GUI sobre un mismo núcleo; testeabilidad (A.5) | Resultados idénticos entre interfaces; pruebas por CLI | Respaldo de demo (§6.5) |
| A.6 | Criterios de aceptación (A.6) | Valores exactos 2024 y 2025 | Validación previa a la entrega (§8) |

---

## 4. Contenido mínimo del Manual (T-13) — 3 páginas

Regla de oro: **≤ 3 páginas**, pasos numerados, capturas de pantalla pequeñas, cero prosa innecesaria. Escrito para alguien que nunca vio el sistema.

### Página 1 — Puesta en marcha y mapa del sistema
1. **Descripción en 3-4 líneas** del sistema (qué hace: recibe estados 2024 y balanza 2025, produce estados, razones, análisis, pro-forma y sensibilidad; moneda US$, año comercial 360 días, ISR 25 %).
2. **Requisitos y arranque:** cómo instalar/ejecutar (Python + SQLite, sin servidor) y comando de inicio de la **CLI** y de la **GUI** (NF-08).
3. **Menú principal (T-14):** captura de datos → estados financieros → razones → análisis H/V → proyección → sensibilidad → salida/salir. Incluir captura del menú.
4. **Mapa mínimo de módulos** con los IDs de requisito (F-11, F-14, F-05/F-06/F-07, F-08, T-11/T-12, F-12, F-13/F-15).

### Página 2 — Captura, validación y consulta de resultados
1. **Captura de datos y supuestos (F-11):** de dónde salen las cuentas 2024/2025, datos complementarios (acciones 200,000, ventas por producto) y supuestos de proyección; cómo se editan.
2. **Validaciones (T-04, NF-03):** alerta si Activos ≠ Pasivos + Capital; rechazo si la balanza no cuadra (Debe = Haber = 20,116,250). Captura de un ejemplo de alerta.
3. **Cierre contable (F-14):** clasificación de las 50 cuentas y cierre de utilidad neta/dividendos contra utilidades retenidas — qué ve el usuario y cómo verificarlo.
4. **Consulta de estados (F-05, F-06, F-07) y razones (F-08):** dónde se visualizan, semáforo por razón y comentario por categoría; cómo se exportan/observan los gráficos (T-11/T-12, mínimo dos).

### Página 3 — Proyección, sensibilidad y solución de problemas
1. **Pro-forma I (F-12):** cómo elegir escenario plena capacidad vs. capacidad ociosa, dónde se ve el RNF (ec. 4-1) y el ajuste en documentos por pagar.
2. **Sensibilidad (F-13) y tornado (F-15):** cómo cambiar los ≥ 6 supuestos y leer el efecto inmediato en utilidad neta, RNF, efectivo, ROE y razón circulante; los 3 escenarios (pesimista/base/optimista).
3. **Pruebas por CLI (NF-09):** un ejemplo corto de ejecución de pruebas sin GUI.
4. **Solución de problemas:** qué hacer si no cuadra el balance, si falta un dato, o si un resultado se ve desactualizado (recalcular — NF-05). Contacto del equipo.

> **Control de extensión:** al cerrar la redacción, convertir a PDF y verificar **≤ 3 páginas** antes de la entrega (§8).

---

## 5. Contenido mínimo del Informe ejecutivo (F-16) — 6 páginas

**Hilo conductor:** el banco evalúa **renovar la línea de crédito** a Altamira; el informe diagnostica la situación financiera 2024-2025 y recomienda a la gerencia. Todo dato proviene del aplicativo (NF-10: sin cifras digitadas a mano) y de las razones vs. promedio de industria (A.2).

### Página 1 — Resumen ejecutivo y metodología
- Contexto del caso, objetivo (evaluar renovación de la línea de crédito) y **conclusión/ recomendación principal** en 4-6 bullets.
- Metodología: fuentes (estados 2024, balanza 2025), herramienta (aplicativo propio), reglas del enunciado (saldos de fin de año, CxC netas, 360 días, ISR 25 %).

### Página 2 — Diagnóstico: Estado de Resultados 2024 vs 2025
- Tabla comparativa: ventas netas 8,575,000 → 9,311,000; costo de ventas; utilidad bruta 3,002,000 → (2025); UAII 783,000 → 518,000; utilidad neta 458,250 → 208,500; UPA 2.29 → ≈1.04.
- Lectura: crecimiento de ventas con **caída de rentabilidad** (margen neto 5.3 % → 2.2 %, ambos vs. industria 4.5 %).
- Gráfico de apoyo (barras de ventas/utilidad) si cabe.

### Página 3 — Diagnóstico: Balance, liquidez y endeudamiento
- Balance comparativo (total activos 6,985,250 → 7,793,750; capital contable; conciliación de utilidades retenidas).
- Razones de liquidez y endeudamiento vs. industria: razón circulante (1.9×), rápida (1.1×), deudas/activos (50 %), periodo de cobranza (45 d). Tabla con **semáforo** (F-08).
- Comentario por categoría: solvencia corto plazo y presión de deuda.

### Página 4 — Productividad, rentabilidad y análisis vertical/horizontal
- Rotaciones: CxC, inventario, activos fijos, activos totales vs. industria (A.2).
- Rentabilidad: margen, ROA 5.5 %, ROE 11.5 %, cobertura de intereses/cargos fijos; **DuPont** (ROA = margen × rotación; ROE = ROA ÷ (1 − D/A)).
- Variaciones H (2025 vs 2024) y V (% ventas / % activo total) de las partidas clave; incluir **≥ 1 gráfico** del sistema (T-11/T-12).

### Página 5 — Proyección 2026 y sensibilidad
- **Pro-forma I (F-12):** supuestos base (crecimiento ventas 12 %, ISR 25 %, D = 40 %), RNF con ec. 4-1 en plena capacidad vs. capacidad ociosa, financiamiento vía documentos por pagar.
- **Sensibilidad (F-13):** tabla de los 3 escenarios (pesimista/base/optimista) con utilidad neta, margen, RNF, documentos por pagar, ROE, razón circulante y deudas/activos.
- **Tornado (F-15):** variable con mayor impacto en utilidad neta y en RNF (una variable a la vez).

### Página 6 — Recomendaciones a la gerencia y decisión de crédito
- **Recomendación sobre la renovación de la línea de crédito:** renovar / renovar con condiciones / no renovar — con argumentos de las razones clave (cobertura, deuda/activos, tendencia de UAII).
- Medidas correctivas priorizadas (p. ej. control de costo de ventas, reducción del periodo de cobranza, política de dividendos, uso del RNF).
- Riesgos del escenario pesimista y qué métricas vigilar (semáforo).
- Cierre: alineación con P-01..P-07 según confirmación pendiente (§6.4) y límite de **≤ 6 páginas**.

> **Nota de inicio temprano:** se arranca el **día 4** con páginas 1-3 (ya con razones de la fase 3) y se completan las páginas 4-6 a medida que avanzan fases 4-6.

---

## 6. Plan de ensayo de sustentación (día 7 completo)

### 6.1 Asignación de módulos (todos participan)

> Asignar nombres reales del grupo; **nadie se queda sin módulo**. Cada integrante debe poder operar su módulo en la GUI **y** explicarlo.

| Rol | Módulos que cubre (IDs) | Responsabilidad en la demo |
|---|---|---|
| Integrante A — *conductor* | Menú principal (T-14), captura y validación (F-11, T-04, NF-03) | Apertura, ingreso/edición de datos, demostrar alerta de descuadre |
| Integrante B — *contabilidad y estados* | Clasificación/cierre (F-14), estados F-05/F-06/F-07 | Explicar cierre de retenidas y conciliaciones (flujo ↔ caja) |
| Integrante C — *razones y análisis* | 13 razones + DuPont + semáforo (F-08), horizontal/vertical + gráficos (T-11, T-12) | Comparar con industria; señalar los gráficos |
| Integrante D — *proyección y sensibilidad* | Pro-forma I (F-12), sensibilidad (F-13), tornado (F-15) | **Ejecuta el cambio de supuesto en vivo** |
| Integrante E *(si hay 5)* — *respaldo y preguntas* | CLI/NF-09, respaldo sin red (§6.5), preguntas P-01..P-07 | Soporte técnico y segundo usuario de preguntas |

### 6.2 Cronograma de la demo (≤ 10 min)

| Min | Bloque | Contenido |
|---|---|---|
| 0:00–1:00 | Presentación | Objetivo del sistema y del caso (1 min exacto) |
| 1:00–3:00 | Captura y validación | Datos 2024/2025, alerta de cuadre, cierre (F-11, F-14) |
| 3:00–5:00 | Estados y razones | ER, BG, flujo + razones con semáforo vs. industria |
| 5:00–6:30 | Análisis | Horizontal/vertical y gráficos |
| 6:30–8:30 | Pro-forma y sensibilidad | RNF plena/capacidad ociosa; **cambio de supuesto en vivo** |
| 8:30–10:00 | Cierre | Tornado, conclusión de crédito, paso a preguntas |

Ensayar **con cronómetro** al menos 3 veces; si se pasa de 10 min, recortar narración, no funcionalidad.

### 6.3 Escenarios de cambio en vivo (NF-05 — obligatorio practicar)

Cada uno debe poder ejecutar al menos uno y explicar el efecto:

1. **Crecimiento de ventas 12 % → 6 % / 18 %** (pesimista/optimista): efecto en RNF, documentos por pagar, utilidad neta.
2. **Costo de ventas % de ventas** (70 % ↔ 65 %): efecto en margen, ROE y razón circulante.
3. **Periodo de cobranza 60 ↔ 45 días** (P-05): efecto en CxC, efectivo y razón circulante.
4. **Razón de pago de dividendos 50 % ↔ 30 %**: efecto en RNF y retenidas.
5. **Activos fijos que crecen con ventas 100 % ↔ 0 %** (P-06): plena capacidad vs. capacidad ociosa.
6. **Descuadre deliberado** de una cuenta: mostrar la alerta (NF-03) y corregirla en vivo.

Criterio: al cambiar el supuesto, **todos** los resultados derivados se actualizan de inmediato y sin datos obsoletos (NF-05); verificar también que CLI y GUI den **valores idénticos** (NF-08).

### 6.4 Preguntas típicas del profesor (ligadas a P-01..P-07 y a las fases)

| Punto | Pregunta esperada | Respuesta preparada (dueño) |
|---|---|---|
| **P-01** | "Son siete módulos, ¿por qué muestran ocho?" | Asumimos los ocho listados en el enunciado; mostrar el menú (T-14) y trazar cada ítem a su requisito |
| **P-02** | ¿Cuándo sustentan? | Confirmar fecha: interpretación 3-dic para segundos grupos; tener la fecha verificada por escrito |
| **P-03** | ¿Incluyen Pro-forma II (caso Goldman)? | No: el enunciado solo instruye Pro-forma I; fuera de alcance salvo indicación en contrario |
| **P-04** | La rotación de inventario base es 6.5×, ¿por qué dan ≈4.35×? | Distinguir: razón calculada con datos reales (A.6) vs. supuesto de escenario (A.4); explicar interacción con "inventarios varían con ventas" |
| **P-05** | ¿El periodo de cobranza base de 50 días sustituye el % de ventas de las CxC? | Sí en escenarios (coincide con 2025: 1,295,000 / 9,311,000 × 360 ≈ 50 d); mostrar en el panel |
| **P-06** | ¿Qué significa "activos fijos que crecen con las ventas" 100/50/0 %? | Proporción del crecimiento de ventas aplicada a activos fijos netos (100 % = plena capacidad, 0 % = ociosa) |
| **P-07** | ¿Qué "saldo de efectivo" reporta la sensibilidad? | Caja y bancos es espontánea en Pro-forma I; explicitar la definición usada y su trazabilidad al requisito |
| Fases 1-2 | ¿Por qué la balanza llega sin cerrar? ¿Cómo cierran utilidad y dividendos? | F-14: clasificación de 50 cuentas + cierre contra retenidas; validar Debe=Haber=20,116,250 |
| Fase 3 | ¿Por qué la utilidad neta cayó de 458,250 a 208,500 con ventas al alza? | Leer UAII (783k→518k) y costo/gastos; contrastar con industria |
| Fases 4-6 | ¿De dónde salen los gráficos y el tornado? | T-11/T-12 (mín. 2 gráficos) y F-15 (una variable a la vez) |
| Arquitectura | ¿Por qué dos interfaces? ¿Son idénticos los resultados? | NF-07/NF-08/NF-09: un núcleo, CLI y GUI; demostrar prueba por CLI |

**Regla de la sustentación:** el profesor elige quién responde → **cualquier integrante** debe poder responder cualquier fila. Practicar con sorteos aleatorios durante el ensayo.

### 6.5 Respaldo si falla la red / la demo

1. **Todo es local:** el sistema debe correr **sin internet** (SQLite embebido, Python local). Verificarlo: desactivar Wi-Fi y rehacer la demo completa.
2. **Capturas de pantalla impresas/PDF** de cada pantalla clave (menú, estados, razones con semáforo, gráficos, panel de sensibilidad, tornado) como plan B de 60 segundos por bloque.
3. **CLI como respaldo de GUI:** si la GUI falla, ejecutar el mismo flujo por CLI (NF-08/NF-09) con salida en pantalla.
4. **Datos precargados:** tener el dataset de prueba de A.6 ya cargado y **verificado contra la tabla de valores esperados** para no depender de captura en vivo.
5. **Snapshot anterior:** copia de seguridad del archivo `.db` y del aplicativo en dos ubicaciones (USB + máquina de otro integrante).
6. **Informe y manual en PDF** siempre a mano: si el aplicativo no arranca, sustentar con el F-16 y explicar el flujo con el T-13.
7. **Plan de continuación:** si algo falla en vivo, declararlo, pasar al respaldo y continuar el cronograma sin discutir con el profesor.

---

## 7. Tareas paso a paso

### 7.1 Día 4 (paralelo al desarrollo)

1. Confirmar con la fase 3 que existen las **13 razones (F-08)** para 2024 y 2025.
2. Crear el esqueleto del F-16 (6 secciones exactas, §5) y redactar **páginas 1-3** con los valores de A.6.
3. Iniciar el borrador del T-13 recorriendo el flujo ya funcional (menú T-14, captura F-11, estados, razones).
4. Verificar primeras capturas de pantalla para ambos documentos.
5. Registrar dudas abiertas (P-01..P-07) para consultarlas durante el ensayo.

### 7.2 Días 5-6 (cierre documental a medida que avanzan las fases)

1. F-16: añadir página 4 con análisis H/V y gráficos (T-11/T-12) cuando la fase 3 esté lista (gráficos desde fase 6 si aún no hay GUI).
2. F-16: añadir página 5 con pro-forma I y sensibilidad/tornado cuando las fases 4-5 estén listas.
3. F-16: redactar página 6 (recomendaciones de crédito) y revisar coherencia con el semáforo.
4. T-13: completar páginas 2-3 (validaciones, pro-forma, sensibilidad, CLI, solución de problemas).
5. Control de extensión: exportar ambos a PDF, contar páginas (T-13 ≤ 3, F-16 ≤ 6), ajustar tipografía/márgenes.
6. Revisión cruzada: otro integrante lee los documentos buscando errores de cifras vs. A.6.

### 7.3 Día 7 (ensayo completo — día entero)

1. **Mañana:** ensayo 1 de la demo completa con cronómetro (≤ 10 min); identificar cuellos de botella.
2. **Mediodía:** practicar los **6 escenarios de cambio en vivo** (§6.3); cada integrante al menos uno.
3. **Tarde:** **sorteo de preguntas** P-01..P-07 + preguntas de fases (§6.4); todos deben responder sin ayuda.
4. Ensayo 2 y 3 de la demo; ajustar guion y recortar tiempo.
5. **Prueba de respaldo:** apagar red, demostrar capturas/CLI/plan B (§6.5); verificar copias del `.db` y del aplicativo.
6. Ensayo con un integrante "invitado" preguntando al azar (simular al profesor).

### 7.4 Día 8 (lunes 30-nov — entrega)

1. **Mañana:** re-ensayo exprés (10 min) y repaso de cifras clave de A.6.
2. Empaquetar: aplicativo + T-13 (≤ 3 pp.) + F-16 (≤ 6 pp.) + respaldos.
3. **Entrega antes de las 18:00** (A.7) — enviar con margen, verificar recepción.
4. Si el grupo sustenta ese día: llegar con equipo cargado, respaldo en USB y documentos impresos. Si sustenta el 3-dic (P-02): seguir repasando hasta el día de la sustentación.

---

## 8. Validaciones y criterios de aceptación

| # | Criterio | Cómo se verifica |
|---|---|---|
| 1 | T-13 con **≤ 3 páginas** | Contar páginas del PDF final |
| 2 | F-16 con **≤ 6 páginas** | Contar páginas del PDF final |
| 3 | F-16 contiene diagnóstico + razones vs. industria + pro-forma/sensibilidad + recomendaciones de crédito | Revisión contra §5 |
| 4 | Cifras de ambos documentos **coinciden con A.6** (ventas netas 8,575,000 / 9,311,000; utilidad neta 458,250 / 208,500; etc.) | Checklist numérico cruzado |
| 5 | **Todos** los integrantes demuestran el aplicativo en vivo y responden preguntas al azar | Sorteo durante el ensayo (≥ 3 rondas) |
| 6 | Demo cronometrada **≤ 10 min** | 3 ensayos con cronómetro |
| 7 | Cambio de supuesto en vivo funciona con recálculo inmediato (NF-05) | Escenarios §6.3 ejecutados en ensayo |
| 8 | CLI y GUI producen resultados idénticos (NF-08); prueba por CLI ejecutable (NF-09) | Ejecutar misma prueba en ambas interfaces |
| 9 | Valores de aceptación A.6 reproducidos por el aplicativo | Suite de pruebas por CLI antes de la entrega |
| 10 | Respaldo sin red probado | Demo con Wi-Fi desactivado |
| 11 | **Entrega antes de las 18:00 del 30-nov-2026** | Envío con margen + acuse |
| 12 | Aplicativo **no idéntico** a otros grupos | Revisar estructura, textos y capturas propias (§9) |

---

## 9. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| **P-02 — fecha de sustentación incierta** ("jueves 3 de nov." ≈ 3-dic) | Prepararse para el día equivocado | Preguntar al profesor por escrito lo antes posible; planificar el ensayo para estar listos el **30-nov** y mantener el repaso hasta la fecha confirmada |
| **Aplicativos idénticos entre grupos = cero (A.7)** | Pérdida total de la calificación del entregable | Implementación propia (Python), textos propios del T-13/F-16, capturas propias, no copiar manuales ni informes de otros grupos; verificar originalidad de estructura y redacción antes de entregar |
| Un solo integrante domina el app (el profesor elige quién responde) | Mala nota en sustentación | Sorteo de preguntas en cada ensayo; asignación de módulos §6.1 sin huecos |
| La demo se pasa de 10 min | Recorte de tiempo del grupo | Cronómetro en 3 ensayos; guion por bloques §6.2 |
| Falla de red/equipo durante la sustentación | Pérdida del hilo de la demo | Respaldo §6.5 (todo local, capturas, CLI, PDFs) |
| Documentos desactualizados respecto a cambios del sistema | Cifras contradictorias | Redactar F-16 al final de cada fase y revalidar contra A.6 el día 8 |
| Ajustes de último minuto en el sistema revelados por el ensayo | Riesgo de romper lo probado | Solo cambios menores, siempre seguidos de re-ejecutar pruebas A.6 por CLI |
| Dudas P-01..P-07 sin confirmar | Respuestas ambiguas ante el profesor | Llevar la tabla §6.4 con la interpretación por defecto y marcar qué está pendiente de confirmación |

---

## 10. Definición de terminado (DoD)

La fase 7-8 está **terminada** solo si se cumple todo:

- [ ] **T-13** redactado, revisado por ≥ 2 integrantes y con **≤ 3 páginas**.
- [ ] **F-16** completo en sus 6 secciones (§5), con diagnóstico, razones vs. industria, pro-forma/sensibilidad y recomendaciones de crédito, y con **≤ 6 páginas**.
- [ ] Todas las cifras de T-13 y F-16 verificadas contra **A.6** y provenientes del aplicativo (NF-10).
- [ ] **≥ 3 ensayos** de demo con cronómetro ≤ 10 min.
- [ ] Los **6 escenarios de cambio de supuestos en vivo** (§6.3) practicados; NF-05 demostrado.
- [ ] **Todos** los integrantes pasan el sorteo de preguntas (P-01..P-07 + fases) sin ayuda.
- [ ] Respaldo sin red y por CLI probado; copias del aplicativo y `.db` en ≥ 2 ubicaciones.
- [ ] Pruebas A.6 en verde por CLI (NF-09) tras cualquier ajuste menor.
- [ ] Verificación de originalidad frente a otros grupos.
- [ ] **Entrega completa antes de las 18:00 del lunes 30-nov-2026**, con acuse de recepción.
- [ ] Fecha de sustentación confirmada (P-02) y equipo/lista de respaldo listo para ese día.
