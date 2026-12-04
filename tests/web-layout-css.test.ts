import { expect, test } from "bun:test";

test("el contenido principal se centra con espacio adaptable y diseño móvil", async () => {
  const css = await Bun.file(new URL("../src/web/styles.css", import.meta.url)).text();
  expect(css).toMatch(/main\s*>\s*\*\s*\{[^}]*margin-inline:\s*auto/s);
  expect(css).toMatch(/--ancho-contenido:\s*100%/);
  expect(css).toMatch(/\.indicadores-vista[^{}]*\.comparacion-vista[^{}]*\{[^}]*max-width:\s*var\(--ancho-contenido\)/s);
  expect(css).toMatch(/main\s*\{[^}]*padding:\s*var\(--space-8\)\s+clamp\(var\(--space-4\),\s*4vw,\s*var\(--space-12\)\)/s);
  expect(css).toMatch(/@media\s*\(max-width:\s*800px\)\s*\{[^}]*\.estructura\s*\{\s*grid-template-columns:\s*1fr/s);
});
