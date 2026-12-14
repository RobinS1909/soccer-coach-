# Social Wall – Instagram · TikTok · Facebook · YouTube

Bündelt die Beiträge der Samtgemeinde aus vier Netzwerken in einem einheitlichen Design. Sie ist für die
Einbindung in die kommunale Website gedacht (Startseite, „Aktuelles“, Pressebereich). Die Wall ist schlank
gehalten: **ein Skript, ein Stylesheet, eine PHP-Datei.** Skript und Stylesheet sind zusammen ca. 18 KB groß
(gzip). Es gibt keine Frameworks, keinen Build-Schritt und kein npm.

| Datei | Zweck |
|---|---|
| `index.html` | Demo-Seite mit Einbettungsbeispiel |
| `social-wall.js` | Klasse `SocialWall`: Laden (mit Fallback), Filter, Suche, Layouts, Lightbox, 2-Klick-Einwilligung |
| `social-wall.css` | Design-Tokens, 1–4 Spalten, Masonry/Grid/Karussell, Lightbox, 2-Klick-Overlay, Dunkelmodus |
| `feed.json` | Demodaten: 16 frei erfundene Beispielbeiträge für die Samtgemeinde Amelinghausen aus allen vier Netzwerken, Bilder lokal in `demo/` |
| `feed.schema.json` | JSON-Schema des einheitlichen Formats |
| `api/fetch-feeds.php` | Server-Proxy: fragt die offiziellen APIs ab, cacht 15 Minuten, kopiert Vorschaubilder auf den eigenen Server |
| `api/config.example.php` | Vorlage für die Zugangsdaten |

**Lokal testen:** im Repository-Ordner `python3 -m http.server 8080` ausführen und
`http://localhost:8080/social-wall/` öffnen. Ohne PHP greift die Wall automatisch auf `feed.json` zurück und
zeigt den Hinweis „Demodaten“.

**Demodaten:** Die Beiträge in `feed.json` sind erfunden. Auch die Account-Namen (`@demo.amelinghausen` …) und die
Video-IDs sind Platzhalter. Im Live-Betrieb kommen Namen, Profilbilder und Beiträge automatisch aus den echten
Konten der Samtgemeinde. Die Demo-Seite sollte nicht öffentlich erreichbar sein, damit niemand die Beispiele
für echte Meldungen hält.

---

## 1. Einbinden in die Website (CMS)

```html
<div id="social-wall" data-feed="/social-wall/api/fetch-feeds.php" data-fallback="none"></div>
<script src="/social-wall/social-wall.js" defer></script>
```

Das Stylesheet lädt das Skript selbst nach. Wer es lieber selbst einbindet (z. B. im `<head>`), schreibt
`<link rel="stylesheet" href="/social-wall/social-wall.css">`; dann wird es nicht doppelt geladen.
Relative Pfade in `data-feed` beziehen sich auf den Ordner von `social-wall.js`, nicht auf die Seite.
Die Wall wird **ohne iFrame** direkt in die Seite gerendert. Iframes gibt es nur für Videos, und das erst
nach Einwilligung.

| Attribut | Standard | Bedeutung |
|---|---|---|
| `data-feed` | `api/fetch-feeds.php` | URL des Proxys |
| `data-fallback` | `feed.json` | Ersatzdaten, wenn der Proxy fehlt. **Im Live-Betrieb `none` setzen**, damit nie Demo-Beiträge erscheinen |
| `data-layout` | `masonry` | `masonry`, `grid` oder `carousel` |
| `data-page-size` | `8` | Beiträge pro „Mehr laden“ |
| `data-theme` | `light` | `light`, `dark` oder `auto` (folgt dem Betriebssystem) |
| `data-title` | `Social Wall` | Überschrift (h2) |
| `data-search` | `true` | `false` blendet die Suche aus |
| `data-privacy-url` | – | Link zur eigenen Datenschutzerklärung im 2-Klick-Hinweis |
| `data-css` | `true` | `false` = Stylesheet nicht automatisch laden |
| `data-auto` | – | `false` = nicht automatisch starten (dann per JavaScript) |

Die meisten kommunalen CMS erlauben das über ein „HTML-“ oder „Code-Element“. Ist eigenes JavaScript im CMS
gesperrt, beim CMS-Anbieter bzw. IT-Dienstleister die Freigabe von `social-wall.js` anfragen.

Mehrere Walls auf einer Seite: statt `id` jeweils `data-social-wall` verwenden.
Per JavaScript: `new SocialWall('#meine-wall', { layout: 'grid', pageSize: 12 })`.

### Design anpassen

Alles ist unter `.sw-root` gekapselt. Das Corporate Design wird über die Variablen gesteuert:

