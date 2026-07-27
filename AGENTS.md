# Regeln für Codex

- Inhalte einer Präsentation nur in ihrem Themenordner bearbeiten.
- Globale Gestaltung liegt unter `template/` und wird nur auf ausdrücklichen Auftrag geändert.
- `dist/` nie manuell bearbeiten; Markdown und YAML sind verbindliche Quellen.
- Unbekannte individuelle HTML-/Markdown-Blöcke nicht entfernen.
- Vor Abschluss Validierung und Build der betroffenen Präsentation ausführen.
- Überlaufprobleme nie durch Änderungen unter `dist/` kaschieren. `fit`, `titleSize`, `contentSize`, `minTitleSize` und `minContentSize` nur im Folien-Metadatenblock setzen.
- Manuelle Schriftgrössen respektieren; überfüllte Inhalte bevorzugt auf mehrere Folien aufteilen.
- Nach globalen Layoutänderungen Browser-Überlaufprüfung bei 1920×1080 und 1280×720 ausführen.
- Keine Schülerdaten oder vertraulichen Schuldaten aufnehmen.
- Keine urheberrechtlich geschützten Manuskripte in den Pages-Output kopieren.
- Befehle vom Repository-Root ausführen, auch wenn die Arbeit im Themenordner beginnt.
