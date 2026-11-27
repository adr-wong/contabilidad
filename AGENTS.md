# Guía Central de Desarrollo — Aplicativo de Análisis Financiero (Parcial N.º 3)

Este documento es el punto de entrada obligatorio para el agente orquestador y los subagentes. Coordina la implementación técnica (`stack.md`), el diseño de interfaz (`prompt_diseno_aplicativo_P3.md`), los requisitos del caso (`General_P3_V2.md`) y las especificaciones funcionales (`specsGuide.md` y archivos `00` a `anexo-E`).

---

## 1. Misión y Reglas Innegociables del Dominio

1. **Aplicativo 100 % genérico:** Ninguna fórmula, etiqueta o componente puede depender de nombres fijos como *"Altamira"*, *"garrafones"*, *"cubetas"* o años quemados (`2024`/`2025`). El sistema opera por **catálogo de rubros** (`01-captura-y-mapeo.md`) y soporta $N$ cuentas y $N$ productos.
2. **Cero valores digitados a mano:** Todos los estados financieros, razones, variaciones y tarjetas se calculan dinámicamente desde la base de datos. Al modificar una cuenta en vivo, todo debe recalcularse de inmediato.
3. **Alertas no bloqueantes:** Si $\text{Activos} \neq \text{Pasivos} + \text{Capital}$ (o hay descuadre en balanza), se muestra un banner rojo persistente con la diferencia en US\$, **pero todas las pantallas y gráficos siguen operando y mostrando resultados**.
4. **Autocontenido / Sin internet:** El entregable final (`bun build --compile`) debe funcionar offline en proyector (1366×768 y 1920×1080), sin depender de CDN, Google Fonts ni servicios externos.
5. **Fuera de alcance:** No construir login, roles, libro diario, mayor, cuentas T, cierres contables complejos, VAN/TIR ni pantallas de predicción.

---

## 2. Mapa de Documentación (Fuente de Verdad)

Consulta cada archivo según el área en la que estés trabajando; no dupliques reglas ni inventes fórmulas:

| Archivo | Propósito y cuándo consultarlo |
| :--- | :--- |
| `stack.md` | **Stack obligatorio y reglas de ejecución/ahorro.** Leer antes de crear carpetas, instalar paquetes o lanzar subagentes. |
| `General_P3_V2.md` | **Enunciado oficial del caso.** Contiene los datos de entrada de *Industrias Plásticas Altamira, S.A.* (50 cuentas, estados 2024, promedios de industria y preguntas de análisis). |
| `prompt_diseno_aplicativo_P3.md` | **Diseño visual, UI/UX y estados.** Define tipografía para proyector, semáforos, navegación, las 10 pantallas (menú + 7 módulos + validación $t-1$ + antes/después) y los 5 estados visuales. |
| `specsGuide.md` | **Índice maestro de especificaciones v3** y criterios de "Definición de terminado". |
| `00-alcance-y-principios.md` | Límites del sistema, supuestos base y principios de arquitectura. |
| `01-captura-y-mapeo.md` | Modelo de datos genérico, catálogo fijo de rubros, validaciones `VA-1` a `VA-9` y carga de juegos de datos. |
| `02-estados-financieros.md` | Reglas exactas de Estado de Resultados, Balance General, Flujo de Efectivo (indirecto) y Flujo de Efectivo Libre (FEL). |
| `03-razones-y-dupont.md` | Fórmulas de las 13 razones financieras, lógica de semáforo, sistema Du Pont y textos dinámicos de interpretación. |
| `04-horizontal-vertical.md` | Cálculos de análisis horizontal, vertical y especificaciones de los gráficos (implementados con **Recharts** o SVG propio según `stack.md`). |
| `05-indicadores-complementarios.md` | Fórmulas y desgloses de los incisos **a** al **g** del módulo 7. |
| `06-menu-y-cambios-en-vivo.md` | Comportamiento del menú principal, línea base (*Antes vs. Después*) y flujo de sustentación en vivo. |
| `07-entregables-y-plan.md` | Plan de entrega, pruebas de aceptación y documentación final (manual $\le 3$ págs. e informe $\le 6$ págs.). |
| `anexo-A-valores-referencia.md` | **Oráculo de pruebas #1:** Cifras exactas esperadas para Altamira 2024 y 2025. |
| `anexo-B-mapeo-cuentas.md` | **Seed inicial:** Las 50 cuentas de Altamira mapeadas a su rubro con saldos 2025, 2024 y 2023. |
| `anexo-C-preguntas-informe.md` | Mapeo de preguntas del caso $\rightarrow$ evidencia del aplicativo para el informe ejecutivo. |
| `anexo-D-supuestos-y-dudas.md` | Supuestos contables/financieros aplicados (`S1`–`S14`). |
| `anexo-E-caso-prueba-generico.md` | **Oráculo de pruebas #2:** Empresa ficticia (27 cuentas, ISR 30%, 3 productos) para validar que nada esté atado a Altamira. |

