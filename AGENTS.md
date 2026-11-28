# Guía Central de Desarrollo — Aplicativo de Análisis Financiero (Parcial N.º 3)

Este documento (`AGENTS.md`) es el punto de entrada obligatorio para el agente orquestador y todos los subagentes. Coordina la arquitectura técnica (`stack.md`), el diseño visual (`prompt_diseno_aplicativo_P3.md`), los requisitos del caso (`General_P3_V2.md`) y las especificaciones v3 (`specsGuide.md` y archivos `00` a `anexo-E`).

---

## 1. Reglas Operativas Estrictas (Orquestación, Ahorro y Limpieza)

1. **Prohibido crear archivos `.md` nuevos sin solicitud explícita:** No generes resúmenes, reportes de avance, changelogs ni documentación extra en Markdown. El único archivo de seguimiento que se actualiza durante el desarrollo es la **Sección 6 (Estado de Fases)** de este mismo `AGENTS.md`.
2. **Subagentes con tareas cortas y atómicas:** Divide el trabajo en encargos pequeños y bien delimitados (ej. *"implementar esquema Drizzle y migración"*, *"codificar cálculo de razones 1–13"*, *"crear pantalla 5.2 Estado de Resultados"*). Evita prompts gigantes que desperdicien contexto.
3. **Respeto estricto a las especificaciones:** No inventes fórmulas ni nombres de rubros. Lee únicamente los archivos de `specs/` necesarios para la tarea actual.
4. **Cero código atado a Altamira:** Todo debe funcionar por catálogo de rubros (`01-captura-y-mapeo.md`) con $N$ cuentas y $N$ productos.

---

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

* **Backend y Runtime:** Bun + `Bun.serve` (sirve API REST/JSON y frontend compilado).
* **Base de datos:** SQLite vía `bun:sqlite`.
* **Datos y Migraciones:** Drizzle ORM + Drizzle Kit para esquema, migraciones SQL y CRUD; SQL explícito parametrizado y funciones puras TS para cálculos contables y reportes.
* **Frontend:** React + Vite + TypeScript (`tsc --strict`) + Recharts.
* **Validación:** Zod en contratos de API e importación de datos.
* **Pruebas:** `bun:test` únicamente para validar motor financiero contra `anexo-A` y `anexo-E` y endpoints esenciales.

---

## 6. Estado de Fases (Actualizar aquí al completar cada hito)

> **Instrucción para el agente:** Marca con `[x]` cada tarea/fase al terminarla y verificarla. No crees otros `.md` para reportar avances.

- [x] **Fase 0 — Inicialización y estructura base** (`MiniMax M3.1 Flash` / `Pro DeepSeek V4.1 Flash 1017`)
  - [x] Verificar estado de Git y estructura actual del repositorio.
  - [x] Inicializar proyecto Bun, instalar dependencias (`react`, `react-dom`, `recharts`, `drizzle-orm`, `zod`, `vite`, `@vitejs/plugin-react`, `drizzle-kit`, `typescript`, `@types/*`).
  - [x] Crear estructura de carpetas (`src/db`, `src/domain`, `src/api`, `src/web`, `tests`) y configurar `tsconfig.json` con `"strict": true`.

- [x] **Fase 1 — Base de datos, esquema y seeds** (`GPT 6 Luna` + `Gemini 4 Argon`)
  - [x] Definir esquema Drizzle (`empresas`, `cuentas`, `productos`, `parametros`, `industria`, `linea_base`) y generar migraciones SQL.
  - [x] Implementar *seed* de **Altamira** (`anexo-B`) y del **Caso Genérico** (`anexo-E`).
  - [x] Validar inicialización automática de SQLite y migraciones desde Bun.

- [x] **Fase 2 — Motor de cálculo financiero** (`DeepSeek V4`)
  - [x] Implementar validaciones `VA-1` a `VA-9` y detección no bloqueante de descuadre.
  - [x] Implementar cálculos de Módulo 2 (Estado de Resultados) y Módulo 3 (Balance Comparativo + conciliación utilidades retenidas).
  - [x] Implementar cálculos de Módulo 4 (Flujo de Efectivo Indirecto + conciliación caja + FEL).
  - [x] Implementar y revisar Módulo 5 (13 razones, semáforo, Du Pont y comentarios dinámicos).
  - [x] Implementar y corregir Módulo 6 (Análisis Horizontal y Vertical) y Módulo 7 (Indicadores complementarios `a`–`g`).
  - [x] Implementar comparador *Antes vs. Después* (línea base) y persistencia.

