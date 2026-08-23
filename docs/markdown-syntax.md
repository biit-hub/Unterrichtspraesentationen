# Markdown-Syntax

## Grundlagen und Folien

Eine alleinstehende Zeile `---` trennt Folien. Überschriften, Absätze, Listen, Links, Tabellen und Code verwenden übliches Markdown:

```markdown
## Titel

Text mit **Fettdruck**, *Betonung* und [Link](https://example.org).

| Begriff | Wert |
|---|---:|
| Länge | 14 |
```

## Metadaten, Notizen und Codex

```markdown
<!-- slide
type: assignment
category: assignment
section: Sichere Passwörter
duration: 12 Minuten
socialForm: Zweiergruppe
submission: Moodle
materials: Computer
layout: top
transition: fade
classes: [compact]
hideHeader: false
hideFooter: false
-->

## Auftrag

<!-- notes
Zuerst schätzen lassen.
-->

<!-- codex
Erstelle eine lokale Simulation. Keine Daten speichern oder übertragen.
-->
```

Slide- und Codex-Kommentare werden entfernt. Notes werden unsichtbare reveal.js-Referentennotizen. `type` beschreibt den semantischen Folientyp, `category` Icon und Beschriftung, `layout` die Inhaltsanordnung.

## Automatisches Inhaltsverzeichnis

Der Folientyp `table-of-contents` erzeugt die Übersicht beim Build automatisch:

```markdown
<!-- slide
type: table-of-contents
section: Übersicht
-->

## Inhaltsverzeichnis
```

Kapitel stammen aus Folien mit `type: section`. Darunter erscheinen eingerückt die Folientitel bis zur nächsten Abschnittsfolie. Direkt aufeinanderfolgende identische Folientitel werden einmal angezeigt. Die Übersicht enthält keine Foliennummern; Kapitel und Folientitel sind intern mit ihren Folien verlinkt.

## Überschriften und Fettdruck

Der sichtbare Folientitel verwendet normalerweise `##`. Unterabschnitte innerhalb derselben Folie verwenden `###` und erhalten automatisch eine kleinere Schrift, eine Akzentlinie und zusätzlichen Abstand zum vorherigen Inhaltsblock:

```markdown
## Besondere Situationen

### Ätzende Flüssigkeit

- Sofort mit Wasser spülen

### Elektrischer Strom

- Zuerst den Strom ausschalten
```

Fettdruck wird mit zwei Sternchen geschrieben: `**wichtiger Text**`. Das Präsentationstheme stellt diese Auszeichnung mit einem sichtbaren Schriftgewicht dar.

## Spalten und Hinweisboxen

`layout: columns` ergänzt bestehende Folientypen um zwei bis vier Spalten. Die Metadaten `columns`, `columnWidths`, `columnGap` und `columnTypes` sowie kopierbare Beispiele sind unter [Spaltenlayout](spaltenlayout.md) dokumentiert.

```markdown
<!-- slide
type: theory
category: theory
layout: columns
columns: 2
columnWidths: [65, 35]
columnTypes: [text, image]
-->

## Zwei Perspektiven

Text der ersten Spalte.

<!-- column -->

![Illustration](assets/bild.svg)
```

Semantische Hinweisboxen verwenden Blockquote-Syntax:

```markdown
> [!FRAGE] Diskutiert zu zweit
> Welche Ursache könnt ihr beeinflussen?

> [!HINWEIS|compact]
> Schutzbrille tragen.
```

Alle fünf Typen, Markdown innerhalb der Box und Fehlerregeln stehen unter [Hinweisboxen](hinweisboxen.md).

## Medienlayout

Ein lokales Bild oder Video kann mit `layout: media` den Inhaltsbereich oder die ganze Folie nutzen:

```markdown
<!-- slide
type: image
layout: media
mediaFit: contain
browserFullscreen: true
mediaCaption: "Vollständige Darstellung."
-->

## Darstellung

![Aussagekräftiger Alt-Text](assets/bild.svg)
```

Videos verwenden die eigenständige Direktive `@[video](assets/demo.webm "Zugänglicher Titel")`. Poster, VTT-Untertitel, Bühne, Grössen, Hintergründe, lokale Pfadregeln und alle Standardwerte beschreibt [Medienlayout und Browser-Vollbild](medienlayout.md).

Externe Medien sind standardmässig deaktiviert. YouTube verwendet `@[youtube](https://youtu.be/VIDEO_ID "Zugänglicher Titel")`; direkte HTTPS-Bilder und -Videos verwenden die bekannten Bild- beziehungsweise Videoformen. Opt-in, Host-Allowlist und Datenschutzablauf beschreibt [Externe Medien](externe-medien.md).

## Animationen

Ein Animationskommentar gruppiert die folgenden Markdown-Blöcke:

```markdown
<!-- animation
effect: appear
trigger: click
-->

Dieser Absatz erscheint beim nächsten Klick.

<!-- animation:end -->
```

