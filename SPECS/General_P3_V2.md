**UNIVERSIDAD TECNOLÓGICA DE PANAMÁ**  
**FACULTAD DE INGENIERÍA EN SISTEMAS COMPUTACIONALES**  
**LICENCIATURA EN GESTIÓN Y DESARROLLO DE SOFTWARE**  
**EXAMEN PARCIAL N° 3 - CASO INDUSTRIAS PLÁSTICAS ALTAMIRA, S.A.**  
**8402 - ADMINISTRACIÓN FINANCIERA**

---

### Datos generales

El tercer parcial consiste en desarrollar un aplicativo (Excel con macros/VBA, Access, Python, web u otra solución informática) que procese los estados financieros de Industrias Plásticas Altamira, S.A. y produzca todos los análisis de los capítulos 2 y 3 del libro de texto.

| Elemento | Detalle |
| :--- | :--- |
| **Modalidad** | Grupos de 3 a 4 estudiantes |
| **Ponderación** | 50% entregable (aplicativo + informe) y 50% sustentación oral |
| **Moneda** | Dólares estadounidenses (US\$) |
| **Fecha de Entrega de documentación** | Lunes 30 de noviembre de 2026 antes de las 18:00 horas (todos los grupos) |
| **Fecha de sustentación** | Primeros 6 grupos - Lunes 30 de noviembre de 2026 |
| | Segundos 6 grupos - Jueves 3 de noviembre de 2026 |

---

### INSTRUCCIONES DEL DESARROLLO

El aplicativo debe recibir como datos de entrada las 50 cuentas de 2025 y los estados de 2024, y generar automáticamente (con fórmulas, macros o código, nunca con valores digitados a mano) los siete módulos siguientes.

1. **Módulo de captura de datos.** Pantalla o formulario donde se ingresan las cuentas de 2024 y 2025 y los datos complementarios. Debe validar que el balance cuadre ($\text{Activos} = \text{Pasivos} + \text{Capital}$) y mostrar una alerta si no cuadra.
2. **Estado de resultados 2025 (cap. 2).** Ventas netas, costo de ventas, utilidad bruta, gastos de operación, utilidad de operación (UAII), utilidad antes de impuestos, ISR (25%) y utilidad neta. Incluir utilidad por acción.
3. **Balance general 2025 (cap. 2).** Activos circulantes, activos fijos netos, otros activos, pasivos circulantes, pasivos a largo plazo y capital contable, en forma comparativa con 2024. Conciliar utilidades retenidas: $\text{saldo } 2024 + \text{utilidad neta } 2025 - \text{dividendos declarados} = \text{saldo } 2025$.
4. **Estado de flujo de efectivo 2025 (cap. 2), método indirecto:** actividades de operación, inversión y financiamiento. Debe conciliar con el cambio en Caja y bancos. Calcular además el flujo de efectivo libre.
5. **Análisis de las 13 razones financieras (cap. 3)** para 2024 y 2025, comparadas con el promedio de la industria. Incluir el sistema Du Pont ($\text{ROA} = \text{margen} \times \text{rotación de activos}$; $\text{ROE} = \text{ROA} \div (1 - \text{deudas/activos})$), un semáforo o indicador visual por razón y un comentario de interpretación por categoría.
6. **Análisis horizontal y vertical.** Horizontal: variación absoluta y porcentual 2025 vs. 2024 de cada cuenta. Vertical: cada partida del estado de resultados como % de ventas netas y cada partida del balance como % del activo total, para ambos años. Al menos dos gráficos.
7. **Indicadores complementarios (caps. 2 y 3).** Una hoja o pantalla que calcule automáticamente:
   * **a. Escudo fiscal de la depreciación:** impuesto ahorrado en 2025 por la depreciación y la amortización ($\text{gasto no en efectivo} \times 25\%$), y la utilidad neta y el flujo de operación que habría sin esos gastos.
   * **b. Costo de los gastos después de impuestos:** gastos por intereses y arrendamientos de 2025 antes y después del ISR.
   * **c. Valor en libros por acción y relación precio-utilidad ($\text{P/U}$):** valor en libros por acción para 2024 y 2025, comparado con la utilidad y el dividendo por acción.
   * **d. Conciliación de ventas por producto:** verificar que $\text{garrafones} \times \text{precio} + \text{cubetas} \times \text{precio} = \text{ventas brutas de la balanza}$ y mostrar la participación de cada producto en las ventas.
   * **e. Utilidad neta vs. flujo de operación:** diferencia entre ambos en 2024 y 2025, identificando las tres partidas de capital de trabajo que más la explican.
   * **f. Du Pont descompuesto:** qué parte de la variación del ROE entre 2024 y 2025 se debe al margen de utilidad, a la rotación de activos y al cambio en el endeudamiento.
   * **g. Costo de la política de crédito:** efectivo adicional inmovilizado en cuentas por cobrar porque el periodo promedio de cobranza de 2025 supera el de la industria: $(\text{PPC real} - 45\text{ días}) \times \text{ventas diarias}$.

