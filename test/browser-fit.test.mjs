import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { buildHtml, copyRuntime, parseSlide, ROOT } from "../scripts/lib.mjs";
import { startServer, validateRenderedOutput } from "../scripts/render-validation.mjs";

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

test("Automatisches Inhaltsverzeichnis bleibt in Desktop und Hochformat lesbar", { timeout: 120000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-table-of-contents");
  const slides = [
    "<!-- slide\ntype: title\n-->\n# Inhaltsverzeichnis-Test",
    "<!-- slide\ntype: table-of-contents\nsection: Übersicht\n-->\n## Inhaltsverzeichnis"
  ];
  for (let chapter = 1; chapter <= 4; chapter++) {
    slides.push(`<!-- slide\ntype: section\n-->\n## Kapitel ${chapter}`);
    for (let item = 1; item <= 4; item++)
      slides.push(`<!-- slide\ntype: content\n-->\n## Thema ${chapter}.${item}\nKurzer Inhalt.`);
  }
  const data = makeData(slides);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, path.join(ROOT, "presentations", "beispiel-lernfeld", "cybersecurity"));
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const result = await validateRenderedOutput(out, { viewport });
      assert.notEqual(result.slides[1].status, "overflow", `${viewport.width}x${viewport.height}: ${JSON.stringify(result.slides[1])}`);
      assert.equal(result.slides[1].rawDirectiveVisible, false);
    }
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});

test("H3-Unterüberschriften zeigen Abstand und visuelle Hierarchie", { timeout: 120000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-subheadings");
  const data = makeData([
    "<!-- slide\ntype: title\n-->\n# Unterüberschriften-Test",
    `<!-- slide
type: content
-->
## Besondere Situationen
### Ätzende Flüssigkeit
- Augen und Haut sofort mit viel Wasser spülen
- Zehn Minuten spülen
- Ärztliche Hilfe aufsuchen
### Verletzte Person bewegen?
- Grundsätzlich nicht bewegen oder transportieren
- Ausnahme: akute Gefahr
### Elektrischer Strom
- Zuerst den Strom ausschalten`,
    `<!-- slide
type: content
layout: columns
columns: 2
columnWidths: [65, 35]
columnTypes: [text, image]
-->
## Bewusstlose Person
Reagiert die verletzte Person nicht:
1. Atmung überprüfen
2. Rettungsdienst alarmieren

### Weitere Massnahmen

- Nichts zu trinken geben
- Vor Witterung schützen
<!-- column -->
![Schematische Darstellung](assets/passwort-suchraum.svg)`
  ]);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, path.join(ROOT, "presentations", "beispiel-lernfeld", "cybersecurity"));
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const result = await validateRenderedOutput(out, { viewport });
      assert.notEqual(result.slides[1].status, "overflow", `${viewport.width}x${viewport.height}: ${JSON.stringify(result.slides[1])}`);
      assert.notEqual(result.slides[2].status, "overflow", `${viewport.width}x${viewport.height}: ${JSON.stringify(result.slides[2])}`);
    }
    const { chromium } = await import("playwright");
    const { server, url } = await startServer(out);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.goto(url, { waitUntil: "load" });
      await page.waitForFunction(() => window.Reveal?.isReady?.());
      await page.evaluate(() => window.Reveal.slide(1));
      const hierarchy = await page.locator(".present .slide-content").evaluate(content => {
        const title = content.querySelector(":scope > h2");
        const subheadings = Array.from(content.querySelectorAll(":scope > h3"));
        return {
          titleSize: Number.parseFloat(getComputedStyle(title).fontSize),
          subheadingSizes: subheadings.map(node => Number.parseFloat(getComputedStyle(node).fontSize)),
          borders: subheadings.map(node => Number.parseFloat(getComputedStyle(node).borderLeftWidth)),
          gaps: subheadings.map(node => node.getBoundingClientRect().top - node.previousElementSibling.getBoundingClientRect().bottom)
        };
      });
      assert.ok(hierarchy.subheadingSizes.every(size => size < hierarchy.titleSize));
      assert.ok(hierarchy.borders.every(width => width > 0));
      assert.ok(hierarchy.gaps.every(gap => gap >= 10), JSON.stringify(hierarchy));

      await page.evaluate(() => window.Reveal.slide(2));
      const columnHierarchy = await page.locator(".present .slide-content").evaluate(content => {
        const title = content.querySelector(":scope > h2");
        const subheading = content.querySelector(":scope .slide-column > h3");
        return {
          titleSize: Number.parseFloat(getComputedStyle(title).fontSize),
          subheadingSize: Number.parseFloat(getComputedStyle(subheading).fontSize),
          border: Number.parseFloat(getComputedStyle(subheading).borderLeftWidth),
          gap: subheading.getBoundingClientRect().top - subheading.previousElementSibling.getBoundingClientRect().bottom
        };
      });
      assert.ok(columnHierarchy.subheadingSize < columnHierarchy.titleSize);
      assert.ok(columnHierarchy.border > 0);
      assert.ok(columnHierarchy.gap >= 10, JSON.stringify(columnHierarchy));
    } finally {
      await browser.close();
      await new Promise(resolve => server.close(resolve));
    }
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

