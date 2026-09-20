<!-- slide
type: title
-->

# Prozesse verstehen und gestalten

---

<!-- slide
type: learning-goals
section: Einstieg
-->

## Lernziele

Nach dieser Unterrichtseinheit kann ich …

- Arbeitsschritte eines betrieblichen Prozesses erkennen und in eine sinnvolle Reihenfolge bringen.  
  (LZ_9157)

- einen Arbeitsablauf mit einem Flussdiagramm oder Swimlane-Diagramm darstellen.  
  (LZ_9156)

- Rollen, Verantwortlichkeiten und Schnittstellen in einem Prozess erkennen und darstellen.  
  (LZ_9157 / LZ_9156)

- entscheiden, ob für einen Prozess ein Flussdiagramm oder ein Swimlane-Diagramm geeignet ist.  
  (LZ_9156)

- erste mögliche Schwachstellen in einem Arbeitsablauf erkennen.  
  (LZ_9155)

---

<!-- slide
type: table-of-contents
section: Übersicht
contentSize: 24
-->

## Inhalt

---

<!-- slide
type: section
-->

## Arbeitsprozesse

Vom eigenen Lehrbeginn zum Prozessdenken

---

<!-- slide
type: assignment
section: Einstieg
socialForm: Partnerarbeit
duration: 10 Minuten
contentSize: 27
-->

## Eigener Weg in den Lehrbetrieb

Diskutiert zu zweit euren Weg in den Lehrbetrieb.

> [!FRAGE]
> Was musste zwischen der Zusage für eure Lehrstelle und dem Zeitpunkt, an dem ihr einigermassen selbstständig arbeiten konntet, alles passieren? Und wer war daran beteiligt?

| Phase | Leitfragen |
|---|---|
| Schnuppern / Bewerbung | Wie kam der Kontakt zustande? Wer war beteiligt? |
| Lehrvertrag | Was geschah bis zur Vertragsunterzeichnung? |
| Vor Lehrbeginn | Welche Informationen habt ihr erhalten? Was musstet ihr liefern? |
| Erster Arbeitstag | Wer hat euch empfangen? Was wurde vorbereitet und erklärt? |
| Erste Woche(n) | Welche Einführungen gab es? Welche Personen oder Abteilungen waren beteiligt? |
| Arbeitsalltag | Ab wann konntet ihr zunehmend selbstständig arbeiten? |

---

<!-- slide
type: content
section: Einstieg
contentSize: 24
-->

## Sammlung im Plenum

Wir sammeln eure Beispiele in drei Kategorien:

<link rel="stylesheet" href="assets/process-collection.css">

<div class="process-collection" data-process-collection>
  <div class="process-toolbar">
    <button type="button" data-export-csv>CSV exportieren</button>
    <button type="button" data-export-md>Markdown kopieren</button>
    <button type="button" data-clear>Sammlung löschen</button>
  </div>
  <div class="process-columns">
    <div class="process-category">
      <h3>Tätigkeiten</h3>
      <div class="entry-row">
        <input type="text" placeholder="Begriff eingeben" aria-label="Tätigkeit eingeben" data-input="tasks">
        <button type="button" aria-label="Tätigkeit hinzufügen" data-add="tasks">+</button>
      </div>
      <ul data-list="tasks"></ul>
    </div>
    <div class="process-category">
      <h3>Beteiligte</h3>
      <div class="entry-row">
        <input type="text" placeholder="Begriff eingeben" aria-label="Beteiligte eingeben" data-input="people">
        <button type="button" aria-label="Beteiligte hinzufügen" data-add="people">+</button>
      </div>
      <ul data-list="people"></ul>
    </div>
    <div class="process-category">
      <h3>Übergaben / Informationen</h3>
      <div class="entry-row">
        <input type="text" placeholder="Begriff eingeben" aria-label="Übergabe oder Information eingeben" data-input="handover">
        <button type="button" aria-label="Übergabe oder Information hinzufügen" data-add="handover">+</button>
      </div>
      <ul data-list="handover"></ul>
    </div>
  </div>
