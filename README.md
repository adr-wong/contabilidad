# Contabilidad

> **Proyecto académico para la evaluación «Parcial 3».**

Proyecto de sistema contable de partida doble en **TypeScript sobre Node.js**, con persistencia embebida en SQLite e interfaz web (React), para el caso **Industrias Plásticas Altamira, S.A.** Entrega prevista: **un ejecutable + un archivo `.db`**, sin servidor de base de datos ni instalación de runtime.

> **El stack está cerrado: no se implementa nada en C.** La norma vigente es [`General_P3_V2.md`](planteamiento/General_P3_V2.md). El diseño v3.2 conserva arquitectura y modelo compatibles, pero su alcance de capítulo 4 está superado por los [specs v1.1](planteamiento/specs/README.md).

## Alcance

- **Libros:** Catálogo de cuentas, Libro Diario, Libro Mayor, Cuentas T.
- **Estados financieros:** Balance General (comparativo), Estado de Resultados (con ISR y utilidad por acción), Flujo de Efectivo (método indirecto y flujo libre), Razones Financieras (13 razones + DuPont + semáforo vs. industria).
- **Análisis:** Horizontal y vertical con al menos dos gráficos, 13 razones comparadas con industria y DuPont.
- **Indicadores complementarios:** escudo fiscal y gastos después de ISR, valor en libros/UPA/DPA/P-U, conciliación de productos, puente UN/FEO, variación descompuesta del ROE y costo de la política de crédito.
- **Captura:** Cuentas 2024/2025 y datos complementarios por ejercicio, con alerta de cuadre; cambios de entradas en vivo con vista previa, sin editar ilegalmente el libro.
- **Herramientas accesorias:** sostenibilidad e intereses se conservan como extensión, fuera de los siete módulos evaluados en V2.
- **Arquitectura:** hexagonal — núcleo + contrato `core/api.ts` único; la interfaz web es un adaptador intercambiable.
- **Entregables:** aplicativo con menú principal, manual de máximo 3 páginas e informe ejecutivo de máximo 6 páginas, además de la sustentación.

## Estado

**Fase documental:** **12 specs activos v1.1**, adaptados el 2026-11-24 a General_P3_V2, para revisión y aprobación. Los antiguos specs 08/09 de proyección y sensibilidad están archivados. Todavía no se ha implementado la aplicación ni se han ejecutado pruebas de producto. Las verificaciones documentales y numéricas no equivalen a certificar software funcional.

La fuente normativa es `General_P3_V2.md`: **capítulos 2 y 3, siete módulos**. Retira proyección/RNF/sensibilidad y añade siete indicadores complementarios, cambios de entradas en vivo y siete preguntas obligatorias del informe. Los antecedentes no prevalecen sobre esta norma.

| Documento | Contenido |
|---|---|
| [`General_P3_V2.md`](planteamiento/General_P3_V2.md) | **Enunciado normativo vigente**, datos Altamira, indicadores y preguntas |
| [`General_P3.md`](planteamiento/General_P3.md) | Enunciado anterior, conservado como histórico |
| [`diseno-v3.md`](planteamiento/diseno-v3.md) | Arquitectura/modelo v3.2; alcance de capítulo 4 sustituido por V2/specs v1.1 |
| [`specs/README.md`](planteamiento/specs/README.md) | **Índice de 12 specs activos**, cobertura V2, decisiones y archivos históricos |
| [`requisitos.md`](planteamiento/requisitos.md) | Requisitos funcionales y no funcionales de origen; consultar prioridades del diseño/specs |

Los diseños anteriores en C y `validacion-requisitos.md` no forman parte de esta rama. Sus versiones publicadas permanecen en el [historial de Git](https://github.com/adr-wong/contabilidad/tree/c36951d6026b5be4eeafa64bdd2efb3dfb87f37f/planteamiento); si existen copias locales, `.gitignore` evita volver a incluirlas. Se conservan `requisitos.md`, el enunciado anterior y los specs archivados porque los documentos vigentes todavía los referencian como antecedentes.

**Reglas del caso:** USD, ISR 25 %, cobranza con 360 días, 50 cuentas 2025 y reproducción exacta de 2024. P/U se calcula solo cuando se aporta cotización por ejercicio; no se inventa precio de mercado. La evaluación de una cuenta desbalanceada mantiene la alerta y no agrega contrapartidas automáticamente.

**Por aprobar antes de implementar:** las precisiones C-01…C-11 del índice de specs, incluidos contratos asíncronos, sesiones por petición, cierres activos y métodos de los indicadores nuevos. Las adaptaciones de alcance no se confunden con un rediseño completo ya aprobado.

> **Limpieza pendiente (no bloquea):** recuperar el `Requisitos.txt` original, antecedente volcado en `requisitos.md`. Esto no sustituye la autoridad de `General_P3_V2.md`.

## Seguimiento del desarrollo

Rama documental: **`dev/specs-v3.2`**. Las **12 issues #2–#13 están actualizadas a V2**, con contratos, dependencias y aceptación: #9 cubre indicadores complementarios, #10 variaciones de entradas y #11 es extensión opcional. Todas siguen abiertas y sin declarar implementación completada. Los enlaces están en el [índice de specs](planteamiento/specs/README.md#9-seguimiento-en-github); la issue de revisión #1 conserva su descripción histórica y una nota con la documentación vigente.

Las issues están creadas; su asociación al tablero de GitHub Projects está pendiente de habilitar el permiso `project` del token de `gh`. No se consideran tareas implementadas por existir en el seguimiento.

## Próximos pasos

1. Revisar y aprobar los 12 specs y sus precisiones, y sincronizar el diseño con lo aprobado.
2. Elaborar planes de implementación con archivos, pruebas y comandos, siguiendo las dependencias y M0…M10 del índice.
3. Construir M0 y verificar temprano persistencia, HTTP y empaquetado; después avanzar por cortes funcionales con interfaz desde M1.
4. Validar Altamira e indicadores a–g, cambios en vivo, exportaciones y restauración; completar manual e informe con respuestas a las siete preguntas de §4.
