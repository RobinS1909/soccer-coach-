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
- Passfotos sehen nur das Trainerteam und die eigene Familie. Sie werden verkleinert gespeichert (ca. 30 KB).
- Absagegründe (z. B. „krank“) sehen nur das Trainerteam und die eigene Familie. Die Mannschaft sieht nur, wer kommt.
- Die Datenbank steht in der EU (Supabase, Region Frankfurt).
- Für Kinder unter 16 braucht ihr eine Einwilligung der Eltern. Vorlage: `docs/Datenschutz-Elterninfo.md` und `eltern-paket/`.
- Am Saisonende setzt ihr abgehende Spieler auf „Abgang“ oder löscht sie.
