# Interaktionen

Schrittweises Einblenden:

```markdown
- [fragment] Beobachtung
- [fragment] Erklärung
```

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