---

## 3. Arquitectura Técnica (`stack.md`)

* **Runtime y Servidor:** Bun + `Bun.serve` (sirve la API REST/JSON y los archivos estáticos compilados de Vite).
* **Frontend:** React + TypeScript (`tsc --strict`) + Vite + **Recharts** para visualización de datos.
* **Base de datos:** SQLite vía `bun:sqlite`.
* **ORM vs. SQL directo:**
  * **Drizzle ORM + Drizzle Kit:** Esquema de tablas, migraciones SQL, CRUD de empresas, cuentas, productos, parámetros y líneas base.
  * **SQL explícito parametrizado / TypeScript puro:** Motor de cálculo financiero, agregaciones por rubro, validaciones `VA-1`–`VA-9` y comparativas históricas.
* **Validación:** Zod en entradas de API y carga de casos de prueba.
* **Pruebas:** `bun:test` enfocado exclusivamente en validar motores de cálculo contra `anexo-A` y `anexo-E` y endpoints críticos (sin E2E ni suites pesadas).
* **Empaquetado:** `bun build --compile` (verificar desde fases tempranas que las migraciones SQL y el frontend compilado queden embebidos o accesibles desde el binario).

---

## 4. Estrategia de Orquestación y Subagentes

El **Agente Principal** actúa exclusivamente como arquitecto, coordinador y revisor de calidad. Toda ejecución operativa se delega siguiendo estas reglas de ahorro de consumo:

* **Modelos permitidos para subagentes:** Únicamente **GPT Terra**, **GPT Luna**, o los modelos gratuitos de OpenCode (**MiMo** y **DeepSeek**).
* **División del trabajo:**
  1. **Subagente de Exploración / Specs:** Lee los archivos `00`–`07` y `anexo-A`–`E` bajo demanda para extraer fórmulas y estructuras exactas sin saturar el contexto principal.
  2. **Subagente de Backend y Datos:** Implementa esquema Drizzle, migraciones, *seed* de Altamira (`anexo-B`) y caso genérico (`anexo-E`), y endpoints en `Bun.serve`.
  3. **Subagente de Motor Financiero:** Implementa las funciones puras y consultas SQL de cálculos (Módulos 1–7, validaciones y comparador Antes/Después) + tests unitarios en `bun:test` contra `anexo-A` y `anexo-E`.
  4. **Subagente de Frontend / UI:** Implementa las 10 pantallas y estados visuales definidos en `prompt_diseno_aplicativo_P3.md` usando React, TypeScript estricto y Recharts.

---

## 5. Orden de Ejecución Recomendado (Hitos)

1. **Hito 0 — Inicialización y estructura:** Verificar estado de Git, crear estructura de carpetas (`src/db`, `src/domain`, `src/api`, `src/web`, `tests`), instalar dependencias con `bun add` y configurar `tsconfig.json` en modo `strict`.
2. **Hito 1 — Base de datos y Seeds:** Definir esquema en Drizzle (`empresas`, `cuentas`, `productos`, `parametros`, `industria`, `linea_base`), generar migraciones e insertar datos iniciales de **Altamira** (`anexo-B`) y **Caso Genérico** (`anexo-E`).
3. **Hito 2 — Motor de cálculo y Validación contra Oráculos:** Implementar cálculos de estados financieros, 13 razones, Du Pont, análisis horizontal/vertical e indicadores a–g. Ejecutar `bun test` verificando **0 diferencias** frente a `anexo-A` y `anexo-E`.
4. **Hito 3 — Interfaz completa y modo proyector:** Construir las 10 pantallas de `prompt_diseno_aplicativo_P3.md`, barra superior fija, banner de descuadre no bloqueante, gráficos con Recharts y vista *Antes vs. Después*.
5. **Hito 4 — Exportación y Compilación Final:** Implementar exportación de reportes (`HTML`, `CSV`, `TXT`, `SVG`) y validar el ejecutable autocontenido con `bun build --compile`.

---

## 6. Criterios de Aceptación (Checklist antes de cerrar)

- [ ] `tsc --strict` pasa sin errores en frontend y backend.
- [ ] `bun test` confirma coincidencia exacta (0 diferencias) con `anexo-A-valores-referencia.md` (Altamira 2024 y 2025).
- [ ] `bun test` confirma coincidencia exacta (0 diferencias) con `anexo-E-caso-prueba-generico.md` (empresa genérica de 27 cuentas).
- [ ] Cambiar una cuenta en vivo actualiza instantáneamente todos los módulos y marca los cambios en *Antes vs. Después*.
- [ ] Provocar un descuadre muestra el banner rojo sin ocultar cálculos ni gráficos.
- [ ] El binario generado por `bun build --compile` arranca, sirve la interfaz y opera con SQLite de forma autónoma.