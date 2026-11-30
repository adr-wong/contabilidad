/**
 * Cliente HTTP de captura y CRUD del frontend (Fase 5.1).
 *
 * Solo habla con la API por HTTP. Los tipos de lectura vienen de
 * `../api/consultas` y los de entrada de `../api/contratos`, siempre con
 * `import type`: el bundle del navegador nunca arrastra `bun:sqlite`, Drizzle
 * ni el servidor.
 *
 * Reglas del contrato:
 * - Todos los ids (empresa y fila) se validan como enteros positivos seguros
 *   antes de llamar a `fetch`.
 * - Los PATCH envían solo los campos indicados: `id` y `empresaId` los asigna
 *   la persistencia y se eliminan aunque el llamador los incluya.
 * - `DELETE` responde 204 sin cuerpo: no se intenta interpretar JSON.
 * - Los errores se traducen al mismo `ErrorApiPeticion` del resto del cliente.
 */

import type {
  CuentaLeida,
  DatosEmpresaLeidos,
  EmpresaLeida,
  IndustriaLeida,
  ParametrosLeidos,
  ProductoLeido,
} from "../api/consultas";
import type {
  CuentaInput,
  EmpresaInput,
  IndustriaInput,
  ParametrosInput,
  ProductoInput,
} from "../api/contratos";
import {
  errorIdInvalido,
  peticionJson,
  peticionSinRespuesta,
} from "./api-transporte";

export { ErrorApiPeticion } from "./api-transporte";

const ID_EMPRESA = "El identificador de empresa";
const ID_CUENTA = "El identificador de la cuenta";
const ID_PRODUCTO = "El identificador del producto";

/** Lanza `ErrorApiPeticion` (ID_INVALIDO) si el id no es positivo y seguro. */
function exigirId(id: number, descripcion: string): void {
  const error = errorIdInvalido(id, descripcion);
  if (error) throw error;
}

/**
 * Copia los cambios sin `id` ni `empresaId`. La persistencia asigna ambos; el
 * contrato Zod del backend es estricto y rechazaría propiedades desconocidas.
 */
function sinIdentificadores(cambios: object): Record<string, unknown> {
  const { id: _id, empresaId: _empresaId, ...resto } = cambios as {
    readonly id?: unknown;
    readonly empresaId?: unknown;
  } & Record<string, unknown>;
  return resto;
}

/**
 * Lee los datos crudos E1–E7 de una empresa.
 * `GET /api/empresas/:id/datos`.
 */
export async function obtenerDatosEmpresa(
  empresaId: number,
  signal?: AbortSignal,
): Promise<DatosEmpresaLeidos> {
  exigirId(empresaId, ID_EMPRESA);
  return peticionJson<DatosEmpresaLeidos>(
    "GET",
    `/api/empresas/${empresaId}/datos`,
    undefined,
    signal,
  );
}

/**
 * Actualiza nombre o año de la empresa.
 * `PATCH /api/empresas/:id` con solo los campos presentes en `cambios`.
 */
export async function actualizarEmpresa(
  empresaId: number,
  cambios: Partial<EmpresaInput>,
  signal?: AbortSignal,
): Promise<EmpresaLeida> {
  exigirId(empresaId, ID_EMPRESA);
  return peticionJson<EmpresaLeida>(
    "PATCH",
    `/api/empresas/${empresaId}`,
    sinIdentificadores(cambios),
    signal,
  );
}

/**
 * Crea una cuenta en la empresa y devuelve la fila persistida con su id real.
 * `POST /api/empresas/:id/cuentas`.
 */
export async function crearCuenta(
  empresaId: number,
  datos: CuentaInput,
  signal?: AbortSignal,
): Promise<CuentaLeida> {
  exigirId(empresaId, ID_EMPRESA);
  return peticionJson<CuentaLeida>(
    "POST",
    `/api/empresas/${empresaId}/cuentas`,
    sinIdentificadores(datos),
    signal,
  );
}

/**
 * Actualiza una cuenta existente con un PATCH parcial.
 * `PATCH /api/empresas/:id/cuentas/:cuentaId`.
 */
