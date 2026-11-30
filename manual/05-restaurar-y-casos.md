# 5. Restaurar Altamira y cargar el caso de prueba

Todo está en **Menú → Acciones de datos**. Las dos primeras acciones piden
confirmación en pantalla (*"Esta acción reemplazará los datos de su caso…"*)
con botones **Confirmar** y **Cancelar**.

| Botón | Qué hace |
|---|---|
| **Restaurar caso inicial** | Repone el caso precargado (Altamira): sus 50 cuentas, parámetros, productos, referencias de industria y cifras publicadas de t−1, y vuelve a seleccionarlo. |
| **Cargar caso de prueba** | Crea/selecciona el caso genérico (**Comercial Ejemplo, S.A.**: 27 cuentas, ISR 30 %, 3 productos). Sirve para demostrar que nada está atado a Altamira. |
| **Fijar línea base** | Captura el estado actual para compararlo en **Antes vs. después**. |
| **Crear empresa** | Nombre + año t → empresa vacía para capturar un caso nuevo. |

- El **selector de la barra superior** cambia entre las empresas cargadas.
- Debajo de los botones el estado de la línea base: *"Sin línea base fijada."*
  o *"Línea base fijada; fecha no disponible."* Se vuelve a fijar cuando se
  quiera un nuevo punto de comparación.

## Comprobación rápida

- Tras **Restaurar caso inicial**: Altamira con `✓ Balance cuadra` y las
  **Validaciones 1 a 9 en verde**.
- Tras **Cargar caso de prueba**: el caso genérico con **8 validaciones en
  verde** y la Validación 9 en *Sin referencia* (no trae cifras publicadas).
