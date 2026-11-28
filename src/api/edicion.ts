/**
 * Mutaciones de captura de la API (Fase 4).
 *
 * `manejarEdicion` es un handler puro sobre una conexión abierta: devuelve
 * `null` cuando la ruta no le pertenece para que `crearApi` continúe con las
 * lecturas. Usa Drizzle para el CRUD, aislando siempre por `empresaId + id`, y
 * nunca bloquea por validaciones contables (VA-1…VA-9) ni persiste resultados.
 *
 * Contrato de errores: `{ error: { codigo, mensaje, detalles? } }`.
 * - 400 id inválido (no entero positivo seguro).
 * - 403 `Origin` distinto a la URL del servidor.
 * - 404 empresa o fila inexistente/ajena.
 * - 405 método no admitido con cabecera `Allow`.
 * - 415 cuerpo sin `application/json`.
 * - 422 JSON válido que no cumple el contrato Zod (o PATCH vacío).
 */

import { and, eq } from "drizzle-orm";
import {
  cuentaSchema,
  empresaSchema,
  industriaSchema,
  parametrosSchema,
  productoSchema,
} from "./contratos";
import type { Conexion } from "./consultas";
import { cuentas, empresas, industria, parametros, productos } from "../db/schema";
import {
  esObjetoPlano,
  idDesdeTexto,
  leerCuerpoJson,
  respuestaError,
  respuestaInvalida,
  respuestaValidacion,
  validarOrigen,
  type DetalleValidacion,
} from "./http";
import { z } from "zod";

type Recurso = "cuentas" | "productos";

type RutaEdicion =
  | { readonly tipo: "empresas" }
  | { readonly tipo: "empresa"; readonly empresaTexto: string }
  | {
      readonly tipo: "coleccion";
      readonly empresaTexto: string;
      readonly recurso: Recurso;
    }
  | {
      readonly tipo: "fila";
      readonly empresaTexto: string;
      readonly recurso: Recurso;
      readonly filaTexto: string;
    }
  | { readonly tipo: "parametros"; readonly empresaTexto: string }
  | { readonly tipo: "industria"; readonly empresaTexto: string };

/** Reconoce únicamente las rutas de mutación; el resto devuelve `null`. */
function coincidirRuta(ruta: string): RutaEdicion | null {
  if (ruta === "/api/empresas") return { tipo: "empresas" };

  const fila = /^\/api\/empresas\/([^/]+)\/(cuentas|productos)\/([^/]+)$/.exec(ruta);
  if (fila) {
    const recurso = fila[2] === "cuentas" ? "cuentas" : "productos";
    return {
      tipo: "fila",
      empresaTexto: fila[1]!,
      recurso,
      filaTexto: fila[3]!,
    };
  }

  const coleccion = /^\/api\/empresas\/([^/]+)\/(cuentas|productos)$/.exec(ruta);
  if (coleccion) {
    const recurso = coleccion[2] === "cuentas" ? "cuentas" : "productos";
    return { tipo: "coleccion", empresaTexto: coleccion[1]!, recurso };
  }

  const parametrosRuta = /^\/api\/empresas\/([^/]+)\/parametros$/.exec(ruta);
  if (parametrosRuta) {
    return { tipo: "parametros", empresaTexto: parametrosRuta[1]! };
  }

  const industriaRuta = /^\/api\/empresas\/([^/]+)\/industria$/.exec(ruta);
  if (industriaRuta) {
    return { tipo: "industria", empresaTexto: industriaRuta[1]! };
  }

  const empresa = /^\/api\/empresas\/([^/]+)$/.exec(ruta);
  if (empresa) return { tipo: "empresa", empresaTexto: empresa[1]! };

  return null;
}

interface MetodosRuta {
  readonly propios: readonly string[];
  readonly allow: string;
}

