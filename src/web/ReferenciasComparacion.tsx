import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { IndustriaLeida } from "../api/consultas";
import type { IndustriaInput, ParametrosInput } from "../api/contratos";
import type { CodigoRazon } from "../domain/razones";
import { CampoEditable } from "./CampoEditable";
import { nombreValidacion } from "./nombre-validacion";
import { crearStoreCampos, type EstadoCampo } from "./store-campo";

/**
 * Captura de referencias opcionales E5/E7.
 *
 * E5: los 13 promedios de industria; cualquier fila puede quedar vacía (sin
 * referencia). E7: las ocho cifras publicadas de t−1 que consume VA-9. No se
 * copian fórmulas ni se inventan valores: solo se presentan y convierten las
 * entradas que el usuario escribe.
 *
 * Los porcentajes se muestran en escala humana (0–100, sin límites impuestos)
 * y se persisten como fracción. Las claves publicadas desconocidas no se
 * borran en silencio: se muestran para editarlas o quitarlas explícitamente y
 * VA-9 las reporta mientras permanezcan.
 */

export interface IndicadorIndustria {
  readonly codigo: CodigoRazon;
  readonly nombre: string;
  readonly unidad: "%" | "días" | "veces";
  readonly esPorcentaje: boolean;
}

/** Copia fiel del catálogo de razones (spec 03 §2) para la captura E5. */
export const INDICADORES_INDUSTRIA: readonly IndicadorIndustria[] = [
  { codigo: "margenUtilidad", nombre: "Margen de utilidad", unidad: "%", esPorcentaje: true },
  { codigo: "roa", nombre: "ROA (rendimiento sobre activos)", unidad: "%", esPorcentaje: true },
  { codigo: "roe", nombre: "ROE (rendimiento sobre capital)", unidad: "%", esPorcentaje: true },
  { codigo: "rotacionCxc", nombre: "Rotación de cuentas por cobrar", unidad: "veces", esPorcentaje: false },
  { codigo: "periodoPromedioCobranza", nombre: "Periodo promedio de cobranza", unidad: "días", esPorcentaje: false },
  { codigo: "rotacionInventario", nombre: "Rotación del inventario", unidad: "veces", esPorcentaje: false },
  { codigo: "rotacionActivosFijos", nombre: "Rotación de activos fijos", unidad: "veces", esPorcentaje: false },
  { codigo: "rotacionActivosTotales", nombre: "Rotación de activos totales", unidad: "veces", esPorcentaje: false },
  { codigo: "razonCirculante", nombre: "Razón circulante", unidad: "veces", esPorcentaje: false },
  { codigo: "razonRapida", nombre: "Razón rápida (prueba del ácido)", unidad: "veces", esPorcentaje: false },
  { codigo: "deudasActivos", nombre: "Deudas a activos totales", unidad: "%", esPorcentaje: true },
  { codigo: "interesGanado", nombre: "Rotación del interés ganado", unidad: "veces", esPorcentaje: false },
  { codigo: "coberturaCargosFijos", nombre: "Cobertura de cargos fijos", unidad: "veces", esPorcentaje: false },
];

export interface ClavePublicadaUI {
  readonly clave: string;
  readonly etiqueta: string;
  readonly unidad: "US$" | "UPA";
}

/** Las ocho claves del catálogo VA-9 (sin importar el motor de cálculo). */
export const CLAVES_PUBLICADAS_UI: readonly ClavePublicadaUI[] = [
  { clave: "utilidadNeta", etiqueta: "Utilidad neta", unidad: "US$" },
  { clave: "utilidadPorAccion", etiqueta: "Utilidad por acción", unidad: "UPA" },
  { clave: "flujoOperacion", etiqueta: "Flujo neto de operación", unidad: "US$" },
  { clave: "flujoInversion", etiqueta: "Flujo neto de inversión", unidad: "US$" },
  { clave: "flujoFinanciamiento", etiqueta: "Flujo neto de financiamiento", unidad: "US$" },
  { clave: "variacionNetaEfectivo", etiqueta: "Variación neta de efectivo", unidad: "US$" },
  { clave: "flujoEfectivoLibre", etiqueta: "Flujo de efectivo libre", unidad: "US$" },
  { clave: "totalActivos", etiqueta: "Total activos", unidad: "US$" },
];

const CLAVES_CONOCIDAS = new Set(CLAVES_PUBLICADAS_UI.map((fila) => fila.clave));

export type ResultadoReferencia = { ok: true; valor: number | null } | { ok: false; error: string };

