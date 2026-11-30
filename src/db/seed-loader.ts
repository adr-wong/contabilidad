import { and, eq } from "drizzle-orm";
import type { openDatabase } from "./database";
import { appMetadata, cuentas, empresas, industria, lineaBase, parametros, productos } from "./schema";
import { altamiraFixture, type CasoFixture } from "./seed-fixtures";

type Db = ReturnType<typeof openDatabase>["db"];
export type FixtureLoadResult = { inserted: boolean; empresaId: number };
export type InitialFixtureResult = { status: "initialized"; inserted: boolean; empresaId: number } | { status: "missing" };

/** Marcador de navegación del caso inicial (Altamira). */
export const MARCADOR_CASO_INICIAL = "default-case-seeded-v1";

/** Origen inmutable de una empresa creada por un fixture. */
export type PropietarioFixture = "inicial" | "generico";

/**
 * Clave de origen por empresa. Inmutable y basada solo en el id: sobrevive a
 * renombres, ediciones y recargas, y no depende del marcador de navegación.
 */
export function clavePropietarioFixture(empresaId: number): string {
  return `fixture-owner:${empresaId}`;
}

/** Lee la propiedad de origen registrada al crear la empresa, si existe. */
export function leerPropietarioFixture(db: Db, empresaId: number): string | null {
  const row = db
    .select({ value: appMetadata.value })
    .from(appMetadata)
    .where(eq(appMetadata.key, clavePropietarioFixture(empresaId)))
    .get();
  return row?.value ?? null;
}

/**
 * Inserta SIEMPRE una empresa nueva con el fixture completo y registra su
 * propiedad de origen. Nunca adopta una empresa existente por nombre o año.
 */
export function insertarFixture(
  db: Db,
  fixture: CasoFixture,
  propietario: PropietarioFixture,
): number {
  return db.transaction((tx) => {
    const [company] = tx.insert(empresas).values(fixture.empresa).returning({ id: empresas.id }).all();
    if (!company) throw new Error(`No se pudo crear la empresa ${fixture.empresa.nombre}`);
    const empresaId = company.id;

    tx.insert(cuentas).values(fixture.cuentas.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(productos).values(fixture.productos.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(parametros).values({ ...fixture.parametros, empresaId }).run();
    tx.insert(industria).values(fixture.industria.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(appMetadata)
      .values({ key: clavePropietarioFixture(empresaId), value: propietario })
      .run();
    return empresaId;
  });
}

/**
 * Carga idempotente por nombre+año para usos auxiliares. NO se usa para crear
 * los casos restaurables: puede adoptar una empresa ajena homónima. Para eso
 * existe `insertarFixture`, que siempre crea y registra propiedad de origen.
 */
export function loadFixture(db: Db, fixture: CasoFixture): FixtureLoadResult {
  return db.transaction((tx) => {
    const existing = tx.select({ id: empresas.id }).from(empresas).where(
      and(eq(empresas.nombre, fixture.empresa.nombre), eq(empresas.anioT, fixture.empresa.anioT)),
    ).get();
    if (existing) return { inserted: false, empresaId: existing.id };

    const [company] = tx.insert(empresas).values(fixture.empresa).returning({ id: empresas.id }).all();
    if (!company) throw new Error(`No se pudo crear la empresa ${fixture.empresa.nombre}`);
    const empresaId = company.id;
    tx.insert(cuentas).values(fixture.cuentas.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(productos).values(fixture.productos.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(parametros).values({ ...fixture.parametros, empresaId }).run();
    tx.insert(industria).values(fixture.industria.map((row) => ({ ...row, empresaId }))).run();
    return { inserted: true, empresaId };
  });
}

/** Reemplaza las filas de una empresa por el fixture original, sin tocar marcador ni propiedad. */
export function restaurarFixture(db: Db, empresaId: number, fixture: CasoFixture): void {
  db.transaction((tx) => {
    tx.delete(cuentas).where(eq(cuentas.empresaId, empresaId)).run();
    tx.delete(productos).where(eq(productos.empresaId, empresaId)).run();
    tx.delete(parametros).where(eq(parametros.empresaId, empresaId)).run();
    tx.delete(industria).where(eq(industria.empresaId, empresaId)).run();
    tx.delete(lineaBase).where(eq(lineaBase.empresaId, empresaId)).run();
    tx.update(empresas).set(fixture.empresa).where(eq(empresas.id, empresaId)).run();
    tx.insert(cuentas).values(fixture.cuentas.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(productos).values(fixture.productos.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(parametros).values({ ...fixture.parametros, empresaId }).run();
    tx.insert(industria).values(fixture.industria.map((row) => ({ ...row, empresaId }))).run();
  });
}

/** Prepara únicamente Altamira; los demás casos se cargan mediante loadFixture. */
export function initializeFixtures(db: Db): InitialFixtureResult {
  return db.transaction((tx) => {
    const marker = tx.select({ value: appMetadata.value }).from(appMetadata)
      .where(eq(appMetadata.key, MARCADOR_CASO_INICIAL)).get();
    if (marker) {
      const empresaId = Number(marker.value);
      const company = tx.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).get();
      return company ? { status: "initialized", inserted: false, empresaId } : { status: "missing" };
    }

    const empresaId = insertarFixture(db, altamiraFixture, "inicial");
    tx.insert(appMetadata).values({ key: MARCADOR_CASO_INICIAL, value: String(empresaId) }).run();
    return { status: "initialized", inserted: true, empresaId };
  });
}

/**
 * Restaura Altamira solo cuando el marcador sigue apuntando a la empresa que
 * registró la precarga Y esa empresa conserva la propiedad de origen "inicial".
 * Sin propiedad verificable falla sin borrar ni modificar nada.
 */
export function restoreInitialFixture(db: Db): { restored: true; empresaId: number } {
  return db.transaction((tx) => {
    const marker = tx.select({ value: appMetadata.value }).from(appMetadata)
      .where(eq(appMetadata.key, MARCADOR_CASO_INICIAL)).get();
    if (!marker) throw new Error("No existe marcador para restaurar el caso inicial");
    const empresaId = Number(marker.value);
    if (!Number.isSafeInteger(empresaId) || empresaId <= 0) {
      throw new Error("Marcador obsoleto: no identifica una empresa existente");
    }
    const company = tx.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).get();
    if (!company) throw new Error("Marcador obsoleto: no identifica una empresa existente");

    const propietario = leerPropietarioFixture(db, empresaId);
    if (propietario !== "inicial") {
      throw new Error(
        "Falta la propiedad de origen del caso inicial: no se restaura sin propiedad verificable",
      );
    }

    restaurarFixture(db, empresaId, altamiraFixture);
    return { restored: true, empresaId };
  });
}