---

### ENTREGABLES

* El archivo del aplicativo funcionando, con una hoja o pantalla de menú principal y su respectiva sustentación de máximo 10 minutos por grupo. Habrá un espacio de máximo 7 minutos para preguntas y respuestas.
* Manual breve de uso (máximo 3 páginas).
* Informe ejecutivo (máximo 6 páginas) con el diagnóstico financiero de Altamira, recomendaciones a la gerencia y las respuestas a las preguntas de análisis de la sección 4.

---

### REGLAS

* Todos los integrantes deben dominar el aplicativo: en la sustentación el profesor elegirá quién responde cada pregunta y pedirá cambiar datos de entrada en vivo.
* Los resultados deben coincidir con los estados de 2024 entregados (prueba de validación del aplicativo).
* En la sustentación el profesor podrá modificar una cuenta de la balanza (por ejemplo, cuentas por cobrar o gastos por intereses); el grupo debe explicar qué razones cambian, en qué dirección y por qué, antes de mostrar el resultado del aplicativo.
* Aplicativos idénticos entre grupos se calificarán con cero.

---

### EL CASO: Industrias Plásticas Altamira, S.A.

Altamira es una empresa ficticia, similar a Saxton Company (tabla 3-1 del libro), que fabrica y vende a crédito dos productos de plástico en Panamá: garrafones de 5 galones y cubetas industriales. Todas sus ventas son a crédito.

En 2024 la empresa tuvo un año sólido. En 2025 aumentó sus ventas, pero subió el precio de la resina, compró maquinaria nueva con préstamos y relajó su política de crédito. El banco pide a la gerencia un diagnóstico financiero de 2025 antes de renovar su línea de crédito. Ustedes son el equipo de finanzas que debe construir la herramienta y presentar las conclusiones.

* **Acciones comunes en circulación:** 200,000 (valor nominal US\$5.00).
* **Tasa del impuesto sobre la renta:** 25%.
* **Año comercial:** 360 días (para el periodo promedio de cobranza).

---

### 1. ESTADOS FINANCIEROS 2024

Estos estados sirven como año base: el aplicativo debe reproducirlos exactamente a partir de sus cuentas. Cifras en US\$.

#### 1.1. Estado de resultados del 1 de enero al 31 de diciembre de 2024

| Concepto | US\$ |
| :--- | ---: |
| Ventas brutas (todas a crédito) | 8,750,000 |
| (-) Devoluciones y descuentos sobre ventas | (175,000) |
| **Ventas netas** | **8,575,000** |
| Costo de materiales | 3,430,000 |
| Mano de obra directa | 1,286,000 |
| Costos indirectos de fabricación | 857,000 |
| **Costo de ventas** | **5,573,000** |
| **Utilidad bruta** | **3,002,000** |
| Sueldos administrativos | 520,000 |
| Sueldos y comisiones de ventas | 430,000 |
| Publicidad y mercadeo | 172,000 |
| Arrendamientos (cargo fijo) | 144,000 |
| Servicios públicos | 118,000 |
| Seguros | 64,000 |
| Mantenimiento | 86,000 |
| Honorarios profesionales | 52,000 |
| Fletes y distribución | 215,000 |
| Otros gastos generales | 48,000 |
| Depreciación | 330,000 |
| Amortización de intangibles | 40,000 |
| **Total gastos de operación** | **2,219,000** |
| **Utilidad de operación (UAII)** | **783,000** |
| (+) Ingresos financieros | 18,000 |
| (-) Gastos por intereses | (165,000) |
| (-) Pérdidas extraordinarias | (25,000) |
| **Utilidad antes de impuestos** | **611,000** |
| Impuesto sobre la renta (25%) | 152,750 |
| **Utilidad neta** | **458,250** |

