import { marked } from "/vendor/marked.esm.js";

const sample = `<!-- slide
type: title
layout: center
-->

# Neue Präsentation

## Untertitel

<!-- notes
Hinweise für die Präsentation stehen hier.
-->

---

<!-- slide
type: theory
category: theory
section: Einstieg
-->

## Erste Inhaltsfolie

Text mit **Fettdruck** und einer Liste:

- Erster Punkt
- Zweiter Punkt

> [!HINWEIS|compact]
> Diese Box wird in der Vorschau hervorgehoben.
`;

const elements = Object.fromEntries([...document.querySelectorAll("[id]")].map(element => [element.id.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), element]));
const editor = elements.editor;
let fileHandle = null;
let managedPath = null;
let fileName = "Unbenannt.md";
let dirty = false;
let renderTimer;
let activeSuggestions = [];
let selectedSuggestion = 0;
let suggestionRange = null;

const metadataFields = [
  { label: "type", detail: "Semantischer Folientyp", values: ["title", "section", "table-of-contents", "content", "learning-goals", "assignment", "info", "theory", "code", "image", "interaction", "summary", "exit-ticket"] },
  { label: "category", detail: "Icon und Beschriftung", values: ["content", "learning-goals", "assignment", "info", "theory"] },
  { label: "layout", detail: "Anordnung der Inhalte", values: ["top", "center", "columns", "media"] },
  { label: "section", detail: "Kapitelbezeichnung" }, { label: "duration", detail: "Zum Beispiel 12 Minuten" },
  { label: "socialForm", detail: "Zum Beispiel Einzelarbeit oder Zweiergruppe" }, { label: "submission", detail: "Abgabeform" },
  { label: "materials", detail: "Benötigte Materialien" }, { label: "transition", detail: "Folienübergang", values: ["none", "fade", "slide", "convex", "concave", "zoom"] },
  { label: "fit", detail: "Automatische Grössenanpassung", values: ["auto", "off"] },
  { label: "hideHeader", detail: "Kopfzeile ausblenden", values: ["false", "true"] }, { label: "hideFooter", detail: "Fusszeile ausblenden", values: ["false", "true"] },
  { label: "classes", detail: "Optionale CSS-Klassen", values: ["[compact]"] },
  { label: "columns", detail: "Anzahl Spalten", values: ["2", "3", "4"] }, { label: "columnWidths", detail: "Breiten ergeben 100", values: ["[50, 50]", "[65, 35]", "[33, 34, 33]", "[25, 25, 25, 25]"] },
  { label: "columnTypes", detail: "text, image oder mixed", values: ["[text, image]", "[text, text]", "[mixed, mixed]"] }, { label: "columnGap", detail: "Abstand von 0 bis 96 px", values: ["24", "32", "40"] },
  { label: "titleSize", detail: "Manuelle Titelgrösse in px" }, { label: "contentSize", detail: "Manuelle Inhaltsgrösse in px" },
  { label: "minTitleSize", detail: "Minimale Titelgrösse" }, { label: "minContentSize", detail: "Minimale Inhaltsgrösse" },
  { label: "mediaFit", detail: "Darstellung des Mediums", values: ["contain", "cover"] }, { label: "mediaStage", detail: "Medienfläche", values: ["content", "slide"] },
  { label: "mediaBackground", detail: "Hintergrund der Medienfläche", values: ["black", "transparent", "theme"] },
  { label: "browserFullscreen", detail: "Vollbild erlauben", values: ["false", "true"] }, { label: "mediaCaption", detail: "Bild- oder Videobeschriftung" },
  { label: "videoPoster", detail: "Relativer Posterpfad" }, { label: "videoCaptions", detail: "Relativer VTT-Pfad" }, { label: "sources", detail: "Quellenschlüssel", values: ["[quellen-key]"] }
];

