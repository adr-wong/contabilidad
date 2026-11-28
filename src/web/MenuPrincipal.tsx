import { useState, type FormEvent } from "react";
import type { ResultadoEmpresa } from "../api/consultas";
import { vistas, type Vista } from "./navegacion";
import { nombreValidacion } from "./nombre-validacion";

export interface MenuPrincipalProps {
  resultado: ResultadoEmpresa | null;
  onNavegar: (vista: Vista) => void;
  onRestaurar: () => void;
  onCargarCaso: () => void;
  onFijarLineaBase: () => void;
  onCrearEmpresa: (nombre: string, anioT: number) => void;
  onRecargar: () => void;
  ocupado: boolean;
  mensaje?: string;
  error?: string;
}

function leerIdentidad(clave: string): string {
  try { return localStorage.getItem(clave) ?? ""; } catch { return ""; }
}
function guardarIdentidad(clave: string, valor: string): void {
  try { localStorage.setItem(clave, valor); } catch { /* almacenamiento opcional */ }
}
function dinero(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return "N/D";
  const cifra = Math.abs(valor).toLocaleString("en-US", { maximumFractionDigits: 0 });
  return valor < 0 ? `−US$ ${cifra}` : `US$ ${cifra}`;
}
function porcentaje(valor: number | null | undefined): string {
  return valor == null || !Number.isFinite(valor) ? "N/D" : `${(valor * 100).toFixed(2)}%`;
}
function diferencia(actual: number | null | undefined, anterior: number | null | undefined, esRoe: boolean): string {
  if (actual == null || anterior == null || !Number.isFinite(actual) || !Number.isFinite(anterior)) return "N/D";
  const delta = actual - anterior;
  return esRoe ? `${(delta * 100).toFixed(2)} puntos porcentuales` : dinero(delta);
}

