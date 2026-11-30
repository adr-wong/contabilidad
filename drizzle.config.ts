import { defineConfig } from "drizzle-kit";

/**
 * Configuracion de Drizzle Kit (esquema SQLite + migraciones SQL).
 * El esquema vive en `src/db/schema.ts` (Fase 1) y las migraciones generadas en `drizzle/`.
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "./data/app.sqlite",
  },
  verbose: true,
  strict: true,
});
