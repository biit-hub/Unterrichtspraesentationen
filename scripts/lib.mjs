import fs from "node:fs/promises";
import path from "node:path";
import YAML from "yaml";
import { marked } from "marked";
import { reportRenderedValidation, validateRenderedOutput } from "./render-validation.mjs";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const STATUSES = ["draft", "review", "published", "archived"];
export const TYPES = ["title", "section", "content", "learning-goals", "assignment", "info", "theory", "code", "image", "interaction", "summary", "exit-ticket"];
export const CATEGORIES = ["content", "learning-goals", "assignment", "info", "theory"];
export const LAYOUTS = ["top", "center", "columns"];
export const COLUMN_TYPES = ["text", "image", "mixed"];
export const CALLOUT_TYPES = {
  FRAGE: { title: "Frage", icon: "question" },
  HINWEIS: { title: "Hinweis", icon: "information" },
  WARNUNG: { title: "Warnung", icon: "warning" },
  FALSCH: { title: "Falsch", icon: "cross" },
  RICHTIG: { title: "Richtig", icon: "check" }
};
export const CALLOUT_MODIFIERS = ["compact"];
export const SOURCE_TYPES = ["website", "book", "article", "image", "video", "documentation", "own", "ai-generated"];
export const FIT_DEFAULTS = {
  titleSize: 46, contentSize: 32, minTitleSize: 34, minContentSize: 24,
  codeContentSize: 26, codeMinContentSize: 20, sourceContentSize: 21, sourceMinContentSize: 16
};
export const TYPE_DEFAULTS = {
  title: ["content", "center"], section: ["content", "center"], content: ["content", "top"],
  "learning-goals": ["learning-goals", "top"], assignment: ["assignment", "top"],
  info: ["info", "top"], theory: ["theory", "top"], code: ["theory", "top"],
  image: ["content", "top"], interaction: ["assignment", "top"], summary: ["content", "top"],
  "exit-ticket": ["assignment", "top"]
};
const SOURCE_REQUIRED = {
  website: ["title", "author", "url"], book: ["title", "author", "publisher"],
  article: ["title", "author"], image: ["title", "author"], video: ["title", "author", "url"],
  documentation: ["title", "author", "url"], own: ["title", "author"], "ai-generated": ["title", "author"]
};
const KEY_RE = /^[a-z0-9][a-z0-9-]*$/;

