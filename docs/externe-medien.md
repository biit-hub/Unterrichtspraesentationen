# Externe Medien

Externe Medien sind standardmässig deaktiviert. Eine Präsentation muss sie bewusst freigeben:

```yaml
externalMedia:
  enabled: true
  privacyMode: click-to-load
  allowedHosts:
    - media.example.org
```

`allowedHosts` enthält exakte Hostnamen ohne Protokoll, Pfad, Port oder Wildcard. Subdomains sind nicht automatisch erlaubt. IP-Adressen, `localhost`, lokale Namen, HTTP, Zugangsdaten und ungewöhnliche Ports werden abgelehnt. YouTube wird separat über eine feste Liste offizieller Eingabehosts geprüft.

## Datenschutz und Ablauf

Vor dem Aktivierungsklick existiert kein externes `src`: kein YouTube-Iframe, Remote-Thumbnail, externes Bild oder externes Video wird geladen. Fokus, Hover, Folienwechsel, Animation und lokales Browser-Vollbild stellen keine Verbindung her. Der Platzhalter zeigt Titel, Anbieter, Datenschutztext, Aktivierungsbutton und einen sicheren Direktlink.

Nach dem Klick können Daten an den Anbieter übertragen werden. YouTube verwendet `youtube-nocookie.com`; dies reduziert die Personalisierung, ist aber keine Zusage vollständiger Trackingfreiheit. Beim Verlassen der Folie werden aktivierte externe Medien entladen. Beim Wiederöffnen ist erneut eine bewusste Aktivierung erforderlich.

## YouTube

```markdown
<!-- slide
type: theory
layout: media
mediaPoster: assets/poster.jpg
youtubeStart: 45
youtubeEnd: 130
browserFullscreen: true
-->

## Sicheres Arbeiten

@[youtube](https://youtu.be/M7lc1UVf-VE "Demonstration zum sicheren Arbeiten")
```

Unterstützt werden einzelne Videos über `youtube.com/watch`, `youtu.be`, `youtube.com/shorts` und offizielle Embed-URLs. Der Build extrahiert nur die 11-stellige Video-ID und baut die Embed-URL selbst neu. Playlists, Kanäle, Suche, Vimeo, freie Iframes und URL-Zeitparameter werden nicht übernommen.

`youtubeStart` und `youtubeEnd` sind ganze Sekunden von 0 bis 86400; ein Ende muss grösser als der Start sein. `mediaPoster` ist optional, aber stets lokal. Ohne Poster erscheint das neutrale lokale Symbol.

## Direkte externe Bilder und Videos

```markdown
![Maschinenschutz](https://media.example.org/images/schutz.webp?v=2)
<!-- image-source: schutzbild -->
```

```markdown
@[video](https://media.example.org/videos/sicherheit.mp4 "Demonstration zur Arbeitssicherheit")
```

Beide Varianten benötigen `layout: media`, Opt-in und den exakten Host in `allowedHosts`. Bilder erlauben `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` und `.svg`; Videos `.mp4` und `.webm`. Queryparameter sind erlaubt, wenn der URL-Pfad eine erkennbare Endung besitzt. `videoPoster` und `videoCaptions` bleiben lokale Dateien.

## Offline, Fehler und Moodle

Die Zustände sind `blocked`, `loading`, `loaded`, `error` und `offline`. Ladefehler zeigen „Erneut versuchen“ und behalten den Direktlink. `navigator.onLine` verbessert die Meldung; tatsächliche Ladefehler werden unabhängig davon behandelt.

Build und Moodle-ZIP laden keine externen Dateien herunter. Lokale Poster, Symbol, Styles und Skripte werden verpackt. `build-info.json` enthält `externalDependencies` mit Foliennummer, Anbieter und URL. Im Druck erscheint nur der statische Platzhalter mit Direktlink.

Eine Moodle- oder Webserver-CSP muss bei Bedarf gezielt `frame-src https://www.youtube-nocookie.com`, `img-src` für erlaubte Bildhosts und `media-src` für erlaubte Videohosts zulassen. `script-src` muss für Phase 4 nicht gelockert werden; es wird keine externe YouTube-IFrame-API geladen.

## Quellen und Grenzen

Die Medien-URL ersetzt keine Quelle. Quellen werden wie bisher in `sources.yml` erfasst und über `[@schluessel]` oder `<!-- image-source: schluessel -->` zugeordnet. Es werden keine Metadaten oder Vorschaubilder über APIs abgefragt.

Nicht unterstützt: Vimeo, Playlists, beliebige Iframes, externe Poster/VTT, Downloads, Caching, Proxy, Transkodierung, Autoplay und Animationen von Medienkomponenten.
