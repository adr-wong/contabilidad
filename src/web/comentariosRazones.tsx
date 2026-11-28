/**
 * Pantalla 5.5 (parte 3) — Comentarios de interpretación por categoría con
 * lectura libre del grupo (spec 03 §5).
 *
 * Reglas de presentación:
 *
 * - Los comentarios automáticos, sus categorías, el promedio de cambio
 *   favorable y la categoría que más empeora **salen del backend**
 *   (`resultado.comentarios`, tipo `AnalisisCategorias`). La vista publica el
 *   texto del backend tal cual: no redacta interpretaciones propias, no
 *   recalcula promedios y no inventa cifras.
 * - Junto a cada comentario hay un **cuadro de texto libre** para la lectura
 *   del grupo (spec 03 §5: "es el único texto escrito a mano"). Ese texto:
 *   - vive solo en el navegador (`localStorage`), nunca se envía al backend
 *     ni se guarda en la base de datos;
 *   - se aísla por empresa **y** por categoría, de modo que la lectura de una
 *     empresa nunca aparece en otra;
 *   - se conserva al navegar dentro de la aplicación y al recargar la
 *     página, porque vive en el almacenamiento local;
 *   - degrada sin romper: si el almacenamiento no existe o falla (cuota,
 *     permisos), la lectura sigue visible en pantalla y se informa del fallo.
 * - **No se sobrescribe un texto guardado sin saber qué había.** La lectura
 *   del almacenamiento es un resultado tipado (éxito o fallo con motivo): un
 *   fallo de lectura ya no se confunde con "no había texto guardado". Mientras
 *   la lectura no termina bien, el modelo **no escribe** nada: el texto que
 *   el usuario escriba se queda como borrador en pantalla. Si al reintentar la
 *   lectura aparece un texto previo, ese texto se muestra y el borrador se
 *   conserva sin guardar, y hace falta una acción explícita
 *   («Reemplazar lectura guardada») para pisarlo.
 * - Al cambiar de empresa se relee el almacenamiento de la empresa nueva: la
 *   lectura de la empresa anterior nunca se muestra antes de leer la nueva.
 *   Para lograrlo, la sección interna se monta con `key` por empresa, así que
 *   sus cuadros de texto nacen vacíos en cada cambio de empresa.
 * - Sin resultado no se pintan comentarios ni cuadros vacíos: se muestra un
 *   estado explícito de vacío. Un descuadre o una validación fallida nunca
 *   bloquea la vista.
 * - No hay valores fijos, ni nombres de empresa, ni recursos externos: todo lo
 *   publicado sale de los datos recibidos.
 */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import type { ResultadoEmpresa } from "../api/consultas";
import { formatearRazon } from "./TablaRazones";

/**
 * Almacén de texto del navegador. Es un contrato mínimo para poder inyectar
 * un almacén falso en las pruebas y para tratar `localStorage` sin acoplar la
 * vista a la API del navegador.
 */
