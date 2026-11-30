# Prompt de diseño — Aplicativo de Análisis Financiero (Parcial N° 3)

> **Alcance de este prompt:** SOLO diseño visual y de interacción (pantallas, componentes, estados y sistema visual).
> No definas fórmulas, lógica de negocio ni arquitectura: el cálculo ya está especificado en los specs v3.
> Todas las cifras que aparezcan en las pantallas son **resultados calculados** que se muestran como ejemplo con el juego de datos precargado; en el diseño deben verse como datos dinámicos, nunca como texto fijo.

---

## 1. Contexto del producto

Diseña la interfaz de una **herramienta genérica de análisis financiero** para empresas comerciales o industriales (estructura de estados del libro de Saxton).

- Recibe una **balanza de comprobación** con cualquier número de cuentas, los saldos de dos años anteriores y unos datos complementarios.
- Genera automáticamente: estado de resultados, balance general comparativo, flujo de efectivo, 13 razones financieras con Du Pont y semáforo, análisis horizontal/vertical con gráficos e indicadores complementarios.
- Viene **precargada** con la empresa *Industrias Plásticas Altamira, S.A.* (año analizado 2025, comparado con 2024). También debe poder cargar otra empresa (p. ej. *Comercial Ejemplo, S.A.*) sin que el diseño cambie.
- Uso principal: una **sustentación universitaria en vivo** de 10 minutos, proyectada en pantalla, donde el profesor cambia una cuenta y el grupo muestra cómo se recalcula todo.

**Por eso el diseño debe priorizar:** lectura clara en proyector, navegación en un clic, cifras grandes y legibles, y una alerta de descuadre visible que **nunca bloquea** los resultados.

---

## 2. Principios de diseño (obligatorios)

1. **Entradas vs. resultados claramente distintos.** Las celdas/campos editables tienen un estilo propio (p. ej. fondo tenue + borde, ícono de lápiz). Los resultados se ven de solo lectura.
2. **Nada de estados "correctos" fijos.** Cada indicador ✓ / ✗ (cuadre, validaciones, control Du Pont, prueba de validación 2024) se diseña con **sus dos estados**: correcto (verde) e incorrecto (rojo, con la diferencia en US$). Ningún "✓" ni "0 diferencias" puede ser texto estático.
3. **La alerta no bloquea.** Si el balance no cuadra, se muestra un banner rojo persistente con la diferencia, pero todas las pantallas siguen mostrando sus tablas y gráficos completos. Sin modales que obliguen a corregir.
4. **Genérico, no atado a Altamira.** Ningún título, etiqueta ni texto fijo menciona Altamira, resina, garrafones ni años concretos. El nombre de la empresa y los años (t, t−1) vienen de los datos. Las tablas aceptan **N filas** (cuentas y productos); los rubros sin datos ocultan su línea.
5. **Funciona sin internet.** Diseño pensado para un único archivo autocontenido: **sin CDN, sin Google Fonts, sin librerías de íconos externas.** Usa fuentes del sistema (`system-ui`, `Segoe UI`, `Arial`) y íconos en SVG inline o caracteres Unicode.
6. **Diseño propio.** Estilo visual original del grupo (paleta, nombres de pantallas, textos). Evita plantillas genéricas de dashboard reconocibles.
7. **Trazabilidad.** Las cifras clave muestran cómo se obtuvieron: tooltip o desglose expandible con la fórmula en palabras (p. ej. "Utilidad neta ÷ Ventas netas").

---

## 3. Sistema visual

| Elemento | Indicación |
|:--|:--|
| Formato numérico | US$, sin decimales; negativos entre paréntesis: (669,500). Razones y días con 2 decimales; porcentajes con 2 decimales |
| Alineación | Números alineados a la derecha, con fuente de ancho fijo para cifras (tabular-nums) |
| Semáforo | 🟢 verde = igual o mejor que la industria · 🟡 amarillo = hasta 10% peor · 🔴 rojo = más de 10% peor · ⚪ gris = sin referencia o N/D. Acompañar siempre el color con texto o ícono (accesibilidad) |
| Tendencia | Flecha ↑ / ↓ coloreada por **mejora/empeora** (no por subir/bajar) |
| Alertas | Rojo = error bloqueante de cuadre (no bloquea pantallas); amarillo = aviso; verde = correcto |
| Tipografía | Títulos grandes y cifras clave ≥ 28 px para proyector; tablas ≥ 14 px |
| Contraste | Apto para proyector: fondo claro recomendado, contraste alto, sin grises muy suaves en cifras |
| Valores N/D | Texto "N/D" en gris, nunca un error ni una celda vacía |

