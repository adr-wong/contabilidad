import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import * as schema from "./schema";
import { initializeFixtures } from "./seed-loader";

const migrationsFolder = join(import.meta.dir, "../../drizzle");
const defaultDatabasePath = join(import.meta.dir, "../../data/analisis-financiero.sqlite");

export function openDatabase(filename = defaultDatabasePath) {
  if (filename !== ":memory:") mkdirSync(dirname(filename), { recursive: true });

  const sqlite = new Database(filename);
  try {
    sqlite.run("PRAGMA foreign_keys = ON");
    const db = drizzle(sqlite, { schema });
    migrate(db, { migrationsFolder });
    initializeFixtures(db);
    return { sqlite, db };
  } catch (error) {
    sqlite.close(true);
    throw error;
  }
}
