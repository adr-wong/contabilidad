# Fase 6 — GUI (días 6–7)

> **Fuente autoritativa:** `New/requisitos.md` (Parcial 3 — Caso Industrias Plásticas Altamira, S.A.).
> **Contexto:** sistema en **Python 3** con persistencia **SQLite** (el diseño viejo `planteamiento/diseno-c--v2.md` es solo referencia; el sistema ya no es C). Las fases 1–5 entregan el **núcleo Python completo** (estados, flujo, razones, pro-forma, sensibilidad) más una **CLI con pruebas automáticas**. Esta fase agrega **solo** la interfaz gráfica; la GUI **únicamente llama al núcleo** (NF-07) y, si surge lógica nueva, esa lógica se implementa **en el núcleo**, nunca en la GUI.

---

## 1. Objetivo

Construir la interfaz gráfica del aplicativo que cubre los entregables y requisitos de interfaz del examen:

- **Menú principal** funcional (T-14) desde el cual se navega a todos los módulos.
- **Captura de datos con alerta de descuadre** (F-11, T-04, NF-03): un balance que no cuadra (Activos ≠ Pasivos + Capital) se rechaza/alerta antes de generar estados.
- **Vista de cada módulo**: estados financieros 2024/2025, flujo de efectivo, razones, análisis horizontal/vertical, pro-forma I y sensibilidad.
- **Mínimo dos gráficos** (T-11/T-12) más los gráficos exigidos por F-13 (escenarios) y F-15 (tornado).
- **Panel de sensibilidad con controles en vivo** (NF-05, F-13): cambiar un supuesto recalcula de inmediato; **tornado** de impacto por variable (F-15).
- **Resultados idénticos a la CLI** (NF-08): ambas interfaces consumen la misma API del núcleo.

La GUI es presentación pura: traduce acciones del usuario en llamadas al núcleo y muestra sus resultados (NF-07).

---

## 2. Dependencias (fases 1–5) y gate

La fase 6 depende de que las fases 1–5 hayan entregado el núcleo Python y la CLI con pruebas:

| # | Dependencia (entregada en fases 1–5) | Uso en la GUI |
|---|---|---|
| D1 | API del núcleo para **estados financieros** (balance comparativo F-05, resultados F-06, flujo F-07) | Pantallas de visualización de estados |
| D2 | API de **razones financieras** (13 razones + DuPont + semáforo, F-08) | Pantalla de razones |
| D3 | API de **análisis horizontal y vertical** (T-11/T-12) | Tablas y series para gráficos |
| D4 | API de **pro-forma I** con RNF en plena capacidad y capacidad ociosa (F-12) | Pantalla de proyección |
| D5 | API de **sensibilidad/escenarios** (≥6 supuestos, 3 escenarios, F-13) e impacto por variable (F-15) | Panel en vivo, tabla de escenarios, tornado |
| D6 | **Validación de cuadre** del núcleo (A = P + C, Debe = Haber; T-04, NF-03) | Alerta y bloqueo en la captura |
| D7 | **Captura/almacenamiento** de cuentas 2024/2025, datos complementarios y supuestos (F-11) sobre **SQLite** | Formulario de entrada y persistencia |
| D8 | **CLI con pruebas automáticas** sobre el mismo núcleo (NF-09) | Verificación GUI = CLI (NF-08) |

**Gate de entrada (no se empieza la GUI sin esto):**

1. Pruebas automáticas del núcleo **verdes** ejecutadas por CLI.
2. Los valores esperados de **§A.6 de `requisitos.md`** se reproducen exactamente por CLI.
3. La API del núcleo está **estabilizada** y con entradas/salidas serializables (JSON, NF-09).
4. El núcleo **no importa** módulos de interfaz (NF-07) y la validación de cuadre (D6) está disponible como operación del núcleo.

---

## 3. Requisitos cubiertos

