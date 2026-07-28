<!-- slide
type: title
layout: center
-->

# Wie sicher ist dein Passwort?

## Cybersecurity verstehen und praktisch anwenden

<!-- notes
Mit einer Schätzfrage beginnen: Wie lange braucht ein Computer?
-->

---

<!-- slide
type: section
section: Grundlagen
-->

## Vom Passwort zum Suchraum

Länge schlägt Komplexitätsregeln.

---

<!-- slide
type: learning-goals
section: Grundlagen
-->

## Lernziele

- Ich erkläre, warum längere Passwörter robuster sind.
- Ich vergleiche Suchräume.
- Ich formuliere eine umsetzbare Passwortregel.

---

<!-- slide
type: theory
category: theory
section: Suchraum
sources: [bsi-passwoerter]
-->

## Warum Länge zählt

Bei \(n\) möglichen Zeichen und der Länge \(l\) umfasst der Suchraum:

$$n^l$$

- [fragment] Jedes zusätzliche Zeichen multipliziert den Suchraum.
- [fragment] Wiederverwendung macht selbst starke Passwörter riskant.

> [!HINWEIS|compact]
> Die Länge beeinflusst den möglichen Suchraum. [@bsi-passwoerter]

---

<!-- slide
type: image
category: content
section: Angriff
layout: columns
columns: 2
columnWidths: [38, 62]
columnGap: 32
columnTypes: [text, image]
-->

## Ein vereinfachter Angriff

- Ein Angriff prüft sehr viele mögliche Zeichenfolgen.
- Ein längeres Passwort vergrössert den Suchraum stark.

> [!FRAGE] Kurze Denkpause
> Welche Änderung vergrössert den Suchraum am stärksten?

<!-- column -->

![Ein Schlüssel vor einem Raster möglicher Zeichen](assets/passwort-suchraum.svg)

<!-- image-source: eigene-passwortgrafik -->

---

<!-- slide
type: assignment
section: Anwendung
duration: 12 Minuten
socialForm: Zweiergruppe
submission: Moodle
materials: Computer und Arbeitsblatt
-->

## Auftrag: Vergleicht drei Passwörter

1. Schätzt den Suchraum der Beispiele.
2. Vergleicht Länge und Zeichenvorrat.
3. Formuliert eine allgemeine Regel.

---

<!-- slide
type: code
section: Technischer Blick
-->

## Suchraum berechnen

```js [1|2|4]
function suchraum(zeichen, laenge) {
  return BigInt(zeichen) ** BigInt(laenge);
}
console.log(suchraum(72, 14));
```

Der Code läuft lokal; es werden keine Daten übertragen.

---

<!-- slide
type: interaction
section: Selbstkontrolle
-->

## Welche Wahl ist robuster?

<details>
<summary>Lösung anzeigen</summary>

Eine lange, einmalige Passphrase ist in der Regel robuster als ein kurzes, kompliziert wirkendes Passwort.

</details>

<!-- codex
Diese lokale Interaktion darf keine Daten speichern oder übertragen.
-->

---

<!-- slide
type: summary
section: Abschluss
-->

## Drei Regeln

1. Lang und einmalig.
2. Passwortmanager verwenden.
3. Mehrfaktor-Authentisierung aktivieren.

---

<!-- slide
type: exit-ticket
section: Abschluss
duration: 3 Minuten
socialForm: Einzelarbeit
-->

## Exit-Ticket

Welche konkrete Änderung setzt du heute um – und warum?