---

## 4. Estructura global

- **Barra superior fija** en todas las pantallas: nombre de la empresa cargada · año t vs. t−1 · indicador de cuadre (✓ "Balance cuadra" / ✗ "Descuadre de US$ X") · botón **Menú**.
- **Banner de descuadre** (solo cuando aplica): rojo, debajo de la barra, con la diferencia y el texto "Los resultados siguen calculándose".
- Navegación: menú principal + navegación lateral o pestañas con los 7 módulos y la prueba de validación.
- Cada pantalla: título del módulo, breve subtítulo de qué muestra y botón para volver al menú.

---

## 5. Pantallas a diseñar

### 5.0 Menú principal
- Nombre del grupo e integrantes (campos editables), nombre de la empresa cargada.
- **4 tarjetas de resumen del año t:** Ventas netas · Utilidad neta · ROE · Flujo de efectivo libre (con variación vs. t−1 y semáforo cuando aplique).
- **9 accesos:** 1 Captura · 2 Estado de resultados · 3 Balance general · 4 Flujo de efectivo · 5 Razones y Du Pont · 6 Horizontal / vertical · 7 Indicadores complementarios · Prueba de validación t−1 · Antes vs. después.
- Acciones de datos: **Restaurar Altamira** · **Cargar caso de prueba** · **Empresa nueva** · **Fijar línea base**.
- Estado de la prueba de validación t−1 como chip dinámico (✓ 0 diferencias / ✗ N diferencias).

### 5.1 Captura de datos y validación (módulo 1)
- **Datos de la empresa:** nombre, año t (t−1 y t−2 se muestran derivados).
- **Parámetros editables:** tasa de ISR, días del año, acciones en circulación t y t−1, valor nominal, precio de mercado por acción (opcional, vacío con nota "no lo da el caso"), umbral del semáforo.
- **Tabla de cuentas editable (N filas):** cuenta · rubro (lista desplegable) · debe t · haber t · saldo t−1 · saldo t−2. Botones: agregar fila, eliminar fila. Fila sin rubro resaltada en amarillo. Totales de debe y haber al pie.
- **Tabla de productos editable (N filas):** producto · unidades · precio · importe (calculado) + total.
- **Promedios de la industria editables:** 13 valores, cualquiera puede quedar vacío.
- **Cifras publicadas de t−1 (opcional, editables)** para la prueba de validación.
- **Panel de validaciones** VA-1 a VA-9 (fijo a un lado o arriba): cada una con nombre, estado ✓/✗/⚠ y diferencia. Diseñar los tres estados.

### 5.2 Estado de resultados (módulo 2)
- Columnas t y t−1. Ventas brutas − devoluciones = ventas netas; costo de ventas desglosado por cuenta; utilidad bruta; gastos de operación (incluye arrendamientos, depreciación y amortización); **UAII** destacada; partidas debajo de UAII; UAI; ISR; **utilidad neta** destacada; UPA.
- Subtotales con línea superior y peso tipográfico mayor.

### 5.3 Balance general comparativo (módulo 3)
- Columnas t, t−1 y variación. Activo circulante (CxC presentadas netas de estimación), activos fijos netos, otros activos; pasivo circulante, pasivo a largo plazo, capital.
- Bloque **conciliación de utilidades retenidas:** saldo inicial + utilidad neta − dividendos = saldo final.
- Control visible: Activos = Pasivos + Capital (✓ / ✗ con diferencia).

### 5.4 Flujo de efectivo indirecto (módulo 4)
- Tres secciones: operación · inversión · financiamiento, con **todas** las partidas que suman (incluir filas para bajas de activos, inversiones a largo plazo, capital social y otros pasivos LP; ocultarlas solo si valen 0).
- Flujo neto y **conciliación con Caja y bancos** (inicial + flujo neto = final, ✓/✗ con diferencia).
- Tarjeta de **flujo de efectivo libre** con su desglose (operación − compra de activos fijos − dividendos pagados).
- Columnas t y t−1.

