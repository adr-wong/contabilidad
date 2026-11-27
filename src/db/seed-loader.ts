import { and, eq } from "drizzle-orm";
import type { openDatabase } from "./database";
import { appMetadata, cuentas, empresas, industria, lineaBase, parametros, productos } from "./schema";
import { altamiraFixture, type CasoFixture } from "./seed-fixtures";

type Db = ReturnType<typeof openDatabase>["db"];
export type FixtureLoadResult = { inserted: boolean; empresaId: number };
export type InitialFixtureResult = { status: "initialized"; inserted: boolean; empresaId: number } | { status: "missing" };

/** Inserta el fixture completo en una transacción; una empresa ya existente nunca se modifica. */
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

/** Prepara únicamente Altamira; los demás casos se cargan mediante loadFixture. */
export function initializeFixtures(db: Db): InitialFixtureResult {
  return db.transaction((tx) => {
    const marker = tx.select({ value: appMetadata.value }).from(appMetadata)
      .where(eq(appMetadata.key, "default-case-seeded-v1")).get();
    if (marker) {
      const empresaId = Number(marker.value);
      const company = tx.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).get();
      return company ? { status: "initialized", inserted: false, empresaId } : { status: "missing" };
    }

    const result = loadFixture(db, altamiraFixture);
    tx.insert(appMetadata).values({ key: "default-case-seeded-v1", value: String(result.empresaId) }).run();
    return { ...result, status: "initialized" };
  });
}

/** Restaura Altamira solo cuando el marcador sigue apuntando a la empresa que registró la precarga. */
export function restoreInitialFixture(db: Db): { restored: true; empresaId: number } {
  return db.transaction((tx) => {
    const marker = tx.select({ value: appMetadata.value }).from(appMetadata)
      .where(eq(appMetadata.key, "default-case-seeded-v1")).get();
    if (!marker) throw new Error("No existe marcador para restaurar el caso inicial");
    const empresaId = Number(marker.value);
    const company = tx.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).get();
    if (!Number.isSafeInteger(empresaId) || !company) throw new Error("Marcador obsoleto: no identifica una empresa existente");

    tx.delete(cuentas).where(eq(cuentas.empresaId, empresaId)).run();
    tx.delete(productos).where(eq(productos.empresaId, empresaId)).run();
    tx.delete(parametros).where(eq(parametros.empresaId, empresaId)).run();
    tx.delete(industria).where(eq(industria.empresaId, empresaId)).run();
    tx.delete(lineaBase).where(eq(lineaBase.empresaId, empresaId)).run();
    tx.update(empresas).set(altamiraFixture.empresa).where(eq(empresas.id, empresaId)).run();
    tx.insert(cuentas).values(altamiraFixture.cuentas.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(productos).values(altamiraFixture.productos.map((row) => ({ ...row, empresaId }))).run();
    tx.insert(parametros).values({ ...altamiraFixture.parametros, empresaId }).run();
    tx.insert(industria).values(altamiraFixture.industria.map((row) => ({ ...row, empresaId }))).run();
    return { restored: true, empresaId };
  });
}
