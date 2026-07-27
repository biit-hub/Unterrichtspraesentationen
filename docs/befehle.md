# Befehle

| Zweck | Befehl |
|---|---|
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