- [x] **Fase 3 — Validación contra Oráculos (`bun:test`)** (`Gemini 4 Argon` + `DeepSeek V4`)
  - [x] Crear pruebas unitarias verificando **0 diferencias** contra `anexo-A-valores-referencia.md` (Altamira 2024 y 2025).
  - [x] Crear pruebas unitarias verificando **0 diferencias** contra `anexo-E-caso-prueba-generico.md` (empresa genérica).
  - _Estado:_ completada con cobertura `anexo-A` §A.1–A.6 y `anexo-E` §E.2–E.4 (0 diferencias). 168 pruebas nuevas (919 `expect()`), suite total 362 pruebas / 2299 `expect()` / 21 archivos, todas en verde. `bun run typecheck` (`tsc --noEmit`) sin errores y `git diff --check` limpio.
  - _Limitaciones de cobertura:_ el promedio del cambio favorable por categoría y la razón rápida alternativa se componen dentro del test porque el motor no expone API propia para ellos; la UPA de Altamira 2024 se verifica contra el valor mostrado 2.29 y contra el cociente exacto 2.29125.
  - _Convención E.2:_ E.2 publica "Dividendos pagados" como magnitud positiva (30,000 / 40,000), mientras que el flujo firmado los expone negativos (`−30000` / `−40000`, spec 02 §3). `tests/oraculo-e.test.ts` compara la magnitud contra `−flujoEfectivo.*.dividendosPagados` y verifica aparte el signo, la composición del financiamiento y la suma de secciones.

- [x] **Fase 4 — API Backend (`Bun.serve` + Zod)** (`GPT 6 Luna` + `Pro DeepSeek V4.1 Flash 1017`)
  - [x] Exponer endpoints REST validados con Zod para lectura/edición en vivo de cuentas, parámetros, productos, industria, carga de empresas y línea base.
  - [x] Implementar endpoints/utilidades de exportación (`HTML`, `CSV`, `TXT`, `SVG`).
  - _Estado:_ rutas REST y exportación de los cuatro formatos verificadas; servidor HTTP local ligado a `127.0.0.1`. Suite completa: 495 pruebas, 0 fallos, 3321 `expect()` en 28 archivos; `bun run typecheck` sin errores. Las pruebas actuales usan SQLite temporal y el hash SHA256 de la base real coincidió antes/después de la suite. Carga/restauración y captura de línea base son transaccionales; concurrencia de acciones protegida por transacción.
  - _Compatibilidad y nota operativa:_ bases de Fase 1 sin metadato `fixture-owner` siguen iniciando, pero su restauración responde 409 de forma segura y no reidentifica la empresa. En una ejecución previa, una prueba tocó `data/analisis-financiero.sqlite`; el fixture fue restaurado sin copia previa disponible. No es posible verificar ni afirmar recuperación de datos previos. No tocar la base real; las pruebas actuales son aisladas.