*Dividendos declarados en 2024: US\$183,000. Utilidad por acción 2024: US\$2.29.*

#### 1.2. Balance general al 31 de diciembre de 2024 (comparativo con 2023)

| Cuenta | 2024 (US\$) | 2023 (US\$) |
| :--- | ---: | ---: |
| **Activos circulantes** | | |
| Caja y bancos | 437,250 | 310,000 |
| Valores negociables | 120,000 | 150,000 |
| Cuentas por cobrar comerciales | 1,060,000 | 980,000 |
| (-) Estimación para cuentas incobrables | (32,000) | (29,000) |
| Inventario de materia prima | 445,000 | 410,000 |
| Inventario de productos en proceso | 150,000 | 140,000 |
| Inventario de productos terminados | 560,000 | 520,000 |
| Gastos pagados por anticipado | 65,000 | 60,000 |
| **Total activos circulantes** | **2,805,250** | **2,541,000** |
| **Activos fijos** | | |
| Terrenos | 650,000 | 650,000 |
| Edificios | 1,800,000 | 1,800,000 |
| Maquinaria y equipo | 2,850,000 | 2,600,000 |
| Equipo de transporte | 480,000 | 420,000 |
| Mobiliario y equipo de oficina | 230,000 | 210,000 |
| (-) Depreciación acumulada | (2,280,000) | (1,950,000) |
| **Activos fijos netos** | **3,730,000** | **3,730,000** |
| **Otros activos** | | |
| Activos intangibles (software y licencias) | 350,000 | 320,000 |
| (-) Amortización acumulada | (150,000) | (110,000) |
| Inversiones a largo plazo | 250,000 | 250,000 |
| **Total activos** | **6,985,250** | **6,731,000** |
| **Pasivos circulantes** | | |
| Cuentas por pagar a proveedores | 655,000 | 610,000 |
| Documentos por pagar (préstamo bancario a corto plazo) | 350,000 | 300,000 |
| Gastos acumulados por pagar | 198,000 | 185,000 |
| Impuesto sobre la renta por pagar | 110,000 | 95,000 |
| Porción corriente de la deuda a largo plazo | 200,000 | 200,000 |
| Dividendos por pagar | 46,000 | 40,000 |
| **Total pasivos circulantes** | **1,559,000** | **1,430,000** |
| **Pasivos a largo plazo** | | |
| Préstamo bancario a largo plazo | 1,250,000 | 1,400,000 |
| Bonos por pagar | 800,000 | 800,000 |
| **Total pasivos** | **3,609,000** | **3,630,000** |
| **Capital contable** | | |
| Capital común (200,000 acciones, VN US\$5) | 1,000,000 | 1,000,000 |
| Capital pagado en exceso del valor nominal | 400,000 | 400,000 |
| Utilidades retenidas | 1,976,250 | 1,701,000 |
| **Total capital contable** | **3,376,250** | **3,101,000** |
| **Total pasivos y capital contable** | **6,985,250** | **6,731,000** |

*Se incluye 2023 solo para que puedan verificar el flujo de efectivo de 2024.*

#### 1.3. Estado de flujo de efectivo 2024 (método indirecto)

| Concepto | US\$ |
| :--- | ---: |
| **Actividades de operación** | |
| Utilidad neta | 458,250 |
| (+) Depreciación | 330,000 |
| (+) Amortización de intangibles | 40,000 |
| Aumento en cuentas por cobrar (neto de estimación) | (77,000) |
| Aumento en inventarios | (85,000) |
| Aumento en gastos pagados por anticipado | (5,000) |
| Aumento en cuentas por pagar | 45,000 |
| Aumento en gastos acumulados por pagar | 13,000 |
| Aumento en ISR por pagar | 15,000 |
| **Flujo neto de operación** | **734,250** |
| **Actividades de inversión** | |
| Compra de activos fijos | (330,000) |
| Compra de activos intangibles | (30,000) |
| Venta de valores negociables | 30,000 |
| **Flujo neto de inversión** | **(330,000)** |
| **Actividades de financiamiento** | |
| Aumento en documentos por pagar | 50,000 |
| Pago de préstamo bancario a largo plazo | (150,000) |
| Dividendos pagados | (177,000) |
| **Flujo neto de financiamiento** | **(277,000)** |
| **Aumento neto en caja y bancos** | **127,250** |
| Caja y bancos al inicio (2023) | 310,000 |
| Caja y bancos al final (2024) | 437,250 |

