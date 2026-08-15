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
let fileName = "Unbenannt.md";
let dirty = false;
let renderTimer;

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

editor.addEventListener("input", scheduleRender);
editor.addEventListener("click", updatePosition);
editor.addEventListener("keyup", updatePosition);
editor.addEventListener("keydown", event => {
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

setDocument(sample, "Unbenannt.md");
