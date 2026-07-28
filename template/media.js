(() => {
  const stages = () => Array.from(document.querySelectorAll(".media-stage"));
  const externalMedia = () => Array.from(document.querySelectorAll(".external-media"));
  const fullscreenSupported = () =>
    document.fullscreenEnabled !== false &&
    typeof Element.prototype.requestFullscreen === "function" &&
    typeof document.exitFullscreen === "function";

  function updateButton(stage) {
    const button = stage.querySelector(".media-fullscreen-button");
    if (!button) return;
    const active = document.fullscreenElement === stage;
    button.setAttribute("aria-label", active ? "Browser-Vollbild beenden" : "Medium im Browser-Vollbild anzeigen");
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
  function setExternalState(container, state, message = "") {
    container.dataset.externalState = state;
    const status = container.querySelector(".external-media-status");
    const button = container.querySelector(".external-media-load");
    if (status) status.textContent = message;
    if (button) {
      button.disabled = state === "loading" || state === "offline";
      button.textContent = state === "error" ? "Erneut versuchen" : "Externes Medium laden";
    }
  }
  function resetExternal(container) {
    const mount = container.querySelector(".external-media-mount");
    mount?.replaceChildren();
    setExternalState(container, navigator.onLine === false ? "offline" : "blocked",
      navigator.onLine === false ? "Keine Internetverbindung erkannt. Der direkte Link bleibt verfügbar." : "");
  }
  function failExternal(container) {
    container.querySelector(".external-media-mount")?.replaceChildren();
    setExternalState(container, navigator.onLine === false ? "offline" : "error",
      navigator.onLine === false
        ? "Keine Internetverbindung erkannt. Versuche es später erneut."
        : `${container.dataset.externalProvider} konnte nicht geladen werden. Nutze den direkten Link oder versuche es erneut.`);
  }
  function activateExternal(container) {
    if (navigator.onLine === false) {
      setExternalState(container, "offline", "Keine Internetverbindung erkannt. Der direkte Link bleibt verfügbar.");
      return;
    }
    const mount = container.querySelector(".external-media-mount");
    if (!mount) return;
    mount.replaceChildren();
    setExternalState(container, "loading", `Verbindung zu ${container.dataset.externalProvider} wird hergestellt …`);
    const kind = container.dataset.externalKind;
    let medium;
    if (kind === "youtube") {
      medium = document.createElement("iframe");
      medium.src = container.dataset.externalEmbedUrl;
      medium.title = container.dataset.externalTitle;
      medium.referrerPolicy = "strict-origin-when-cross-origin";
      medium.sandbox = "allow-scripts allow-same-origin allow-presentation";
      medium.allow = "fullscreen; encrypted-media; picture-in-picture";
      medium.allowFullscreen = true;
    } else if (kind === "image") {
      medium = document.createElement("img");
      medium.src = container.dataset.externalUrl;
      medium.alt = container.dataset.externalTitle;
    } else {
      medium = document.createElement("video");
      medium.src = container.dataset.externalUrl;
      medium.title = container.dataset.externalTitle;
      medium.setAttribute("aria-label", container.dataset.externalTitle);
      medium.preload = "metadata";
      medium.playsInline = true;
      medium.controls = container.dataset.videoControls !== "false";
      if (container.dataset.videoPoster) medium.poster = container.dataset.videoPoster;
      if (container.dataset.videoCaptions) {
        const track = document.createElement("track");
        track.kind = "captions";
        track.src = container.dataset.videoCaptions;
        track.srclang = document.documentElement.lang || "de-CH";
        track.label = "Untertitel";
        track.default = true;
        medium.append(track);
      }
    }
    medium.className = "external-media-object";
    medium.addEventListener("load", () => setExternalState(container, "loaded", `${container.dataset.externalProvider} ist geladen.`), { once: true });
    medium.addEventListener("loadedmetadata", () => setExternalState(container, "loaded", `${container.dataset.externalProvider} ist geladen.`), { once: true });
    medium.addEventListener("error", () => failExternal(container), { once: true });
    mount.append(medium);
  }
  function updateConnectivity() {
    for (const container of externalMedia()) {
      if (container.dataset.externalState === "loaded" || container.dataset.externalState === "loading") continue;
      setExternalState(container, navigator.onLine === false ? "offline" : "blocked",
        navigator.onLine === false ? "Keine Internetverbindung erkannt. Der direkte Link bleibt verfügbar." : "");
    }
  }
  function initialise() {
    for (const stage of stages()) {
      const button = stage.querySelector(".media-fullscreen-button");
      if (button && button.dataset.mediaReady !== "true") {
        button.dataset.mediaReady = "true";
        if (!fullscreenSupported()) markUnavailable(stage);
        else {
          button.addEventListener("click", () => toggle(stage));
          updateButton(stage);
        }
      }
    }
    for (const container of externalMedia()) {
      const button = container.querySelector(".external-media-load");
      if (!button || button.dataset.externalReady === "true") continue;
      button.dataset.externalReady = "true";
      button.addEventListener("click", event => {
        event.stopPropagation();
        activateExternal(container);
      });
      resetExternal(container);
    }
  }
  function pauseInactiveVideos(event) {
    const current = event?.currentSlide || window.Reveal?.getCurrentSlide?.();
    document.querySelectorAll(".layout-media video").forEach(video => {
      if (!current?.contains(video)) video.pause();
    });
    for (const container of externalMedia()) {
      if (!current?.contains(container)) resetExternal(container);
    }
    const active = document.fullscreenElement;
    if (active?.classList?.contains("media-stage") && current && !current.contains(active))
      document.exitFullscreen().catch(() => {});
  }
  document.addEventListener("fullscreenchange", () => stages().forEach(updateButton));
  document.addEventListener("DOMContentLoaded", initialise);
  window.addEventListener("pageshow", initialise);
  window.addEventListener("online", updateConnectivity);
  window.addEventListener("offline", updateConnectivity);
  window.PresentationMedia = {
    initialise, toggle, pauseInactiveVideos, fullscreenSupported,
    activateExternal, resetExternal, setExternalState
  };
})();
