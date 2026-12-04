import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import postcss from "postcss";
import { ReferenciasComparacion } from "../src/web/ReferenciasComparacion";

test("ambas tablas reservan columnas y alinean la etiqueta del campo a la izquierda", async () => {
  const html = renderToStaticMarkup(<ReferenciasComparacion empresaId={1} anioT={2031} industria={[]} cifrasPublicadasT1={null} ocupado={false} onIndustria={async () => {}} onPublicados={async () => {}} />);
  expect((html.match(/class="referencias-tabla"/g) ?? []).length).toBe(2);
  const css = postcss.parse(await Bun.file(new URL("../src/web/styles.css", import.meta.url)).text());
  const declarations = (selector: string) => {
    const result: Record<string, string> = {};
    css.walkRules((rule) => {
      if (rule.selectors.includes(selector)) rule.walkDecls((decl) => { result[decl.prop] = decl.value; });
    });
    return result;
  };
  expect(declarations(".referencias-tabla")["table-layout"]).toBe("fixed");
  expect(declarations(".referencias-tabla tbody th")["white-space"]).toBe("normal");
  expect(declarations(".referencias-tabla td:nth-child(2)")["text-align"]).toBe("left");
  expect(declarations(".referencias-tabla th:first-child").width).toBe("32%");
  expect(declarations(".referencias-tabla th:last-child").width).toBe("100px");
});
