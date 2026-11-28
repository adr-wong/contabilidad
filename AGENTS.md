# Guía Central de Desarrollo — Aplicativo de Análisis Financiero (Parcial N.º 3)

Este documento (`AGENTS.md`) es el punto de entrada obligatorio para el agente orquestador y todos los subagentes. Coordina la arquitectura técnica (`stack.md`), el diseño visual (`prompt_diseno_aplicativo_P3.md`), los requisitos del caso (`General_P3_V2.md`) y las especificaciones v3 (`specsGuide.md` y archivos `00` a `anexo-E`).

---

## 1. Reglas Operativas Estrictas (Orquestación, Ahorro y Limpieza)

## 1. Reglas Operativas Estrictas (Orquestación, Ahorro y Limpieza)

1. **Prohibido crear archivos `.md` nuevos sin solicitud explícita:** No generes resúmenes, reportes de avance, changelogs ni documentación extra en Markdown. Las únicas excepciones permitidas son actualizar la **Sección 6** de este `AGENTS.md` y crear bitácoras acotadas en `bitacoras/<hito>.md`.
2. **Bitácoras acotadas por hito (`bitacoras/<hito>.md`):** Permitido crear únicamente archivos en `bitacoras/<hito>.md` (ej. `bitacoras/5.7.md`), con un **máximo de 1,500 caracteres por archivo** y estructura breve (*Hecho*, *Decisiones*, *Verificación*, *Siguiente*).
3. **Lectura selectiva de bitácoras:** Para trabajar un hito, leer **solo** la bitácora de ese hito y, si aplica, la del hito previo inmediato; nunca escanear todo el historial. Al cerrar una fase, limpiar las bitácoras intermedias ya superadas.
4. **Subagentes con tareas cortas y atómicas:** Divide el trabajo en encargos pequeños y bien delimitados (ej. *"implementar esquema Drizzle y migración"*, *"codificar cálculo de razones 1–13"*, *"crear pantalla 5.2 Estado de Resultados"*). Evita prompts gigantes que desperdicien contexto.
5. **Respeto estricto a las especificaciones:** No inventes fórmulas ni nombres de rubros. Lee únicamente los archivos de `specs/` necesarios para la tarea actual.
6. **Cero código atado a Altamira:** Todo debe funcionar por catálogo de rubros (`01-captura-y-mapeo.md`) con $N$ cuentas y $N$ productos.

## 2. Modelos y Criterio de Uso
El **Agente Principal** actúa como arquitecto, coordinador y revisor final. Toda ejecución operativa se delega exclusivamente a estos modelos según el tipo de tarea:

| Modelo | Rol | Criterio |
| :--- | :--- | :--- |
| **MiniMax M3.1 Flash** | Coding / formato / exportación / testing | Ultra rápido para tareas de mis preferidos |
| **DeepSeek V4.1 Flash 1017** | Coding / testing / lectura de specs | Rápido y ágil; opción principal para desarrollo diario y pruebas |
| **GPT 6 Luna** *(OpenAI o OpenCode Go)* | Módulos / API / UI / Recharts | Razonamiento sólido para arquitectura, endpoints y vistas |
| **GPT 6.1 Terra Low** | Coding operativo / UI / integración | Ligero y rápido para componentes y pantallas |
| **GPT 6.1 Sol Low** *(Solo reserva)* | Coding / lógica acotada / testing | Equilibrado y ligero para sub-módulos y pruebas |
| **DeepSeek V4 Pro** *(Solo reserva)* | Debug financiero / SQL crítico | Alto razonamiento; usar **solo** ante bloqueos contables o de precisión |
| **Qwen4 Max** *(Solo reserva)* | Debug / revisión crítica | Máximo razonamiento; usar **solo** si un fallo con oráculos persiste tras 2 intentos |
| **Hy4 flash Free** (`hy4-flash-free`) | Lectura amplia / UI / borradores acotados | no usar como juez final de lógica financiera|
| **Beam Free** (`beam-free`) | Bloques amplios de UI / borradores |evitar datos sensibles si aplica retención |
| **HungerG Free** (`hungerg-free`) | Tareas acotadas / borradores / apoyo |evitar datos sensibles si puede retener/entrenar |
| **Iceman Contributor Free** (`iceman-contributor-free`) | Tareas puntuales o de bajo riesgo | evitar datos sensibles y verificar siempre salida con `tsc` / `bun test` |
---