/**
 * Texto de presentación de una referencia. `null` es vacío (sin referencia) y
 * `0` es un cero capturado. Los porcentajes se expresan ×100 sin redondear;
 * `toPrecision(15)` elimina el ruido binario sin anular valores pequeños.
 */
export function mostrarReferencia(valor: number | null, esPorcentaje: boolean): string {
  if (valor === null) return "";
  if (!esPorcentaje) return String(valor);
  return String(Number((valor * 100).toPrecision(15)));
}

/**
 * Convierte un borrador a número persistible. Vacío ⇒ `null` (referencia
 * ausente). Cualquier número finito se acepta, incluidos negativos: el contrato
 * de industria/publicados no impone rangos. Los porcentajes se dividen entre
 * 100 para guardarse como fracción.
 */
export function convertirReferencia(texto: string, esPorcentaje: boolean): ResultadoReferencia {
  if (!texto.trim()) return { ok: true, valor: null };
  const valor = Number(texto);
  if (!Number.isFinite(valor)) return { ok: false, error: "Ingrese un número finito válido" };
  return { ok: true, valor: esPorcentaje ? valor / 100 : valor };
}

/** Valores iniciales/de sincronización de las 13 filas de industria. */
export function valoresIndustria(industria: readonly IndustriaLeida[]): Record<string, string> {
  const porCodigo = new Map(industria.map((fila) => [fila.indicador, fila.valor]));
  return Object.fromEntries(
    INDICADORES_INDUSTRIA.map((meta) => [
      meta.codigo,
      mostrarReferencia(porCodigo.get(meta.codigo) ?? null, meta.esPorcentaje),
    ]),
  );
}

/** Valores iniciales/de sincronización de las cifras publicadas (claves dinámicas). */
export function valoresPublicadas(
  cifras: ParametrosInput["cifrasPublicadasT1"],
): Record<string, string> {
  const mapa = cifras ?? {};
  const entradas: [string, string][] = CLAVES_PUBLICADAS_UI.map((fila) => [
    fila.clave,
    mostrarReferencia(Object.hasOwn(mapa, fila.clave) ? mapa[fila.clave] ?? null : null, false),
  ]);
  for (const [clave, valor] of Object.entries(mapa)) {
    if (!CLAVES_CONOCIDAS.has(clave)) entradas.push([clave, mostrarReferencia(valor, false)]);
  }
  // `Object.fromEntries` crea propiedades propias: `__proto__`, `constructor`
  // y `toString` se conservan como datos y nunca mutan el prototipo.
  return Object.fromEntries(entradas);
}

type Confirmados = Readonly<Record<string, string>>;

/** Lectura de un valor confirmado; solo cuenta como propio (nunca heredado). */
function convertirConfirmado(
  confirmados: Confirmados,
  clave: string,
  esPorcentaje: boolean,
): number | null | undefined {
  if (!Object.hasOwn(confirmados, clave)) return undefined;
  const convertido = convertirReferencia(confirmados[clave] ?? "", esPorcentaje);
  return convertido.ok ? convertido.valor : undefined;
}

/**
 * Cuerpo completo de `PUT /industria`: las 13 filas en orden de catálogo y
 * solo `{ indicador, valor }`. Los valores provienen de la copia confirmada del
 * store (que conserva lo guardado aunque las props estén atrasadas) y del valor
 * recién editado. Nunca se envían borradores ajenos, válidos o inválidos; si el
 * store no conoce una fila, se usa la prop como respaldo.
 */
export function construirFilasIndustria(
  industria: readonly IndustriaLeida[],
  confirmados: Confirmados,
  editado?: { readonly codigo: string; readonly valor: number | null },
): IndustriaInput[] {
  const porCodigo = new Map(industria.map((fila) => [fila.indicador, fila.valor]));
  return INDICADORES_INDUSTRIA.map((meta) => {
    if (editado && editado.codigo === meta.codigo) {
      return { indicador: meta.codigo, valor: editado.valor };
    }
    const convertido = convertirConfirmado(confirmados, meta.codigo, meta.esPorcentaje);
    const valor = convertido === undefined ? (porCodigo.get(meta.codigo) ?? null) : convertido;
    return { indicador: meta.codigo, valor };
  });
}

/**
 * Mapa completo de cifras publicadas para `PATCH /parametros`. Conserva las
 * claves conocidas y desconocidas confirmadas del store; un valor `null` en la
 * clave editada la elimina. Un borrador ajeno nunca se persiste implícitamente.
 * Un mapa resultante vacío se envía como `null` (nunca 0).
 */
