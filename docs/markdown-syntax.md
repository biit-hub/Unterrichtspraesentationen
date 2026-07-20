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

Slide- und Codex-Kommentare werden entfernt. Notes werden unsichtbare reveal.js-Referentennotizen. `type` steuert Aufbau/Layout, `category` Icon und Beschriftung.

## Fragmente und Lösungen

```markdown
- [fragment] Erster Schritt
- [fragment] Zweiter Schritt

<details>
<summary>Lösung anzeigen</summary>

Die Lösung steht hier.

</details>
```

## Bilder, Quellen, Code und Formeln

```markdown
![Aussagekräftiger Alt-Text](assets/grafik.png)

<!-- image-source: eigene-grafik -->

```js [1|2-3]
const laenge = 14;
console.log(72 ** laenge);
```

$$n^l$$
```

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