export function MenuPrincipal({ resultado, onNavegar, onRestaurar, onCargarCaso, onFijarLineaBase, onCrearEmpresa, onRecargar, ocupado, mensaje, error }: MenuPrincipalProps) {
  const [grupo, setGrupo] = useState(() => leerIdentidad("menu.grupo"));
  const [integrantes, setIntegrantes] = useState(() => leerIdentidad("menu.integrantes"));
  const [confirmacion, setConfirmacion] = useState<"restaurar" | "cargar" | null>(null);
  const [nombre, setNombre] = useState("");
  const [anio, setAnio] = useState("");
  const va9 = resultado?.validaciones.find((v) => v.id === "VA-9");
  const estadoVA9 = !va9 || !va9.aplica ? "Sin referencia" : va9.cumple ? "✓ 0 diferencias" : `✗ ${va9.numeroDiferencias} diferencias`;
  const roe = resultado?.razones.porCodigo.roe;
  const colorRoe = roe?.t.semaforo ?? "gris";
  const textoSemaforo = { verde: "Igual o mejor que la industria", amarillo: "Hasta el umbral permitido peor que la industria", rojo: "Peor que el umbral permitido", gris: "Sin referencia o N/D" };
  const tarjetas = [
    { nombre: "Ventas netas", actual: resultado?.estadoResultados.t.ventasNetas, anterior: resultado?.estadoResultados.t1.ventasNetas, formula: "Ventas brutas menos devoluciones sobre ventas." },
    { nombre: "Utilidad neta", actual: resultado?.estadoResultados.t.utilidadNeta, anterior: resultado?.estadoResultados.t1.utilidadNeta, formula: "Utilidad antes de impuestos menos impuesto sobre la renta." },
    { nombre: "ROE", actual: roe?.t.valor, anterior: roe?.t1.valor, formula: "Utilidad neta dividida entre capital contable.", esRoe: true },
    { nombre: "Flujo de efectivo libre", actual: resultado?.flujoEfectivo.t.flujoEfectivoLibre, anterior: resultado?.flujoEfectivo.t1.flujoEfectivoLibre, formula: "Flujo de operación menos compra de activos fijos menos dividendos pagados." },
  ];
  function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const numero = Number(anio);
    if (!ocupado && nombre.trim() && anio && Number.isSafeInteger(numero) && numero >= 3 && numero <= 9999) onCrearEmpresa(nombre.trim(), numero);
  }
  const textoVA9 = !va9 || !va9.aplica
    ? "Sin cifras publicadas del año anterior para comparar."
    : va9.cumple
      ? "Las cifras calculadas del año anterior coinciden con las publicadas."
      : `Hay ${va9.numeroDiferencias} diferencias entre las cifras calculadas y las publicadas del año anterior.`;
  const accesosRapidos = vistas.filter((vista) => vista.id === "captura" || vista.id === "razones" || vista.id === "comparacion");
  return <div className="menu-principal">
    <section className="menu-identidad" aria-label="Datos del grupo">
      <label>Grupo <input placeholder="Ej. Grupo 3" value={grupo} onChange={(e) => { setGrupo(e.target.value); guardarIdentidad("menu.grupo", e.target.value); }} /></label>
      <label>Integrantes <textarea rows={2} placeholder="Un nombre por línea" value={integrantes} onChange={(e) => { setIntegrantes(e.target.value); guardarIdentidad("menu.integrantes", e.target.value); }} /></label>
    </section>
    <section aria-label="Resumen financiero"><h2>Resumen {resultado?.empresa.anioT ?? ""}</h2>
      <div className="menu-kpis">{tarjetas.map((tarjeta) => {
        const negativo = typeof tarjeta.actual === "number" && tarjeta.actual < 0;
        return <article className="menu-kpi" key={tarjeta.nombre}>
        <div className="menu-kpi-cabecera"><h3>{tarjeta.nombre}</h3><details className="menu-formula"><summary aria-label={`Fórmula de ${tarjeta.nombre}`} title="Ver fórmula">ⓘ<span className="hv-oculto">Fórmula</span></summary><p>{tarjeta.formula}</p></details></div>
        <p className={`menu-cifra cifra${negativo ? " numero-negativo" : ""}`}>{tarjeta.esRoe ? porcentaje(tarjeta.actual) : dinero(tarjeta.actual)}</p>
        <p className="menu-kpi-variacion">Variación vs. {resultado ? resultado.empresa.anioT - 1 : "t−1"}: {diferencia(tarjeta.actual, tarjeta.anterior, !!tarjeta.esRoe)}</p>
        <p className={`menu-kpi-semaforo${tarjeta.esRoe ? ` semaforo-${colorRoe}` : ""}`}>{tarjeta.esRoe ? `Semáforo ${colorRoe}: ${textoSemaforo[colorRoe]}` : "\u00a0"}</p>
        {tarjeta.nombre === "Utilidad neta" && <p className="menu-chip badge" title={`${textoVA9} La validación 9 compara las cifras calculadas del año anterior con las cifras publicadas.`}>{nombreValidacion("VA-9")} (t−1): {estadoVA9}</p>}
      </article>; })}</div>
    </section>
    <section aria-label="Accesos rápidos"><h2>Accesos rápidos</h2><div className="accesos">{accesosRapidos.map((vista) => <button type="button" className="boton-acceso" key={vista.id} onClick={() => onNavegar(vista.id)}>{vista.nombre}</button>)}</div></section>
    <section className="menu-acciones" aria-label="Acciones de datos"><h2>Acciones de datos</h2>
      {mensaje && <p role="status">{mensaje}</p>}{error && <p role="alert">{error}</p>}{error?.includes("se aplicó") && <button type="button" className="boton-secundario" disabled={ocupado} onClick={onRecargar}>Recargar datos</button>}
      <div className="menu-botones"><button type="button" className="boton-secundario" disabled={ocupado} onClick={() => setConfirmacion("restaurar")}>Restaurar caso inicial</button><button type="button" className="boton-secundario" disabled={ocupado} onClick={() => setConfirmacion("cargar")}>Cargar caso de prueba</button><button type="button" className="boton-secundario" disabled={ocupado || !resultado} onClick={onFijarLineaBase}>Fijar línea base</button></div>
      <p>{resultado?.lineaBase ? "Línea base fijada; fecha no disponible." : "Sin línea base fijada."}</p>
      {confirmacion && <div className="menu-confirmacion"><p>Esta acción reemplazará los datos de su caso {confirmacion === "restaurar" ? "inicial" : "de prueba"}. ¿Desea continuar?</p><button type="button" className="boton-primario" disabled={ocupado} onClick={() => { if (confirmacion === "restaurar") onRestaurar(); else onCargarCaso(); setConfirmacion(null); }}>Confirmar</button> <button type="button" className="boton-terciario" disabled={ocupado} onClick={() => setConfirmacion(null)}>Cancelar</button></div>}
      <form onSubmit={crear}><h3>Empresa nueva</h3><label>Nombre <input required value={nombre} onChange={(e) => setNombre(e.target.value)} disabled={ocupado} /></label><label>Año t <input type="number" required min="3" max="9999" step="1" value={anio} onChange={(e) => setAnio(e.target.value)} disabled={ocupado} /></label><button type="submit" className="boton-primario" disabled={ocupado}>Crear empresa</button></form>
    </section>
  </div>;
}
