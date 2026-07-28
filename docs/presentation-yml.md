# Referenz: `presentation.yml`

## Pflichtfelder

```yaml
title: Wie sicher ist dein Passwort?
learningField: Beispiel-Lernfeld
topic: Cybersecurity
status: draft
```

`status` erlaubt `draft` (Bearbeitung), `review` (Kontrolle), `published` (Pages) oder `archived` (inaktiv). Nur `published` wird standardmäßig durch `build-all` veröffentlicht.

## Optionale Felder

`subtitle`, `description` und `tags` beschreiben die Präsentation. `theme` kann globale Designwerte überschreiben:

```yaml
subtitle: Sicher handeln
description: Einführung
tags: [security, passwörter]
theme:
  transition: fade
sources:
  enabled: true
  generateSlides: true
  showImageAttribution: true
  showSlideReferences: true
animations:
  durationMs: 350
externalMedia:
  enabled: false
  privacyMode: click-to-load
  allowedHosts: []
```

Globale Standards in `config/defaults.yml`: `author`, `language`, `theme.name`, `theme.aspectRatio`, `theme.transition`, `animations.durationMs`, `externalMedia`, `publishing.onlyPublished` und die vier Quellenoptionen. Lokale Werte überschreiben nur den entsprechenden Bereich. `animations.durationMs` legt ausschliesslich die visuelle Übergangsdauer fest und erlaubt ganze Werte von 100 bis 1000 ms; es ist kein Timer oder Trigger.

Externe Medien sind über `externalMedia.enabled: false` standardmässig aus. Bei Aktivierung ist in Phase 4 ausschliesslich `privacyMode: click-to-load` erlaubt. `allowedHosts` gibt direkte Bild- und Videohosts exakt frei; YouTube wird separat streng geprüft. Details: [Externe Medien](externe-medien.md).

Autor, Sprache, reveal.js-Version, Standarddesign, Seitenverhältnis, Ausgabepfad, Pages-Adresse und Aktualisierungsdatum müssen nicht lokal gepflegt werden. Das Datum wird beim Build ausschließlich im Output berechnet. Häufige Fehler sind ein fehlendes Pflichtfeld, falsche Einrückung oder ein unbekannter Status; die Validierung nennt Datei, Feld und Korrektur.

Die Einstellungen `fit`, `titleSize`, `contentSize`, `minTitleSize`, `minContentSize`, `layout`, `columns`, `columnWidths`, `columnGap` und `columnTypes` gehören nicht in `presentation.yml`, sondern in den Metadatenblock der jeweiligen Folie. Damit bleiben bewusste Ausnahmen lokal und die zentralen lesbaren Standards verbindlich.