const elementSuggestions = [
  { label: "Neue Folie", detail: "Folientrenner mit Metadaten", code: "---", template: `---\n\n<!-- slide\ntype: content\ncategory: content\nsection: |\n-->\n\n## Titel\n\nInhalt` },
  { label: "Folien-Metadaten", detail: "Vollständiger slide-Kommentar", code: "slide", template: `<!-- slide\ntype: |content\ncategory: content\nsection: Abschnitt\nlayout: top\n-->` },
  { label: "Überschrift", detail: "Titel zweiter Ebene", code: "##", template: "## |Titel" },
  { label: "Aufzählung", detail: "Ungeordnete Liste", code: "-", template: "- |Erster Punkt\n- Zweiter Punkt" },
  { label: "Nummerierte Liste", detail: "Geordnete Schritte", code: "1.", template: "1. |Erster Schritt\n2. Zweiter Schritt" },
  { label: "Fragebox", detail: "Semantische Frage", code: "FRAGE", template: "> [!FRAGE] |Titel\n> Frage oder Arbeitsauftrag" },
  { label: "Hinweisbox", detail: "Kompakter Hinweis", code: "HINWEIS", template: "> [!HINWEIS|compact]\n> |Hinweis" },
  { label: "Warnbox", detail: "Semantische Warnung", code: "WARNUNG", template: "> [!WARNUNG] |Achtung\n> Warnung" },
  { label: "Richtig/Falsch", detail: "Zwei Rückmeldeboxen", code: "RICHTIG", template: "> [!RICHTIG] Richtig\n> |Begründung\n\n> [!FALSCH] Falsch\n> Begründung" },
  { label: "Spaltengrenze", detail: "Beginnt die nächste Spalte", code: "column", template: "<!-- column -->\n\n|" },
  { label: "Sprechernotizen", detail: "In der Präsentation unsichtbar", code: "notes", template: "<!-- notes\n|Hinweis für die Präsentation.\n-->" },
  { label: "Codex-Anweisung", detail: "Lokale Interaktion beschreiben", code: "codex", template: "<!-- codex\n|Anweisung für Codex.\n-->" },
  { label: "Animation", detail: "Klickgesteuerter Inhaltsbereich", code: "animation", template: "<!-- animation\neffect: appear\ntrigger: click\n-->\n\n|Inhalt\n\n<!-- animation:end -->" },
  { label: "Bild", detail: "Lokales Medium mit Quelle", code: "image", template: "![|Aussagekräftiger Alt-Text](assets/bild.svg)\n\n<!-- image-source: quellen-key -->" },
  { label: "Video", detail: "Lokales Video mit zugänglichem Titel", code: "video", template: `@[video](assets/video.webm "|Zugänglicher Titel")` },
  { label: "Codeblock", detail: "Code mit Sprachangabe", code: "```", template: "```js\n|const beispiel = true;\n```" },
  { label: "Formel", detail: "Mathematischer Block", code: "$$", template: "$$\n|n^l\n$$" },
  { label: "Lösung", detail: "Aufklappbarer Lösungsbereich", code: "details", template: "<details>\n<summary>Lösung anzeigen</summary>\n\n|Lösung\n\n</details>" }
];

const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const splitSlides = markdown => markdown.replace(/^\uFEFF/, "").split(/^\s*---\s*$/m).map(value => value.trim()).filter(Boolean);

function parseFields(body) {
  return body.split(/\r?\n/).reduce((fields, line) => {
    const match = line.match(/^\s*([A-Za-z][\w-]*)\s*:\s*(.*?)\s*$/);
    if (match) fields[match[1]] = match[2];
    return fields;
  }, {});
}

function commentCard(kind, body, extraClass = "") {
  const labels = { slide: "Folien-Metadaten", notes: "Sprechernotizen", codex: "Codex-Anweisung", animation: "Animation", column: "Spaltengrenze", "image-source": "Bildquelle", comment: "Kommentar" };
  const fields = ["slide", "animation"].includes(kind) ? parseFields(body) : {};
  const content = Object.keys(fields).length
    ? `<dl>${Object.entries(fields).map(([key, value]) => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>`
    : `<p>${escapeHtml(body.trim() || (kind === "column" ? "Neue Spalte beginnt hier" : "Leerer Kommentar")).replace(/\r?\n/g, "<br>")}</p>`;
  return `<aside class="comment-card comment-${kind} ${extraClass}" data-comment><strong>${labels[kind] || labels.comment}</strong>${content}</aside>`;
}

