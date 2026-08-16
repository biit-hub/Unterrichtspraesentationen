# Folientypen

`type` bestimmt die semantische Rolle, `category` ausschliesslich Icon und Kategorietext, `layout` die Anordnung des Inhalts. Eine explizite Kategorie überschreibt den Standard. `layout: columns` und `layout: media` sind keine Folientypen; sie ergänzen bestehende Typen und Kategorien.

| Typ | Zweck | Standardkategorie | Layout | Didaktischer Einsatz |
|---|---|---|---|---|
| `title` | Einstieg | content | center | Titel und Leitfrage |
| `section` | Abschnittswechsel | content | center | Orientierung |
| `table-of-contents` | Inhaltsverzeichnis | content | top | automatische Kapitelübersicht |
| `content` | allgemeiner Inhalt | content | top | Erklärung/Beispiel |
| `learning-goals` | Lernziele | learning-goals | top | überprüfbare Ziele |
| `assignment` | Arbeitsauftrag | assignment | top | klare Handlungen |
| `info` | Merksatz | info | top | eine Kernaussage |
| `theory` | Lehrvortrag | theory | top | Begriffe/Modelle |
| `code` | Quellcode | theory | top | kleine Ausschnitte |
| `image` | visuelles Beispiel | content | top | ein dominantes Bild |
| `interaction` | lokale Aktivität | assignment | top | Aktivierung |
| `summary` | Sicherung | content | top | wenige Kernpunkte |
| `exit-ticket` | Reflexion | assignment | top | kurze Diagnose |

## Kopierbare Beispiele

```markdown
<!-- slide
type: title
-->
# Titel
## Untertitel
```

```markdown
<!-- slide
type: section
section: Neues Kapitel
-->
## Neues Kapitel
```

```markdown
<!-- slide
type: table-of-contents
section: Übersicht
-->
## Inhaltsverzeichnis
```

`table-of-contents` sammelt automatisch alle folgenden Kapitel aus Folien mit `type: section`. Unter jedem Kapitel erscheinen eingerückt die Folientitel bis zum nächsten Kapitel. Direkt aufeinanderfolgende identische Folientitel werden nur einmal aufgeführt; Foliennummern werden nicht angezeigt. Die Einträge verlinken auf die zugehörigen Folien.

```markdown
<!-- slide
type: content
category: theory
section: Grundlagen
-->
## Erklärung
Text und Beispiel.
```

```markdown
<!-- slide
type: learning-goals
section: Einstieg
-->
## Lernziele
- Ich kann …
```

```markdown
<!-- slide
type: assignment
section: Übung
duration: 15 Minuten
socialForm: Zweiergruppe
submission: Moodle
materials: Computer
-->
## Auftrag
1. Analysiert …
```

```markdown
<!-- slide
type: info
section: Merksatz
-->
## Wichtig
Länge ist entscheidend.
```

```markdown
<!-- slide
type: theory
section: Modell
sources: [quelle]
-->
## Theorie
Ein Modell erklärt …
```

```markdown
<!-- slide
type: code
section: Beispiel
-->
## Code
```js
console.log("lokal");
```
```

```markdown
<!-- slide
type: image
section: Beispiel
-->
## Darstellung
![Alt-Text](assets/bild.png)
<!-- image-source: bildquelle -->
```

```markdown
<!-- slide
type: interaction
section: Kontrolle
-->
## Prüfe dich
<details><summary>Lösung</summary>Antwort</details>
```

```markdown
<!-- slide
type: summary
section: Sicherung
-->
## Zusammenfassung
- Kernpunkt eins
- Kernpunkt zwei
```

```markdown
<!-- slide
type: exit-ticket
section: Abschluss
duration: 3 Minuten
socialForm: Einzelarbeit
-->
## Exit-Ticket
Was nimmst du mit?
```

Für `title`/`section` möglichst wenig Text verwenden. Inhalts- und Theorieblöcke bei Überfüllung teilen. Aufträge beginnen mit einem Verb und enthalten ein sichtbares Ergebnis.

## Fit-Standardwerte nach Folientyp

| Folieninhalt | Standard | Untergrenze |
|---|---:|---:|
| Titel normaler Folien | 46 px | 34 px |
| Inhalt und Listen | 32 px | 24 px |
| Code | 26 px | 20 px |
| Quellen | 21 px | 16 px |
| Titel-/Abschnittsüberschrift | 58 px | 40 px |
| Labels | mindestens 16 px | 16 px |

`title` und `section` bleiben mit `layout: center` vertikal zentriert. Alle normalen Folien verwenden `layout: top`; ihre Titel beginnen unabhängig von der effektiven Inhaltsschrift an derselben oberen Position.

Für zwei bis vier Spalten kann der typabhängige Layoutstandard pro Folie mit `layout: columns` überschrieben werden. Syntax, Breiten, Spaltentypen und Responsive-Verhalten beschreibt [Spaltenlayout](spaltenlayout.md).

Für genau ein dominantes lokales Bild oder Video steht `layout: media` zur Verfügung. `mediaStage: content` respektiert die normale Folienstruktur, `mediaStage: slide` verwendet die ganze Bühne. Syntax, Barrierefreiheit und Vollbild beschreibt [Medienlayout und Browser-Vollbild](medienlayout.md).