- [ ] **Fase 5 — Frontend React + Recharts (10 Pantallas)** (`GPT 6 Luna` + `Pro DeepSeek V4.1 Flash 1017`)
  - _Primer hito verificado:_ MiniMax M3.1 Flash implementó cliente API y alertas; GPT 6.1 Terra Low implementó estructura React; GPT 6 Luna revisó y ejecutó verificación independiente sin hallazgos bloqueantes. Encabezado sticky, selector de empresa, diez destinos, estados de carga/error/vacío y banner persistente VA-1–VA-4 sin bloquear navegación. El indicador de balance usa VA-2 del backend, sin duplicar cálculos. Suite: 520 pruebas / 0 fallos / 3426 `expect()` / 31 archivos; `bun run typecheck`, `bun run build:web` y `git diff --check` correctos. Bundle con JS/CSS locales, sin runtime SQLite. SHA256 de base real idéntico antes/después: `63C2A40852DCF9AE13E2459A74F79EA444208AC40F21EF750758B40982509F60`.
  - _Límites vigentes:_ sin verificación visual ni clics en navegador; las pruebas del controlador cubren concurrencia con promesas controladas y las del componente son SSR. Bun aún sirve solo API: integración y empaquetado frontend quedan en Fase 6. Base URL del cliente configurable para pruebas, same-origin en producción. Se conserva `prod/mvp`, sin checkout nuevo ni cambios en base real. Commit/push de fase pendientes hasta completar y verificar Fase 5.
  - [x] Barra superior fija, navegación y banner de descuadre rojo no bloqueante.
  - _Implementación 5.0:_ cliente de cuatro acciones por DeepSeek V4.1 Flash; menú/KPI por GPT 6.1 Terra Low; integración y correcciones de concurrencia por GPT 6 Luna. KPI/VA-9 consumidos del backend, nueve accesos, grupo/integrantes editables, confirmación de restauración genérica, formularios sin años quemados, semáforo con color/texto y fórmula accesible. Dos rondas corrigieron lecturas obsoletas y estados de carga; ajuste final añadió IDs a errores para que React muestre reintento. Backend no expone fecha de línea base: no inventarla y resolver trazabilidad en 5.9.
  - _Cierre 5.0 verificado:_ controlador único para lecturas iniciales, selección, reintentos y cuatro acciones; mutex síncrono y generación compartida, errores recuperables sin repetir POST. Revisión de GPT 6 Luna validó la coordinación; DeepSeek V4.1 Flash validó el ajuste final de ID en publicaciones de error y reintento durante mutación. Verificación independiente: 553 pruebas / 3537 `expect()` / 34 archivos, typecheck/build/diff check correctos; SHA256 real sin cambios. Observaciones menores para revisión final: ampliar asertos de ID en fallos de lista/fallback y separar error de lista del error de resultados en fallback de POST fallido; estado residual de resultados queda oculto si falla lista hasta reintentar. Sin bloqueos abiertos de 5.0.
  - [x] Pantalla 5.0 Menú principal + tarjetas KPI + acciones de datos.
  - [x] Pantalla 5.1 Captura de datos y panel `VA-1`–`VA-9`.
  - _Implementación 5.1:_ DeepSeek V4.1 Flash: cliente HTTP compartido, productos y referencias E5/E7; GPT 6.1 Terra Low: panel VA-1–VA-9/cabecera dinámica y tabla inicial; GPT 6 Luna: edición por fila, empresa/parámetros y composición `CapturaDatos`/App/controlador único. Todos los bloques revisados independientemente. Guardado por campo, mutex global, snapshots raw/resultados coherentes, borradores/errores recuperables, reintento solo GET tras mutación aplicada, captura oculta al navegar y reset por empresa/reemplazo explícito. Totales/validaciones/conciliación consumen backend, sin fórmulas duplicadas.
  - _Decisiones de integración 5.1:_ referencias usan valores confirmados más campo actual, no borradores ajenos; mapas seguros para claves dinámicas y catálogo UI contrastado con dominio; descartar props viejas por generación, no tombstones perpetuos. Zod descarta `__proto__` antes de UI; `constructor`/`toString` se preservan. Proxy Vite aprobado: reescribe solo Origin coincidente con Host loopback configurado y conserva guard CSRF; abrir Vite por `127.0.0.1`, no `localhost`. Porcentajes sin ruido decimal/valores pequeños preservados; campos opcionales null ≠ 0; derivados del año reflejan periodo persistido.
  - _Cierre 5.1 verificado:_ GPT 6 Luna corrigió banderas de carga y preservación de snapshot/borradores durante reintento/base de misma empresa; re-revisión de DeepSeek V4.1 Flash aprobó ambos caminos. El principal corrigió el vacío/error real pasando al helper el estado completo y demostró regresión roja→verde con controlador que devuelve `[]`; revisión final de DeepSeek V4.1 Flash aprobó sin bloqueos. Verificación independiente: 651 pruebas / 4166 `expect()` / 43 archivos, typecheck/build web/diff check correctos; hash real intacto. Límite: sin DOM ni navegador visual; cobertura de modelos/SSR/API SQLite aislada. Menor diferido: durante reintento inicial, variable interna de stale no refleja siempre prop visual (UI deshabilitada), revisar antes del cierre de fase.
  - _5.2 verificada:_ DeepSeek V4.1 Flash implementó y revisó Estado de Resultados con filas/subtotales backend, UPA/DPA y VA-5; MiniMax M3.1 Flash corrigió diferencias pequeñas de VA-5 para no mostrar cero falso. Verificación independiente: 21 pruebas / 98 `expect()` y typecheck correctos; cobertura SSR, sin navegador. 5.3 Balance General delegado a MiniMax M3.1 Flash. La tarea agrupada 5.2–5.4 sigue pendiente hasta terminar las tres pantallas; commit/push solo al completar y verificar Fase 5.
  - _5.3 verificada:_ MiniMax M3.1 Flash implementó balance; GPT 6 Luna corrigió agrupación por secciones y leyendas para contras, UR inicial/cerrada e ISR ajustado S2 sin recalcular; DeepSeek V4.1 Flash aprobó re-revisión sin bloqueos. Verificación independiente: 20 pruebas / 98 `expect()` y typecheck correctos, cobertura SSR sin navegador. Observaciones menores para revisión final: separar visualmente totales globales de secciones, precisión del título y etiqueta t−1 de UR. Hash base real no verificable en esta ejecución: archivo bloqueado por otro proceso; no tocarlo. 5.4 Flujo de Efectivo delegado a MiniMax M3.1 Flash.
  - _5.4 verificada:_ MiniMax implementó flujo; GPT 6 Luna trasladó `conciliacionCumple` al dominio reutilizando el criterio proporcional existente y aclaró desglose FEL firmado/S5; DeepSeek V4.1 Flash aprobó revisión sin bloqueos. Verificación independiente de suite: 711 pruebas / 4471 `expect()` / 46 archivos; typecheck/build web/diff check correctos, oráculos incluidos. Limitación: SSR, sin navegador. Menores diferidos: comentario obsoleto de cabecera en la vista y helper equivalente en VA-9.
  - [x] Pantallas 5.2 Estado de Resultados, 5.3 Balance General y 5.4 Flujo de Efectivo.
  - _5.5 en curso:_ MiniMax M3.1 Flash implementó tabla de 13 razones/semáforos, aprobada por revisión de DeepSeek V4.1 Flash sin bloqueos. Verificación independiente: 15 pruebas / 74 `expect()` y typecheck correctos, SSR sin navegador. Diagrama Du Pont delegado a MiniMax; comentarios e integración pendientes. Razón rápida alternativa no se expone por API y `AC-OTROS` agrupa más que anticipados: no asumir que todo el rubro es anticipos ni inventar valor; resolver con datos identificables antes de completar pantalla. Observaciones menores: alinear encabezados y corregir `scope` de categorías; revisar duplicados de industria preexistentes.
  - _Du Pont verificado (sin integrar):_ MiniMax implementó diagrama; GPT 6 Luna corrigió divisor exponiendo `participacionCapital` en DTO y separó etapas de ecuación; DeepSeek V4.1 Flash aprobó re-revisión sin bloqueos. Verificación independiente: 29 pruebas dominio/SSR / 157 `expect()` y typecheck correctos. Apariencia en proyector aún sin comprobar. Comentarios por categoría con texto libre local delegado a MiniMax; integración de 5.5 y razón rápida alternativa siguen pendientes.
  - _Comentarios 5.5 en corrección:_ MiniMax implementó comentarios backend y texto local por empresa/categoría; verificación independiente 20 pruebas / 60 `expect()` y typecheck correctos. Revisión detectó riesgo de sobrescribir texto guardado tras fallo silencioso de lectura. MiniMax corrige con estado explícito, reintento y confirmación antes de reemplazar un texto previo recuperado; no aprobar hasta re-revisión. SSR/modelo, sin DOM/navegador.
  - _Razón rápida alternativa (S6):_ el dominio no exponía la variante que también resta otros activos circulantes de operación. Ruling: implementarla en el dominio restando el rubro AC-OTROS completo, documentando el supuesto (el catálogo agrupa "pagados por anticipado, etc."), y verificar contra la cifra de referencia del anexo. Delegado a MiniMax M3.1 Flash. El principal corrigió además el invariante del store de comentarios (una lectura fallida ya no deja conflicto "reemplazar" activo) con regresión propia: 36 pruebas / 136 expect() y typecheck correctos.
  - _Nota de modelos:_ el crédito de los modelos de OpenAI se agotó durante la Fase 5; desde ese punto las tareas se delegan a MiniMax M3.1 Flash y DeepSeek V4.1 Flash (ambos vía OpenCode Go). Los modelos GPT 6 Luna/Terra quedan fuera de uso por cuota, aunque su criterio y hallazgos previos se conserven como referencia.
  - _5.5 avance:_ la razón rápida alternativa (S6) quedó expuesta por el dominio restando el rubro AC-OTROS completo, con supuesto documentado; las cifras de referencia salen del cálculo (0.89 y 1.02 en el caso del enunciado). Verificación independiente: 794 pruebas / 4926 expect() / 49 archivos y typecheck correctos. La pantalla 5.5 (tabla de razones, Du Pont y comentarios con lectura local) se integra en la aplicación con DeepSeek V4.1 Flash; la aprobación final de esa pantalla queda pendiente de revisión independiente.
  - _Límites del frontend:_ toda la verificación de la Fase 5 es a nivel de modelo, SSR y API sobre SQLite aislada; no se ha comprobado el render en navegador ni el comportamiento del almacenamiento local en un navegador real. Los proyectores 1366×768 y 1920×1080 quedan sin validar visualmente.
  - _Alcance vigente (decisión del grupo):_ la entrega de esta ronda se cierra con la pantalla **5.6 verificada**. Las pantallas 5.7 (indicadores complementarios), 5.8 (prueba de validación t−1) y 5.9 (antes vs. después) **no se implementan** en esta etapa y quedan pendientes con sus casillas sin marcar. Al terminar 5.6 se hace commit y push del trabajo verificado de la Fase 5.
  - _Hito entregado:_ commit `cb00a86` («feat(frontend): pantallas 5.0-5.6 de analisis financiero con React») subido a `origin/prod/mvp` (64 archivos: 22 del frontend, 29 de pruebas, cambios de dominio y `AGENTS.md`). Verificación previa al commit: 857 pruebas / 5198 `expect()` / 52 archivos en verde, `tsc --noEmit` sin errores, `vite build` correcto y `git diff --check` limpio. Queda pendiente para una etapa posterior: 5.7, 5.8, 5.9 y la Fase 6 (empaquetado con `bun build --compile`, `Bun.serve` sirviendo el frontend compilado y validación en navegador/proyector).
  - [x] Pantalla 5.5 Razones financieras, semáforo y diagrama visual Du Pont.
  - _5.5 verificada:_ tabla de razones, diagrama Du Pont y comentarios con lectura local por empresa quedaron implementados (MiniMax M3.1 Flash), revisados y corregidos en dos rondas (divisor Du Pont exponiendo participación del capital en el DTO; comentarios con aviso y confirmación antes de reemplazar una lectura guardada). La integración en la aplicación la hizo DeepSeek V4.1 Flash y la revisión independiente de MiniMax M3.1 Flash aprobó sin bloqueos. Verificación: 807 pruebas / 4988 expect() y typecheck correctos, más 13 pruebas de composición e integración de la pantalla. Observaciones menores para la revisión final: guarda duplicada de empresa, guarda sobre el empresaId de cada fila de industria, cabeceras repetidas y ausencia de guarda ante payload incompleto. 5.6 Horizontal/Vertical con gráficos en curso con MiniMax M3.1 Flash.
  - [x] Pantalla 5.6 Análisis Horizontal/Vertical y gráficos con Recharts.
  - _5.6 verificada:_ tablas horizontal/vertical y cuatro gráficos (Recharts, empaquetado local sin CDN) construidos solo con el DTO `horizontalVertical` más razones e industria, con descripción textual y tabla de datos por gráfico. La revisión de DeepSeek V4.1 Flash aprobó sin bloqueantes y exigido una corrección aplicada: el residual del gráfico de estructura del ER ya no se acota a cero sino que se deriva de las filas del DTO (pérdidas extraordinarias menos ingresos financieros), de modo que las secciones cierran en 100 % también con partidas negativas; la descripción del balance distingue cuadre de descuadre sin normalizar. Verificación independiente final: 857 pruebas / 5198 `expect()` / 52 archivos, typecheck y build web correctos, sin CDN. Límite: Recharts dibuja tras el montaje, por lo que en SSR el lienzo queda vacío y el contenido se conserva en la descripción y la tabla; render en proyector sin comprobar. Bundle local de 762 kB (Recharts), aceptable para uso offline.
  - [ ] Pantalla 5.7 Indicadores complementarios (`a`–`g`, incluyendo puente/waterfall y barras Du Pont).
  - [ ] Pantallas 5.8 Prueba de validación $t-1$ y 5.9 Antes vs. Después (en vivo).

- [ ] **Fase 6 — Integración, `tsc --strict` y Compilación Final** (`MiniMax M3.1 Flash` + `GPT 6 Luna`)
  - [ ] Verificar `tsc --strict` sin errores y ejecución completa de `bun test`.
  - [ ] Validar empaquetado final con `bun build --compile` (frontend embebido + SQLite persistente + funcionamiento offline).
  - [ ] Commit final en Git y push a GitHub.
