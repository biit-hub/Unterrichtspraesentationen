(() => {
  const TOLERANCE = 1;
  const DEFAULTS = {
    title: 46,
    content: 32,
    minTitle: 34,
    minContent: 24,
    codeContent: 26,
    codeMin: 20,
    sourceContent: 21,
    sourceMin: 16
  };
  let running = false;
  let pending = false;

  const px = value => `${value}px`;
  const overflows = element =>
    element.scrollHeight > element.clientHeight + TOLERANCE ||
    element.scrollWidth > element.clientWidth + TOLERANCE;

  function titleOf(slide) {
    return slide.querySelector(".slide-content > h1, .slide-content > h2, .slide-content > h3");
  }

  function fitOne(slide) {
    const content = slide.querySelector(".slide-content");
    const title = titleOf(slide);
    const columns = Array.from(slide.querySelectorAll(".slide-column"));
    if (!content) return null;

    const isCode = slide.classList.contains("slide-type-code");
    const isSources = slide.classList.contains("sources-slide");
    const originalContent = Number(slide.dataset.contentSize || (isSources ? DEFAULTS.sourceContent : isCode ? DEFAULTS.codeContent : DEFAULTS.content));
    const originalTitle = Number(slide.dataset.titleSize || DEFAULTS.title);
    const minContent = Number(slide.dataset.minContentSize || (isSources ? DEFAULTS.sourceMin : isCode ? DEFAULTS.codeMin : DEFAULTS.minContent));
    const minTitle = Number(slide.dataset.minTitleSize || DEFAULTS.minTitle);
    const manualContent = slide.dataset.manualContentSize === "true";
    const manualTitle = slide.dataset.manualTitleSize === "true";
    const fitMode = slide.dataset.fit || "auto";

    slide.style.setProperty("--slide-content-size", px(originalContent));
    slide.style.setProperty("--slide-title-size", px(originalTitle));
    slide.style.setProperty("--fit-density", "1");
    slide.dataset.originalContentSize = String(originalContent);
    slide.dataset.originalTitleSize = String(originalTitle);

    let contentSize = originalContent;
    let titleSize = originalTitle;
    let adjusted = false;

    const overflowState = () => ({
      content: overflows(content),
      title: Boolean(title && title.scrollWidth > title.clientWidth + TOLERANCE),
      columns: columns.map((column, index) => overflows(column) ? index + 1 : null).filter(Boolean)
    });
    const measure = () => {
      const state = overflowState();
      return state.content || state.title || state.columns.length > 0;
    };
    if (fitMode === "auto" && !manualContent) {
      while (measure() && !manualContent && contentSize > minContent) {
        contentSize -= 1;
        slide.style.setProperty("--slide-content-size", px(contentSize));
        adjusted = true;
      }
      while (measure() && !manualTitle && titleSize > minTitle) {
        titleSize -= 1;
        slide.style.setProperty("--slide-title-size", px(titleSize));
        adjusted = true;
      }
      if (measure() && !manualContent) {
        for (const density of [0.96, 0.92, 0.88]) {
          slide.style.setProperty("--fit-density", String(density));
          adjusted = true;
          if (!measure()) break;
        }
      }
    }

    const overflow = measure();
    const finalOverflow = overflowState();
    slide.dataset.effectiveContentSize = String(contentSize);
    slide.dataset.effectiveTitleSize = String(titleSize);
    slide.dataset.overflowColumns = finalOverflow.columns.join(",");
    slide.dataset.fitStatus = overflow ? "overflow" : adjusted ? "adjusted" : "unchanged";
    slide.dataset.fitReady = "true";

    const heading = title?.textContent?.trim() || `Folie ${slide.dataset.slideNumber}`;
    const number = slide.dataset.slideNumber || "?";
    if (overflow) {
      const location = finalOverflow.columns.length
        ? `; betroffen: ${finalOverflow.columns.map(index => `Spalte ${index}`).join(", ")}`
        : "";
      const detail = manualContent
        ? `läuft mit dem manuell gesetzten contentSize von ${contentSize} px über`
        : `passt selbst bei ${contentSize} px nicht in den verfügbaren Inhaltsbereich`;
      console.error(`Fehler: Folie ${number} „${heading}“ ${detail}${location}. Empfehlung: Inhalt auf mehrere Folien aufteilen, Spaltenbreiten anpassen oder die manuelle Schriftgrösse entfernen.`);
    } else if (adjusted) {
      const changes = [];
      if (contentSize !== originalContent) changes.push(`Inhaltsschrift: ${originalContent} px → ${contentSize} px`);
      if (titleSize !== originalTitle) changes.push(`Titelschrift: ${originalTitle} px → ${titleSize} px`);
      console.warn(`Warnung: Folie ${number} „${heading}“ wurde automatisch angepasst. ${changes.join(". ")}.`);
    }
    return slide.dataset.fitStatus;
  }

  async function waitForAssets(root) {
    if (document.fonts?.ready) await document.fonts.ready;
    await Promise.all(Array.from(root.querySelectorAll("img")).map(image => {
      if (image.complete) return Promise.resolve();
      return new Promise(resolve => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      });
    }));
  }

  async function run() {
    if (running) { pending = true; return; }
    running = true;
    document.documentElement.dataset.fitReady = "false";
    const slides = Array.from(window.Reveal?.getSlides?.() || document.querySelectorAll(".slides section[data-slide-number]"));
    await waitForAssets(document);
    slides.forEach(slide => slide.classList.add("fit-measuring"));
    slides.forEach(fitOne);
    slides.forEach(slide => slide.classList.remove("fit-measuring"));
    document.documentElement.dataset.fitReady = "true";
    document.dispatchEvent(new CustomEvent("presentation-fit-complete"));
    running = false;
    if (pending) { pending = false; queueMicrotask(run); }
  }

  let resizeTimer;
  const schedule = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(run, 80);
  };

  window.PresentationFit = { run, fitOne, defaults: DEFAULTS, tolerance: TOLERANCE };
  document.addEventListener("DOMContentLoaded", run);
  window.addEventListener("resize", schedule, { passive: true });
  new ResizeObserver(schedule).observe(document.documentElement);
})();
