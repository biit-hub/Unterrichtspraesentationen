<!-- slide
type: title
section: Abnahme
-->

# Phase 2A – Abnahme

## Spaltenlayouts und Hinweisboxen

<!-- notes
Diese Präsentation enthält ausschliesslich repräsentative Abnahmefälle.
-->

---

<!-- slide
type: content
category: content
section: Regression
-->

## Normale Inhaltsfolie

Diese Folie verwendet keine Phase-2A-Syntax und dient als Regressionstest.

- Der Kopfbereich bleibt unverändert.
- Der Inhalt beginnt an der bisherigen Position.
- Fussbereich, Navigation und Fortschritt bleiben sichtbar.

---

<!-- slide
type: content
category: theory
section: Spalten
layout: columns
columns: 3
columnTypes: [text, text, text]
-->

## Drei gleich breite Spalten

### Beobachten

- gleiche Breite
- oben ausgerichtet

<!-- column -->

### Vergleichen

- eigener Inhalt
- kein Überlauf

<!-- column -->

### Bewerten

- klare Trennung
- gemeinsame Fusszeile

---

<!-- slide
type: info
category: info
section: Hinweisboxen
-->

## Frage, Hinweis und Warnung

> [!FRAGE]
> Sind Titel, Symbol und Inhalt klar erkennbar?

> [!HINWEIS|compact] Kompakter Hinweis
> Die Abstände sind reduziert, aber weiterhin sichtbar.

> [!WARNUNG]
> Kein Inhalt darf hinter Navigation oder Fussbereich verschwinden.

---

<!-- slide
type: content
category: content
section: Spalten
layout: columns
columns: 2
columnWidths: [65, 35]
columnGap: 32
columnTypes: [text, image]
-->

## Text und Bild im Verhältnis 65/35

Die linke Spalte enthält normalen Markdown-Inhalt:

- Text und Listen
- eine semantische Hinweisbox
- eine Quelle innerhalb der Box

> [!HINWEIS|compact] Quelle in einer Spalte
> Diese Zitation muss nummeriert und ins Quellenverzeichnis übernommen werden. [@phase2a-konzept]

<!-- column -->

![Schematische Darstellung eines 65/35-Spaltenlayouts](assets/spalten-65-35.svg)

<!-- image-source: phase2a-grafik -->

---

<!-- slide
type: content
category: content
section: Hinweisboxen
-->

## Falsch und richtig

> [!FALSCH] Nicht zulässig
> Inhalt wird abgeschnitten oder durch einen internen Scrollbereich verborgen.

> [!RICHTIG] Erwartetes Verhalten
> Der Auto-Fit reagiert, oder die Validierung meldet den Überlauf verständlich.

---

<!-- slide
type: theory
category: theory
section: Auto-Fit
fit: auto
-->

## Auto-Fit wird ausgelöst

- Erster Prüfpunkt mit einer bewusst ausführlichen Beschreibung.
- Zweiter Prüfpunkt kontrolliert den verfügbaren Inhaltsbereich.
- Dritter Prüfpunkt berücksichtigt den Kopfbereich.
- Vierter Prüfpunkt berücksichtigt den Fussbereich.
- Fünfter Prüfpunkt berücksichtigt die Reveal-Navigation.
- Sechster Prüfpunkt kontrolliert die ursprüngliche Schriftgrösse.
- Siebter Prüfpunkt kontrolliert die effektive Schriftgrösse.
- Achter Prüfpunkt erwartet eine nachvollziehbare Warnung.
- Neunter Prüfpunkt stellt sicher, dass nichts abgeschnitten wird.
- Zehnter Prüfpunkt bleibt auch nach der Anpassung lesbar.
- Elfter Prüfpunkt kontrolliert die Browserdarstellung.
- Zwölfter Prüfpunkt kontrolliert das Seitenverhältnis.
- Dreizehnter Prüfpunkt kontrolliert das Aktualisierungsdatum.
- Vierzehnter Prüfpunkt kontrolliert den Fortschrittsbalken.
