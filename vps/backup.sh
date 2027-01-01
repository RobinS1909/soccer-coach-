#!/usr/bin/env bash
# Tägliche Sicherung der Teamzentrale-Datenbank (selbst betriebenes Supabase auf dem VPS).
# Einrichten:  sudo crontab -e   →   30 3 * * * /opt/teamzentrale/backup.sh >> /var/log/teamzentrale-backup.log 2>&1
# Funktioniert mit Coolify und mit einer normalen docker-compose-Installation.
# Behält 14 Tage. Zusätzlich empfohlen: Kopie außer Haus (siehe docs/VPS_EINRICHTUNG.md, Schritt 8).
set -euo pipefail

ZIEL=/opt/teamzentrale/backups
BEHALTEN_TAGE=14
# Datenbank-Container finden (Coolify hängt eine Kennung an, z. B. supabase-db-abc123)
CONTAINER=$(docker ps --filter name=supabase-db --format '{{.Names}}' | head -1)
[ -n "$CONTAINER" ] || { echo "$(date '+%F %T') FEHLER: kein laufender supabase-db-Container gefunden"; exit 1; }
mkdir -p "$ZIEL"
chmod 700 "$ZIEL"

DATEI="$ZIEL/teamzentrale-$(date +%Y-%m-%d_%H%M).dump"
# Ganze Datenbank inkl. Logins (auth) im komprimierten Format
docker exec "$CONTAINER" pg_dump -U postgres -d postgres -Fc > "$DATEI"
chmod 600 "$DATEI"

# Prüfen, ob die Sicherung lesbar ist (sonst Fehler → steht im Log)
docker exec -i "$CONTAINER" pg_restore --list < "$DATEI" > /dev/null

# Alte Sicherungen löschen
find "$ZIEL" -name 'teamzentrale-*.dump' -mtime +"$BEHALTEN_TAGE" -delete

echo "$(date '+%F %T') Sicherung ok: $DATEI ($(du -h "$DATEI" | cut -f1))"
