# 3. Qué significan los colores

## Semáforo (tarjeta ROE, tabla de razones)

| Color | Significado |
|---|---|
| Verde | Igual o mejor que el promedio de la industria |
| Amarillo | Peor que la industria, pero dentro del umbral permitido |
| Rojo | Peor que el umbral permitido |
| Gris | Sin referencia de industria, o razón **N/D** |

- El umbral es el parámetro **Umbral amarillo** (10 % por defecto).
- **N/D** aparece en gris cuando el denominador es 0 o negativo, o cuando falta
  el promedio de industria. Nunca es un número con el signo invertido.

## Cuadre del balance

- **Chip en la barra superior:** `✓ Balance cuadra` / `✗ Descuadre de US$ X`
  con el año afectado. Usa las validaciones 1 a 4.
- **Banner rojo:** aparece solo si hay descuadre, con la diferencia en US$.
- **El descuadre no bloquea:** las pantallas, tablas y gráficos siguen
  calculados y visibles. No hay ventanas modales que obliguen a corregir.

## Flechas de variación

- Las flechas ↑ / ↓ se colorean por **mejora o empeora**, no por subir o bajar:
  una razón que "mejora si baja" (p. ej. periodo promedio de cobranza) marca
  rojo cuando sube.

## Estado de lectura

- Aviso *"Los datos mostrados corresponden a una instantánea anterior"*:
  la lectura en pantalla es previa a un cambio; las cifras siguen visibles y
  el botón **Reintentar lecturas** las actualiza.
