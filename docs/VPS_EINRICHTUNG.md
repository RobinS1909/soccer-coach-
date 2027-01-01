# Teamzentrale auf dem eigenen Hostinger-VPS (Supabase selbst betreiben)

Die **Teamzentrale** läuft mit eigener Datenbank auf deinem VPS. Die **Kinder-App (Soccer Coach)** bleibt
unverändert bei Supabase Cloud. Die beiden Apps bleiben getrennt.

**Dauer:** ca. 2–3 Stunden beim ersten Mal. Danach ca. 1 Stunde im Monat für Updates und Prüfung der Sicherung.
**Du brauchst:**
- Hostinger VPS **KVM 2 oder größer**, Ubuntu 24.04, Rechenzentrum in der EU
- Zugriff auf die DNS-Einstellungen von `svsoltau.de` (Vorstand bzw. Webmaster)
- ein Postfach für den Versand, z. B. `noreply@svsoltau.de`, mit den SMTP-Daten

> **Verantwortung:** Auf dem eigenen Server bist du für Updates, Sicherheit und Backups zuständig.
> Bei Kinderdaten, Passfotos und Geburtsurkunden ist das Pflicht, nicht Kür.
> Bei Hostinger den Auftragsverarbeitungsvertrag (AVV) abschließen.

## Weg A: Mit Coolify (Robins Server: Ubuntu 24.04 + Coolify) – **empfohlen**

Coolify übernimmt HTTPS, die Weiterleitung und die meisten Schlüssel. **Kein Caddy installieren:** Coolify belegt
die Ports 80 und 443 selbst, und Port 8000 ist die Coolify-Oberfläche. Dauer: ca. 1–1,5 Stunden.

> **Stand 01.01.2027 (Coolify 4.7.13):** Auf Robins Server eingerichtet unter **`https://team.svs1912.cloud`**, Projekt
> „Teamzentrale“ in Coolify. `api.svsoltau.de` gibt es nicht, weil die DNS-Einträge von `svsoltau.de` beim Verein liegen.
> **Offen:** SMTP-Passwort, Push-Schlüssel (VAPID), automatische Erinnerung, erster Admin.

1. **DNS:** A-Record `team` in `svs1912.cloud` → IP des VPS (vorhanden).
2. **Supabase anlegen:** Coolify → *Projects* → *New Project* „Teamzentrale“ → *New Resource* → „Supabase“ → *Configure*.
3. **Datenbankname:** Unter *General* bei *PostgreSQL – Database Name* `postgres` eintragen und speichern.
   Ist das Feld leer, lässt sich die Compose-Datei nicht speichern.
4. **Adresse:** Unter *Domains* beim Dienst **Supabase Envoy** (früher „Kong“): `https`, `team.svs1912.cloud`, Port `8000`.
   Der Port gilt nur im Container; von außen läuft alles über HTTPS 443.
5. **Umgebungsvariablen:** Passwörter und Schlüssel erzeugt Coolify **selbst**, `vps/schluessel.sh` brauchst du nicht. Setzen:
   ```
   GOTRUE_SITE_URL=https://training.svsoltau.de/verein/
   ADDITIONAL_REDIRECT_URLS=https://training.svsoltau.de/verein/**
   ENABLE_PHONE_SIGNUP=false
   SMTP_ADMIN_EMAIL=noreply@svsoltau.de
   SMTP_HOST=smtp.ionos.de   SMTP_PORT=465   SMTP_USER=noreply@svsoltau.de   SMTP_PASS=<Passwort>
   SMTP_SENDER_NAME=SV Soltau Teamzentrale
   ```
   Die Vorgaben `ENABLE_EMAIL_SIGNUP=true`, `ENABLE_EMAIL_AUTOCONFIRM=false` und `FUNCTIONS_VERIFY_JWT=false` passen schon.
   **Achtung:** Chrome füllt in diesem Dialog gern gespeicherte Anmeldedaten ein (E-Mail bei *Comment*, Passwort bei *Value*).
   Vor dem Speichern beide Felder leeren und neu ausfüllen.
6. **Variablen für die Funktionen:** *Edit Compose File* → Dienst `supabase-edge-functions` → unter `environment:` ergänzen:
   ```yaml
         - 'SMTP_HOST=${SMTP_HOST}'
         - 'SMTP_PORT=${SMTP_PORT:-465}'
         - 'SMTP_USER=${SMTP_USER}'
         - 'SMTP_PASS=${SMTP_PASS}'
         - 'MAIL_FROM=${MAIL_FROM:-SV Soltau Teamzentrale <noreply@svsoltau.de>}'
         - 'MAIL_TO=${MAIL_TO:-info@svsoltau.de}'
         - 'VAPID_PUBLIC_KEY=${VAPID_PUBLIC_KEY:-}'
         - 'VAPID_PRIVATE_KEY=${VAPID_PRIVATE_KEY:-}'
         - 'VAPID_SUBJECT=${VAPID_SUBJECT:-mailto:info@svsoltau.de}'
         - 'CRON_SECRET=${SERVICE_PASSWORD_64_CRON}'
   ```
   `SERVICE_PASSWORD_64_CRON` erzeugt Coolify selbst. Das VAPID-Paar entsteht mit `npx web-push generate-vapid-keys`.