function preprocess(markdown) {
  let count = 0;
  const comments = [];
  const stash = html => {
    const token = `COMMENTTOKEN${comments.length}ENDTOKEN`;
    comments.push(html);
    count += 1;
    return `\n\n${token}\n\n`;
  };
  let text = markdown.replace(/<!--\s*slide\s*\r?\n([\s\S]*?)-->/gi, (_, body) => stash(commentCard("slide", body)));
  text = text.replace(/<!--\s*notes\s*\r?\n([\s\S]*?)-->/gi, (_, body) => stash(commentCard("notes", body)));
  text = text.replace(/<!--\s*codex\s*\r?\n([\s\S]*?)-->/gi, (_, body) => stash(commentCard("codex", body)));
  text = text.replace(/<!--\s*animation\s*\r?\n([\s\S]*?)-->/gi, (_, body) => stash(commentCard("animation", body, "animation-start")));
  text = text.replace(/<!--\s*animation\s*:\s*([^]*?)-->/gi, (_, body) => stash(commentCard("animation", body, /end/i.test(body) ? "animation-end" : "animation-start")));
  text = text.replace(/<!--\s*column\s*-->/gi, () => stash(commentCard("column", "")));
  text = text.replace(/<!--\s*image-source\s*:\s*([\s\S]*?)-->/gi, (_, body) => stash(commentCard("image-source", body)));
  text = text.replace(/<!--([\s\S]*?)-->/g, (_, body) => stash(commentCard("comment", body)));
  return { text, comments, count };
}

const renderer = new marked.Renderer();
renderer.html = token => `<pre class="raw-html"><code>${escapeHtml(token.text)}</code></pre>`;
renderer.link = token => {
  const safe = /^(?:https?:|mailto:|#|\/)/i.test(token.href) ? token.href : "#";
  return `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${token.text}</a>`;
};
renderer.image = token => `<figure class="media-placeholder"><div aria-hidden="true">Bild</div><figcaption>${escapeHtml(token.text || token.href)}<small>${escapeHtml(token.href)}</small></figcaption></figure>`;
renderer.blockquote = token => {
  const lines = token.raw.split(/\r?\n/).map(line => line.replace(/^\s*>\s?/, ""));
  const match = (lines.shift() || "").match(/^\[!(FRAGE|HINWEIS|WARNUNG|FALSCH|RICHTIG)(?:\|compact)?\](?:\s+(.*))?$/i);
  if (!match) return `<blockquote>${marked.parse(lines.join("\n"))}</blockquote>`;
  return `<aside class="callout callout-${match[1].toLowerCase()}"><strong>${escapeHtml(match[1].toUpperCase())}${match[2] ? ` · ${escapeHtml(match[2])}` : ""}</strong><div>${marked.parse(lines.join("\n"))}</div></aside>`;
};
marked.setOptions({ gfm: true, breaks: false, renderer });

function render() {
  const slides = splitSlides(editor.value);
  let commentCount = 0;
  elements.preview.innerHTML = slides.length ? slides.map((slide, index) => {
    const processed = preprocess(slide);
    commentCount += processed.count;
    let html = marked.parse(processed.text);
    processed.comments.forEach((comment, commentIndex) => { html = html.replace(`<p>COMMENTTOKEN${commentIndex}ENDTOKEN</p>`, comment).replace(`COMMENTTOKEN${commentIndex}ENDTOKEN`, comment); });
    const meta = parseFields(slide.match(/<!--\s*slide\s*\r?\n([\s\S]*?)-->/i)?.[1] || "");
    return `<article class="slide-preview layout-${escapeHtml(meta.layout || "top")}"><header><span>Folie ${index + 1}</span><span>${escapeHtml(meta.type || (index ? "content" : "title"))}</span></header><div class="slide-body">${html}</div></article>`;
  }).join("") : `<div class="empty-state"><strong>Noch kein Markdown</strong><span>Öffne eine Datei oder beginne links zu schreiben.</span></div>`;
  const words = (editor.value.trim().match(/\S+/g) || []).length;
  elements.documentStats.textContent = `${words} Wörter · ${slides.length} Folien`;
  elements.commentStats.textContent = `${commentCount} ${commentCount === 1 ? "Kommentar" : "Kommentare"}`;
}

function scheduleRender() {
  dirty = true;
  elements.saveState.textContent = "Ungespeicherte Änderungen";
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 90);
}

