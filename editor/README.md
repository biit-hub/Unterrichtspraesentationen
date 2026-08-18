# Präsentations-Markdown-Editor

Lokaler Split-View-Editor für die `slides.md`-Dateien dieses Repositorys. Links wird Markdown bearbeitet, rechts erscheint eine folienweise Live-Vorschau. Projektspezifische HTML-Kommentare werden als Metadaten, Notizen, Codex-Anweisungen, Animationen, Spaltengrenzen und Bildquellen sichtbar gemacht.

## Start

Vom Repository-Root:

```powershell
npm run editor
```

Danach `http://127.0.0.1:4174` im Browser öffnen. Mit **Markdown öffnen** eine `.md`-Datei importieren. In Chromium-basierten Browsern schreibt **Speichern** in die geöffnete Datei zurück; andernfalls wird die Datei heruntergeladen. `Strg+O` und `Strg+S` funktionieren ebenfalls.

Wird der Editor über den [Präsentations-Manager](../manager/README.md) geöffnet, lädt er die `slides.md` der dort ausgewählten Präsentation automatisch. **Speichern** schreibt sie in diesem Modus direkt zurück. Der serverseitige Zugriff ist auf `slides.md` unter `presentations/` begrenzt.

Die Vorschau führt aus Sicherheitsgründen weder Skripte noch individuelles HTML aus. Lokale Bilder werden beim Import einer einzelnen Markdown-Datei als beschriftete Platzhalter dargestellt, weil der Browser keinen Zugriff auf benachbarte Asset-Dateien erhält. Der verbindliche Präsentations-Build bleibt `npm run presentation:build -- --path ...`.

## Schreibassistent

- Innerhalb eines `<!-- slide ... -->`-Blocks erscheinen Vorschläge für Metadatenfelder und deren zulässige Werte.
- Am Anfang einer Inhaltszeile öffnet `/` die Bausteinsuche für Überschriften, Listen, Hinweisboxen, Spalten, Notizen, Animationen, Medien und Code.
- **+ Baustein** oder `Strg+Leertaste` öffnet die Vorschläge jederzeit.
- Navigation: Pfeiltasten, `Enter` oder `Tab` zum Einfügen, `Esc` zum Schliessen.