function metodosDe(ruta: RutaEdicion): MetodosRuta {
  switch (ruta.tipo) {
    case "empresas":
      return { propios: ["POST"], allow: "GET, POST" };
    case "empresa":
      return { propios: ["PATCH"], allow: "PATCH" };
    case "coleccion":
      return { propios: ["POST"], allow: "POST" };
    case "fila":
      return { propios: ["PATCH", "DELETE"], allow: "PATCH, DELETE" };
    case "parametros":
      return { propios: ["PATCH"], allow: "PATCH" };
    case "industria":
      return { propios: ["PUT"], allow: "PUT" };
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

type LecturaObjeto =
  | { readonly ok: true; readonly valor: Record<string, unknown> }
  | { readonly ok: false; readonly respuesta: Response };

/** Lee un cuerpo JSON que además debe ser objeto con al menos un campo. */
async function leerObjeto(request: Request): Promise<LecturaObjeto> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return lectura;
  if (!esObjetoPlano(lectura.valor) || Object.keys(lectura.valor).length === 0) {
    return {
      ok: false,
      respuesta: respuestaInvalida(
        "",
        "El cuerpo debe ser un objeto con al menos un campo",
      ),
    };
  }
  return { ok: true, valor: lectura.valor };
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

/**
 * Punto de entrada de las mutaciones. Devuelve `null` si la ruta no es propia,
 * para que el llamador continúe con el handler de lecturas.
 */
export async function manejarEdicion(
  conexion: Conexion,
  request: Request,
  ruta: string,
): Promise<Response | null> {
  const coincidencia = coincidirRuta(ruta);
  if (!coincidencia) return null;
  // GET /api/empresas pertenece al handler de lecturas.
  if (coincidencia.tipo === "empresas" && request.method === "GET") return null;

  const { propios, allow } = metodosDe(coincidencia);
  if (!propios.includes(request.method)) return metodoNoPermitido(allow);

  // Toda mutación (incluido POST /api/empresas) rechaza un Origin ajeno.
  const origen = validarOrigen(request);
  if (origen) return origen;

  if (coincidencia.tipo === "empresas") {
    return crearEmpresa(conexion, request);
  }

  const empresaId = idDesdeTexto(coincidencia.empresaTexto);
  if (empresaId === null) return idInvalido();

  let filaId: number | null = null;
  if (coincidencia.tipo === "fila") {
    filaId = idDesdeTexto(coincidencia.filaTexto);
    if (filaId === null) return idInvalido();
  }

  if (!empresaExiste(conexion, empresaId)) return noEncontrado();

  switch (coincidencia.tipo) {
    case "empresa":
      return actualizarEmpresa(conexion, request, empresaId);
    case "coleccion":
      return coincidencia.recurso === "cuentas"
        ? crearCuenta(conexion, request, empresaId)
        : crearProducto(conexion, request, empresaId);
    case "fila":
      return manejarFila(
        conexion,
        request,
        empresaId,
        coincidencia.recurso,
        filaId!,
      );
    case "parametros":
      return actualizarParametros(conexion, request, empresaId);
    case "industria":
      return reemplazarIndustria(conexion, request, empresaId);
  }
}

async function crearEmpresa(
  conexion: Conexion,
  request: Request,
): Promise<Response> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return lectura.respuesta;

  const entrada = empresaSchema.safeParse(lectura.valor);
  if (!entrada.success) return respuestaValidacion(entrada.error);

  const creada = conexion.db.transaction((tx) => {
    const [fila] = tx
      .insert(empresas)
      .values(entrada.data)
      .returning({
        id: empresas.id,
        nombre: empresas.nombre,
        anioT: empresas.anioT,
      })
      .all();
    if (!fila) throw new Error("No se pudo crear la empresa");
    // Los parámetros nacen con todos los campos en NULL: no se inventan cifras.
    tx.insert(parametros).values({ empresaId: fila.id }).run();
    return fila;
  });

  return Response.json(creada, { status: 201 });
}

async function actualizarEmpresa(
  conexion: Conexion,
  request: Request,
  empresaId: number,
): Promise<Response> {
  const lectura = await leerObjeto(request);
  if (!lectura.ok) return lectura.respuesta;

  // Se relee el estado actual después de esperar el cuerpo: entre la lectura y
  // la escritura no puede haber `await`, o dos PATCH simultáneos se pisarían.
  const actual = conexion.db
    .select({
      nombre: empresas.nombre,
      anioT: empresas.anioT,
    })
    .from(empresas)
    .where(eq(empresas.id, empresaId))
    .get();
  if (!actual) return noEncontrado();

  const normalizada = empresaSchema.safeParse({
    ...actual,
    ...lectura.valor,
  });
  if (!normalizada.success) return respuestaValidacion(normalizada.error);

  const [fila] = conexion.db
    .update(empresas)
    .set(normalizada.data)
    .where(eq(empresas.id, empresaId))
    .returning({
      id: empresas.id,
      nombre: empresas.nombre,
      anioT: empresas.anioT,
    })
    .all();
  if (!fila) return noEncontrado();
  return Response.json(fila);
}

async function crearCuenta(
  conexion: Conexion,
  request: Request,
  empresaId: number,
): Promise<Response> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return lectura.respuesta;

  const entrada = cuentaSchema.safeParse(lectura.valor);
  if (!entrada.success) return respuestaValidacion(entrada.error);

  const [fila] = conexion.db
    .insert(cuentas)
    .values({ ...entrada.data, empresaId })
    .returning()
    .all();
  if (!fila) throw new Error("No se pudo crear la cuenta");
  return Response.json(fila, { status: 201 });
}

