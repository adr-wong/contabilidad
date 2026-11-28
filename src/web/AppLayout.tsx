import { useEffect, useRef, type ReactNode } from "react";
import type { EmpresaLeida } from "../api/consultas";
import { vistas, type Vista } from "./navegacion";

export interface AppLayoutProps {
  empresas: readonly EmpresaLeida[];
  empresaId: number | null;
  vista: Vista;
  onSeleccionarEmpresa: (id: number) => void;
  onNavegar: (vista: Vista) => void;
  estadoBalance?: ReactNode;
  banner?: ReactNode;
  selectorDisabled?: boolean;
  children: ReactNode;
}

export function observarCabecera(
  cabecera: Pick<HTMLElement, "getBoundingClientRect">,
  publicar: (altura: number) => void,
  entorno: { observar: (actualizar: () => void) => () => void },
): () => void {
  const actualizar = () => publicar(cabecera.getBoundingClientRect().height);
  actualizar();
  return entorno.observar(actualizar);
}

export function AppLayout({ empresas, empresaId, vista, onSeleccionarEmpresa, onNavegar, estadoBalance, banner, selectorDisabled, children }: AppLayoutProps) {
  const empresa = empresas.find((item) => item.id === empresaId);
  const wrapper = useRef<HTMLDivElement>(null);
  const cabecera = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const elemento = cabecera.current;
    const contenedor = wrapper.current;
    if (!elemento || !contenedor) return;
    return observarCabecera(elemento, (altura) => contenedor.style.setProperty("--altura-cabecera", `${altura}px`), {
      observar: (actualizar) => {
        if (typeof ResizeObserver !== "undefined") {
          const observador = new ResizeObserver(actualizar);
          observador.observe(elemento);
          return () => observador.disconnect();
        }
        window.addEventListener("resize", actualizar);
        return () => window.removeEventListener("resize", actualizar);
      },
    });
  }, []);
  useEffect(() => {
    if (cabecera.current && wrapper.current) wrapper.current.style.setProperty("--altura-cabecera", `${cabecera.current.getBoundingClientRect().height}px`);
  }, [banner]);
  const principal = useRef<HTMLElement>(null);
  useEffect(() => {
    const elemento = principal.current;
    if (!elemento || typeof MutationObserver === "undefined") return;
    const selector = ".menu-kpi, .indicador-tarjeta, .dupont-caja, caption";
    const marcar = () => {
      elemento.querySelectorAll<HTMLElement>(selector).forEach((nodo) => {
        if (banner) { nodo.classList.add("marca-descuadre"); nodo.title = "Calculado con balance descuadrado"; }
        else if (nodo.classList.contains("marca-descuadre")) { nodo.classList.remove("marca-descuadre"); nodo.removeAttribute("title"); }
      });
    };
    marcar();
    const observador = new MutationObserver(marcar);
    observador.observe(elemento, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, [banner]);
  return <div className="app-layout" ref={wrapper}>
    <div className="cabecera" ref={cabecera}>
      <header className="barra">
        <div className="identidad"><strong title={empresa?.nombre}>{empresa?.nombre ?? "Análisis financiero"}</strong><span>{empresa ? `${empresa.anioT} vs. ${empresa.anioT - 1}` : "Sin empresa seleccionada"}</span></div>
        <div className="controles">
          <label>Empresa <select title="Cambiar la empresa analizada" aria-label="Empresa" value={empresaId ?? ""} onChange={(event) => onSeleccionarEmpresa(Number(event.target.value))} disabled={!empresas.length || selectorDisabled}>
            {!empresa && <option value="">Sin empresas</option>}
            {empresas.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
          </select></label>
          <span className="estado" role="status" title="Estado de cuadre del balance">{estadoBalance ?? "Validando balance"}</span>
        </div>
      </header>
    </div>
    {banner && <div className="banner">{banner}</div>}
    <div className="estructura">
      <nav aria-label="Navegación principal"><ul>{vistas.map((item) => <li key={item.id}><button type="button" aria-current={vista === item.id ? "page" : undefined} onClick={() => onNavegar(item.id)}>{item.nombre}</button></li>)}</ul></nav>
      <main ref={principal} className={banner ? "con-descuadre" : undefined} data-aviso-descuadre={banner ? "Calculado con balance descuadrado" : undefined}>{children}</main>
    </div>
  </div>;
}
