# 7. Anexo opcional — Exportar reportes

> Fuera de las 5 secciones del entregable. Borrar si no se necesita.

## Descargar un reporte

La API publica el estado completo de una empresa en cuatro formatos:

```
GET /api/empresas/1/exportar/html   → tabla HTML (informe visual)
GET /api/empresas/1/exportar/csv    → sección,ruta,valor  (RFC 4180)
GET /api/empresas/1/exportar/txt    → texto plano legible
GET /api/empresas/1/exportar/svg    → gráfico de barras del ROE
```

- Reemplace `1` por el id de la empresa (1 = Altamira, 2 = caso genérico).
- El navegador ofrece **Guardar como…** (cabecera `Content-Disposition`); el
  archivo se llama `empresa-<id>-<año>.<formato>`.
- No hay botón de exportación en la interfaz: se usa la dirección en el
  navegador o `curl -OJ`.
- Los textos exportados usan "Validación 1…9"; la sigla interna `VA-` no
  aparece en los reportes.

## Imprimir

- Abrir el reporte HTML y usar `Ctrl+P` / `Imprimir` del navegador.
- *Pendiente de confirmar:* la interfaz no tiene hoja de estilos de impresión
  propia; revisar el resultado en papel antes de prometerlo.