| ID | Requisito (según `requisitos.md`) | Cobertura en esta fase |
|---|---|---|
| **T-14** | Menú principal del aplicativo funcionando (§A.7) | Ventana raíz con menú/botones que navegan a todas las pantallas |
| **F-11** | Captura de datos y supuestos: cuentas 2024/2025, datos complementarios, supuestos editables; valida que el balance cuadre y muestra alerta si no (§A.1) | Formulario de captura; validación delegada al núcleo; alerta visible en pantalla |
| **T-04** | Validación de cuadre: entrada que no cuadre se rechaza/alerta antes de generar estados (§A.5) | Botón de validar/guardar invoca la validación del núcleo; sin cuadre no se habilitan las vistas de estados |
| **NF-03** | Detección **visible** de descuadres (A ≠ P + C, ΣDebe ≠ ΣHaber, etc.) (§A.5) | Indicador de cuadre permanente en la barra de estado + diálogo de alerta al fallar |
| **NF-05** | Datos "en vivo": al cambiar un dato o supuesto, todo lo derivado se recalcula sin información obsoleta (§A.5) | Callbacks de controles → llamada inmediata al núcleo → refresco de KPIs y gráficos; la GUI no cachea resultados |
| **NF-07** | Separación núcleo/interfaz: la interfaz solo interactúa; ninguna regla de negocio vive en la GUI (§A.5) | La GUI solo llama a la API del núcleo; cualquier lógica nueva exigida por la GUI se implementa en el núcleo |
| **NF-08** | CLI y GUI sobre un mismo núcleo, con **resultados idénticos** (§A.5) | Misma API para ambas interfaces; prueba de aceptación comparando salidas GUI vs CLI |
| **T-11 / T-12** | Análisis horizontal y vertical + **mínimo dos gráficos** (§A.1) | Pantalla con tablas de variación/composición y **2 gráficos** (ver §5.4) |
| **F-13** | Panel con al menos 6 supuestos editables (los 7 de §A.4), efecto inmediato en UN, RNF, efectivo, ROE y razón circulante; 3 escenarios en tabla y gráfico (§A.1) | Panel con 7 controles en vivo + tabla y gráfico de escenarios pesimista/base/optimista |
| **F-15** | Impacto por variable (**tornado**) en utilidad neta y RNF, una variable a la vez (§A.1) | Gráfico de tornado en la pantalla de sensibilidad |
| F-05, F-06, F-07, F-08, F-12 | Vistas de estados, razones y pro-forma (§A.1) | Pantallas de solo lectura que presentan los resultados calculados por el núcleo |

---

## 4. Selección de toolkit

**Elección: `tkinter` + `tkinter.ttk` (stdlib de Python 3), con `sqlite3` (stdlib) para la persistencia ya decidida.**

Justificación:

- **Sin dependencias pesadas:** Tkinter viene con CPython; no requiere paquetes de terceros. Cumple la restricción de esta fase (nada de PyQt/PySide/Kivy/matplotlib obligatorios).
- **Cubre todas las necesidades de la fase:** `ttk.Treeview` para tablas de estados/razones (50 cuentas, 13 razones), `ttk.Scale`/`Combobox` para los controles en vivo de sensibilidad, `canvas` para los gráficos, `messagebox` para la alerta de descuadre (F-11/T-04/NF-03).
- **Gráficos sin librería extra:** dibujo directo sobre `Canvas` (barras, tornado). `T-11/T-12` acepta "SVG u otro formato"; el render en pantalla es un formato válido y evita incrustar SVG en Tkinter (lo que exigiría `cairosvg` u otro peso extra).
- **Descartadas:** PyQt/PySide (instalación pesada, asuntos de licencia/versión), Kivy (pesado y orientado a táctil), Flask/navegador (más piezas móviles: servidor, puertos, sin ventaja para una app de escritorio de una sola empresa), matplotlib (dependencia grande; el dibujo en `Canvas` basta para barras y tornado).
- **Cohesión con el núcleo:** la GUI y la CLI comparten el mismo paquete de núcleo Python; la GUI importa solo la API pública del núcleo (NF-07).

---

## 5. Diseño

### 5.1 Mapa de pantallas / menú (T-14)

```
Ventana raíz (Tk, ttk)
├── Barra de menú / botones del menú principal (T-14)
│   ├── 1. Captura de datos (F-11)
│   ├── 2. Estados financieros
│   │   ├── 2.1 Balance general comparativo 2024 / 2025 (F-05)
│   │   ├── 2.2 Estado de resultados 2024 / 2025 (F-06)
│   │   └── 2.3 Flujo de efectivo 2025 (F-07)
│   ├── 3. Razones financieras (F-08) — 13 razones, semáforo vs. industria, DuPont
│   ├── 4. Análisis horizontal y vertical (T-11 / T-12) — tablas + 2 gráficos
│   ├── 5. Pro-forma I 2026 (F-12) — plena capacidad / capacidad ociosa
│   ├── 6. Sensibilidad (F-13 / F-15) — panel en vivo + escenarios + tornado
│   └── 7. Salir
├── Contenido: un frame por pantalla (solo una visible a la vez)
└── Barra de estado permanente: indicador global de cuadre (NF-03)
```

