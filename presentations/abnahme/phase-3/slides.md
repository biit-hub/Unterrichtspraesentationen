<!-- codex
Abnahmepräsentation für Phase 3. Sie deckt die fünf Effekte, alle Trigger,
Listen, Spalten, Hinweisboxen, Quellen, Fokus und die Regression der früheren
Phasen ab.
-->

<!-- slide
type: title
-->

# Phase 3

## Einfache Animationen aus Markdown

---

<!-- slide
type: content
section: Regression
-->

## Normale Inhaltsfolie

- Diese Folie enthält keine Animation.
- Header, Footer, Auto-Fit und Navigation bleiben unverändert.
- Der vollständige Inhalt ist sofort sichtbar.

---

<!-- slide
type: content
section: Klickfolge
-->

## Drei Schritte

<!-- animation: appear; trigger: click -->
- Gefährdung erkennen

<!-- animation: appear; trigger: click -->
- Massnahme auswählen

<!-- animation: appear; trigger: click -->
- Wirkung überprüfen

<!-- animation:end -->

---

<!-- slide
type: content
section: Effekte
-->

## Inhalt ausblenden

<!-- animation
effect: disappear
trigger: click
-->

Dieser Absatz ist zunächst vollständig sichtbar und verschwindet beim nächsten Schritt.

[Interaktiver Link zur Fokusprüfung](https://example.org/fokus)

<!-- animation:end -->

---

<!-- slide
type: theory
section: Effekte
-->

## Kernaussage hervorheben

<!-- animation: highlight; trigger: click; color: yellow -->

Unfälle haben meist konkrete und beeinflussbare Ursachen.

<!-- animation:end -->

---

<!-- slide
type: content
section: Effekte
-->

## Beispiel zurücknehmen

<!-- animation: dim; trigger: click -->

Ein einzelner Zufallstreffer erklärt noch kein wiederkehrendes Muster.

<!-- animation:end -->

---

<!-- slide
type: info
section: Effekte
-->

## Hinweis sicher betonen

<!-- animation: grow; trigger: click -->

> [!HINWEIS]
> `grow` verwendet eine sichere Betonung, die keine Nachbarelemente überdeckt.

<!-- animation:end -->

---

<!-- slide
type: content
section: Trigger
-->

## Sofort beim Öffnen

<!-- animation
effect: appear
trigger: immediate
-->

Diese Information erscheint automatisch beim Aktivieren der Folie und wird beim erneuten Öffnen zurückgesetzt.

<!-- animation:end -->

---

<!-- slide
type: theory
section: Trigger
-->

## Automatische Folge nach Klick

<!-- animation: appear; trigger: click -->

Die Ausgangslage erscheint beim Klick.

<!-- animation: highlight; trigger: after-previous; color: green -->

Die passende Massnahme wird anschliessend automatisch hervorgehoben.

<!-- animation: dim; trigger: after-previous -->

Die weniger wichtige Alternative tritt danach in den Hintergrund.

<!-- animation:end -->

---

<!-- slide
type: theory
section: Spalten
layout: columns
columns: 2
columnWidths: [65, 35]
columnTypes: [text, image]
-->

## Lesereihenfolge über Spalten

<!-- animation: appear; trigger: click -->

Die linke Spalte beginnt. Animationen laufen hier von oben nach unten.

<!-- animation: grow; trigger: click -->

> [!FRAGE]
> Welche Information ist für die Entscheidung zentral?

<!-- column -->

<!-- animation: appear; trigger: click -->

![Schematische Folge aus drei Animationsschritten](assets/animationsfolge.svg)
<!-- image-source: phase3-grafik -->

<!-- animation:end -->

---

<!-- slide
type: content
section: Quellen
-->

## Quelle im Animationsbereich

<!-- animation: appear; trigger: click -->

Die Quelle bleibt Teil des semantischen Inhalts und erhält ihre stabile Nummer. [@phase3-konzept]

<!-- animation:end -->

---

<!-- slide
type: image
section: Medienregression
layout: media
mediaFit: contain
mediaBackground: black
browserFullscreen: true
mediaCaption: "Phase 2B bleibt unverändert: lokales Medium mit Browser-Vollbild."
-->

## Bestehendes Medienlayout

![Schematische Folge aus drei Animationsschritten](assets/animationsfolge.svg)
<!-- image-source: phase3-grafik -->
