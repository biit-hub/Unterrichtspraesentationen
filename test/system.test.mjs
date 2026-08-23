import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  parseSlide, parseSlideContent, parseMediaContent, splitSlides, collectReferences,
  parseAnimationDirective, outputPath, buildHtml, validate, build, exceedsSizeWarning,
  parseYouTubeUrl, parseExternalMediaUrl, MEDIA_FILE_WARNING_BYTES, ROOT
} from "../scripts/lib.mjs";

function presentationData(rawSlides, sources = {}) {
  const slides = rawSlides.map((raw, index) => parseSlide(raw, index));
  const refs = collectReferences(slides);
  return {
    config: {
      title: "Test", language: "de-CH", learningField: "Test", topic: "Bausteine",
      theme: { transition: "none" },
      sources: { enabled: true, generateSlides: false, showImageAttribution: true, showSlideReferences: true }
    },
    slides, refs, sources
  };
}

async function validateMarkdown(markdown, sources = "{}\n", assets = {}, config = "title: Test\nlearningField: Test\ntopic: Phase 2A\nstatus: draft\n") {
  const dir = path.join(ROOT, "presentations", "test-temp", `phase-2a-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  await fs.writeFile(path.join(dir, "presentation.yml"), config);
  await fs.writeFile(path.join(dir, "slides.md"), markdown);
  await fs.writeFile(path.join(dir, "sources.yml"), sources);
  for (const [relative, content] of Object.entries(assets)) {
    const file = path.join(dir, relative);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content);
  }
  try { return await validate(dir); }
  finally { await fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); }
}

test("Folientrennung ignoriert Trennlinien in Code", () => {
  const slides = splitSlides("# A\n\n---\n\n# B");
  assert.equal(slides.length, 2);
});
test("Metadaten und Standardwerte", () => {
  const s = parseSlide("<!-- slide\ntype: assignment\n-->\n## Auftrag", 1);
  assert.equal(s.meta.category, "assignment"); assert.equal(s.meta.layout, "top");
  assert.equal(s.meta.fit, "auto");
  assert.equal(parseSlide("# Titel", 0).meta.type, "title");
});
test("Automatisches Inhaltsverzeichnis gruppiert Kapitel und dedupliziert aufeinanderfolgende Folientitel", async () => {
  const rawSlides = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: table-of-contents\nsection: Übersicht\n-->\n## Inhaltsverzeichnis",
    "<!-- slide\ntype: section\n-->\n## Grundlagen",
    "<!-- slide\ntype: content\n-->\n## Unfallursachen\nA",
    "<!-- slide\ntype: content\n-->\n## Unfallursachen\nB",
    "<!-- slide\ntype: content\n-->\n## Schutzmassnahmen\nC",
    "<!-- slide\ntype: content\n-->\n## Unfallursachen\nD",
    "<!-- slide\ntype: section\n-->\n## Verhalten im Notfall",
    "<!-- slide\ntype: content\n-->\n## Alarmieren\nE"
  ];
  const html = buildHtml(presentationData(rawSlides));
  assert.match(html, /slide-type-table-of-contents layout-top/);
  assert.match(html, /<nav class="table-of-contents" aria-label="Inhaltsverzeichnis">/);
  assert.match(html, /toc-chapter-title" href="#\/folie-3">Grundlagen<\/a>/);
  assert.match(html, /toc-chapter-title" href="#\/folie-8">Verhalten im Notfall<\/a>/);
  const toc = html.match(/<nav class="table-of-contents"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.equal((toc.match(/>Unfallursachen<\/a>/g) || []).length, 2);
  assert.equal((toc.match(/>Schutzmassnahmen<\/a>/g) || []).length, 1);
  assert.match(toc, /href="#\/folie-9">Alarmieren<\/a>/);
  assert.doesNotMatch(toc, />\s*\d+\s*</);
  const validation = await validateMarkdown(rawSlides.join("\n\n---\n\n"));
  assert.deepEqual(validation.errors, []);
});
test("Fit-Metadaten und semantische Slide-Shell werden gerendert", () => {
  const slide=parseSlide("<!-- slide\ntype: content\nfit: off\ntitleSize: 40\ncontentSize: 27\n-->\n## Titel\nText",0);
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:false,generateSlides:false,showImageAttribution:false,showSlideReferences:false}},slides:[slide],refs:{order:[],numbers:{}},sources:{}};
  const html=buildHtml(data);
  assert.match(html,/class="slide-shell"/);
  assert.match(html,/class="slide-content"/);
  assert.match(html,/data-fit="off"/);
  assert.match(html,/data-title-size="40"/);
  assert.match(html,/data-content-size="27"/);
});
test("Spalten werden strukturiert gerendert und Standardbreiten bleiben verhältnisbasiert", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: theory\nlayout: columns\ncolumns: 2\n-->\n## Zwei Spalten\nLinks\n<!-- column -->\nRechts",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncolumnWidths: [65, 35]\ncolumnGap: 24\ncolumnTypes: [text, image]\n-->\n## Ungleich\nText\n<!-- column -->\n![Bild](data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='200'%20height='100'%3E%3C/svg%3E)",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 3\n-->\n## Drei\nA\n<!-- column -->\nB\n<!-- column -->\nC"
  ]));
  assert.match(html, /class="slide-type-theory layout-columns/);
  assert.match(html, /--column-template:1fr 1fr;--column-gap:32px;--column-count:2/);
  assert.match(html, /--column-template:65fr 35fr;--column-gap:24px;--column-count:2/);
  assert.match(html, /column-type-text/);
  assert.match(html, /column-type-image/);
  assert.match(html, /--column-template:1fr 1fr 1fr/);
  assert.equal((html.match(/<!--\s*column\s*-->/gi) || []).length, 0);
});
test("Spaltenmarker werden nur auf oberster Markdown-Ebene erkannt", () => {
  const content = parseSlideContent("## Marker\n\n```md\n<!-- column -->\n```\n\n<!-- notes\n<!-- column -->\n-->\n\n<!-- codex\n<!-- column -->\n-->\n\n<!-- column -->\nZwei");
  assert.equal(content.markerCount, 1);
  assert.equal(content.columns.length, 2);
  assert.match(content.columns[0].map(token => token.raw).join(""), /```md/);
});
test("Bilder akzeptieren optionale Breiten- und Höhenangaben direkt im Markdown", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide
type: content
-->
## Bildgrössen
![Nur Breite](assets/breite.png){width=120}

![Nur Höhe](assets/hoehe.png){height=90}

![Beides](assets/beides.png "Titel"){width=160 height=100}

![Ohne Grössenangabe](assets/standard.png)`
  ]));
  assert.match(html, /<img src="assets\/breite\.png" alt="Nur Breite" width="120" style="width:120px">/);
  assert.match(html, /<img src="assets\/hoehe\.png" alt="Nur Höhe" height="90" style="height:90px">/);
  assert.match(html, /<img src="assets\/beides\.png" alt="Beides" title="Titel" width="160" height="100" style="width:160px;height:100px">/);
  assert.match(html, /<img src="assets\/standard\.png" alt="Ohne Grössenangabe">/);
  assert.doesNotMatch(html, /\{(?:width|height)=/);
});
test("Bildgrössen bleiben in Animationen und Hinweisboxen am Bild", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide
type: content
-->
## Kombinationen
<!-- animation: appear; trigger: click -->
![Animiertes Bild](assets/animiert.png){height=90}
<!-- animation:end -->

> [!HINWEIS]
> ![Miniatur](assets/miniatur.png){width=80}`
  ]));
  assert.match(html, /class="animation-group[^\"]*"[^>]*><p><img src="assets\/animiert\.png" alt="Animiertes Bild" height="90" style="height:90px"><\/p>/);
  assert.match(html, /callout-body[\s\S]*<img src="assets\/miniatur\.png" alt="Miniatur" width="80" style="width:80px">/);
});
test("Bildgrössen unterbrechen die Zuordnung einer Bildquelle nicht", async () => {
  const result = await validateMarkdown([
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\n-->\n## Bild\n![Porträt](assets/portraet.png){height=90}\n<!-- image-source: eigenes-bild -->"
  ].join("\n\n---\n\n"), "eigenes-bild:\n  type: own\n  title: Porträt\n  author: Test\n", {
    "assets/portraet.png": "Testbild"
  });
  assert.deepEqual(result.errors, []);
  assert.ok(!result.warnings.some(warning => warning.includes("keine image-source")));
});
test("Alle Hinweisboxen, Titel, compact und Markdown werden semantisch gerendert", () => {
  const boxes = [
    "> [!FRAGE]\n> Warum?",
    "> [!HINWEIS] Eigener **Titel**\n> Text mit [Link](https://example.org), `Code` und [@quelle].\n>\n> - Eins\n> - Zwei\n>\n> ![Miniatur](data:image/png;base64,AA==)\n> <!-- image-source: quelle -->",
    "> [!WARNUNG|compact]\n> Vorsicht.",
    "> [!FALSCH]\n> Nicht so.",
    "> [!RICHTIG]\n> So ist es richtig."
  ].join("\n\n");
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide\ntype: content\n-->\n## Boxen\n${boxes}\n\n<div class="hint">Bestehender Hinweis</div>`
  ], { quelle: { type: "own", title: "Quelle", author: "Autor" } }));
  for (const type of ["frage", "hinweis", "warnung", "falsch", "richtig"]) assert.match(html, new RegExp(`callout-${type}`));
  assert.match(html, /callout-compact/);
  for (const title of ["Frage", "Warnung", "Falsch", "Richtig"]) assert.match(html, new RegExp(`callout-title\">${title}<`));
  assert.match(html, /<strong>Titel<\/strong>/);
  assert.match(html, /class="citation"/);
  assert.match(html, /class="image-attribution"/);
  const hintStart = html.indexOf("callout-hinweis");
  assert.ok(html.indexOf("image-attribution", hintStart) < html.indexOf("</aside>", hintStart));
  assert.match(html, /<ul>/);
  assert.match(html, /class="hint">Bestehender Hinweis/);
  assert.doesNotMatch(html, /\[!(?:FRAGE|HINWEIS|WARNUNG|FALSCH|RICHTIG)/);
});
test("Markdown-Fettschrift bleibt nach dem Reveal-Reset sichtbar", async () => {
  const css = await fs.readFile(path.join(ROOT, "template", "theme", "presentation.css"), "utf8");
  assert.match(css, /\.reveal strong,\s*\.reveal b\s*\{\s*font-weight:\s*700;/);
});
test("H3-Unterüberschriften erhalten eine kleinere Hierarchie und eigenen Abschnittsabstand", async () => {
  const css = await fs.readFile(path.join(ROOT, "template", "theme", "presentation.css"), "utf8");
  assert.match(css, /\.slide-content > h3:not\(:first-child\),\s*\.slide-column > h3\s*\{[\s\S]*?font-size:\s*1\.05em;[\s\S]*?margin:\s*calc\(30px/);
  assert.match(css, /\.slide-column > h3\s*\{[\s\S]*?border-left:/);
  assert.match(css, /\.slide-content > h2 \+ h3:not\(:first-child\)/);
});
test("Animationsparser vereinheitlicht mehrzeilige und kompakte Direktiven", () => {
  const multiline = parseAnimationDirective({
    type: "html",
    raw: "<!-- animation\neffect: highlight\ntrigger: after-previous\ncolor: yellow\n-->"
  });
  const compact = parseAnimationDirective({
    type: "html",
    raw: "<!-- ANIMATION: HIGHLIGHT ; TRIGGER : AFTER-PREVIOUS ; COLOR : YELLOW -->"
  });
  assert.deepEqual(compact.properties, multiline.properties);
  assert.equal(parseAnimationDirective({ type: "html", raw: "<!-- animation:end -->" }).kind, "end");
});
test("Animationsbereiche enden explizit, implizit, am Folienende und an Spaltengrenzen", () => {
  const raw = `## Animationen

<!-- animation
effect: appear
trigger: click
-->
Erste Gruppe.

<!-- animation: highlight; trigger: click; color: blue -->
Zweite Gruppe.
<!-- animation:end -->

<!-- animation: dim; trigger: immediate -->
Automatisches Ende am Spaltenrand.

<!-- column -->

<!-- animation: grow; trigger: click -->
Automatisches Ende der Folie.

\`\`\`md
<!-- animation: disappear; trigger: click -->
\`\`\`

<!-- notes
<!-- animation: disappear; trigger: click -->
-->

<!-- codex
<!-- animation: disappear; trigger: click -->
-->`;
  const first = parseSlideContent(raw, 4);
  const second = parseSlideContent(raw, 4);
  assert.equal(first.animations.length, 4);
  assert.deepEqual(first.animations.map(group => group.id), [
    "animation-4-1", "animation-4-2", "animation-4-3", "animation-4-4"
  ]);
  assert.deepEqual(first.animations.map(group => group.closeReason), ["next", "explicit", "boundary", "boundary"]);
  assert.deepEqual(second.animations.map(group => group.id), first.animations.map(group => group.id));
  assert.deepEqual(first.animations.map(group => group.column), [1, 1, 1, 2]);
});
test("Animationsrenderer erzeugt fünf Effekte, stabile Fragmente und semantische Einzellistenpunkte", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide
type: content
-->
## Schritte
<!-- animation: appear; trigger: click -->
- Erster Punkt

<!-- animation: appear; trigger: click -->
- Zweiter Punkt

<!-- animation: disappear; trigger: click -->
Ein Absatz.

<!-- animation: highlight; trigger: after-previous; color: red -->
Kernaussage.

<!-- animation: dim; trigger: immediate -->
Beispiel.

<!-- animation: grow; trigger: click -->
> [!HINWEIS]
> Sichere Betonung.
<!-- animation:end -->`
  ]));
  for (const effect of ["appear", "disappear", "highlight", "dim", "grow"])
    assert.match(html, new RegExp(`animation-effect-${effect}`));
  assert.equal((html.match(/<ul>/g) || []).length, 1);
  assert.match(html, /<ul><li class="animation-group[^"]*fragment"[^>]*>[\s\S]*Erster Punkt[\s\S]*<\/li><li class="animation-group/);
  assert.match(html, /data-animation-id="animation-2-1"/);
  assert.match(html, /data-animation-id="animation-2-6"/);
  assert.match(html, /data-fragment-index="0"/);
  assert.match(html, /data-fragment-index="3"/);
  assert.match(html, /data-animation-trigger="after-previous"/);
  assert.match(html, /data-animation-color="red"/);
  assert.doesNotMatch(html, /<!--\s*animation/i);
  assert.match(html, /theme\/animations\.js/);
});
test("Geordnete Einzellistenpunkte, Unterpunkte und Quellen bleiben semantisch verbunden", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide
type: content
-->
## Reihenfolge
<!-- animation: appear; trigger: click -->
1. Erster Punkt [@quelle]
   - Unterpunkt mit **Markdown**

<!-- animation: appear; trigger: click -->
1. Zweiter Punkt
<!-- animation:end -->`
  ], { quelle: { type: "own", title: "Quelle", author: "Autor" } }));
  assert.equal((html.match(/<ol/g) || []).length, 1);
  assert.equal((html.match(/<li class="animation-group/g) || []).length, 2);
  assert.match(html, /<ul>[\s\S]*Unterpunkt mit <strong>Markdown<\/strong>/);
  assert.match(html, /class="citation"/);
});
test("Mehrere Blöcke, Hinweisbox und Bild bleiben innerhalb animierter Spalten strukturiert", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    `<!-- slide
type: theory
layout: columns
columns: 2
columnWidths: [65, 35]
columnTypes: [text, image]
-->
## Animierte Spalten
<!-- animation: appear; trigger: click -->
Erster Absatz.

Zweiter Absatz.

> [!HINWEIS]
> Semantische Hinweisbox.
<!-- animation:end -->

<!-- column -->

<!-- animation: appear; trigger: click -->
![Lokale Skizze](assets/skizze.svg)
<!-- animation:end -->`
  ]));
  assert.match(html, /class="slide-column column-type-text"[\s\S]*class="animation-group[^"]*"[\s\S]*<p>Erster Absatz\.<\/p>[\s\S]*<p>Zweiter Absatz\.<\/p>[\s\S]*<aside class="callout callout-hinweis"/);
  assert.match(html, /class="slide-column column-type-image"[\s\S]*class="animation-group[^"]*"[\s\S]*<img src="assets\/skizze\.svg" alt="Lokale Skizze">/);
  assert.deepEqual([...html.matchAll(/data-animation-order="(\d+)"/g)].map(match => Number(match[1])), [1, 2]);
});
test("Vollständige Markdown-Tabellen können als Animationsgruppe erscheinen", async () => {
  const slide = `<!-- slide
type: content
-->
## Notrufnummern
<!-- animation: appear; trigger: click -->
| Notfall | Nummer |
| --- | ---: |
| Sanität | **144** |
| Polizei | **117** |
<!-- animation:end -->`;
  const html = buildHtml(presentationData(["<!-- slide\ntype: title\n-->\n# Test", slide]));
  assert.match(html, /<div class="animation-group[^\"]*fragment"[^>]*><table>/);
  assert.match(html, /<td[^>]*><strong>144<\/strong><\/td>/);
  const validation = await validateMarkdown(["<!-- slide\ntype: title\n-->\n# Test", slide].join("\n\n---\n\n"));
  assert.deepEqual(validation.errors, []);
});
test("Animationsvalidierung meldet Eigenschaften, Struktur, Ziele und Ketten mit Korrekturhilfe", async () => {
  const markdown = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\n-->\n## Fehler\n<!-- animation: appear; trigger: after-previous -->\nText\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n## Fehler\n<!-- animation: unbekannt; trigger: timer; delay: 3s -->\nText\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n## Fehler\n<!-- animation: appear; color: red -->\nText\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n## Fehler\n<!-- animation: highlight; color: pink -->\nText\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n## Fehler\n<!-- animation: trigger: click -->\nText\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n## Fehler\n<!-- animation: appear; trigger: click -->\n<!-- animation:end -->\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n<!-- animation: appear; trigger: click -->\n## Titel\n<!-- animation:end -->",
    "<!-- slide\ntype: content\n-->\n## Code\n<!-- animation: appear; trigger: click -->\n```js\nconsole.log('x')\n```\n<!-- animation:end -->",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\n-->\n## Spalten\n<!-- animation: appear; trigger: click -->\nLinks\n<!-- column -->\n<!-- animation:end -->\nRechts",
    "<!-- slide\ntype: image\nlayout: media\n-->\n## Medium\n<!-- animation: appear; trigger: click -->\n![Bild](assets/fehlt.svg)\n<!-- animation:end -->"
  ].join("\n\n---\n\n");
  const result = await validateMarkdown(markdown);
  for (const expected of [
    "after-previous", "Unbekannte Animationseigenschaft", "effect \"unbekannt\"", "trigger \"timer\"",
    "color ist nur", "Highlight-Farbe", "\"effect\" fehlt", "Animationsbereich ist leer",
    "keinen offenen Animationsbereich", "Überschriften können nicht animiert", "Codeblock",
    "Spaltengrenze", "Medienkomponente"
  ]) assert.ok(result.errors.some(error => error.includes(expected)), `Fehlende Meldung: ${expected}\n${result.errors.join("\n")}`);
});
test("Animationsdirektiven in Code, Notizen, Codex-Kommentaren und eingebettetem HTML bleiben unangetastet", () => {
  const raw = `<!-- slide
type: content
-->
## Ignorieren
\`\`\`md
<!-- animation: appear; trigger: click -->
\`\`\`
<div><!-- animation: appear; trigger: click --></div>
<!-- notes
<!-- animation: appear; trigger: click -->
-->
<!-- codex
<!-- animation: appear; trigger: click -->
-->`;
  const structure = parseSlideContent(raw, 2);
  assert.equal(structure.animations.length, 0);
  assert.equal(structure.animationProblems.length, 0);
  const html = buildHtml(presentationData(["<!-- slide\ntype: title\n-->\n# Test", raw]));
  assert.match(html, /&lt;!-- animation: appear; trigger: click --&gt;/);
  assert.match(html, /<div><!-- animation: appear; trigger: click --><\/div>/);
  assert.doesNotMatch(html, /class="animation-group/);
});
test("Verschachtelte Animationsdirektiven und ungültige globale Dauer werden abgelehnt", async () => {
  const markdown = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\n-->\n## Verschachtelt\n> Text\n> <!-- animation: appear; trigger: click -->\n> Mehr"
  ].join("\n\n---\n\n");
  const result = await validateMarkdown(markdown, "{}", {}, "title: Test\nlearningField: Test\ntopic: Phase 3\nstatus: draft\nanimations:\n  durationMs: 99\n");
  assert.ok(result.errors.some(error => error.includes("verschachtelt")));
  assert.ok(result.errors.some(error => error.includes("animations.durationMs")));
});
test("Medienparser erkennt nur eigenständige Direktiven und Bilder auf oberster Ebene", () => {
  const content = parseMediaContent(`## Medium

\`\`\`md
@[video](assets/code.mp4 "Nur Code")
\`\`\`

<!-- notes
@[video](assets/notiz.mp4 "Nur Notiz")
-->

@[video](assets/demo.mp4 "Zugänglicher Videotitel")`);
  assert.equal(content.videos.length, 1);
  assert.equal(content.videos[0].path, "assets/demo.mp4");
  assert.equal(content.videos[0].title, "Zugänglicher Videotitel");
  assert.equal(content.images.length, 0);
});
test("Medienlayout rendert Bild, Video, Beschriftung, Quelle und Vollbild semantisch", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: cover\nmediaWidth: 70\nmediaHeight: 55\nbrowserFullscreen: true\nmediaCaption: Kurze **Beschriftung**\n-->\n## Bild\n![Arbeitsplatz mit Schutzbrille](assets/bild.svg)\n<!-- image-source: quelle -->",
    "<!-- slide\ntype: content\nlayout: media\nmediaStage: slide\nmediaBackground: transparent\nvideoPoster: assets/poster.svg\nvideoCaptions: assets/demo.vtt\n-->\n## Unsichtbarer Bühnentitel\n@[video](assets/demo.mp4 \"Demonstrationsvideo\")"
  ], { quelle: { type: "own", title: "Eigenes Bild", author: "Autor" } }));
  assert.match(html, /class="slide-type-image layout-media media-stage-content/);
  assert.match(html, /data-media-fit="cover"/);
  assert.match(html, /--media-width:70%;--media-height:55%/);
  assert.match(html, /class="primary-media"[^>]+alt="Arbeitsplatz mit Schutzbrille"/);
  assert.match(html, /class="media-fullscreen-button"/);
  assert.match(html, /class="media-caption">Kurze <strong>Beschriftung<\/strong>/);
  assert.match(html, /class="image-attribution"/);
  assert.match(html, /layout-media media-stage-slide media-background-transparent/);
  assert.match(html, /<video[^>]+preload="metadata"[^>]+controls/);
  assert.match(html, /<track kind="captions"[^>]+demo\.vtt/);
  assert.doesNotMatch(html, /autoplay| muted/);
  assert.doesNotMatch(html, /@\[video\]\(/);
  assert.match(html, /theme\/media\.js/);
});
test("Medienvalidierung prüft Struktur, Metadaten, Barrierefreiheit und lokale Pfade", async () => {
  const valid = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: contain\nmediaWidth: 80\nmediaHeight: 70\nmediaBackground: theme\nbrowserFullscreen: true\nmediaCaption: Beschreibung\n-->\n## Lokal\n![Aussagekräftiges Diagramm](assets/Bild.svg)\n<!-- image-source: quelle -->",
    "<!-- slide\ntype: content\nlayout: media\nvideoPoster: assets/Bild.svg\nvideoCaptions: assets/demo.vtt\n-->\n## Video\n@[video](assets/demo.mp4 \"Video zum Test\")"
  ].join("\n\n---\n\n");
  const assets = {
    "assets/Bild.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100\" height=\"50\"></svg>",
    "assets/demo.mp4": "test",
    "assets/demo.vtt": "WEBVTT\n\n00:00.000 --> 00:01.000\nTest\n"
  };
  const sources = "quelle:\n  type: own\n  title: Eigenes Diagramm\n  author: Autor\n";
  const okay = await validateMarkdown(valid, sources, assets);
  assert.deepEqual(okay.errors, []);

  const invalid = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\nmediaFit: cover\n-->\n## Falsches Layout\n@[video](assets/demo.mp4 \"Video\")",
    "<!-- slide\ntype: image\nlayout: media\nmediaFit: stretch\nmediaWidth: 9\nmediaHeight: 101\nmediaStage: page\nmediaBackground: blue\nbrowserFullscreen: yes\n-->\n## Fehler\n![](assets/bild.svg)\n\nZusatztext",
    "<!-- slide\ntype: content\nlayout: media\nvideoPoster: assets/demo.mp4\nvideoCaptions: assets/demo.txt\n-->\n@[video](https://example.org/demo.mp4)",
    "<!-- slide\ntype: image\nlayout: media\n-->\n![Bild](assets/bild.svg)\n![Zweites Bild](assets/bild.svg)",
    "<!-- slide\ntype: image\nlayout: media\n-->\n![Bild mit falscher Schreibweise](assets/BILD.svg)",
    "<!-- slide\ntype: image\nlayout: media\n-->\nZusatz ![Bild](assets/bild.svg)"
  ].join("\n\n---\n\n");
  const bad = await validateMarkdown(invalid, "{}", {
    "assets/bild.svg": assets["assets/Bild.svg"],
    "assets/demo.mp4": "test",
    "assets/demo.txt": "Text"
  });
  for (const expected of [
    "nur mit \"layout: media\"", "mediaFit", "mediaWidth", "mediaHeight", "mediaStage",
    "mediaBackground", "browserFullscreen", "Alt-Text", "weiteren sichtbaren Inhalt",
    "zugänglichen Titel", "Externe Medien sind deaktiviert", "exakt ein primäres Medium", "Gross-/Kleinschreibung", "allein in seinem Markdown-Absatz"
  ]) assert.ok(bad.errors.some(error => error.includes(expected)), `Fehlende Medienmeldung: ${expected}\n${bad.errors.join("\n")}`);
});
test("YouTube-URLs werden auf offizielle Hosts und einzelne Video-IDs begrenzt", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=M7lc1UVf-VE&utm_source=test",
    "https://youtu.be/M7lc1UVf-VE",
    "https://youtube.com/shorts/M7lc1UVf-VE",
    "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE"
  ]) {
    const parsed = parseYouTubeUrl(url);
    assert.equal(parsed.error, null);
    assert.equal(parsed.videoId, "M7lc1UVf-VE");
    assert.equal(parsed.canonicalUrl, "https://www.youtube.com/watch?v=M7lc1UVf-VE");
  }
  for (const url of [
    "http://youtu.be/M7lc1UVf-VE",
    "https://youtube.com.evil.example/watch?v=M7lc1UVf-VE",
    "https://youtube.com/playlist?list=PL123",
    "https://youtube.com/@channel",
    "https://user:secret@youtube.com/watch?v=M7lc1UVf-VE",
    "https://youtube.com:444/watch?v=M7lc1UVf-VE"
  ]) assert.ok(parseYouTubeUrl(url).error, url);
  assert.deepEqual(parseYouTubeUrl("https://youtu.be/M7lc1UVf-VE?t=30").timeParameters, ["t"]);
});
test("Direkte externe Medien prüfen HTTPS, Hostdaten und Dateiendung", () => {
  assert.equal(parseExternalMediaUrl("https://media.example.org/bild.webp?v=2", [".webp"]).host, "media.example.org");
  for (const url of [
    "http://media.example.org/bild.webp",
    "https://user:secret@media.example.org/bild.webp",
    "https://media.example.org:8443/bild.webp",
    "https://media.example.org/bild"
  ]) assert.ok(parseExternalMediaUrl(url, [".webp"]).error, url);
});
test("Unbekannte oder fehlerhafte externe Mediendirektiven werden konkret abgelehnt", async () => {
  const config = "title: Test\nlearningField: Test\ntopic: Phase 4\nstatus: draft\nexternalMedia:\n  enabled: true\n  privacyMode: click-to-load\n  allowedHosts: []\n";
  const markdown = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\nlayout: media\n-->\n@[vimeo](https://example.org/123 \"Nicht unterstützt\")",
    "<!-- slide\ntype: content\nlayout: media\n-->\n@[youtube](https://youtu.be/M7lc1UVf-VE)"
  ].join("\n\n---\n\n");
  const result = await validateMarkdown(markdown, "{}", {}, config);
  assert.ok(result.errors.some(error => error.includes('Mediendirektive "@[vimeo]" ist unbekannt')));
  assert.ok(result.errors.some(error => error.includes("YouTube-Direktive benötigt einen zugänglichen Titel")));
});
test("Externe Medien sind Opt-in und die Allowlist gilt exakt", async () => {
  const markdown = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: image\nlayout: media\n-->\n## Extern\n![Bild](https://media.example.org/test.svg)\n<!-- image-source: quelle -->"
  ].join("\n\n---\n\n");
  const sources = "quelle:\n  type: own\n  title: Test\n  author: Autor\n";
  const enabled = "title: Test\nlearningField: Test\ntopic: Phase 4\nstatus: draft\nexternalMedia:\n  enabled: true\n  privacyMode: click-to-load\n  allowedHosts: [media.example.org]\n";
  assert.deepEqual((await validateMarkdown(markdown, sources, {}, enabled)).errors, []);
  const disabled = await validateMarkdown(markdown, sources);
  assert.ok(disabled.errors.some(error => error.includes("Externe Medien sind deaktiviert")));
  const subdomain = await validateMarkdown(markdown.replace("media.example.org", "cdn.media.example.org"), sources, {}, enabled);
  assert.ok(subdomain.errors.some(error => error.includes("nicht in presentation.yml")));
  const invalidConfig = await validateMarkdown(markdown, sources, {}, enabled.replace("allowedHosts: [media.example.org]", "allowedHosts: ['*.example.org']\n  typo: true"));
  assert.ok(invalidConfig.errors.some(error => error.includes("Wildcards") || error.includes("Wildcard")));
  assert.ok(invalidConfig.errors.some(error => error.includes("Unbekannte externalMedia-Eigenschaft")));
  const invalidTypes = await validateMarkdown(markdown, sources, {}, "title: Test\nlearningField: Test\ntopic: Phase 4\nstatus: draft\nexternalMedia:\n  enabled: yes\n  privacyMode: eager\n  allowedHosts: media.example.org\n");
  assert.ok(invalidTypes.errors.some(error => error.includes("enabled muss true oder false")));
  assert.ok(invalidTypes.errors.some(error => error.includes('privacyMode muss "click-to-load"')));
  assert.ok(invalidTypes.errors.some(error => error.includes("allowedHosts muss eine YAML-Liste")));
});
test("YouTube rendert nur lokalen Click-to-load-Platzhalter und sichere Embed-Daten", () => {
  const html = buildHtml(presentationData([
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\nlayout: media\nyoutubeStart: 45\nyoutubeEnd: 130\nmediaPoster: assets/poster.svg\nbrowserFullscreen: true\n-->\n## Video\n@[youtube](https://youtu.be/M7lc1UVf-VE \"Zugängliches Testvideo\")"
  ]));
  assert.match(html, /class="primary-media external-media"/);
  assert.match(html, /data-external-embed-url="https:\/\/www\.youtube-nocookie\.com\/embed\/M7lc1UVf-VE\?controls=1&amp;playsinline=1&amp;start=45&amp;end=130"/);
  assert.doesNotMatch(html, /<iframe/i);
  assert.doesNotMatch(html, /<(?:img|video)[^>]+src="https:\/\//i);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /@\[youtube\]\(/);
});
test("YouTube-Zeitwerte und lokale Poster werden kontextbezogen validiert", async () => {
  const config = "title: Test\nlearningField: Test\ntopic: Phase 4\nstatus: draft\nexternalMedia:\n  enabled: true\n  privacyMode: click-to-load\n  allowedHosts: []\n";
  const slides = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\nlayout: media\nyoutubeStart: -1\n-->\n@[youtube](https://youtu.be/M7lc1UVf-VE \"Negativ\")",
    "<!-- slide\ntype: content\nlayout: media\nyoutubeStart: 1.5\n-->\n@[youtube](https://youtu.be/M7lc1UVf-VE \"Dezimal\")",
    "<!-- slide\ntype: content\nlayout: media\nyoutubeStart: 20\nyoutubeEnd: 20\n-->\n@[youtube](https://youtu.be/M7lc1UVf-VE \"Gleich\")",
    "<!-- slide\ntype: content\nlayout: media\nmediaPoster: https://example.org/poster.jpg\n-->\n@[youtube](https://youtu.be/M7lc1UVf-VE \"Poster\")",
    "<!-- slide\ntype: image\nlayout: media\nyoutubeStart: 4\n-->\n![Lokal](assets/test.svg)"
  ].join("\n\n---\n\n");
  const result = await validateMarkdown(slides, "{}", { "assets/test.svg": "<svg xmlns=\"http://www.w3.org/2000/svg\"/>" }, config);
  assert.ok(result.errors.filter(error => error.includes("youtubeStart muss eine ganze Sekundenzahl")).length >= 2);
  assert.ok(result.errors.some(error => error.includes("youtubeEnd muss grösser")));
  assert.ok(result.errors.some(error => error.includes("mediaPoster") && error.includes("Nur lokale Dateien")));
  assert.ok(result.errors.some(error => error.includes("youtubeStart") && error.includes("Bild")));
});
test("Dateigrössenwarnung verwendet eine strikte 25-MB-Grenze", () => {
  assert.equal(exceedsSizeWarning(MEDIA_FILE_WARNING_BYTES), false);
  assert.equal(exceedsSizeWarning(MEDIA_FILE_WARNING_BYTES + 1), true);
});
test("Spalten- und Hinweisboxvalidierung meldet Eigenschaften mit Korrekturhilfe", async () => {
  const markdown = [
    "<!-- slide\ntype: title\n-->\n# Test",
    "<!-- slide\ntype: content\n-->\n## Marker\n<!-- column -->\nText",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 4\ncolumnWidths: [60, 20]\ncolumnGap: 97\ncolumnTypes: [text, video, mixed]\n-->\n## Fehler\n![Bild](data:image/png;base64,AA==)\n<!-- column -->\nB",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncolumnWidths: [60, 39]\n-->\n## Summe\nA\n<!-- column -->\nB",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 5\n-->\n## Zu viele\nA\n<!-- column -->\nB\n<!-- column -->\nC\n<!-- column -->\nD\n<!-- column -->\nE",
    "<!-- slide\ntype: content\nlayout: columns\ncolumns: 2\ncolumnTypes: [text, mixed]\n-->\n## Warnung\n![Bild](data:image/png;base64,AA==)\n<!-- column -->\nB",
    "<!-- slide\ntype: content\n-->\n## Boxen\n> [!UNBEKANNT]\n> Text\n\n> [!HINWEIS|gross]\n> Text\n\n> [!HINWEIS]\n> Aussen\n> > [!FRAGE]\n> > Innen"
  ].join("\n\n---\n\n");
  const result = await validateMarkdown(markdown);
  for (const property of ["layout", "columns muss", "columnWidths", "columnGap", "columnTypes", "Hinweisboxtyp", "Hinweisbox-Modifikator", "Verschachtelte Hinweisboxen"])
    assert.ok(result.errors.some(error => error.includes(property)), `Fehlende Meldung für ${property}`);
  assert.ok(result.errors.every(error => !error.includes("Folie") || /Folie \d+/.test(error)));
  assert.ok(result.warnings.some(warning => warning.includes("columns ist 4")));
  assert.ok(result.warnings.some(warning => warning.includes('"text"-Spalte')));
});
test("Quellen erhalten stabile Nummern", () => {
  const refs = collectReferences([{index:1,raw:"A [@zwei] [@eins; @zwei]",meta:{}},{index:2,raw:"[@eins]",meta:{}}]);
  assert.deepEqual(refs.order, ["zwei", "eins"]); assert.equal(refs.numbers.zwei, 1);
});
test("Ausgabepfad folgt Präsentationspfad", () => {
  assert.equal(outputPath(path.join(ROOT,"presentations","lf","thema")), path.join(ROOT,"dist","lf","thema"));
});
test("Build entfernt Codex-Kommentare, behält Notes nur als Notes", () => {
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:false,generateSlides:false,showImageAttribution:true,showSlideReferences:true}},slides:[parseSlide("<!-- slide\ntype: title\n-->\n# T\n<!-- codex\ngeheim\n-->\n<!-- notes\nHinweis\n-->",0)],refs:{order:[],numbers:{}},sources:{}};
  const html=buildHtml(data,new Date("2026-07-20T12:00:00Z"));
  assert.ok(!html.includes("geheim")); assert.match(html,/class="notes">Hinweis/);
});
test("Validierung meldet fehlende Quelle und ungültigen Status", async () => {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"praes-"));
  await fs.writeFile(path.join(dir,"presentation.yml"),"title: T\nlearningField: LF\ntopic: X\nstatus: falsch\n");
  await fs.writeFile(path.join(dir,"slides.md"),"<!-- slide\ntype: title\n-->\n# T [@fehlt]\n\n---\n\n<!-- slide\ntype: content\ncontentSize: 20\n-->\n## Klein\nText\n");
  const original=path.join(ROOT,"presentations","test-temp-validation");
  await fs.mkdir(path.dirname(original),{recursive:true}); await fs.rename(dir,original);
  try {
    const r=await validate(original);
    assert.ok(r.errors.some(e=>e.includes("Unbekannter Status")));
    assert.ok(r.errors.some(e=>e.includes('Quelle "fehlt"')));
    assert.ok(r.warnings.some(e=>e.includes("Manuelle Inhaltsschrift 20 px")));
  }
  finally { await fs.rm(original,{recursive:true,force:true}); }
});
test("Langes Quellenverzeichnis wird aufgeteilt", () => {
  const sources=Object.fromEntries(Array.from({length:13},(_,i)=>[`q${i}`,{type:"own",title:`Q${i}`,author:"A"}]));
  const order=Object.keys(sources), numbers=Object.fromEntries(order.map((k,i)=>[k,i+1]));
  const data={config:{title:"T",language:"de-CH",learningField:"LF",topic:"X",theme:{transition:"fade"},sources:{enabled:true,generateSlides:true,showImageAttribution:true,showSlideReferences:true}},slides:[parseSlide("# T",0)],refs:{order,numbers},sources};
  const html=buildHtml(data);
  assert.equal((html.match(/sources-slide/g)||[]).length,3);
  assert.match(html,/data-content-size="21"/);
  assert.match(html,/data-min-content-size="16"/);
});
test("Einzel-Build lässt fremden Output unverändert", async () => {
  const dir=path.join(ROOT,"presentations","test-temp","datum"), other=path.join(ROOT,"dist","test-temp","fremd");
  await fs.mkdir(path.join(dir,"assets"),{recursive:true}); await fs.mkdir(other,{recursive:true});
  await fs.writeFile(path.join(dir,"presentation.yml"),"title: Datum\nlearningField: Test\ntopic: Datum\nstatus: draft\n");
  await fs.writeFile(path.join(dir,"slides.md"),"<!-- slide\ntype: title\n-->\n# Datum\n");
  await fs.writeFile(path.join(other,"marker.txt"),"unverändert");
  try {
    const result=await build(dir,{visualCheck:false});
    assert.equal(await fs.readFile(path.join(other,"marker.txt"),"utf8"),"unverändert");
    const info=JSON.parse(await fs.readFile(path.join(result.out,"build-info.json"),"utf8"));
    assert.equal(info.presentation,"presentations/test-temp/datum");
  } finally {
    await fs.rm(path.join(ROOT,"presentations","test-temp"),{recursive:true,force:true,maxRetries:8,retryDelay:150});
    await fs.rm(path.join(ROOT,"dist","test-temp"),{recursive:true,force:true,maxRetries:8,retryDelay:150});
  }
});
test("Build kopiert Medien, Poster und Untertitel mit unveränderten Referenzen", async () => {
  const dir = path.join(ROOT, "presentations", "abnahme", "phase-2b");
  const out = path.join(ROOT, "dist", "test-media-assets");
  try {
    const result = await build(dir, { visualCheck: false, outOverride: out });
    assert.equal(result.out, out);
    for (const relative of ["assets/medienmotiv.svg", "assets/demo.webm", "assets/video-poster.svg", "assets/demo.vtt"])
      await fs.access(path.join(out, relative));
    const html = await fs.readFile(path.join(out, "index.html"), "utf8");
    for (const relative of ["assets/medienmotiv.svg", "assets/demo.webm", "assets/video-poster.svg", "assets/demo.vtt"])
      assert.ok(html.includes(relative), `Fehlende Build-Referenz: ${relative}`);
    assert.doesNotMatch(html, /@\[video\]\(/);
  } finally {
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});
test("Build kopiert validierte Medien auch ausserhalb des assets-Ordners", async () => {
  const dir = path.join(ROOT, "presentations", "test-temp", "media-relative");
  const out = path.join(ROOT, "dist", "test-media-relative");
  await fs.mkdir(path.join(dir, "media"), { recursive: true });
  await fs.writeFile(path.join(dir, "presentation.yml"), "title: Medienpfad\nlearningField: Test\ntopic: Medien\nstatus: draft\n");
  await fs.writeFile(path.join(dir, "sources.yml"), "{}\n");
  await fs.writeFile(path.join(dir, "slides.md"), "<!-- slide\ntype: title\n-->\n# Test\n\n---\n\n<!-- slide\ntype: image\nlayout: media\n-->\n## Medium\n![Lokales Testbild](media/demo.svg)\n");
  await fs.writeFile(path.join(dir, "media", "demo.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"100\" height=\"50\"></svg>");
  try {
    await build(dir, { visualCheck: false, outOverride: out });
    await fs.access(path.join(out, "media", "demo.svg"));
    assert.match(await fs.readFile(path.join(out, "index.html"), "utf8"), /src="media\/demo\.svg"/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
    await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 });
  }
});
test("Moodle-Paket legt den Präsentationsinhalt an die ZIP-Wurzel", async () => {
  const script=await fs.readFile(path.join(ROOT,"scripts","package-moodle.mjs"),"utf8");
  assert.match(script,/archive\.directory\(out,\s*false\)/);
  assert.doesNotMatch(script,/sources\.yml|slides\.md|presentation\.yml/);
});
