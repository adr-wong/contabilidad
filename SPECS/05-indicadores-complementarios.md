# 05 · Módulo 7 — Indicadores complementarios (caps. 2 y 3)

Una sola hoja o pantalla con los 7 incisos, cada uno con su fórmula visible. Todas las tasas, acciones y promedios salen de los parámetros; las columnas de cifras son de Altamira. Cifras esperadas: anexo A.5 y A.6 (Altamira) y E.4 (caso genérico).

## a. Escudo fiscal de la depreciación
| Línea | Fórmula | 2025 |
|:--|:--|--:|
| Gasto no en efectivo | depreciación + amortización | 426,000 |
| Escudo fiscal | × tasa ISR (parámetro) | **106,500** |
| Utilidad neta sin esos gastos | UN + gasto × (1 − t) | 528,000 |
| Flujo de operación sin esos gastos | FO − escudo fiscal | 88,000 |

Explicación visible: sin depreciación la utilidad sería mayor, pero se pagaría más ISR y el efectivo **bajaría** en 106,500. Supuesto S7: "sin esos gastos" = sin deducirlos ni para efectos fiscales; todo lo demás igual.

## b. Costo de los gastos después de impuestos
| Gasto | Antes de ISR | Después de ISR (× (1 − tasa); Altamira 0.75) |
|:--|--:|--:|
| Intereses (`ER-INTERES`) | 214,000 | 160,500 |
| Arrendamientos (`ER-ARREND`) | 156,000 | 117,000 |
| **Total** | **370,000** | **277,500** |

## c. Valor en libros por acción y P/U
| Indicador | Fórmula | 2024 | 2025 |
|:--|:--|--:|--:|
| Valor en libros por acción | capital contable ÷ acciones del año | 16.88 | 17.51 |
| UPA | UN ÷ acciones | 2.29 | 1.04 |
| Dividendo por acción | dividendos declarados ÷ acciones | 0.915 | 0.415 |
| Razón de pago de dividendos | DPA ÷ UPA | 39.9% | 39.8% |
| P/U | precio de mercado ÷ UPA | N/D | N/D |
| Precio / valor en libros | precio ÷ valor en libros | N/D | N/D |

El caso no da precio de mercado. El precio es una **celda de entrada vacía** (E3); con un valor, el P/U se calcula. Nota en pantalla: "El caso no provee precio de mercado; se puede ingresar uno para ilustrar el cálculo".

## d. Conciliación de ventas por producto
Tabla de **N productos** (E4): una fila por producto con unidades × precio; participación = ventas del producto ÷ total. Si la tabla está vacía, el inciso muestra "sin datos de productos" y VA-6 no se evalúa. Ejemplo con Altamira:

| Producto | Unidades | Precio | Ventas | Participación |
|:--|--:|--:|--:|--:|
| Garrafones 5 gal | 1,160,000 | 4.50 | 5,220,000 | 54.72% |
| Cubetas industriales | 480,000 | 9.00 | 4,320,000 | 45.28% |
| **Total** | | | **9,540,000** | 100% |
| Ventas brutas de la balanza | | | 9,540,000 | |
| **Diferencia** | | | **0** ✓ | |

## e. Utilidad neta vs. flujo de operación
| | 2024 | 2025 |
|:--|--:|--:|
| Utilidad neta | 458,250 | 208,500 |
| Flujo neto de operación | 734,250 | 194,500 |
| Diferencia (FO − UN) | 276,000 | (14,000) |
| Gastos no en efectivo | 370,000 | 426,000 |
| Capital de trabajo neto | (94,000) | (440,000) |

Las **tres partidas de capital de trabajo que más explican** se eligen automáticamente por valor absoluto (función de ranking), no se escriben:
- 2025: inventarios (285,000) · CxC (267,000) · CxP +125,000.
- 2024: inventarios (85,000) · CxC (77,000) · CxP +45,000.

Mensaje clave para la pregunta 3: en 2025 la depreciación casi compensa el capital de trabajo, y la mayor absorción es inventario, seguida muy de cerca por CxC.

## f. Du Pont descompuesto
Método: **sustitución secuencial**, orden fijo margen → rotación → endeudamiento (supuesto S8). Con M = margen, R = rotación de activos totales, L = 1 ÷ (1 − D/A):

| Efecto | Fórmula | p.p. de ROE | % de ΔROE |
|:--|:--|--:|--:|
| Margen | (M₂₅ − M₂₄) × R₂₄ × L₂₄ | −7.89 | 103.5% |
| Rotación | M₂₅ × (R₂₅ − R₂₄) × L₂₄ | −0.15 | 2.0% |
| Endeudamiento | M₂₅ × R₂₅ × (L₂₅ − L₂₄) | +0.42 | −5.5% |
| **ΔROE total** | ROE₂₅ − ROE₂₄ | **−7.62** | 100% |

Control: la suma de los tres efectos = ΔROE exacto. Conclusión automática: "La caída del ROE es operativa (margen); el mayor endeudamiento la amortiguó ligeramente".

Mostrar el método en pantalla; si el profesor pregunta, el orden cambia el reparto pero no la conclusión.

## g. Costo de la política de crédito
| Línea | Fórmula | 2025 |
|:--|:--|--:|
| Ventas diarias | VN ÷ 360 | 25,863.89 |
| PPC real | razón 5 | 50.07 |
| PPC industria | promedio de industria de la razón 5 | 45 |
| **Efectivo inmovilizado** | (PPC − PPC industria) × ventas diarias | **131,125** |

Si el PPC real ≤ PPC industria, mostrar 0 y el texto "sin costo adicional". Si el PPC de industria está vacío, mostrar "sin referencia".

## Criterios de aceptación
- CA-7.1 Todos los incisos coinciden con el anexo A.6 (Altamira) y con E.4 (caso genérico, 3 productos, ISR 30%).
- CA-7.2 El top 3 del inciso e se recalcula al cambiar una entrada.
- CA-7.3 La suma de efectos del inciso f = ΔROE.
