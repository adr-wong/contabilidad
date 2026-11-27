import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Configuracion de Vite (frontend React + Recharts).
 * - Raiz del frontend en `src/web` para mantener el codigo de aplicacion aislado de la raiz del repositorio.
 * - Salida compilada en `dist/web`, que Bun.serve expone como estaticos en produccion.
 */
export default defineConfig({
  root: "src/web",
  plugins: [react()],
  build: {
    outDir: "../../dist/web",
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
