/**
 * Acciones de datos de la API (Fase 4): importación, carga de casos y línea base.
 *
 * `manejarAcciones` es un handler puro sobre una conexión abierta: devuelve
 * `null` cuando la ruta no le pertenece para que `crearApi` continúe con las
 * lecturas. Usa Drizzle para el CRUD y no reimplementa ninguna fórmula: la
 * línea base se captura desde `calcularEmpresa`/`fijarLineaBase`.
 *
 * Contrato de errores: `{ error: { codigo, mensaje, detalles? } }`.
 * - 400 id inválido (no entero positivo seguro) o JSON malformado.
 * - 403 `Origin` distinto a la URL del servidor.
 * - 404 empresa inexistente.
 * - 405 método no admitido con cabecera `Allow`.
 * - 409 marcador de caso obsoleto (no se recrea ni se borra otra empresa).
 * - 415 cuerpo sin `application/json`.
 * - 422 JSON válido que no cumple el contrato Zod.
 */

import { eq } from "drizzle-orm";
import { z } from "zod";
import { datosEmpresaSchema } from "./contratos";
import {
  calcularEmpresa,
  leerDatosEmpresa,
  type Conexion,
} from "./consultas";
import {
  appMetadata,
  cuentas,
  empresas,
  industria,
  lineaBase,
  parametros,
  productos,
} from "../db/schema";
import { fijarLineaBase, leerLineaBase } from "../db/linea-base-repository";
import {
  insertarFixture,
  leerPropietarioFixture,
  restaurarFixture,
  restoreInitialFixture,
} from "../db/seed-loader";
import { genericFixture } from "../db/seed-fixtures";
import type { SnapshotLineaBase } from "../domain/comparador-linea-base";
import {
  idDesdeTexto,
  leerCuerpoJson,
  respuestaError,
  respuestaValidacion,
  validarOrigen,
} from "./http";

/** Clave propia que identifica el caso genérico aunque su nombre cambie. */
export const MARCADOR_CASO_GENERICO = "caso-generico-seeded-v1";

/** Cuerpo estricto de las acciones sin argumentos: exactamente `{}`. */
const cuerpoVacioSchema = z.strictObject({});

type RutaAccion =
  | { readonly tipo: "importar" }
  | { readonly tipo: "generico" }
  | { readonly tipo: "restaurarInicial" }
  | { readonly tipo: "lineaBase"; readonly empresaTexto: string };

interface MetodosRuta {
  readonly propios: readonly string[];
  readonly allow: string;
}

/** Reconoce únicamente las rutas de acciones; el resto devuelve `null`. */
function coincidirRuta(ruta: string): RutaAccion | null {
  if (ruta === "/api/importar") return { tipo: "importar" };
  if (ruta === "/api/casos/generico") return { tipo: "generico" };
  if (ruta === "/api/casos/restaurar-inicial") return { tipo: "restaurarInicial" };

  const linea = /^\/api\/empresas\/([^/]+)\/linea-base$/.exec(ruta);
  if (linea) return { tipo: "lineaBase", empresaTexto: linea[1]! };

  return null;
}

function metodosDe(ruta: RutaAccion): MetodosRuta {
  switch (ruta.tipo) {
    case "importar":
    case "generico":
    case "restaurarInicial":
      return { propios: ["POST"], allow: "POST" };
    case "lineaBase":
      return { propios: ["GET", "POST", "DELETE"], allow: "GET, POST, DELETE" };
  }
}

function idInvalido(): Response {
  return respuestaError(
    400,
    "ID_INVALIDO",
    "El identificador debe ser un entero positivo seguro",
  );
}

function noEncontrado(): Response {
  return respuestaError(404, "NO_ENCONTRADO", "Recurso no encontrado");
}

function metodoNoPermitido(allow: string): Response {
  return respuestaError(405, "METODO_NO_PERMITIDO", "Método no permitido", {
    headers: { Allow: allow },
  });
}

function conflicto(mensaje: string): Response {
  return respuestaError(409, "CONFLICTO", mensaje);
}

type LecturaVacia =
  | { readonly ok: true }
  | { readonly ok: false; readonly respuesta: Response };

