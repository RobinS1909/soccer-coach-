<?php
/**
 * Social Wall – serverseitiger Aggregator (API-Proxy + Cache)
 *
 * Fragt die offiziellen Schnittstellen ab, wandelt alles in das einheitliche feed.json-Format um
 * (siehe ../feed.schema.json) und speichert das Ergebnis 15 Minuten. API-Schlüssel verlassen nie
 * den Server.
 *
 *   Meta Graph API ........ Facebook-Seite + Instagram-Business-Konto
 *   TikTok Display API .... eigene Videos (OAuth, Token wird automatisch erneuert)
 *   YouTube Data API v3 ... Uploads eines Kanals
 *
 * Aufruf im Browser:  GET /social-wall/api/fetch-feeds.php        → JSON
 * Cronjob (optional): php /pfad/zu/fetch-feeds.php --refresh       → Cache sofort erneuern
 *   Mit Cronjob alle 15 Minuten wartet nie ein Besucher auf die Netzwerke.
 *
 * Voraussetzungen: PHP ≥ 8.1 mit curl. Keine weiteren Abhängigkeiten.
 */
declare(strict_types=1);

$config = sw_load_config();

if (PHP_SAPI === 'cli') {
    $feed = sw_refresh($config);
    $errors = (array) $feed['meta']['errors'];
    fwrite(STDOUT, sprintf("%d Beiträge gespeichert%s\n", count($feed['posts']),
        $errors ? ' – Fehler: ' . json_encode($errors, JSON_UNESCAPED_UNICODE) : ''));
    exit($feed['posts'] ? 0 : 1);
}

sw_send_cors($config);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if ($method !== 'GET' && $method !== 'HEAD') { sw_respond(405, ['error' => 'Nur GET erlaubt']); }
if (!sw_sources($config)) {
    // 503 → das Frontend greift auf seine Demo-Daten (fallbackUrl) zurück
    sw_respond(503, ['error' => 'Noch kein Netzwerk konfiguriert (api/config.php fehlt oder ist leer).']);
}
$feed = sw_get_feed($config);
// Öffentlich nur „welches Netzwerk hakt“ – Details stehen im Server-Log (error_log) bzw. in der Cron-Ausgabe
$feed['meta']['errors'] = (object) array_map(fn() => 'Aktualisierung fehlgeschlagen', (array) ($feed['meta']['errors'] ?? []));
sw_respond(200, $feed, 300);


/* =====================================================================
 * Konfiguration, Cache, Antwort
 * ===================================================================== */

function sw_load_config(): array
{
    $file = getenv('SW_CONFIG') ?: __DIR__ . '/config.php';
    $user = is_file($file) ? require $file : [];
    $defaults = [
        'cache_ttl' => 900, 'max_posts' => 60, 'per_source' => 20, 'allowed_origins' => [], 'pinned' => [],
        'localize_media' => true,
        'cache_dir' => __DIR__ . '/cache',   // privat: Feed-Cache, TikTok-Token
        'media_dir' => __DIR__ . '/media',   // öffentlich: lokale Kopien der Vorschaubilder
        'media_url' => 'media/',             // URL zu media_dir, relativ zu diesem Skript oder absolut
        // Erlaubte Bild-Server (Schutz vor SSRF): nur CDNs der vier Netzwerke
        'media_hosts' => '/(^|\.)(fbcdn\.net|fbsbx\.com|cdninstagram\.com|tiktokcdn(-[a-z]+)?\.com|byteimg\.com|ibyteimg\.com|ytimg\.com|ggpht\.com|googleusercontent\.com)$/i',
        'endpoints' => [ // nur ändern, wenn ein Netzwerk umzieht (oder für Tests)
            'graph' => 'https://graph.facebook.com',
            'tiktok' => 'https://open.tiktokapis.com',
            'youtube' => 'https://www.googleapis.com/youtube/v3',
        ],
        'meta' => [], 'tiktok' => [], 'youtube' => [],
    ];
    $c = array_replace($defaults, is_array($user) ? $user : []);
    $c['endpoints'] = array_replace($defaults['endpoints'], $c['endpoints']);
    $c['per_source'] = max(1, min(50, (int) $c['per_source']));
    return $c;
}

