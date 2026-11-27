# Anexo D — Supuestos y dudas para el profesor

## Supuestos que toman estos specs
| ID | Supuesto | Efecto con los datos del caso |
|:--|:--|:--|
| S1 | Saldos de fin de año para todas las razones (lo dice el enunciado) | — |
| S2 | ISR del estado de resultados = tasa × UAI (Altamira 25%). La diferencia con el rubro `ER-ISR` de la balanza se lleva a "ISR por pagar" para que el balance siga cuadrando cuando cambia una cuenta de resultados | Diferencia 0 |
| S3 | Si la UAI es ≤ 0, el ISR es 0 (no se registra crédito fiscal) | No aplica |
| S4 | Semáforo: verde ≥ industria, amarillo hasta 10% peor, rojo más de 10% peor. Umbral editable | 2025: 10 rojos, 3 amarillos |
| S5 | En el flujo, el préstamo bancario se mide sumando LP + porción corriente | 2024 igual al publicado; 2025 = +400,000 |
| S6 | Razón rápida = (AC − inventarios) ÷ PC, como Saxton. La versión que también resta pagados por anticipado se muestra como dato informativo | 0.93 (alternativa 0.89) |
| S7 | "Sin depreciación y amortización" (inciso 7a) = tampoco se deducen para ISR | UN 528,000; FO 88,000 |
| S8 | Du Pont descompuesto por sustitución secuencial margen → rotación → endeudamiento | −7.89 / −0.15 / +0.42 p.p. |
| S9 | Dividendos pagados = dividendos por pagar inicio + declarados − dividendos por pagar fin | 2024: 177,000; 2025: 89,000 |
| S10 | FEL = flujo de operación − compra de activos fijos − dividendos pagados (fórmula del enunciado para 2024, aplicada igual en 2025). La compra de intangibles no se resta | 2025: (669,500) |
| S11 | La venta de valores negociables y la variación de inversiones LP van en inversión (dato complementario 2.1) | +60,000 en 2025 |
| S12 | **Alcance genérico:** el aplicativo sirve para cualquier empresa comercial o industrial con la estructura de estados de Saxton, siempre que cada cuenta se clasifique en un rubro del catálogo (spec 01 §3). No cubre consolidación, moneda extranjera, impuestos diferidos ni varios periodos intermedios. | Altamira y anexo E |
| S13 | Las acciones en circulación pueden cambiar entre t−1 y t (dos parámetros). Variaciones de `CAP-SOCIAL` se tratan como emisión o recompra en financiamiento | Altamira: 200,000 ambos años; 0 |
| S14 | Si Δ depreciación acumulada ≠ gasto por depreciación (o igual en amortización), la diferencia se trata como baja de activos en inversión | Altamira y anexo E: 0 |

## Dudas para confirmar con el profesor
1. **Fecha de sustentación del segundo bloque:** dice "jueves 3 de noviembre de 2026", que fue martes y es anterior a la entrega. Probablemente es el **jueves 3 de diciembre**.
2. **P/U:** el caso no da precio de mercado. ¿Basta con dejarlo como entrada y explicarlo, o hay un precio que usar?
3. **Promedios de industria:** son levemente inconsistentes entre sí (4.5% × 1.25 = 5.6%, no 5.5%; 5.5% ÷ 0.5 = 11.0%, no 11.5%). No afecta el cálculo; conviene saberlo por si sale en la sustentación.
4. **FEL:** ¿se debe restar también la compra de intangibles? El enunciado no lo hace en 2024; estos specs mantienen esa fórmula.
5. **Razón rápida:** ¿definición de Saxton (solo resta inventarios)?