test("Medienlayout, Browser-Vollbild und Video-Lebenszyklus funktionieren im Browser", { timeout: 120000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-media");
  const sourceDir = path.join(ROOT, "presentations", "abnahme", "phase-2b");
  const data = makeData([
    "<!-- slide\ntype: title\n-->\n# Phase 2B",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: contain\nbrowserFullscreen: true\nmediaBackground: black\n-->\n## Contain\n![Breites Testmotiv](assets/medienmotiv.svg)",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: cover\nmediaWidth: 70\nmediaHeight: 55\nmediaBackground: transparent\n-->\n## Cover reduziert\n![Breites Testmotiv](assets/medienmotiv.svg)",
    "<!-- slide\ntype: image\nlayout: media\nmediaStage: slide\nmediaFit: cover\nmediaBackground: transparent\nbrowserFullscreen: true\nmediaCaption: Bühnenbeschriftung\n-->\n## Wird auf der Bühne ausgeblendet\n![Breites Testmotiv](assets/medienmotiv.svg)",
    "<!-- slide\ntype: image\nlayout: media\nmediaStage: slide\nmediaFit: contain\n-->\n## Schwarzer Standard\n![Breites Testmotiv](assets/medienmotiv.svg)",
    "<!-- slide\ntype: content\nlayout: media\nbrowserFullscreen: true\nvideoPoster: assets/video-poster.svg\nvideoCaptions: assets/demo.vtt\n-->\n## Video\n@[video](assets/demo.webm \"Kurzes Demonstrationsvideo\")"
  ]);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, sourceDir);
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const result = await validateRenderedOutput(out, { viewport });
      assert.equal(result.overflow.length, 0, `${viewport.width}x${viewport.height}: ${JSON.stringify(result.overflow)}`);
      assert.equal(result.slides[1].media.fit, "contain");
      assert.equal(result.slides[2].media.fit, "cover");
      assert.ok(result.slides[2].media.width < result.slides[1].media.width);
      assert.equal(result.slides[3].media.stage, "slide");
      assert.equal(result.slides[3].media.viewportBackground, "rgba(0, 0, 0, 0)");
      assert.notEqual(result.slides[3].media.slideShellBackground, "rgb(0, 0, 0)");
      assert.ok(result.slides[3].media.height > result.slides[3].slideHeight * .95);
      assert.ok(result.slides[3].media.primaryHeight > result.slides[3].media.height * .95);
      assert.ok(result.slides[3].media.primaryWidth > result.slides[3].media.width * .95);
      assert.equal(result.slides[4].media.viewportBackground, "rgb(0, 0, 0)");
      assert.equal(result.slides[4].media.slideShellBackground, "rgb(0, 0, 0)");
      assert.equal(result.slides[5].media.kind, "video");
      assert.equal(result.slides[5].media.hasPoster, true);
      assert.equal(result.slides[5].media.captionTracks, 1);
      assert.equal(result.slides[5].media.controls, true);
      assert.equal(result.slides[5].media.autoplay, false);
      assert.equal(result.slides[5].media.muted, false);
      assert.ok(result.slides.filter(slide => slide.media).every(slide => !slide.media.fullscreenButtonNavigationOverlap));
    }

    const { chromium } = await import("playwright");
    const { server, url } = await startServer(out);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.goto(url, { waitUntil: "load" });
      await page.waitForFunction(() => window.Reveal?.isReady?.() && window.PresentationMedia);
      await page.evaluate(() => window.Reveal.slide(5));
      await page.locator(".present .media-fullscreen-button").click();
      await page.waitForFunction(() => Boolean(document.fullscreenElement));
      const before = await page.locator(".present video").evaluate(video => {
        video.currentTime = Math.min(.2, Number.isFinite(video.duration) ? video.duration / 2 : .2);
        return video.currentTime;
      });
      await page.evaluate(() => document.exitFullscreen());
      await page.waitForFunction(() => !document.fullscreenElement);
      const after = await page.locator(".present video").evaluate(video => video.currentTime);
      assert.ok(Math.abs(after - before) < .1, `Videoposition änderte sich von ${before} auf ${after}`);
      const paused = await page.evaluate(() => {
        const video = document.querySelector(".present video");
        video.pause = () => { video.dataset.pausedByTest = "true"; };
        window.PresentationMedia.pauseInactiveVideos({ currentSlide: window.Reveal.getSlides()[1] });
        return video.dataset.pausedByTest;
      });
      assert.equal(paused, "true");

      const unavailable = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await unavailable.addInitScript(() => {
        Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true });
      });
      await unavailable.goto(url, { waitUntil: "load" });
      await unavailable.waitForFunction(() => window.PresentationMedia);
      assert.equal(await unavailable.locator(".media-fullscreen-button").first().isHidden(), true);
      assert.match(await unavailable.locator(".media-fullscreen-status").first().textContent(), /nicht verfügbar/);
      await unavailable.close();
      await page.close();
    } finally {
      await browser.close();
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});

