# Fehlerbehebung

- **`node`/`npm` nicht gefunden:** Node.js 22 LTS installieren und PowerShell neu öffnen.
- **YAML-Fehler:** Einrückung mit Leerzeichen prüfen; URL, ISBN und Datum in Anführungszeichen setzen.
- **Quelle fehlt:** Schlüssel in `slides.md` und `sources.yml` exakt abgleichen.
- **Bild fehlt:** Pfad relativ zum Themenordner schreiben, etwa `assets/bild.png`.
- **Folie überfüllt:** Inhalt teilen oder sparsam `classes: [compact]` verwenden.
- **Folie wurde automatisch angepasst:** Die Warnung nennt Standard- und effektive Schriftgrösse. Bei häufiger oder starker Verkleinerung Inhalt aufteilen.
- **Visuelle Überlaufprüfung fehlgeschlagen:** `fit: auto` verwenden, Inhalt teilen oder eine bewusst kleinere manuelle Grösse setzen. `dist/` niemals direkt korrigieren.
- **Manuelle Schrift läuft über:** `contentSize` beziehungsweise `titleSize` ist verbindlich und wird nicht weiter verkleinert. Wert entfernen, bewusst verkleinern oder Folie teilen.
- **Spaltenmarker ohne Spaltenlayout:** `layout: columns` und einen gültigen `columns`-Wert ergänzen oder `<!-- column -->` entfernen.
- **Spaltenzahl stimmt nicht:** Bei `columns: n` genau `n - 1` Spaltenmarker verwenden.
- **Spaltenbreiten ungültig:** Genau einen positiven `columnWidths`-Wert pro Spalte angeben; die Summe muss 100 ergeben.
- **Eine Spalte läuft über:** Die gemeldete Spalte kürzen, `columnWidths` anpassen oder die Folie teilen. Ein manuelles `contentSize` wird nicht automatisch reduziert.
- **Hinweisbox unbekannt:** Nur `FRAGE`, `HINWEIS`, `WARNUNG`, `FALSCH` und `RICHTIG` sowie optional `compact` verwenden.
- **Hinweisbox verschachtelt:** Äussere Box beenden und die zweite Box danach beginnen.
- **Chromium fehlt:** Einmal `npx playwright install chromium` ausführen.
- **Vorschau-Port belegt:** `npm run presentation:dev -- --path "…" --port 4174`.
- **Moodle zeigt nur Dateien:** ZIP entpacken und `index.html` als Hauptdatei festlegen.
- **Änderung nicht sichtbar:** Browser neu laden; bei Bedarf Dev-Server neu starten.
