Reveal.initialize({
  hash: true, controls: true, progress: true, center: false, slideNumber: false,
  transition: "fade", backgroundTransition: "fade", width: 1600, height: 900,
  margin: 0, minScale: 0.2, maxScale: 2,
  katex: { local: "reveal/plugin/math/katex" },
  plugins: [RevealNotes, RevealHighlight, RevealMath.KaTeX]
});
Reveal.on("slidechanged", updateNumbers);
Reveal.on("slidechanged", () => window.PresentationFit?.run());
Reveal.on("slidechanged", event => window.PresentationMedia?.pauseInactiveVideos(event));
Reveal.on("ready", () => {
  updateNumbers();
  window.PresentationMedia?.initialise();
  window.PresentationAnimations?.initialise();
  window.PresentationFit?.run();
});
function updateNumbers() {
  document.querySelectorAll(".slides>section").forEach((slide, i) => {
    const target = slide.querySelector(".slide-counter");
    if (target) target.textContent = `${i + 1} / ${document.querySelectorAll(".slides>section").length}`;
  });
}