export async function actualizarCuenta(
  empresaId: number,
  cuentaId: number,
  cambios: Partial<CuentaInput>,
  signal?: AbortSignal,
): Promise<CuentaLeida> {
  exigirId(empresaId, ID_EMPRESA);
  exigirId(cuentaId, ID_CUENTA);
  return peticionJson<CuentaLeida>(
    "PATCH",
    `/api/empresas/${empresaId}/cuentas/${cuentaId}`,
    sinIdentificadores(cambios),
    signal,
  );
}

/**
 * Elimina una cuenta. La API responde 204 sin cuerpo.
 * `DELETE /api/empresas/:id/cuentas/:cuentaId`.
 */
export async function eliminarCuenta(
  empresaId: number,
  cuentaId: number,
  signal?: AbortSignal,
): Promise<void> {
  exigirId(empresaId, ID_EMPRESA);
  exigirId(cuentaId, ID_CUENTA);
  await peticionSinRespuesta(
    "DELETE",
    `/api/empresas/${empresaId}/cuentas/${cuentaId}`,
    signal,
  );
}

/**
 * Crea un producto en la empresa y devuelve la fila persistida con su id real.
 * `POST /api/empresas/:id/productos`.
 */
export async function crearProducto(
  empresaId: number,
  datos: ProductoInput,
  signal?: AbortSignal,
): Promise<ProductoLeido> {
  exigirId(empresaId, ID_EMPRESA);
  return peticionJson<ProductoLeido>(
    "POST",
    `/api/empresas/${empresaId}/productos`,
    sinIdentificadores(datos),
    signal,
  );
}

/**
 * Actualiza un producto existente con un PATCH parcial.
 * `PATCH /api/empresas/:id/productos/:productoId`.
 */
export async function actualizarProducto(
  empresaId: number,
  productoId: number,
  cambios: Partial<ProductoInput>,
  signal?: AbortSignal,
): Promise<ProductoLeido> {
  exigirId(empresaId, ID_EMPRESA);
  exigirId(productoId, ID_PRODUCTO);
  return peticionJson<ProductoLeido>(
    "PATCH",
    `/api/empresas/${empresaId}/productos/${productoId}`,
    sinIdentificadores(cambios),
    signal,
  );
}

/**
 * Elimina un producto. La API responde 204 sin cuerpo.
 * `DELETE /api/empresas/:id/productos/:productoId`.
 */
export async function eliminarProducto(
  empresaId: number,
  productoId: number,
  signal?: AbortSignal,
): Promise<void> {
  exigirId(empresaId, ID_EMPRESA);
  exigirId(productoId, ID_PRODUCTO);
  await peticionSinRespuesta(
    "DELETE",
    `/api/empresas/${empresaId}/productos/${productoId}`,
    signal,
  );
}

/**
 * Actualiza los parámetros E3/E6/E7 con un PATCH parcial.
 * `PATCH /api/empresas/:id/parametros`.
 */
export async function actualizarParametros(
  empresaId: number,
  cambios: Partial<ParametrosInput>,
  signal?: AbortSignal,
): Promise<ParametrosLeidos> {
  exigirId(empresaId, ID_EMPRESA);
  return peticionJson<ParametrosLeidos>(
    "PATCH",
    `/api/empresas/${empresaId}/parametros`,
    sinIdentificadores(cambios),
    signal,
  );
}

/**
 * Reemplaza los promedios de industria de la empresa (E5). Un arreglo vacío
 * borra todas las referencias.
 * `PUT /api/empresas/:id/industria`.
 */
export async function guardarIndustria(
  empresaId: number,
  filas: readonly IndustriaInput[],
  signal?: AbortSignal,
): Promise<IndustriaLeida[]> {
  exigirId(empresaId, ID_EMPRESA);
  return peticionJson<IndustriaLeida[]>(
    "PUT",
    `/api/empresas/${empresaId}/industria`,
    filas.map(sinIdentificadores),
    signal,
  );
}