Todas las pantallas son de **solo lectura** salvo la captura y el panel de sensibilidad. El indicador de cuadre (verde/descuadrado) está visible desde cualquier pantalla (NF-03).

### 5.2 Flujo de captura + alerta (F-11, T-04, NF-03)

1. El usuario ingresa/edita en el formulario: cuentas 2024 y 2025 (50 cuentas), datos complementarios (acciones en circulación, etc.) y supuestos de proyección; **todos los supuestos son editables** (F-11).
2. Al pulsar **Validar/Guardar**, la GUI arma la estructura de entrada y llama a la **operación de validación de cuadre del núcleo** (misma que usa la CLI). **No hay ninguna regla de cálculo en la GUI** (NF-07).
3. Si **no cuadra** (Activos ≠ Pasivos + Capital o Debe ≠ Haber):
   - diálogo de alerta claro (`messagebox`) y **banner rojo** en la pantalla de captura;
   - el indicador global de la barra de estado pasa a **descuadrado** (NF-03);
   - **no se habilitan** las vistas de estados hasta que la entrada cuadre (T-04: se rechaza/alerta antes de generar estados).
4. Si **cuadra**: indicador en verde, guardado en SQLite vía el núcleo y vistas de estados habilitadas.
5. El mismo mecanismo de validación se reutiliza para los descuadres que el núcleo reporte en otros puntos (flujo que no concilia, pro-forma que no cuadra) — la GUI solo **muestra** lo que el núcleo marca (NF-03).

### 5.3 Panel de sensibilidad: binding de controles al núcleo (F-13, NF-05, F-15)

```
Control (Scale/Combobox) ──on_change──► dict de overrides de supuestos
        │                                       │
        │                                       ▼
        │                        núcleo: sensibilidad/escenarios/tornado
        │                                       │
        ▼                                       ▼
   (sin cálculo propio)          KPIs: utilidad neta, RNF, saldo de
                                 efectivo, ROE, razón circulante
                                 + tabla de 3 escenarios + gráficos
                                 (escenarios y tornado) se redibujan
```

- **7 controles** correspondientes a los supuestos de §A.4 (crecimiento de ventas, costo de ventas/ventas, gastos variables/ventas, periodo de cobranza, rotación del inventario, razón de pago de dividendos, activos fijos que crecen con ventas) — cubre el "al menos 6" de F-13.
- Cada cambio dispara **de inmediato** una llamada al núcleo con los overrides vigentes; la GUI actualiza etiquetas, tablas y gráficos con la respuesta. **Nunca** conserva resultados previos tras un cambio (NF-05).
- La lógica de "una variable a la vez con las demás en valor base" para el **tornado (F-15)** vive en el **núcleo**: la GUI pide la serie del tornado y la dibuja.
- Los tres escenarios (pesimista, base, optimista) se piden al núcleo y se presentan en tabla y gráfico (F-13).

### 5.4 Gráficos: ¿dónde viven?

**Decisión: el núcleo emite los datos de las series; la GUI dibuja.** La lógica de negocio (qué series, cómo se calculan, qué variable se varía) está en el núcleo; la GUI solo traduce series a formas en el `Canvas` (presentación, permitido por NF-07).

Alternativa descartada: que el núcleo genere archivos SVG — Tkinter no los incrusta sin dependencias extra, y el enunciado acepta "u otro formato" (T-11/T-12).

**Gráficos de la fase (mínimo 2 exigidos por T-11/T-12; en total 4):**

