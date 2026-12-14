<?php
/**
 * Social Wall – Konfiguration
 *
 * 1. Diese Datei nach config.php kopieren (config.php ist per .gitignore vom Repository ausgeschlossen).
 * 2. Zugangsdaten eintragen – ODER als Umgebungsvariablen setzen (siehe getenv-Aufrufe).
 * 3. Am sichersten: config.php AUSSERHALB des Webroots ablegen und den Pfad über die
 *    Umgebungsvariable SW_CONFIG angeben, z. B. in .htaccess:  SetEnv SW_CONFIG /var/www/private/sw-config.php
 *
 * Nicht ausgefüllte Netzwerke werden einfach übersprungen.
 */
return [
    'cache_ttl'   => 900,  // Sekunden (15 Minuten) bis zur nächsten Abfrage der Netzwerke
    'max_posts'   => 60,   // Beiträge insgesamt im Feed
    'per_source'  => 20,   // Beiträge pro Netzwerk (TikTok: max. 20)

    // Webseiten, die die Wall von einer ANDEREN Domain einbinden (CORS). Gleiche Domain: leer lassen.
    'allowed_origins' => ['https://www.samtgemeinde-musterhausen.de'], // Platzhalter: eigene Domain eintragen

    // Beiträge, die oben angeheftet werden (IDs im Feed-Format, z. B. 'ig_17912345678901234', 'yt_dQw4w9WgXcQ')
    'pinned' => [],

    // Vorschaubilder auf den eigenen Server kopieren (empfohlen, DSGVO): Besucher laden dann
    // KEIN Bild von Meta-, TikTok- oder Google-Servern, bevor sie aktiv auf „Inhalt laden“ klicken.
    'localize_media' => true,

    /* ---------- Facebook + Instagram (Meta Graph API) ----------
     * EIN dauerhaftes Seiten-Token reicht für beide, wenn das Instagram-Konto ein Business-/Creator-
     * Konto ist und mit der Facebook-Seite verknüpft ist. Benötigte Berechtigungen:
     * pages_show_list, pages_read_engagement, instagram_basic. Schritte: siehe README.md.
     */
    'meta' => [
        'graph_version' => 'v23.0', // aktuelle Version: developers.facebook.com/docs/graph-api/changelog
        'page_id'       => getenv('SW_FB_PAGE_ID') ?: '',
        'page_token'    => getenv('SW_FB_PAGE_TOKEN') ?: '',
        'ig_user_id'    => getenv('SW_IG_USER_ID') ?: '', // leer = kein Instagram
    ],

    /* ---------- TikTok (Display API, Login Kit) ----------
     * Scopes: user.info.basic, video.list. Das Refresh-Token (365 Tage gültig) wird nur EINMAL
     * eingetragen; erneuerte Tokens speichert das Skript selbst im geschützten Cache-Ordner.
     */
    'tiktok' => [
        'client_key'    => getenv('SW_TT_CLIENT_KEY') ?: '',
        'client_secret' => getenv('SW_TT_CLIENT_SECRET') ?: '',
        'refresh_token' => getenv('SW_TT_REFRESH_TOKEN') ?: '',
        'handle'        => '@rathaus.musterhausen', // wird angezeigt; die Basis-API liefert keinen Benutzernamen
    ],

    /* ---------- YouTube (Data API v3) ----------
     * API-Schlüssel in der Google Cloud Console anlegen, auf „YouTube Data API v3“ und die
     * IP-Adresse des Servers beschränken. Verbrauch: ca. 3 von 10.000 Quota-Einheiten pro Abfrage.
     */
    'youtube' => [
        'api_key'            => getenv('SW_YT_API_KEY') ?: '',
        'channel_id'         => getenv('SW_YT_CHANNEL_ID') ?: '', // beginnt mit „UC…“
        'shorts_max_seconds' => 60, // Videos bis zu dieser Länge werden als Short (9:16) gezeigt
    ],
];
