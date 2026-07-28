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
      media: window.Reveal.getSlides().map((slide, index) => slide.classList.contains("layout-media") ? index : -1).filter(index => index >= 0)
    }));
    for (const [kind, index] of [["columns", slideKinds.columns], ["callout", slideKinds.callout]]) {
      if (index < 0) continue;
      await product.evaluate(target => {
        window.Reveal.slide(target);
        if (window.innerWidth <= 700) window.Reveal.getSlides()[target]?.scrollIntoView({ block: "center" });
      }, index);
      await product.waitForFunction(() => document.documentElement.dataset.fitReady === "true");
      await product.waitForTimeout(100);
      await product.screenshot({ path: path.join(qa, `product-${kind}-${suffix}.png`) });
    }
    for (const index of slideKinds.media) {
      await product.evaluate(target => {
        window.Reveal.slide(target);
        if (window.innerWidth <= 700) window.Reveal.getSlides()[target]?.scrollIntoView({ block: "center" });
      }, index);
      await product.waitForFunction(() => document.documentElement.dataset.fitReady === "true");
      await product.waitForTimeout(100);
      await product.screenshot({ path: path.join(qa, `product-media-${index + 1}-${suffix}.png`) });
    }
    const reference = await browser.newPage({ viewport });
    await reference.goto(`${referenceServer.url}reference.html`, { waitUntil: "load" });
    await reference.locator(".mock-slide").screenshot({ path: path.join(qa, `reference-${suffix}.png`) });
    if (slideKinds.assignment >= 0) {
      await product.evaluate(target => {
        window.Reveal.slide(target);
        if (window.innerWidth <= 700) window.Reveal.getSlides()[target]?.scrollIntoView({ block: "center" });
      }, slideKinds.assignment);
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