### 5.5 Razones financieras y Du Pont (módulo 5)
- Tabla de 13 razones agrupadas en 4 categorías (Rentabilidad · Utilización de activos · Liquidez · Utilización de deudas): razón · fórmula (tooltip) · t−1 · t · industria · semáforo t−1 · semáforo t · tendencia.
- Contador por color (p. ej. "10 rojos · 3 amarillos · 0 verdes") calculado.
- Dato informativo de la razón rápida alternativa (sin pagos anticipados).
- **Cuadro Du Pont visual** para ambos años: Margen × Rotación de activos = ROA ÷ (1 − Deudas/Activos) = ROE, como diagrama de cajas conectadas. Control "ROE Du Pont = ROE directo" con dos estados.
- **Comentario por categoría:** tarjeta con el texto automático (dinámico) + cuadro de texto libre editable para la lectura del grupo.

### 5.6 Análisis horizontal y vertical + gráficos (módulo 6)
- Pestañas o selector: **Estado de resultados / Balance general**.
- Horizontal: variación absoluta y % por cuenta y subtotal; resaltar variaciones > ±10%.
- Vertical: % t−1, % t y diferencia en puntos; en el balance, el total del activo y del pasivo + capital muestran 100.00%.
- **4 gráficos** (mínimo 2): estructura del ER (barras apiladas al 100%) · estructura del balance (barras apiladas) · razones t−1 / t / industria (barras agrupadas) · top 10 variaciones % (barras horizontales). Diseñados en SVG/canvas propio, sin librerías externas.

### 5.7 Indicadores complementarios (módulo 7)
Siete tarjetas (a–g), cada una con el resultado principal grande y su desglose:
- **a.** Escudo fiscal de la depreciación y amortización.
- **b.** Gastos de intereses y arrendamientos antes y después de impuestos.
- **c.** Valor en libros por acción, UPA, DPA y P/U (P/U muestra "Ingrese precio de mercado" si está vacío).
- **d.** Conciliación de ventas por producto vs. ventas brutas (tabla N productos + ✓/⚠).
- **e.** Utilidad neta vs. flujo de operación (gráfico puente / waterfall de la diferencia).
- **f.** Du Pont descompuesto: efecto margen, efecto rotación, efecto endeudamiento (barras de contribución en puntos porcentuales) + nota del orden del método.
- **g.** Costo de la política de crédito (efectivo inmovilizado en CxC).

### 5.8 Prueba de validación t−1
- Tabla: concepto · calculado · publicado · diferencia · estado (✓/✗). Diseñar fila correcta e incorrecta.
- Resumen dinámico arriba: "N de N coinciden".

### 5.9 Antes vs. después (cambios en vivo)
- Pensada para proyectar justo después de que el profesor cambie una cuenta.
- Tabla: 13 razones + utilidad neta + flujo de operación + flujo libre · línea base · actual · cambio · flecha ↑/↓ (coloreada por mejora/empeora).
- Botón **Fijar línea base** y fecha/hora en que se fijó; resaltar solo las filas que cambiaron.
- **No** incluir ninguna pantalla para registrar la predicción del grupo (se dice en voz alta).

---

## 6. Estados que deben aparecer en el diseño

1. **Normal:** todo cuadra, validaciones en verde.
2. **Descuadre:** banner rojo + indicador ✗ en la barra superior, con todas las pantallas mostrando resultados.
3. **Cuenta sin rubro:** fila resaltada + validación VA-7 con el nombre de la cuenta.
4. **Dato faltante:** promedio de industria vacío → semáforo gris; denominador 0 → "N/D"; precio de mercado vacío → mensaje en P/U.
5. **Otra empresa cargada:** misma interfaz con otro nombre, otro número de cuentas y productos.

---

## 7. Fuera del alcance del diseño (no diseñar)

- Inicio de sesión, usuarios, roles o permisos.
- Libro diario, mayor, cuentas T, periodos o cierres.
- VAN, TIR, interés simple/compuesto, proyecciones o escenarios.
- Respaldos, exportaciones múltiples o configuración de base de datos.
- Pantalla para registrar predicciones.

---

## 8. Entregable esperado del diseño

- Las 10 pantallas anteriores (menú + 7 módulos + prueba de validación t−1 + antes vs. después), en escritorio 1366×768 y 1920×1080 (proyector).
- Los estados de la sección 6.
- Un archivo HTML autocontenido (estilos, íconos y gráficos inline), sin dependencias de internet.
