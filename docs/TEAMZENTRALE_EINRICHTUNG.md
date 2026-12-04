# Teamzentrale einrichten (von Demo auf echte Daten)

Die Teamzentrale läuft zuerst im **Demo-Modus**: Alle Daten bleiben auf dem eigenen Gerät,
Beispieldaten für 30 Mannschaften sind schon drin. So lässt sich alles gefahrlos ausprobieren.

Für den Echtbetrieb sind diese Schritte nötig. Rechne mit etwa 1–2 Stunden.

## 1. Datenbank anlegen (Supabase, gleiches Projekt wie die Kinder-App)

1. Melde dich bei supabase.com an und öffne das Projekt der Heimtrainings-App.
2. Öffne links den **SQL Editor** und wähle **New query**.
3. Füge den kompletten Inhalt von `supabase/teamzentrale.sql` ein und klicke auf **Run**.
   - Das legt alle Tabellen an. Sie beginnen mit `tz_`, die Tabellen der Kinder-App bleiben unberührt.
   - Es legt auch die Zugriffsregeln an: Wer darf was sehen?
   - Und es trägt die 30 Mannschaften ein. Die Namen kannst du später in der App ändern.
   - Das Skript darf mehrfach ausgeführt werden, es geht dabei nichts verloren. Nach Updates der App
     (z. B. Spielerlaubnis, Zu-/Absagen) einfach erneut ausführen – neue Tabellen kommen dazu.

## 2. E-Mail-Versand einrichten

Supabase verschickt ohne eigenen Mailserver nur sehr wenige Mails. Für die Registrierungen von
Eltern und Trainern reicht das nicht.

1. In Supabase öffnest du **Authentication → Emails → SMTP Settings** und aktivierst „Enable custom SMTP“.
2. Trage die Daten eines Vereinspostfachs ein (z. B. `noreply@svsoltau.de` beim Webhoster) oder die eines Brevo-Kontos.
3. Unter **Authentication → URL Configuration**:
   - Bei **Site URL** trägst du `https://training.svsoltau.de/verein/` ein.
   - Bei **Redirect URLs** fügst du `https://training.svsoltau.de/verein/**` hinzu.

## 2b. Mail an die Geschäftsstelle für Neuanmeldungen (Edge Function)

Neuanmeldungen gehen per Mail an **info@svsoltau.de**. Das erledigt die Funktion
`supabase/functions/anmeldung-mail`. Sie wird einmalig vom PC aus eingerichtet,
mit der Supabase-Kommandozeile (`npx supabase`):

```
npx supabase login
npx supabase link --project-ref <Projekt-ID aus Project Settings>
npx supabase secrets set SMTP_HOST=smtp.ionos.de SMTP_PORT=465 SMTP_USER=noreply@svsoltau.de SMTP_PASS=<Passwort> \
  MAIL_FROM="SV Soltau Teamzentrale <noreply@svsoltau.de>" MAIL_TO=info@svsoltau.de
npx supabase functions deploy anmeldung-mail --no-verify-jwt
```

- **Port 465 (SSL) verwenden:** Supabase sperrt in diesen Funktionen die Ports 25 und 587.
- **Ohne Anmeldung aufrufbar:** `--no-verify-jwt` ist nötig, weil Eltern das Formular ohne Konto ausfüllen.
  Die Funktion verschickt nur Anmeldungen, zu denen der geheime Link passt.
  Die Empfängeradresse ist fest eingestellt, und pro Anmeldung geht höchstens eine Mail pro Minute raus.
- **Wenn die Mail scheitert:** Der Fehler steht beim Trainer unter Spieler → Neuanmeldung, dort gibt es „Mail jetzt senden“.

## 2c. Kalender-Abo (Edge Function)

```
npx supabase functions deploy kalender --no-verify-jwt
```
Danach erzeugt jedes Mitglied unter Profil → Kalender-Abo seinen persönlichen Link.

## 2d. Push-Benachrichtigungen (statt automatischer WhatsApp-Nachrichten)

Die App schickt Benachrichtigungen direkt aufs Handy: bei neuen Mitteilungen, abgesagten oder geänderten
Terminen und freigegebenem Kader, als Erinnerung zum Zu- oder Absagen und bei Absagen an den Trainer.
Das kostet nichts, läuft ohne WhatsApp oder Meta und funktioniert auf Android und iPhone. Auf dem iPhone
muss die App dafür auf dem Home-Bildschirm liegen.

1. **Schlüsselpaar erzeugen** (einmalig, am PC):
   ```
   npx web-push generate-vapid-keys
   ```
2. Den **öffentlichen** Schlüssel in `verein/config.js` bei `PUSH_PUBLIC_KEY` eintragen.
3. Den **privaten** Schlüssel nur in Supabase hinterlegen, **nie** ins Repository:
   ```
   npx supabase secrets set VAPID_PUBLIC_KEY=<öffentlich> VAPID_PRIVATE_KEY=<privat> \
     VAPID_SUBJECT=mailto:info@svsoltau.de CRON_SECRET=<langes Zufallswort>
   npx supabase functions deploy push --no-verify-jwt
   ```
   Die Funktion prüft das Login selbst:
   - Nur das Trainerteam darf an die Mannschaft senden.
   - Eltern dürfen nur eine Absage an die Trainer schicken.