</div>

<script src="assets/process-collection.js"></script>

---

<!-- slide
type: content
section: Theorie
-->

## Onboarding – kurz erklärt

> **Onboarding** bedeutet:  
> Strukturierte Einführung und Einarbeitung neuer Mitarbeitender in ein Unternehmen.

Dabei sind oft mehrere Personen oder Abteilungen beteiligt:

- **Personalwesen**
- **IT**
- **Buchhaltung**
- **Vorgesetzte**
- **Team**
- **neue Mitarbeitende**

---

<!-- slide
type: info
section: Theorie
-->

## Wichtig für die nächsten Lektionen

In den kommenden Lektionen geht es **nicht hauptsächlich um Onboarding**.

Onboarding ist nur unser Beispiel, weil ihr damit bereits eigene Erfahrungen gemacht habt.

> Das eigentliche Thema sind **betriebliche Prozesse**.

---

<!-- slide
type: content
section: Theorie
-->

## Grundbegriffe eines Prozesses

| Begriff | Bedeutung |
|---|---|
| **Prozess** | Mehrere zusammenhängende Tätigkeiten führen zu einem bestimmten Ergebnis. |
| **Arbeitsschritt** | Eine einzelne Tätigkeit innerhalb eines Prozesses. |
| **Rolle / Verantwortlichkeit** | Person oder Stelle, die für einen Arbeitsschritt zuständig ist. |
| **Schnittstelle** | Informationen, Material oder Verantwortung werden übergeben. |
| **Entscheidung** | Der weitere Ablauf hängt von einer Bedingung ab. |
| **Reihenfolge** | Arbeitsschritte erfolgen in einer sinnvollen oder notwendigen Abfolge. |

---

<!-- slide
type: content
category: theory
section: Theorie
-->

## Beispiel: Pizza bestellen

**Beteiligte Rollen**

- Kunde
- Pizzeria
- Lieferdienst

**Prozessziel**

> Der Kunde erhält die bestellte Pizza.

> [!FRAGE]
> Welche Arbeitsschritte gibt es beim Bestellen einer Pizza bis zur Lieferung?

---

<!-- slide
type: theory
section: Theorie
-->

## Prozess: Pizza bestellen

→ Kunde wählt Pizza  
→ Bestellung senden  
→ Pizzeria erhält Bestellung  
→ Lieferung möglich?  
→ Pizza herstellen  
→ Pizza verpacken  
→ Lieferdienst übernimmt  
→ Pizza ausliefern  
→ Kunde erhält Pizza

---

<!-- slide
type: image
section: Theorie
layout: media
mediaFit: contain
mediaWidth: 100
mediaHeight: 100
mediaStage: content
mediaBackground: transparent
browserFullscreen: true
-->

## Flussdiagramm: Pizza bestellen

![Flussdiagramm des Prozesses einer Pizzabestellung](assets/flussdiagramm-pizzabestellung.png)

<!-- image-source: flussdiagramm-pizzabestellung -->

---

<!-- slide
type: image
section: Theorie
layout: media
mediaFit: contain
mediaWidth: 100
mediaHeight: 100
mediaStage: content
mediaBackground: transparent
browserFullscreen: true
-->

## Swimlane-Diagramm: Pizza bestellen

![Swimlane-Diagramm der Pizzabestellung mit den Rollen Kunde, Pizzeria und Lieferdienst](assets/swimlane-pizzabestellung.png)

<!-- image-source: swimlane-pizzabestellung -->

---

<!-- slide
type: content
section: Theorie
-->

## Begriffe am Pizza-Beispiel

| Begriff | Beispiel |
|---|---|
| **Prozess** | Pizza bestellen und erhalten |
| **Arbeitsschritt** | Pizza herstellen |
| **Rolle** | Kunde, Pizzeria, Lieferdienst |
| **Schnittstelle** | Bestellung wird vom Kunden an die Pizzeria übergeben |
| **Entscheidung** | Ist eine Lieferung möglich? |
| **Reihenfolge** | Erst bestellen, dann herstellen, dann liefern |

