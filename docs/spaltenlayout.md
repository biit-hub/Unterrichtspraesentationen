# Spaltenlayout

`type`, `category` und `layout` haben getrennte Aufgaben:

- `type` beschreibt den semantischen Folientyp, etwa `theory` oder `assignment`.
- `category` steuert Kategoriesymbol und -beschriftung.
- `layout: columns` ordnet den Inhalt in Spalten an und ist kein eigener Folientyp.

Alle bestehenden Typen und Kategorien funktionieren weiterhin mit `layout: top` oder `layout: center`. Spalten werden nur durch `layout: columns` aktiviert.

## Metadaten

| Eigenschaft | Standard | Erlaubt |
|---|---|---|
| `layout` | typabhängig | für Spalten exakt `columns` |
| `columns` | keiner | ganze Zahl von 2 bis 4 |
| `columnWidths` | gleich breit | positive Zahlen, genau ein Wert pro Spalte, Summe 100 ± 0,01 |
| `columnGap` | `32` | ganze Pixelzahl von 0 bis 96 |
| `columnTypes` | je Spalte `mixed` | `text`, `image` oder `mixed`, genau ein Wert pro Spalte |

Für `columns: n` sind exakt `n - 1` eigenständige Marker `<!-- column -->` nötig. Inhalt vor dem ersten Marker gehört zur ersten Spalte. Die Folienüberschrift bleibt oberhalb des Spaltenrasters. Vier Spalten sind erlaubt, erzeugen wegen der geringen Einzelbreite aber eine Warnung.

Die Breiten werden als Verhältniswerte (`fr`) gerendert. Bei `[65, 35]` entsteht intern `65fr 35fr`; der Spaltenabstand kommt zusätzlich hinzu, ohne einen Prozentüberlauf zu verursachen.

## Zwei gleich breite Textspalten

```markdown
<!-- slide
type: theory
category: theory
section: Unfallursachen
layout: columns
columns: 2
-->

## Gründe für Unfälle

- Fehlende Erfahrung
- Zeitdruck

<!-- column -->

- Unklare Instruktionen
- Defekte Arbeitsmittel
```

## Ungleich breite Text-/Bildspalten

```markdown
<!-- slide
type: content
category: content
section: Unfallursachen
layout: columns
columns: 2
columnWidths: [65, 35]
columnGap: 32
columnTypes: [text, image]
-->

## Gründe für Unfälle

Text, Listen, Quellen und Hinweisboxen.

<!-- column -->

![Illustration](assets/unfallursachen.svg)
<!-- image-source: unfallgrafik -->
```

Eine `image`-Spalte zentriert ein normales Markdown-Bild und skaliert es mit `object-fit: contain` unverzerrt in den verfügbaren Raum. Ein Bild in einer `text`-Spalte sowie umfangreicher Text oder mehrere Bilder in einer `image`-Spalte erzeugen hilfreiche Warnungen. Kurze Bildlegenden bleiben erlaubt. `mixed` eignet sich für kombinierte Inhalte.

## Drei Spalten

```markdown
<!-- slide
type: assignment
category: assignment
section: Vergleich
layout: columns
columns: 3
columnWidths: [34, 33, 33]
columnTypes: [text, mixed, text]
-->

## Vergleicht drei Varianten

Variante A

<!-- column -->

Variante B mit einer Hinweisbox.

> [!HINWEIS|compact]
> Achtet auf die Begründung.

<!-- column -->

Variante C
```

## Auto-Fit und schmale Bildschirme

Der Auto-Fit prüft den gesamten Inhaltsbereich und jede Spalte. Eine überlaufende Einzelspalte kann die Inhaltsschrift bis zur konfigurierten Mindestgrösse reduzieren; die Meldung nennt Foliennummer sowie alte und neue Grösse. Mit manuellem `contentSize` bleibt die Inhaltsschrift verbindlich und die automatische Verkleinerung ist für diese Folie deaktiviert. `titleSize` behält ebenfalls Vorrang vor der Automatik. Verbleibender Überlauf ist ein Fehler mit Spaltennummer und Korrekturhinweis.

Bei einer Browserbreite bis 700 px werden Spalten untereinander gestapelt. Danach läuft die Überlaufprüfung erneut. Passt der gestapelte Inhalt nicht, wird dies gemeldet; es gibt keine internen Standard-Scrollbereiche und keinen still abgeschnittenen Inhalt.

## Typische Fehler

- **Spaltenmarker ohne `layout: columns`:** Layout ergänzen oder Marker entfernen.
- **Falsche Markerzahl:** Bei drei Spalten genau zwei Marker verwenden.
- **Breitensumme nicht 100:** Werte korrigieren, zum Beispiel `[65, 35]`.
- **Falsche Typenzahl:** Genau einen `columnTypes`-Wert pro Spalte angeben.
- **Überlauf:** Inhalt aufteilen, Spaltenbreiten anpassen oder eine manuelle Schriftgrösse entfernen.

Ein Marker in Codeblöcken, Referentennotizen, Codex-Kommentaren, Quellenanweisungen oder verschachtelten Markdown-Bereichen wird nicht als Spaltentrenner ausgewertet. Maximal vier Spalten werden unterstützt. Medienlayouts, Video und Animationen folgen erst in späteren Phasen.