test("Markdown-Animationen steuern Reveal-Schritte, Ketten, Fokus, Reset und Druck deterministisch", { timeout: 180000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-animations");
  const sourceDir = path.join(ROOT, "presentations", "abnahme", "phase-2b");
  const data = makeData([
    "<!-- slide\ntype: title\n-->\n# Phase 3",
    `<!-- slide
type: content
-->
## Schrittweise Liste
<!-- animation: appear; trigger: click -->
- [Erster Link](https://example.org/erstens)

<!-- animation: appear; trigger: click -->
- Zweiter Punkt

<!-- animation: appear; trigger: click -->
- Dritter Punkt
<!-- animation:end -->`,
    `<!-- slide
type: content
-->
## Effekte und Kette
<!-- animation: appear; trigger: immediate -->
Sofort sichtbar.

<!-- animation: disappear; trigger: click -->
[Dieser Link verschwindet](https://example.org/weg)

<!-- animation: highlight; trigger: after-previous; color: yellow -->
Diese Kernaussage folgt automatisch.

<!-- animation: dim; trigger: after-previous -->
Dieses Beispiel tritt danach zurück.

<!-- animation: grow; trigger: click -->
> [!HINWEIS]
> Die Betonung bleibt innerhalb des Inhaltsbereichs.
<!-- animation:end -->`,
    `<!-- slide
type: theory
layout: columns
columns: 2
columnWidths: [65, 35]
columnTypes: [text, mixed]
-->
## Spaltenfolge
<!-- animation: appear; trigger: click -->
Linke Spalte, erster Schritt.

<!-- animation: highlight; trigger: click; color: blue -->
Linke Spalte, zweiter Schritt.

<!-- column -->

<!-- animation: grow; trigger: click -->
> [!FRAGE]
> Rechte Spalte, dritter Schritt.
<!-- animation:end -->`,
    `<!-- slide
type: content
fit: auto
-->
## Verborgener Inhalt zählt
<!-- animation: appear; trigger: click -->
${bullets(13)}
<!-- animation:end -->`,
    "<!-- slide\ntype: content\n-->\n## Normale Regression\n- Ohne Animation\n- Unverändert sichtbar",
    "<!-- slide\ntype: image\nlayout: media\nbrowserFullscreen: true\n-->\n## Medienregression\n![Breites Testmotiv](assets/medienmotiv.svg)",
    `<!-- slide
type: content
-->
## Animierte Tabelle
<!-- animation: appear; trigger: click -->
| Notfall | Nummer |
| --- | ---: |
| Sanität | **144** |
| Polizei | **117** |
<!-- animation:end -->`
  ]);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, sourceDir);
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const result = await validateRenderedOutput(out, { viewport });
      assert.equal(result.overflow.length, 0, `${viewport.width}x${viewport.height}: ${JSON.stringify(result.overflow)}`);
      assert.equal(result.rawDirectives.length, 0);
      assert.deepEqual(result.slides[1].animations.map(group => group.fragmentIndex), [0, 1, 2]);
      assert.deepEqual(result.slides[3].animations.map(group => group.order), [1, 2, 3]);
      assert.equal(result.slides[4].status === "overflow", false);
      assert.ok(result.slides.every(slide => !slide.growOverflow));
      assert.ok(result.slides.every(slide => !slide.footerOverlap && !slide.navigationFooterOverlap));
    }

    const { chromium } = await import("playwright");
    const { server, url } = await startServer(out);
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.goto(url, { waitUntil: "load" });
      await page.waitForFunction(() => window.Reveal?.isReady?.() && window.PresentationAnimations);

      await page.evaluate(() => window.Reveal.slide(1));
      await page.waitForFunction(() => document.querySelectorAll(".present .animation-group").length === 3);
      const initial = await page.locator(".present .animation-group").evaluateAll(groups => groups.map(group => ({
        state: group.dataset.animationState,
        inert: group.inert,
        tabindex: group.querySelector("a")?.getAttribute("tabindex") ?? null,
        top: group.getBoundingClientRect().top
      })));
      assert.ok(initial.every(group => group.state === "initial"));
      assert.equal(initial[0].inert, true);
      assert.equal(initial[0].tabindex, "-1");
      await page.evaluate(() => window.Reveal.next());
      await page.waitForFunction(() => document.querySelectorAll(".present .animation-group")[0].dataset.animationState === "completed");
      let states = await page.locator(".present .animation-group").evaluateAll(groups => groups.map(group => group.dataset.animationState));
      assert.deepEqual(states, ["completed", "initial", "initial"]);
      assert.equal(await page.locator(".present .animation-group").first().locator("a").getAttribute("tabindex"), null);
      await page.evaluate(() => window.Reveal.next());
      await page.waitForFunction(() => document.querySelectorAll(".present .animation-group")[1].dataset.animationState === "completed");
      states = await page.locator(".present .animation-group").evaluateAll(groups => groups.map(group => group.dataset.animationState));
      assert.deepEqual(states, ["completed", "completed", "initial"]);
      await page.evaluate(() => window.Reveal.prev());
      await page.waitForFunction(() => document.querySelectorAll(".present .animation-group")[1].dataset.animationState === "initial");
      states = await page.locator(".present .animation-group").evaluateAll(groups => groups.map(group => group.dataset.animationState));
      assert.deepEqual(states, ["completed", "initial", "initial"]);

      await page.evaluate(() => window.Reveal.slide(2));
      await page.waitForFunction(() => document.querySelector('.present [data-animation-trigger="immediate"]').dataset.animationState === "completed");
      const visibleInitialEffects = await page.locator(".present .animation-group").evaluateAll(groups =>
        groups.slice(1).map(group => ({
          effect: group.dataset.animationEffect,
          state: group.dataset.animationState,
          visibility: getComputedStyle(group).visibility,
          opacity: Number.parseFloat(getComputedStyle(group).opacity)
        }))
      );
      assert.ok(visibleInitialEffects.every(group =>
        group.state === "initial" && group.visibility === "visible" && group.opacity > 0
      ));
      await page.evaluate(() => window.Reveal.next());
      await page.waitForFunction(() => document.querySelectorAll(".present .animation-group")[3].dataset.animationState === "completed", null, { timeout: 4000 });
      const chain = await page.locator(".present .animation-group").evaluateAll(groups => groups.map(group => ({
        state: group.dataset.animationState,
        inert: group.inert,
        tabindex: group.querySelector("a")?.getAttribute("tabindex") ?? null
      })));
      assert.deepEqual(chain.slice(0, 4).map(group => group.state), ["completed", "completed", "completed", "completed"]);
      assert.equal(chain[1].inert, true);
      assert.equal(chain[1].tabindex, "-1");

      await page.evaluate(() => {
        window.Reveal.slide(2, 0, -1);
        window.PresentationAnimations.enterSlide(window.Reveal.getCurrentSlide());
      });
      await page.waitForFunction(() => document.querySelector('.present [data-animation-trigger="immediate"]').dataset.animationState === "completed");
      await page.evaluate(() => window.Reveal.next());
      await page.waitForFunction(() => document.querySelectorAll(".present .animation-group")[1]?.dataset.animationState === "running");
      await page.evaluate(() => window.Reveal.slide(5));
      await page.waitForTimeout(700);
      assert.ok(await page.locator(".slides > section").nth(2).locator(".animation-group").evaluateAll(groups => groups.every(group => group.dataset.animationState === "initial")));
      await page.evaluate(() => window.Reveal.slide(2, 0, -1));
      await page.waitForFunction(() => document.querySelector('.present [data-animation-trigger="immediate"]').dataset.animationState === "completed");
      assert.ok(await page.locator('.present [data-animation-trigger="after-previous"]').evaluateAll(groups => groups.every(group => group.dataset.animationState === "initial")));
      await page.evaluate(() => window.Reveal.slide(3, 0, -1));
      assert.deepEqual(await page.locator(".present .animation-group").evaluateAll(groups => groups.map(group => group.dataset.animationState)), ["initial", "initial", "initial"]);

      await page.evaluate(() => window.Reveal.slide(6));
      await page.locator(".present .media-fullscreen-button").click();
      await page.waitForFunction(() => Boolean(document.fullscreenElement));
      await page.evaluate(() => document.exitFullscreen());
      await page.waitForFunction(() => !document.fullscreenElement);

      await page.evaluate(() => window.Reveal.slide(7));
      assert.equal(await page.locator(".present .animation-group > table").count(), 1);
      assert.equal(await page.locator(".present .animation-group").getAttribute("data-animation-state"), "initial");
      await page.evaluate(() => window.Reveal.next());
      await page.waitForFunction(() => document.querySelector(".present .animation-group")?.dataset.animationState === "completed");

      const reduced = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
      await reduced.goto(url, { waitUntil: "load" });
      await reduced.waitForFunction(() => window.Reveal?.isReady?.() && window.PresentationAnimations);
      await reduced.evaluate(() => window.Reveal.slide(1));
      await reduced.evaluate(() => window.Reveal.next());
      await reduced.waitForFunction(() => document.querySelector(".present .animation-group")?.dataset.animationState === "completed");
      assert.ok(await reduced.locator(".present .animation-group").first().evaluate(group => Number.parseFloat(getComputedStyle(group).transitionDuration) <= .001));
      await reduced.close();

      const print = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await print.emulateMedia({ media: "print" });
      await print.goto(url, { waitUntil: "load" });
      await print.waitForFunction(() => window.Reveal?.isReady?.());
      await print.evaluate(() => window.Reveal.slide(1));
      const printed = await print.locator(".present .animation-group").evaluateAll(groups => groups.map(group => {
        const style = getComputedStyle(group);
        return { opacity: style.opacity, visibility: style.visibility, transform: style.transform };
      }));
      assert.ok(printed.every(group => group.opacity === "1" && group.visibility === "visible" && group.transform === "none"));
      await print.close();
      await page.close();
    } finally {
      await browser.close();
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});

