# Interaktionen

Für neue schrittweise Inhalte werden Markdown-Animationen verwendet:

```markdown
<!-- animation: appear; trigger: click -->
- Beobachtung

<!-- animation: appear; trigger: click -->
- Erklärung

<!-- animation:end -->
```

Alle Effekte, Trigger, automatische Ketten und Fokusregeln stehen unter [Animationen](animationen.md). Die ältere Schreibweise `- [fragment] …` bleibt für bestehende Präsentationen kompatibel.

Lösung oder Hinweis ohne Speicherung:

```html
<details>
<summary>Hinweis anzeigen</summary>
Vergleiche zuerst die Längen.
</details>
```

Lokale Multiple Choice:

```html
<fieldset class="local-quiz">
  <legend>Welche Passphrase ist robuster?</legend>
  <label><input type="radio" name="q1"> kurz!7</label>
  <label><input type="radio" name="q1"> vier-zufällige-wörter</label>
</fieldset>
```

Eigene HTML-/JavaScript-Interaktionen dürfen lokale DOM-Zustände ändern. Keine Daten ohne ausdrückliche Anforderung übertragen oder dauerhaft speichern. Ein Arbeitsauftrag an Codex steht in `<!-- codex ... -->`; er bleibt Quellhinweis und wird nicht gebaut.
