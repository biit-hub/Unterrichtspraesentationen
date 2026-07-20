# GitHub Pages

Der Workflow `.github/workflows/pages.yml` installiert reproduzierbar mit `npm ci`, testet, baut nur `published`-Präsentationen und lädt ausschließlich `dist/` als Pages-Artefakt hoch.

Einmalig im GitHub-Repository:

1. **Settings → Pages → Build and deployment → Source: GitHub Actions** wählen.
2. Workflow-Berechtigungen prüfen.
3. In den Branch `main` pushen oder den Workflow manuell starten.

Ein privates Repository garantiert nicht, dass die Pages-Website privat ist; Verfügbarkeit hängt zudem vom GitHub-Tarif ab. Niemals personenbezogene Daten, Lösungen, interne Schuldokumente oder geschützte Manuskripte in veröffentlichte Präsentationen aufnehmen. `draft`, `review` und `archived` werden nicht automatisch publiziert.