| # | Gráfico | Pantalla | Requisito | Justificación de la elección |
|---|---|---|---|---|
| G1 | **Variación horizontal** 2025 vs. 2024 por cuenta (barras, % y absoluto) | Análisis horizontal/vertical | T-11 (uno de los "mínimo dos") | Comunica de un vistazo qué cuentas cambiaron y en qué magnitud; es el gráfico clásico del análisis horizontal |
| G2 | **Composición vertical** de partidas (balance como % del activo total; ER como % de ventas netas, ambos años) | Análisis horizontal/vertical | T-12 (el segundo de los "mínimo dos") | Muestra la estructura de cada estado y su cambio entre años; complementa a G1 |
| G3 | **Escenarios** pesimista / base / optimista (barras agrupadas de los KPIs) | Sensibilidad | F-13 ("tabla y gráfico") | Exigido explícitamente por F-13 para comparar los 3 escenarios |
| G4 | **Tornado** de impacto por variable (una a la vez, demás en base) sobre utilidad neta y RNF | Sensibilidad | F-15 | Exigido por la fase y por F-15; identifica de inmediato la variable de mayor impacto |

Todos se dibujan en `tkinter.Canvas` con los datos que entrega el núcleo; se redibujan al cambiar supuestos (NF-05).

### 5.5 Resultados idénticos CLI ↔ GUI (NF-08)

- La GUI **no recalcula nada**: cada vista llama a la misma API del núcleo que la CLI.
- Formato de números/moneda con la misma política que la CLI (una sola función de formato, preferentemente en el núcleo o en un módulo compartido, para que no haya divergencia de presentación).
- Prueba de aceptación: sobre el dataset de referencia (§A.6), la salida de la CLI y los valores que obtiene la GUI desde la misma API deben coincidir exactamente (ver §7).

---

## 6. Tareas paso a paso (días 6–7)

### Día 6

1. **Esqueleto de la aplicación (T-14):** ventana raíz con ttk, menú principal con las 7 entradas del mapa de §5.1, enrutador de frames (una pantalla visible a la vez) y **barra de estado con indicador global de cuadre** (NF-03).
2. **Pantalla de captura (F-11):** formulario para cuentas 2024/2025, datos complementarios y supuestos editables; botones Validar/Guardar que llaman a la validación y al guardado del núcleo; **alerta de descuadre** (diálogo + banner) y **bloqueo de las vistas de estados** mientras no cuadre (T-04, NF-03).
3. **Vistas de estados:** balance comparativo (F-05) con conciliación de utilidades retenidas visible, estado de resultados (F-06) e ISR/UPA, flujo de efectivo 2025 (F-07) con conciliación contra Caja y bancos — tablas `Treeview` alimentadas por el núcleo.
4. **Vista de razones (F-08):** 13 razones para 2024 y 2025 con semáforo vs. promedio de industria y sistema DuPont.

### Día 7

5. **Análisis horizontal y vertical (T-11/T-12):** tablas de variación absoluta/porcentual y de composición porcentual + **gráficos G1 y G2** en `Canvas`.
6. **Pro-forma I 2026 (F-12):** ER y BG pro-forma y RNF (ec. 4-1) en los dos escenarios — plena capacidad y capacidad ociosa — con el ajuste en documentos por pagar visible.
7. **Panel de sensibilidad (F-13, NF-05):** 7 controles de supuestos con **recálculo inmediato** de utilidad neta, RNF, saldo de efectivo, ROE y razón circulante; **tabla + gráfico G3** de los 3 escenarios; **tornado G4** (F-15).
8. **Verificación y pulido:** prueba GUI vs CLI (NF-08) sobre el golden, corrida completa de pruebas del núcleo, revisión de mensajes de alerta y de que ninguna pantalla tenga lógica de negocio (NF-07).

---

## 7. Validaciones y criterios de aceptación