7. **Starten:** *Deploy* (ca. 4 Minuten). `https://team.svs1912.cloud` fragt danach nach dem Dashboard-Login
   (*General* → *Admin-User* / *Admin-Password*). Die Datenbank bleibt **nicht öffentlich**.
8. **Funktionen und Tabellen** im Coolify-Terminal (Server *localhost*):
   ```bash
   git clone --depth 1 https://github.com/RobinS1909/soccer-coach- /opt/teamzentrale/app
   ORDNER=$(docker ps --filter name=supabase-db --format '{{.Names}}' | head -1 | sed 's/^supabase-db-//')
   cp -r /opt/teamzentrale/app/supabase/functions/* /data/coolify/services/$ORDNER/volumes/functions/
   docker exec -i supabase-db-$ORDNER psql -U postgres -d postgres -v ON_ERROR_STOP=1 -1 -q \
     < /opt/teamzentrale/app/supabase/teamzentrale.sql
   ```
9. **App umstellen:** wie Schritt 10 unten, mit `TEAMZENTRALE_URL = 'https://team.svs1912.cloud'`. Der ANON-Schlüssel ist
   `SERVICE_SUPABASEANON_KEY`. Für die automatische Erinnerung im Cron-Befehl `http://supabase-envoy:8000/functions/v1/push` verwenden.
10. **Sicherungen:** `vps/backup.sh` nach `/opt/teamzentrale/` kopieren und per `crontab` starten (Schritt 11 unten).
    Dazu die VPS-Backups bei Hostinger einschalten.

---

## Weg B: Ohne Coolify (reines Docker + Caddy)

Alle Befehle werden auf dem VPS ausgeführt (per SSH: `ssh root@<IP-des-VPS>`).

---

## 1. DNS-Eintrag anlegen (5 Min., einmalig)
Beim Anbieter der Domain `svsoltau.de` einen **A-Record** anlegen:
`api` → `<IP-Adresse deines VPS>`. Es kann bis zu 1 Stunde dauern, bis er wirkt.

## 2. Server absichern (15 Min.)
```bash
apt update && apt -y upgrade
apt -y install ufw fail2ban unattended-upgrades git
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
dpkg-reconfigure -f noninteractive unattended-upgrades
```
Empfohlen: SSH nur noch mit Schlüssel statt Passwort (Hostinger-Panel → SSH-Schlüssel).

## 3. Docker installieren (5 Min.)
Bei Hostinger kannst du auch die Vorlage „Ubuntu 24.04 mit Docker“ wählen, dann fällt dieser Schritt weg.
```bash
curl -fsSL https://get.docker.com | sh
docker compose version
```

## 4. Supabase holen (10 Min.)
```bash
mkdir -p /opt/teamzentrale && cd /opt/teamzentrale
git clone --depth 1 https://github.com/supabase/supabase supabase-src
mkdir supabase && cp -rf supabase-src/docker/* supabase/ && cp supabase-src/docker/.env.example supabase/.env
git clone --depth 1 https://github.com/RobinS1909/soccer-coach- app
cp app/vps/backup.sh /opt/teamzentrale/ && chmod +x /opt/teamzentrale/backup.sh
```

## 5. Geheimnisse erzeugen und eintragen (20 Min.)
```bash
bash /opt/teamzentrale/app/vps/schluessel.sh > /root/geheim.txt && chmod 600 /root/geheim.txt
cat /root/geheim.txt
nano /opt/teamzentrale/supabase/.env
```
In `.env` die Werte aus `geheim.txt` übernehmen und zusätzlich setzen:
```
SITE_URL=https://training.svsoltau.de/verein/
ADDITIONAL_REDIRECT_URLS=https://training.svsoltau.de/verein/**
API_EXTERNAL_URL=https://api.svsoltau.de
SUPABASE_PUBLIC_URL=https://api.svsoltau.de
ENABLE_EMAIL_SIGNUP=true
ENABLE_EMAIL_AUTOCONFIRM=false
SMTP_ADMIN_EMAIL=noreply@svsoltau.de
SMTP_HOST=<SMTP-Server, z. B. smtp.ionos.de>
SMTP_PORT=465
SMTP_USER=noreply@svsoltau.de
SMTP_PASS=<Passwort des Postfachs>
SMTP_SENDER_NAME=SV Soltau Teamzentrale
FUNCTIONS_VERIFY_JWT=false
```
`FUNCTIONS_VERIFY_JWT=false` ist nötig, weil Eltern das Anmeldeformular ohne Konto nutzen. Die Funktionen
prüfen Login und Rolle selbst.