/** Exige `application/json` y un cuerpo exactamente vacío (`{}`). */
async function leerCuerpoVacio(request: Request): Promise<LecturaVacia> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return { ok: false, respuesta: lectura.respuesta };
  const vacio = cuerpoVacioSchema.safeParse(lectura.valor);
  if (!vacio.success) {
    return { ok: false, respuesta: respuestaValidacion(vacio.error) };
  }
  return { ok: true };
}

function empresaExiste(conexion: Conexion, empresaId: number): boolean {
  return (
    conexion.db
      .select({ id: empresas.id })
      .from(empresas)
      .where(eq(empresas.id, empresaId))
      .get() !== undefined
  );
}

/** Error de dominio que la API traduce a 409 sin propagarse al 500 genérico. */
class ConflictoAccion extends Error {}

/**
 * Captura explícitamente el cálculo actual (aunque el balance no cuadre).
 * Solo se invoca al cargar/restaurar un fixture original o desde el POST
 * explícito de línea base; las ediciones nunca la tocan.
 */
function capturarBaseActual(
  conexion: Conexion,
  empresaId: number,
): SnapshotLineaBase | null {
  const actual = calcularEmpresa(conexion, empresaId);
  if (!actual) return null;
  return fijarLineaBase(conexion.sqlite, empresaId, {
    estadoResultados: actual.estadoResultados,
    razones: actual.razones,
    flujoEfectivo: actual.flujoEfectivo,
    balanceGeneral: actual.balanceGeneral,
  });
}

function respuestaDatos(conexion: Conexion, empresaId: number, status: number): Response {
  const datos = leerDatosEmpresa(conexion, empresaId);
  if (!datos) return noEncontrado();
  return Response.json(datos, { status });
}

/** Inserta una empresa nueva con todas sus filas (E1–E7) en una transacción. */
function importarEmpresa(
  conexion: Conexion,
  entrada: z.infer<typeof datosEmpresaSchema>,
): number {
  return conexion.db.transaction((tx) => {
    const [empresa] = tx
      .insert(empresas)
      .values(entrada.empresa)
      .returning({ id: empresas.id })
      .all();
    if (!empresa) throw new Error("No se pudo crear la empresa importada");
    const empresaId = empresa.id;

    if (entrada.cuentas.length > 0) {
      tx.insert(cuentas)
        .values(entrada.cuentas.map((fila) => ({ ...fila, empresaId })))
        .run();
    }
    if (entrada.productos.length > 0) {
      tx.insert(productos)
        .values(entrada.productos.map((fila) => ({ ...fila, empresaId })))
        .run();
    }
    tx.insert(parametros)
      .values({ ...entrada.parametros, empresaId })
      .run();
    if (entrada.industria.length > 0) {
      tx.insert(industria)
        .values(entrada.industria.map((fila) => ({ ...fila, empresaId })))
        .run();
    }

    return empresaId;
  });
}

async function manejarImportar(conexion: Conexion, request: Request): Promise<Response> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return lectura.respuesta;

  const entrada = datosEmpresaSchema.safeParse(lectura.valor);
  if (!entrada.success) return respuestaValidacion(entrada.error);

  const empresaId = importarEmpresa(conexion, entrada.data);
  return respuestaDatos(conexion, empresaId, 201);
}

/**
 * Carga el caso genérico original. La primera vez inserta SIEMPRE una empresa
 * nueva (nunca adopta una importada con el mismo nombre/año) y registra su
 * propiedad de origen; las siguientes restauran ese mismo id. Carga, marcador,
 * propiedad y captura de línea base forman una sola transacción: ante un fallo
 * no quedan filas huérfanas. Marcador o propiedad inválidos responden 409 sin
 * recrear ni borrar empresas ajenas.
 */