*Flujo de efectivo libre 2024 = flujo de operación - compra de activos fijos - dividendos pagados = 227,250.*

---

### 2. BALANZA DE COMPROBACIÓN AL 31 DE DICIEMBRE DE 2025 (50 CUENTAS)

Con estas 50 cuentas deben construir el estado de resultados, el balance general y el flujo de efectivo de 2025. Están en orden alfabético y antes del cierre: el aplicativo debe clasificar cada cuenta y cerrar la utilidad neta y los dividendos contra utilidades retenidas.

| N.º | Cuenta | Debe (US\$) | Haber (US\$) |
| :---: | :--- | ---: | ---: |
| 1 | Activos intangibles (software y licencias) | 410,000 | |
| 2 | Amortización acumulada de intangibles | | 194,000 |
| 3 | Arrendamientos | 156,000 | |
| 4 | Bonos por pagar | | 800,000 |
| 5 | Caja y bancos | 337,750 | |
| 6 | Capital común | | 1,000,000 |
| 7 | Capital pagado en exceso del valor nominal | | 400,000 |
| 8 | Costo de materiales | 3,910,000 | |
| 9 | Costos indirectos de fabricación | 946,000 | |
| 10 | Cuentas por cobrar comerciales | 1,335,000 | |
| 11 | Cuentas por pagar a proveedores | | 780,000 |
| 12 | Depreciación acumulada | | 2,662,000 |
| 13 | Devoluciones y descuentos sobre ventas | 229,000 | |
| 14 | Dividendos decretados | 83,000 | |
| 15 | Dividendos por pagar | | 40,000 |
| 16 | Documentos por pagar (préstamo bancario a corto plazo) | | 520,000 |
| 17 | Edificios | 1,800,000 | |
| 18 | Equipo de transporte | 600,000 | |
| 19 | Estimación para cuentas incobrables | | 40,000 |
| 20 | Fletes y distribución | 248,000 | |
| 21 | Gasto por amortización de intangibles | 44,000 | |
| 22 | Gasto por depreciación | 382,000 | |
| 23 | Gastos acumulados por pagar | | 214,000 |
| 24 | Gastos pagados por anticipado | 72,000 | |
| 25 | Gastos por intereses | 214,000 | |
| 26 | Honorarios profesionales | 61,000 | |
| 27 | Impuesto sobre la renta del periodo | 69,500 | |
| 28 | Impuesto sobre la renta por pagar | | 88,000 |
| 29 | Ingresos financieros | | 12,000 |
| 30 | Inventario de materia prima | 540,000 | |
| 31 | Inventario de productos en proceso | 165,000 | |
| 32 | Inventario de productos terminados | 735,000 | |
| 33 | Inversiones a largo plazo | 250,000 | |
| 34 | Mano de obra directa | 1,415,000 | |
| 35 | Mantenimiento | 104,000 | |
| 36 | Maquinaria y equipo | 3,480,000 | |
| 37 | Mobiliario y equipo de oficina | 255,000 | |
| 38 | Otros gastos generales | 57,000 | |
| 39 | Pérdidas extraordinarias | 38,000 | |
| 40 | Porción corriente de la deuda a largo plazo | | 250,000 |
| 41 | Préstamo bancario a largo plazo | | 1,600,000 |
| 42 | Publicidad y mercadeo | 215,000 | |
| 43 | Seguros | 70,000 | |
| 44 | Servicios públicos | 131,000 | |
| 45 | Sueldos administrativos | 566,000 | |
| 46 | Sueldos y comisiones de ventas | 488,000 | |
| 47 | Terrenos | 650,000 | |
| 48 | Utilidades retenidas (saldo al 1 de enero de 2025, antes del cierre) | | 1,976,250 |
| 49 | Valores negociables | 60,000 | |
| 50 | Ventas brutas | | 9,540,000 |
| | **Totales** | **20,116,250** | **20,116,250** |

