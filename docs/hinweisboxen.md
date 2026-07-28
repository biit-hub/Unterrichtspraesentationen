# Hinweisboxen

Neue Hinweisboxen werden als Markdown-Blockquote geschrieben. Die grossgeschriebene deutsche Schreibweise ist empfohlen; die Erkennung unterscheidet nicht zwischen Gross- und Kleinschreibung.

```markdown
> [!FRAGE]
> Warum ist das Risiko für Lernende höher?
```

Ein individueller Titel steht auf derselben Zeile:

```markdown
> [!FRAGE] Diskutiert zu zweit
> Welche Unfallursachen könnt ihr im Alltag beeinflussen?
```

`compact` reduziert Innen- und Aussenabstände:

```markdown
> [!HINWEIS|compact]
> Schutzbrille tragen.
```

## Unterstützte Typen

```markdown
> [!FRAGE]
> Frage oder Diskussionsimpuls.

> [!HINWEIS]
> Ergänzende Information.

> [!WARNUNG]
> Gefahr oder wichtige Vorsicht.

> [!FALSCH]
> Falsches oder verbotenes Verhalten.

> [!RICHTIG]
> Richtiges oder empfohlenes Verhalten.
```

| Typ | Standardtitel | Farbrichtung | Lokales Symbol |
|---|---|---|---|
| `FRAGE` | Frage | Violett/Blau | Fragezeichen |
| `HINWEIS` | Hinweis | Blau | Information |
| `WARNUNG` | Warnung | Gelb/Orange | Warnung |
| `FALSCH` | Falsch | Rot | Kreuz |
| `RICHTIG` | Richtig | Grün | Haken |

Das Symbol wird automatisch aus `template/icons/` geladen. Emojis im Inhalt sind nicht erforderlich.

## Markdown und Quellen in einer Box

Absätze, Hervorhebungen, Links, Inline-Code, Listen und Zitationen funktionieren innerhalb der Box:

```markdown
> [!HINWEIS] Prüfschritte
> **Kontrolliert** die folgenden Punkte:
>
> - Link öffnen
> - `https` prüfen
> - Quelle dokumentieren [@bsi]
```

Zitationen werden normal nummeriert und erscheinen weiterhin im Quellenverzeichnis. Eine Box in einer Spalte nutzt nur die Breite dieser Spalte und nimmt regulär am Auto-Fit teil.

## Validierung und Einschränkungen

- Erlaubt sind genau `FRAGE`, `HINWEIS`, `WARNUNG`, `FALSCH` und `RICHTIG`.
- Erlaubter Modifikator ist nur `compact`.
- Verschachtelte Hinweisboxen werden nicht unterstützt. Setze die zweite Box nach dem Ende der ersten.
- Ein unbekannter Typ oder Modifikator ist ein Fehler mit Foliennummer und erlaubten Werten.
- Rohmarker wie `[!FRAGE]` erscheinen nicht im gebauten HTML.
- Bestehendes manuelles HTML mit `.hint` bleibt kompatibel; für neue Inhalte ist die Markdown-Syntax vorzuziehen.

Medienlayouts, Video, Vollbildfunktionen und Animationen sind nicht Teil dieser Phase.