async function crearProducto(
  conexion: Conexion,
  request: Request,
  empresaId: number,
): Promise<Response> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return lectura.respuesta;

  const entrada = productoSchema.safeParse(lectura.valor);
  if (!entrada.success) return respuestaValidacion(entrada.error);

  const [fila] = conexion.db
    .insert(productos)
    .values({ ...entrada.data, empresaId })
    .returning()
    .all();
  if (!fila) throw new Error("No se pudo crear el producto");
  return Response.json(fila, { status: 201 });
}

async function manejarFila(
  conexion: Conexion,
  request: Request,
  empresaId: number,
  recurso: Recurso,
  filaId: number,
): Promise<Response> {
  return recurso === "cuentas"
    ? manejarFilaCuenta(conexion, request, empresaId, filaId)
    : manejarFilaProducto(conexion, request, empresaId, filaId);
}

async function manejarFilaCuenta(
  conexion: Conexion,
  request: Request,
  empresaId: number,
  filaId: number,
): Promise<Response> {
  if (request.method === "DELETE") {
    const [eliminada] = conexion.db
      .delete(cuentas)
      .where(and(eq(cuentas.empresaId, empresaId), eq(cuentas.id, filaId)))
      .returning({ id: cuentas.id })
      .all();
    if (!eliminada) return noEncontrado();
    return new Response(null, { status: 204 });
  }

  const lectura = await leerObjeto(request);
  if (!lectura.ok) return lectura.respuesta;

  // Lectura posterior al `await` y sin otro `await` antes del `update`: así dos
  // PATCH simultáneos de campos distintos no reescriben un snapshot viejo.
  const actual = conexion.db
    .select()
    .from(cuentas)
    .where(and(eq(cuentas.empresaId, empresaId), eq(cuentas.id, filaId)))
    .get();
  if (!actual) return noEncontrado();

  const { id: _id, empresaId: _empresaId, ...valoresActuales } = actual;
  const normalizada = cuentaSchema.safeParse({
    ...valoresActuales,
    ...lectura.valor,
  });
  if (!normalizada.success) return respuestaValidacion(normalizada.error);

  const [fila] = conexion.db
    .update(cuentas)
    .set(normalizada.data)
    .where(and(eq(cuentas.empresaId, empresaId), eq(cuentas.id, filaId)))
    .returning()
    .all();
  if (!fila) return noEncontrado();
  return Response.json(fila);
}

