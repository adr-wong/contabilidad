/**
 * Pruebas de la vista 5.5 (parte 3) — Comentarios de interpretación por
 * categoría con lectura libre local (spec 03 §5).
 *
 * Tres bloques:
 *
 * 1. **Lectura y escritura tipadas** (`leerComentario` / `guardarComentario`
 *    con un almacén falso inyectado): la lectura ya no devuelve una cadena
 *    vacía en silencio, sino un resultado tipado de éxito o de fallo (con el
 *    motivo), de modo que un fallo de lectura nunca se confunda con "no había
 *    texto guardado".
 *
 * 2. **Modelo de la lectura** (`crearStoreLecturaComentario`): es el mismo
 *    modelo que consume la vista con `useSyncExternalStore`, así que las
 *    pruebas cubren el comportamiento real de la UI: no escribir mientras la
 *    lectura no terminó bien, conservar el borrador del usuario, avisar y
 *    ofrecer reintento, y no sobrescribir un texto previo recuperado sin
 *    acción explícita.
 *
 * 3. **Render SSR** (`renderToStaticMarkup`): se comprueba que la vista
 *    publica los comentarios del backend tal cual, con su promedio de cambio
 *    favorable y la categoría que más empeora (tomada del DTO, en un elemento
 *    concreto), que ofrece un cuadro de texto libre por categoría y que la
 *    vista presentacional refleja el estado del modelo (aviso de lectura,
 *    botón de reintento, confirmación de reemplazo, aviso de escritura).
 *    En SSR los efectos no se ejecutan, así que **no** se afirma ninguna
 *    interacción real: el almacenamiento no se toca durante el render.
 */

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { ResultadoEmpresa } from "../src/api/consultas";
import type { AnalisisCategorias } from "../src/domain/comentarios";
import {
  ComentariosRazones,
  type AlmacenTexto,
  type EstadoLectura,
  claveComentario,
  crearStoreLecturaComentario,
  guardarComentario,
  leerComentario,
  VistaLecturaGrupo,
} from "../src/web/comentariosRazones";

type ResultadoVista = Pick<ResultadoEmpresa, "empresa" | "comentarios">;

/**
 * Almacén falso con registro de llamadas y fallos simulables. Por defecto el
 * almacenamiento **no** falla; cada fallo se activa por separado para poder
 * comprobar el caso "getItem lanza pero setItem funciona".
 */
class AlmacenFalso implements AlmacenTexto {
  readonly datos = new Map<string, string>();
  readonly lecturas: string[] = [];
  readonly escrituras: Array<{ clave: string; valor: string }> = [];
  falloLectura = false;
  falloEscritura = false;

  getItem(clave: string): string | null {
    this.lecturas.push(clave);
    if (this.falloLectura) throw new Error("almacenamiento no disponible");
    return this.datos.get(clave) ?? null;
  }

  setItem(clave: string, valor: string): void {
    this.escrituras.push({ clave, valor });
    if (this.falloEscritura) throw new Error("cuota agotada");
    this.datos.set(clave, valor);
  }
}

const COMENTARIOS: AnalisisCategorias = {
  comentarios: [
    {
      categoria: "Rentabilidad",
      promedioCambio: -0.5782,
      texto:
        "Empresa Genérica: Por debajo de la industria, en deterioro. La razón con el mayor cambio fue Margen de utilidad (2.24% → 5.34%).",
    },
    {
      categoria: "Utilización de activos",
      promedioCambio: -0.0899,
      texto:
        "Empresa Genérica: Cerca de la industria, en deterioro. La razón con el mayor cambio fue Periodo promedio de cobranza (48.00 → 50.07).",
    },
    {
      categoria: "Liquidez",
      promedioCambio: -0.0887,
      texto:
        "Empresa Genérica: Por debajo de la industria, sin cambio claro. La razón con el mayor cambio fue Razón circulante (1.80 → 1.69).",
    },
    {
      categoria: "Utilización de deudas",
      promedioCambio: -0.3148,
      texto:
        "Empresa Genérica: Por debajo de la industria, en deterioro. La razón con el mayor cambio fue Deudas a activos totales (50.00% → 55.07%).",
    },
  ],
  categoriaQueMasEmpeora: "Rentabilidad",
};

