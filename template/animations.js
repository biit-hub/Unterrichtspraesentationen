(() => {
  const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex], video[controls], audio[controls], details > summary';
  const runs = new WeakMap();
  let initialised = false;

  const groupsOf = slide => Array.from(slide?.querySelectorAll(".animation-group") || [])
    .sort((a, b) => Number(a.dataset.animationOrder) - Number(b.dataset.animationOrder));

  function runState(slide) {
    if (!runs.has(slide)) runs.set(slide, { generation: 0, cleanups: new Set() });
    return runs.get(slide);
  }

  function cancelSlide(slide) {
    if (!slide) return;
    const state = runState(slide);
    state.generation += 1;
    for (const cleanup of state.cleanups) cleanup();
    state.cleanups.clear();
  }

  function setUnavailable(group, unavailable) {
    const focusables = Array.from(group.querySelectorAll(FOCUSABLE));
    if (unavailable) {
      if (group.contains(document.activeElement)) {
        const slide = group.closest("section");
        if (slide) {
          if (!slide.hasAttribute("tabindex")) slide.setAttribute("tabindex", "-1");
          slide.focus({ preventScroll: true });
        }
      }
      group.setAttribute("aria-hidden", "true");
      group.inert = true;
      for (const element of focusables) {
        if (!element.hasAttribute("data-animation-tabindex"))
          element.dataset.animationTabindex = element.hasAttribute("tabindex") ? element.getAttribute("tabindex") : "__none__";
        element.setAttribute("tabindex", "-1");
      }
    } else {
      group.removeAttribute("aria-hidden");
      group.inert = false;
      for (const element of focusables) {
        const original = element.dataset.animationTabindex;
        if (original === undefined) continue;
        if (original === "__none__") element.removeAttribute("tabindex");
        else element.setAttribute("tabindex", original);
        delete element.dataset.animationTabindex;
      }
    }
  }

  function applyAccessibility(group) {
    const state = group.dataset.animationState || "initial";
    const effect = group.dataset.animationEffect;
    setUnavailable(group,
      (effect === "appear" && state === "initial") ||
      (effect === "disappear" && state === "completed")
    );
  }

  function setState(group, state) {
    group.dataset.animationState = state;
    applyAccessibility(group);
  }

  function resetGroup(group) {
    setState(group, "initial");
  }

  function transitionMilliseconds(group) {
    const style = getComputedStyle(group);
    const values = value => value.split(",").map(part => {
      const text = part.trim();
      return text.endsWith("ms") ? Number.parseFloat(text) : Number.parseFloat(text) * 1000;
    });
    const durations = values(style.transitionDuration);
    const delays = values(style.transitionDelay);
    return Math.max(0, ...durations.map((duration, index) => duration + (delays[index] ?? delays[0] ?? 0)));
  }

  function waitForTransition(group, slide, generation) {
    const duration = transitionMilliseconds(group);
    return new Promise(resolve => {
      const state = runState(slide);
      let finished = false;
      let timer;
      const finish = completed => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        group.removeEventListener("transitionend", onEnd);
        state.cleanups.delete(cancel);
        resolve(completed);
      };
      const onEnd = event => {
        if (event.target === group && event.elapsedTime * 1000 >= Math.max(0, duration - 40))
          finish(true);
      };
      const cancel = () => finish(false);
      state.cleanups.add(cancel);
      group.addEventListener("transitionend", onEnd);
      timer = setTimeout(() => finish(runState(slide).generation === generation), Math.max(20, duration + 80));
    });
  }

  function nextAfterPrevious(group) {
    const slide = group.closest("section");
    const groups = groupsOf(slide);
    const index = groups.indexOf(group);
    const next = groups[index + 1];
    return next?.dataset.animationTrigger === "after-previous" ? next : null;
  }

  async function runGroup(group) {
    if (!group || ["running", "completed"].includes(group.dataset.animationState)) return;
    const slide = group.closest("section");
    if (!slide || window.Reveal?.getCurrentSlide?.() !== slide) return;
    const state = runState(slide);
    const generation = state.generation;
    setState(group, "running");
    const completed = await waitForTransition(group, slide, generation);
    if (!completed || runState(slide).generation !== generation || window.Reveal?.getCurrentSlide?.() !== slide) return;
    setState(group, "completed");
    const next = nextAfterPrevious(group);
    if (next) queueMicrotask(() => runGroup(next));
  }

  function completeVisibleClickGroups(slide) {
    for (const group of groupsOf(slide)) {
      if (group.dataset.animationTrigger === "click" && group.classList.contains("visible"))
        setState(group, "completed");
    }
  }

  function enterSlide(slide) {
    if (!slide) return;
    cancelSlide(slide);
    for (const group of groupsOf(slide)) resetGroup(group);
    completeVisibleClickGroups(slide);
    requestAnimationFrame(() => {
      if (window.Reveal?.getCurrentSlide?.() !== slide) return;
      for (const group of groupsOf(slide)) {
        if (group.dataset.animationTrigger === "immediate") runGroup(group);
        if (group.dataset.animationTrigger === "click" && group.dataset.animationState === "completed") {
          const next = nextAfterPrevious(group);
          if (next) runGroup(next);
        }
      }
    });
  }

  function leaveSlide(slide) {
    if (!slide) return;
    cancelSlide(slide);
    for (const group of groupsOf(slide)) resetGroup(group);
  }

  function fragmentGroup(fragment) {
    return fragment?.classList?.contains("animation-group")
      ? fragment
      : fragment?.closest?.(".animation-group");
  }

  function onFragmentShown(event) {
    const group = fragmentGroup(event.fragment);
    if (group) runGroup(group);
  }

  function onFragmentHidden(event) {
    const group = fragmentGroup(event.fragment);
    if (!group) return;
    const slide = group.closest("section");
    cancelSlide(slide);
    const order = Number(group.dataset.animationOrder);
    for (const candidate of groupsOf(slide)) {
      if (Number(candidate.dataset.animationOrder) < order) continue;
      if (candidate.dataset.animationTrigger === "click" && candidate.classList.contains("visible"))
        setState(candidate, "completed");
      else if (candidate.dataset.animationTrigger !== "immediate")
        resetGroup(candidate);
    }
  }

  function initialise() {
    if (!initialised) {
      initialised = true;
      window.Reveal?.on?.("fragmentshown", onFragmentShown);
      window.Reveal?.on?.("fragmenthidden", onFragmentHidden);
      window.Reveal?.on?.("slidechanged", event => {
        leaveSlide(event.previousSlide);
        enterSlide(event.currentSlide);
      });
    }
    document.querySelectorAll(".slides > section").forEach(slide => {
      for (const group of groupsOf(slide)) resetGroup(group);
    });
    enterSlide(window.Reveal?.getCurrentSlide?.());
  }

  window.PresentationAnimations = {
    initialise, enterSlide, leaveSlide, cancelSlide, runGroup, groupsOf,
    setState, applyAccessibility
  };
})();
