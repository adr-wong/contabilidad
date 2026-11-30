# 4. Cambiar una cuenta y leer la alerta

## Cambiar

1. Ir a **Captura** y editar la celda (nombre, rubro, Debe, Haber o saldos).
2. Al salir del campo el cambio **se guarda y todo se recalcula**; no hay que
   recargar ni volver a entrar a las demás pantallas.
3. Con esto se ejecuta la prueba *V-Recalc* (casos C1–C6): cambie un monto y
   muestre el Menú, el Estado de resultados, las Razones y el Flujo ya
   cambiados.

## Leer la alerta

- **Si el balance deja de cuadrar:** la barra superior cambia a
  `✗ Descuadre de US$ X` (con el año) y aparece el **banner rojo** con la
  diferencia. Es informativo: nada se deshabilita ni se oculta.
- **Panel de validaciones** (pantalla Captura): la validación afectada pasa a
  la sección **Alertas** con `✗ Alerta` y muestra la diferencia exacta en US$.
- **Si la lectura quedó vieja:** en las pantallas de resultado, aviso
  *"instantánea anterior"* con botón **Reintentar lecturas**; en Captura, aviso
  *"Los datos requieren confirmación mediante recarga; la edición está
  bloqueada"* con botón **Reintentar solo lectura**.
- Volver a `✓ Balance cuadra` = corregir la celda o usar **Restaurar caso
  inicial** (sección 5).

## Reglas útiles para la sustentación

- Ninguna cifra está digitada en las pantallas de resultado: todo sale de la
  base en tiempo real.
- Las alertas jamás tapan una tabla ni un gráfico.