/** Welche Netzwerke sind vollständig konfiguriert? */
function sw_sources(array $c): array
{
    $m = $c['meta'] + ['graph_version' => 'v23.0'];
    $s = [];
    if (!empty($m['page_id']) && !empty($m['page_token'])) $s['facebook'] = 'sw_fetch_facebook';
    if (!empty($m['ig_user_id']) && !empty($m['page_token'])) $s['instagram'] = 'sw_fetch_instagram';
    if (!empty($c['tiktok']['client_key']) && !empty($c['tiktok']['client_secret']) && !empty($c['tiktok']['refresh_token'])) $s['tiktok'] = 'sw_fetch_tiktok';
    if (!empty($c['youtube']['api_key']) && !empty($c['youtube']['channel_id'])) $s['youtube'] = 'sw_fetch_youtube';
    return $s;
}

function sw_respond(int $status, array $body, int $maxAge = 0): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: ' . ($maxAge ? "public, max-age=$maxAge" : 'no-store'));
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function sw_send_cors(array $c): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = (array) $c['allowed_origins'];
    if (in_array('*', $allowed, true)) {
        header('Access-Control-Allow-Origin: *');
    } elseif ($origin !== '' && in_array(rtrim($origin, '/'), array_map(fn($o) => rtrim($o, '/'), $allowed), true)) {
        header("Access-Control-Allow-Origin: $origin");
        header('Vary: Origin');
    }
    header('Access-Control-Allow-Methods: GET, OPTIONS');
}

