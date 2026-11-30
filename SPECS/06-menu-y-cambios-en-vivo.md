# 06 · Menú principal y cambios en vivo

## 1. Menú principal
Pantalla u hoja de inicio con:
- Nombre del grupo, integrantes y **nombre de la empresa cargada** (sale de E1; Altamira por defecto).
- Botones o enlaces a: 1 Captura · 2 Estado de resultados · 3 Balance · 4 Flujo de efectivo · 5 Razones y Du Pont · 6 Horizontal/vertical · 7 Indicadores complementarios · Prueba de validación 2024.
- Indicador de estado visible siempre: ✓ "Balance cuadra" / ✗ "Descuadre de US$ X".
- Cuatro cifras de resumen del año t: ventas netas, utilidad neta, ROE y flujo de efectivo libre.
- Enlaces "Restaurar Altamira" y "Cargar caso de prueba" (spec 01 §6).
- En cada pantalla, un botón para volver al menú.

## 2. Comportamiento ante cambios en vivo
Regla del enunciado: el profesor modifica una cuenta; el grupo **explica primero** qué razones cambian, en qué dirección y por qué, y **después** muestra el resultado.

Requisitos para que eso funcione:
| ID | Requisito |
|:--|:--|
| CV-1 | La cuenta se cambia en la pantalla de captura en un solo paso (escribir el número). |
| CV-2 | Todo se recalcula sin pulsar nada más (o con un solo botón "Recalcular" si la plataforma lo exige). |
| CV-3 | Si no cuadra, aparece la alerta con la diferencia, **pero los 7 módulos muestran resultados**. Nunca se bloquean pantallas ni se exige meter la contrapartida antes de ver resultados. |
| CV-4 | Opcional: el grupo puede escribir la contrapartida en la cuenta que corresponda (p. ej. Caja) para volver a cuadrar. |
| CV-5 | Una pantalla o bloque "Antes vs. después" que compara las 13 razones, UN, FO y FEL contra los valores originales del enunciado, con flecha ↑/↓. Se alimenta de una copia fija de los resultados originales (capturada con un botón "Fijar línea base" o calculada a partir de la hoja de datos originales). |
| CV-6 | "Restaurar Altamira" vuelve al anexo A. |
| CV-7 | El "Antes vs. después" compara contra la línea base del juego de datos cargado, no contra cifras fijas de Altamira. |

No se construye ninguna pantalla para registrar la predicción: se dice en voz alta.

## 3. Comportamiento sin contrapartida (comportamiento técnico a conocer)
Si se cambia una cuenta de balance sola, la cuenta cambia y el balance descuadra por esa cantidad. Si se cambia una cuenta de resultados sola, la utilidad neta cambia, las utilidades retenidas cambian y el balance descuadra por el efecto neto de impuestos... **salvo** que el ISR también se recalcula: la diferencia ISR calculado vs. rubro `ER-ISR` va a `PC-ISR` (supuesto S2). Por eso, con un cambio solo en intereses, el descuadre es el monto completo del cambio.

En el flujo de efectivo, un cambio sin contrapartida hace que la variación neta deje de coincidir con el cambio en Caja; esa diferencia se muestra en la conciliación.

## 4. Casos de ensayo con Altamira (hipotéticos; resultado verificado con script)
Son **pruebas propias del grupo**, no un requisito del enunciado: el profesor puede pedir otros cambios. Sirven para ensayar la explicación oral y para comprobar el recálculo. Se aplican sobre una copia de Altamira; después se pulsa "Restaurar Altamira".

**C1 · CxC comerciales +100,000 (1,335,000 → 1,435,000) sin contrapartida** — descuadre 100,000.
| Razón | Antes | Después | Por qué |
|:--|--:|--:|:--|
| Rotación CxC | 7.19 | 6.67 ↓ | CxC netas en el denominador |
| PPC | 50.07 | 53.94 ↑ | CxC netas en el numerador |
| Rotación activos totales | 1.19 | 1.18 ↓ | Activo total sube |
| ROA | 2.68% | 2.64% ↓ | Activo total sube |
| Circulante | 1.69 | 1.75 ↑ | AC sube |
| Rápida | 0.93 | 0.99 ↑ | AC sin inventarios sube |
| Deudas/activos | 55.07% | 54.37% ↓ | Activo sube, pasivo igual |
| Flujo de operación | 194,500 | 94,500 | ΔCxC absorbe 100,000 más |
| Costo de crédito (g) | 131,125 | 231,125 | PPC más alto |

**C2 · CxC +100,000 contra Caja (cobranza más lenta)** — cuadra. Solo cambian rotación CxC (6.67), PPC (53.94), FO (94,500), FEL (769,500 negativo) y el costo de crédito. Liquidez y endeudamiento no cambian (Caja baja lo mismo que sube CxC). Es el caso más didáctico.

**C3 · CxC +100,000 contra Ventas brutas (más ventas a crédito)** — cuadra. Margen 3.01% ↑, ROA 3.59% ↑, ROE 7.93% ↑, interés ganado 2.89 ↑, cargos fijos 2.09 ↑, rotación inventario 6.54 ↑, rotación CxC 6.75 ↓, PPC 53.36 ↑, rotación AT 1.192 ↓ (casi igual).

**C4 · Gastos por intereses +50,000 (214,000 → 264,000) sin contrapartida** — descuadre 50,000.
| Razón | Antes | Después | Por qué |
|:--|--:|--:|:--|
| UN | 208,500 | 171,000 | −50,000 × (1 − 25%) |
| Margen / ROA / ROE | 2.24% / 2.68% / 5.95% | 1.84% / 2.19% / 4.94% ↓ | UN baja |
| Interés ganado | 2.42 | 1.96 ↓ | UAII igual, intereses suben |
| Cargos fijos | 1.82 | 1.60 ↓ | Igual |
| Circulante / rápida | 1.69 / 0.93 | 1.71 / 0.94 ↑ | ISR por pagar baja 12,500 (efecto técnico) |
| Deudas/activos | 55.07% | 54.91% ↓ | ISR por pagar baja |
| UAII, rotaciones | — | sin cambio | Los intereses están debajo de la UAII |

**C5 · Intereses +50,000 contra Caja** — cuadra. Igual que C4 en rentabilidad y coberturas; además circulante 1.68 ↓, rápida 0.91 ↓, deudas/activos 55.26% ↑, rotación AT 1.20 ↑ (activo baja).

**C6 · Inventario de productos terminados +100,000 contra CxP** — cuadra. Rotación inventario 6.05 ↓, circulante 1.66 ↓, rápida 0.89 ↓, deudas/activos 55.64% ↑, ROA 2.64% ↓, rotación AT 1.18 ↓. UN y FO no cambian (el aumento de inventario lo financia el proveedor).

## 5. Criterios de aceptación
- CA-M.1 Desde el menú se llega a los 7 módulos y se vuelve en un clic.
- CA-M.2 Los casos C1 a C6 dan las cifras de esta tabla.
- CA-M.3 Con descuadre, ninguna pantalla queda vacía ni con error.
- CA-M.4 Con el caso del anexo E cargado, el menú muestra "Comercial Ejemplo, S.A." y sus cifras.
