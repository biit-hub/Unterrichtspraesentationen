(() => {
  const stages = () => Array.from(document.querySelectorAll(".media-stage"));
  const fullscreenSupported = () =>
    document.fullscreenEnabled !== false &&
    typeof Element.prototype.requestFullscreen === "function" &&
    typeof document.exitFullscreen === "function";

  function updateButton(stage) {
    const button = stage.querySelector(".media-fullscreen-button");
    if (!button) return;
    const active = document.fullscreenElement === stage;
    button.setAttribute("aria-label", active
      ? "Browser-Vollbild beenden"
      : "Medium im Browser-Vollbild anzeigen");
    button.title = active ? "Browser-Vollbild beenden" : "Browser-Vollbild";
  }

  function markUnavailable(stage) {
    const button = stage.querySelector(".media-fullscreen-button");
    const status = stage.querySelector(".media-fullscreen-status");
    if (!button) return;
    button.disabled = true;
    button.hidden = true;
    if (status) status.textContent = "Browser-Vollbild ist in diesem Browser nicht verfügbar.";
  }

  async function toggle(stage) {
    const status = stage.querySelector(".media-fullscreen-status");
    try {
      if (document.fullscreenElement === stage) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch {
      if (status) status.textContent = "Browser-Vollbild konnte nicht geöffnet werden.";
    }
  }

  function initialise() {
    for (const stage of stages()) {
      const button = stage.querySelector(".media-fullscreen-button");
      if (!button || button.dataset.mediaReady === "true") continue;
      button.dataset.mediaReady = "true";
      if (!fullscreenSupported()) {
        markUnavailable(stage);
        continue;
      }
      button.addEventListener("click", () => toggle(stage));
      updateButton(stage);
    }
  }

  function pauseInactiveVideos(event) {
    const current = event?.currentSlide || window.Reveal?.getCurrentSlide?.();
    document.querySelectorAll(".layout-media video").forEach(video => {
      if (!current?.contains(video)) video.pause();
    });
    const active = document.fullscreenElement;
    if (active?.classList?.contains("media-stage") && current && !current.contains(active))
      document.exitFullscreen().catch(() => {});
  }

  document.addEventListener("fullscreenchange", () => stages().forEach(updateButton));
  document.addEventListener("DOMContentLoaded", initialise);
  window.addEventListener("pageshow", initialise);
  window.PresentationMedia = { initialise, toggle, pauseInactiveVideos, fullscreenSupported };
})();