/** Feed aus dem Cache – oder neu holen, wenn er älter als cache_ttl ist. */
function sw_get_feed(array $c): array
{
    $file = sw_private_dir($c) . '/feed.json';
    $cached = sw_read_json($file);
    if ($cached && filemtime($file) + (int) $c['cache_ttl'] > time()) return $cached;

    // Nur EIN Prozess aktualisiert; alle anderen bekommen solange den alten Stand
    $lock = fopen(sw_private_dir($c) . '/refresh.lock', 'c');
    if ($lock && flock($lock, LOCK_EX | ($cached ? LOCK_NB : 0))) {
        try {
            clearstatcache(true, $file);
            if (is_file($file) && filemtime($file) + (int) $c['cache_ttl'] > time()) return sw_read_json($file) ?? [];
            return sw_refresh($c);
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }
    return $cached ?? ['meta' => ['version' => 1, 'errors' => ['cache' => 'Cache gesperrt']], 'posts' => []];
}

/** Alle Netzwerke abfragen. Fällt eines aus, bleiben seine Beiträge aus dem letzten Cache erhalten. */
function sw_refresh(array $c): array
{
    @set_time_limit(90);
    $file = sw_private_dir($c) . '/feed.json';
    $previous = sw_read_json($file)['posts'] ?? [];
    $posts = [];
    $errors = [];

    foreach (sw_sources($c) as $platform => $fetch) {
        try {
            array_push($posts, ...$fetch($c));
        } catch (Throwable $e) {
            $errors[$platform] = sw_clean_error($e->getMessage());
            error_log("SocialWall [$platform]: " . $errors[$platform]);
            foreach ($previous as $p) if (($p['platform'] ?? '') === $platform) $posts[] = $p; // letzter guter Stand
        }
    }

    $pinned = array_flip((array) $c['pinned']);
    foreach ($posts as &$p) $p['pinned'] = isset($pinned[$p['id']]);
    unset($p);
    usort($posts, fn($a, $b) => [$b['pinned'], $b['publishedAt']] <=> [$a['pinned'], $a['publishedAt']]);
    $posts = array_slice($posts, 0, (int) $c['max_posts']);

    $feed = [
        'meta' => ['version' => 1, 'generatedAt' => gmdate('c'), 'stale' => (bool) $errors, 'errors' => (object) $errors],
        'posts' => $posts,
    ];
    if ($posts || !$previous) {
        sw_write_atomic($file, json_encode($feed, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE));
        sw_cleanup_media($c, $posts);
    } else {
        touch($file); // alles fehlgeschlagen: alten Cache behalten, aber erst nach cache_ttl neu versuchen
        $feed['posts'] = $previous;
    }
    return $feed;
}


/* =====================================================================
 * Facebook (Meta Graph API)
 * GET /{page-id}/posts – Seiten-Token mit pages_read_engagement
 * ===================================================================== */

function sw_fetch_facebook(array $c): array
{
    $m = $c['meta'] + ['graph_version' => 'v23.0'];
    $base = rtrim($c['endpoints']['graph'], '/') . '/' . $m['graph_version'];
    $auth = ['access_token' => $m['page_token']];

    $page = sw_get_json("$base/{$m['page_id']}?" . http_build_query($auth + ['fields' => 'name,username,picture.type(large){url}']));
    $data = sw_get_json("$base/{$m['page_id']}/posts?" . http_build_query($auth + [
        'fields' => 'id,message,created_time,permalink_url,full_picture,'
            . 'attachments{media_type,type,url,media{image{src,width,height}},subattachments.limit(10){media{image{src}}}},'
            . 'reactions.summary(total_count).limit(0)',
        'limit' => $c['per_source'],
    ]));

    $author = [
        'authorName' => (string) ($page['name'] ?? 'Facebook'),
        'authorHandle' => isset($page['username']) ? '@' . $page['username'] : null,
        'authorAvatar' => sw_localize($c, $page['picture']['data']['url'] ?? null, 'fb-avatar', 7)[0],
    ];

    $posts = [];
    foreach ($data['data'] ?? [] as $item) {
        $att = $item['attachments']['data'][0] ?? [];
        $message = trim((string) ($item['message'] ?? ''));
        $picture = $item['full_picture'] ?? ($att['media']['image']['src'] ?? null);
        if ($message === '' && !$picture) continue;

        $id = 'fb_' . $item['id'];
        $kind = strtolower((string) ($att['media_type'] ?? ''));
        $isVideo = $kind === 'video' || str_starts_with((string) ($att['type'] ?? ''), 'video');
        $slides = [];
        if ($kind === 'album') {
            foreach ($att['subattachments']['data'] ?? [] as $i => $sub) {
                $slides[] = sw_localize($c, $sub['media']['image']['src'] ?? null, "{$id}-{$i}")[0];
            }
            $slides = array_values(array_filter($slides));
        }
        [$thumb, $w, $h] = sw_localize($c, $picture, $id);
        $w = $att['media']['image']['width'] ?? $w;
        $h = $att['media']['image']['height'] ?? $h;
        $permalink = $item['permalink_url'] ?? 'https://www.facebook.com/' . $item['id'];

        $posts[] = sw_post($author + [
            'id' => $id,
            'platform' => 'facebook',
            'publishedAt' => $item['created_time'] ?? null,
            'mediaType' => !$thumb ? 'text' : ($isVideo ? 'video' : (count($slides) > 1 ? 'carousel' : 'image')),
            'aspectRatio' => $thumb ? sw_ratio($w, $h, $isVideo ? '16:9' : '1:1') : null,
            'thumbnailUrl' => $thumb,
            'mediaUrl' => $isVideo ? null : $thumb,
            'slides' => count($slides) > 1 ? $slides : null,
            'embedUrl' => $isVideo
                ? 'https://www.facebook.com/plugins/video.php?' . http_build_query(['href' => $att['url'] ?? $permalink, 'show_text' => 'false'])
                : 'https://www.facebook.com/plugins/post.php?' . http_build_query(['href' => $permalink, 'show_text' => 'true']),
            'caption' => $message,
            'likes' => $item['reactions']['summary']['total_count'] ?? null,
            'permalink' => $permalink,
        ]);
    }
    return $posts;
}


/* =====================================================================
 * Instagram (Meta Graph API, Instagram-Business-/Creator-Konto)
 * GET /{ig-user-id}/media – gleiches Seiten-Token, Berechtigung instagram_basic
 * ===================================================================== */

function sw_fetch_instagram(array $c): array
{
    $m = $c['meta'] + ['graph_version' => 'v23.0'];
    $base = rtrim($c['endpoints']['graph'], '/') . '/' . $m['graph_version'];
    $auth = ['access_token' => $m['page_token']];

    $user = sw_get_json("$base/{$m['ig_user_id']}?" . http_build_query($auth + ['fields' => 'username,name,profile_picture_url']));
    $data = sw_get_json("$base/{$m['ig_user_id']}/media?" . http_build_query($auth + [
        'fields' => 'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,'
            . 'children{media_type,media_url,thumbnail_url}',
        'limit' => $c['per_source'],
    ]));

    $author = [
        'authorName' => (string) ($user['name'] ?? $user['username'] ?? 'Instagram'),
        'authorHandle' => isset($user['username']) ? '@' . $user['username'] : null,
        'authorAvatar' => sw_localize($c, $user['profile_picture_url'] ?? null, 'ig-avatar', 7)[0],
    ];

    $posts = [];
    foreach ($data['data'] ?? [] as $item) {
        $id = 'ig_' . $item['id'];
        $type = $item['media_type'] ?? 'IMAGE';
        $isVideo = $type === 'VIDEO';
        $source = $isVideo ? ($item['thumbnail_url'] ?? null) : ($item['media_url'] ?? null);
        $slides = [];
        if ($type === 'CAROUSEL_ALBUM') {
            foreach ($item['children']['data'] ?? [] as $i => $child) {
                $src = ($child['media_type'] ?? '') === 'VIDEO' ? ($child['thumbnail_url'] ?? null) : ($child['media_url'] ?? null);
                $slides[] = sw_localize($c, $src, "{$id}-{$i}")[0];
            }
            $slides = array_values(array_filter($slides));
            $source ??= $item['children']['data'][0]['media_url'] ?? null;
        }
        [$thumb, $w, $h] = $slides ? [$slides[0], ...sw_image_size($c, $slides[0])] : sw_localize($c, $source, $id);
        $permalink = (string) ($item['permalink'] ?? 'https://www.instagram.com/');

        $posts[] = sw_post($author + [
            'id' => $id,
            'platform' => 'instagram',
            'publishedAt' => $item['timestamp'] ?? null,
            'mediaType' => !$thumb ? 'text' : ($isVideo ? 'video' : ($slides ? 'carousel' : 'image')),
            // Reels sind immer Hochformat; Bilder behalten ihr echtes Format (1:1, 4:5 …)
            'aspectRatio' => $isVideo ? '9:16' : sw_ratio($w, $h, '1:1'),
            'thumbnailUrl' => $thumb,
            'mediaUrl' => $isVideo ? null : $thumb,
            'slides' => $slides ?: null,
            'embedUrl' => rtrim($permalink, '/') . '/embed',
            'caption' => (string) ($item['caption'] ?? ''),
            'likes' => $item['like_count'] ?? null, // null, wenn Likes im Konto ausgeblendet sind
            'permalink' => $permalink,
        ]);
    }
    return $posts;
}


/* =====================================================================
 * TikTok (Display API v2)
 * POST /v2/video/list/ – Bearer-Token mit Scope video.list
 * Access-Token gilt 24 h und wird hier automatisch per Refresh-Token erneuert.
 * ===================================================================== */

function sw_fetch_tiktok(array $c): array
{
    $t = $c['tiktok'];
    $base = rtrim($c['endpoints']['tiktok'], '/');
    $token = sw_tiktok_token($c);
    $headers = ["Authorization: Bearer $token"];

    $user = sw_tiktok_json('GET', "$base/v2/user/info/?fields=open_id,display_name,avatar_url", $headers)['data']['user'] ?? [];
    $list = sw_tiktok_json('POST', "$base/v2/video/list/?fields="
        . 'id,title,video_description,create_time,cover_image_url,share_url,like_count,width,height,duration',
        array_merge($headers, ['Content-Type: application/json']),
        json_encode(['max_count' => min(20, $c['per_source'])]));

    $author = [
        'authorName' => (string) ($user['display_name'] ?? 'TikTok'),
        'authorHandle' => $t['handle'] ?? null,
        'authorAvatar' => sw_localize($c, $user['avatar_url'] ?? null, 'tt-avatar', 7)[0],
    ];

    $posts = [];
    foreach ($list['data']['videos'] ?? [] as $v) {
        $id = 'tt_' . $v['id'];
        [$thumb] = sw_localize($c, $v['cover_image_url'] ?? null, $id);
        $posts[] = sw_post($author + [
            'id' => $id,
            'platform' => 'tiktok',
            'publishedAt' => isset($v['create_time']) ? gmdate('c', (int) $v['create_time']) : null,
            'mediaType' => $thumb ? 'video' : 'text',
            'aspectRatio' => sw_ratio($v['width'] ?? 0, $v['height'] ?? 0, '9:16'),
            'thumbnailUrl' => $thumb,
            'mediaUrl' => null,
            'embedUrl' => 'https://www.tiktok.com/player/v1/' . rawurlencode((string) $v['id']),
            'caption' => trim((string) ($v['video_description'] ?? '')) ?: (string) ($v['title'] ?? ''),
            'likes' => $v['like_count'] ?? null,
            'permalink' => $v['share_url'] ?? 'https://www.tiktok.com/',
        ]);
    }
    return $posts;
}

/** Gültiges Access-Token liefern; das (rotierende) Refresh-Token wird im privaten Cache gespeichert. */
function sw_tiktok_token(array $c): string
{
    $file = sw_private_dir($c) . '/tiktok-token.json';
    $store = sw_read_json($file) ?? [];
    if (!empty($store['access_token']) && ($store['expires_at'] ?? 0) > time() + 300) return $store['access_token'];

    $res = sw_tiktok_json('POST', rtrim($c['endpoints']['tiktok'], '/') . '/v2/oauth/token/',
        ['Content-Type: application/x-www-form-urlencoded'],
        http_build_query([
            'client_key' => $c['tiktok']['client_key'],
            'client_secret' => $c['tiktok']['client_secret'],
            'grant_type' => 'refresh_token',
            'refresh_token' => $store['refresh_token'] ?? $c['tiktok']['refresh_token'],
        ]));
    if (empty($res['access_token'])) {
        throw new RuntimeException('TikTok: Token-Erneuerung fehlgeschlagen ' . ($res['error_description'] ?? ''));
    }
    sw_write_atomic($file, json_encode([
        'access_token' => $res['access_token'],
        'expires_at' => time() + (int) ($res['expires_in'] ?? 86400),
        'refresh_token' => $res['refresh_token'] ?? ($store['refresh_token'] ?? $c['tiktok']['refresh_token']),
    ]));
    return $res['access_token'];
}

function sw_tiktok_json(string $method, string $url, array $headers, ?string $body = null): array
{
    $data = sw_request_json($method, $url, $headers, $body);
    $code = $data['error']['code'] ?? 'ok';
    if ($code !== 'ok' && $code !== '') throw new RuntimeException("TikTok: $code " . ($data['error']['message'] ?? ''));
    return $data;
}


/* =====================================================================
 * YouTube (Data API v3) – nur API-Schlüssel, öffentliche Daten
 * channels (1) + playlistItems (1) + videos (1) = ca. 3 Quota-Einheiten pro Abfrage
 * ===================================================================== */

function sw_fetch_youtube(array $c): array
{
    $y = $c['youtube'] + ['shorts_max_seconds' => 60];
    $base = rtrim($c['endpoints']['youtube'], '/');
    $key = ['key' => $y['api_key']];

    $channel = sw_get_json("$base/channels?" . http_build_query($key + ['part' => 'snippet', 'id' => $y['channel_id']]))['items'][0]['snippet'] ?? [];
    // Uploads-Playlist eines Kanals: „UC…“ → „UU…“ (spart einen API-Aufruf)
    $playlist = 'UU' . substr($y['channel_id'], 2);
    $items = sw_get_json("$base/playlistItems?" . http_build_query($key + ['part' => 'contentDetails', 'playlistId' => $playlist, 'maxResults' => $c['per_source']]))['items'] ?? [];
    $ids = array_values(array_filter(array_map(fn($i) => $i['contentDetails']['videoId'] ?? null, $items)));
    if (!$ids) return [];
    $videos = sw_get_json("$base/videos?" . http_build_query($key + ['part' => 'snippet,contentDetails,statistics,status', 'id' => implode(',', $ids)]))['items'] ?? [];

    $author = [
        'authorName' => (string) ($channel['title'] ?? 'YouTube'),
        'authorHandle' => $channel['customUrl'] ?? null,
        'authorAvatar' => sw_localize($c, $channel['thumbnails']['default']['url'] ?? null, 'yt-avatar', 7)[0],
    ];

    $posts = [];
    foreach ($videos as $v) {
        if (($v['status']['privacyStatus'] ?? 'public') !== 'public') continue;
        $id = 'yt_' . $v['id'];
        $s = $v['snippet'] ?? [];
        $th = $s['thumbnails'] ?? [];
        [$thumb] = sw_localize($c, ($th['maxres'] ?? $th['standard'] ?? $th['high'] ?? $th['medium'] ?? [])['url'] ?? null, $id);
        $seconds = sw_iso_seconds($v['contentDetails']['duration'] ?? '');
        $isShort = $seconds > 0 && $seconds <= (int) $y['shorts_max_seconds']; // 0 = Livestream
        $description = trim((string) ($s['description'] ?? ''));

        $posts[] = sw_post($author + [
            'id' => $id,
            'platform' => 'youtube',
            'publishedAt' => $s['publishedAt'] ?? null,
            'mediaType' => $thumb ? 'video' : 'text',
            'aspectRatio' => $isShort ? '9:16' : '16:9',
            'thumbnailUrl' => $thumb,
            'mediaUrl' => null,
            'embedUrl' => ($v['status']['embeddable'] ?? true) ? 'https://www.youtube-nocookie.com/embed/' . rawurlencode($v['id']) : null,
            'caption' => trim(($s['title'] ?? '') . ($description !== '' ? "\n\n" . sw_cut($description, 400) : '')),
            'likes' => isset($v['statistics']['likeCount']) ? (int) $v['statistics']['likeCount'] : null,
            'permalink' => $isShort ? "https://www.youtube.com/shorts/{$v['id']}" : "https://www.youtube.com/watch?v={$v['id']}",
        ]);
    }
    return $posts;
}

function sw_iso_seconds(string $iso): int
{
    if (!preg_match('/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/', $iso, $m)) return PHP_INT_MAX;
    return ((int) ($m[1] ?? 0)) * 86400 + ((int) ($m[2] ?? 0)) * 3600 + ((int) ($m[3] ?? 0)) * 60 + (int) ($m[4] ?? 0);
}


/* =====================================================================
 * Gemeinsame Helfer
 * ===================================================================== */

/** Einheitliches Beitragsformat – exakt die Felder aus feed.schema.json. */
function sw_post(array $p): array
{
    $caption = (string) ($p['caption'] ?? '');
    preg_match_all('/#([\p{L}\p{N}_]+)/u', $caption, $m);
    $date = strtotime((string) ($p['publishedAt'] ?? '')) ?: time();
    return [
        'id' => (string) $p['id'],
        'platform' => $p['platform'],
        'authorName' => $p['authorName'],
        'authorHandle' => $p['authorHandle'] ?? null,
        'authorAvatar' => $p['authorAvatar'] ?? null,
        'publishedAt' => gmdate('Y-m-d\TH:i:s\Z', $date),
        'mediaType' => $p['mediaType'],
        'aspectRatio' => $p['aspectRatio'] ?? null,
        'thumbnailUrl' => $p['thumbnailUrl'] ?? null,
        'mediaUrl' => $p['mediaUrl'] ?? null,
        'slides' => $p['slides'] ?? [],
        'embedUrl' => $p['embedUrl'] ?? null,
        'caption' => $caption,
        'likes' => isset($p['likes']) ? (int) $p['likes'] : null,
        'permalink' => (string) $p['permalink'],
        'pinned' => false,
        'tags' => array_values(array_unique(array_map(fn($t) => function_exists('mb_strtolower') ? mb_strtolower($t) : strtolower($t), $m[1]))),
    ];
}

/** Breite/Höhe → nächstliegendes unterstütztes Seitenverhältnis. */
function sw_ratio($w, $h, string $fallback): string
{
    $w = (float) $w; $h = (float) $h;
    if ($w <= 0 || $h <= 0) return $fallback;
    $r = $w / $h;
    $best = $fallback; $diff = INF;
    foreach (['9:16' => 9 / 16, '4:5' => 0.8, '1:1' => 1.0, '16:9' => 16 / 9] as $name => $value) {
        if (abs(log($r / $value)) < $diff) { $diff = abs(log($r / $value)); $best = $name; }
    }
    return $best;
}

/**
 * Bild eines Netzwerk-CDNs auf den eigenen Server kopieren.
 * Gibt [öffentliche URL|null, Breite, Höhe] zurück. CDN-Links von Meta/TikTok laufen ohnehin nach
 * wenigen Stunden ab – die lokale Kopie bleibt gültig und verrät Besuchern-IPs nicht an Dritte.
 */
function sw_localize(array $c, ?string $url, string $name, int $maxAgeDays = 0): array
{
    if (!$url) return [null, 0, 0];
    if (!$c['localize_media']) return [$url, 0, 0];

    $host = (string) parse_url($url, PHP_URL_HOST);
    if (parse_url($url, PHP_URL_SCHEME) !== 'https' || !preg_match($c['media_hosts'], $host)) return [null, 0, 0];

    $dir = sw_media_dir($c);
    $base = preg_replace('/[^A-Za-z0-9_-]/', '_', $name);
    $existing = sw_media_files("$dir/$base.*")[0] ?? null;
    $public = fn($file) => rtrim($c['media_url'], '/') . '/' . basename($file);
    $known = function () use ($existing, $public) {
        if (!$existing) return [null, 0, 0];
        $size = @getimagesize($existing) ?: [0, 0];
        return [$public($existing), $size[0], $size[1]];
    };
    if ($existing && (!$maxAgeDays || filemtime($existing) > time() - $maxAgeDays * 86400)) return $known();

    try {
        [$status, $bin] = sw_request('GET', $url, [], null, 8 * 1024 * 1024);
    } catch (Throwable $e) {
        return $known(); // Download fehlgeschlagen: ältere Kopie weiterverwenden
    }
    $info = $status === 200 ? @getimagesizefromstring($bin) : false;
    $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'][$info['mime'] ?? ''] ?? null;
    if (!$ext) return $known();

    if ($existing) @unlink($existing);
    sw_write_atomic("$dir/$base.$ext", $bin);
    return [rtrim($c['media_url'], '/') . "/$base.$ext", $info[0], $info[1]];
}

function sw_image_size(array $c, string $publicUrl): array
{
    $file = sw_media_dir($c) . '/' . basename($publicUrl);
    $size = is_file($file) ? (@getimagesize($file) ?: [0, 0]) : [0, 0];
    return [$size[0], $size[1]];
}

/** Lokale Bilder entfernen, die seit 3 Tagen in keinem Beitrag mehr vorkommen. */
function sw_cleanup_media(array $c, array $posts): void
{
    if (!$c['localize_media']) return;
    $used = [];
    array_walk_recursive($posts, function ($v) use (&$used) { if (is_string($v)) $used[basename($v)] = true; });
    foreach (sw_media_files(sw_media_dir($c) . '/*') as $f) {
        if (!isset($used[basename($f)]) && filemtime($f) < time() - 3 * 86400) @unlink($f);
    }
}

/** Bilddateien zu einem Muster (ohne GLOB_BRACE, das nicht überall verfügbar ist). */
function sw_media_files(string $pattern): array
{
    return array_values(array_filter(glob($pattern) ?: [], fn($f) => preg_match('/\.(jpe?g|png|webp|gif)$/i', $f)));
}

function sw_get_json(string $url): array
{
    return sw_request_json('GET', $url);
}

function sw_request_json(string $method, string $url, array $headers = [], ?string $body = null): array
{
    [$status, $raw] = sw_request($method, $url, array_merge(['Accept: application/json'], $headers), $body);
    $data = json_decode($raw, true);
    if ($status >= 400 || !is_array($data)) {
        $msg = $data['error']['message'] ?? $data['error_description'] ?? ($data['error']['code'] ?? 'ungültige Antwort');
        throw new RuntimeException("HTTP $status: " . (is_string($msg) ? $msg : json_encode($msg)));
    }
    return $data;
}

function sw_request(string $method, string $url, array $headers = [], ?string $body = null, int $maxBytes = 5 * 1024 * 1024): array
{
    $ch = curl_init($url);
    $buffer = '';
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_FOLLOWLOCATION => false, // keine Weiterleitung auf fremde Hosts
        CURLOPT_USERAGENT => 'SocialWall/1.0 (+server-side aggregator)',
        CURLOPT_WRITEFUNCTION => function ($ch, $chunk) use (&$buffer, $maxBytes) {
            $buffer .= $chunk;
            return strlen($buffer) > $maxBytes ? 0 : strlen($chunk); // Abbruch bei zu großen Antworten
        },
    ]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    $ok = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    if ($ok === false) throw new RuntimeException('Verbindung fehlgeschlagen: ' . $error);
    return [$status, $buffer];
}

