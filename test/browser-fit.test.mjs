import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { buildHtml, copyRuntime, parseSlide, ROOT } from "../scripts/lib.mjs";
import { validateRenderedOutput } from "../scripts/render-validation.mjs";

function makeData(rawSlides) {
  const slides = rawSlides.map((raw, index) => parseSlide(raw, index));
  return {
    config: {
      title: "Fit-Test", language: "de-CH", learningField: "Regressionstest", topic: "Überlauf",
      theme: { transition: "none" },
      sources: { enabled: false, generateSlides: false, showImageAttribution: false, showSlideReferences: false }
    },
    slides, refs: { order: [], numbers: {} }, sources: {}
  };
}

const bullets = count => Array.from({ length: count }, (_, i) => `- Listenpunkt ${i + 1} mit einer verständlichen Erklärung`).join("\n");

test("Browser-Fit misst echte Layouts und respektiert manuelle Sperren", { timeout: 120000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-fit");
  const data = makeData([
    "<!-- slide\ntype: title\n-->\n# Zentrierter Titel\n## Untertitel",
    "<!-- slide\ntype: section\n-->\n## Zentrierter Abschnitt\nOrientierung",
    "<!-- slide\ntype: content\n-->\n## Normale Folie\n- Kurz\n- Klar",
    `<!-- slide\ntype: content\nfit: auto\n-->\n## Grund für Unfälle\n- Menschliche Faktoren:\n  - Fehlende Erfahrung\n  - Falsche Risikoeinschätzung, besonders bei jungen Menschen\n  - Unachtsamkeit\n  - Zeitdruck\n  - Gefahren der Routine\n  - Schlafmangel\n- Organisatorische Mängel:\n  - Unklare Instruktionen\n  - Fehlende Schutzausrüstung\n  - Ungeeignete Arbeitsorganisation\n- Technische Ursachen:\n  - Defekte oder mangelhaft gewartete Arbeitsmittel`,
    `<!-- slide\ntype: content\nfit: auto\n-->\n## Nicht auflösbarer Überlauf\n${bullets(45)}`,
    `<!-- slide\ntype: content\ncontentSize: 27\n-->\n## Manuell gesetzter Inhalt\n${bullets(26)}`,
    `<!-- slide\ntype: content\ntitleSize: 40\n-->\n## Ein absichtlich längerer, manuell fixierter Titel für den Sperrentest\n${bullets(14)}`,
    "<!-- slide\ntype: code\n-->\n## Code\n```js\nconsole.log('passt');\n```"
  ]);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, path.join(ROOT, "presentations", "beispiel-lernfeld", "cybersecurity"));
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    const result = await validateRenderedOutput(out, { viewport: { width: 1920, height: 1080 } });
    assert.equal(result.slides[0].status, "unchanged");
    assert.equal(result.slides[1].status, "unchanged");
    assert.equal(result.slides[2].status, "unchanged");
    assert.ok(result.slides[0].titleTop > result.slides[2].titleTop + 100);
    assert.ok(result.slides[1].titleTop > result.slides[2].titleTop + 100);
    assert.equal(result.slides[3].status, "adjusted");
    assert.equal(result.slides[3].effectiveContentSize, 31);
    assert.equal(result.slides[4].status, "overflow");
    assert.equal(result.slides[5].effectiveContentSize, 27);
    assert.equal(result.slides[5].status, "overflow");
    assert.equal(result.slides[6].effectiveTitleSize, 40);
    assert.ok(result.slides[6].effectiveContentSize < 32);
    assert.equal(result.slides[7].effectiveContentSize >= 20, true);
    assert.ok(Math.abs(result.slides[2].titleTop - result.slides[7].titleTop) <= 2);
    assert.ok(result.slides.every(slide => !slide.footerOverlap));
    assert.ok(result.slides.every(slide => !slide.navigationFooterOverlap));
    const resized = await validateRenderedOutput(out, { viewport: { width: 1280, height: 720 } });
    assert.deepEqual(resized.slides.map(x => x.status), result.slides.map(x => x.status));
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});