```css
.sw-root {
  --sw-primary: #0055a4;   /* Hauptfarbe aus dem Gestaltungshandbuch der Samtgemeinde */
  --sw-on-primary: #fff;
  --sw-accent: #c8283a;    /* „Angeheftet“-Badge */
  --sw-on-accent: #fff;
  --sw-bg: #f4f6f9;
  --sw-surface: #fff;
  --sw-radius: 8px;
  --sw-font: "Open Sans", system-ui, sans-serif;
}
```

Die Standardfarben (Blau `#0055a4`, Rot `#c8283a`) erreichen in Hell und Dunkel mindestens 4,5:1 für Text und
3:1 für Bedienelemente. Das hellere Rot `#e63946` käme mit weißer Schrift nur auf 4,2:1 und ist deshalb
abgedunkelt. Wer die Farben aus dem eigenen Gestaltungshandbuch einsetzt, muss den Kontrast prüfen, z. B. mit
dem WebAIM Contrast Checker, denn das ist Teil der Barrierefreiheitspflicht (Abschnitt 5).

Die Spaltenzahl richtet sich nach der **Breite des Containers**, nicht des Bildschirms (Container Queries):
unter 560 px 1 Spalte, ab 560 px 2, ab 840 px 3, ab 1120 px 4. In einer schmalen Seitenleiste passt sich die
Wall deshalb von selbst an.

---

## 2. Server-Proxy einrichten (PHP)

Voraussetzung: **PHP ≥ 8.1 mit curl.**

Kommunale Websites laufen oft im CMS eines IT-Dienstleisters, auf dem keine eigenen PHP-Skripte erlaubt sind.
Dann gibt es zwei Wege:
- Der Dienstleister stellt den Proxy auf seinem Server bereit. Es ist eine einzelne Datei ohne Abhängigkeiten.
- Der Proxy läuft auf einem kleinen eigenen Webspace bzw. einer Subdomain (z. B. `social.amelinghausen.de`),
  und die Wall im CMS lädt von dort (`data-feed` mit voller URL, CMS-Domain in `allowed_origins` eintragen).
  Der Server sollte in der EU stehen.

1. Den Ordner `social-wall/` auf den Webserver kopieren.
2. `api/config.example.php` nach `api/config.php` kopieren und die Zugangsdaten eintragen (Abschnitt 3).
   **Hier und nur hier liegen die API-Tokens.** Sie gelangen nie in den Browser.
   - Noch sicherer: `config.php` außerhalb des Webroots ablegen und den Pfad angeben, in `.htaccess` mit
     `SetEnv SW_CONFIG /var/www/private/sw-config.php` oder als Umgebungsvariable. Alternativ lassen sich alle
     Werte als Umgebungsvariablen setzen (`SW_FB_PAGE_TOKEN` usw., siehe Vorlage).
3. Test im Browser: `https://ihre-domain.de/social-wall/api/fetch-feeds.php` liefert JSON.
   Solange nichts konfiguriert ist, antwortet der Proxy mit `503`, und die Wall zeigt die Demodaten.
4. **Empfohlen: ein Cronjob alle 15 Minuten.** Dann wartet nie ein Besucher auf die Netzwerke:
   ```
   */15 * * * * php /pfad/zu/social-wall/api/fetch-feeds.php --refresh
   ```
   Ohne Cronjob aktualisiert der erste Aufruf nach Ablauf der 15 Minuten; alle anderen bekommen solange den
   letzten Stand.

Was der Proxy zusätzlich erledigt:
- **Ausfallsicher:** Fällt ein Netzwerk aus (Token abgelaufen, API-Störung), bleiben dessen Beiträge aus dem
  letzten Cache sichtbar. Der Fehler steht im Server-Log und in der Cron-Ausgabe; öffentlich erscheint nur
  „Aktualisierung fehlgeschlagen“.
- **Bilder lokal:** Vorschaubilder und Avatare werden nach `api/media/` kopiert. Das ist datenschutzfreundlich
  und nötig, weil die CDN-Links von Meta und TikTok nach einigen Stunden ablaufen. Es werden nur Bilder von
  den CDNs der vier Netzwerke geladen (Schutz vor SSRF), maximal 8 MB pro Bild. Nach 3 Tagen ohne Verwendung
  werden die Kopien gelöscht.
- **Schutz der Zugangsdaten:** `api/.htaccess` sperrt `config*.php` und den Ordner `api/cache/`. Dort liegen
  der Feed-Cache und das TikTok-Token.
- **CORS:** Liegt die Wall auf einer anderen Domain als der Proxy, diese Domain in `allowed_origins`
  eintragen.
- **Beiträge anheften:** IDs in `pinned` eintragen, z. B. `'ig_17912345678901234'`. Die ID steht im Feed.

**nginx** liest keine `.htaccess`. Dort stattdessen:
```nginx
location ~ ^/social-wall/api/(cache/|config.*\.php$) { deny all; }
```

