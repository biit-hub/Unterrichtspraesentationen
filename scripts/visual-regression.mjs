import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { build, parseArgs, resolvePresentation, ROOT } from "./lib.mjs";
import { startServer } from "./render-validation.mjs";

const dir = resolvePresentation(parseArgs().path || "presentations/beispiel-lernfeld/cybersecurity");
const { out } = await build(dir);
const qaName = path.relative(path.join(ROOT, "presentations"), dir).split(path.sep).join("-") || "presentation";
const qa = path.join(ROOT, "dist", "qa", qaName);
await fs.rm(qa, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
await fs.mkdir(qa, { recursive: true });

const fragment = await fs.readFile(path.join(ROOT, "design-reference", "praesentationsvorlage-mockup.html"), "utf8");
const referenceHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
:root{--foreground:#17212b;--background:#f4f7f8;--card:#fff;--card-foreground:#17212b;--muted:#dfe7eb;--muted-foreground:#607080;--border:#c5d2da;--primary:#17324d;--primary-foreground:#fff;--accent:#e9f4f8;--viz-series-1:#1683a7}
*{box-sizing:border-box}body{margin:0;padding:24px;background:var(--background);font-family:Arial,sans-serif}.viz-controls,.mock-nav{display:flex;gap:8px}.btn{border:1px solid var(--border);border-radius:6px;background:white;padding:6px 10px}.btn-primary{background:var(--primary);color:white}
</style></head><body>${fragment}</body></html>`;
await fs.writeFile(path.join(qa, "reference.html"), referenceHtml);

const productServer = await startServer(out);
const referenceServer = await startServer(qa);
const browser = await chromium.launch({ headless: true });

async function showSlide(page, index, fragmentIndex) {
  await page.evaluate(({ target, fragment }) => {
    window.Reveal.slide(target, 0, fragment);
    if (window.Reveal.isScrollView()) {
      window.Reveal.getSlides()[target]?.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, { target: index, fragment: fragmentIndex });
  await page.waitForFunction(target => window.Reveal.getCurrentSlide() === window.Reveal.getSlides()[target], index);
  await page.waitForFunction(() => document.documentElement.dataset.fitReady === "true");
}

try {
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    const suffix = `${viewport.width}x${viewport.height}`;
    const product = await browser.newPage({ viewport });
    await product.goto(productServer.url, { waitUntil: "load" });
    await product.waitForFunction(() => window.Reveal?.isReady?.());
    await product.waitForFunction(() => document.documentElement.dataset.fitReady === "true");
    await product.evaluate(() => window.PresentationFit?.run());
    await product.waitForFunction(() => document.documentElement.dataset.fitReady === "true");
    await product.addStyleTag({ content: ".reveal .slides section { transition: none !important; }" });
    await product.evaluate(() => {
      window.Reveal.configure({ transition: "none", backgroundTransition: "none" });
      window.Reveal.getSlides().forEach(slide => slide.dataset.transition = "none");
    });
    await product.screenshot({ path: path.join(qa, `product-${suffix}.png`) });
    const slideKinds = await product.evaluate(() => ({
      columns: window.Reveal.getSlides().findIndex(slide => slide.classList.contains("layout-columns")),
      callout: window.Reveal.getSlides().findIndex(slide => slide.querySelector(".callout")),
      assignment: window.Reveal.getSlides().findIndex(slide => slide.classList.contains("slide-type-assignment")),
      media: window.Reveal.getSlides().map((slide, index) => slide.classList.contains("layout-media") ? index : -1).filter(index => index >= 0),
      animation: window.Reveal.getSlides().findIndex(slide => slide.querySelector(".animation-group")),
      animationChain: window.Reveal.getSlides().findIndex(slide => slide.querySelector('[data-animation-trigger="after-previous"]'))
    }));
    for (const [kind, index] of [["columns", slideKinds.columns], ["callout", slideKinds.callout]]) {
      if (index < 0) continue;
      await showSlide(product, index, kind === "columns" ? 9999 : undefined);
      if (kind === "columns") {
        await product.evaluate(target => {
          for (const group of window.Reveal.getSlides()[target].querySelectorAll(".animation-trigger-click")) {
            group.classList.add("visible");
            window.PresentationAnimations?.setState(group, "completed");
          }
        }, index);
      }
      await product.waitForTimeout(100);
      await product.screenshot({ path: path.join(qa, `product-${kind}-${suffix}.png`) });
    }
    for (const index of slideKinds.media) {
      await showSlide(product, index);
      await product.waitForTimeout(100);
      await product.screenshot({ path: path.join(qa, `product-media-${index + 1}-${suffix}.png`) });
    }
    if (slideKinds.animation >= 0) {
      await showSlide(product, slideKinds.animation, -1);
      await product.evaluate(() => {
        const slide = window.Reveal.getCurrentSlide();
        slide.querySelectorAll(".animation-trigger-click").forEach(group => group.classList.remove("visible", "current-fragment"));
        window.PresentationAnimations?.enterSlide(slide);
      });
      await product.waitForFunction(() => Array.from(window.Reveal.getCurrentSlide().querySelectorAll(".animation-group")).every(group => group.dataset.animationState === "initial"));
      await product.screenshot({ path: path.join(qa, `product-animation-initial-${suffix}.png`) });
      const clickGroups = await product.evaluate(() => window.Reveal.getCurrentSlide().querySelectorAll(".animation-trigger-click").length);
      if (clickGroups) {
        await product.evaluate(() => {
          const group = window.Reveal.getCurrentSlide().querySelector(".animation-trigger-click");
          group.classList.add("visible");
          window.PresentationAnimations?.runGroup(group);
        });
        await product.waitForFunction(() => window.Reveal.getCurrentSlide().querySelector(".animation-trigger-click")?.dataset.animationState === "completed");
        await product.screenshot({ path: path.join(qa, `product-animation-intermediate-${suffix}.png`) });
        for (let step = 1; step < clickGroups; step++) {
          await product.evaluate(target => {
            const group = window.Reveal.getCurrentSlide().querySelectorAll(".animation-trigger-click")[target];
            group.classList.add("visible");
            window.PresentationAnimations?.runGroup(group);
          }, step);
          await product.waitForFunction(target => window.Reveal.getCurrentSlide().querySelectorAll(".animation-trigger-click")[target]?.dataset.animationState === "completed", step);
        }
        await product.screenshot({ path: path.join(qa, `product-animation-end-${suffix}.png`) });
      }
    }
    if (slideKinds.animationChain >= 0) {
      await showSlide(product, slideKinds.animationChain, -1);
      await product.evaluate(() => {
        const slide = window.Reveal.getCurrentSlide();
        slide.querySelectorAll(".animation-trigger-click").forEach(group => group.classList.remove("visible", "current-fragment"));
        window.PresentationAnimations?.enterSlide(slide);
      });
      await product.waitForFunction(() =>
        Array.from(window.Reveal.getCurrentSlide().querySelectorAll(".animation-group")).every(group => group.dataset.animationState === "initial")
      );
      await product.screenshot({ path: path.join(qa, `product-animation-chain-initial-${suffix}.png`) });
      await product.evaluate(() => window.Reveal.next());
      await product.waitForFunction(() => Array.from(window.Reveal.getCurrentSlide().querySelectorAll(".animation-group")).every(group => group.dataset.animationState === "completed"), null, { timeout: 8000 });
      await product.screenshot({ path: path.join(qa, `product-animation-chain-end-${suffix}.png`) });
    }
    const reference = await browser.newPage({ viewport });
    await reference.goto(`${referenceServer.url}reference.html`, { waitUntil: "load" });
    await reference.locator(".mock-slide").screenshot({ path: path.join(qa, `reference-${suffix}.png`) });
    if (slideKinds.assignment >= 0) {
      await showSlide(product, slideKinds.assignment);
      await product.waitForTimeout(100);
      await product.screenshot({ path: path.join(qa, `product-assignment-${suffix}.png`) });
      await reference.locator('[data-slide="4"]').click();
      await reference.locator(".mock-slide").screenshot({ path: path.join(qa, `reference-assignment-${suffix}.png`) });
    }
    await product.close(); await reference.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve => productServer.server.close(resolve));
  await new Promise(resolve => referenceServer.server.close(resolve));
}
console.log(`Vergleichsscreenshots: ${qa}`);
