# Moodle-Export

```powershell
npm run presentation:moodle -- --path "presentations/beispiel-lernfeld/cybersecurity"
```

Der Befehl baut neu und erzeugt `dist/moodle/beispiel-lernfeld/cybersecurity.zip`. `index.html` liegt auf ZIP-Ebene 1; alle Laufzeitdateien und Assets sind lokal.

1. ZIP in Moodle als Dateiressource hochladen.
2. ZIP im Dateidialog entpacken.
3. `index.html` als Hauptdatei festlegen.
4. Darstellung, möglichst „Öffnen“ oder „In neuem Fenster“, konfigurieren.
5. Mit einem Lernendenkonto Navigation, Bilder und Offline-Dateien testen.

Referentennotizen sind nicht auf normalen Folien sichtbar; Quell-YAML, Codex-Kommentare und Git-Dateien sind nicht enthalten. SCORM gehört nicht zu Version 1.