export function parseArgs(argv = process.argv.slice(2)) {
  const result = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith("--")) result[argv[i].slice(2)] = argv[i + 1]?.startsWith("--") ? true : argv[++i] ?? true;
  return result;
}
export function slugify(value) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ß/g, "ss").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
export function resolvePresentation(input) {
  if (!input) throw new Error('Pfad fehlt. Beispiel: --path "presentations/lernfeld/thema"');
  const resolved = path.resolve(ROOT, input);
  const base = path.join(ROOT, "presentations") + path.sep;
  if (!resolved.startsWith(base)) throw new Error("Der Präsentationspfad muss unter presentations/ liegen.");
  return resolved;
}
export function outputPath(dir) {
  const rel = path.relative(path.join(ROOT, "presentations"), dir);
  return path.join(ROOT, "dist", rel);
}
export async function readYaml(file, fallback = null) {
  try { return YAML.parse(await fs.readFile(file, "utf8")); }
  catch (error) {
    if (error.code === "ENOENT" && fallback !== null) return fallback;
    throw new Error(`${file}: YAML kann nicht gelesen werden: ${error.message}`);
  }
}
export async function loadPresentation(dir) {
  const defaults = await readYaml(path.join(ROOT, "config", "defaults.yml"));
  const configFile = path.join(dir, "presentation.yml");
  const local = await readYaml(configFile);
  const sources = await readYaml(path.join(dir, "sources.yml"), {});
  const markdown = await fs.readFile(path.join(dir, "slides.md"), "utf8");
  return {
    dir, configFile, markdown, sources: sources || {},
    config: { ...defaults, ...local, theme: { ...defaults.theme, ...local.theme }, sources: { ...defaults.sources, ...local.sources } }
  };
}
export function splitSlides(markdown) {
  return markdown.replace(/^\uFEFF/, "").split(/^\s*---\s*$/m).map(s => s.trim()).filter(Boolean);
}
export function parseSlide(raw, index) {
  const matches = [...raw.matchAll(/<!--\s*slide\s*\r?\n([\s\S]*?)-->/gi)];
  let metadata = {};
  let metadataError = null;
  if (matches.length === 1) {
    try { metadata = YAML.parse(matches[0][1]) || {}; } catch (e) { metadataError = e.message; }
  }
  const type = metadata.type || (index === 0 ? "title" : "content");
  const [defaultCategory, defaultLayout] = TYPE_DEFAULTS[type] || ["content", "top"];
  return { raw, index: index + 1, metadataCount: matches.length, metadataError,
    meta: { ...metadata, type, category: metadata.category || defaultCategory, layout: metadata.layout || defaultLayout, fit: metadata.fit || "auto" } };
}
export function parseSlides(markdown) { return splitSlides(markdown).map(parseSlide); }
function extractNotes(raw) {
  return [...raw.matchAll(/<!--\s*notes\s*\r?\n([\s\S]*?)-->/gi)].map(match => match[1].trim()).join("\n");
}
function cleanSlideMarkdown(raw) {
  return raw
    .replace(/<!--\s*(?:slide|codex)\b[\s\S]*?-->/gi, "")
    .replace(/<!--\s*notes\b[\s\S]*?-->/gi, "");
}
function isColumnMarker(token) {
  return token.type === "html" && /^<!--\s*column\s*-->$/i.test(token.raw.trim());
}
function calloutHeader(token) {
  if (token.type !== "blockquote") return null;
  const [firstLine = "", ...bodyLines] = String(token.text || "").split(/\r?\n/);
  const match = firstLine.match(/^\s*\[!([^|\]\s]+)(?:\|([^\]]+))?\](?:\s+(.*))?\s*$/);
  if (!match) return null;
  const type = match[1].toUpperCase();
  const modifiers = match[2] ? match[2].split(",").map(value => value.trim().toLowerCase()).filter(Boolean) : [];
  return { type, modifiers, title: match[3]?.trim() || "", body: bodyLines.join("\n").trim() };
}
function walkTokens(tokens, visit, parents = []) {
  for (const token of tokens) {
    visit(token, parents);
    if (token.tokens) walkTokens(token.tokens, visit, [...parents, token]);
    if (token.items) for (const item of token.items) if (item.tokens) walkTokens(item.tokens, visit, [...parents, token, item]);
  }
}
export function parseSlideContent(raw) {
  const markdown = cleanSlideMarkdown(raw);
  const tokens = marked.lexer(markdown, { gfm: true });
  const columns = [[]];
  for (const token of tokens) {
    if (isColumnMarker(token)) columns.push([]);
    else columns.at(-1).push(token);
  }
  const callouts = [];
  walkTokens(tokens, (token, parents) => {
    const header = calloutHeader(token);
    if (!header) return;
    callouts.push({
      ...header,
      nested: parents.some(parent => parent.type === "blockquote" && calloutHeader(parent))
    });
  });
  return {
    markdown,
    notes: extractNotes(raw),
    tokens,
    columns,
    markerCount: columns.length - 1,
    callouts
  };
}
function columnFacts(tokens) {
  let images = 0;
  let textLength = 0;
  walkTokens(tokens, token => {
    if (token.type === "image") images += 1;
    if (token.type === "text" && !token.tokens && typeof token.text === "string")
      textLength += token.text.replace(/<[^>]+>/g, "").trim().length;
  });
  return { images, textLength };
}
function refsIn(text) {
  const refs = [];
  for (const match of text.matchAll(/\[@([a-z0-9-]+(?:\s*;\s*@[a-z0-9-]+)*)\]/gi))
    refs.push(...match[1].split(/\s*;\s*@/).map(x => x.toLowerCase()));
  return refs;
}
export function collectReferences(slides) {
  const order = [], usages = [];
  const add = (key, slide) => { if (!order.includes(key)) order.push(key); usages.push({ key, slide }); };
  for (const slide of slides) {
    refsIn(slide.raw).forEach(k => add(k, slide.index));
    (slide.meta.sources || []).forEach(k => add(String(k), slide.index));
    for (const m of slide.raw.matchAll(/<!--\s*image-source:\s*([a-z0-9-]+)\s*-->/gi)) add(m[1], slide.index);
  }
  return { order, usages, numbers: Object.fromEntries(order.map((k, i) => [k, i + 1])) };
}
function nearest(key, keys) {
  const score = x => [...new Set(key + x)].filter(c => key.includes(c) && x.includes(c)).length;
  return keys.sort((a, b) => score(b) - score(a))[0];
}
export async function validate(dir) {
  const errors = [], warnings = [];
  let data;
  try { data = await loadPresentation(dir); } catch (e) { return { errors: [e.message], warnings, data: null }; }
  const { config: c, configFile, sources } = data;
  for (const field of ["title", "learningField", "topic", "status"])
    if (!c[field]) errors.push(`${configFile}: Feld "${field}" fehlt. Ergänzen Sie "${field}: …".`);
  if (c.status && !STATUSES.includes(c.status)) errors.push(`${configFile}: Unbekannter Status "${c.status}". Erlaubt: ${STATUSES.join(", ")}.`);
  const slides = parseSlides(data.markdown);
  if (!slides.some(s => s.meta.type === "title")) errors.push(`${path.join(dir, "slides.md")}: Mindestens eine Folie braucht "type: title".`);
  for (const s of slides) {
    if (s.metadataCount > 1) errors.push(`slides.md, Folie ${s.index}: Mehrere slide-Metadatenblöcke gefunden.`);
    if (s.metadataError) errors.push(`slides.md, Folie ${s.index}: Ungültige Metadaten: ${s.metadataError}`);
    if (!TYPES.includes(s.meta.type)) errors.push(`slides.md, Folie ${s.index}: Unbekannter type "${s.meta.type}".`);
    if (!CATEGORIES.includes(s.meta.category)) errors.push(`slides.md, Folie ${s.index}: Unbekannte category "${s.meta.category}".`);
    if (!LAYOUTS.includes(s.meta.layout)) errors.push(`Fehler in Folie ${s.index}: layout "${s.meta.layout}" ist unbekannt. Verwende "top", "center" oder "columns".`);
    if (!["auto", "off"].includes(s.meta.fit)) errors.push(`slides.md, Folie ${s.index}: fit muss "auto" oder "off" sein.`);
    const structure = parseSlideContent(s.raw);
    s.content = structure;
    const usesColumns = s.meta.layout === "columns";
    if (!usesColumns && structure.markerCount)
      errors.push(`Fehler in Folie ${s.index}: ${structure.markerCount} Spaltenmarker gefunden, layout ist jedoch "${s.meta.layout}". Setze "layout: columns" mit gültigem "columns"-Wert oder entferne <!-- column -->.`);
    if (usesColumns) {
      if (!Number.isInteger(s.meta.columns) || s.meta.columns < 2 || s.meta.columns > 4)
        errors.push(`Fehler in Folie ${s.index}: columns muss eine ganze Zahl von 2 bis 4 sein. Ergänze zum Beispiel "columns: 2".`);
      if (Number.isInteger(s.meta.columns) && structure.markerCount !== s.meta.columns - 1)
        errors.push(`Fehler in Folie ${s.index}: columns ist ${s.meta.columns}, aber es wurden ${structure.markerCount} Spaltenmarker gefunden. Verwende exakt ${s.meta.columns - 1} Marker <!-- column -->.`);
      if (s.meta.columns === 4)
        warnings.push(`Warnung in Folie ${s.index}: columns ist 4. Pro Spalte steht wenig Platz zur Verfügung; halte Text und Bilder besonders kompakt.`);
      if (s.meta.columnWidths !== undefined) {
        if (!Array.isArray(s.meta.columnWidths))
          errors.push(`Fehler in Folie ${s.index}: columnWidths muss eine YAML-Liste positiver Zahlen sein, zum Beispiel [65, 35].`);
        else {
          if (Number.isInteger(s.meta.columns) && s.meta.columnWidths.length !== s.meta.columns)
            errors.push(`Fehler in Folie ${s.index}: columnWidths enthält ${s.meta.columnWidths.length} Werte, columns ist jedoch ${s.meta.columns}. Ergänze oder entferne Breiten, sodass die Anzahl übereinstimmt und die Summe 100 ergibt.`);
          if (s.meta.columnWidths.some(value => !Number.isFinite(value) || value <= 0))
            errors.push(`Fehler in Folie ${s.index}: columnWidths darf nur positive Zahlen enthalten. Korrigiere alle Breiten und stelle sicher, dass ihre Summe 100 ergibt.`);
          else {
            const sum = s.meta.columnWidths.reduce((total, value) => total + Number(value), 0);
            if (Math.abs(sum - 100) > 0.01)
              errors.push(`Fehler in Folie ${s.index}: columnWidths ergibt ${sum} statt 100. Passe die Breiten so an, dass ihre Summe 100 beträgt.`);
          }
        }
      }
      if (s.meta.columnGap !== undefined && (!Number.isInteger(s.meta.columnGap) || s.meta.columnGap < 0 || s.meta.columnGap > 96))
        errors.push(`Fehler in Folie ${s.index}: columnGap muss eine ganze Pixelzahl von 0 bis 96 sein. Verwende zum Beispiel "columnGap: 32".`);
      if (s.meta.columnTypes !== undefined) {
        if (!Array.isArray(s.meta.columnTypes))
          errors.push(`Fehler in Folie ${s.index}: columnTypes muss eine YAML-Liste sein. Erlaubt sind "text", "image" und "mixed".`);
        else {
          if (Number.isInteger(s.meta.columns) && s.meta.columnTypes.length !== s.meta.columns)
            errors.push(`Fehler in Folie ${s.index}: columnTypes enthält ${s.meta.columnTypes.length} Werte, columns ist jedoch ${s.meta.columns}. Gib genau einen Typ pro Spalte an.`);
          const unknown = s.meta.columnTypes.filter(value => !COLUMN_TYPES.includes(String(value).toLowerCase()));
          if (unknown.length)
            errors.push(`Fehler in Folie ${s.index}: columnTypes enthält unbekannte Werte (${unknown.join(", ")}). Erlaubt sind "text", "image" und "mixed".`);
        }
      }
      if (Number.isInteger(s.meta.columns) && structure.columns.length === s.meta.columns) {
        const types = Array.isArray(s.meta.columnTypes) && s.meta.columnTypes.length === s.meta.columns
          ? s.meta.columnTypes.map(value => String(value).toLowerCase())
          : Array(s.meta.columns).fill("mixed");
        structure.columns.forEach((tokens, columnIndex) => {
          const facts = columnFacts(tokens);
          const type = types[columnIndex];
          if (type === "text" && facts.images)
            warnings.push(`Warnung in Folie ${s.index}, columnTypes Spalte ${columnIndex + 1}: Eine "text"-Spalte enthält ${facts.images} Bild(er). Verwende "mixed"/"image" oder entferne das Bild.`);
          if (type === "image" && (facts.images > 1 || facts.textLength > 280))
            warnings.push(`Warnung in Folie ${s.index}, columnTypes Spalte ${columnIndex + 1}: Die "image"-Spalte enthält ${facts.images} Bilder oder umfangreichen Text. Reduziere den Inhalt oder verwende "mixed".`);
        });
      }
    } else {
      for (const property of ["columns", "columnWidths", "columnGap", "columnTypes"])
        if (s.meta[property] !== undefined)
          errors.push(`Fehler in Folie ${s.index}: "${property}" ist nur mit "layout: columns" erlaubt. Ergänze das Spaltenlayout oder entferne die Eigenschaft.`);
    }
    for (const callout of structure.callouts) {
      if (!CALLOUT_TYPES[callout.type])
        errors.push(`Fehler in Folie ${s.index}: Hinweisboxtyp "${callout.type}" ist unbekannt. Verwende FRAGE, HINWEIS, WARNUNG, FALSCH oder RICHTIG.`);
      const unknownModifiers = callout.modifiers.filter(modifier => !CALLOUT_MODIFIERS.includes(modifier));
      if (unknownModifiers.length)
        errors.push(`Fehler in Folie ${s.index}: Hinweisbox-Modifikator "${unknownModifiers.join(", ")}" ist unbekannt. Erlaubt ist nur "compact".`);
      if (callout.nested)
        errors.push(`Fehler in Folie ${s.index}: Verschachtelte Hinweisboxen werden nicht unterstützt. Beende die äussere Box und setze die zweite Hinweisbox danach.`);
    }
    for (const field of ["titleSize", "contentSize", "minTitleSize", "minContentSize"]) {
      if (s.meta[field] !== undefined && (!Number.isFinite(Number(s.meta[field])) || Number(s.meta[field]) <= 0))
        errors.push(`slides.md, Folie ${s.index}: "${field}" muss eine positive Pixelzahl ohne Einheit sein.`);
    }
    if (s.meta.minTitleSize !== undefined && s.meta.titleSize !== undefined && Number(s.meta.minTitleSize) > Number(s.meta.titleSize))
      errors.push(`slides.md, Folie ${s.index}: minTitleSize darf titleSize nicht überschreiten.`);
    if (s.meta.minContentSize !== undefined && s.meta.contentSize !== undefined && Number(s.meta.minContentSize) > Number(s.meta.contentSize))
      errors.push(`slides.md, Folie ${s.index}: minContentSize darf contentSize nicht überschreiten.`);
    const recommendedMin = s.meta.type === "code" ? FIT_DEFAULTS.codeMinContentSize : FIT_DEFAULTS.minContentSize;
    if (s.meta.contentSize !== undefined && Number(s.meta.contentSize) < recommendedMin)
      warnings.push(`slides.md, Folie ${s.index}: Manuelle Inhaltsschrift ${s.meta.contentSize} px; empfohlen sind mindestens ${recommendedMin} px.`);
    if (s.meta.titleSize !== undefined && Number(s.meta.titleSize) < FIT_DEFAULTS.minTitleSize)
      warnings.push(`slides.md, Folie ${s.index}: Manuelle Titelschrift ${s.meta.titleSize} px; empfohlen sind mindestens ${FIT_DEFAULTS.minTitleSize} px.`);
    if (["assignment", "exit-ticket"].includes(s.meta.type) && !/^#{1,3}\s+.+/m.test(s.raw.replace(/<!--[\s\S]*?-->/g, "")))
      errors.push(`slides.md, Folie ${s.index}: Auftragsfolie benötigt eine Überschrift.`);
    if (s.raw.replace(/<!--[\s\S]*?-->/g, "").length > 1600) warnings.push(`slides.md, Folie ${s.index}: Sehr viel Text; Inhalt aufteilen.`);
    for (const m of s.raw.matchAll(/!\[[^\]]*\]\((?!https?:|data:)([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const asset = path.resolve(dir, decodeURI(m[1]));
      try { await fs.access(asset); } catch { errors.push(`slides.md, Folie ${s.index}: Lokales Asset fehlt: ${m[1]}`); }
      const tail = s.raw.slice(m.index + m[0].length, m.index + m[0].length + 150);
      if (!/^\s*<!--\s*image-source:/i.test(tail)) warnings.push(`slides.md, Folie ${s.index}: Lokales Bild "${m[1]}" hat keine image-source.`);
    }
  }
  const refs = collectReferences(slides);
  for (const key of Object.keys(sources)) {
    if (!KEY_RE.test(key)) errors.push(`sources.yml: Ungültiger Schlüssel "${key}". Verwenden Sie Kleinbuchstaben, Ziffern und Bindestriche.`);
    const source = sources[key] || {};
    if (!SOURCE_TYPES.includes(source.type)) errors.push(`sources.yml: Quelle "${key}", Feld "type": unbekannt oder fehlt.`);
    for (const field of SOURCE_REQUIRED[source.type] || []) if (source[field] === undefined || source[field] === "")
      errors.push(`sources.yml: Quelle "${key}", Feld "${field}" fehlt.`);
    if (source.accessed && !/^(0[1-9]|[12]\d|3[01])\.(0[1-9]|1[0-2])\.\d{4}$/.test(String(source.accessed)))
      errors.push(`sources.yml: Quelle "${key}", Feld "accessed" muss dd.mm.yyyy verwenden.`);
  }
  for (const use of refs.usages) if (!sources[use.key])
    errors.push(`slides.md, Folie ${use.slide}: Quelle "${use.key}" fehlt in sources.yml.${Object.keys(sources).length ? ` Meinten Sie "${nearest(use.key, Object.keys(sources))}"?` : ""}`);
  for (const key of Object.keys(sources)) if (!refs.order.includes(key)) warnings.push(`sources.yml: Quelle "${key}" ist definiert, aber nicht verwendet.`);
  return { errors, warnings, data: { ...data, slides, refs } };
}
export function formatSource(s) {
  const author = s.author || "Ohne Autor"; const year = s.year ? ` (${s.year})` : "";
  let tail = s.publisher || s.journal || s.platform || "";
  if (s.pages) tail += `${tail ? ", " : ""}S. ${s.pages}`;
  if (s.url) tail += `${tail ? ". " : ""}<a href="${escapeAttr(String(s.url))}">${escapeHtml(String(s.url))}</a>`;
  if (s.accessed) tail += `${tail ? " " : ""}(Zugriff: ${escapeHtml(String(s.accessed))})`;
  if (s.license) tail += `${tail ? ". " : ""}Lizenz: ${escapeHtml(String(s.license))}`;
  if (s.note) tail += `${tail ? ". " : ""}${escapeHtml(String(s.note))}`;
  return `${escapeHtml(author)}${year}: <em>${escapeHtml(s.title || "")}</em>${tail ? `. ${tail}` : ""}`;
}
function escapeHtml(x) { return String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
function escapeAttr(x) { return escapeHtml(x).replace(/'/g, "&#39;"); }
function iconName(category) { return CATEGORIES.includes(category) ? category : "content"; }
function prepareMarkdown(text, numbers, sources, config) {
  let cleaned = cleanSlideMarkdown(text);
  cleaned = cleaned.replace(/^([ \t]*(?:>[ \t]*)?)<!--\s*image-source:\s*([a-z0-9-]+)\s*-->[ \t]*$/gim, (_, prefix, key) => {
    if (!config.sources.showImageAttribution) return "";
    const s = sources[key], n = numbers[key]; if (!s) return "";
    return `${prefix}<small class="image-attribution">Quelle: ${escapeHtml(s.shortAuthor || s.author)}, ${escapeHtml(s.year || "o. J.")} <a href="#/quellen-${n}">[${n}]</a></small>`;
  });
  cleaned = cleaned.replace(/\[@([a-z0-9-]+(?:\s*;\s*@[a-z0-9-]+)*)\]/gi, (_, group) => {
    const ns = group.split(/\s*;\s*@/).map(k => numbers[k]);
    return `<a class="citation" href="#/quellen-${ns[0]}" aria-label="Quelle ${ns.join(", ")}">[${ns.join(", ")}]</a>`;
  });
  cleaned = cleaned.replace(/^(\s*)-\s+\[fragment\]\s+(.+)$/gim, '$1- <span class="fragment">$2</span>');
  return cleaned;
}
function transformCallouts(tokens) {
  const transformed = tokens.map(token => {
    const header = calloutHeader(token);
    if (header && CALLOUT_TYPES[header.type] && header.modifiers.every(modifier => CALLOUT_MODIFIERS.includes(modifier))) {
      const definition = CALLOUT_TYPES[header.type];
      const bodyTokens = transformCallouts(marked.lexer(header.body, { gfm: true }));
      const bodyHtml = marked.parser(bodyTokens, { gfm: true });
      const titleHtml = marked.parseInline(header.title || definition.title, { gfm: true });
      const compact = header.modifiers.includes("compact") ? " callout-compact" : "";
      const typeClass = header.type.toLowerCase();
      const html = `<aside class="callout callout-${typeClass}${compact}" aria-label="${escapeAttr(header.title || definition.title)}"><span class="callout-icon" aria-hidden="true"><img src="theme/icons/callout-${definition.icon}.svg" alt=""></span><div class="callout-copy"><div class="callout-title">${titleHtml}</div><div class="callout-body">${bodyHtml}</div></div></aside>`;
      return { type: "html", raw: html, text: html, block: true };
    }
    if (token.tokens) token.tokens = transformCallouts(token.tokens);
    if (token.items) for (const item of token.items) if (item.tokens) item.tokens = transformCallouts(item.tokens);
    return token;
  });
  transformed.links = tokens.links;
  return transformed;
}
function renderTokenGroup(tokens) {
  return marked.parser(transformCallouts(tokens), { gfm: true });
}
function splitColumnTokens(tokens) {
  const columns = [[]];
  for (const token of tokens) {
    if (isColumnMarker(token)) columns.push([]);
    else columns.at(-1).push(token);
  }
  columns.links = tokens.links;
  return columns;
}
function renderMarkdown(text, numbers, sources, config, meta) {
  const cleaned = prepareMarkdown(text, numbers, sources, config);
  const tokens = marked.lexer(cleaned, { gfm: true });
  const notes = extractNotes(text);
  if (meta.layout !== "columns") return { html: renderTokenGroup(tokens), notes };

  const columns = splitColumnTokens(tokens);
  const firstHeading = columns[0].findIndex(token => token.type === "heading" && token.depth <= 3);
  let headingHtml = "";
  if (firstHeading >= 0) {
    headingHtml = renderTokenGroup([columns[0][firstHeading]]);
    columns[0] = columns[0].filter((_, index) => index !== firstHeading);
  }
  const count = Number(meta.columns);
  const widths = Array.isArray(meta.columnWidths) ? meta.columnWidths.map(Number) : Array(count).fill(1);
  const types = Array.isArray(meta.columnTypes) ? meta.columnTypes.map(value => String(value).toLowerCase()) : Array(count).fill("mixed");
  const gap = meta.columnGap ?? 32;
  const columnHtml = columns.map((column, index) =>
    `<div class="slide-column column-type-${types[index] || "mixed"}" data-column-index="${index + 1}">${renderTokenGroup(column)}</div>`
  ).join("");
  const grid = `<div class="slide-columns" style="--column-template:${widths.map(width => `${width}fr`).join(" ")};--column-gap:${gap}px;--column-count:${count}">${columnHtml}</div>`;
  return { html: `${headingHtml}${grid}`, notes };
}
export function buildHtml(data, builtAt = new Date()) {
  const { config: c, slides, refs, sources } = data;
  const date = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(builtAt).replaceAll("/", ".");
  const sourcePages = c.sources.enabled && c.sources.generateSlides && refs.order.length ? Math.ceil(refs.order.length / 6) : 0;
  const totalSlides = slides.length + sourcePages;
  const sections = slides.map(s => {
    const m = s.meta, titleLike = ["title", "section"].includes(m.type);
    const { html, notes } = renderMarkdown(s.raw, refs.numbers, sources, c, m);
    const labels = [["duration", "Dauer"], ["socialForm", "Sozialform"], ["submission", "Abgabe"], ["materials", "Hilfsmittel"]]
      .filter(([k]) => m[k]).map(([k, label]) => `<span><strong>${label}:</strong> ${escapeHtml(m[k])}</span>`).join("");
    const contentHtml = labels
      ? html.replace(/(<h[1-3][^>]*>[\s\S]*?<\/h[1-3]>)/, `$1<div class="assignment-labels">${labels}</div>`)
      : html;
    const slideRefs = c.sources.showSlideReferences && m.sources?.length ? `<div class="slide-references">${m.sources.map(k => `<a href="#/quellen-${refs.numbers[k]}">[${refs.numbers[k]}]</a>`).join(" ")}</div>` : "";
    const contentSize = m.contentSize ?? (m.type === "code" ? FIT_DEFAULTS.codeContentSize : FIT_DEFAULTS.contentSize);
    const minContentSize = m.minContentSize ?? (m.type === "code" ? FIT_DEFAULTS.codeMinContentSize : FIT_DEFAULTS.minContentSize);
    const titleSize = m.titleSize ?? (titleLike ? 58 : FIT_DEFAULTS.titleSize);
    const minTitleSize = m.minTitleSize ?? (titleLike ? 40 : FIT_DEFAULTS.minTitleSize);
    const categoryLabel = {content:"Inhalt","learning-goals":"Lernziele",assignment:"Auftrag",info:"Info",theory:"Lehrervortrag / Theorie"}[m.category];
    const header = !m.hideHeader ? `<header class="slide-header"><span class="slide-category-icon"><img src="theme/icons/${iconName(m.category)}.svg" alt=""></span><span class="slide-header-copy"><span class="slide-learning-field">${escapeHtml(c.learningField)}</span><span class="slide-section-label">${escapeHtml(m.section || c.topic)}</span></span><span class="slide-category-label">${escapeHtml(categoryLabel)}</span></header>` : "";
    const footer = !m.hideFooter ? `<footer class="slide-footer"><span>Aktualisiert: ${date}</span><span class="slide-counter"></span></footer>` : "";
    return `<section id="folie-${s.index}" class="slide-type-${m.type} layout-${m.layout} ${(m.classes || []).join(" ")}${!header ? " no-slide-header" : ""}${!footer ? " no-slide-footer" : ""}" data-transition="${escapeAttr(m.transition || c.theme.transition)}" data-slide-number="${s.index}" data-fit="${m.fit}" data-title-size="${titleSize}" data-content-size="${contentSize}" data-min-title-size="${minTitleSize}" data-min-content-size="${minContentSize}" data-manual-title-size="${m.titleSize !== undefined}" data-manual-content-size="${m.contentSize !== undefined}" data-fit-status="pending" data-fit-ready="false">
<div class="slide-shell">${header}<main class="slide-content">${contentHtml}${slideRefs}</main>${footer}<div class="slide-progress" aria-hidden="true"><div class="slide-progress-value" style="--slide-progress-value:${(s.index / totalSlides * 100).toFixed(2)}%"></div></div></div>
${notes ? `<aside class="notes">${escapeHtml(notes)}</aside>` : ""}</section>`;
  });
  if (c.sources.enabled && c.sources.generateSlides && refs.order.length) {
    const perPage = 6, pages = Math.ceil(refs.order.length / perPage);
    for (let p = 0; p < pages; p++) {
      const keys = refs.order.slice(p * perPage, (p + 1) * perPage);
      const number = slides.length + p + 1;
      sections.push(`<section class="slide-type-content layout-top sources-slide" data-slide-number="${number}" data-fit="auto" data-title-size="${FIT_DEFAULTS.titleSize}" data-content-size="${FIT_DEFAULTS.sourceContentSize}" data-min-title-size="${FIT_DEFAULTS.minTitleSize}" data-min-content-size="${FIT_DEFAULTS.sourceMinContentSize}" data-manual-title-size="false" data-manual-content-size="false" data-fit-status="pending" data-fit-ready="false"><div class="slide-shell"><header class="slide-header"><span class="slide-category-icon"><img src="theme/icons/content.svg" alt=""></span><span class="slide-header-copy"><span class="slide-learning-field">${escapeHtml(c.learningField)}</span><span class="slide-section-label">Quellen</span></span><span class="slide-category-label">Inhalt</span></header><main class="slide-content"><h2>Quellen · ${p + 1}/${pages}</h2><ol start="${p * perPage + 1}">${keys.map(k => `<li id="quellen-${refs.numbers[k]}">${formatSource(sources[k])}</li>`).join("")}</ol></main><footer class="slide-footer"><span>Aktualisiert: ${date}</span><span class="slide-counter"></span></footer><div class="slide-progress" aria-hidden="true"><div class="slide-progress-value" style="--slide-progress-value:${(number / totalSlides * 100).toFixed(2)}%"></div></div></div></section>`);
    }
  }
  return `<!doctype html><html lang="${escapeAttr(c.language)}" data-fit-ready="false"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(c.title)}</title><link rel="stylesheet" href="reveal/reset.css"><link rel="stylesheet" href="reveal/reveal.css"><link rel="stylesheet" href="reveal/plugin/highlight/monokai.css"><link rel="stylesheet" href="theme/presentation.css"><link rel="stylesheet" href="theme/layouts.css"><link rel="stylesheet" href="theme/print.css" media="print"></head><body><div class="reveal"><div class="slides">${sections.join("\n")}</div></div><script src="reveal/reveal.js"></script><script src="reveal/plugin/notes/notes.js"></script><script src="reveal/plugin/highlight/highlight.js"></script><script src="reveal/plugin/math/math.js"></script><script src="theme/fit.js"></script><script src="theme/reveal.config.js"></script></body></html>`;
}
export async function copyRuntime(out, sourceDir) {
  const cp = (a, b) => fs.cp(a, b, { recursive: true });
  await fs.mkdir(path.join(out, "reveal", "plugin"), { recursive: true });
  await Promise.all([
    fs.copyFile(path.join(ROOT, "node_modules/reveal.js/dist/reset.css"), path.join(out, "reveal/reset.css")),
    fs.copyFile(path.join(ROOT, "node_modules/reveal.js/dist/reveal.css"), path.join(out, "reveal/reveal.css")),
    fs.copyFile(path.join(ROOT, "node_modules/reveal.js/dist/reveal.js"), path.join(out, "reveal/reveal.js")),
    cp(path.join(ROOT, "node_modules/reveal.js/plugin/notes"), path.join(out, "reveal/plugin/notes")),
    cp(path.join(ROOT, "node_modules/reveal.js/plugin/highlight"), path.join(out, "reveal/plugin/highlight")),
    cp(path.join(ROOT, "node_modules/reveal.js/plugin/math"), path.join(out, "reveal/plugin/math")),
    cp(path.join(ROOT, "template/theme"), path.join(out, "theme")),
    cp(path.join(sourceDir, "assets"), path.join(out, "assets")).catch(e => { if (e.code !== "ENOENT") throw e; })
  ]);
  await cp(path.join(ROOT, "node_modules/katex/dist"), path.join(out, "reveal/plugin/math/katex/dist"));
  await cp(path.join(ROOT, "template/icons"), path.join(out, "theme/icons"));
  await fs.copyFile(path.join(ROOT, "template/fit.js"), path.join(out, "theme/fit.js"));
  await fs.copyFile(path.join(ROOT, "template/reveal.config.js"), path.join(out, "theme/reveal.config.js"));
}
export async function build(dir, options = {}) {
  const result = await validate(dir);
  result.warnings.forEach(w => console.warn(`WARNUNG: ${w}`));
  if (result.errors.length) throw new Error(result.errors.join("\n"));
  const out = options.outOverride || outputPath(dir), builtAt = new Date();
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, dir);
  await fs.writeFile(path.join(out, "index.html"), buildHtml(result.data, builtAt));
  await fs.writeFile(path.join(out, "build-info.json"), JSON.stringify({ presentation: path.relative(ROOT, dir).split(path.sep).join("/"), builtAt: builtAt.toISOString() }, null, 2));
  let renderValidation = null;
  if (options.visualCheck !== false) {
    renderValidation = await validateRenderedOutput(out);
    reportRenderedValidation(renderValidation);
  }
  return { out, data: result.data, renderValidation };
}
