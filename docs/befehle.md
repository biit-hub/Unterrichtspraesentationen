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

Ein Einzel-Build verändert ausschließlich `dist/<lernfeld>/<thema>/` und setzt dort das Schweizer Aktualisierungsdatum nach `Europe/Zurich`. `build-all` baut bewusst alle ausgewählten Präsentationen neu. Moodle führt unmittelbar vorher einen Einzel-Build aus und übernimmt dessen Datum.