4. **Automatische Erinnerung am Vortag** (optional, empfohlen). Im SQL Editor ausführen, `<PROJEKT>` und
   `<CRON_SECRET>` ersetzen; vorher unter Database → Extensions „pg_cron“ und „pg_net“ aktivieren:
   ```sql
   select cron.schedule('tz-erinnerung', '0 17 * * *', $$
     select net.http_post(
       url := 'https://<PROJEKT>.supabase.co/functions/v1/push',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
       body := '{"art":"auto-erinnerung"}'::jsonb)
   $$);
   ```
   Täglich um 17 Uhr (UTC, im Winter 18 Uhr deutscher Zeit) bekommen alle Familien eine Erinnerung,
   die für einen Termin am nächsten Tag noch nicht zu- oder abgesagt haben.
5. Jede/r schaltet die Benachrichtigungen selbst ein unter **Profil → Benachrichtigungen** und wählt dort, welche Arten kommen sollen.

Die WhatsApp-Knöpfe zum Teilen in eure Gruppen bleiben zusätzlich bestehen.

## 3. Teamzentrale einschalten

In `verein/config.js` änderst du `ONLINE = false` in `ONLINE = true`. Das geht auch direkt auf GitHub am Handy.
Die Zugangsdaten für Supabase kommen automatisch aus der vorhandenen `config.js`.

## 4. Dich zum Vereinsadmin machen

1. Öffne `https://training.svsoltau.de/verein/` und **registriere** dich mit Name, E-Mail und Passwort.
2. Bestätige die E-Mail.
3. In Supabase führst du im **SQL Editor** einmal diese Zeile aus (mit deiner E-Mail):
   ```sql
   insert into public.tz_mitglied (user_id, rolle, name)
   select id, 'admin', 'Robin' from auth.users where email = 'DEINE@MAIL.de';
   ```
4. Lade die App neu. Du siehst jetzt alle 30 Mannschaften.

## 5. Trainer und Eltern einladen

- **Trainer:** Wähle oben die Mannschaft und öffne **Verein → Trainerteam & Zugänge → „+ Trainer/Betreuer einladen“**.
  Der Link lässt sich per WhatsApp verschicken und ist 30 Tage gültig. Wer ihn öffnet und sich registriert, bekommt die Rolle.
- **Sportliche Leitung:** Lade sie genauso ein und wähle die Rolle „Sportliche Leitung (ganzer Verein)“.
- **Eltern:** Öffne **Spieler → Kader → Spieler antippen → „Zugang für Eltern/Spieler“**.
  Jedes Kind bekommt einen eigenen Link. Die Eltern sehen danach Termine und Treffpunkte, können ihr Kind abmelden und sehen eigene Kassenbeträge.
  Kontaktdaten anderer Familien sehen sie nicht.

## Wer darf was?

| Rolle | Darf |
|---|---|
| Vereinsadmin / Sportliche Leitung | alle Mannschaften, Mannschaften anlegen, Plätze, Vereinsübungen, alle Zugänge |
| Cheftrainer / Co-Trainer | alles in der eigenen Mannschaft, Trainer und Eltern einladen |
| Kassenwart | Mannschaftskasse; Termine und Kader nur lesen |
| Spieler / Eltern | Termine, Treffpunkt, freigegebener Kader bzw. Startelf, für das eigene Kind zu-/absagen, Passfoto hochladen, eigene Kassenbeträge |

Diese Regeln setzt die Datenbank durch. Selbst mit einer veränderten App kommt niemand an fremde Daten.

## Datenschutz

- Kontaktdaten liegen in einer eigenen Tabelle, die nur das Trainerteam lesen kann.
- **Neuanmeldungen** (Mitgliedsantrag, Unterschrift, Passfoto, Geburtsurkunde) sieht nur das Trainerteam der Mannschaft.
  Eltern kommen nur über ihren geheimen Link an das eigene Formular. Der Link gilt 90 Tage.
  Kontodaten (IBAN) werden bewusst nicht digital erfasst; das SEPA-Mandat geht auf Papier an die Geschäftsstelle.
- Passfotos sehen nur das Trainerteam und die eigene Familie. Sie werden verkleinert gespeichert (ca. 30 KB).
- Absagegründe (z. B. „krank“) sehen nur das Trainerteam und die eigene Familie. Die Mannschaft sieht nur, wer kommt.
- Die Datenbank steht in der EU (Supabase, Region Frankfurt).
- Für Kinder unter 16 braucht ihr eine Einwilligung der Eltern. Vorlage: `docs/Datenschutz-Elterninfo.md` und `eltern-paket/`.
- Am Saisonende setzt ihr abgehende Spieler auf „Abgang“ oder löscht sie.