export function construirCifrasPublicadas(
  publicadas: Readonly<Record<string, number>> | null | undefined,
  confirmados: Confirmados,
  editado?: { readonly clave: string; readonly valor: number | null },
): Record<string, number> | null {
  const originales = publicadas ?? {};
  const claves = new Set<string>([
    ...Object.keys(originales),
    ...Object.keys(confirmados),
    ...(editado ? [editado.clave] : []),
  ]);
  const entradas: [string, number][] = [];

  for (const clave of claves) {
    if (editado && editado.clave === clave) {
      if (editado.valor !== null) entradas.push([clave, editado.valor]);
      continue;
    }
    const convertido = convertirConfirmado(confirmados, clave, false);
    if (convertido !== undefined) {
      if (convertido !== null) entradas.push([clave, convertido]);
      continue;
    }
    if (!Object.hasOwn(originales, clave)) continue;
    const original = originales[clave];
    if (original !== undefined) entradas.push([clave, original]);
  }

  // `Object.fromEntries` conserva como propiedades propias claves reservadas
  // como `__proto__`, sin reasignarlas sobre el prototipo del mapa.
  return entradas.length === 0 ? null : Object.fromEntries(entradas);
}

interface Props {
  empresaId: number;
  anioT: number;
  industria: readonly IndustriaLeida[];
  cifrasPublicadasT1: ParametrosInput["cifrasPublicadasT1"];
  ocupado: boolean;
  onIndustria: (filas: readonly IndustriaInput[]) => Promise<void>;
  onPublicados: (cambios: Pick<ParametrosInput, "cifrasPublicadasT1">) => Promise<void>;
}

const ESTADO_VACIO: EstadoCampo = { borrador: "", sucio: false, guardando: false, error: "" };

