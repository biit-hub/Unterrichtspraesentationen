# Präsentations-Manager

Der lokale Präsentations-Manager bündelt die häufigsten Arbeitsabläufe in einer Weboberfläche. Pfade und Befehle müssen nicht von Hand eingegeben werden.

## Start

Vom Repository-Root:

```powershell
npm run manager
```

Danach `http://127.0.0.1:4175` öffnen. Der Manager ist ausschließlich über den lokalen Rechner erreichbar. Beim Beenden mit `Strg+C` werden auch die vom Manager gestarteten Dev- und Editor-Prozesse beendet. Sind die Standardports eines Dev-Viewers oder Editors belegt, sucht der Manager automatisch einen freien lokalen Port.

## Funktionen

1. Mit **Neue Präsentation** Lernfeld, Thema, Titel, optionalen Untertitel und Status erfassen. Der Manager erstellt den Themenordner mit Grundfolien, Quellen-Datei und leerem Medienordner, ohne vorhandene Präsentationen zu überschreiben.
2. Eine Präsentation in der Combobox auswählen. Die Liste wird aus den Ordnern mit `presentation.yml` unter `presentations/` aufgebaut.
3. Den Zustand mit `draft`, `review`, `published` oder `archived` setzen. **Status speichern** verändert nur `status` in der zugehörigen `presentation.yml`.
4. **Validieren**, **Dev**, **Build** oder **Moodle** ausführen. Die Oberfläche zeigt eine verständliche Zusammenfassung; die vollständige Skriptausgabe ist über **Technische Details** verfügbar.
5. Beim laufenden Dev-Server den angezeigten Link öffnen oder den Server wieder stoppen.
6. **Präsentation im Editor öffnen** startet bei Bedarf den Markdown-Editor und lädt direkt die `slides.md` der ausgewählten Präsentation.

Parallele Aktionen für unterschiedliche Zwecke sind möglich. Dieselbe Aktion kann für eine Präsentation nicht doppelt gestartet werden.

## Windows-Verknüpfungen

Nach einem Build beziehungsweise Moodle-Export zeigt der Manager an, welche Ausgaben vorhanden sind. Mit **Zielordner wählen und Verknüpfungen erstellen** erscheint der Windows-Ordnerdialog. Im gewählten Unterlagenordner werden echte `.lnk`-Dateien angelegt:

```text
<learningField> - <title>.lnk
<learningField> - <title> - Moodle.lnk
```

Für `learningField: LFB_MEM_SII` und `title: Arbeitssicherheit` heißt die HTML-Verknüpfung somit `LFB_MEM_SII - Arbeitssicherheit.lnk`. Unter Windows unzulässige Zeichen werden durch Bindestriche ersetzt. Vorhandene Verknüpfungen gleichen Namens werden aktualisiert.

Die Verknüpfungen enthalten keine Kopien. Sie zeigen auf `dist/<lernfeld>/<thema>/index.html` und `dist/moodle/<lernfeld>/<thema>.zip`. Wird das Repository verschoben, müssen sie neu erstellt werden. Fehlt eine Ausgabe, ist die entsprechende Option deaktiviert und zuerst muss Build beziehungsweise Moodle ausgeführt werden.

## Sicherheit und Grenzen

- Es können nur bekannte Projektskripte ausgeführt werden; freie Shell-Befehle sind nicht möglich.
- Präsentationspfade werden serverseitig auf `presentations/` begrenzt.
- Der direkte Editorzugriff ist auf `slides.md` innerhalb von `presentations/` beschränkt.
- Der native Ordnerdialog und `.lnk`-Dateien stehen nur unter Windows zur Verfügung.
- `dist/` wird ausschließlich durch die vorhandenen Buildskripte verändert.