function updatePosition() {
  const before = editor.value.slice(0, editor.selectionStart).split("\n");
  elements.position.textContent = `Zeile ${before.length} · Spalte ${before.at(-1).length + 1}`;
}

function closeAutocomplete() {
  activeSuggestions = [];
  suggestionRange = null;
  elements.autocomplete.hidden = true;
  elements.helperButton.setAttribute("aria-expanded", "false");
  editor.removeAttribute("aria-activedescendant");
}

function showSuggestions(suggestions, range, title) {
  activeSuggestions = suggestions;
  suggestionRange = range;
  selectedSuggestion = 0;
  elements.autocomplete.innerHTML = `<div class="autocomplete-header"><span>${escapeHtml(title)}</span><span><kbd>↑↓</kbd> <kbd>Enter</kbd> <kbd>Esc</kbd></span></div>${suggestions.length
    ? suggestions.map((suggestion, index) => `<button id="suggestion-${index}" class="suggestion${index === 0 ? " is-selected" : ""}" type="button" role="option" aria-selected="${index === 0}" data-suggestion="${index}"><strong>${escapeHtml(suggestion.label)}</strong><small>${escapeHtml(suggestion.detail || "")}</small><code>${escapeHtml(suggestion.code || "")}</code></button>`).join("")
    : `<div class="suggestion-empty">Keine passenden Vorschläge</div>`}`;
  elements.autocomplete.hidden = false;
  elements.helperButton.setAttribute("aria-expanded", "true");
  if (suggestions.length) editor.setAttribute("aria-activedescendant", "suggestion-0");
}

function updateSelectedSuggestion(nextIndex) {
  if (!activeSuggestions.length) return;
  selectedSuggestion = (nextIndex + activeSuggestions.length) % activeSuggestions.length;
  elements.autocomplete.querySelectorAll(".suggestion").forEach((button, index) => {
    button.classList.toggle("is-selected", index === selectedSuggestion);
    button.setAttribute("aria-selected", index === selectedSuggestion);
  });
  const selected = elements.autocomplete.querySelector(`[data-suggestion="${selectedSuggestion}"]`);
  selected?.scrollIntoView({ block: "nearest" });
  editor.setAttribute("aria-activedescendant", `suggestion-${selectedSuggestion}`);
}

function insertSuggestion(index = selectedSuggestion) {
  const suggestion = activeSuggestions[index];
  if (!suggestion || !suggestionRange) return;
  const raw = suggestion.template ?? suggestion.value ?? "";
  const marker = raw.lastIndexOf("|");
  const insertion = marker >= 0 ? raw.slice(0, marker) + raw.slice(marker + 1) : raw;
  editor.setRangeText(insertion, suggestionRange.start, suggestionRange.end, "end");
  const caret = suggestionRange.start + (marker >= 0 ? marker : insertion.length);
  editor.setSelectionRange(caret, caret);
  closeAutocomplete();
  editor.focus();
  scheduleRender();
  updatePosition();
}

