import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".mp4": "video/mp4",
  ".webm": "video/webm", ".vtt": "text/vtt; charset=utf-8", ".woff2": "font/woff2"
};

export async function startServer(root) {
  const server = http.createServer(async (request, response) => {
    const relative = decodeURIComponent(new URL(request.url, "http://localhost").pathname).replace(/^\/+/, "") || "index.html";
    const file = path.resolve(root, relative);
    if (!file.startsWith(path.resolve(root) + path.sep) && file !== path.join(path.resolve(root), "index.html")) {
      response.writeHead(403).end(); return;
    }
    try {
      response.setHeader("Content-Type", MIME[path.extname(file)] || "application/octet-stream");
      response.end(await fs.readFile(file));
    } catch { response.writeHead(404).end("Nicht gefunden"); }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

async function launchBrowser(chromium) {
  const attempts = [
    () => chromium.launch({ headless: true }),
    () => chromium.launch({ headless: true, channel: "msedge" }),
    () => chromium.launch({ headless: true, channel: "chrome" })
  ];
  let last;
  for (const attempt of attempts) {
    try { return await attempt(); } catch (error) { last = error; }
  }
  throw new Error(`Kein Chromium-Browser für die Layoutprüfung verfügbar. Führen Sie "npx playwright install chromium" aus.\n${last?.message || ""}`);
}

export async function validateRenderedOutput(out, options = {}) {
  const { chromium } = await import("playwright");
  const { server, url } = await startServer(out);
  let browser;
  try {
    browser = await launchBrowser(chromium);
    const page = await browser.newPage({ viewport: options.viewport || { width: 1920, height: 1080 } });
    const consoleMessages = [];
    page.on("console", message => {
      if (["warning", "error"].includes(message.type())) consoleMessages.push({ type: message.type(), text: message.text() });
    });
    page.on("pageerror", error => consoleMessages.push({ type: "error", text: error.message }));
    await page.goto(url, { waitUntil: "load" });
    await page.waitForFunction(() => window.Reveal?.isReady?.(), null, { timeout: 15000 });
    await page.waitForFunction(() => document.documentElement.dataset.fitReady === "true", null, { timeout: 15000 });
    await page.waitForTimeout(100);
    await page.evaluate(() => window.PresentationFit?.run());
    await page.waitForFunction(() => document.documentElement.dataset.fitReady === "true", null, { timeout: 15000 });
    const total = await page.evaluate(() => window.Reveal?.getSlides()?.length ?? document.querySelectorAll(".slides > section").length);
    const slides = [];
    for (let index = 0; index < total; index++) {
      await page.evaluate(i => window.Reveal.slide(i), index);
      slides.push(await page.evaluate(targetIndex => {
        const slide = window.Reveal?.getSlides()?.[targetIndex] || document.querySelectorAll(".slides > section")[targetIndex];
        const content = slide?.querySelector(".slide-content");
        const title = content?.querySelector(":scope > h1, :scope > h2, :scope > h3");
        const footer = slide?.querySelector(".slide-footer");
        const controls = document.querySelector(".reveal .controls");
        const contentRect = content?.getBoundingClientRect();
        const footerRect = footer?.getBoundingClientRect();
        const controlsRect = controls?.getBoundingClientRect();
        const mediaStage = slide?.querySelector(".media-stage");
        const mediaViewport = mediaStage?.querySelector(".media-viewport");
        const slideShell = slide?.querySelector(".slide-shell");
        const primaryMedia = mediaStage?.querySelector(".primary-media");
        const mediaButton = mediaStage?.querySelector(".media-fullscreen-button:not([hidden])");
        const mediaRect = mediaStage?.getBoundingClientRect();
        const primaryRect = primaryMedia?.getBoundingClientRect();
        const mediaButtonRect = mediaButton?.getBoundingClientRect();
        const intersects = (a, b) => Boolean(a && b &&
          a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top);
        const animationGroups = Array.from(slide?.querySelectorAll(".animation-group") || []).map(group => {
          const previousState = group.dataset.animationState;
          const previousTransition = group.style.transition;
          group.style.transition = "none";
          group.dataset.animationState = "completed";
          const rect = group.getBoundingClientRect();
          const boundary = (group.closest(".slide-column") || content)?.getBoundingClientRect();
          const growOverflow = group.dataset.animationEffect === "grow" && Boolean(boundary && (
            rect.left < boundary.left - 1 || rect.right > boundary.right + 1 ||
            rect.top < boundary.top - 1 || rect.bottom > boundary.bottom + 1 ||
            intersects(rect, footerRect) || intersects(rect, controlsRect)
          ));
          group.dataset.animationState = previousState;
          group.style.transition = previousTransition;
          return {
            id: group.dataset.animationId,
            order: Number(group.dataset.animationOrder),
            effect: group.dataset.animationEffect,
            trigger: group.dataset.animationTrigger,
            state: previousState,
            fragmentIndex: group.hasAttribute("data-fragment-index") ? Number(group.dataset.fragmentIndex) : null,
            growOverflow,
            width: rect.width,
            height: rect.height
          };
        });
        const commentWalker = document.createTreeWalker(slide, NodeFilter.SHOW_COMMENT);
        let rawAnimationDirective = false;
        while (commentWalker.nextNode()) {
          if (/^\s*animation(?::|\s|$)/i.test(commentWalker.currentNode.data || "")) {
            rawAnimationDirective = true;
            break;
          }
        }
        const columns = Array.from(slide?.querySelectorAll(".slide-column") || []).map(column => {
          const rect = column.getBoundingClientRect();
          const images = Array.from(column.querySelectorAll("img")).map(image => {
            const imageRect = image.getBoundingClientRect();
            return {
              naturalRatio: image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 0,
              renderedRatio: imageRect.height ? imageRect.width / imageRect.height : 0
            };
          });
          return {
            index: Number(column.dataset.columnIndex),
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            scrollWidth: column.scrollWidth,
            scrollHeight: column.scrollHeight,
            overflow: column.scrollHeight > column.clientHeight + 1 || column.scrollWidth > column.clientWidth + 1,
            textAlign: getComputedStyle(column).textAlign,
            images
          };
        });
        return {
        number: Number(slide.dataset.slideNumber),
        slideHeight: slide.getBoundingClientRect().height,
        title: title?.textContent?.trim() || "",
        status: slide.dataset.fitStatus,
        originalContentSize: Number(slide.dataset.originalContentSize),
        effectiveContentSize: Number(slide.dataset.effectiveContentSize),
        originalTitleSize: Number(slide.dataset.originalTitleSize),
        effectiveTitleSize: Number(slide.dataset.effectiveTitleSize),
        manualContentSize: slide.dataset.manualContentSize === "true",
        contentOverflow: content ? content.scrollHeight > content.clientHeight + 1 || content.scrollWidth > content.clientWidth + 1 : false,
        contentHeight: content?.clientHeight || 0,
        contentScrollHeight: content?.scrollHeight || 0,
        columns,
        overflowColumns: columns.filter(column => column.overflow).map(column => column.index),
        columnsStacked: columns.length > 1 && columns.every((column, index) =>
          index === 0 || (Math.abs(column.left - columns[0].left) <= 2 && column.top > columns[index - 1].top)
        ),
        media: mediaStage ? {
          kind: mediaStage.dataset.mediaKind,
          fit: getComputedStyle(primaryMedia).objectFit,
          stage: mediaStage.dataset.mediaStage,
          width: mediaRect?.width || 0,
          height: mediaRect?.height || 0,
          primaryWidth: primaryRect?.width || 0,
          primaryHeight: primaryRect?.height || 0,
          viewportBackground: mediaViewport ? getComputedStyle(mediaViewport).backgroundColor : "",
          slideShellBackground: slideShell ? getComputedStyle(slideShell).backgroundColor : "",
          fullscreenButton: Boolean(mediaButton),
          fullscreenButtonNavigationOverlap: intersects(mediaButtonRect, controlsRect),
          hasPoster: primaryMedia?.tagName === "VIDEO" && Boolean(primaryMedia.getAttribute("poster")),
          captionTracks: primaryMedia?.tagName === "VIDEO" ? primaryMedia.querySelectorAll('track[kind="captions"]').length : 0,
          controls: primaryMedia?.tagName === "VIDEO" ? primaryMedia.controls : null,
          autoplay: primaryMedia?.tagName === "VIDEO" ? primaryMedia.autoplay : null,
          muted: primaryMedia?.tagName === "VIDEO" ? primaryMedia.muted : null
        } : null,
        animations: animationGroups,
        growOverflow: animationGroups.some(group => group.growOverflow),
        rawDirectiveVisible: rawAnimationDirective || Boolean(slide && /<!--\s*column\s*-->|\[!(?:FRAGE|HINWEIS|WARNUNG|FALSCH|RICHTIG)(?:\|[^\]]+)?\]|@(?:\[video\]|\[youtube\])\(/i.test(slide.textContent || "")),
        titleTop: title?.getBoundingClientRect().top || 0,
        footerOverlap: Boolean(contentRect && footerRect && contentRect.bottom > footerRect.top + 1),
        navigationFooterOverlap: Boolean(controlsRect && footerRect &&
          controlsRect.left < footerRect.right && controlsRect.right > footerRect.left &&
          controlsRect.top < footerRect.bottom && controlsRect.bottom > footerRect.top)
      };
      }, index));
    }
    const adjusted = slides.filter(slide => slide.status === "adjusted");
    const overflow = slides.filter(slide => slide.status === "overflow" || slide.contentOverflow || slide.overflowColumns.length || slide.footerOverlap || slide.navigationFooterOverlap || slide.media?.fullscreenButtonNavigationOverlap || slide.growOverflow);
    const rawDirectives = slides.filter(slide => slide.rawDirectiveVisible);
    return { slides, adjusted, overflow, rawDirectives, consoleMessages };
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

export function reportRenderedValidation(result) {
  for (const slide of result.adjusted) {
    const changes = [];
    if (slide.originalContentSize !== slide.effectiveContentSize) changes.push(`Inhaltsschrift ${slide.originalContentSize} → ${slide.effectiveContentSize} px`);
    if (slide.originalTitleSize !== slide.effectiveTitleSize) changes.push(`Titelschrift ${slide.originalTitleSize} → ${slide.effectiveTitleSize} px`);
    console.warn(`WARNUNG: Folie ${slide.number} „${slide.title}“ automatisch angepasst: ${changes.join(", ")}.`);
  }
  if (result.overflow.length) {
    const messages = result.overflow.map(slide => {
      if (slide.growOverflow)
        return `Folie ${slide.number} „${slide.title}“: effect "grow" überschreitet im Endzustand den sicheren Inhaltsbereich oder überdeckt die Navigation. Verschiebe die Gruppe, kürze den Inhalt oder verwende "highlight".`;
      const correction = slide.manualContentSize
        ? `contentSize ist manuell auf ${slide.effectiveContentSize} px gesetzt. Entferne contentSize, verkleinere den Wert bewusst oder teile den Inhalt auf.`
        : "Teile den Inhalt auf oder passe Spaltenbreiten beziehungsweise Fit-Untergrenzen bewusst an.";
      return `Folie ${slide.number} „${slide.title}“ passt nicht in den Inhaltsbereich (${slide.contentScrollHeight}px benötigt, ${slide.contentHeight}px verfügbar${slide.overflowColumns.length ? `; überlaufende Spalten: ${slide.overflowColumns.join(", ")}` : ""}). ${correction}`;
    });
    throw new Error(`VISUELLE ÜBERLAUFPRÜFUNG FEHLGESCHLAGEN:\n${messages.join("\n")}`);
  }
  if (result.rawDirectives.length)
    throw new Error(`RENDERINGPRÜFUNG FEHLGESCHLAGEN:\n${result.rawDirectives.map(slide => `Folie ${slide.number} zeigt eine unverarbeitete Spalten- oder Hinweisboxdirektive.`).join("\n")}`);
  const browserErrors = result.consoleMessages.filter(message => message.type === "error");
  if (browserErrors.length)
    throw new Error(`BROWSERPRÜFUNG FEHLGESCHLAGEN:\n${browserErrors.map(message => message.text).join("\n")}`);
}