## 3. Reglas Innegociables del Dominio

1. **Aplicativo 100 % genérico:** Ningún texto fijo, etiqueta ni fórmula menciona *"Altamira"*, *"resina"*, *"garrafones"*, *"cubetas"* o años quemados (`2024`/`2025`).
2. **Cero valores digitados a mano:** Todos los estados, razones, variaciones y tarjetas se calculan desde la base de datos en tiempo real.
3. **Alertas no bloqueantes:** Si $\text{Activos} \neq \text{Pasivos} + \text{Capital}$ o hay descuadre, mostrar banner rojo persistente con la diferencia en US\$, **pero mantener visibles y calculadas todas las pantallas y gráficos**.
4. **Autocontenido / Sin internet:** Funciona offline en proyector (1366×768 y 1920×1080), sin CDN, Google Fonts ni iconos externos.
5. **Fuera de alcance:** Sin login, roles, diario, mayor, cuentas T, cierres complejos, VAN/TIR ni pantalla de predicción.

---

## 4. Mapa de Documentación (Fuente de Verdad)

| Archivo | Contenido |
| :--- | :--- |
| `stack.md` | Stack obligatorio: TypeScript (`tsc --strict`), React, Vite, Recharts, Bun (`Bun.serve`), SQLite (`bun:sqlite`), Drizzle ORM/Kit, Zod, `bun:test`, `bun build --compile`. |
| `General_P3_V2.md` | Enunciado oficial, datos de Altamira (50 cuentas, estados 2024, promedios industria) y preguntas de análisis. |
| `prompt_diseno_aplicativo_P3.md` | Diseño UI/UX, semáforos, las 10 pantallas (menú + 7 módulos + validación $t-1$ + antes/después) y los 5 estados visuales. |
| `specsGuide.md` | Índice de especificaciones v3 y definición de terminado. |
| `00-alcance-y-principios.md` | Alcance, límites y principios de arquitectura. |
| `01-captura-y-mapeo.md` | Entradas genéricas, catálogo fijo de rubros y validaciones `VA-1`–`VA-9`. |
| `02-estados-financieros.md` | Estado de resultados, balance general, flujo indirecto y flujo de efectivo libre. |
| `03-razones-y-dupont.md` | 13 razones, semáforos, Du Pont y comentarios dinámicos. |
| `04-horizontal-vertical.md` | Análisis horizontal, vertical y gráficos (Recharts / SVG). |
| `05-indicadores-complementarios.md` | Fórmulas y desgloses de los incisos **a** al **g**. |
| `06-menu-y-cambios-en-vivo.md` | Menú principal, línea base (*Antes vs. Después*) y sustentación en vivo. |
| `07-entregables-y-plan.md` | Plan de entrega y criterios de aceptación. |
| `anexo-A-valores-referencia.md` | Cifras esperadas exactas de Altamira 2024 y 2025. |
| `anexo-B-mapeo-cuentas.md` | Las 50 cuentas de Altamira con rubro y saldos 2025/2024/2023. |
| `anexo-C-preguntas-informe.md` | Preguntas del caso mapeadas a resultados del aplicativo. |
| `anexo-D-supuestos-y-dudas.md` | Supuestos contables/financieros (`S1`–`S14`). |
| `anexo-E-caso-prueba-generico.md` | Empresa ficticia (27 cuentas, ISR 30%, 3 productos) para probar genericidad. |

---

## 5. Arquitectura Técnica Resumen

- **Backend y Runtime:** Bun + `Bun.serve` (sirve API REST/JSON y frontend compilado).
- **Base de datos:** SQLite vía `bun:sqlite`.
- **Datos y Migraciones:** Drizzle ORM + Drizzle Kit para esquema, migraciones SQL y CRUD; SQL explícito parametrizado y funciones puras TS para cálculos contables y reportes.
- **Frontend:** React + Vite + TypeScript (`tsc --strict`) + Recharts.
- **Validación:** Zod en contratos de API e importación de datos.
- **Pruebas:** `bun:test` únicamente para validar motor financiero contra `anexo-A` y `anexo-E` y endpoints esenciales.

---

## 6. Estado de Fases (Actualizar aquí al completar cada hito)

> **Instrucción para el agente:** Marca con `[x]` cada tarea/fase al terminarla y verificarla. No crees otros `.md` para reportar avances.