| # | Criterio | Cómo se verifica |
|---|---|---|
| V1 | **Menú principal funcional** (T-14) | Cada entrada del menú abre su pantalla; se puede recorrer todo el aplicativo sin tocar código |
| V2 | **Alerta de descuadre visible** (F-11, NF-03) | Con un balance forzado a no cuadrar: aparece diálogo + banner rojo y el indicador global marca descuadre |
| V3 | **Rechazo antes de generar estados** (T-04) | Con la entrada descuadrada, las vistas de estados no se habilitan/generan; al corregir el cuadre, se habilitan |
| V4 | **Recálculo en vivo** (NF-05, F-13) | Mover cualquier supuesto del panel actualiza de inmediato UN, RNF, efectivo, ROE y razón circulante, y redibuja escenarios y tornado; ningún resultado queda desactualizado |
| V5 | **Panel con ≥6 supuestos** (F-13) | Presentes y editables los 7 supuestos de §A.4 |
| V6 | **Mínimo 2 gráficos** (T-11/T-12) | Visibles G1 (horizontal) y G2 (vertical) en su pantalla; además G3 (escenarios, F-13) y G4 (tornado, F-15) |
| V7 | **Tornado** (F-15) | Se identifica la variable de mayor impacto en utilidad neta y en RNF, variando una a la vez con las demás en base |
| V8 | **GUI = CLI** (NF-08) | Sobre el dataset de referencia de §A.6, los valores que muestra la GUI coinciden **exactamente** con la salida de la CLI para los mismos llamados al núcleo |
| V9 | **Separación núcleo/interfaz** (NF-07) | Revisión de código: la GUI no contiene reglas contables ni SQL; el núcleo no importa módulos de GUI; toda lógica nueva exigida por la GUI vive en el núcleo |
| V10 | **Pruebas del núcleo siguen verdes** (NF-09) | Corrida completa de la suite por CLI tras terminar la fase, con los valores de §A.6 reproducidos |
| V11 | **Sin dependencias pesadas** | La GUI usa solo stdlib (`tkinter`, `sqlite3`); ningún paquete de terceros nuevo |

---

## 8. Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| `python3-tk` no instalado en algunas distribuciones (en Debian/Ubuntu es paquete aparte) | La GUI no arranca | Verificar en el arranque; documentar `apt install python3-tk` en el manual de uso (T-13) |
| Divergencia GUI vs CLI por lógica de negocio duplicada en la GUI | Viola NF-07/NF-08; resultados distintos en la sustentación | Regla dura: la GUI solo llama y formatea; V8 compara salidas; revisión de código al cierre |
| Formato de números/redondeo distinto al de la CLI | "Resultados idénticos" visualmente fallidos | Usar la misma función de formato de moneda para ambas interfaces |
| Recálculo en vivo percibido como lento o parpadeante al mover controles | Mala experiencia en la sustentación (NF-05) | El núcleo es determinista y rápido; si hace falta, agrupar refrescos con `after()` **sin** cambiar ni cachear resultados |
| Tablas anchas (50 cuentas, horizontal/vertical, 13 razones) en pantallas pequeñas | No legible | `Treeview` con barras de desplazamiento; columnas con encabezado congelado |
| Cambiar supuestos deja KPIs/gráficos desactualizados | Violación de NF-05 | Toda vista de resultados se pide al núcleo en cada cambio; prohibido estado cacheado de resultados |
| Tkinter con look anticuado frente a otras herramientas | Percepción en la sustentación | Usar `ttk` (tema nativo); priorizar claridad y alertas visibles sobre estética |
| Dependencia del gate de fases 1–5 (núcleo sin API estable) | Retraso de la fase | Gate explícito de §2; si falta algo puntual, se resuelve en el **núcleo**, no parcheando la GUI |

---

## 9. Definición de terminado (DoD)

La fase 6 se considera terminada solo si:

- [ ] El **menú principal** navega a todas las pantallas del mapa §5.1 (T-14).
- [ ] La **captura** valida con el núcleo y muestra **alerta visible** de descuadre; sin cuadre no se generan estados (F-11, T-04, NF-03).
- [ ] Existen vistas para: estados 2024/2025 (F-05, F-06), flujo (F-07), razones (F-08), horizontal/vertical (T-11/T-12), pro-forma (F-12) y sensibilidad (F-13/F-15).
- [ ] Hay **al menos 2 gráficos** en la pantalla de análisis (G1, G2) más el gráfico de escenarios (G3) y el **tornado** (G4).
- [ ] El panel de sensibilidad tiene **≥6 supuestos (7)** con **recálculo inmediato** de los 5 KPIs (F-13, NF-05).
- [ ] La prueba **GUI vs CLI** arroja resultados idénticos sobre el golden de §A.6 (NF-08).
- [ ] Revisión NF-07: cero reglas de negocio en la GUI; cero importaciones de GUI en el núcleo; lógica nueva, si la hubo, quedó en el núcleo.
- [ ] Suite de pruebas del núcleo **verde** por CLI (NF-09) y V1–V11 de §7 cumplidas.
- [ ] Sin dependencias de terceros nuevas (solo stdlib).
