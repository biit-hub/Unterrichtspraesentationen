# Medienlayout und Browser-Vollbild

`layout: media` ergänzt einen bestehenden Folientyp um genau ein dominantes Bild oder Video. Lokale Medien bleiben der Standard; externe Varianten sind ein bewusstes Opt-in und werden in [Externe Medien](externe-medien.md) beschrieben. Es ist kein neuer `type`.

## Bild

```markdown
<!-- slide
type: image
layout: media
mediaFit: contain
mediaWidth: 100
mediaHeight: 100
mediaStage: content
mediaBackground: black
browserFullscreen: true
mediaCaption: "Kurze sichtbare Beschriftung."
-->

## Aussagekräftiger Titel

![Aussagekräftiger Alt-Text](assets/grafik.webp)
<!-- image-source: grafikquelle -->
```

Das Bild verwendet normale Markdown-Syntax und benötigt einen nicht leeren Alt-Text. Erlaubt sind `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` und `.svg`.

## Video

Die Video-Direktive muss allein auf oberster Markdown-Ebene stehen. Der Titel in Anführungszeichen ist Pflicht und wird als zugängliche Bezeichnung verwendet.

```markdown
<!-- slide
type: content
layout: media
browserFullscreen: true
videoControls: true
videoPoster: assets/poster.jpg
videoCaptions: assets/untertitel.vtt
mediaCaption: "Demonstration des Ablaufs."
-->

## Demonstration

@[video](assets/demo.mp4 "Demonstration des sicheren Ablaufs")
```

Erlaubte Videoformate sind `.mp4` und `.webm`; Untertitel müssen als lokale `.vtt`-Datei vorliegen. Videos starten weder automatisch noch stumm. Beim Folienwechsel pausiert die Präsentation Videos der verlassenen Folie. `videoControls: false` ist möglich, erzeugt aber eine Bedienbarkeitswarnung. Ein Video ohne `videoCaptions` erzeugt eine Barrierefreiheitswarnung.

## Metadaten

| Feld | Werte | Standard | Wirkung |
|---|---|---|---|
| `mediaFit` | `contain`, `cover` | `contain` | vollständig zeigen oder Fläche füllen |
| `mediaWidth` | 10–100 | 100 | Medienbreite in Prozent |
| `mediaHeight` | 10–100 | 100 | Medienhöhe in Prozent |
| `mediaStage` | `content`, `slide` | `content` | Inhaltsbereich oder ganze Folie |
| `browserFullscreen` | `true`, `false` | `false` | echte Browser-Fullscreen-Schaltfläche |
| `mediaBackground` | `black`, `transparent`, `theme` | `black` | Hintergrund der Medienfläche |
| `videoControls` | `true`, `false` | `true` | native Videobedienung |
| `videoPoster` | lokales Bild | – | Vorschaubild des Videos |
| `videoCaptions` | lokale `.vtt`-Datei | – | Untertitelspur |
| `mediaCaption` | kurzer Text/Inline-Markdown | – | sichtbare Kurzbeschriftung |

`mediaStage: content` respektiert Header, Titel, Footer und Navigation. `mediaStage: slide` füllt die Folie und blendet Header, Titel, Footer, Fortschritt sowie die lokale Quellenzeile aus; die zentrale Quellenfolie bleibt erhalten. Die Browser-Vollbild-Schaltfläche ist eine echte Nutzeraktion und wird ausgeblendet, wenn die Fullscreen API nicht verfügbar ist. Im Druck erscheint sie nie.

Der schwarze Hintergrund bleibt der Standard. Für transparente PNG- oder SVG-Dateien mit dunklen Inhalten kann er pro Folie deaktiviert werden:

```yaml
layout: media
mediaStage: slide
mediaBackground: transparent
```

Bei `mediaStage: slide` gilt der gewählte Hintergrund auch für die gesamte Folienfläche. `transparent` zeigt deshalb den normalen Folienhintergrund; `theme` verwendet die Akzentfarbe und `black` die schwarze Medienbühne.

## Dateien und Grenzen

Lokale Medienpfade sind relativ zum Präsentationsordner, verwenden `/`, müssen exakt zur Gross-/Kleinschreibung der Datei passen und dürfen den Ordner nicht mit `..` verlassen. Externe URLs sind nur mit Opt-in, exakter Allowlist und Click-to-load erlaubt. `data:`-URLs und absolute Pfade bleiben unzulässig. Lokale Assets werden inklusive Poster und VTT in Build und Moodle-ZIP kopiert.

Ab 25 MB pro lokalem Medium wird eine Kompressionswarnung ausgegeben; ab 100 MB für das fertige Moodle-ZIP ebenfalls. Für Web/Moodle eignen sich kurze, passend aufgelöste MP4-/WebM-Dateien. Extern wird ausschliesslich YouTube als Plattform unterstützt; allgemeine Audioplayer, Galerien, Animationen, zeitgesteuerte Abläufe oder Medien-Fragmente bleiben ausserhalb des Umfangs.

Eine Medienfolie enthält höchstens eine Überschrift, exakt ein Primärmedium sowie optional Kurzbeschriftung und Quellenangaben. Weitere sichtbare Inhaltsblöcke gehören auf eine eigene Folie.