test("Spalten, Hinweisboxen und Hochformat-Stacking werden im Browser geprüft", { timeout: 120000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-columns");
  const denseColumn = Array.from({ length: 13 }, (_, index) => `- Detail ${index + 1} mit erklärendem Text für die überlaufende Einzelspalte`).join("\n");
  const data = makeData([
    "<!-- slide\ntype: title\n-->\n# Phase 2A",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\n-->\n## Zwei Textspalten\n- Links eins\n- Links zwei\n<!-- column -->\n- Rechts eins\n- Rechts zwei",
    "<!-- slide\ntype: theory\nlayout: columns\ncolumns: 2\ncolumnWidths: [65, 35]\ncolumnTypes: [text, image]\n-->\n## Text und Bild\nDie linke Spalte erklärt den Zusammenhang kurz und klar.\n\n> [!HINWEIS|compact]\n> Das Bild bleibt unverzerrt.\n<!-- column -->\n![Schematische Passwortgrafik](assets/passwort-suchraum.svg)",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 3\n-->\n## Drei Spalten\nA\n<!-- column -->\n> [!FRAGE]\n> Warum?\n<!-- column -->\nC",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 4\ncontentSize: 24\n-->\n## Vier Spalten\nA\n<!-- column -->\nB\n<!-- column -->\nC\n<!-- column -->\nD",
    `<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\nfit: auto\n-->\n## Einzelspalten-Fit\n${denseColumn}\n<!-- column -->\nKurz.`,
    `<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncontentSize: 32\n-->\n## Manueller Spaltenüberlauf\n${bullets(28)}\n<!-- column -->\nKurz.`
  ]);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, path.join(ROOT, "presentations", "beispiel-lernfeld", "cybersecurity"));
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }]) {
      const result = await validateRenderedOutput(out, { viewport });
      assert.equal(result.slides[1].columns.length, 2);
      assert.equal(result.slides[2].columns.length, 2);
      assert.ok(result.slides[2].columns[0].width > result.slides[2].columns[1].width);
      assert.equal(result.slides[3].columns.length, 3);
      assert.equal(result.slides[4].columns.length, 4);
      assert.equal(result.slides[5].status, "adjusted");
      assert.ok(result.slides[5].effectiveContentSize < result.slides[5].originalContentSize);
      assert.deepEqual(result.slides[5].overflowColumns, []);
      assert.equal(result.slides[6].status, "overflow");
      assert.equal(result.slides[6].effectiveContentSize, 32);
      assert.ok(result.slides[6].overflowColumns.includes(1));
      assert.ok(result.slides.every(slide => !slide.footerOverlap));
      assert.ok(result.slides.every(slide => !slide.navigationFooterOverlap));
      assert.ok(result.slides.every(slide => !slide.rawDirectiveVisible));
      const image = result.slides[2].columns[1].images[0];
      assert.ok(image.naturalRatio > 0);
      assert.ok(Math.abs(image.naturalRatio - image.renderedRatio) < 0.03);
    }
    const portrait = await validateRenderedOutput(out, { viewport: { width: 390, height: 844 } });
    assert.equal(portrait.slides.length, 7);
    assert.ok(portrait.slides.every(slide => slide.status !== "pending"));
    assert.equal(portrait.slides[1].columns[0].textAlign, "left");
    assert.equal(portrait.slides[2].columns[0].textAlign, "left");
    for (const index of [1, 2, 3, 4])
      assert.equal(portrait.slides[index].columnsStacked, true, `Folie ${index + 1}: ${JSON.stringify(portrait.slides[index].columns)}`);
    assert.equal(portrait.slides[1].status === "overflow", false);
    assert.ok(portrait.slides.every(slide => !slide.footerOverlap));
    assert.ok(portrait.slides.every(slide => !slide.navigationFooterOverlap));
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});