function updateAutocomplete(forceElements = false) {
  const cursor = editor.selectionStart;
  const lineStart = editor.value.lastIndexOf("\n", cursor - 1) + 1;
  const nextBreak = editor.value.indexOf("\n", cursor);
  const lineEnd = nextBreak < 0 ? editor.value.length : nextBreak;
  const lineBeforeCursor = editor.value.slice(lineStart, cursor);
  const lastSlideStart = editor.value.lastIndexOf("<!-- slide", cursor);
  const lastCommentEnd = editor.value.lastIndexOf("-->", cursor);
  const insideMetadata = lastSlideStart > lastCommentEnd;

  if (forceElements) {
    showSuggestions(elementSuggestions, { start: editor.selectionStart, end: editor.selectionEnd }, "Folienelement einfügen");
    return;
  }

  if (insideMetadata && !/^\s*<!--/.test(lineBeforeCursor)) {
    const valueMatch = lineBeforeCursor.match(/^\s*([A-Za-z][\w-]*)\s*:\s*(.*)$/);
    if (valueMatch) {
      const field = metadataFields.find(item => item.label.toLowerCase() === valueMatch[1].toLowerCase());
      if (!field?.values) { closeAutocomplete(); return; }
      const query = valueMatch[2].toLowerCase();
      const valueStart = lineStart + lineBeforeCursor.indexOf(":") + 1 + (lineBeforeCursor.slice(lineBeforeCursor.indexOf(":") + 1).match(/^\s*/)?.[0].length || 0);
      const values = field.values.filter(value => value.toLowerCase().includes(query)).map(value => ({ label: value, detail: `Wert für ${field.label}`, code: field.label, value }));
      showSuggestions(values, { start: valueStart, end: lineEnd }, `${field.label}: zulässiger Wert`);
      return;
    }
    const query = lineBeforeCursor.trim().toLowerCase();
    const fields = metadataFields.filter(field => field.label.toLowerCase().includes(query)).map(field => ({ ...field, code: `${field.label}:`, template: `${field.label}: |` }));
    showSuggestions(fields, { start: lineStart, end: lineEnd }, "Folien-Metadaten");
    return;
  }

  const commandMatch = lineBeforeCursor.match(/^\s*\/([^\s]*)$/);
  if (commandMatch) {
    const query = commandMatch[1].toLowerCase();
    const suggestions = elementSuggestions.filter(item => `${item.label} ${item.code} ${item.detail}`.toLowerCase().includes(query));
    showSuggestions(suggestions, { start: lineStart, end: lineEnd }, "Folienelemente");
    return;
  }
  closeAutocomplete();
}

function setDocument(content, name, handle = null) {
  editor.value = content;
  fileName = name;
  fileHandle = handle;
  dirty = false;
  elements.fileName.textContent = name;
  elements.saveState.textContent = "Gespeichert";
  render();
  updatePosition();
}

async function openDocument() {
  if ("showOpenFilePicker" in window) {
    try {
      [fileHandle] = await window.showOpenFilePicker({ types: [{ description: "Markdown", accept: { "text/markdown": [".md", ".markdown"] } }], multiple: false });
      const file = await fileHandle.getFile();
      setDocument(await file.text(), file.name, fileHandle);
    } catch (error) { if (error.name !== "AbortError") showToast("Datei konnte nicht geöffnet werden."); }
  } else elements.fileInput.click();
}

