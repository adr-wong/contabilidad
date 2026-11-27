import {
  integer,
  uniqueIndex,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const empresas = sqliteTable("empresas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nombre: text("nombre").notNull(),
  anioT: integer("anio_t").notNull(),
});

export const cuentas = sqliteTable("cuentas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  rubro: text("rubro"),
  debeT: real("debe_t").notNull().default(0),
  haberT: real("haber_t").notNull().default(0),
  saldoT1: real("saldo_t1").notNull().default(0),
  saldoT2: real("saldo_t2").notNull().default(0),
});

export const productos = sqliteTable("productos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  unidadesT: real("unidades_t").notNull().default(0),
  precioT: real("precio_t").notNull().default(0),
});

export const parametros = sqliteTable("parametros", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  empresaId: integer("empresa_id")
    .notNull()
    .unique()
    .references(() => empresas.id, { onDelete: "cascade" }),
  tasaIsr: real("tasa_isr"),
  diasAnio: real("dias_anio"),
  accionesT: real("acciones_t"),
  accionesT1: real("acciones_t1"),
  valorNominal: real("valor_nominal"),
  precioMercado: real("precio_mercado"),
  umbralAmarillo: real("umbral_amarillo"),
  cifrasPublicadasT1: text("cifras_publicadas_t1", { mode: "json" }).$type<
    Record<string, number>
  >(),
});

export const industria = sqliteTable("industria", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  indicador: text("indicador").notNull(),
  valor: real("valor"),
});

export const lineaBase = sqliteTable(
  "linea_base",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    empresaId: integer("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    indicador: text("indicador").notNull(),
    valor: real("valor").notNull(),
  },
  (table) => [uniqueIndex("linea_base_empresa_indicador_unique").on(table.empresaId, table.indicador)],
);

export const appMetadata = sqliteTable("app_metadata", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