test("Externe Medien bleiben bis zum Aktivierungsklick lokal und besitzen robuste Fallbacks", { timeout: 180000 }, async () => {
  const out = path.join(ROOT, "dist", "test-browser-external-media");
  const sourceDir = path.join(ROOT, "presentations", "abnahme", "phase-4");
  const data = makeData([
    "<!-- slide\ntype: title\n-->\n# Phase 4",
    "<!-- slide\ntype: theory\nlayout: media\nbrowserFullscreen: true\nmediaPoster: assets/poster.svg\nyoutubeStart: 45\nyoutubeEnd: 130\n-->\n## YouTube\n@[youtube](https://youtu.be/M7lc1UVf-VE \"YouTube-Testvideo\")",
    "<!-- slide\ntype: image\nlayout: media\nbrowserFullscreen: true\n-->\n## Bild\n![Externes Testbild](https://media.example.org/test.svg?v=1)",
    "<!-- slide\ntype: content\nlayout: media\nvideoPoster: assets/poster.svg\n-->\n## Video\n@[video](https://media.example.org/test.mp4 \"Externes Testvideo\")",
    "<!-- slide\ntype: content\nlayout: media\n-->\n## Fehler\n@[video](https://fail.example.org/test.webm \"Fehlerhaftes Testvideo\")",
    "<!-- slide\ntype: image\nlayout: media\n-->\n## Lokal\n![Lokales Medium](assets/lokal.svg)",
    "<!-- slide\ntype: content\n-->\n## Animation\n<!-- animation: appear; trigger: immediate -->\nKein externer Abruf.\n<!-- animation:end -->"
  ]);
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, sourceDir);
  await fs.writeFile(path.join(out, "index.html"), buildHtml(data));
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const result = await validateRenderedOutput(out, { viewport });
      assert.equal(result.overflow.length, 0, `${viewport.width}x${viewport.height}: ${JSON.stringify(result.overflow)}`);
      assert.equal(result.rawDirectives.length, 0);
    }
    const { chromium } = await import("playwright");
    const { server, url } = await startServer(out);
    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      const externalRequests = [];
      await context.route(/^https:\/\//, async route => {
        const requestUrl = route.request().url();
        externalRequests.push(requestUrl);
        if (requestUrl.includes("fail.example.org")) return route.abort("failed");
        if (requestUrl.includes("youtube-nocookie.com"))
          return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Player</title>" });
        if (requestUrl.includes(".svg"))
          return route.fulfill({ status: 200, contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#1683a7"/></svg>' });
        return route.fulfill({ status: 200, contentType: "video/mp4", body: Buffer.from("kontrolliertes-testmedium") });
      });
      const page = await context.newPage();
      await page.goto(url, { waitUntil: "load" });
      await page.waitForFunction(() => window.Reveal?.isReady?.() && window.PresentationMedia);
      assert.equal(externalRequests.length, 0);
      assert.equal(await page.locator('link[rel="preconnect"], link[rel="dns-prefetch"], link[rel="prefetch"]').count(), 0);
      assert.equal(await page.locator('iframe[src^="https:"], img[src^="https:"], video[src^="https:"]').count(), 0);

      for (const index of [1, 2, 3, 4]) {
        await page.evaluate(target => window.Reveal.slide(target), index);
        await page.waitForTimeout(50);
      }
      await page.locator(".present .external-media-load").focus();
      await page.locator(".present .external-media-load").hover();
      await page.evaluate(() => window.Reveal.slide(6));
      await page.waitForFunction(() => document.querySelector(".present .animation-group")?.dataset.animationState === "completed");
      assert.equal(externalRequests.length, 0);

      await page.evaluate(() => window.Reveal.slide(1));
      await page.locator(".present .media-fullscreen-button").click();
      await page.waitForFunction(() => Boolean(document.fullscreenElement));
      assert.equal(externalRequests.length, 0);
      await page.evaluate(() => document.exitFullscreen());
      await page.locator(".present .external-media-load").click();
      await page.waitForFunction(() => document.querySelector(".present .external-media")?.dataset.externalState === "loaded");
      assert.equal(externalRequests.length, 1);
      assert.match(externalRequests[0], /^https:\/\/www\.youtube-nocookie\.com\/embed\/M7lc1UVf-VE\?controls=1&playsinline=1&start=45&end=130$/);
      const iframe = page.locator(".present iframe");
      assert.equal(await iframe.getAttribute("referrerpolicy"), "strict-origin-when-cross-origin");
      assert.match(await iframe.getAttribute("sandbox"), /allow-scripts/);
      assert.equal(await page.locator(".present .external-media-link").getAttribute("rel"), "noopener noreferrer");
      await page.evaluate(() => window.Reveal.slide(5));
      assert.equal(await page.locator(".slides > section").nth(1).locator("iframe").count(), 0);

      await page.evaluate(() => window.Reveal.slide(2));
      await page.locator(".present .external-media-load").click();
      await page.waitForFunction(() => document.querySelector(".present .external-media")?.dataset.externalState === "loaded");
      assert.equal(externalRequests.filter(item => item.includes("media.example.org")).length, 1);

      await page.evaluate(() => window.Reveal.slide(4));
      await page.locator(".present .external-media-load").click();
      await page.waitForFunction(() => document.querySelector(".present .external-media")?.dataset.externalState === "error");
      assert.match(await page.locator(".present .external-media-status").textContent(), /konnte nicht geladen/);
      assert.equal(await page.locator(".present .external-media-load").textContent(), "Erneut versuchen");

      await context.setOffline(true);
      await page.evaluate(() => window.Reveal.slide(3));
      await page.locator(".present .external-media-load").click({ force: true });
      assert.equal(await page.locator(".present .external-media").getAttribute("data-external-state"), "offline");
      assert.equal(await page.locator(".present .external-media-link").isVisible(), true);
      await context.setOffline(false);
      await page.waitForFunction(() => document.querySelector(".present .external-media")?.dataset.externalState === "blocked");

      const print = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await print.emulateMedia({ media: "print" });
      await print.goto(url, { waitUntil: "load" });
      await print.evaluate(() => window.Reveal.slide(1));
      assert.equal(await print.locator(".present .external-media-placeholder").isVisible(), true);
      assert.equal(await print.locator(".present .external-media-load").isHidden(), true);
      await print.close();
      await context.close();
    } finally {
      await browser.close();
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});
