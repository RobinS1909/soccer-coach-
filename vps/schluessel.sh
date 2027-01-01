#!/usr/bin/env bash
# Erzeugt alle Geheimnisse für ein selbst betriebenes Supabase (Teamzentrale auf dem VPS).
# Aufruf auf dem VPS:  bash schluessel.sh > geheim.txt   – danach die Werte in supabase-project/.env eintragen.
# Die Datei geheim.txt NIE ins Repository oder in einen Chat kopieren.
set -euo pipefail

zufall() { openssl rand -base64 $(( $1 * 2 )) | tr -d "\n/+=" | cut -c1-"$1"; }
b64url() { openssl base64 -A | tr '+/' '-_' | tr -d '='; }

JWT_SECRET=$(zufall 48)
JETZT=$(date +%s)
BIS=$((JETZT + 10 * 365 * 24 * 3600))   # 10 Jahre gültig

jwt() { # $1 = Rolle
  local kopf inhalt unterschrift
  kopf=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url)
  inhalt=$(printf '{"role":"%s","iss":"supabase","iat":%s,"exp":%s}' "$1" "$JETZT" "$BIS" | b64url)
  unterschrift=$(printf '%s.%s' "$kopf" "$inhalt" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)
  printf '%s.%s.%s' "$kopf" "$inhalt" "$unterschrift"
}

cat <<AUSGABE
# ---- in supabase-project/.env eintragen ----
POSTGRES_PASSWORD=$(zufall 32)
JWT_SECRET=$JWT_SECRET
ANON_KEY=$(jwt anon)
SERVICE_ROLE_KEY=$(jwt service_role)
DASHBOARD_USERNAME=svsoltau
DASHBOARD_PASSWORD=$(zufall 24)
SECRET_KEY_BASE=$(zufall 64)
VAULT_ENC_KEY=$(zufall 32)
# ---- für die Funktionen (Push, automatische Erinnerung) ----
CRON_SECRET=$(zufall 32)
# ANON_KEY ist öffentlich: er kommt in verein/config.js (TEAMZENTRALE_ANON_KEY).
# Alle anderen Werte sind geheim.
AUSGABE
