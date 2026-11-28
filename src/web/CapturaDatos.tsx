import type { DatosEmpresaLeidos, ResultadoEmpresa } from "../api/consultas";
import type { CuentaInput, EmpresaInput, IndustriaInput, ParametrosInput, ProductoInput } from "../api/contratos";
import { DatosYParametros } from "./DatosYParametros";
import { TablaCuentas } from "./TablaCuentas";
import { TablaProductos } from "./TablaProductos";
import { ReferenciasComparacion } from "./ReferenciasComparacion";
import { PanelValidaciones } from "./PanelValidaciones";

export interface CapturaDatosProps {
  empresaId: number;
  datos: DatosEmpresaLeidos;
  resultado: ResultadoEmpresa;
  ocupado: boolean;
  desactualizada: boolean;
  error: string;
  onReintentar: () => void;
  onEmpresa: (cambios: Partial<EmpresaInput>) => Promise<void>;
  onParametros: (cambios: Partial<ParametrosInput>) => Promise<void>;
  onCrearCuenta: (datos: CuentaInput) => Promise<void>;
  onActualizarCuenta: (id: number, cambios: Partial<CuentaInput>) => Promise<void>;
  onEliminarCuenta: (id: number) => Promise<void>;
  onCrearProducto: (datos: ProductoInput) => Promise<void>;
  onActualizarProducto: (id: number, cambios: Partial<ProductoInput>) => Promise<void>;
  onEliminarProducto: (id: number) => Promise<void>;
  onIndustria: (filas: readonly IndustriaInput[]) => Promise<void>;
  onPublicados: (cambios: Pick<ParametrosInput, "cifrasPublicadasT1">) => Promise<void>;
}

export function CapturaDatos(props: CapturaDatosProps) {
  const { datos, resultado } = props;
  const validacion = resultado.validaciones.find((item) => item.id === "VA-1");
  const total = validacion?.id === "VA-1" ? validacion : null;
  return <div className="captura-layout" aria-busy={props.ocupado || props.desactualizada}>
    {props.desactualizada && <div className="captura-recarga" role="alert"><p>{props.error || "Los datos requieren confirmación mediante recarga; la edición está bloqueada."}</p><button type="button" disabled={props.ocupado} onClick={props.onReintentar}>Reintentar solo lectura</button></div>}
    <div className="captura-formularios">
      <DatosYParametros empresa={datos.empresa} parametros={datos.parametros} ocupado={props.ocupado || props.desactualizada} onEmpresa={props.onEmpresa} onParametros={props.onParametros} />
      <TablaCuentas cuentas={datos.cuentas} anioT={datos.empresa.anioT} ocupado={props.ocupado || props.desactualizada} totales={total} onCrear={props.onCrearCuenta} onActualizar={props.onActualizarCuenta} onEliminar={props.onEliminarCuenta} />
      <TablaProductos productos={datos.productos} anioT={datos.empresa.anioT} ocupado={props.ocupado || props.desactualizada} conciliacion={resultado.indicadores.d} onCrear={props.onCrearProducto} onActualizar={props.onActualizarProducto} onEliminar={props.onEliminarProducto} />
      <ReferenciasComparacion empresaId={props.empresaId} anioT={datos.empresa.anioT} industria={datos.industria} cifrasPublicadasT1={datos.parametros.cifrasPublicadasT1} ocupado={props.ocupado || props.desactualizada} onIndustria={props.onIndustria} onPublicados={props.onPublicados} />
    </div>
    <PanelValidaciones resultado={resultado} />
  </div>;
}
