# 03 · Módulo 5 — 13 razones, Du Pont, semáforo y comentarios (cap. 3)

## 1. Reglas generales (del enunciado, sección 3)
- Saldos de **fin de año** (no promedios).
- **Ventas netas** como numerador de todas las rotaciones.
- Cuentas por cobrar **netas de estimación**.
- Días del año = parámetro (Altamira 360).
- Se calculan para t−1 y t y se comparan con el promedio de la industria (celdas de entrada E5). Las columnas de cifras de esta tabla son de Altamira.

## 2. Fórmulas
| # | Razón | Categoría | Fórmula | Mejor si | Industria | 2024 | 2025 |
|:--|:--|:--|:--|:--:|--:|--:|--:|
| 1 | Margen de utilidad | Rentabilidad | UN ÷ VN | ↑ | 4.5% | 5.34% | 2.24% |
| 2 | ROA | Rentabilidad | UN ÷ activos totales | ↑ | 5.5% | 6.56% | 2.68% |
| 3 | ROE | Rentabilidad | UN ÷ capital contable | ↑ | 11.5% | 13.57% | 5.95% |
| 4 | Rotación de CxC | Utilización de activos | VN ÷ CxC netas | ↑ | 8.0 | 8.34 | 7.19 |
| 5 | Periodo promedio de cobranza | Utilización de activos | CxC netas ÷ (VN ÷ 360) | ↓ | 45 | 43.16 | 50.07 |
| 6 | Rotación del inventario | Utilización de activos | VN ÷ inventario total | ↑ | 7.0 | 7.42 | 6.47 |
| 7 | Rotación de activos fijos | Utilización de activos | VN ÷ activos fijos netos | ↑ | 2.4 | 2.30 | 2.26 |
| 8 | Rotación de activos totales | Utilización de activos | VN ÷ activos totales | ↑ | 1.25 | 1.23 | 1.19 |
| 9 | Razón circulante | Liquidez | AC ÷ PC | ↑ | 1.9 | 1.80 | 1.69 |
| 10 | Razón rápida | Liquidez | (AC − inventarios) ÷ PC | ↑ | 1.1 | 1.06 | 0.93 |
| 11 | Deudas a activos totales | Utilización de deudas | pasivo total ÷ activos totales | ↓ | 50% | 51.67% | 55.07% |
| 12 | Rotación del interés ganado | Utilización de deudas | UAII ÷ intereses | ↑ | 4.5 | 4.75 | 2.42 |
| 13 | Cobertura de cargos fijos | Utilización de deudas | (UAII + arrendamientos) ÷ (intereses + arrendamientos) | ↑ | 3.0 | 3.00 | 1.82 |

Notas:
- Activos fijos netos = `AF-BRUTO` − `AF-DEPACUM` (Altamira 4,123,000 en 2025). Otros activos no entran.
- Razón rápida: definición de Saxton (solo resta inventarios). Mostrar como dato informativo la versión que también resta gastos pagados por anticipado (0.89 en 2025) — supuesto S6.
- Cargos fijos = `ER-INTERES` + `ER-ARREND` (Altamira: dato complementario 2.1). Si la empresa no tiene arrendamientos, la razón 13 es igual a la 12.
- Si un denominador es 0, mostrar "N/D" en vez de error.
- Si un denominador es **negativo**, la razón tampoco está definida: un cociente con denominador negativo invierte el signo del resultado (p. ej. utilidad neta negativa ÷ ventas netas negativas daría un margen "positivo"). Se muestra **"N/D" con semáforo gris**, nunca un valor con el signo invertido ni un semáforo verde.
- Si el promedio de industria está vacío, la razón se calcula igual y el semáforo muestra "sin referencia" (gris); no cuenta en el comentario de su categoría.

## 3. Semáforo
Desviación favorable: `d = (razón − industria) ÷ industria` si "mejor si ↑", o `d = (industria − razón) ÷ industria` si "mejor si ↓".