export interface AlmacenTexto {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

/** Prefijo de las claves: aísla estas lecturas de cualquier otro dato local. */
export const PREFIJO_CLAVE_COMENTARIOS = "analisis-financiero.comentarios-razones";

/**
 * Clave de almacenamiento de la lectura de una categoría de una empresa.
 * Incluye ambas partes, así que una empresa nunca lee lo de otra y una
 * categoría nunca lee lo de otra.
 */
export function claveComentario(empresaId: number, categoria: string): string {
  return `${PREFIJO_CLAVE_COMENTARIOS}.empresa-${empresaId}.categoria-${encodeURIComponent(categoria)}`;
}

/**
 * Almacén local del navegador, o `null` si no está disponible (SSR, permisos,
 * modo privado). Nunca lanza: el acceso al almacenamiento va protegido.
 */
export function obtenerAlmacenLocal(): AlmacenTexto | null {
  try {
    const global = globalThis as { localStorage?: AlmacenTexto };
    const almacen = global.localStorage;
    if (
      !almacen ||
      typeof almacen.getItem !== "function" ||
      typeof almacen.setItem !== "function"
    ) {
      return null;
    }
    return almacen;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Lectura y escritura tipadas                                                 */
/* -------------------------------------------------------------------------- */

/** Motivos por los que la lectura puede fallar. */
export type MotivoFalloLectura = "almacen-no-disponible" | "error-lectura";

/** Motivos por los que la escritura puede fallar. */
export type MotivoFalloEscritura = "almacen-no-disponible" | "error-escritura";

/**
 * Resultado tipado de la lectura.
 *
 * Antes devolvía una cadena vacía ante cualquier fallo, y eso confundía
 * "no había nada guardado" con "no se pudo leer". Ahora el fallo es explícito
 * y lleva su motivo, de modo que la vista puede avisar y bloquear la
 * escritura hasta saber qué hay guardado.
 */
export type ResultadoLectura =
  | { readonly ok: true; readonly texto: string }
  | { readonly ok: false; readonly motivo: MotivoFalloLectura };

/** Resultado tipado de la escritura. */
export type ResultadoEscritura =
  | { readonly ok: true }
  | { readonly ok: false; readonly motivo: MotivoFalloEscritura };

/**
 * Lee la lectura libre de una categoría.
 *
 * - Sin almacén → fallo tipado `almacen-no-disponible`.
 * - Si `getItem` lanza → fallo tipado `error-lectura`.
 * - En ningún caso se borra lo que hubiera guardado.
 */
export function leerComentario(
  empresaId: number,
  categoria: string,
  almacen: AlmacenTexto | null,
): ResultadoLectura {
  if (!almacen) return { ok: false, motivo: "almacen-no-disponible" };
  try {
    const valor = almacen.getItem(claveComentario(empresaId, categoria));
    return { ok: true, texto: typeof valor === "string" ? valor : "" };
  } catch {
    return { ok: false, motivo: "error-lectura" };
  }
}

/**
 * Guarda la lectura libre de una categoría.
 *
 * Si no hay almacén o la escritura falla, devuelve el fallo **sin borrar** lo
 * que ya estuviera guardado: la vista mantiene el texto en pantalla e informa
 * del fallo.
 */
export function guardarComentario(
  empresaId: number,
  categoria: string,
  texto: string,
  almacen: AlmacenTexto | null,
): ResultadoEscritura {
  if (!almacen) return { ok: false, motivo: "almacen-no-disponible" };
  try {
    almacen.setItem(claveComentario(empresaId, categoria), texto);
    return { ok: true };
  } catch {
    return { ok: false, motivo: "error-escritura" };
  }
}

/* -------------------------------------------------------------------------- */
/* Avisos                                                                      */
/* -------------------------------------------------------------------------- */

/** Aviso de lectura fallida por error del almacenamiento. */
export const AVISO_LECTURA_FALLIDA =
  "No se pudo leer la lectura guardada de esta categoría: el almacenamiento local falló. El texto anterior no se sobrescribirá.";

/** Aviso de lectura fallida porque no hay almacenamiento local. */
export const AVISO_LECTURA_SIN_ALMACEN =
  "No se pudo leer la lectura guardada de esta categoría: el almacenamiento local no está disponible. El texto anterior no se sobrescribirá.";

/** Aviso de lectura recuperada con un texto previo que hay que confirmar. */
export const AVISO_CONFIRMAR_REEMPLAZO =
  "Se recuperó el texto anterior de esta categoría. Su borrador no se ha guardado: el texto anterior no se sobrescribirá hasta que confirme el reemplazo.";

/** Aviso de un borrador escrito antes de poder leer el almacenamiento. */
export const AVISO_BORRADOR_SIN_GUARDAR =
  "El texto escrito todavía no está guardado: primero debe completarse la lectura del almacenamiento local.";

/** Aviso de error de escritura. */
export const AVISO_ERROR_ESCRITURA =
  "No se pudo guardar la lectura en este navegador. El texto sigue visible en pantalla, pero se perderá al recargar.";

/** Aviso de escritura imposible porque no hay almacenamiento local. */
export const AVISO_ERROR_ESCRITURA_SIN_ALMACEN =
  "No se pudo guardar la lectura: el almacenamiento local no está disponible. El texto sigue visible en pantalla, pero se perderá al recargar.";

/* -------------------------------------------------------------------------- */
/* Modelo de la lectura (el que consume la vista)                              */
/* -------------------------------------------------------------------------- */

/** Fase de la lectura del almacenamiento local. */
export type FaseLectura = "pendiente" | "leida" | "error-lectura";

/**
 * Estado del modelo de la lectura libre de una categoría.
 *
 * - `texto`: lo que se ve en el cuadro de texto (el guardado o el borrador).
 * - `textoPrevio`: lo que se sabe que hay guardado; `null` mientras no se ha
 *   leído con éxito (o sea: no se sabe qué hay, y por eso no se escribe).
 * - `sucio`: el texto visible no está guardado (o no se sabe si lo está).
 * - `requiereConfirmacion`: hay un texto guardado y un borrador del usuario:
 *   hace falta una acción explícita para reemplazar el guardado.
 */
export interface EstadoLectura {
  readonly fase: FaseLectura;
  readonly texto: string;
  readonly textoPrevio: string | null;
  readonly sucio: boolean;
  readonly requiereConfirmacion: boolean;
  readonly avisoLectura: string | null;
  readonly avisoEscritura: string | null;
}

/**
 * Modelo de la lectura libre de una categoría.
 *
 * Es el mismo objeto que la vista consume con `useSyncExternalStore`, así que
 * lo que prueban las pruebas es lo que hace la pantalla.
 *
 * Reglas:
 *
 * 1. Mientras la lectura no haya terminado bien (`fase !== "leida"`) no se
 *    escribe nada: el texto del usuario queda como borrador en pantalla.
 * 2. Si la lectura termina bien y **no** había texto guardado, el borrador
 *    pendiente se puede guardar (no hay nada que perder).
 * 3. Si la lectura termina bien y **había** texto guardado, y había un
 *    borrador escrito sin conocer el guardado, no se pisa nada: se publica el
 *    texto previo, se conserva el borrador y se exige la acción explícita
 *    `reemplazarLecturaGuardada()`.
 * 4. Un fallo de escritura se conserva y se informa: el texto sigue en
 *    pantalla y lo que había guardado no se toca.
 */
export function crearStoreLecturaComentario(
  empresaId: number,
  categoria: string,
  almacen: AlmacenTexto | null,
) {
  let snapshot: EstadoLectura = {
    fase: "pendiente",
    texto: "",
    textoPrevio: null,
    sucio: false,
    requiereConfirmacion: false,
    avisoLectura: null,
    avisoEscritura: null,
  };
  const listeners = new Set<() => void>();
  const publicar = (cambios: Partial<EstadoLectura>): void => {
    snapshot = { ...snapshot, ...cambios };
    listeners.forEach((listener) => listener());
  };

  /** Escribe el texto y refleja el resultado (éxito o error) en el estado. */
  const escribir = (valor: string): boolean => {
    const resultado = guardarComentario(empresaId, categoria, valor, almacen);
    if (resultado.ok) {
      publicar({ textoPrevio: valor, sucio: false, avisoEscritura: null });
      return true;
    }
    publicar({
      avisoEscritura:
        resultado.motivo === "almacen-no-disponible"
          ? AVISO_ERROR_ESCRITURA_SIN_ALMACEN
          : AVISO_ERROR_ESCRITURA,
    });
    return false;
  };

  /** Lee el almacenamiento y actualiza el estado según el resultado. */
  const leer = (): void => {
    const resultado = leerComentario(empresaId, categoria, almacen);
    if (!resultado.ok) {
      // No se sabe qué hay guardado: se avisa y no se escribe nada.
      publicar({
        fase: "error-lectura",
        textoPrevio: null,
        // No se sabe qué hay guardado: se descarta cualquier conflicto previo
        // para no ofrecer "reemplazar" sobre un texto que no se pudo leer.
        requiereConfirmacion: false,
        avisoLectura:
          resultado.motivo === "almacen-no-disponible"
            ? AVISO_LECTURA_SIN_ALMACEN
            : AVISO_LECTURA_FALLIDA,
      });
      return;
    }

    const previo = resultado.texto;
    if (!snapshot.sucio) {
      publicar({
        fase: "leida",
        texto: previo,
        textoPrevio: previo,
        requiereConfirmacion: false,
        avisoLectura: null,
        avisoEscritura: null,
      });
      return;
    }

    if (previo !== "") {
      // Hay texto guardado y el borrador se escribió sin conocerlo: no se pisa.
      publicar({
        fase: "leida",
        textoPrevio: previo,
        requiereConfirmacion: true,
        avisoLectura: AVISO_CONFIRMAR_REEMPLAZO,
        avisoEscritura: null,
      });
      return;
    }

    // No había texto guardado: el borrador se puede guardar sin perder nada.
    escribir(snapshot.texto);
    publicar({ fase: "leida", requiereConfirmacion: false, avisoLectura: null });
  };

  /** Edita el texto del cuadro. Solo escribe si la lectura terminó bien. */
  const editar = (valor: string): void => {
    if (snapshot.fase !== "leida") {
      // Sin lectura correcta no se escribe nada: el texto queda como borrador
      // y se avisa de que todavía no está guardado.
      publicar({
        texto: valor,
        sucio: true,
        avisoEscritura:
          almacen === null
            ? AVISO_ERROR_ESCRITURA_SIN_ALMACEN
            : AVISO_BORRADOR_SIN_GUARDAR,
      });
      return;
    }
    publicar({ texto: valor, sucio: true, avisoEscritura: null });
    if (snapshot.requiereConfirmacion) return;
    escribir(valor);
  };

  /** Acción explícita del usuario: reemplaza la lectura guardada. */
  const reemplazarLecturaGuardada = (): boolean => {
    if (!snapshot.requiereConfirmacion) return false;
    const guardado = escribir(snapshot.texto);
    if (guardado) publicar({ requiereConfirmacion: false, avisoLectura: null });
    return guardado;
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: (): EstadoLectura => snapshot,
    leer,
    editar,
    reemplazarLecturaGuardada,
  };
}

/** Datos mínimos que necesita la vista, ya calculados por el backend. */
export interface ComentariosRazonesProps {
  readonly resultado: Pick<ResultadoEmpresa, "empresa" | "comentarios"> | null;
  /**
   * Almacén de texto inyectable. `undefined` usa el `localStorage` del
   * navegador; `null` desactiva el almacenamiento local (la lectura sigue
   * siendo editable en pantalla, pero no se conserva).
   */
  readonly almacen?: AlmacenTexto | null;
}

/** Identificador legible y estable a partir de la categoría. */
function slugCategoria(categoria: string): string {
  const base = categoria
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.length > 0 ? base : "categoria";
}

/** Props de la vista presentacional de la lectura libre. */
export interface VistaLecturaGrupoProps {
  readonly estado: EstadoLectura;
  readonly categoria: string;
  readonly idBase: string;
  readonly onEditar: (valor: string) => void;
  readonly onReintentar: () => void;
  readonly onReemplazar: () => void;
}

/**
 * Vista presentacional del cuadro de texto libre.
 *
 * Publica el estado del modelo tal cual: el texto, el aviso de lectura
 * fallida con su botón de reintento, el texto anterior recuperado con la
 * acción explícita para reemplazarlo y el aviso de error de escritura.
 */
export function VistaLecturaGrupo({
  estado,
  categoria,
  idBase,
  onEditar,
  onReintentar,
  onReemplazar,
}: VistaLecturaGrupoProps) {
  const idTexto = `${idBase}-texto`;
  const idNota = `${idBase}-nota`;
  const idAviso = `${idBase}-aviso`;
  const idPrevio = `${idBase}-previo`;
  const idReintentar = `${idBase}-reintentar`;
  const idReemplazar = `${idBase}-reemplazar`;

  const manejarCambio = (evento: ChangeEvent<HTMLTextAreaElement>): void => {
    onEditar(evento.target.value);
  };

  return (
    <div className="comentario-libre">
      <label className="comentario-libre-etiqueta" htmlFor={idTexto}>
        Lectura del grupo · {categoria}
      </label>
      <textarea
        id={idTexto}
        className="comentario-libre-area"
        value={estado.texto}
        rows={4}
        onChange={manejarCambio}
        aria-label={`Lectura del grupo para la categoría ${categoria}`}
        aria-describedby={idNota}
        placeholder="Escriba aquí la lectura del grupo"
      />
      <p className="reporte-nota comentario-libre-nota" id={idNota}>
        Texto local del navegador: no se envía al aplicativo y no se guarda en la
        base de datos. Se conserva por empresa y por categoría.
      </p>
      {estado.avisoLectura !== null && (
        <div className="comentario-error" role="alert" id={idAviso}>
          <p>{estado.avisoLectura}</p>
          {estado.fase === "error-lectura" && (
            <button type="button" id={idReintentar} onClick={onReintentar}>
              Reintentar lectura
            </button>
          )}
        </div>
      )}
      {estado.requiereConfirmacion && (
        <div className="comentario-error" role="alert" id={idPrevio}>
          <p>
            Lectura guardada anteriormente en esta categoría: {estado.textoPrevio ?? ""}
          </p>
          <button type="button" id={idReemplazar} onClick={onReemplazar}>
            Reemplazar lectura guardada
          </button>
        </div>
      )}
      {estado.avisoEscritura !== null && (
        <p className="comentario-error" role="alert">
          {estado.avisoEscritura}
        </p>
      )}
    </div>
  );
}

/**
 * Cuadro de texto libre de una categoría, conectado al modelo.
 *
 * - Nace vacío y se rellena desde el almacenamiento local en un efecto, de
 *   modo que nunca muestra antes el texto de otra empresa o de otro momento.
 * - Cada cambio del usuario lo lleva al modelo, que decide si puede guardarse
 *   (solo si la lectura terminó bien y no hace falta confirmación).
 * - Si el almacenamiento falla, el texto permanece en pantalla y se avisa.
 */
function LecturaGrupo({
  empresaId,
  categoria,
  almacen,
  idBase,
}: {
  readonly empresaId: number;
  readonly categoria: string;
  readonly almacen: AlmacenTexto | null;
  readonly idBase: string;
}) {
  const store = useMemo(
    () => crearStoreLecturaComentario(empresaId, categoria, almacen),
    [empresaId, categoria, almacen],
  );
  const estado = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  // La lectura ocurre en un efecto: nunca en el render (y nunca en SSR).
  const leido = useRef<ReturnType<typeof crearStoreLecturaComentario> | null>(null);
  useEffect(() => {
    if (leido.current === store) return;
    leido.current = store;
    store.leer();
  }, [store]);

  return (
    <VistaLecturaGrupo
      estado={estado}
      categoria={categoria}
      idBase={idBase}
      onEditar={(valor) => store.editar(valor)}
      onReintentar={() => store.leer()}
      onReemplazar={() => store.reemplazarLecturaGuardada()}
    />
  );
}

/**
 * Sección de comentarios de una empresa concreta.
 *
 * Se monta con `key` = id de empresa desde el componente público: al cambiar
 * de empresa se vuelve a montar y sus cuadros de texto nacen vacíos, así que
 * la lectura de la empresa anterior nunca se muestra ni se guarda sobre la
 * nueva.
 */
function ComentariosDeEmpresa({
  resultado,
  almacen,
}: {
  readonly resultado: Pick<ResultadoEmpresa, "empresa" | "comentarios">;
  readonly almacen?: AlmacenTexto | null;
}) {
  // El almacén se resuelve una vez por montaje: su identidad es estable, así
  // que el efecto de lectura no se repite por culpa de una referencia nueva.
  const [tienda, setTienda] = useState<AlmacenTexto | null>(() =>
    almacen === undefined ? obtenerAlmacenLocal() : almacen,
  );

  // Si se inyecta otro almacén después del montaje, se adopta; el anterior
  // queda sin efecto y no se borra lo que tuviera guardado.
  useEffect(() => {
    if (almacen !== undefined && almacen !== tienda) setTienda(almacen);
  }, [almacen, tienda]);

  const { empresa, comentarios } = resultado;
  const anioT = empresa.anioT;
  const lista = comentarios.comentarios;
  const idTitulo = `comentarios-razones-titulo-${empresa.id}`;

  return (
    <section
      className="reporte comentarios-razones"
      aria-labelledby={idTitulo}
    >
      <div className="reporte-encabezado">
        <h2 id={idTitulo}>Comentarios de interpretación por categoría</h2>
        <p>
          {empresa.nombre} · {anioT} y {anioT - 1}
        </p>
      </div>

      <p className="reporte-nota">
        Los comentarios automáticos, el promedio de cambio favorable y la
        categoría que más empeora los calcula el backend: esta vista los
        publica sin recalcularlos.
      </p>

      {comentarios.categoriaQueMasEmpeora !== null && (
        <p className="comentarios-peor" role="status">
          Categoría que más empeora: {comentarios.categoriaQueMasEmpeora}
        </p>
      )}

      {lista.length === 0 ? (
        <p className="reporte-vacio" role="status">
          No hay comentarios calculados para esta empresa.
        </p>
      ) : (
        <div className="comentarios-lista">
          {lista.map((comentario, indice) => {
            const idBase = `comentario-${empresa.id}-${slugCategoria(comentario.categoria)}-${indice}`;
            const esLaQueMasEmpeora =
              comentarios.categoriaQueMasEmpeora === comentario.categoria;
            return (
              <article
                key={idBase}
                className="comentario-categoria"
                aria-labelledby={`${idBase}-titulo`}
              >
                <h3 id={`${idBase}-titulo`} className="comentario-titulo">
                  {comentario.categoria}
                  {esLaQueMasEmpeora && (
                    <span className="comentario-insignia">Categoría que más empeora</span>
                  )}
                </h3>

                <p className="comentario-texto">{comentario.texto}</p>

                <p className="comentario-promedio">
                  Promedio de cambio favorable:{" "}
                  <strong>{formatearRazon(comentario.promedioCambio, true)}</strong>
                </p>

                <LecturaGrupo
                  empresaId={empresa.id}
                  categoria={comentario.categoria}
                  almacen={tienda}
                  idBase={idBase}
                />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function ComentariosRazones({ resultado, almacen }: ComentariosRazonesProps) {
  if (!resultado) {
    return (
      <p className="reporte-vacio" role="status">
        No hay resultados disponibles para mostrar los comentarios por categoría.
        Seleccione una empresa o espere a que terminen de cargarse los datos.
      </p>
    );
  }

  return (
    <ComentariosDeEmpresa
      key={resultado.empresa.id}
      resultado={resultado}
      almacen={almacen}
    />
  );
}
