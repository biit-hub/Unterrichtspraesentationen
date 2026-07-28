<!-- codex
Abnahmepräsentation für Phase 2B. Die Folien decken nur lokale Einzelmedien,
Medienlayout, Browser-Vollbild und Regression bestehender Inhaltsfolien ab.
-->

<!-- slide
type: title
-->

# Phase 2B

## Medienlayout und Browser-Vollbild

---

<!-- slide
type: content
section: Regression
-->

## Normale Inhaltsfolie

- Bestehende Inhaltsfolien bleiben unverändert.
- Überschrift, Header, Footer und Quellen funktionieren weiterhin.
- Das Medienlayout ist eine zusätzliche Layoutoption.

---

<!-- slide
type: image
section: Bild
layout: media
mediaFit: contain
mediaBackground: black
browserFullscreen: true
mediaCaption: "Contain zeigt das vollständige Motiv ohne Beschnitt."
-->

## Vollständiges Motiv

![Breites Testmotiv mit farbigen Zonen und Beschriftungen](assets/medienmotiv.svg)
<!-- image-source: phase2b-motiv -->

---

<!-- slide
type: image
section: Bild
layout: media
mediaFit: cover
mediaBackground: theme
mediaCaption: "Cover füllt die verfügbare Fläche; Randbereiche dürfen beschnitten werden."
-->

## Fläche ausfüllen

![Breites Testmotiv mit farbigen Zonen und Beschriftungen](assets/medienmotiv.svg)
<!-- image-source: phase2b-motiv -->

---

<!-- slide
type: image
section: Bild
layout: media
mediaFit: contain
mediaWidth: 70
mediaHeight: 55
mediaBackground: transparent
mediaCaption: "Reduzierte Medienfläche: 70 % Breite und 55 % Höhe."
-->

## Bewusst verkleinert

![Breites Testmotiv mit farbigen Zonen und Beschriftungen](assets/medienmotiv.svg)
<!-- image-source: phase2b-motiv -->

---

<!-- slide
type: content
section: Video
layout: media
mediaFit: contain
mediaBackground: black
browserFullscreen: true
videoControls: true
videoPoster: assets/video-poster.svg
videoCaptions: assets/demo.vtt
mediaCaption: "Video mit Bedienelementen, Poster und lokalen VTT-Untertiteln."
-->

## Zugängliches Video

@[video](assets/demo.webm "Kurzes Demonstrationsvideo mit Farbwechsel")

[@phase2b-video]

---

<!-- slide
type: content
section: Video
layout: media
mediaFit: contain
mediaBackground: black
videoControls: true
mediaCaption: "Bewusster Warnfall: Dieses Video besitzt keine Untertiteldatei."
-->

## Video ohne VTT

@[video](assets/demo.webm "Kurzes Demonstrationsvideo ohne Untertitel")

[@phase2b-video]

---

<!-- slide
type: image
section: Bühne
layout: media
mediaStage: slide
mediaFit: cover
mediaBackground: black
browserFullscreen: true
mediaCaption: "Slide-Stage: Medium füllt die Folie; Titel, Header und Footer sind ausgeblendet."
-->

## Dieser Titel bleibt im Markdown

![Breites Testmotiv als folienfüllende Bühne](assets/medienmotiv.svg)
<!-- image-source: phase2b-motiv -->