---

<!-- slide
type: info
section: Theorie
-->

## Schnittstellen sind besonders wichtig

An Schnittstellen wird etwas übergeben:

- Informationen
- Material
- Verantwortung

Beispiele:

| Übergabe | Von | An |
|---|---|---|
| Bestellung | Kunde | Pizzeria |
| fertige Pizza | Pizzeria | Lieferdienst |
| gelieferte Pizza | Lieferdienst | Kunde |

> Viele Fehler entstehen dort, wo Informationen unklar, unvollständig oder zu spät übergeben werden.

---

<!-- slide
type: assignment
section: Prozessdiagramme
socialForm: Einzelarbeit
materials: Moodle
duration: 15 Minuten
-->

## Moodle-Theorieblock

Bearbeite im Moodle die Lektion:

**Flussdiagramm und Swimlane-Diagramm – Theorie**

### Auftrag

1. Lies die Theorie zum Flussdiagramm.
2. Lies die Theorie zum Swimlane-Diagramm.
3. Vergleiche beide Darstellungsformen.
4. Beantworte die Kontrollfragen.

> [!HINWEIS]
> Bei einer falschen Antwort kannst du die Frage nochmals beantworten.

---

<!-- slide
type: content
section: Firmensimulation
classes: [auronix-brand-slide]
layout: columns
columns: 2
columnWidths: [30, 70]
columnTypes: [image, text]
contentSize: 30
minTitleSize: 30
minContentSize: 20
-->

<link rel="stylesheet" href="assets/auronix-brand.css">

## Auronix Systems AG

![Logo der Auronix Systems AG](assets/auronix-systems-ag-logo.png)

<!-- image-source: auronix-logo -->

<!-- column -->

Die **Auronix Systems AG** ist ein Schweizer Unternehmen der MEM-Industrie.

Sie entwickelt, produziert und vertreibt technische Produkte und Baugruppen für Industrie- und Gewerbekunden.

### Rollen in der Simulation

| Rolle | Bedeutung |
|---|---|
| **Lehrperson** | Geschäftsleitung / Auftraggeber |
| **Lernende** | Mitarbeitende in Projektteams |

> [!HINWEIS]
> Es geht nicht darum, die Firma auswendig zu kennen. Die Firma dient als gemeinsamer Rahmen für unsere Prozessaufgaben.

---

<!-- slide
type: section
section: Firmensimulation
classes: [auronix-brand-slide]
layout: columns
columns: 2
columnWidths: [36, 64]
columnTypes: [image, text]
-->

## Willkommen bei der Auronix Systems AG

![Logo der Auronix Systems AG](assets/auronix-systems-ag-logo.png)

<!-- image-source: auronix-logo -->

<!-- column -->

Ihr arbeitet ab heute als Projektteams in unserer fiktiven Firma.

### Gruppeneinteilung

Die Projektteams werden über **Süssigkeiten** gebildet:

> Lernende mit der gleichen Sorte Süssigkeit gehören zum gleichen Projektteam.

---

<!-- slide
type: assignment
section: Firmensimulation
socialForm: Projektteam
materials: Moodle, Visual Paradigm
duration: 30 Minuten
-->

## Lernübung: Der ideale erste Arbeitstag

Bearbeitet im Moodle die Aufgabe:

**Lernübung – Der ideale erste Arbeitstag**

Erstellt im Projektteam:

1. ein **Swimlane-Diagramm** für den gesamten ersten Arbeitstag
2. ein **Flussdiagramm** für einen ausgewählten Arbeitsschritt

### Anforderungen

**Swimlane:** 8–12 Schritte, mind. 4 Rollen, mind. 2 Schnittstellen, mind. 1 Entscheidung  
**Flussdiagramm:** Start, Ende, Tätigkeiten, mind. 1 Entscheidung

---
