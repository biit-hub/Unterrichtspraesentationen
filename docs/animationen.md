# Animationen aus Markdown

Animationen werden als verständliche Kommentare um sichtbare Markdown-Blöcke gesetzt. Jeder Bereich ist genau eine logische Animationsgruppe. Folientitel, Header, Footer, Quellenverzeichnis, Codeblöcke, eigenes Roh-HTML und Medienkomponenten werden nicht animiert. Vollständige Markdown-Tabellen können als eine Gruppe animiert werden.

## Syntax

Die kanonische mehrzeilige Form:

```markdown
<!-- animation
effect: appear
trigger: click
-->

Dieser Inhalt erscheint beim nächsten Klick.

<!-- animation:end -->
```

Die kompakte Form:

```markdown
<!-- animation: appear; trigger: click -->
Dieser Inhalt gehört zur gleichen strukturierten Syntax.
<!-- animation:end -->
```

Ein neuer Start beendet die vorherige Gruppe automatisch. Ein offener Bereich endet am Folienende oder spätestens an einer Spaltengrenze. Ein `animation:end` in der nächsten Spalte ist deshalb ein Fehler: Die vorherige Gruppe wurde bereits automatisch geschlossen. Bereiche werden nicht verschachtelt.

## Effekte

| Effekt | Verhalten |
|---|---|
| `appear` | reserviert seinen Platz und erscheint weich |
| `disappear` | ist zuerst sichtbar und verschwindet ohne Layoutsprung |
| `highlight` | erhält Hintergrund und Rahmen als deutliche Hervorhebung |
| `dim` | tritt mit zentral festgelegter, weiterhin lesbarer Deckkraft zurück |
| `grow` | wird aus Überlaufschutz ohne geometrische Skalierung deutlich betont |

`highlight` akzeptiert optional `color: accent`, `yellow`, `green`, `red` oder `blue`. Standard ist `accent`. `color` ist bei allen anderen Effekten ungültig.

## Trigger und Reihenfolge

| Trigger | Verhalten |
|---|---|
| `click` | eigener Reveal-Weiter-Schritt; Standard |
| `immediate` | startet beim Aktivieren und erneut beim Wiederöffnen der Folie |
| `after-previous` | startet nach dem tatsächlichen Übergangsende der direkt vorherigen Gruppe |

`click` verwendet native Reveal-Fragmente. Dadurch funktionieren Vorwärts-, Rückwärts- und Direktnavigation mit der vorhandenen Präsentationsnavigation. `immediate` wird bei jedem Folieneintritt zurückgesetzt und erneut ausgeführt. `after-previous` darf nicht die erste Gruppe einer Folie sein und kann lineare Ketten bilden. Beim Verlassen der Folie wird eine laufende Kette abgebrochen.

Es gibt keine Autorenangaben für Verzögerungen, Timer oder Einzeldauern. Optional kann die globale visuelle Übergangsdauer in `presentation.yml` gesetzt werden:

```yaml
animations:
  durationMs: 350
```

Erlaubt sind 100 bis 1000 ms; Standard sind 350 ms. Dies ist kein zeitbasierter Trigger.

## Schrittweise Liste

```markdown
<!-- animation: appear; trigger: click -->
- Erster Punkt

<!-- animation: appear; trigger: click -->
- Zweiter Punkt

<!-- animation: appear; trigger: click -->
- Dritter Punkt

<!-- animation:end -->
```

Der Build erzeugt daraus eine zusammengehörige semantische Liste mit einzeln animierten Listenelementen. Das funktioniert auch für geordnete Listen. Eingerückte Unterpunkte gehören zum animierten übergeordneten Punkt.

Eine ganze Liste wird als eine Gruppe animiert:

```markdown
<!-- animation
effect: appear
trigger: click
-->

- Punkt A
- Punkt B
- Punkt C

<!-- animation:end -->
```

## Automatische Folge nach Klick

```markdown
<!-- animation: appear; trigger: click -->
Die Ausgangslage erscheint beim Klick.

<!-- animation: highlight; trigger: after-previous; color: yellow -->
Diese Kernaussage wird anschliessend automatisch hervorgehoben.

<!-- animation: dim; trigger: after-previous -->
Das weniger wichtige Beispiel tritt danach in den Hintergrund.

<!-- animation:end -->
```

## Hinweisbox

```markdown
<!-- animation
effect: appear
trigger: click
-->

> [!FRAGE]
> Welche Massnahme würdet ihr zuerst umsetzen?

<!-- animation:end -->
```

Die Hinweisbox bleibt semantisch erhalten. Bilder und Quellenmarker können ebenfalls Teil einer Gruppe sein.

## Tabelle

Eine vollständige Markdown-Tabelle kann als eine Gruppe animiert werden:

```markdown
<!-- animation: appear; trigger: click -->
| Notfall | Nummer |
| --- | ---: |
| Sanität | **144** |
| Polizei | **117** |
<!-- animation:end -->
```

Die Direktiven müssen ausserhalb der Tabelle stehen. Einzelne Zeilen, Spalten oder Zellen werden nicht separat animiert.

## Spalten

Animationen bleiben immer in ihrer Spalte. Die Reihenfolge folgt der Lesereihenfolge: erste Spalte von oben nach unten, danach die zweite Spalte. Ein offener Bereich wird am `<!-- column -->`-Marker automatisch beendet.

```markdown
<!-- animation: appear; trigger: click -->
Linker Schritt.

<!-- column -->

<!-- animation: highlight; trigger: click; color: blue -->
Rechter Schritt.
<!-- animation:end -->
```

## Layout, Auto-Fit und Barrierefreiheit

Verborgene Inhalte bleiben im DOM und reservieren ihren Platz. Auto-Fit misst deshalb den vollständigen Inhalt unabhängig vom Animationszustand. `appear` und `disappear` verschieben keine Nachbarelemente. `grow` verwendet eine sichere Rahmen-/Hintergrundbetonung, weil geometrisches Skalieren insbesondere in schmalen Spalten Grenzen überschreiten kann.

Noch nicht erschienene und bereits verschwundene Links oder Bedienelemente sind `inert`, erhalten `aria-hidden` und sind nicht fokussierbar. Beim Rückwärtsnavigieren wird ihre ursprüngliche Fokussierbarkeit wiederhergestellt. `prefers-reduced-motion` verkürzt den visuellen Übergang nahezu vollständig, behält aber alle didaktischen Klickschritte.

In Druck und PDF sind alle Inhalte sichtbar und normal lesbar: kein ausgeblendeter Inhalt, keine reduzierte Deckkraft und keine Vergrösserung.

## Bestehende Reveal-Fragmente

Manuell geschriebenes HTML mit `fragment` sowie die ältere Schreibweise `- [fragment] …` bleiben erhalten. Eine Mischung mit Markdown-Animationen auf derselben Folie erzeugt eine Warnung, da die kombinierte Reihenfolge nicht für alle individuellen HTML-Strukturen garantiert werden kann. Für neue Inhalte die Animationssyntax dieser Seite verwenden.

## Einschränkungen

Nicht unterstützt werden frei definierbare Verzögerungen oder Einzeldauern, Timer, automatisch fortlaufende Präsentationen, Bewegungspfade, eigene CSS-Effekte, Folienübergänge, Animationen in Videos, Medienkomponenten von `layout: media`, einzelne Tabellenzeilen, -spalten oder -zellen, Codeblöcke oder Teile von Roh-HTML. Medienfolien selbst sowie Browser-Vollbild, Video, Poster und VTT bleiben unverändert funktionsfähig.
