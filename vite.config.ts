import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** Origen exacto del backend local al que se reenvía `/api` en desarrollo. */
export const ORIGEN_BACKEND = "http://127.0.0.1:3000";

/** Único host loopback admitido para reescribir el `Origin` del proxy. */
const PATRON_HOST_LOOPBACK = /^127\.0\.0\.1(?::\d+)?$/;

/**
 * `true` solo cuando el `Origin` de entrada coincide exactamente con el
 * `Host` de la solicitud Vite y ese host es loopback permitido.
 *
 * Se compara contra el `Host` (no contra un puerto fijo) para tolerar el
 * puerto dinámico de Vite cuando `strictPort` es `false`.
 */
export function debeReescribirOrigen(
  origen: string | undefined,
  host: string | undefined,
): boolean {
  if (origen === undefined || host === undefined) return false;
  if (!PATRON_HOST_LOOPBACK.test(host)) return false;

  let origenUrl: URL;
  try {
    origenUrl = new URL(origen);
  } catch {
    return false;
  }
  if (origenUrl.protocol !== "http:") return false;
  if (origenUrl.hostname !== "127.0.0.1") return false;
  return origenUrl.host === host;
}

/** Escritura mínima sobre la solicitud saliente del proxy. */
export interface CuerpoSolicitudProxy {
  setHeader(nombre: string, valor: string): void;
}

/** Cabeceras mínimas necesarias de la solicitud entrante. */
export interface SolicitudProxy {
  readonly headers: {
    readonly origin?: string;
    readonly host?: string;
  };
}

/**
 * Reescribe `Origin` al origen del backend solo para el cliente Vite local.
 * Un `Origin` ajeno, ausente o no coincidente se deja intacto para que el
 * guard CSRF del backend lo rechace.
 */
export function reescribirOrigenProxy(
  proxyReq: CuerpoSolicitudProxy,
  req: SolicitudProxy,
  origenDestino: string,
): void {
  if (!debeReescribirOrigen(req.headers.origin, req.headers.host)) return;
  proxyReq.setHeader("origin", origenDestino);
}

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
    host: "127.0.0.1",
    port: 5173,
    strictPort: false,
    // El frontend consume la API same-origin en /api; en desarrollo se
    // reenvía al backend local de Bun para no depender de CORS ni de CDN.
    proxy: {
      "/api": {
        target: ORIGEN_BACKEND,
        changeOrigin: true,
        // El guard CSRF del backend exige que Origin coincida con su propio
        // origen. Se reescribe solo el Origin del Vite local exacto; los
        // orígenes ajenos o ausentes se reenvían intactos y siguen rechazándose.
        configure(proxyServidor) {
          proxyServidor.on("proxyReq", (proxyReq, req) => {
            reescribirOrigenProxy(proxyReq, req, ORIGEN_BACKEND);
          });
        },
      },
    },
  },
});