Die Kurzform lautet `<!-- animation: appear; trigger: click -->`. Unterstützt werden `appear`, `disappear`, `highlight`, `dim` und `grow` sowie `click`, `immediate` und `after-previous`. Einzelne Listenpunkte, ganze Listen, Absätze, vollständige Markdown-Tabellen, Bilder, Hinweisboxen und Inhalte innerhalb einer Spalte können animiert werden. Bei Tabellen stehen die Direktiven vor und nach der vollständigen Tabelle; einzelne Zeilen, Spalten oder Zellen werden nicht separat animiert. Syntax, automatische Ketten, Reset, Fokus, Reduced Motion, Druck und Einschränkungen beschreibt [Animationen aus Markdown](animationen.md).

## Schriftgrössen und automatische Anpassung

Standardmässig gilt `fit: auto`. Normale Titel starten bei 46 px, Fliesstext bei 32 px. Die Automatik reduziert Inhalt höchstens bis 24 px und Titel bis 34 px. Code startet bei 26 px und endet frühestens bei 20 px; Quellen verwenden 21 px bis mindestens 16 px.

```markdown
<!-- slide
type: content
category: theory
section: Unfallursachen
fit: auto
-->
```

Alle Werte sind Pixelzahlen ohne Einheit:

```markdown
<!-- slide
type: content
category: theory
section: Unfallursachen
fit: off
titleSize: 40
contentSize: 27
minTitleSize: 34
minContentSize: 24
-->
```

`contentSize` und `titleSize` sind verbindlich und sperren die jeweilige automatische Verkleinerung unabhängig voneinander. `fit: off` deaktiviert die gesamte Anpassung. Ein verbleibender Überlauf lässt Validierung, Build und Moodle-Export fehlschlagen. Manuelle Werte unter der empfohlenen Mindestgrösse sind erlaubt, erzeugen aber eine Lesbarkeitswarnung. Überfüllte Folien sollten inhaltlich aufgeteilt werden.

Nach der Berechnung kennzeichnet der Renderer jede Folie intern mit `data-fit-status="unchanged"`, `"adjusted"` oder `"overflow"` sowie ursprünglichen und effektiven Pixelgrössen. Diese Attribute sind für Tests bestimmt und erzeugen keine sichtbaren Debug-Elemente.

## Bestehende Fragmente und Lösungen

```markdown
- [fragment] Erster Schritt
- [fragment] Zweiter Schritt

<details>
<summary>Lösung anzeigen</summary>

Die Lösung steht hier.

</details>
```

Die ältere Fragment-Schreibweise bleibt kompatibel. Für neue schrittweise Inhalte die dokumentierte [Animationssyntax](animationen.md) verwenden.

## Bilder, Quellen, Code und Formeln

```markdown
![Aussagekräftiger Alt-Text](assets/grafik.png)

![Kompaktes Porträt](assets/portraet.png){height=90}

![Grafik mit fester Breite und Höhe](assets/grafik.png){width=160 height=100}

<!-- image-source: eigene-grafik -->

```js [1|2-3]
const laenge = 14;
console.log(72 ** laenge);
```

$$n^l$$
```

Direkt hinter einem Markdown-Bild kann die Darstellungsgrösse optional in Pixeln angegeben werden. Unterstützt werden `{width=120}`, `{height=90}` und die Kombination `{width=160 height=100}`. Zwischen Bild und Attributblock darf kein Leerzeichen stehen. Wird nur eine Dimension gesetzt, bleibt das Seitenverhältnis erhalten. Werden beide Dimensionen gesetzt, kann das Bild verzerrt werden. Gültig sind ganze Zahlen von 1 bis 4000; Bilder ohne Attributblock werden wie bisher gerendert.

Bei `layout: media` weiterhin `mediaWidth` und `mediaHeight` im Folien-Metadatenblock verwenden. Die Bildattribute sind für normale Markdown-Bilder gedacht, beispielsweise in Inhalts- und Spaltenfolien, und können zusammen mit den Animationsdirektiven verwendet werden.

Codezeilen werden über reveal-highlight markiert. Formeln werden lokal mit dem reveal-Math-Plugin gerendert. Interne Links können auf HTML-IDs (`[zur Aufgabe](#/folie-5)`) zeigen. Externe Links benötigen die vollständige URL. QR-Codes werden bewusst nicht automatisch erzeugt: Ein lokal erstelltes SVG/PNG kommt in `assets/` und wird wie jedes Bild mit Quelle dokumentiert.

## Vollständiges Minimalbeispiel

```markdown
<!-- slide
type: title
-->
# Passwortsicherheit

---

<!-- slide
type: theory
section: Suchraum
sources: [bsi]
-->
## Länge zählt

Der Suchraum wächst exponentiell. [@bsi]

---

<!-- slide
type: exit-ticket
duration: 3 Minuten
-->
## Exit-Ticket

Formuliere eine Passwortregel.
```

Eigenes HTML bleibt möglichst unverändert erhalten. Skripte sind nur für vertrauenswürdige lokale Interaktionen zulässig.