export function ReferenciasComparacion({
  empresaId,
  anioT,
  industria,
  cifrasPublicadasT1,
  ocupado,
  onIndustria,
  onPublicados,
}: Props) {
  const claveIndustria = INDICADORES_INDUSTRIA.map((meta) => {
    const fila = industria.find((actual) => actual.indicador === meta.codigo);
    return `${meta.codigo}:${fila?.valor ?? "null"}`;
  }).join("|");
  const clavePublicadas = JSON.stringify(
    Object.entries(cifrasPublicadasT1 ?? {}).sort(([a], [b]) => a.localeCompare(b)),
  );

  // El store se memoriza por empresa: los callbacks inestables no lo reinician.
  const storeIndustria = useMemo(() => crearStoreCampos<string>(valoresIndustria(industria)), [empresaId]);
  const storePublicadas = useMemo(
    () => crearStoreCampos<string>(valoresPublicadas(cifrasPublicadasT1)),
    [empresaId],
  );
  const snapIndustria = useSyncExternalStore(
    storeIndustria.subscribe,
    storeIndustria.getSnapshot,
    storeIndustria.getSnapshot,
  );
  const snapPublicadas = useSyncExternalStore(
    storePublicadas.subscribe,
    storePublicadas.getSnapshot,
    storePublicadas.getSnapshot,
  );

  useEffect(() => {
    storeIndustria.sincronizar(valoresIndustria(industria));
  }, [storeIndustria, claveIndustria]);

  useEffect(() => {
    storePublicadas.sincronizarClaves(valoresPublicadas(cifrasPublicadasT1));
  }, [storePublicadas, clavePublicadas]);

  const persistirIndustria = (meta: IndicadorIndustria) => async (texto: string) => {
    const convertido = convertirReferencia(texto, meta.esPorcentaje);
    if (!convertido.ok) throw new Error(convertido.error);
    const filas = construirFilasIndustria(industria, storeIndustria.valoresConfirmados(), {
      codigo: meta.codigo,
      valor: convertido.valor,
    });
    await onIndustria(filas);
    return mostrarReferencia(convertido.valor, meta.esPorcentaje);
  };

  const persistirPublicada = (clave: string) => async (texto: string) => {
    const convertido = convertirReferencia(texto, false);
    if (!convertido.ok) throw new Error(convertido.error);
    const cifras = construirCifrasPublicadas(cifrasPublicadasT1, storePublicadas.valoresConfirmados(), {
      clave,
      valor: convertido.valor,
    });
    await onPublicados({ cifrasPublicadasT1: cifras });
    return mostrarReferencia(convertido.valor, false);
  };

  const campoIndustria = (meta: IndicadorIndustria) => {
    const bloqueado = ocupado || snapIndustria.ocupado;
    return (
      <CampoEditable
        key={meta.codigo}
        id={`industria-${meta.codigo}`}
        etiqueta={meta.nombre}
        estado={snapIndustria.campos[meta.codigo] ?? ESTADO_VACIO}
        tipo="number"
        inputMode="decimal"
        step="any"
        disabled={bloqueado}
        onEditar={(valor) => {
          storeIndustria.editar(meta.codigo, valor, !bloqueado);
        }}
        onGuardar={() => {
          void storeIndustria.guardar(meta.codigo, persistirIndustria(meta), !ocupado);
        }}
      />
    );
  };

  const campoPublicada = (clave: string, etiqueta: string, id: string) => {
    const bloqueado = ocupado || snapPublicadas.ocupado;
    return (
      <CampoEditable
        key={clave}
        id={id}
        etiqueta={etiqueta}
        estado={snapPublicadas.campos[clave] ?? ESTADO_VACIO}
        tipo="number"
        inputMode="decimal"
        step="any"
        disabled={bloqueado}
        onEditar={(valor) => {
          storePublicadas.editar(clave, valor, !bloqueado);
        }}
        onGuardar={() => {
          void storePublicadas.guardar(clave, persistirPublicada(clave), !ocupado);
        }}
      />
    );
  };

  const quitarExtra = (clave: string) => {
    if (ocupado || snapPublicadas.ocupado) return;
    storePublicadas.editar(clave, "", true);
    void storePublicadas.guardar(clave, persistirPublicada(clave), !ocupado);
  };

  const extras = Object.keys(cifrasPublicadasT1 ?? {}).filter((clave) => !CLAVES_CONOCIDAS.has(clave));

  return (
    <section className="referencias">
      <h2>Referencias de comparación</h2>

      <fieldset className="referencias-grupo">
        <legend>Promedios de industria (E5, opcional)</legend>
        <p className="referencias-ayuda">
          Cualquier referencia puede quedar vacía: la razón se calcula igual y su semáforo
          muestra «sin referencia».
        </p>
        <div className="referencias-desplazamiento">
          <table className="referencias-tabla">
            <thead>
              <tr>
                <th scope="col" className="texto">Código</th>
                <th scope="col" className="texto">Indicador y referencia</th>
                <th scope="col" className="texto">Unidad</th>
              </tr>
            </thead>
            <tbody>
              {INDICADORES_INDUSTRIA.map((meta) => (
                <tr key={meta.codigo}>
                  <th scope="row"><code>{meta.codigo}</code></th>
                  <td>{campoIndustria(meta)}</td>
                  <td>{meta.unidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </fieldset>

      <fieldset className="referencias-grupo">
        <legend>Cifras publicadas del año t−1 (E7, opcional)</legend>
        <p className="referencias-ayuda">
          Año t−1: <strong>{anioT - 1}</strong>. Deje una cifra vacía para no compararla;
          vaciar una cifra publicada la elimina del conjunto (no se envía como 0).
        </p>
        <div className="referencias-desplazamiento">
          <table className="referencias-tabla">
            <thead>
              <tr>
                <th scope="col" className="texto">Clave</th>
                <th scope="col">Cifra publicada</th>
                <th scope="col" className="texto">Unidad</th>
              </tr>
            </thead>
            <tbody>
              {CLAVES_PUBLICADAS_UI.map((meta) => (
                <tr key={meta.clave}>
                  <th scope="row"><code>{meta.clave}</code></th>
                  <td>{campoPublicada(meta.clave, meta.etiqueta, `publicado-${meta.clave}`)}</td>
                  <td>{meta.unidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {extras.length > 0 && (
          <div className="referencias-extras">
            <h3>Claves publicadas no reconocidas</h3>
            <p role="status">
              Se conservan para no borrar datos. La {nombreValidacion("VA-9").toLowerCase()} las reporta como claves desconocidas
              mientras permanezcan; puede corregirlas o quitarlas explícitamente.
            </p>
            {extras.map((clave, indice) => (
              <div className="referencias-extra" key={clave}>
                {campoPublicada(clave, `Clave desconocida «${clave}»`, `publicado-extra-${indice}`)}
                <button
                  type="button"
                  disabled={ocupado || snapPublicadas.ocupado}
                  onClick={() => {
                    quitarExtra(clave);
                  }}
                >
                  Quitar «{clave}»
                </button>
              </div>
            ))}
          </div>
        )}
      </fieldset>
    </section>
  );
}
