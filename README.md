# Unterrichtspräsentationen

Dieses private Arbeitsrepository erzeugt einheitliche, offlinefähige reveal.js-Präsentationen aus Markdown und YAML. Jede Präsentation bleibt in ihrem Themenordner; Design, Buildlogik und Dokumentation sind zentral.

## Voraussetzungen und Installation

Erforderlich ist eine aktuelle Node.js-LTS-Version (22.x) mit npm.

```powershell
npm install
```

## Schnellstart

```powershell
npm run manager
npm run presentation:create
npm run presentation:dev -- --path "presentations/beispiel-lernfeld/cybersecurity"
npm run presentation:validate -- --path "presentations/beispiel-lernfeld/cybersecurity"
npm run presentation:build -- --path "presentations/beispiel-lernfeld/cybersecurity"
npm run presentation:moodle -- --path "presentations/beispiel-lernfeld/cybersecurity"
npm run presentation:build-all
```

Wer die Befehle und Präsentationspfade nicht von Hand eingeben möchte, startet mit `npm run manager` die lokale Bedienoberfläche unter `http://127.0.0.1:4175`. Dort lassen sich Präsentation und Status auswählen, Validierung, Dev-Viewer, Build und Moodle-Export starten sowie Windows-Verknüpfungen zu den erzeugten Dateien anlegen. Details stehen in der [Manager-Dokumentation](manager/README.md).

## Markdown-Editor

Der lokale Split-View-Editor zeigt Raw-Markdown und eine folienweise Live-Vorschau nebeneinander. Er versteht die projektspezifischen Kommentare und bietet Autocomplete für Folien-Metadaten sowie einfügbare Bausteine für Hinweisboxen, Spalten, Notizen, Animationen, Medien und weitere Folienelemente.

```powershell
npm run editor
```

Danach `http://127.0.0.1:4174` öffnen. Bedienung, Tastenkürzel und Einschränkungen stehen in der [Editor-Dokumentation](editor/README.md).

Inhalt wird in `slides.md`, Konfiguration in `presentation.yml`, Quellen in `sources.yml` und lokale Medien in `assets/` bearbeitet. `dist/` ist generiert und wird nie manuell geändert. Ein Einzel-Build erneuert nur seinen eigenen Output und sein Build-Datum; `build-all` erneuert alle berücksichtigten Präsentationen.

Produktions-Build, Validierung und Moodle-Export führen eine echte Browserprüfung mit Playwright aus. Sie warten auf Schriften und Bilder, passen überfüllte Folien innerhalb lesbarer Mindestgrössen an und brechen bei verbleibendem Überlauf ab. Nach der Installation muss Chromium einmalig verfügbar gemacht werden:

```powershell
npx playwright install chromium
```

Automatisch angepasste Folien werden mit ursprünglicher und effektiver Schriftgrösse gemeldet. Inhalt darf nicht durch Footer oder Navigation verdeckt werden.

Folien unterstützen zusätzlich automatische Inhaltsverzeichnisse (`type: table-of-contents`), responsive Spalten (`layout: columns`), semantische Markdown-Hinweisboxen, lokale Einzelmedien (`layout: media`), einfache Markdown-Animationen und ausdrücklich freigeschaltete externe Medien mit Click-to-load. Die fünf Effekte `appear`, `disappear`, `highlight`, `dim` und `grow` können per Klick, beim Folieneintritt oder nach der vorherigen Animation ausgelöst werden; vollständige Markdown-Tabellen lassen sich als eine Gruppe animieren. Alle Bausteine sind in Parser, Auto-Fit, Validierung, Browserprüfung und Moodle-Export integriert.

## Dokumentation

- [Erste Präsentation](docs/erste-praesentation.md)
- [Markdown-Syntax](docs/markdown-syntax.md)
- [presentation.yml](docs/presentation-yml.md)
- [Folientypen](docs/folientypen.md)
- [Spaltenlayout](docs/spaltenlayout.md)
- [Hinweisboxen](docs/hinweisboxen.md)
- [Medienlayout und Browser-Vollbild](docs/medienlayout.md)
- [Animationen](docs/animationen.md)
- [Externe Medien](docs/externe-medien.md)
- [Interaktionen](docs/interaktionen.md)
- [Quellen](docs/quellen.md)
- [Befehle](docs/befehle.md)
- [Moodle-Export](docs/moodle-export.md)
- [GitHub Pages](docs/github-pages.md)
- [Fehlerbehebung](docs/troubleshooting.md)
- [Präsentations-Markdown-Editor](editor/README.md)
- [Präsentations-Manager](manager/README.md)
