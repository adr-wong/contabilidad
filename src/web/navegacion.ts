export const vistas = [
  { id: "menu", nombre: "Menú" },
  { id: "captura", nombre: "Captura" },
  { id: "resultados", nombre: "Estado de resultados" },
  { id: "balance", nombre: "Balance general" },
  { id: "flujo", nombre: "Flujo de efectivo" },
  { id: "razones", nombre: "Razones y Du Pont" },
  { id: "horizontal", nombre: "Horizontal/vertical" },
  { id: "indicadores", nombre: "Indicadores complementarios" },
  { id: "validacion", nombre: "Prueba de validación t−1" },
  { id: "comparacion", nombre: "Antes vs. después" },
] as const;

export type Vista = (typeof vistas)[number]["id"];