- [x] **Fase 0 — Inicialización y estructura base**
  - [x] Verificar estado de Git y estructura actual del repositorio.
  - [x] Inicializar proyecto Bun, instalar dependencias (`react`, `react-dom`, `recharts`, `drizzle-orm`, `zod`, `vite`, `@vitejs/plugin-react`, `drizzle-kit`, `typescript`, `@types/*`).
  - [x] Crear estructura de carpetas (`src/db`, `src/domain`, `src/api`, `src/web`, `tests`) y configurar `tsconfig.json` con `"strict": true`.

- [x] **Fase 1 — Base de datos, esquema y seeds**
  - [x] Definir esquema Drizzle (`empresas`, `cuentas`, `productos`, `parametros`, `industria`, `linea_base`) y generar migraciones SQL.
  - [x] Implementar *seed* de **Altamira** (`anexo-B`) y del **Caso Genérico** (`anexo-E`).
  - [x] Validar inicialización automática de SQLite y migraciones desde Bun.

- [x] **Fase 2 — Motor de cálculo financiero**
  - [x] Implementar validaciones `VA-1` a `VA-9` y detección no bloqueante de descuadre.
  - [x] Implementar cálculos de Módulo 2 (Estado de Resultados) y Módulo 3 (Balance Comparativo + conciliación utilidades retenidas).
  - [x] Implementar cálculos de Módulo 4 (Flujo de Efectivo Indirecto + conciliación caja + FEL).
  - [x] Implementar y revisar Módulo 5 (13 razones, semáforo, Du Pont y comentarios dinámicos).
  - [x] Implementar y corregir Módulo 6 (Análisis Horizontal y Vertical) y Módulo 7 (Indicadores complementarios `a`–`g`).
  - [x] Implementar comparador *Antes vs. Después* (línea base) y persistencia.

- [x] **Fase 3 — Validación contra Oráculos (`bun:test`)**
  - [x] Crear pruebas unitarias verificando **0 diferencias** contra `anexo-A-valores-referencia.md` (Altamira 2024 y 2025).
  - [x] Crear pruebas unitarias verificando **0 diferencias** contra `anexo-E-caso-prueba-generico.md` (empresa genérica).
  - _Estado:_ completada con cobertura `anexo-A` §A.1–A.6 y `anexo-E` §E.2–E.4 (0 diferencias). 168 pruebas nuevas (919 `expect()`), suite total 362 pruebas / 2299 `expect()` / 21 archivos, todas en verde. `bun run typecheck` (`tsc --noEmit`) sin errores y `git diff --check` limpio.
  - _Limitaciones de cobertura:_ el promedio del cambio favorable por categoría y la razón rápida alternativa se componen dentro del test porque el motor no expone API propia para ellos; la UPA de Altamira 2024 se verifica contra el valor mostrado 2.29 y contra el cociente exacto 2.29125.
  - _Convención E.2:_ E.2 publica "Dividendos pagados" como magnitud positiva (30,000 / 40,000), mientras que el flujo firmado los expone negativos (`−30000` / `−40000`, spec 02 §3). `tests/oraculo-e.test.ts` compara la magnitud contra `−flujoEfectivo.*.dividendosPagados` y verifica aparte el signo, la composición del financiamiento y la suma de secciones.

- [x] **Fase 4 — API Backend (`Bun.serve` + Zod)**
  - [x] Exponer endpoints REST validados con Zod para lectura/edición en vivo de cuentas, parámetros, productos, industria, carga de empresas y línea base.
  - [x] Implementar endpoints/utilidades de exportación (`HTML`, `CSV`, `TXT`, `SVG`).
  - _Estado:_ rutas REST y exportación de los cuatro formatos verificadas; servidor HTTP local ligado a `127.0.0.1`. Suite completa: 495 pruebas, 0 fallos, 3321 `expect()` en 28 archivos; `bun run typecheck` sin errores. Las pruebas actuales usan SQLite temporal y el hash SHA256 de la base real coincidió antes/después de la suite. Carga/restauración y captura de línea base son transaccionales; concurrencia de acciones protegida por transacción.
  - _Compatibilidad y nota operativa:_ bases de Fase 1 sin metadato `fixture-owner` siguen iniciando, pero su restauración responde 409 de forma segura y no reidentifica la empresa. En una ejecución previa, una prueba tocó `data/analisis-financiero.sqlite`; el fixture fue restaurado sin copia previa disponible. No es posible verificar ni afirmar recuperación de datos previos. No tocar la base real; las pruebas actuales son aisladas.
  - _Corrección L1 (28-nov):_ la base viva quedó con Altamira alterada (3 cuentas borradas, `periodoPromedioCobranza` 4 y `utilidadNeta` publicado 458253), sin `fixture-owner:1` (base de Fase 1), por lo que "Restaurar caso inicial" respondía 409. Se registró la procedencia (`fixture-owner:1`, ya probada por el marcador `default-case-seeded-v1`) y se restauró el caso inicial por `POST /api/casos/restaurar-inicial`: las 50 cuentas, parámetros, productos e industria vuelven a coincidir con el fixture y la línea base se recapturó. Altamira y Comercial Ejemplo muestran VA-1…VA-9 en verde, sin banner ni alertas en el menú. Detalle en `bitacoras/L1.md`.

