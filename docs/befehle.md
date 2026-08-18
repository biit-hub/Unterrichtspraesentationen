# Befehle

| Zweck | Befehl |
|---|---|
| Grafischer Präsentations-Manager | `npm run manager` |
| Markdown-Editor | `npm run editor` |
| Erstellen | `npm run presentation:create` |
| Vorschau | `npm run presentation:dev -- --path "presentations/lernfeld/thema"` |
| Validieren | `npm run presentation:validate -- --path "presentations/lernfeld/thema"` |
| Einzeln bauen | `npm run presentation:build -- --path "presentations/lernfeld/thema"` |
| Moodle-ZIP | `npm run presentation:moodle -- --path "presentations/lernfeld/thema"` |
| Veröffentlichte bauen | `npm run presentation:build-all` |
| Alle Status bauen | `npm run presentation:build-all -- --all` |
| Tests | `npm test` |
| Referenzscreenshots | `npm run presentation:visual-check -- --path "presentations/lernfeld/thema"` |

Ein Einzel-Build verändert ausschließlich `dist/<lernfeld>/<thema>/` und setzt dort das Schweizer Aktualisierungsdatum nach `Europe/Zurich`. `build-all` baut bewusst alle ausgewählten Präsentationen neu. Moodle führt unmittelbar vorher einen Einzel-Build aus und übernimmt dessen Datum.

`presentation:validate` validiert zuerst Markdown/YAML und baut danach in einen temporären Ordner für die Browserprüfung. Der temporäre Output wird gelöscht; ein bestehendes Präsentations-Build und dessen Datum bleiben unverändert. Build und Moodle-Export verwenden dieselbe visuelle Prüfung. Voraussetzung:

```powershell
npx playwright install chromium
```

`presentation:visual-check` erzeugt Vergleichsbilder für 1920×1080, 1280×720 und 390×844 unter `dist/qa/phase-2a/`. Der Hochformat-Viewport prüft insbesondere, ob Spalten unterhalb von 700 px gestapelt werden.

Der lokale Markdown-Editor läuft standardmässig unter `http://127.0.0.1:4174`. Seine Bedienung und der Schreibassistent sind unter [Präsentations-Markdown-Editor](../editor/README.md) dokumentiert.

Der lokale Präsentations-Manager läuft standardmässig unter `http://127.0.0.1:4175`. Er stellt die Einzelbefehle grafisch bereit, startet Dev-Viewer und Editor, pflegt den Status in `presentation.yml` und erstellt Windows-Verknüpfungen zu vorhandenen HTML- und Moodle-Ausgaben. Die vollständige Bedienung steht unter [Präsentations-Manager](../manager/README.md).