async function manejarFilaProducto(
  conexion: Conexion,
  request: Request,
  empresaId: number,
  filaId: number,
): Promise<Response> {
  if (request.method === "DELETE") {
    const [eliminado] = conexion.db
      .delete(productos)
      .where(and(eq(productos.empresaId, empresaId), eq(productos.id, filaId)))
      .returning({ id: productos.id })
      .all();
    if (!eliminado) return noEncontrado();
    return new Response(null, { status: 204 });
  }

  const lectura = await leerObjeto(request);
  if (!lectura.ok) return lectura.respuesta;

  // Lectura posterior al `await` y sin otro `await` antes del `update`: así dos
  // PATCH simultáneos de campos distintos no reescriben un snapshot viejo.
  const actual = conexion.db
    .select()
    .from(productos)
    .where(and(eq(productos.empresaId, empresaId), eq(productos.id, filaId)))
    .get();
  if (!actual) return noEncontrado();

  const { id: _id, empresaId: _empresaId, ...valoresActuales } = actual;
  const normalizado = productoSchema.safeParse({
    ...valoresActuales,
    ...lectura.valor,
  });
  if (!normalizado.success) return respuestaValidacion(normalizado.error);

  const [fila] = conexion.db
    .update(productos)
    .set(normalizado.data)
    .where(and(eq(productos.empresaId, empresaId), eq(productos.id, filaId)))
    .returning()
    .all();
  if (!fila) return noEncontrado();
  return Response.json(fila);
}

async function actualizarParametros(
  conexion: Conexion,
  request: Request,
  empresaId: number,
): Promise<Response> {
  const lectura = await leerObjeto(request);
  if (!lectura.ok) return lectura.respuesta;

  // Lectura posterior al `await` y sin otro `await` antes del upsert: así dos
  // PATCH simultáneos de campos distintos no reescriben un snapshot viejo (ni
  // intentan insertar dos veces la misma fila).
  const existente = conexion.db
    .select()
    .from(parametros)
    .where(eq(parametros.empresaId, empresaId))
    .get();

  // Se parte del valor actual (sin ids) para que los defaults de Zod no borren
  // campos omitidos; el spread solo pisa las propiedades realmente enviadas.
  const valoresActuales = existente
    ? (() => {
        const { id: _id, empresaId: _empresaId, ...resto } = existente;
        return resto;
      })()
    : parametrosSchema.parse({});

  const normalizados = parametrosSchema.safeParse({
    ...valoresActuales,
    ...lectura.valor,
  });
  if (!normalizados.success) return respuestaValidacion(normalizados.error);

  const guardado = conexion.db.transaction((tx) => {
    if (existente) {
      return tx
        .update(parametros)
        .set(normalizados.data)
        .where(eq(parametros.empresaId, empresaId))
        .returning()
        .get();
    }
    return tx
      .insert(parametros)
      .values({ ...normalizados.data, empresaId })
      .returning()
      .get();
  });
  if (!guardado) return noEncontrado();

  const { id, empresaId: _empresaId, ...resto } = guardado;
  return Response.json({ ...parametrosSchema.parse(resto), id });
}

const industriaArraySchema = z.array(industriaSchema);

async function reemplazarIndustria(
  conexion: Conexion,
  request: Request,
  empresaId: number,
): Promise<Response> {
  const lectura = await leerCuerpoJson(request);
  if (!lectura.ok) return lectura.respuesta;

  const entrada = industriaArraySchema.safeParse(lectura.valor);
  if (!entrada.success) return respuestaValidacion(entrada.error);

  const detalles: DetalleValidacion[] = [];
  const vistos = new Set<string>();
  entrada.data.forEach((fila, indice) => {
    if (vistos.has(fila.indicador)) {
      detalles.push({
        ruta: `${indice}.indicador`,
        mensaje: `Indicador de industria duplicado: ${fila.indicador}`,
      });
    }
    vistos.add(fila.indicador);
  });
  if (detalles.length > 0) {
    return respuestaError(
      422,
      "DATOS_INVALIDOS",
      "Los datos enviados no son válidos",
      { detalles },
    );
  }

  const filas = conexion.db.transaction((tx) => {
    tx.delete(industria).where(eq(industria.empresaId, empresaId)).run();
    if (entrada.data.length === 0) return [];
    return tx
      .insert(industria)
      .values(entrada.data.map((fila) => ({ ...fila, empresaId })))
      .returning()
      .all();
  });

  return Response.json(filas);
}
