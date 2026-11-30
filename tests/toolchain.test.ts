import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";

describe("Toolchain", () => {
  test("el runtime Bun expone el API obligatorio del stack", () => {
    expect(typeof Bun.serve).toBe("function");
    expect(typeof Bun.version).toBe("string");
    expect(typeof Database).toBe("function");
  });

  test("bun:sqlite abre y consulta una base en memoria", () => {
    const db = new Database(":memory:");
    db.run("CREATE TABLE probe (id INTEGER PRIMARY KEY, valor TEXT)");
    db.run("INSERT INTO probe (valor) VALUES (?)", ["ok"]);
    const fila = db.query<{ valor: string }, []>("SELECT valor FROM probe").get();
    expect(fila?.valor).toBe("ok");
    db.close();
  });
});