async function manejarGenerico(conexion: Conexion, request: Request): Promise<Response> {
  const lectura = await leerCuerpoVacio(request);
  if (!lectura.ok) return lectura.respuesta;

  try {
    const empresaId = conexion.db.transaction(() => {
      const guardado = conexion.db
        .select({ value: appMetadata.value })
        .from(appMetadata)
        .where(eq(appMetadata.key, MARCADOR_CASO_GENERICO))
        .get();

      let id: number;
      if (guardado) {
        const idMarcador = Number(guardado.value);
        if (!Number.isSafeInteger(idMarcador) || idMarcador <= 0) {
          throw new ConflictoAccion(
            "El marcador del caso genérico no identifica una empresa válida",
          );
        }
        if (!empresaExiste(conexion, idMarcador)) {
          throw new ConflictoAccion(
            "El marcador del caso genérico apunta a una empresa inexistente",
          );
        }
        if (leerPropietarioFixture(conexion.db, idMarcador) !== "generico") {
          throw new ConflictoAccion(
            "El marcador del caso genérico apunta a una empresa sin propiedad de origen verificable",
          );
        }
        id = idMarcador;
        restaurarFixture(conexion.db, id, genericFixture);
      } else {
        id = insertarFixture(conexion.db, genericFixture, "generico");
        conexion.db
          .insert(appMetadata)
          .values({ key: MARCADOR_CASO_GENERICO, value: String(id) })
          .run();
      }

      if (capturarBaseActual(conexion, id) === null) {
        throw new Error("La empresa genérica desapareció durante la carga");
      }
      return id;
    });

    return respuestaDatos(conexion, empresaId, 200);
  } catch (error) {
    if (error instanceof ConflictoAccion) return conflicto(error.message);
    throw error;
  }
}

/** Restaura el caso inicial (Altamira) y recaptura su línea base original. */
async function manejarRestaurarInicial(
  conexion: Conexion,
  request: Request,
): Promise<Response> {
  const lectura = await leerCuerpoVacio(request);
  if (!lectura.ok) return lectura.respuesta;

  try {
    const empresaId = conexion.db.transaction(() => {
      const { empresaId: id } = restoreInitialFixture(conexion.db);
      if (capturarBaseActual(conexion, id) === null) {
        throw new Error("La empresa inicial desapareció durante la restauración");
      }
      return id;
    });
    return respuestaDatos(conexion, empresaId, 200);
  } catch (error) {
    if (error instanceof Error && /marcador|propiedad de origen/i.test(error.message)) {
      return conflicto(error.message);
    }
    throw error;
  }
}

async function manejarLineaBase(
  conexion: Conexion,
  request: Request,
  empresaId: number,
): Promise<Response> {
  if (request.method === "GET") {
    return Response.json(leerLineaBase(conexion.sqlite, empresaId));
  }

  if (request.method === "DELETE") {
    conexion.db.delete(lineaBase).where(eq(lineaBase.empresaId, empresaId)).run();
    return new Response(null, { status: 204 });
  }

  const lectura = await leerCuerpoVacio(request);
  if (!lectura.ok) return lectura.respuesta;

  const snapshot = capturarBaseActual(conexion, empresaId);
  return snapshot ? Response.json(snapshot) : noEncontrado();
}

/**
 * Punto de entrada de las acciones. Devuelve `null` si la ruta no es propia,
 * para que el llamador continúe con las lecturas o ediciones.
 */
export async function manejarAcciones(
  conexion: Conexion,
  request: Request,
  ruta: string,
): Promise<Response | null> {
  const coincidencia = coincidirRuta(ruta);
  if (!coincidencia) return null;

  const { propios, allow } = metodosDe(coincidencia);
  if (!propios.includes(request.method)) return metodoNoPermitido(allow);

  if (request.method !== "GET") {
    const origen = validarOrigen(request);
    if (origen) return origen;
  }

  if (coincidencia.tipo === "importar") return manejarImportar(conexion, request);
  if (coincidencia.tipo === "generico") return manejarGenerico(conexion, request);
  if (coincidencia.tipo === "restaurarInicial") {
    return manejarRestaurarInicial(conexion, request);
  }

  const empresaId = idDesdeTexto(coincidencia.empresaTexto);
  if (empresaId === null) return idInvalido();
  if (!empresaExiste(conexion, empresaId)) return noEncontrado();

  return manejarLineaBase(conexion, request, empresaId);
}
