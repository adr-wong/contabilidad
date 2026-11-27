# 07 · Entregables, pruebas de aceptación y plan

## 1. Entregables
| Entregable | Límite | Contenido mínimo |
|:--|:--|:--|
| Archivo del aplicativo | — | Menú principal + 7 módulos + prueba de validación 2024. Genérico (spec 01), con Altamira precargada y el caso del anexo E disponible. Funciona en la PC de la sustentación sin instalar nada raro. |
| Manual breve de uso | **≤ 3 páginas** | 1) Cómo abrir y navegar. 2) Dónde se capturan datos, cómo asignar el rubro a una cuenta y cómo capturar otra empresa; qué significan los colores. 3) Cómo cambiar una cuenta y leer la alerta. 4) Cómo restaurar Altamira y cargar el caso de prueba. 5) Qué contiene cada módulo (una línea por módulo). |
| Informe ejecutivo | **≤ 6 páginas** | Diagnóstico financiero de Altamira, recomendaciones a la gerencia y respuestas a las 7 preguntas (anexo C). Todas las cifras salen del aplicativo. |
| Sustentación | 10 min + 7 min de preguntas | Todos dominan el aplicativo; se ensayan los casos C1–C6 del spec 06. |

Fecha: entrega lunes **30-nov-2026 antes de las 18:00** (todos los grupos).

## 2. Pruebas de aceptación
| Grupo | Prueba | Criterio |
|:--|:--|:--|
| V-Genérico | Cargar el caso del anexo E (27 cuentas, ISR 30%, 3 productos) | Todas las cifras de E.2–E.4; validaciones en verde. Prueba que nada está atado a Altamira. |
| V-Estructura | Agregar, renombrar y reordenar cuentas | CA-1.5 y CA-1.6 del spec 01 |
| V-2024 | Reproducir los estados de 2024 publicados | UN 458,250; UPA 2.29; FO 734,250; inversión (330,000); financiamiento (277,000); neto 127,250; FEL 227,250; activos 6,985,250. 0 diferencias. |
| V-2025 | Anexo A completo | Todas las cifras de A.1–A.6 |
| V-Cuadre | VA-1 a VA-9 | Verdes con los datos originales |
| V-Recalc | Cambiar una entrada recalcula todo | Casos C1–C6 |
| V-SinDigitar | Revisión: ninguna celda de resultado tiene un número escrito | En Excel: Ir a especial → constantes, solo en hojas de entrada |
| V-Restaurar | Restaurar Altamira | Vuelve al anexo A |
| V-Menú | Navegación | Todos los módulos accesibles |

La prueba de validación 2024 se muestra en una pantalla propia: columna "publicado" (entrada), columna "calculado" (fórmula), columna "diferencia".

## 3. Plan sugerido (26 → 30 de noviembre)
| Día | Trabajo | Resultado |
|:--|:--|:--|
| Jue 26 | Elegir plataforma, diseño visual propio. Tabla de cuentas con rubro desplegable, catálogo de rubros, parámetros; cargar Altamira (anexo B). | Módulo 1 + VA-1/VA-2 |
| Vie 27 | Estado de resultados, balance, flujo 2024 y 2025. Prueba V-2024. | Módulos 2–4 validados |
| Sáb 28 | 13 razones, semáforo, Du Pont, horizontal/vertical, gráficos, módulo 7. | Módulos 5–7 contra anexo A |
| Dom 29 | Menú, restaurar, antes/después, casos C1–C6, **cargar el caso del anexo E**. Redactar manual e informe. | Aplicativo completo, borradores |
| Lun 30 | Revisión final, ensayo de sustentación con preguntas al azar. Entrega antes de las 18:00. | Entrega |

Sugerencia de reparto (4 integrantes): A — captura y estados; B — razones, Du Pont y módulo 7; C — horizontal/vertical, gráficos, menú; D — manual e informe. Todos ensayan los casos C1–C6.

## 4. Riesgo de "aplicativos idénticos"
Estos specs fijan **qué** calcular. El grupo debe decidir **cómo se ve**: nombres de hojas/pantallas, colores, distribución, textos de comentarios, gráficos elegidos. No copiar plantillas de otros grupos.