#### 2.1. Datos Complementarios 2025

* No hubo ventas ni bajas de activos fijos ni de intangibles en 2025: el aumento en el costo de esos activos equivale a las compras del año.
* La variación de valores negociables e inversiones a largo plazo se clasifica en actividades de inversión; Caja y bancos es el único renglón de efectivo.
* Los arrendamientos son el único cargo fijo distinto de los intereses (para la razón de cobertura de cargos fijos). La UAII es la utilidad de operación, como en Saxton.
* **Ventas 2025 por producto:** 1,160,000 garrafones a US\$4.50 y 480,000 cubetas a US\$9.00.
* **Acciones en circulación:** 200,000 (sin cambios).

---

### 3. PROMEDIOS DE LA INDUSTRIA (PARA COMPARAR LAS 13 RAZONES)

| Razón | Promedio de la industria |
| :--- | ---: |
| 1. Margen de utilidad | 4.5% |
| 2. Rendimiento sobre los activos (ROA) | 5.5% |
| 3. Rendimiento sobre el capital contable (ROE) | 11.5% |
| 4. Rotación de las cuentas por cobrar | 8.0 veces |
| 5. Periodo promedio de cobranza | 45 días |
| 6. Rotación del inventario | 7.0 veces |
| 7. Rotación de los activos fijos | 2.4 veces |
| 8. Rotación de los activos totales | 1.25 veces |
| 9. Razón circulante | 1.9 veces |
| 10. Razón rápida | 1.1 veces |
| 11. Deudas a activos totales | 50% |
| 12. Rotación del interés ganado | 4.5 veces |
| 13. Cobertura de los cargos fijos | 3.0 veces |

*Usen las fórmulas del capítulo 3 con saldos de fin de año, ventas netas como numerador de las rotaciones y cuentas por cobrar netas de estimación.*

---

### 4. PREGUNTAS DE ANÁLISIS

El informe ejecutivo debe responder las siguientes preguntas con base en los resultados del aplicativo. El profesor podrá seleccionar cualquiera de ellas para la ronda de preguntas de la sustentación.

#### 4.1. Capítulo 2: Repaso de contabilidad

1. En 2025 la empresa compró maquinaria con préstamos. ¿En qué sección del estado de flujo de efectivo aparece cada movimiento? ¿Qué indica el flujo de efectivo libre de 2025 sobre la capacidad de Altamira para pagar dividendos sin endeudarse más?
2. El balance general presenta los activos fijos a costo histórico menos depreciación. ¿Por qué el valor en libros de los terrenos y edificios puede ser muy distinto de su valor de mercado? ¿Qué limitación del balance revela esto ante el banco?
3. Comparen la utilidad neta con el flujo neto de operación de 2025. ¿Por qué una empresa puede reportar utilidades y aun así tener menos efectivo? ¿Qué decisión de la gerencia explica la mayor parte de la diferencia?

#### 4.2. Capítulo 3: Análisis financiero

4. Clasifiquen las 13 razones en las cuatro categorías del libro (rentabilidad, utilización de activos, liquidez y utilización de deudas). ¿Qué categoría empeoró más entre 2024 y 2025 y cuál es su causa raíz según el caso?
5. Calidad de las utilidades: considerando las pérdidas extraordinarias, el aumento de las cuentas por cobrar y la relajación de la política de crédito, ¿la utilidad de 2025 es de alta o baja calidad? Justifiquen con al menos dos razones financieras.
6. Las razones de cobertura (rotación del interés ganado y cobertura de los cargos fijos) se comparan con el promedio de la industria. Si ustedes fueran el banco, ¿renovarían la línea de crédito? ¿Con qué condiciones?
7. Con los resultados del sistema Du Pont, expliquen si la variación del ROE entre 2024 y 2025 se debe principalmente a la operación (margen y rotación) o al financiamiento (endeudamiento), y qué recomendarían a la gerencia para revertirla.