| Color | Condición |
|:--|:--|
| 🟢 Verde | d ≥ 0 (igual o mejor que la industria) |
| 🟡 Amarillo | −umbral ≤ d < 0 (umbral = 10%, celda E6) |
| 🔴 Rojo | d < −umbral |
| ⚪ Gris | sin promedio de industria o razón N/D |

Se muestra para 2024 y 2025. Además, una flecha de tendencia 2024 → 2025 (mejora / empeora) usando la misma dirección "mejor si". Resultado esperado: anexo A.4 (Altamira 2025: 10 rojos, 3 amarillos, 0 verdes).

## 4. Du Pont
| Línea | Fórmula | 2024 | 2025 |
|:--|:--|--:|--:|
| Margen | UN ÷ VN | 5.34% | 2.24% |
| × Rotación de activos totales | VN ÷ AT | 1.2276 | 1.1947 |
| = ROA | margen × rotación | 6.56% | 2.68% |
| ÷ (1 − deudas/activos) | | 0.4833 | 0.4493 |
| = ROE | ROA ÷ (1 − D/A) | 13.57% | 5.95% |

Control: el ROE de Du Pont debe ser igual al ROE directo (razón 3) en ambos años. Mostrar ✓.

La descomposición de la variación (inciso 7f) está en el spec 05.

## 5. Comentario de interpretación por categoría
El enunciado pide "un comentario de interpretación por categoría". Requisitos:
- Un comentario por cada una de las 4 categorías.
- El comentario **cambia con los datos**: se arma con reglas a partir de los semáforos y tendencias, no es un texto fijo. Ejemplo de regla: "Si 2 o más razones de la categoría están en rojo en 2025 → 'Por debajo de la industria'; si la mayoría empeora vs. 2024 → 'en deterioro'".
- Debe citar las cifras y el nombre de la empresa (se arman con concatenación o plantillas); ningún comentario automático menciona "resina", "garrafones" u otro dato propio de Altamira: esa lectura va en el cuadro de texto libre o en el informe.
- Además, un cuadro de texto libre por categoría para que el grupo añada su lectura (es el único texto escrito a mano y no es un resultado numérico).

Comentarios esperados con los datos de Altamira (orientativos, el grupo los redacta con su estilo):
| Categoría | Lectura |
|:--|:--|
| Rentabilidad | Las tres razones pasan de superar la industria a quedar muy por debajo (margen 2.24% vs. 4.5%). Es la categoría que más empeora (promedio −57.8%). Causa: el costo de materiales sube de 40.0% a 42.0% de las ventas, los gastos de operación +13.7% y los intereses +29.7%. |
| Utilización de activos | El PPC sube a 50.07 días (industria 45) y la rotación de inventario cae a 6.47. Más capital inmovilizado en CxC e inventario. |
| Liquidez | Circulante 1.69 y rápida 0.93, ambas debajo de la industria; el aumento de deuda a corto plazo (documentos +170,000) pesa. |
| Utilización de deudas | Endeudamiento 55.07% y coberturas muy bajas (interés ganado 2.42 vs. 4.5; cargos fijos 1.82 vs. 3.0). Segunda categoría que más empeora. |

Criterio de "categoría que más empeora": promedio de las variaciones relativas favorables de sus razones (anexo A.4). Rentabilidad −57.82%; utilización de deudas −31.48%; utilización de activos −8.99%; liquidez −8.87%.

## 6. Criterios de aceptación
- CA-5.1 Las 13 razones de 2024 y 2025 coinciden con el anexo A.4 a 2 decimales.
- CA-5.2 Semáforo y flechas coinciden con el anexo A.4.
- CA-5.3 ROE Du Pont = ROE directo en ambos años.
- CA-5.4 Al cambiar una entrada, los comentarios automáticos cambian si cambian los colores.
- CA-5.5 Con el anexo E, las razones coinciden con E.3 y ROA y rotación de AF aparecen en gris.