> Hinweis: GitHub Pages bietet **kein PHP**. Dort funktioniert die Wall nur mit Demodaten.

---

## 3. Zugangsdaten besorgen

Die Oberflächen der Entwicklerportale ändern sich häufig. Die Schritte sind Stand Dezember 2026; im Zweifel
gilt die verlinkte Doku. Für alle drei gilt: Das Konto, das die App anlegt, braucht Admin-Rechte auf der
Seite bzw. dem Kanal der Samtgemeinde.

**Für eine Behörde wichtig:** Entwickler-Apps und Tokens mit einem **Funktionskonto** der Samtgemeinde anlegen
(z. B. über ein Funktionspostfach der Pressestelle), nicht mit dem privaten Konto einer Mitarbeiterin oder
eines Mitarbeiters. Sonst wird das Token beim Personalwechsel ungültig. Wer Zugriff auf `config.php` hat,
gehört ins Berechtigungskonzept.

### Facebook + Instagram (Meta Graph API) – ein Token für beide
Voraussetzung: Das Instagram-Konto ist ein **Business- oder Creator-Konto** und mit der Facebook-Seite
verknüpft.
1. developers.facebook.com → „Meine Apps“ → App erstellen (Typ „Business“).
2. Im **Graph API Explorer** die App wählen und ein Nutzer-Token mit `pages_show_list`,
   `pages_read_engagement` und `instagram_basic` erzeugen.
3. Das Token im **Access Token Debugger** in ein langlebiges Token umwandeln („Extend Access Token“).
4. Mit dem langlebigen Nutzer-Token `GET /me/accounts` aufrufen. Das dort gelieferte **Seiten-Token läuft
   nicht ab**. Es kommt als `page_token` in die Konfiguration, die `id` als `page_id`.
5. Instagram-ID: `GET /{page_id}?fields=instagram_business_account` → `ig_user_id`.

Für die eigenen Konten reicht in der Regel der Entwicklungsmodus der App, solange die abfragende Person eine
Rolle in der App hat. Ändert jemand sein Passwort oder verliert seine Admin-Rolle, wird das Token ungültig.
In dem Fall Schritte 2–4 wiederholen.

### TikTok (Display API)
1. developers.tiktok.com → App anlegen, Produkt **Login Kit** hinzufügen, Scopes `user.info.basic` und
   `video.list`.
2. Redirect-URI eintragen und einmal den OAuth-Login mit dem TikTok-Konto der Samtgemeinde durchlaufen. Der Autorisierungscode
   wird gegen Access- und Refresh-Token getauscht (Doku: „Manage User Access Tokens“).
3. In die Konfiguration gehören `client_key`, `client_secret` und **nur das Refresh-Token**. Es ist 365 Tage
   gültig. Das Access-Token läuft nach 24 Stunden ab; der Proxy erneuert es selbst und speichert neue
   Refresh-Tokens in `api/cache/tiktok-token.json`.
4. Für den Live-Betrieb muss TikTok die App freigeben (App Review). Im Sandbox-Modus funktionieren nur
   eingetragene Testkonten.

### YouTube (Data API v3)
1. console.cloud.google.com → Projekt anlegen → „YouTube Data API v3“ aktivieren.
2. Anmeldedaten → API-Schlüssel erstellen. **Beschränken** auf die YouTube Data API v3 und die IP-Adresse
   des Webservers.
3. Kanal-ID (beginnt mit `UC…`): YouTube Studio → Einstellungen → Kanal → Erweiterte Einstellungen.

Der Proxy braucht pro Aktualisierung etwa 3 der 10.000 kostenlosen Quota-Einheiten pro Tag. Videos bis 60
Sekunden werden als Short (9:16) dargestellt (`shorts_max_seconds`).

---

## 4. Content-Security-Policy (CSP)

Die Wall braucht weder Inline-Skripte noch Inline-Styles. Diese strenge CSP wurde getestet:

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self';
  style-src 'self';
  img-src 'self' data:;
  connect-src 'self';
  frame-src https://www.youtube-nocookie.com https://www.tiktok.com https://www.instagram.com https://www.facebook.com;
  object-src 'none'; base-uri 'self'