## 6. Ports nur intern öffnen (10 Min., **wichtig**)
Docker umgeht die Firewall. In `/opt/teamzentrale/supabase/docker-compose.yml` bei **allen** `ports:`-Einträgen
`127.0.0.1:` davorsetzen, zum Beispiel:
```
- 127.0.0.1:8000:8000
- 127.0.0.1:8443:8443
- 127.0.0.1:5432:5432
- 127.0.0.1:6543:6543
```
Danach prüfen: `ss -tlnp | grep -E ':(8000|8443|5432|6543)'` muss überall `127.0.0.1` zeigen.

## 7. Funktionen (Mail, Kalender, Push) einbinden (15 Min.)
```bash
cp -r /opt/teamzentrale/app/supabase/functions/* /opt/teamzentrale/supabase/volumes/functions/
npx --yes web-push generate-vapid-keys     # ergibt Public Key + Private Key
```
In `docker-compose.yml` beim Dienst **`functions`** unter `environment:` ergänzen:
```
VAPID_PUBLIC_KEY: <öffentlicher Schlüssel>
VAPID_PRIVATE_KEY: <privater Schlüssel>
VAPID_SUBJECT: mailto:info@svsoltau.de
CRON_SECRET: <CRON_SECRET aus geheim.txt>
SMTP_HOST: <wie oben>
SMTP_PORT: "465"
SMTP_USER: noreply@svsoltau.de
SMTP_PASS: <Passwort>
MAIL_FROM: SV Soltau Teamzentrale <noreply@svsoltau.de>
MAIL_TO: info@svsoltau.de
```

## 8. Starten und HTTPS einschalten (15 Min.)
```bash
cd /opt/teamzentrale/supabase && docker compose pull && docker compose up -d
apt -y install caddy
cp /opt/teamzentrale/app/vps/Caddyfile /etc/caddy/Caddyfile && systemctl reload caddy
```
Test (ANON_KEY aus `geheim.txt`):
```bash
curl -s https://api.svsoltau.de/rest/v1/ -H "apikey: <ANON_KEY>" | head -c 200
```

## 9. Datenbank der Teamzentrale anlegen (10 Min.)
1. `https://api.svsoltau.de` öffnen und mit `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD` anmelden.
2. Im **SQL Editor** den Inhalt von `supabase/teamzentrale.sql` ausführen.
3. Automatische Erinnerung am Vortag (optional):
   ```sql
   create extension if not exists pg_cron; create extension if not exists pg_net;
   select cron.schedule('tz-erinnerung', '0 17 * * *', $$
     select net.http_post(url := 'http://kong:8000/functions/v1/push',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
       body := '{"art":"auto-erinnerung"}'::jsonb) $$);
   ```

## 10. Teamzentrale auf den VPS umstellen (5 Min., auf GitHub)
In `verein/config.js`:
```js
export const ONLINE = true;
export const TEAMZENTRALE_URL = 'https://api.svsoltau.de';
export const TEAMZENTRALE_ANON_KEY = '<ANON_KEY>';   // öffentlich, darf ins Repository
export const PUSH_PUBLIC_KEY = '<öffentlicher VAPID-Schlüssel>';
```
Danach registrierst du dich in der App und machst dich zum Admin (siehe `TEAMZENTRALE_EINRICHTUNG.md`, Schritt 4).

## 11. Sicherungen (15 Min. einrichten, monatlich 5 Min. prüfen)
```bash
crontab -e
# Zeile einfügen:
30 3 * * * /opt/teamzentrale/backup.sh >> /var/log/teamzentrale-backup.log 2>&1
```
- Das Skript sichert täglich um 3:30 Uhr die ganze Datenbank inklusive Logins und behält 14 Tage.
- **Kopie außer Haus:** Bei Hostinger zusätzlich die VPS-Backups bzw. Snapshots einschalten. Optional die
  Dateien aus `/opt/teamzentrale/backups` per `rclone` in einen zweiten Speicher kopieren.
- **Einmal im Monat testen,** ob die Sicherung lesbar ist:
  `docker exec -i supabase-db pg_restore --list < $(ls -t /opt/teamzentrale/backups/*.dump | head -1) | head`

## 12. Monatliche Pflege (ca. 30–60 Min.)
```bash
apt update && apt -y upgrade
cd /opt/teamzentrale/supabase && docker compose pull && docker compose up -d
tail -5 /var/log/teamzentrale-backup.log
df -h /
```

## Speicher und Leistung (KVM 2: 8 GB RAM, 100 GB)
| Teil | Bedarf |
|---|---|
| Supabase (Docker-Programme) | ca. 4–6 GB Platte, 3–4 GB RAM |
| Daten pro Saison | ca. 30 MB |
| Passfotos, Dokumente | ca. 0,5–1 GB |
| 14 Tage Sicherungen | ca. 2–5 GB |
| **Summe** | **ca. 8–12 GB** |

Auf dem eigenen Server gibt es **keine Grenze von 500 MB** wie im Free-Plan von Supabase. Dokumente
können also in der Datenbank bleiben.
