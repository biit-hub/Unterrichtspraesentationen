# Quellen

Quellen stehen zentral in `sources.yml`; Schlüssel sind kleingeschrieben und sprechend (`bsi-passwoerter-2025`). Text referenziert `[@bsi-passwoerter]`, mehrere Quellen `[@bsi-passwoerter; @bacs-manager]`. Eine ganze Folie nutzt `sources: [bsi-passwoerter]`; direkt nach einem Bild steht `<!-- image-source: bild-key -->`.

```yaml
web:
  type: website
  title: Sichere Passwörter
  author: BSI
  shortAuthor: BSI
  year: 2025
  url: "https://example.org"
  accessed: "20.07.2026"
book:
  type: book
  title: Code, nicht PowerPoints
  author: Robert Meyer
  publisher: Independently published
  isbn: "9798274132213"
  pages: "85–92"
article:
  type: article
  title: Forschungstitel
  author: A. Autor
  journal: Zeitschrift
image:
  type: image
  title: Bildtitel
  author: Fotografin
  url: "https://example.org/bild"
  license: "CC BY 4.0"
video:
  type: video
  title: Videotitel
  author: Kanal
  url: "https://example.org/video"
documentation:
  type: documentation
  title: API-Dokumentation
  author: Organisation
  url: "https://example.org/docs"
own:
  type: own
  title: Eigene Grafik
  author: Beat Sturzenegger
ai:
  type: ai-generated
  title: Phishing-Illustration
  author: Erstellt mit OpenAI
  note: Prompt und Nachbearbeitung durch Beat Sturzenegger
```

Zusätzlich unterstützt sind `publisher`, `journal`, `platform`, `year`, `accessed`, `license`, `note`, `pages`, `isbn`, `shortAuthor` und `url`. Pflicht: immer `type`, `title`, `author`; Website/Dokumentation/Video zusätzlich `url`, Buch zusätzlich `publisher`. URLs, ISBN, Datum und Lizenz am besten in Anführungszeichen setzen.

Die Erstnennung bestimmt die stabile Nummer. Bei `generateSlides: true` entstehen automatisch höchstens sechs Quellen pro Quellenfolie. `enabled`, `generateSlides`, `showImageAttribution` und `showSlideReferences` sind standardmäßig `true`. Ohne verwendete Quelle entsteht keine Quellenfolie.

Die Validierung meldet fehlende Schlüssel samt Foliennummer/Vorschlag, fehlende Pflichtfelder, ungültige Schlüssel/Datumsformate sowie unbenutzte Quellen und Bilder ohne Nachweis. Eine Quellenangabe ist keine Nutzungserlaubnis: Bildlizenz, Namensnennung und Veröffentlichungsrecht müssen separat geprüft werden.