```

- `frame-src` ist nur nötig, damit die Videos **nach Einwilligung** laden. Fehlt ein Eintrag, bleibt nur der
  Link zum Original.
- Liegen Proxy und Wall auf verschiedenen Domains, die Proxy-Domain bei `connect-src` und `img-src` ergänzen.
- Mit `localize_media => false` (nicht empfohlen) kämen die Bilder direkt von den CDNs. Dann müssten
  `*.fbcdn.net`, `*.cdninstagram.com`, `*.tiktokcdn.com` und `i.ytimg.com` in `img-src` stehen.

---

## 5. Datenschutz (DSGVO) und Barrierefreiheit (NBGG / WCAG 2.1 AA)

**2-Klick-Lösung:** Bis zum Klick auf „Inhalt laden“ stellt die Wall **keine Verbindung** zu Meta, TikTok oder
Google her. Alle Texte und Bilder kommen vom eigenen Server. Im Hinweis stehen Anbieter, mögliche
Drittlandübermittlung und Links zu den Datenschutzerklärungen. „Für diese Sitzung merken“ speichert die
Freigabe je Netzwerk in `sessionStorage`. Sie ist beim Schließen des Tabs weg und lässt sich über den Link
unter der Wall sofort widerrufen. YouTube wird über `youtube-nocookie.com` eingebettet.

In die Datenschutzerklärung der Samtgemeinde gehört ein Abschnitt zu den eingebetteten Inhalten (Anbieter,
Zweck, Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG, Widerruf). Den Wortlaut des
Hinweises bitte mit dem **behördlichen Datenschutzbeauftragten** abstimmen. Die Texte stehen in
`consentBox()` in `social-wall.js`.

Gut zu wissen: Die Datenschutzaufsichtsbehörden sehen den Betrieb von Facebook-Seiten durch öffentliche Stellen
seit Jahren kritisch. Das betrifft den Facebook-Auftritt selbst, nicht diese Wall: Sie überträgt vor dem Klick
keine Daten an Meta. Ob und welche Kanäle die Samtgemeinde betreibt, ist trotzdem mit dem
Datenschutzbeauftragten zu klären.

**Barrierefreiheit:** Für Kommunen gilt nicht das BFSG (das richtet sich an private Anbieter), sondern das
Behindertengleichstellungsrecht für öffentliche Stellen. In Niedersachsen ist das das **NBGG**: Maßstab ist
die EN 301 549, also WCAG 2.1 Stufe AA. Die Wall ist Teil der Website und gehört deshalb in die **Erklärung zur
Barrierefreiheit**. Für eingebettete Fremdinhalte (die Player von YouTube, TikTok usw.) ist die Samtgemeinde
nicht verantwortlich; das kann in der Erklärung so vermerkt werden. Bildbeschreibungen erzeugt die Wall
automatisch. Inhaltlich aussagekräftige Alt-Texte setzt man am besten schon beim Posten im jeweiligen Netzwerk.

Umgesetzt ist:
- komplett per Tastatur bedienbar
- sichtbare Fokusrahmen
- `aria-pressed` an Filter- und Layout-Buttons
- `aria-live="polite"` meldet Filterwechsel und Trefferzahl
- Lightbox als natives `<dialog>` mit Focus-Trap, ESC, Pfeiltasten und Fokus-Rückgabe
- Alt-Texte für alle Bilder
- `prefers-reduced-motion` und Kontrastmodus (`forced-colors`) werden unterstützt
- Masonry hält die DOM- und Tab-Reihenfolge chronologisch

Geprüft mit axe-core (WCAG 2.1 A/AA) in allen Layouts, in Hell und Dunkel und in der Lightbox: keine
Verstöße.

Ein Hinweis: Steht der Fokus im geladenen Video-Player, gehen Tastendrücke an das fremde iFrame. ESC schließt
die Lightbox dann erst, wenn der Fokus wieder außerhalb des Players liegt (Tab oder Schließen-Knopf). Das ist
eine Sicherheitsgrenze des Browsers.

---

## 6. Feed-Format (Kurzfassung)

```json
{
  "meta": { "version": 1, "generatedAt": "2026-12-14T12:00:00Z" },
  "posts": [{
    "id": "yt_abc123", "platform": "youtube",
    "authorName": "Samtgemeinde Amelinghausen", "authorHandle": "@amelinghausen", "authorAvatar": "media/yt-avatar.jpg",
    "publishedAt": "2026-12-13T15:00:00Z", "mediaType": "video", "aspectRatio": "16:9",
    "thumbnailUrl": "media/yt_abc123.jpg", "mediaUrl": null,
    "embedUrl": "https://www.youtube-nocookie.com/embed/abc123",
    "caption": "Samtgemeinderat kompakt …", "likes": 37, "permalink": "https://www.youtube.com/watch?v=abc123",
    "pinned": false, "tags": ["samtgemeinderat"]
  }]
}
```

`platform`: `facebook` · `instagram` · `tiktok` · `youtube`. `mediaType`: `image` · `video` · `carousel` ·
`text`. Optional sind `aspectRatio` (`9:16`, `16:9`, `1:1`, `4:5`), `slides` (Bilder eines Karussells) und
`altText`. Relative URLs gelten relativ zur Feed-Adresse. Das vollständige Schema steht in
`feed.schema.json`. Jede andere Quelle, die dieses Format liefert, funktioniert ebenso, z. B. eine
handgepflegte JSON-Datei.