/** Zugangsdaten niemals in Fehlermeldungen/Logs. */
function sw_clean_error(string $msg): string
{
    $msg = preg_replace('/(access_token|key|client_secret|refresh_token|token)=[^&\s"]+/i', '$1=***', $msg);
    return sw_cut((string) $msg, 300);
}

function sw_cut(string $s, int $len): string
{
    if (function_exists('mb_strlen')) return mb_strlen($s) > $len ? rtrim(mb_substr($s, 0, $len - 1)) . '…' : $s;
    return strlen($s) > $len ? substr($s, 0, $len - 3) . '...' : $s;
}

function sw_private_dir(array $c): string
{
    $dir = $c['cache_dir'];
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
        // Apache: Zugriff von außen sperren (nginx: siehe README)
        @file_put_contents("$dir/.htaccess", "Require all denied\n");
        @file_put_contents("$dir/index.html", '');
    }
    return $dir;
}

function sw_media_dir(array $c): string
{
    $dir = $c['media_dir'];
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
        @file_put_contents("$dir/index.html", '');
    }
    return $dir;
}

function sw_read_json(string $file): ?array
{
    if (!is_file($file)) return null;
    $data = json_decode((string) file_get_contents($file), true);
    return is_array($data) ? $data : null;
}

function sw_write_atomic(string $file, string $content): void
{
    $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (file_put_contents($tmp, $content) === false || !rename($tmp, $file)) {
        @unlink($tmp);
        throw new RuntimeException('Cache nicht beschreibbar: ' . basename(dirname($file)));
    }
}