function resultadoCon(
  empresaId = 42,
  comentarios: AnalisisCategorias = COMENTARIOS,
): ResultadoVista {
  return {
    empresa: { id: empresaId, nombre: "Empresa Genérica", anioT: 2033 },
    comentarios,
  };
}

const render = (
  resultado: ResultadoVista | null = resultadoCon(),
  almacen?: AlmacenTexto | null,
): string =>
  renderToStaticMarkup(
    <ComentariosRazones resultado={resultado} almacen={almacen} />,
  );

/** Texto plano del HTML renderizado (sin etiquetas). */
function texto(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** Contenido de cada `<textarea>` del HTML renderizado. */
function contenidoTextareas(html: string): string[] {
  const encontrados: string[] = [];
  const patron = /<textarea\b[^>]*>([\s\S]*?)<\/textarea>/g;
  let coincidencia = patron.exec(html);
  while (coincidencia !== null) {
    encontrados.push(coincidencia[1] ?? "");
    coincidencia = patron.exec(html);
  }
  return encontrados;
}

/**
 * Texto de un elemento concreto del HTML (por su clase). Sirve para exigir
 * que un dato se publique **en su propio elemento** y no por casualidad en
 * cualquier parte del texto renderizado.
 */
function textoDeElemento(html: string, clase: string): string {
  const patron = new RegExp(`<(\\w+)[^>]*class="${clase}"[^>]*>([\\s\\S]*?)</\\1>`);
  const coincidencia = patron.exec(html);
  if (coincidencia === null) return "";
  return texto(coincidencia[2] ?? "");
}

/** Estado base del modelo para renderizar la vista presentacional. */
function estado(extra: Partial<EstadoLectura> = {}): EstadoLectura {
  return {
    fase: "pendiente",
    texto: "",
    textoPrevio: null,
    sucio: false,
    requiereConfirmacion: false,
    avisoLectura: null,
    avisoEscritura: null,
    ...extra,
  };
}

/** Renderiza la vista presentacional de la lectura con el estado dado. */
const renderVista = (estadoActual: EstadoLectura): string =>
  renderToStaticMarkup(
    <VistaLecturaGrupo
      estado={estadoActual}
      categoria="Liquidez"
      idBase="comentario-42-liquidez-0"
      onEditar={() => undefined}
      onReintentar={() => undefined}
      onReemplazar={() => undefined}
    />,
  );

describe("comentarios por categoría · lectura y escritura tipadas", () => {
  test("una lectura exitosa devuelve el texto guardado", () => {
    const almacen = new AlmacenFalso();
    almacen.datos.set(claveComentario(42, "Liquidez"), "Caja tensionada");
    const resultado = leerComentario(42, "Liquidez", almacen);
    expect(resultado.ok).toBe(true);
    expect(resultado.ok === true ? resultado.texto : "").toBe("Caja tensionada");
  });

  test("sin almacén disponible la lectura falla de forma tipada", () => {
    const resultado = leerComentario(42, "Liquidez", null);
    expect(resultado.ok).toBe(false);
    expect(resultado.ok === false ? resultado.motivo : "").toBe(
      "almacen-no-disponible",
    );
  });

  test("un error de lectura falla de forma tipada y no borra lo guardado", () => {
    const almacen = new AlmacenFalso();
    guardarComentario(5, "Liquidez", "Texto previo", almacen);
    almacen.falloLectura = true;
    const resultado = leerComentario(5, "Liquidez", almacen);
    expect(resultado.ok).toBe(false);
    expect(resultado.ok === false ? resultado.motivo : "").toBe("error-lectura");
    almacen.falloLectura = false;
    const guardado = leerComentario(5, "Liquidez", almacen);
    expect(guardado.ok === true ? guardado.texto : "").toBe("Texto previo");
  });

  test("un error de escritura se informa de forma tipada y no borra lo ya guardado", () => {
    const almacen = new AlmacenFalso();
    guardarComentario(5, "Liquidez", "Texto previo", almacen);
    almacen.falloEscritura = true;
    const resultado = guardarComentario(5, "Liquidez", "Texto nuevo", almacen);
    expect(resultado.ok).toBe(false);
    expect(resultado.ok === false ? resultado.motivo : "").toBe("error-escritura");
    almacen.falloEscritura = false;
    const guardado = leerComentario(5, "Liquidez", almacen);
    expect(guardado.ok === true ? guardado.texto : "").toBe("Texto previo");
  });

  test("sin almacén disponible la escritura falla de forma tipada", () => {
    const resultado = guardarComentario(5, "Liquidez", "Texto", null);
    expect(resultado.ok).toBe(false);
    expect(resultado.ok === false ? resultado.motivo : "").toBe(
      "almacen-no-disponible",
    );
  });
});

describe("comentarios por categoría · modelo de la lectura (el mismo que usa la UI)", () => {
  test("lectura exitosa: publica el texto guardado y no escribe nada", () => {
    const almacen = new AlmacenFalso();
    almacen.datos.set(claveComentario(42, "Liquidez"), "Caja tensionada");
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    const actual = store.getSnapshot();
    expect(actual.fase).toBe("leida");
    expect(actual.texto).toBe("Caja tensionada");
    expect(actual.textoPrevio).toBe("Caja tensionada");
    expect(actual.avisoLectura).toBeNull();
    expect(almacen.escrituras).toHaveLength(0);
  });

  test("fallo de lectura: avisa, conserva el borrador del usuario y no escribe", () => {
    const almacen = new AlmacenFalso();
    almacen.falloLectura = true;
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    const fallido = store.getSnapshot();
    expect(fallido.fase).toBe("error-lectura");
    expect(fallido.avisoLectura).toContain("No se pudo leer");
    expect(fallido.avisoLectura).toContain("no se sobrescribirá");

    store.editar("Borrador del usuario");
    const editado = store.getSnapshot();
    expect(editado.texto).toBe("Borrador del usuario");
    expect(editado.sucio).toBe(true);
    // La lectura no terminó bien: no se escribe nada (setItem cero).
    expect(almacen.escrituras).toHaveLength(0);
  });

  test("no escribe mientras la lectura no se ha completado exitosamente", () => {
    const almacen = new AlmacenFalso();
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    // Nunca se leyó: el estado inicial no autoriza ninguna escritura.
    store.editar("Borrador");
    expect(almacen.escrituras).toHaveLength(0);
    expect(store.getSnapshot().texto).toBe("Borrador");
  });

  test("reintento con texto previo y borrador editado conserva ambos y no escribe hasta la acción explícita", () => {
    const almacen = new AlmacenFalso();
    almacen.datos.set(claveComentario(42, "Liquidez"), "Texto previo");
    almacen.falloLectura = true;
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    store.editar("Borrador nuevo");
    almacen.falloLectura = false;
    store.leer();

    const recuperado = store.getSnapshot();
    expect(recuperado.fase).toBe("leida");
    expect(recuperado.textoPrevio).toBe("Texto previo");
    expect(recuperado.texto).toBe("Borrador nuevo");
    expect(recuperado.requiereConfirmacion).toBe(true);
    expect(recuperado.avisoLectura).toContain("no se sobrescribirá");
    // El texto previo sigue en el almacenamiento: no se pisó.
    expect(almacen.escrituras).toHaveLength(0);
    expect(almacen.datos.get(claveComentario(42, "Liquidez"))).toBe("Texto previo");

    // Acción explícita del usuario: recién ahí se reemplaza la lectura guardada.
    expect(store.reemplazarLecturaGuardada()).toBe(true);
    expect(almacen.escrituras).toHaveLength(1);
    expect(almacen.datos.get(claveComentario(42, "Liquidez"))).toBe("Borrador nuevo");
    const final = store.getSnapshot();
    expect(final.requiereConfirmacion).toBe(false);
    expect(final.sucio).toBe(false);
  });

  test("una lectura fallida posterior descarta el conflicto y no ofrece reemplazar", () => {
    const almacen = new AlmacenFalso();
    almacen.datos.set(claveComentario(42, "Liquidez"), "Texto previo");
    almacen.falloLectura = true;
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    store.editar("Borrador");
    almacen.falloLectura = false;
    store.leer();
    expect(store.getSnapshot().requiereConfirmacion).toBe(true);

    // La lectura vuelve a fallar: no se sabe qué hay guardado, así que no se
    // puede ofrecer "reemplazar" sobre un texto que no se pudo leer.
    almacen.falloLectura = true;
    store.leer();

    const fallido = store.getSnapshot();
    expect(fallido.fase).toBe("error-lectura");
    expect(fallido.textoPrevio).toBeNull();
    expect(fallido.requiereConfirmacion).toBe(false);
    expect(almacen.escrituras).toHaveLength(0);
  });

  test("reintento sin texto previo permite guardar el borrador tras la lectura exitosa", () => {
    const almacen = new AlmacenFalso();
    almacen.falloLectura = true;
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    store.editar("Borrador");
    almacen.falloLectura = false;
    store.leer();

    const guardado = store.getSnapshot();
    expect(guardado.fase).toBe("leida");
    expect(guardado.requiereConfirmacion).toBe(false);
    expect(guardado.sucio).toBe(false);
    expect(almacen.escrituras).toHaveLength(1);
    expect(almacen.datos.get(claveComentario(42, "Liquidez"))).toBe("Borrador");
  });

  test("un reintento que vuelve a fallar conserva el borrador y no escribe", () => {
    const almacen = new AlmacenFalso();
    almacen.falloLectura = true;
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    store.editar("Borrador");
    store.leer();
    const estadoActual = store.getSnapshot();
    expect(estadoActual.fase).toBe("error-lectura");
    expect(estadoActual.texto).toBe("Borrador");
    expect(estadoActual.sucio).toBe(true);
    expect(estadoActual.avisoLectura).toContain("No se pudo leer");
    expect(almacen.escrituras).toHaveLength(0);
  });

  test("si la acción explícita de reemplazo falla, el texto previo sigue guardado y se pide confirmar otra vez", () => {
    const almacen = new AlmacenFalso();
    almacen.datos.set(claveComentario(42, "Liquidez"), "Texto previo");
    almacen.falloLectura = true;
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    store.editar("Borrador nuevo");
    almacen.falloLectura = false;
    almacen.falloEscritura = true;
    store.leer();
    expect(store.getSnapshot().requiereConfirmacion).toBe(true);

    expect(store.reemplazarLecturaGuardada()).toBe(false);
    const fallido = store.getSnapshot();
    expect(fallido.requiereConfirmacion).toBe(true);
    expect(fallido.texto).toBe("Borrador nuevo");
    expect(fallido.avisoEscritura).toContain("No se pudo guardar");
    almacen.falloEscritura = false;
    expect(almacen.datos.get(claveComentario(42, "Liquidez"))).toBe("Texto previo");
  });

  test("almacenamiento no disponible: avisa, deja editar y no escribe", () => {
    const store = crearStoreLecturaComentario(42, "Liquidez", null);
    store.leer();
    const fallido = store.getSnapshot();
    expect(fallido.fase).toBe("error-lectura");
    expect(fallido.avisoLectura).toContain("No se pudo leer");
    expect(fallido.avisoLectura).toContain("no se sobrescribirá");

    store.editar("Borrador");
    const editado = store.getSnapshot();
    expect(editado.texto).toBe("Borrador");
    expect(editado.avisoEscritura).toContain("No se pudo guardar");
  });

  test("un error de escritura conserva el texto en pantalla y lo que había guardado", () => {
    const almacen = new AlmacenFalso();
    almacen.datos.set(claveComentario(42, "Liquidez"), "Texto previo");
    const store = crearStoreLecturaComentario(42, "Liquidez", almacen);
    store.leer();
    almacen.falloEscritura = true;
    store.editar("Texto nuevo");
    const fallido = store.getSnapshot();
    expect(fallido.texto).toBe("Texto nuevo");
    expect(fallido.avisoEscritura).toContain("No se pudo guardar");
    almacen.falloEscritura = false;
    const guardado = leerComentario(42, "Liquidez", almacen);
    expect(guardado.ok === true ? guardado.texto : "").toBe("Texto previo");
  });

  test("las empresas quedan aisladas: una no lee ni pisa lo de la otra", () => {
    const almacen = new AlmacenFalso();
    const store1 = crearStoreLecturaComentario(1, "Rentabilidad", almacen);
    const store2 = crearStoreLecturaComentario(2, "Rentabilidad", almacen);
    store1.leer();
    store1.editar("Lectura de la empresa 1");
    store2.leer();
    expect(store2.getSnapshot().texto).toBe("");
    store2.editar("Lectura de la empresa 2");
    expect(almacen.datos.get(claveComentario(1, "Rentabilidad"))).toBe(
      "Lectura de la empresa 1",
    );
    expect(almacen.datos.get(claveComentario(2, "Rentabilidad"))).toBe(
      "Lectura de la empresa 2",
    );
  });

  test("las categorías de la misma empresa quedan aisladas", () => {
    const almacen = new AlmacenFalso();
    const rentabilidad = crearStoreLecturaComentario(7, "Rentabilidad", almacen);
    const liquidez = crearStoreLecturaComentario(7, "Liquidez", almacen);
    rentabilidad.leer();
    liquidez.leer();
    rentabilidad.editar("Texto de rentabilidad");
    liquidez.editar("Texto de liquidez");
    expect(almacen.datos.get(claveComentario(7, "Rentabilidad"))).toBe(
      "Texto de rentabilidad",
    );
    expect(almacen.datos.get(claveComentario(7, "Liquidez"))).toBe("Texto de liquidez");
  });

  test("la clave distingue empresa y categoría", () => {
    expect(claveComentario(42, "Liquidez")).not.toBe(claveComentario(43, "Liquidez"));
    expect(claveComentario(42, "Liquidez")).not.toBe(claveComentario(42, "Rentabilidad"));
    expect(claveComentario(42, "Liquidez")).toContain("42");
    expect(claveComentario(42, "Liquidez")).toContain("Liquidez");
  });

  test("conserva literalmente los caracteres arbitrarios escritos", () => {
    const almacen = new AlmacenFalso();
    const original =
      'Causa: costo "alto" & <material> 100% — ñ/á 50% \\ / ; {} [] 😀';
    const store = crearStoreLecturaComentario(3, "Utilización de deudas", almacen);
    store.leer();
    store.editar(original);
    const guardado = leerComentario(3, "Utilización de deudas", almacen);
    expect(guardado.ok === true ? guardado.texto : "").toBe(original);
  });
});

describe("comentarios por categoría · vista presentacional de la lectura", () => {
  test("con la lectura fallida muestra el aviso y el botón de reintento", () => {
    const html = renderVista(
      estado({
        fase: "error-lectura",
        texto: "Borrador del usuario",
        avisoLectura:
          "No se pudo leer la lectura guardada de esta categoría: el almacenamiento local falló. El texto anterior no se sobrescribirá.",
      }),
    );
    const plano = texto(html);
    expect(plano).toContain("No se pudo leer");
    expect(plano).toContain("no se sobrescribirá");
    expect(plano).toContain("Reintentar lectura");
    expect(html).toContain('role="alert"');
  });

  test("con una lectura previa recuperada muestra el texto anterior y pide confirmación explícita", () => {
    const html = renderVista(
      estado({
        fase: "leida",
        texto: "Borrador nuevo",
        textoPrevio: "Texto previo",
        requiereConfirmacion: true,
        avisoLectura:
          "Se recuperó el texto anterior de esta categoría. Su borrador no se ha guardado: el texto anterior no se sobrescribirá hasta que confirme el reemplazo.",
      }),
    );
    const plano = texto(html);
    expect(plano).toContain("Texto previo");
    expect(plano).toContain("Borrador nuevo");
    expect(plano).toContain("Reemplazar lectura guardada");
  });

  test("con un fallo de escritura muestra el aviso de guardado", () => {
    const html = renderVista(
      estado({
        fase: "leida",
        texto: "Texto en pantalla",
        avisoEscritura:
          "No se pudo guardar la lectura en este navegador. El texto sigue visible en pantalla, pero se perderá al recargar.",
      }),
    );
    expect(texto(html)).toContain("No se pudo guardar");
    expect(texto(html)).toContain("Texto en pantalla");
  });

  test("el cuadro de texto refleja el texto del modelo", () => {
    const html = renderVista(estado({ fase: "leida", texto: "Caja tensionada" }));
    expect(contenidoTextareas(html)).toEqual(["Caja tensionada"]);
  });
});

describe("comentarios por categoría · render SSR", () => {
  test("publica los 4 comentarios automáticos del backend tal cual", () => {
    const plano = texto(render());
    for (const comentario of COMENTARIOS.comentarios) {
      expect(plano).toContain(comentario.texto);
    }
  });

  test("publica la categoría que más empeora en su propio elemento, tomada del DTO", () => {
    const html = render();
    // El texto de los comentarios del fixture NO menciona la categoría: si la
    // vista ignorara el campo, esta aserción no podría pasar.
    for (const comentario of COMENTARIOS.comentarios) {
      expect(comentario.texto).not.toContain("Rentabilidad");
      expect(comentario.texto).not.toContain("categoría que más empeora");
    }
    expect(textoDeElemento(html, "comentarios-peor")).toBe(
      "Categoría que más empeora: Rentabilidad",
    );
  });

  test("sin categoría que más empeora no publica el elemento", () => {
    const html = render(resultadoCon(42, { comentarios: [], categoriaQueMasEmpeora: null }));
    expect(textoDeElemento(html, "comentarios-peor")).toBe("");
  });

  test("publica el promedio de cambio favorable de cada categoría", () => {
    const plano = texto(render());
    expect(plano).toContain("-57.82%");
    expect(plano).toContain("-8.99%");
    expect(plano).toContain("-8.87%");
    expect(plano).toContain("-31.48%");
  });

  test("muestra N/D cuando el backend no publica promedio", () => {
    const sinPromedio: AnalisisCategorias = {
      comentarios: [
        { categoria: "Liquidez", promedioCambio: null, texto: "Texto sin promedio." },
      ],
      categoriaQueMasEmpeora: null,
    };
    const plano = texto(render(resultadoCon(11, sinPromedio)));
    expect(plano).toContain("N/D");
    expect(plano).not.toContain("Categoría que más empeora:");
  });

  test("ofrece un cuadro de texto libre vacío por categoría", () => {
    const html = render();
    const areas = contenidoTextareas(html);
    expect(areas).toHaveLength(4);
    for (const area of areas) expect(area.trim()).toBe("");
  });

  test("el cuadro de texto tiene identificador y nombre accesible por categoría", () => {
    const html = render();
    expect(html.match(/<textarea/g)?.length ?? 0).toBe(4);
    expect(html).toContain('aria-label="Lectura del grupo para la categoría Rentabilidad"');
    expect(html).toContain('aria-label="Lectura del grupo para la categoría Liquidez"');
    const identificadores = [...html.matchAll(/<textarea[^>]*\sid="([^"]+)"/g)].map(
      (m) => m[1] ?? "",
    );
    expect(identificadores).toHaveLength(4);
    expect(new Set(identificadores).size).toBe(4);
  });

  test("no escribe ni lee el almacenamiento durante el render (SSR sin efectos)", () => {
    const almacen = new AlmacenFalso();
    render(resultadoCon(42), almacen);
    expect(almacen.lecturas).toHaveLength(0);
    expect(almacen.escrituras).toHaveLength(0);
  });

  test("sin resultado muestra un estado vacío y ningún comentario ni cuadro", () => {
    const html = render(null);
    expect(html).toContain("reporte-vacio");
    expect(html).not.toContain("<textarea");
    expect(texto(html)).toContain("No hay resultados disponibles");
    for (const comentario of COMENTARIOS.comentarios) {
      expect(html).not.toContain(comentario.texto);
    }
  });

  test("sin comentarios calculados informa el estado vacío del backend", () => {
    const html = render(resultadoCon(42, { comentarios: [], categoriaQueMasEmpeora: null }));
    expect(html).not.toContain("<textarea");
    expect(texto(html)).toContain("No hay comentarios calculados");
  });

  test("no inventa cifras ni nombres: solo publica lo que entrega el backend", () => {
    const plano = texto(render());
    expect(plano).toContain("Empresa Genérica");
    expect(plano).not.toContain("Altamira");
    expect(plano).not.toContain("resina");
    expect(plano).not.toContain("garrafones");
  });

  test("no depende de recursos externos ni de CDN", () => {
    const html = render();
    expect(html).not.toContain("http://");
    expect(html).not.toContain("https://");
    expect(html).not.toContain("<link");
    expect(html).not.toContain("@import");
  });

  test("aclara que la lectura libre es local y no se envía al aplicativo", () => {
    const plano = texto(render());
    expect(plano.toLowerCase()).toContain("no se envía");
  });
});
