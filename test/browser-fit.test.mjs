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
