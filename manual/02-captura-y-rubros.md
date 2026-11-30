# 2. Captura de datos y asignación de rubros

Pantalla **Captura**. Tiene cuatro bloques a la izquierda y, a la derecha, el
panel **Validaciones**, con el lema *"Las alertas no bloquean los resultados"*.
Agrupa las 9 validaciones en cuatro secciones con contador: **Alertas** (rojo),
**Avisos** (amarillo), **Cumplen** (verde) y **Sin datos o no aplica** (gris);
cada fila muestra `✓ Cumple`, `⚠ Aviso`, `✗ Alerta` o `Sin referencia`, y debajo
la diferencia en US$.

## Datos de la empresa y parámetros

- Empresa: nombre, año analizado (t), año t−1 y año t−2.
- Parámetros: tasa de ISR (%), días del año, acciones en circulación t y t−1,
  valor nominal, precio de mercado y umbral amarillo (%).
- *Precio de mercado*: si el caso no lo trae, déjelo vacío; los indicadores de
  P/U muestran "Ingrese precio de mercado".

## Tabla de cuentas

- Columnas: Cuenta · Rubro · Debe t · Haber t · Saldo t−1 · Saldo t−2 · Acciones.
- **Asignar rubro:** en la fila de la cuenta, abrir el desplegable *Rubro* y
  elegir el código del catálogo (`ER-` estado de resultados, `AC-` activos
  circulantes, `AF-` activos fijos, `OA-` otros activos, `PC-` pasivos
  circulantes, `PLP-` pasivos a largo plazo, `CAP-` capital).
- `Sin clasificar` no alimenta ningún módulo: la Validación 7 sale en rojo.
- **Agregar cuenta** (formulario al final de la tabla) y **Eliminar** por fila.
- Guarda **solo** al salir del campo o con `Enter`; no hay botón de "guardar".
  Si la escritura falla, aparece el mensaje de error con un botón **Reintentar**.

## Otros bloques

- **Ventas por producto:** N productos con unidades y precio (Validación 6).
- **Referencias de comparación:** 13 promedios de la industria y las 8 cifras
  publicadas de t−1 (Validación 9).

## Capturar otra empresa

Menú → *Empresa nueva* → nombre y año t → **Crear empresa**. Nace vacía:
captúrela en esta misma pantalla y el resto de los módulos la calculan.
