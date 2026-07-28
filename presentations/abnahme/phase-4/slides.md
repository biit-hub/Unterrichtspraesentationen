<!-- codex
Abnahmepräsentation für Phase 4. Externe Testhosts werden in automatisierten
Browserprüfungen abgefangen; der Build lädt keine externen Ressourcen.
-->

<!-- slide
type: title
-->

# Phase 4

## Externe Medien · Click-to-load · Offline-Fallback

---

<!-- slide
type: theory
layout: media
browserFullscreen: true
mediaPoster: assets/poster.svg
mediaCaption: "Lokales Poster; vor dem Klick wird keine Verbindung hergestellt."
-->

## YouTube mit lokalem Poster

@[youtube](https://youtu.be/M7lc1UVf-VE "YouTube-Testvideo mit lokalem Poster")

[@youtube-test]

---

<!-- slide
type: theory
layout: media
-->

## YouTube ohne Poster

@[youtube](https://www.youtube.com/watch?v=M7lc1UVf-VE "YouTube-Testvideo mit neutralem Platzhalter")

---

<!-- slide
type: theory
layout: media
youtubeStart: 45
youtubeEnd: 130
mediaPoster: assets/poster.svg
-->

## YouTube mit Zeitfenster

@[youtube](https://youtube.com/shorts/M7lc1UVf-VE "YouTube-Testvideo von Sekunde 45 bis 130")

---

<!-- slide
type: image
layout: media
mediaStage: slide
browserFullscreen: true
mediaPoster: assets/poster.svg
mediaCaption: "YouTube-Platzhalter auf der ganzen Folie."
-->

## YouTube als Folienbühne

@[youtube](https://www.youtube-nocookie.com/embed/M7lc1UVf-VE "YouTube-Testvideo als Folienbühne")

---

<!-- slide
type: image
layout: media
mediaFit: contain
browserFullscreen: true
-->

## Direktes externes Bild

![Kontrolliertes externes Testbild](https://media.example.org/testbild.svg?v=1)
<!-- image-source: externes-bild -->

---

<!-- slide
type: content
layout: media
videoPoster: assets/poster.svg
mediaFit: cover
browserFullscreen: true
-->

## Direktes externes Video

@[video](https://media.example.org/testvideo.mp4 "Kontrolliertes externes Testvideo")

---

<!-- slide
type: content
layout: media
-->

## Kontrollierter Ladefehler

@[video](https://fail.example.org/nicht-vorhanden.webm "Absichtlich fehlschlagendes Testvideo")

---

<!-- slide
type: info
layout: media
mediaCaption: "Im Offline-Test bleibt der direkte Link verfügbar."
-->

## Offline-Fallback

![Externes Medium für den Offlinetest](https://media.example.org/offline.svg)
<!-- image-source: externes-bild -->

---

<!-- slide
type: image
layout: media
browserFullscreen: true
-->

## Lokales Medienlayout

![Lokale Regressionsgrafik](assets/lokal.svg)
<!-- image-source: lokale-grafik -->

---

<!-- slide
type: theory
layout: columns
columns: 2
columnWidths: [65, 35]
columnTypes: [text, mixed]
-->

## Regression: Spalten und Animation

<!-- animation: appear; trigger: click -->

> [!HINWEIS]
> Animationen aktivieren keine externen Medien.

<!-- animation:end -->

<!-- column -->

- Spalten bleiben stabil.
- Hinweisboxen bleiben semantisch.
- Click-Schritte funktionieren.