async function saveDocument() {
  if (managedPath) {
    try {
      const response = await fetch(`/api/document?path=${encodeURIComponent(managedPath)}`, { method: "PUT", headers: { "Content-Type": "text/markdown; charset=utf-8" }, body: editor.value });
      if (!response.ok) throw new Error(await response.text());
      dirty = false;
      elements.saveState.textContent = "Gespeichert";
      showToast(`${fileName} gespeichert`);
      return;
    } catch { showToast("Datei konnte nicht gespeichert werden."); return; }
  }
  if (fileHandle) {
    try {
      const writable = await fileHandle.createWritable();
      await writable.write(editor.value);
      await writable.close();
      dirty = false;
      elements.saveState.textContent = "Gespeichert";
      showToast(`${fileName} gespeichert`);
      return;
    } catch (error) { if (error.name === "AbortError") return; }
  }
  const blob = new Blob([editor.value], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = Object.assign(document.createElement("a"), { href: url, download: fileName });
  anchor.click();
  URL.revokeObjectURL(url);
  dirty = false;
  elements.saveState.textContent = "Heruntergeladen";
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  setTimeout(() => elements.toast.classList.remove("is-visible"), 2200);
}

editor.addEventListener("input", () => { scheduleRender(); updateAutocomplete(); });
editor.addEventListener("click", () => { updatePosition(); updateAutocomplete(); });
editor.addEventListener("keyup", event => { updatePosition(); if (!["ArrowUp", "ArrowDown", "Enter", "Tab", "Escape"].includes(event.key)) updateAutocomplete(); });
editor.addEventListener("keydown", event => {
  if (!elements.autocomplete.hidden && activeSuggestions.length) {
    if (event.key === "ArrowDown") { event.preventDefault(); updateSelectedSuggestion(selectedSuggestion + 1); return; }
    if (event.key === "ArrowUp") { event.preventDefault(); updateSelectedSuggestion(selectedSuggestion - 1); return; }
    if (event.key === "Enter" || event.key === "Tab") { event.preventDefault(); insertSuggestion(); return; }
    if (event.key === "Escape") { event.preventDefault(); closeAutocomplete(); return; }
  }
  if ((event.ctrlKey || event.metaKey) && event.code === "Space") { event.preventDefault(); updateAutocomplete(true); return; }
  if (event.key === "Tab") {
    event.preventDefault();
    editor.setRangeText("  ", editor.selectionStart, editor.selectionEnd, "end");
    scheduleRender();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); saveDocument(); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "o") { event.preventDefault(); openDocument(); }
});
elements.openButton.addEventListener("click", openDocument);
elements.saveButton.addEventListener("click", saveDocument);
elements.helperButton.addEventListener("click", () => elements.autocomplete.hidden ? updateAutocomplete(true) : closeAutocomplete());
elements.autocomplete.addEventListener("mousedown", event => event.preventDefault());
elements.autocomplete.addEventListener("click", event => {
  const button = event.target.closest("[data-suggestion]");
  if (button) insertSuggestion(Number(button.dataset.suggestion));
});
elements.newButton.addEventListener("click", () => {
  if (!dirty || confirm("Ungespeicherte Änderungen verwerfen?")) setDocument(sample, "Unbenannt.md");
});
elements.fileInput.addEventListener("change", async () => {
  const file = elements.fileInput.files[0];
  if (file) setDocument(await file.text(), file.name);
  elements.fileInput.value = "";
});
elements.commentsButton.addEventListener("click", () => {
  const visible = !elements.preview.classList.toggle("hide-comments");
  elements.commentsButton.classList.toggle("is-active", visible);
  elements.commentsButton.setAttribute("aria-pressed", visible);
});
elements.fullscreenButton.addEventListener("click", () => document.body.classList.toggle("preview-focus"));
elements.divider.addEventListener("pointerdown", event => {
  if (window.innerWidth <= 900) return;
  elements.divider.setPointerCapture(event.pointerId);
  const resize = moveEvent => {
    const share = Math.min(72, Math.max(28, moveEvent.clientX / window.innerWidth * 100));
    document.querySelector(".workspace").style.gridTemplateColumns = `${share}fr 6px ${100 - share}fr`;
  };
  elements.divider.addEventListener("pointermove", resize);
  elements.divider.addEventListener("pointerup", () => elements.divider.removeEventListener("pointermove", resize), { once: true });
});
window.addEventListener("beforeunload", event => { if (dirty) { event.preventDefault(); event.returnValue = ""; } });
document.addEventListener("dragover", event => event.preventDefault());
document.addEventListener("drop", async event => {
  event.preventDefault();
  const file = [...event.dataTransfer.files].find(item => /\.(?:md|markdown)$/i.test(item.name));
  if (file) setDocument(await file.text(), file.name);
});

async function loadManagedDocument() {
  const requestedPath = new URLSearchParams(location.search).get("path");
  if (!requestedPath) { setDocument(sample, "Unbenannt.md"); return; }
  try {
    const response = await fetch(`/api/document?path=${encodeURIComponent(requestedPath)}`);
    if (!response.ok) throw new Error(await response.text());
    managedPath = requestedPath;
    setDocument(await response.text(), `${requestedPath.split("/").at(-1)} / slides.md`);
    elements.openButton.hidden = true;
    elements.newButton.hidden = true;
  } catch { setDocument(sample, "Unbenannt.md"); showToast("Präsentation konnte nicht geladen werden."); }
}

loadManagedDocument();
