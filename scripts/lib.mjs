import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { domainToASCII } from "node:url";
import YAML from "yaml";
import { marked } from "marked";
import { reportRenderedValidation, validateRenderedOutput } from "./render-validation.mjs";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const STATUSES = ["draft", "review", "published", "archived"];
export const TYPES = ["title", "section", "table-of-contents", "content", "learning-goals", "assignment", "info", "theory", "code", "image", "interaction", "summary", "exit-ticket"];
export const CATEGORIES = ["content", "learning-goals", "assignment", "info", "theory"];
export const LAYOUTS = ["top", "center", "columns", "media"];
export const COLUMN_TYPES = ["text", "image", "mixed"];
export const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"];
export const VIDEO_EXTENSIONS = [".mp4", ".webm"];
export const MEDIA_FILE_WARNING_BYTES = 25 * 1024 * 1024;
export const PACKAGE_WARNING_BYTES = 100 * 1024 * 1024;
export const MEDIA_META_FIELDS = [
  "mediaFit", "mediaWidth", "mediaHeight", "mediaStage", "browserFullscreen",
  "mediaBackground", "videoControls", "videoPoster", "videoCaptions", "mediaCaption",
  "mediaPoster", "youtubeStart", "youtubeEnd"
];
export const EXTERNAL_MEDIA_PROPERTIES = ["enabled", "privacyMode", "allowedHosts"];
export const YOUTUBE_INPUT_HOSTS = new Set([
  "youtube.com", "www.youtube.com", "youtu.be",
  "youtube-nocookie.com", "www.youtube-nocookie.com"
]);
export const YOUTUBE_MAX_SECONDS = 86400;
export const ANIMATION_EFFECTS = ["appear", "disappear", "highlight", "dim", "grow"];
export const ANIMATION_TRIGGERS = ["click", "immediate", "after-previous"];
export const ANIMATION_COLORS = ["accent", "yellow", "green", "red", "blue"];
export const ANIMATION_PROPERTIES = ["effect", "trigger", "color"];
export const ANIMATION_DEFAULT_DURATION_MS = 350;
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
  title: ["content", "center"], section: ["content", "center"], "table-of-contents": ["content", "top"], content: ["content", "top"],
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
    rawConfig: local,
    config: {
      ...defaults, ...local,
      theme: { ...defaults.theme, ...local.theme },
      sources: { ...defaults.sources, ...local.sources },
      animations: { ...defaults.animations, ...local.animations },
      externalMedia: {
        ...defaults.externalMedia,
        ...(local.externalMedia && typeof local.externalMedia === "object" && !Array.isArray(local.externalMedia)
          ? local.externalMedia : {})
      }
    }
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
function parseAnimationFields(parts, compact) {
  const properties = {};
  const errors = [];
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const match = part.match(/^([a-z][a-z0-9-]*)\s*:\s*(.*?)$/i);
    if (!match && compact && properties.effect === undefined) {
      properties.effect = part.toLowerCase();
      continue;
    }
    if (!match) {
      errors.push(`Ungültige Animationszeile "${part}". Verwende "eigenschaft: wert".`);
      continue;
    }
    const key = match[1].toLowerCase();
    const value = match[2].trim().toLowerCase();
    if (properties[key] !== undefined)
      errors.push(`Animationseigenschaft "${key}" ist mehrfach angegeben.`);
    else
      properties[key] = value;
  }
  return { properties, errors };
}
export function parseAnimationDirective(token) {
  if (token?.type !== "html") return null;
  const raw = String(token.raw || "").trim();
  if (/^<!--\s*animation\s*:\s*end\s*-->$/i.test(raw))
    return { kind: "end", raw, properties: {}, errors: [] };
  const compact = raw.match(/^<!--\s*animation\s*:\s*([\s\S]*?)\s*-->$/i);
  if (compact) {
    const parsed = parseAnimationFields(compact[1].split(";"), true);
    return { kind: "start", raw, ...parsed };
  }
  const multiline = raw.match(/^<!--\s*animation\s*\r?\n([\s\S]*?)\r?\n?\s*-->$/i);
  if (multiline) {
    const parsed = parseAnimationFields(multiline[1].split(/\r?\n/), false);
    return { kind: "start", raw, ...parsed };
  }
  return null;
}
function animationLikeToken(token) {
  return token?.type === "html" && /^<!--\s*animation\b/i.test(String(token.raw || "").trim());
}
function meaningfulAnimationTokens(tokens) {
  return tokens.filter(token => {
    if (token.type === "space") return false;
    if (token.type !== "html") return true;
    return !/^(?:\s*<!--[\s\S]*?-->\s*)+$/.test(String(token.raw || ""));
  });
}
function scanAnimationColumn(tokens, slideIndex, columnIndex, state) {
  const groups = [];
  let open = null;
  const close = reason => {
    if (!open) return;
    state.order += 1;
    const group = {
      id: `animation-${slideIndex}-${state.order}`,
      order: state.order,
      column: columnIndex,
      directive: open.directive,
      tokens: open.tokens,
      closeReason: reason,
      effect: open.directive.properties.effect,
      trigger: open.directive.properties.trigger || "click",
      color: open.directive.properties.color || "accent"
    };
    if (!meaningfulAnimationTokens(group.tokens).length)
      state.problems.push({ raw: open.directive.raw, message: "Der Animationsbereich ist leer. Setze sichtbaren Inhalt zwischen Start und Ende." });
    groups.push(group);
    open = null;
  };
  for (const token of tokens) {
    const directive = parseAnimationDirective(token);
    if (directive?.kind === "start") {
      close("next");
      open = { directive, tokens: [] };
      state.problems.push(...directive.errors.map(message => ({ raw: directive.raw, message })));
      state.lastBoundaryClosed = false;
      continue;
    }
    if (directive?.kind === "end") {
      if (!open) {
        const boundary = state.lastBoundaryClosed ? " Der vorherige Bereich wurde bereits an der Spaltengrenze automatisch geschlossen." : "";
        state.problems.push({ raw: directive.raw, message: `animation:end besitzt keinen offenen Animationsbereich.${boundary}` });
      } else close("explicit");
      state.lastBoundaryClosed = false;
      continue;
    }
    if (animationLikeToken(token)) {
      state.problems.push({ raw: String(token.raw || "").trim(), message: "Animationsdirektive ist syntaktisch ungültig. Verwende die mehrzeilige Form oder die dokumentierte Kurzform." });
      continue;
    }
    if (open) open.tokens.push(token);
  }
  if (open) {
    close("boundary");
    state.lastBoundaryClosed = true;
  } else state.lastBoundaryClosed = false;
  return groups;
}
function parseAnimations(tokens, columns, slideIndex) {
  const state = { order: 0, problems: [], lastBoundaryClosed: false };
  const groups = [];
  columns.forEach((column, index) => groups.push(...scanAnimationColumn(column, slideIndex, index + 1, state)));
  walkTokens(tokens, (token, parents) => {
    if (!parents.length) return;
    const directive = parseAnimationDirective(token);
    if (directive)
      state.problems.push({
        raw: directive.raw,
        message: "Animationsdirektiven dürfen nicht verschachtelt oder innerhalb eines strukturierten Markdown-Blocks stehen. Setze die Direktive vor den vollständigen Block."
      });
  });
  return { groups, problems: state.problems };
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
function videoDirective(token) {
  if (token.type !== "paragraph") return null;
  const match = String(token.raw || "").trim().match(/^@\[video\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
  if (!match) return null;
  return { kind: "video", path: match[1], title: match[2] ?? "", token };
}
function youtubeDirective(token) {
  if (token.type !== "paragraph") return null;
  const match = String(token.raw || "").trim().match(/^@\[youtube\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
  if (!match) return null;
  return { kind: "youtube", path: match[1], title: match[2] ?? "", token };
}
export function parseYouTubeUrl(value) {
  let url;
  try { url = new URL(String(value)); } catch { return { error: "Die YouTube-URL ist syntaktisch ungültig." }; }
  if (url.protocol !== "https:") return { error: "YouTube-URLs müssen HTTPS verwenden." };
  if (url.username || url.password) return { error: "YouTube-URLs dürfen keine Zugangsdaten enthalten." };
  if (url.port) return { error: "YouTube-URLs dürfen keinen Port enthalten." };
  const host = url.hostname.toLowerCase();
  if (!YOUTUBE_INPUT_HOSTS.has(host)) return { error: `YouTube-Host "${host}" wird nicht unterstützt.` };
  const parts = url.pathname.split("/").filter(Boolean);
  let videoId = "";
  if (host === "youtu.be") {
    if (parts.length === 1) videoId = parts[0];
  } else if (url.pathname === "/watch") {
    videoId = url.searchParams.get("v") || "";
  } else if (parts.length === 2 && ["shorts", "embed"].includes(parts[0])) {
    videoId = parts[1];
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId))
    return { error: "Die URL enthält keine gültige einzelne YouTube-Video-ID; Playlists, Kanäle und Suchseiten sind nicht erlaubt." };
  const timeParameters = ["t", "start", "end", "time_continue"].filter(key => url.searchParams.has(key));
  return {
    error: null, videoId, host,
    canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    timeParameters
  };
}
export function parseExternalMediaUrl(value, extensions) {
  let url;
  try { url = new URL(String(value)); } catch { return { error: "Die externe URL ist syntaktisch ungültig." }; }
  if (url.protocol !== "https:") return { error: "Externe Medien müssen HTTPS verwenden." };
  if (url.username || url.password) return { error: "Externe Medien-URLs dürfen keine Zugangsdaten enthalten." };
  if (url.port) return { error: "Externe Medien-URLs dürfen keinen Port enthalten." };
  const host = url.hostname.toLowerCase();
  const extension = path.posix.extname(url.pathname).toLowerCase();
  if (!extensions.includes(extension))
    return { error: `URL-Pfad hat kein erlaubtes Format. Erlaubt: ${extensions.join(", ")}.` };
  return { error: null, url: url.href, host, extension };
}
function imageCandidates(token) {
  if (token.type !== "paragraph") return [];
  return (token.tokens || []).filter(child => child.type === "image").map(image => ({
    kind: "image", path: image.href, title: image.title || "", alt: image.text || "", token, image,
    extraInline: (token.tokens || []).some(child =>
      child !== image && String(child.raw ?? child.text ?? "").trim().length > 0
    )
  }));
}
function isInvisibleMediaToken(token) {
  if (token.type === "space") return true;
  if (token.type !== "html") return false;
  return /^(?:\s*<!--[\s\S]*?-->\s*)+$/.test(String(token.raw || ""));
}
function isCitationOnly(token) {
  return token.type === "paragraph" &&
    /^(?:\s*\[@[a-z0-9-]+(?:\s*;\s*@[a-z0-9-]+)*\]\s*)+$/i.test(String(token.raw || "").trim());
}
export function parseMediaContent(raw) {
  const content = parseSlideContent(raw);
  const videos = content.tokens.map(videoDirective).filter(Boolean);
  const youtube = content.tokens.map(youtubeDirective).filter(Boolean);
  const images = content.tokens.flatMap(imageCandidates);
  const candidates = [...images, ...videos, ...youtube];
  const primary = candidates.length === 1 ? candidates[0] : null;
  const extraVisible = content.tokens.filter(token =>
    token.type !== "heading" &&
    !isInvisibleMediaToken(token) &&
    !isCitationOnly(token) &&
    !candidates.some(candidate => candidate.token === token)
  );
  return { ...content, videos, youtube, images, candidates, primary, extraVisible };
}
export function parseSlideContent(raw, slideIndex = 1) {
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
  const animationData = parseAnimations(tokens, columns, slideIndex);
  return {
    markdown,
    notes: extractNotes(raw),
    tokens,
    columns,
    markerCount: columns.length - 1,
    callouts,
    animations: animationData.groups,
    animationProblems: animationData.problems,
    manualFragments: /\[fragment\]|class\s*=\s*["'][^"']*\bfragment\b/i.test(markdown)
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
function localPathProblem(value) {
  if (typeof value !== "string" || !value.trim()) return "Pfad fehlt.";
  if (/^(?:https?:)?\/\//i.test(value) || /^data:/i.test(value))
    return "Nur lokale Dateien sind erlaubt; externe URLs und data:-URLs werden nicht unterstützt.";
  if (path.isAbsolute(value) || /^[a-z]:[\\/]/i.test(value) || value.startsWith("/"))
    return "Der Pfad muss relativ zum Präsentationsordner sein.";
  if (value.includes("\\")) return "Verwende im Medienpfad Vorwärtsschrägstriche (/).";
  let decoded;
  try { decoded = decodeURI(value); } catch { return "Der Pfad enthält eine ungültige URL-Kodierung."; }
  if (decoded.split("/").includes("..")) return "Der Pfad darf den Präsentationsordner nicht mit .. verlassen.";
  return null;
}
async function hasExactCase(base, relative) {
  let current = base;
  for (const part of decodeURI(relative).split("/").filter(Boolean)) {
    const entries = await fs.readdir(current);
    if (!entries.includes(part)) return false;
    current = path.join(current, part);
  }
  return true;
}
export async function validateLocalMediaPath(dir, value, extensions) {
  const problem = localPathProblem(value);
  if (problem) return { error: problem, file: null, size: 0 };
  const relative = decodeURI(value);
  const file = path.resolve(dir, relative);
  const base = path.resolve(dir) + path.sep;
  if (!file.startsWith(base)) return { error: "Der Pfad liegt ausserhalb des Präsentationsordners.", file: null, size: 0 };
  const extension = path.extname(file).toLowerCase();
  if (!extensions.includes(extension))
    return { error: `Dateiformat "${extension || "(ohne Endung)"}" ist nicht erlaubt. Erlaubt: ${extensions.join(", ")}.`, file, size: 0 };
  try {
    if (!await hasExactCase(dir, relative))
      return { error: "Gross-/Kleinschreibung des Pfads stimmt nicht exakt mit der Datei überein.", file, size: 0 };
    const stat = await fs.stat(file);
    if (!stat.isFile()) return { error: "Der Pfad verweist nicht auf eine Datei.", file, size: 0 };
    return { error: null, file, size: stat.size };
  } catch (error) {
    if (error.code === "ENOENT") return { error: "Datei wurde nicht gefunden.", file, size: 0 };
    return { error: error.message, file, size: 0 };
  }
}
export function exceedsSizeWarning(bytes, limit = MEDIA_FILE_WARNING_BYTES) {
  return Number(bytes) > limit;
}
function normalizeAllowedHost(value) {
  if (typeof value !== "string" || !value.trim()) return { error: "Hosteinträge müssen nicht leere Strings sein." };
  const raw = value.trim().toLowerCase();
  if (/[:/\\*?#@]/.test(raw)) return { error: `"${value}" darf nur einen exakten Hostnamen ohne Protokoll, Pfad, Port oder Wildcard enthalten.` };
  const host = domainToASCII(raw);
  if (!host) return { error: `"${value}" ist kein gültiger Hostname.` };
  if (net.isIP(host) || host === "localhost" || !host.includes(".") || host.endsWith(".local"))
    return { error: `"${value}" ist ein lokaler, privater oder IP-basierter Host und in Phase 4 nicht erlaubt.` };
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host))
    return { error: `"${value}" ist kein gültiger Hostname.` };
  return { error: null, host };
}
export async function validate(dir) {
  const errors = [], warnings = [];
  let data;
  try { data = await loadPresentation(dir); } catch (e) { return { errors: [e.message], warnings, data: null }; }
  const { config: c, configFile, sources, rawConfig } = data;
  for (const field of ["title", "learningField", "topic", "status"])
    if (!c[field]) errors.push(`${configFile}: Feld "${field}" fehlt. Ergänzen Sie "${field}: …".`);
  if (c.status && !STATUSES.includes(c.status)) errors.push(`${configFile}: Unbekannter Status "${c.status}". Erlaubt: ${STATUSES.join(", ")}.`);
  if (!Number.isInteger(c.animations?.durationMs) || c.animations.durationMs < 100 || c.animations.durationMs > 1000)
    errors.push(`${configFile}: animations.durationMs muss eine ganze Millisekundenzahl von 100 bis 1000 sein. Verwende zum Beispiel 350.`);
  const rawExternal = rawConfig?.externalMedia;
  if (rawExternal !== undefined && (!rawExternal || typeof rawExternal !== "object" || Array.isArray(rawExternal)))
    errors.push(`${configFile}: externalMedia muss ein YAML-Objekt sein.`);
  const external = c.externalMedia || {};
  for (const property of Object.keys(rawExternal && typeof rawExternal === "object" && !Array.isArray(rawExternal) ? rawExternal : {}))
    if (!EXTERNAL_MEDIA_PROPERTIES.includes(property))
      errors.push(`${configFile}: Unbekannte externalMedia-Eigenschaft "${property}". Erlaubt sind enabled, privacyMode und allowedHosts.`);
  if (typeof external.enabled !== "boolean")
    errors.push(`${configFile}: externalMedia.enabled muss true oder false sein.`);
  if (external.privacyMode !== "click-to-load")
    errors.push(`${configFile}: externalMedia.privacyMode muss "click-to-load" sein.`);
  if (!Array.isArray(external.allowedHosts))
    errors.push(`${configFile}: externalMedia.allowedHosts muss eine YAML-Liste von Hostnamen sein.`);
  const allowedHosts = new Set();
  if (Array.isArray(external.allowedHosts)) {
    for (const value of external.allowedHosts) {
      const checked = normalizeAllowedHost(value);
      if (checked.error) errors.push(`${configFile}: externalMedia.allowedHosts: ${checked.error}`);
      else if (allowedHosts.has(checked.host)) warnings.push(`${configFile}: Host "${checked.host}" ist in externalMedia.allowedHosts doppelt aufgeführt.`);
      else allowedHosts.add(checked.host);
    }
  }
  const externalDependencies = [];
  const slides = parseSlides(data.markdown);
  if (!slides.some(s => s.meta.type === "title")) errors.push(`${path.join(dir, "slides.md")}: Mindestens eine Folie braucht "type: title".`);
  for (const s of slides) {
    if (s.metadataCount > 1) errors.push(`slides.md, Folie ${s.index}: Mehrere slide-Metadatenblöcke gefunden.`);
    if (s.metadataError) errors.push(`slides.md, Folie ${s.index}: Ungültige Metadaten: ${s.metadataError}`);
    if (!TYPES.includes(s.meta.type)) errors.push(`slides.md, Folie ${s.index}: Unbekannter type "${s.meta.type}".`);
    if (!CATEGORIES.includes(s.meta.category)) errors.push(`slides.md, Folie ${s.index}: Unbekannte category "${s.meta.category}".`);
    if (!LAYOUTS.includes(s.meta.layout)) errors.push(`Fehler in Folie ${s.index}: layout "${s.meta.layout}" ist unbekannt. Verwende "top", "center", "columns" oder "media".`);
    if (!["auto", "off"].includes(s.meta.fit)) errors.push(`slides.md, Folie ${s.index}: fit muss "auto" oder "off" sein.`);
    const structure = parseSlideContent(s.raw, s.index);
    s.content = structure;
    for (const token of structure.tokens) {
      if (token.type !== "paragraph") continue;
      const directiveName = String(token.raw || "").trim().match(/^@\[(?<name>[a-z][a-z0-9-]*)\]/i)?.groups?.name?.toLowerCase();
      if (!directiveName) continue;
      if (!["video", "youtube"].includes(directiveName))
        errors.push(`Fehler in Folie ${s.index}: Externe Mediendirektive "@[${directiveName}]" ist unbekannt. Erlaubt sind nur @[youtube] und @[video].`);
      else if (!videoDirective(token) && !youtubeDirective(token))
        errors.push(`Fehler in Folie ${s.index}: Die Mediendirektive "@[${directiveName}]" ist syntaktisch ungültig. Verwende sie allein in einem Absatz mit URL und zugänglichem Titel in Anführungszeichen.`);
    }
    const usesColumns = s.meta.layout === "columns";
    const usesMedia = s.meta.layout === "media";
    const media = parseMediaContent(s.raw);
    s.media = media;
    for (const problem of structure.animationProblems)
      errors.push(`Fehler in Folie ${s.index}: ${problem.message} Direktive: ${problem.raw}`);
    for (const group of structure.animations) {
      const properties = group.directive.properties;
      const unknown = Object.keys(properties).filter(property => !ANIMATION_PROPERTIES.includes(property));
      if (unknown.length)
        errors.push(`Fehler in Folie ${s.index}: Unbekannte Animationseigenschaft "${unknown.join(", ")}" in ${group.directive.raw}. Erlaubt sind effect, trigger und color; delay und duration werden nicht unterstützt.`);
      if (!group.effect)
        errors.push(`Fehler in Folie ${s.index}: Animationseigenschaft "effect" fehlt in ${group.directive.raw}. Ergänze zum Beispiel "effect: appear".`);
      else if (!ANIMATION_EFFECTS.includes(group.effect))
        errors.push(`Fehler in Folie ${s.index}: effect "${group.effect}" ist unbekannt. Verwende ${ANIMATION_EFFECTS.join(", ")}.`);
      if (!ANIMATION_TRIGGERS.includes(group.trigger))
        errors.push(`Fehler in Folie ${s.index}: trigger "${group.trigger}" ist unbekannt. Verwende ${ANIMATION_TRIGGERS.join(", ")}.`);
      if (properties.color !== undefined && group.effect !== "highlight")
        errors.push(`Fehler in Folie ${s.index}: color ist nur bei effect "highlight" erlaubt. Entferne color oder ändere den Effekt.`);
      if (group.effect === "highlight" && !ANIMATION_COLORS.includes(group.color))
        errors.push(`Fehler in Folie ${s.index}: Highlight-Farbe "${group.color}" ist ungültig. Verwende ${ANIMATION_COLORS.join(", ")}.`);
      if (group.trigger === "after-previous" && group.order === 1)
        errors.push(`Fehler in Folie ${s.index}: trigger "after-previous" besitzt keine vorhergehende Animationsgruppe. Verwende für die erste Gruppe "immediate" oder "click".`);
      if (group.trigger === "immediate" && group.effect === "disappear")
        warnings.push(`Warnung in Folie ${s.index}: disappear mit trigger "immediate" kann so schnell verschwinden, dass der Inhalt kaum wahrnehmbar ist.`);
      const targets = meaningfulAnimationTokens(group.tokens);
      if (targets.some(token => token.type === "heading"))
        errors.push(`Fehler in Folie ${s.index}: Folientitel und Überschriften können nicht animiert werden. Setze die Animationsdirektive hinter die Überschrift.`);
      if (targets.some(token => token.type === "code"))
        errors.push(`Fehler in Folie ${s.index}: Animationsgruppe ${group.id} enthält einen nicht unterstützten Codeblock. Animieren Sie stattdessen einen vollständigen Absatz, eine Liste, eine Tabelle, ein Bild oder eine Hinweisbox.`);
      if (targets.some(token => token.type === "html" && !/^(?:\s*<!--[\s\S]*?-->\s*)+$/.test(String(token.raw || ""))))
        errors.push(`Fehler in Folie ${s.index}: Animationsgruppe ${group.id} enthält eigenes Roh-HTML. Bestehendes HTML bleibt unverändert; setzen Sie die Animation um einen normalen Markdown-Block.`);
    }
    if (structure.animations.length > 8)
      warnings.push(`Warnung in Folie ${s.index}: ${structure.animations.length} Animationsschritte sind didaktisch schwer überschaubar. Prüfe, ob sich die Folie aufteilen lässt.`);
    if (structure.animations.length && structure.manualFragments)
      warnings.push(`Warnung in Folie ${s.index}: Manuelle reveal.js-Fragmente und Markdown-Animationen werden kombiniert. Die Kombination bleibt erhalten, wird für neue Inhalte aber nicht empfohlen.`);
    if (usesMedia && structure.animations.length)
      errors.push(`Fehler in Folie ${s.index}: Animationen einer Medienkomponente sind in Phase 3 nicht unterstützt. Entferne die Animationsdirektive; Browser-Vollbild, Video und VTT bleiben unverändert verfügbar.`);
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
    if (!usesMedia) {
      if (media.videos.length || media.youtube.length)
        errors.push(`Fehler in Folie ${s.index}: Video- und YouTube-Direktiven sind nur mit "layout: media" erlaubt.`);
      for (const property of MEDIA_META_FIELDS)
        if (s.meta[property] !== undefined)
          errors.push(`Fehler in Folie ${s.index}: "${property}" ist nur mit "layout: media" erlaubt.`);
    } else {
      if (media.candidates.length !== 1)
        errors.push(`Fehler in Folie ${s.index}: layout "media" benötigt exakt ein primäres Medium; gefunden: ${media.candidates.length}. Verwende genau ein Bild, Video oder eine YouTube-Direktive.`);
      const headingCount = media.tokens.filter(token => token.type === "heading").length;
      if (headingCount > 1) errors.push(`Fehler in Folie ${s.index}: Eine Medienfolie darf höchstens eine Überschrift enthalten.`);
      if (media.extraVisible.length) errors.push(`Fehler in Folie ${s.index}: Eine Medienfolie darf neben Überschrift, Medium, Kurzbeschriftung und Quelle keinen weiteren sichtbaren Inhalt enthalten.`);
      if (media.images.some(image => image.extraInline))
        errors.push(`Fehler in Folie ${s.index}: Das primäre Bild muss allein in seinem Markdown-Absatz stehen; verschiebe zusätzlichen Text in mediaCaption oder auf eine eigene Folie.`);
      if (s.meta.mediaFit !== undefined && !["contain", "cover"].includes(s.meta.mediaFit))
        errors.push(`Fehler in Folie ${s.index}: mediaFit muss "contain" oder "cover" sein.`);
      for (const property of ["mediaWidth", "mediaHeight"])
        if (s.meta[property] !== undefined && (!Number.isFinite(Number(s.meta[property])) || Number(s.meta[property]) < 10 || Number(s.meta[property]) > 100))
          errors.push(`Fehler in Folie ${s.index}: ${property} muss eine Zahl von 10 bis 100 sein.`);
      if (s.meta.mediaStage !== undefined && !["content", "slide"].includes(s.meta.mediaStage))
        errors.push(`Fehler in Folie ${s.index}: mediaStage muss "content" oder "slide" sein.`);
      if (s.meta.mediaBackground !== undefined && !["black", "transparent", "theme"].includes(s.meta.mediaBackground))
        errors.push(`Fehler in Folie ${s.index}: mediaBackground muss "black", "transparent" oder "theme" sein.`);
      for (const property of ["browserFullscreen", "videoControls"])
        if (s.meta[property] !== undefined && typeof s.meta[property] !== "boolean")
          errors.push(`Fehler in Folie ${s.index}: ${property} muss true oder false sein.`);
      if (s.meta.mediaCaption !== undefined && typeof s.meta.mediaCaption !== "string")
        errors.push(`Fehler in Folie ${s.index}: mediaCaption muss Text sein.`);

      const primary = media.primary;
      if (primary?.kind === "image" && !primary.alt.trim())
        errors.push(`Fehler in Folie ${s.index}: Das primäre Bild benötigt einen aussagekräftigen Alt-Text.`);
      if (["video", "youtube"].includes(primary?.kind) && !primary.title.trim())
        errors.push(`Fehler in Folie ${s.index}: Die ${primary.kind === "youtube" ? "YouTube-" : "Video-"}Direktive benötigt einen zugänglichen Titel in Anführungszeichen.`);

      const looksExternal = primary && /^(?:https?:)?\/\//i.test(primary.path);
      let externalInfo = null;
      if (primary?.kind === "youtube") {
        externalInfo = parseYouTubeUrl(primary.path);
        if (externalInfo.error) errors.push(`Fehler in Folie ${s.index}: YouTube-URL "${primary.path}": ${externalInfo.error}`);
        else {
          primary.youtube = externalInfo;
          if (externalInfo.timeParameters.length)
            warnings.push(`Warnung in Folie ${s.index}: Zeitparameter (${externalInfo.timeParameters.join(", ")}) in der YouTube-URL werden nicht übernommen. Verwende youtubeStart und youtubeEnd.`);
        }
      } else if (looksExternal) {
        externalInfo = parseExternalMediaUrl(primary.path, primary.kind === "image" ? IMAGE_EXTENSIONS : VIDEO_EXTENSIONS);
        if (externalInfo.error) errors.push(`Fehler in Folie ${s.index}: Externes Medium "${primary.path}": ${externalInfo.error}`);
        else if (!allowedHosts.has(externalInfo.host))
          errors.push(`Fehler in Folie ${s.index}: Der externe Medienhost "${externalInfo.host}" ist nicht in presentation.yml unter externalMedia.allowedHosts freigegeben.`);
        else primary.external = externalInfo;
      }
      const isExternal = primary?.kind === "youtube" || looksExternal;
      if (isExternal && external.enabled !== true)
        errors.push(`Fehler in Folie ${s.index}: Externe Medien sind deaktiviert. Setze externalMedia.enabled in presentation.yml ausdrücklich auf true.`);
      if (isExternal && externalInfo && !externalInfo.error) {
        const provider = primary.kind === "youtube" ? "YouTube" : externalInfo.host;
        const url = primary.kind === "youtube" ? externalInfo.canonicalUrl : externalInfo.url;
        externalDependencies.push({ slide: s.index, kind: primary.kind, provider, url });
        warnings.push(`Warnung in Folie ${s.index}: Externes Medium von ${provider} benötigt nach der Aktivierung Internet: ${url}`);
        if (primary.kind !== "youtube")
          warnings.push(`Warnung in Folie ${s.index}: Direkte externe Medien können vom Anbieter verändert oder entfernt werden.`);
        if (primary.kind === "image" && !/<!--\s*image-source:\s*[a-z0-9-]+\s*-->/i.test(s.raw))
          warnings.push(`Warnung in Folie ${s.index}: Externes Bild "${url}" hat keine image-source; die Medien-URL ersetzt keine Quellenangabe.`);
      }
      if (primary && !isExternal) {
        const checked = await validateLocalMediaPath(dir, primary.path, primary.kind === "image" ? IMAGE_EXTENSIONS : VIDEO_EXTENSIONS);
        if (checked.error) errors.push(`Fehler in Folie ${s.index}: Medienpfad "${primary.path}": ${checked.error}`);
        else if (exceedsSizeWarning(checked.size))
          warnings.push(`Warnung in Folie ${s.index}: Medium "${primary.path}" ist ${(checked.size / 1024 / 1024).toFixed(1)} MB gross (Empfehlung: höchstens 25 MB). Komprimiere die Datei für Moodle.`);
      }
      if (primary?.kind === "image") {
        if (s.meta.videoControls !== undefined) warnings.push(`Warnung in Folie ${s.index}: videoControls hat bei einem Bild keine Wirkung.`);
        for (const property of ["videoPoster", "videoCaptions", "mediaPoster", "youtubeStart", "youtubeEnd"])
          if (s.meta[property] !== undefined) errors.push(`Fehler in Folie ${s.index}: ${property} ist für dieses Bild nicht erlaubt.`);
      }
      if (primary?.kind === "video") {
        if (s.meta.videoControls === false) warnings.push(`Warnung in Folie ${s.index}: videoControls ist false. Das Video kann dadurch schwer bedienbar sein.`);
        if (!s.meta.videoCaptions) warnings.push(`Warnung in Folie ${s.index}: Das Video hat keine videoCaptions. Ergänze nach Möglichkeit eine lokale VTT-Datei.`);
        if (s.meta.videoPoster !== undefined) {
          const poster = await validateLocalMediaPath(dir, s.meta.videoPoster, IMAGE_EXTENSIONS);
          if (poster.error) errors.push(`Fehler in Folie ${s.index}: videoPoster "${s.meta.videoPoster}": ${poster.error}`);
        }
        if (s.meta.videoCaptions !== undefined) {
          const captions = await validateLocalMediaPath(dir, s.meta.videoCaptions, [".vtt"]);
          if (captions.error) errors.push(`Fehler in Folie ${s.index}: videoCaptions "${s.meta.videoCaptions}": ${captions.error}`);
        }
        for (const property of ["mediaPoster", "youtubeStart", "youtubeEnd"])
          if (s.meta[property] !== undefined) errors.push(`Fehler in Folie ${s.index}: ${property} ist nur bei YouTube erlaubt.`);
      }
      if (primary?.kind === "youtube") {
        for (const property of ["videoPoster", "videoCaptions", "videoControls"])
          if (s.meta[property] !== undefined) errors.push(`Fehler in Folie ${s.index}: ${property} gilt nicht für YouTube; verwende für das lokale Vorschaubild mediaPoster.`);
        for (const property of ["youtubeStart", "youtubeEnd"]) {
          const value = s.meta[property];
          if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > YOUTUBE_MAX_SECONDS))
            errors.push(`Fehler in Folie ${s.index}: ${property} muss eine ganze Sekundenzahl von 0 bis ${YOUTUBE_MAX_SECONDS} sein.`);
        }
        if (Number.isInteger(s.meta.youtubeStart) && Number.isInteger(s.meta.youtubeEnd) && s.meta.youtubeEnd <= s.meta.youtubeStart)
          errors.push(`Fehler in Folie ${s.index}: youtubeEnd muss grösser als youtubeStart sein.`);
        if (s.meta.mediaPoster !== undefined) {
          const poster = await validateLocalMediaPath(dir, s.meta.mediaPoster, IMAGE_EXTENSIONS);
          if (poster.error) errors.push(`Fehler in Folie ${s.index}: mediaPoster "${s.meta.mediaPoster}": ${poster.error}`);
        } else warnings.push(`Warnung in Folie ${s.index}: YouTube hat kein lokales mediaPoster; der neutrale lokale Platzhalter wird verwendet.`);
      }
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
      let tail = s.raw.slice(m.index + m[0].length, m.index + m[0].length + 150);
      const imageSize = parseImageSizeAttributes(tail);
      if (imageSize) tail = tail.slice(imageSize.raw.length);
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
  return { errors, warnings, data: { ...data, slides, refs, externalDependencies } };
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
function parseImageSizeAttributes(value) {
  const match = String(value || "").match(/^\{((?:(?:width|height)=\d+)(?:\s+(?:width|height)=\d+)*)\}/i);
  if (!match) return null;
  const entries = [...match[1].matchAll(/(width|height)=(\d+)/gi)];
  const attributes = {};
  for (const [, name, rawValue] of entries) {
    const key = name.toLowerCase();
    const number = Number(rawValue);
    if (attributes[key] !== undefined || number < 1 || number > 4000) return null;
    attributes[key] = number;
  }
  return { raw: match[0], attributes };
}
function attachImageSizeAttributes(tokens) {
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if (token.type === "image" && next?.type === "text") {
      const parsed = parseImageSizeAttributes(next.raw ?? next.text);
      if (parsed) {
        token.imageSize = parsed.attributes;
        next.raw = String(next.raw ?? "").slice(parsed.raw.length);
        next.text = String(next.text ?? "").slice(parsed.raw.length);
        if (!next.raw && !next.text) tokens.splice(index + 1, 1);
      }
    }
    if (token.tokens) attachImageSizeAttributes(token.tokens);
    if (token.items) for (const item of token.items) if (item.tokens) attachImageSizeAttributes(item.tokens);
  }
  return tokens;
}
const markdownRenderer = new marked.Renderer();
markdownRenderer.image = token => {
  const title = token.title ? ` title="${escapeAttr(token.title)}"` : "";
  const width = token.imageSize?.width ? ` width="${token.imageSize.width}"` : "";
  const height = token.imageSize?.height ? ` height="${token.imageSize.height}"` : "";
  const styles = [
    token.imageSize?.width ? `width:${token.imageSize.width}px` : "",
    token.imageSize?.height ? `height:${token.imageSize.height}px` : ""
  ].filter(Boolean);
  const style = styles.length ? ` style="${styles.join(";")}"` : "";
  return `<img src="${escapeAttr(token.href)}" alt="${escapeAttr(token.text)}"${title}${width}${height}${style}>`;
};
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
      const bodyHtml = marked.parser(attachImageSizeAttributes(bodyTokens), { gfm: true, renderer: markdownRenderer });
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
  return marked.parser(attachImageSizeAttributes(transformCallouts(tokens)), { gfm: true, renderer: markdownRenderer });
}
function animationAttributes(group, sequence) {
  sequence.order += 1;
  const effect = group.directive.properties.effect || "appear";
  const trigger = group.directive.properties.trigger || "click";
  const color = group.directive.properties.color || "accent";
  const classes = ["animation-group", `animation-effect-${effect}`, `animation-trigger-${trigger}`];
  let fragment = "";
  if (trigger === "click") {
    classes.push("fragment");
    fragment = ` data-fragment-index="${sequence.click}"`;
    sequence.click += 1;
  }
  const initiallyHidden = effect === "appear" ? ' aria-hidden="true" inert' : "";
  return `class="${classes.join(" ")}" data-animation-id="animation-${sequence.slide}-${sequence.order}" data-animation-order="${sequence.order}" data-animation-effect="${escapeAttr(effect)}" data-animation-trigger="${escapeAttr(trigger)}" data-animation-color="${escapeAttr(color)}" data-animation-state="initial"${fragment}${initiallyHidden}`;
}
function animationNodes(tokens) {
  const nodes = [];
  let open = null;
  let plain = [];
  const flushPlain = () => {
    if (plain.length) nodes.push({ type: "plain", tokens: plain });
    plain = [];
  };
  const close = () => {
    if (!open) return;
    nodes.push({ type: "animation", directive: open.directive, tokens: open.tokens });
    open = null;
  };
  for (const token of tokens) {
    const directive = parseAnimationDirective(token);
    if (directive?.kind === "start") {
      close();
      flushPlain();
      open = { directive, tokens: [] };
    } else if (directive?.kind === "end") {
      close();
    } else if (animationLikeToken(token)) {
      // Ungültige Direktiven werden vor dem Build durch die Validierung abgefangen.
    } else if (open) open.tokens.push(token);
    else plain.push(token);
  }
  close();
  flushPlain();
  return nodes;
}
function listPiece(node) {
  const contentTokens = node.tokens.filter(token => token.type !== "space");
  if (contentTokens.length !== 1 || contentTokens[0].type !== "list") return null;
  const list = contentTokens[0];
  if (node.type === "animation" && list.items.length !== 1) return null;
  return {
    ordered: list.ordered,
    start: list.start,
    node,
    items: list.items
  };
}
function renderListPieces(pieces, sequence) {
  const ordered = pieces[0].ordered;
  const tag = ordered ? "ol" : "ul";
  const start = ordered && Number(pieces[0].start) > 1 ? ` start="${Number(pieces[0].start)}"` : "";
  const items = pieces.map(piece => {
    const attributes = piece.node.type === "animation" ? animationAttributes(piece.node, sequence) : "";
    return piece.items.map(item => {
      const checkbox = item.task
        ? `<input type="checkbox" disabled${item.checked ? " checked" : ""}> `
        : "";
      return `<li${attributes ? ` ${attributes}` : ""}>${checkbox}${renderTokenGroup(item.tokens)}</li>`;
    }).join("");
  }).join("");
  return `<${tag}${start}>${items}</${tag}>`;
}
function renderAnimatedTokenGroup(tokens, sequence) {
  const nodes = animationNodes(tokens);
  let html = "";
  for (let index = 0; index < nodes.length;) {
    const firstPiece = listPiece(nodes[index]);
    if (firstPiece) {
      const pieces = [firstPiece];
      let cursor = index + 1;
      while (cursor < nodes.length) {
        const piece = listPiece(nodes[cursor]);
        if (!piece || piece.ordered !== firstPiece.ordered) break;
        pieces.push(piece);
        cursor += 1;
      }
      html += renderListPieces(pieces, sequence);
      index = cursor;
      continue;
    }
    const node = nodes[index];
    if (node.type === "animation")
      html += `<div ${animationAttributes(node, sequence)}>${renderTokenGroup(node.tokens)}</div>`;
    else
      html += renderTokenGroup(node.tokens);
    index += 1;
  }
  return html;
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
function renderMedia(text, numbers, sources, config, meta) {
  const imageSourceKeys = [...text.matchAll(/<!--\s*image-source:\s*([a-z0-9-]+)\s*-->/gi)].map(match => match[1].toLowerCase());
  const mediaText = text.replace(/<!--\s*image-source:\s*[a-z0-9-]+\s*-->/gi, "");
  const cleaned = prepareMarkdown(mediaText, numbers, sources, config);
  const tokens = marked.lexer(cleaned, { gfm: true });
  const notes = extractNotes(text);
  const videos = tokens.map(videoDirective).filter(Boolean);
  const youtube = tokens.map(youtubeDirective).filter(Boolean);
  const images = tokens.flatMap(imageCandidates);
  const primary = [...images, ...videos, ...youtube][0];
  const heading = tokens.find(token => token.type === "heading" && token.depth <= 3);
  const stage = meta.mediaStage || "content";
  const fit = meta.mediaFit || "contain";
  const background = meta.mediaBackground || "black";
  const width = Number(meta.mediaWidth ?? 100);
  const height = Number(meta.mediaHeight ?? 100);
  const headingHtml = stage === "content" && heading ? renderTokenGroup([heading]) : "";
  const supporting = tokens.filter(token =>
    token !== heading &&
    token !== primary?.token &&
    !isInvisibleMediaToken(token)
  );
  const attributionHtml = config.sources.showImageAttribution ? imageSourceKeys.map(key => {
    const source = sources[key], number = numbers[key];
    if (!source || !number) return "";
    return `<small class="image-attribution">Quelle: ${escapeHtml(source.shortAuthor || source.author)}, ${escapeHtml(source.year || "o. J.")} <a href="#/quellen-${number}">[${number}]</a></small>`;
  }).join("") : "";
  const supportingBody = `${renderTokenGroup(supporting)}${attributionHtml}`;
  const supportingHtml = supportingBody ? `<div class="media-source">${supportingBody}</div>` : "";
  const captionHtml = meta.mediaCaption
    ? `<div class="media-caption">${marked.parseInline(prepareMarkdown(meta.mediaCaption, numbers, sources, config), { gfm: true })}</div>`
    : "";
  let mediumHtml = `<div class="media-error" role="alert">Medium konnte nicht gerendert werden.</div>`;
  const directExternal = primary && primary.kind !== "youtube" && /^https:\/\//i.test(primary.path);
  if (primary?.kind === "youtube" || directExternal) {
    const youtubeInfo = primary.kind === "youtube" ? parseYouTubeUrl(primary.path) : null;
    const directInfo = directExternal
      ? parseExternalMediaUrl(primary.path, primary.kind === "image" ? IMAGE_EXTENSIONS : VIDEO_EXTENSIONS)
      : null;
    const provider = primary.kind === "youtube" ? "YouTube" : directInfo.host;
    const externalUrl = primary.kind === "youtube" ? youtubeInfo.canonicalUrl : directInfo.url;
    const label = primary.kind === "image" ? primary.alt : primary.title;
    const params = new URLSearchParams({ controls: "1", playsinline: "1" });
    if (Number(meta.youtubeStart) > 0) params.set("start", String(meta.youtubeStart));
    if (meta.youtubeEnd !== undefined) params.set("end", String(meta.youtubeEnd));
    const embedUrl = primary.kind === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${youtubeInfo.videoId}?${params}`
      : "";
    const poster = primary.kind === "youtube" ? meta.mediaPoster : (primary.kind === "video" ? meta.videoPoster : "");
    const posterHtml = poster
      ? `<img class="external-media-poster" src="${escapeAttr(poster)}" alt="Lokales Vorschaubild zu ${escapeAttr(label)}">`
      : `<img class="external-media-placeholder-icon" src="theme/icons/external-media.svg" alt="">`;
    const captions = primary.kind === "video" && meta.videoCaptions ? meta.videoCaptions : "";
    mediumHtml = `<div class="primary-media external-media" data-external-kind="${escapeAttr(primary.kind)}" data-external-url="${escapeAttr(externalUrl)}" data-external-embed-url="${escapeAttr(embedUrl)}" data-external-provider="${escapeAttr(provider)}" data-external-title="${escapeAttr(label)}" data-video-poster="${escapeAttr(poster || "")}" data-video-captions="${escapeAttr(captions)}" data-video-controls="${meta.videoControls === false ? "false" : "true"}" data-external-state="blocked"><div class="external-media-mount"></div><div class="external-media-placeholder">${posterHtml}<div class="external-media-copy"><strong>${escapeHtml(label)}</strong><span>Externes Medium von ${escapeHtml(provider)}. Beim Aktivieren kann eine Verbindung zum Anbieter hergestellt werden.</span><button class="external-media-load" type="button">Externes Medium laden</button><a class="external-media-link" href="${escapeAttr(externalUrl)}" target="_blank" rel="noopener noreferrer">Direkt bei ${escapeHtml(provider)} öffnen</a><span class="external-media-status" role="status" aria-live="polite"></span></div></div></div>`;
  } else if (primary?.kind === "image") {
    const title = primary.title ? ` title="${escapeAttr(primary.title)}"` : "";
    mediumHtml = `<img class="primary-media" src="${escapeAttr(primary.path)}" alt="${escapeAttr(primary.alt)}"${title}>`;
  } else if (primary?.kind === "video") {
    const controls = meta.videoControls === false ? "" : " controls";
    const poster = meta.videoPoster ? ` poster="${escapeAttr(meta.videoPoster)}"` : "";
    const captions = meta.videoCaptions
      ? `<track kind="captions" src="${escapeAttr(meta.videoCaptions)}" srclang="${escapeAttr(config.language || "de-CH")}" label="Untertitel" default>`
      : "";
    mediumHtml = `<video class="primary-media" src="${escapeAttr(primary.path)}" title="${escapeAttr(primary.title)}" aria-label="${escapeAttr(primary.title)}" preload="metadata" playsinline${controls}${poster}>${captions}</video>`;
  }
  const fullscreen = meta.browserFullscreen === true
    ? `<button class="media-fullscreen-button" type="button" aria-label="Medium im Browser-Vollbild anzeigen" title="Browser-Vollbild"><span aria-hidden="true">⛶</span></button><span class="media-fullscreen-status" aria-live="polite"></span>`
    : "";
  const figcaption = captionHtml || supportingHtml ? `<figcaption>${captionHtml}${supportingHtml}</figcaption>` : "";
  const figure = `<figure class="media-stage media-stage-${stage} media-background-${background}" data-media-kind="${primary?.kind || "unknown"}" data-media-fit="${fit}" data-media-stage="${stage}" style="--media-width:${width}%;--media-height:${height}%;--media-fit:${fit}"><div class="media-viewport">${mediumHtml}${fullscreen}</div>${figcaption}</figure>`;
  return { html: `${headingHtml}${figure}`, notes };
}
function renderMarkdown(text, numbers, sources, config, meta, slideIndex) {
  const cleaned = prepareMarkdown(text, numbers, sources, config);
  const tokens = marked.lexer(cleaned, { gfm: true });
  const notes = extractNotes(text);
  if (meta.layout === "media") return renderMedia(text, numbers, sources, config, meta);
  const animationSequence = { slide: slideIndex, order: 0, click: 0 };
  if (meta.layout !== "columns") return { html: renderAnimatedTokenGroup(tokens, animationSequence), notes };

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
    `<div class="slide-column column-type-${types[index] || "mixed"}" data-column-index="${index + 1}">${renderAnimatedTokenGroup(column, animationSequence)}</div>`
  ).join("");
  const grid = `<div class="slide-columns" style="--column-template:${widths.map(width => `${width}fr`).join(" ")};--column-gap:${gap}px;--column-count:${count}">${columnHtml}</div>`;
  return { html: `${headingHtml}${grid}`, notes };
}
function firstSlideHeading(slide) {
  const token = marked.lexer(cleanSlideMarkdown(slide.raw), { gfm: true })
    .find(candidate => candidate.type === "heading" && candidate.depth <= 2);
  if (!token) return null;
  const text = String(token.text || "").replace(/\s+/g, " ").trim();
  return text ? { text, html: marked.parseInline(text, { gfm: true }) } : null;
}
function tableOfContentsHtml(slides) {
  const chapters = [];
  let current = null;
  for (const slide of slides) {
    if (slide.meta.type === "section") {
      const heading = firstSlideHeading(slide);
      const fallback = String(slide.meta.section || "").trim();
      if (!heading && !fallback) { current = null; continue; }
      current = {
        titleHtml: heading?.html || escapeHtml(fallback),
        slideIndex: slide.index,
        titles: [],
        lastTitle: ""
      };
      chapters.push(current);
      continue;
    }
    if (!current || ["title", "table-of-contents"].includes(slide.meta.type)) continue;
    const heading = firstSlideHeading(slide);
    if (!heading) continue;
    const normalized = heading.text.normalize("NFC").toLocaleLowerCase("de-CH");
    if (normalized === current.lastTitle) continue;
    current.titles.push({ html: heading.html, slideIndex: slide.index });
    current.lastTitle = normalized;
  }
  const items = chapters.map(chapter =>
    `<li class="toc-chapter"><a class="toc-chapter-title" href="#/folie-${chapter.slideIndex}">${chapter.titleHtml}</a>${chapter.titles.length
      ? `<ul class="toc-slide-titles">${chapter.titles.map(title => `<li><a href="#/folie-${title.slideIndex}">${title.html}</a></li>`).join("")}</ul>`
      : ""}</li>`
  ).join("");
  return `<nav class="table-of-contents" aria-label="Inhaltsverzeichnis"><ul class="toc-chapters">${items}</ul></nav>`;
}
export function buildHtml(data, builtAt = new Date()) {
  const { config: c, slides, refs, sources } = data;
  const date = new Intl.DateTimeFormat("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" }).format(builtAt).replaceAll("/", ".");
  const sourcePages = c.sources.enabled && c.sources.generateSlides && refs.order.length ? Math.ceil(refs.order.length / 6) : 0;
  const totalSlides = slides.length + sourcePages;
  const sections = slides.map(s => {
    const m = s.meta, titleLike = ["title", "section"].includes(m.type);
    const slideStageMedia = m.layout === "media" && (m.mediaStage || "content") === "slide";
    const rendered = renderMarkdown(s.raw, refs.numbers, sources, c, m, s.index);
    const html = m.type === "table-of-contents" ? `${rendered.html}${tableOfContentsHtml(slides)}` : rendered.html;
    const notes = rendered.notes;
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
    const header = !m.hideHeader && !slideStageMedia ? `<header class="slide-header"><span class="slide-category-icon"><img src="theme/icons/${iconName(m.category)}.svg" alt=""></span><span class="slide-header-copy"><span class="slide-learning-field">${escapeHtml(c.learningField)}</span><span class="slide-section-label">${escapeHtml(m.section || c.topic)}</span></span><span class="slide-category-label">${escapeHtml(categoryLabel)}</span></header>` : "";
    const footer = !m.hideFooter && !slideStageMedia ? `<footer class="slide-footer"><span>Aktualisiert: ${date}</span><span class="slide-counter"></span></footer>` : "";
    const progress = slideStageMedia ? "" : `<div class="slide-progress" aria-hidden="true"><div class="slide-progress-value" style="--slide-progress-value:${(s.index / totalSlides * 100).toFixed(2)}%"></div></div>`;
    const mediaStageClass = m.layout === "media" ? (slideStageMedia ? " media-stage-slide" : " media-stage-content") : "";
    const mediaBackgroundClass = m.layout === "media" ? ` media-background-${m.mediaBackground || "black"}` : "";
    return `<section id="folie-${s.index}" class="slide-type-${m.type} layout-${m.layout}${mediaStageClass}${mediaBackgroundClass} ${(m.classes || []).join(" ")}${!header ? " no-slide-header" : ""}${!footer ? " no-slide-footer" : ""}" data-transition="${escapeAttr(m.transition || c.theme.transition)}" data-slide-number="${s.index}" data-fit="${m.fit}" data-title-size="${titleSize}" data-content-size="${contentSize}" data-min-title-size="${minTitleSize}" data-min-content-size="${minContentSize}" data-manual-title-size="${m.titleSize !== undefined}" data-manual-content-size="${m.contentSize !== undefined}" data-fit-status="pending" data-fit-ready="false">
<div class="slide-shell">${header}<main class="slide-content">${contentHtml}${slideRefs}</main>${footer}${progress}</div>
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
  const animationDuration = c.animations?.durationMs ?? ANIMATION_DEFAULT_DURATION_MS;
  return `<!doctype html><html lang="${escapeAttr(c.language)}" data-fit-ready="false" data-animation-duration="${animationDuration}" style="--animation-duration:${animationDuration}ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(c.title)}</title><link rel="stylesheet" href="reveal/reset.css"><link rel="stylesheet" href="reveal/reveal.css"><link rel="stylesheet" href="reveal/plugin/highlight/monokai.css"><link rel="stylesheet" href="theme/presentation.css"><link rel="stylesheet" href="theme/layouts.css"><link rel="stylesheet" href="theme/print.css" media="print"></head><body><div class="reveal"><div class="slides">${sections.join("\n")}</div></div><script src="reveal/reveal.js"></script><script src="reveal/plugin/notes/notes.js"></script><script src="reveal/plugin/highlight/highlight.js"></script><script src="reveal/plugin/math/math.js"></script><script src="theme/fit.js"></script><script src="theme/media.js"></script><script src="theme/animations.js"></script><script src="theme/reveal.config.js"></script></body></html>`;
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
  await fs.copyFile(path.join(ROOT, "template/media.js"), path.join(out, "theme/media.js"));
  await fs.copyFile(path.join(ROOT, "template/animations.js"), path.join(out, "theme/animations.js"));
  await fs.copyFile(path.join(ROOT, "template/reveal.config.js"), path.join(out, "theme/reveal.config.js"));
}
async function copyReferencedMedia(out, sourceDir, slides) {
  const references = new Set();
  for (const slide of slides) {
    if (slide.meta.layout !== "media" || !slide.media?.primary) continue;
    if (!/^(?:https?:)?\/\//i.test(slide.media.primary.path) && slide.media.primary.kind !== "youtube")
      references.add(slide.media.primary.path);
    if (slide.meta.videoPoster) references.add(slide.meta.videoPoster);
    if (slide.meta.videoCaptions) references.add(slide.meta.videoCaptions);
    if (slide.meta.mediaPoster) references.add(slide.meta.mediaPoster);
  }
  await Promise.all([...references].map(async reference => {
    const relative = decodeURI(reference);
    const source = path.resolve(sourceDir, relative);
    const target = path.resolve(out, relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.copyFile(source, target);
  }));
}
export async function build(dir, options = {}) {
  const result = await validate(dir);
  result.warnings.forEach(w => console.warn(`WARNUNG: ${w}`));
  if (result.errors.length) throw new Error(result.errors.join("\n"));
  const out = options.outOverride || outputPath(dir), builtAt = new Date();
  await fs.rm(out, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); await fs.mkdir(out, { recursive: true });
  await copyRuntime(out, dir);
  await copyReferencedMedia(out, dir, result.data.slides);
  await fs.writeFile(path.join(out, "index.html"), buildHtml(result.data, builtAt));
  await fs.writeFile(path.join(out, "build-info.json"), JSON.stringify({
    presentation: path.relative(ROOT, dir).split(path.sep).join("/"),
    builtAt: builtAt.toISOString(),
    externalDependencies: result.data.externalDependencies
  }, null, 2));
  let renderValidation = null;
  if (options.visualCheck !== false) {
    renderValidation = await validateRenderedOutput(out);
    reportRenderedValidation(renderValidation);
  }
  return { out, data: result.data, renderValidation };
}
