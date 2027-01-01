# SV Soltau – Vereins-Apps (Projektwissen für Claude)

Diese Datei fasst zusammen, was in den bisherigen Chats entschieden wurde. Claude liest sie zu Beginn
jeder Sitzung. Bei neuen Grundsatzentscheidungen hier ergänzen.

## Ziel
Eine Stelle pflegen, überall ausrollen: **ein Repository, eine Datenbank (Supabase), ein Login** für alle
Vereins-Apps des SV Soltau von 1912 e.V. Nutzer: Trainer, Co-Trainer/Betreuer, Kassenwarte, Sportliche
Leitung, Spieler und Eltern – ca. 30 Mannschaften von der U6 bis zu den Herren.

## Apps in diesem Repository
| Pfad | App | Stand |
|---|---|---|
| `/` (`index.html`, `js/`, `css/`) | **Soccer Coach** – Heimtraining für Kinder (Übungen, Abzeichen, Wochenplan) | live für die U10 unter training.svsoltau.de |
| `/verein/` | **Teamzentrale** – Trainer- und Vereins-App (Kader, Training, Spiele, Zu-/Absagen, Kasse …) | Demo-Modus, Einrichtung siehe `docs/TEAMZENTRALE_EINRICHTUNG.md` |
| `supabase/schema.sql` | Datenbank der Kinder-App (Tabellen ohne Präfix) | live |
| `supabase/teamzentrale.sql` | Datenbank der Teamzentrale (alle Tabellen `tz_*`), wiederholbar ausführbar | bereit |
| `supabase/functions/` | Edge Functions: `anmeldung-mail` (Mail an info@svsoltau.de), `kalender` (ICS-Abo), `push` (Benachrichtigungen) | bereit |

**Entscheidung (Jan. 2027): Soccer Coach und Teamzentrale bleiben vorerst getrennte Apps**. Sie haben
eigene Kinderliste bzw. eigenen Kader, eigenes Login und keine Verlinkung. Sie teilen sich nur Repository
und Supabase-Projekt. Nicht ohne Rückfrage zusammenführen. Später weitere Vereins-Apps im selben Supabase-Projekt. Eine Arbeits-App/Dashboard von Robin
gehört **nicht** in dieses Repository und nicht in dieses Supabase-Projekt.

## Technik-Regeln
- **Reines HTML/CSS/JavaScript (ES-Module), kein Build-Schritt, keine Abhängigkeiten.** Alles muss sich auf GitHub am Handy bearbeiten lassen.
- Sprache in Oberfläche, Code-Namen und Kommentaren: **Deutsch**, Anrede „du“.
- **Design Teamzentrale: Weiß/Schwarz** (Hintergrund weiß, Schrift schwarz, Hervorhebungen schwarz gefüllt). Keine Farben außer Grautönen. Logo: Hauptwappen `verein/bilder/wappen*.png`.
- Design Kinder-App: schwarz mit gelben Akzenten (nicht ändern ohne Rückfrage).
- Teamzentrale-Aufbau: `verein/js/struktur.js` (Bereiche/Seiten/Rollen) → `verein/js/app.js` (Router) → `verein/js/seiten/*.js`. Datenzugriff nur über `verein/js/daten.js` (Demo = localStorage, Online = Supabase REST per fetch).
- `verein/config.js`: `ONLINE = false` (Demo) / `true`; `PUSH_PUBLIC_KEY` (öffentlich). Geheime Schlüssel nur in Supabase-Secrets, nie ins Repository.
- Neue Tabellen immer mit `tz_`-Präfix, Row Level Security und Regel je Rolle in `supabase/teamzentrale.sql` (Helfer: `tz_trainer`, `tz_mitglied_in`, `tz_mein_spieler`, `tz_vereinsweit`, `tz_policy`).
- Rollen: `admin`/`leitung` (vereinsweit), `chef`, `co`, `kasse`, `spieler` (= Spieler/Eltern).
- Datenschutz: Kontaktdaten, Absagegründe, Passfotos, Dokumente nur für Trainerteam und eigene Familie. Keine IBAN digital erfassen.

## Arbeitsweise mit Robin
- In **Abschnitten** arbeiten: erst Struktur, dann Rückmeldung, dann nächster Schritt.
- ADHS-gerecht antworten: nächster Schritt zuerst, nummeriert, kurz, konkrete Zeitangaben.
- Nach jeder Änderung testen: alle Seiten in allen Rollen (Playwright, Handy + PC), Datenbank-Regeln in einem lokalen Postgres gegen `supabase/teamzentrale.sql`, Edge Functions mit `deno check`.
- Dummy zum Durchklicken: Artifact „SV Soltau Teamzentrale“ (Einzeldatei-Bundle der Demo, ohne echte Schlüssel).
- Git: auf dem vorgegebenen Feature-Branch arbeiten, nur auf Wunsch nach `main` mergen (Pull Request).

## Hosting-Entscheidungen
- Oberflächen: GitHub Pages (`training.svsoltau.de`), kostenlos.
- Vereinsdaten: ein Supabase-Projekt (Empfehlung: Konto auf den Verein, später Pro 25 $/Monat wegen täglicher Backups).
- **Teamzentrale soll auf Robins Hostinger-VPS laufen** (Ubuntu 24.04 mit **Coolify**; Supabase als Coolify-Dienst, `team.svs1912.cloud`; kein Caddy, Coolify belegt 80/443/8000): Anleitung `docs/VPS_EINRICHTUNG.md`, Skripte in `vps/`. Umschalten über `TEAMZENTRALE_URL`/`TEAMZENTRALE_ANON_KEY` in `verein/config.js`. Die Kinder-App bleibt bei Supabase Cloud.
- Push statt WhatsApp-Automatik; WhatsApp-Teilen-Knöpfe bleiben.

## Dokumente
`docs/TEAMZENTRALE_STRUKTUR.md` (Funktionen), `docs/TEAMZENTRALE_EINRICHTUNG.md` (Schritt für Schritt),
`docs/TEAMZENTRALE_KOSTEN.md`, `docs/HOSTING_EMPFEHLUNG.md`, `README.md`.
