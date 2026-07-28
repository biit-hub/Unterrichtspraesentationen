# Moodle-Export

```powershell
npm run presentation:moodle -- --path "presentations/beispiel-lernfeld/cybersecurity"
```

Der Befehl baut neu und erzeugt `dist/moodle/beispiel-lernfeld/cybersecurity.zip`. `index.html` liegt auf ZIP-Ebene 1; alle Laufzeitdateien und Assets einschliesslich Animationen, lokaler Videos, Poster und VTT-Untertitel sind lokal. Animationen benötigen keine Netzwerkverbindung.

1. ZIP in Moodle als Dateiressource hochladen.
2. ZIP im Dateidialog entpacken.
3. `index.html` als Hauptdatei festlegen.
4. Darstellung, möglichst „Öffnen“ oder „In neuem Fenster“, konfigurieren.
5. Mit einem Lernendenkonto Navigation, Bilder und Offline-Dateien testen.

Referentennotizen sind nicht auf normalen Folien sichtbar; Quell-YAML, Codex-Kommentare und Git-Dateien sind nicht enthalten. SCORM gehört nicht zu Version 1.

Animationsdirektiven werden nicht in das Ausgabe-HTML übernommen. Im Druck beziehungsweise PDF sind alle animierten Inhalte vollständig sichtbar und normal lesbar.

Einzelne Medien über 25 MB und Moodle-ZIPs über 100 MB erzeugen eine Warnung. Videos vor dem Upload webgerecht komprimieren und das entpackte Paket mit einem Lernendenkonto testen.

Korrekt freigeschaltete externe Medien bleiben als lokale Click-to-load-Platzhalter bedienbar. Das ZIP lädt weder YouTube-Thumbnails noch externe Bilder oder Videos herunter. Ohne Internet startet und navigiert die Präsentation vollständig; das Medium selbst benötigt nach dem Klick Internet. `build-info.json` nennt die externen Abhängigkeiten.