- [x] **Fase 5 — Frontend React + Recharts (10 Pantallas)**
  - _Estado:_ 5.0 a 5.9 verificadas; la fase queda cerrada con la entrega final de la Fase 6.
  - [x] Barra superior fija, navegación y banner de descuadre rojo no bloqueante.
  - [x] Pantalla 5.0 Menú principal + tarjetas KPI + acciones de datos.
  - [x] Pantalla 5.1 Captura de datos y panel `VA-1`–`VA-9`.
  - [x] Pantalla 5.2 Estado de Resultados.
  - [x] Pantalla 5.3 Balance General.
  - [x] Pantalla 5.4 Flujo de Efectivo.
  - [x] Pantalla 5.5 Razones financieras, semáforo y diagrama visual Du Pont.
  - [x] Pantalla 5.6 Análisis Horizontal/Vertical y gráficos con Recharts.
  - [x] Pantalla 5.7 Indicadores complementarios (`a`–`g`, incluyendo puente/waterfall y barras Du Pont).
  - [x] Pantallas 5.8 Prueba de validación $t-1$ y 5.9 Antes vs. Después (en vivo).
  - _Alcance vigente:_ las diez pantallas están implementadas y verificadas (5.0 a 5.9).
  - _Límites del frontend:_ verificación a nivel de modelo, SSR y API sobre SQLite aislada; sin render en navegador ni en proyector (no había navegador conectado en la sesión de cierre).
  - _Hito entregado:_ commits `cb00a86` (pantallas 5.0–5.6) y `4d1c394` (registro en `AGENTS.md`); verificación previa al commit: 857 pruebas / 5198 `expect()` / 52 archivos en verde, `tsc --noEmit` sin errores, `vite build` correcto y `git diff --check` limpio. 5.7 verificada con 871 pruebas / 5255 `expect()` / 53 archivos en verde, `tsc --noEmit` sin errores y `vite build` correcto.
  - _Ajuste de layout 5.1:_ panel lateral VA-1–VA-9 con ancho legible (300–360 px) y sin cortes, grilla de parámetros con alturas de input consistentes, tabla de cuentas con `colgroup` y anchos fluidos, y barra superior sin el botón "Menú" redundante (el nav lateral lo ofrece). Verificación: 904 pruebas / 5377 `expect()` / 58 archivos en verde, `tsc --noEmit` sin errores, `vite build` correcto; detalle en `bitacoras/5.1.md`.
  - _Sistema de diseño (`DESING.md`):_ `src/web/styles.css` reescrito con los tokens del sistema en `:root` (color, tipografía, espaciado 4 px, radios, un único nivel de sombra) y las utilidades `.boton-*`, `.badge`, `.cifra`, `.numero`; markup solo aditivo. Desviaciones accesibles documentadas en el CSS (`--semantic-*-text`, `--warning-text`, `--muted` oscurecido) por contraste en proyector. Auditoría: 0 hex del tema previo, 0 recursos externos, 0 años quemados. Verificación: 915 pruebas / 5455 `expect()` / 59 archivos en verde; detalle en `bitacoras/desing.md`.
  - _Paleta visible y rejilla de columnas:_ la paleta de `DESING.md` se hace perceptible (barra `top-nav-on-dark` #0a0b0d, nav en banda suave con activo #0052ff, encabezados `--surface-strong`) y las tablas de 5.5/5.6 usan `table-layout: fixed` con anchos por columna. Causa raíz del descuadre: la regla de densidad imponía `display: inline` a las celdas `.numero`, sacándolas de la rejilla; ahora conservan `display: table-cell`. Verificado en Chrome headless (CDP, 1366×768): cabecera y cuerpo comparten rejilla exacta; detalle en `bitacoras/desing-2.md`.
  - _Nomenclatura visible:_ en la interfaz las validaciones se nombran con la palabra completa ("Validación 1"…"Validación 9") mediante `nombreValidacion` (`src/web/nombre-validacion.ts`); la sigla `VA-1`…`VA-9` queda solo como identificador interno y contrato con el backend (`src/api/**`, `src/domain/**`, `SPECS/`). Los reportes exportados (HTML/CSV/TXT) también la omiten. Verificación: 0 apariciones de "VA" en el HTML renderizado y en las exportaciones; suite 928 pruebas / 5574 `expect()` / 60 archivos en verde; detalle en `bitacoras/nomenclatura-validacion.md`.
  - _Coherencia del indicador de cuadre (L2):_ la barra superior ya no mira solo VA-2; usa la misma fuente de verdad que el banner rojo (VA-1…VA-4), marca ✗ con el año afectado si cualquiera de las cuatro incumple y ✓ solo si ninguna incumple. Verificación: 933 pruebas / 5599 `expect()` / 60 archivos en verde, `tsc --noEmit` sin errores y `bun run build` correcto; detalle en `bitacoras/L2.md`.
  - _Razones con denominador no positivo (L3):_ en `src/domain/razones.ts` todo denominador de las 13 razones debe ser > 0; si es 0 o negativo la razón se publica N/D con semáforo gris (nunca un cociente con el signo invertido ni un semáforo verde). Spec 03 §2 actualizado. Verificación: 939 pruebas / 5667 `expect()` / 60 archivos en verde, `tsc --noEmit` sin errores y `bun run build` correcto; detalle en `bitacoras/L3.md`.
  - _Correcciones de UI (commit `ed0059a`):_ ajustes de layout, tablas y estilos en las diez pantallas (barra superior de altura fija, nav lateral sticky, panel de validaciones, tabla de razones con columna "#", formato de cifras y textos). Verificación: `bun test` 928 pruebas / 5581 `expect()` / 60 archivos en verde, `tsc --noEmit` sin errores, `bun run build` correcto y binario `dist/analisis-financiero.exe` sirviendo `/`, `/assets/*` y `/api/empresas` con 200.
  - _Bitácoras:_ una por hito en `bitacoras/`, máximo 1500 caracteres por archivo; para trabajar un hito leer solo la bitácora de ese hito y, si aplica, la del hito previo inmediato.

- [x] **Fase 6 — Integración, `tsc --strict` y Compilación Final**
  - [x] Verificar `tsc --strict` sin errores y ejecución completa de `bun test`.
  - [x] Validar empaquetado final con `bun build --compile` (frontend embebido + SQLite persistente + funcionamiento offline).
  - [x] Commit final en Git y push a GitHub.
  - _Estado:_ suite completa 893 pruebas / 5311 `expect()` / 56 archivos en verde y `tsc --noEmit` sin errores. El binario compilado lleva dentro el frontend (HTML, CSS y JS) y las migraciones de Drizzle: ejecutado fuera del repositorio respondió `/` 200, `/assets/*` 200 con su tipo MIME, `/api/empresas` 200 con la empresa sembrada y creó su base SQLite persistente.
  - _Decisiones de Fase 6:_ `scripts/generar-embed-web.ts` genera y restaura `src/api/embed.generado.ts` y `src/db/migraciones.generado.ts`; `src/api/estatico.ts` sirve el frontend (raíz, recursos, enrutado del cliente) y deja `/api/**` en la API; `src/db/database.ts` usa las migraciones embebidas o la carpeta `drizzle` del disco.
  - _Correcciones posteriores (verificación end-to-end):_ `GET /` respondía 404 al ejecutar desde el código fuente con `dist/web` en disco; `desdeDisco` ahora trata la ruta vacía como `index.html`. El binario compilado fallaba al crearse (`EPERM mkdir '\\'`) porque `import.meta.dir` vive en `B:\~BUN\root`; `resolverRutaBaseDatos` deja la base en `data/` junto al ejecutable. Verificado: binario fuera del repo responde `/` 200, assets 200, rutas SPA 200, `/api/empresas` 200 y crea su SQLite.