# Teamzentrale – Kosten für den ganzen Verein (ca. 30 Mannschaften, U6 bis Herren)

Stand: 29.11.2026. Die Preise stammen von den Tarifseiten der Anbieter. Supabase rechnet in US-Dollar ab.
Prüft die Preise vor dem Start bitte noch einmal auf supabase.com/pricing.

## Kurzfassung

| Phase | Monatlich | Jährlich |
|---|---|---|
| **Start / Pilot** (einige Mannschaften, Gratis-Tarif) | **0 €** | **0 €** |
| **Empfohlen für alle 30 Mannschaften** (Supabase Pro) | **ca. 25 US-$ ≈ 23–28 €** | **ca. 280–340 €** |

Die Spanne beim Pro-Tarif ergibt sich aus dem Dollarkurs und daraus, ob Mehrwertsteuer anfällt.

Zum Vergleich:
- **Teamodo, Vereinstarif:** 50–100 € im Monat, also 600–1.200 € im Jahr. Bei 30 Mannschaften ist das obere Ende wahrscheinlich.
- **Teamodo, Einzeltarife:** 30 × 19,90 € ergibt rund 600 € im Monat.
- **SpielerPlus, Team-Premium:** 30 × 5,99 € ergibt rund 180 € im Monat (Angabe laut Teamodo-Vergleichsseite).

Außerdem fallen an:
- **Keine Lizenzkosten.**
- **Keine App-Store-Gebühren:** Die App läuft im Browser und lässt sich auf den Startbildschirm legen.
- **Keine Kosten pro Spieler.**

---

## Mengengerüst: Was der Verein verbraucht

| Größe | Annahme | Pro Saison |
|---|---|---|
| Mannschaften | 30 | – |
| Spieler | Jugend ca. 14, Erwachsene ca. 20 pro Team | ca. 500 |
| Konten | ca. 75 Trainer/Betreuer + ca. 400 Eltern/Spieler | ca. 500 aktive Nutzer im Monat |
| Termine | ca. 2–3 Trainings + 1 Spiel pro Woche und Team | ca. 3.500 |
| Anwesenheits-Einträge | nur Ausnahmen; im schlimmsten Fall jeder Spieler bei jedem Training | höchstens ca. 50.000 Zeilen |
| Datenbank-Größe | inklusive Indizes | **ca. 10–30 MB** |

## Supabase: Gratis-Tarif oder Pro?

| Grenze | Gratis | Pro (25 US-$/Monat) | Unser Bedarf |
|---|---|---|---|
| Datenbank | 500 MB | 8 GB | 10–30 MB pro Saison ✔ |
| Aktive Nutzer | sehr großzügig (50.000) | 100.000 | ca. 500 ✔ |
| Datenverkehr | 5 GB/Monat | 250 GB/Monat | ca. 1–4 GB/Monat ⚠ knapp |
| Pausieren bei Nichtnutzung | nach 7 Tagen | nie | bei 30 Teams kein Problem, aber in den Sommerferien möglich ⚠ |
| Automatische Backups | **keine** | täglich, 7 Tage | **wichtig für einen ganzen Verein** |

**Datenverkehr:** Die App lädt nur die Daten der gerade geöffneten Mannschaft und nur die laufende Saison.
Etwa 500 Nutzer, die die App rund 25-mal im Monat öffnen, verursachen 1–4 GB. Das passt in den
Gratis-Tarif, lässt aber wenig Luft.

**Empfehlung:**
1. **Pilot mit 2–5 Mannschaften im Gratis-Tarif (0 €).** Ein Datenbank-Projekt reicht für Kinder-App und Teamzentrale zusammen.
2. **Sobald alle Mannschaften dabei sind: auf Pro wechseln.** Ausschlaggebend sind die täglichen
   Backups: Bei 500 Spielern, Kasse und Kontaktdaten wäre ein Datenverlust ein echtes Problem.
   Mehr Speicher ist nicht der Grund.
3. Bis dahin sichert ihr einmal im Monat in der App unter **Verein → Einstellungen → Sicherung herunterladen**.

## E-Mails (Registrierung, Passwort vergessen): 0 €

Der eingebaute Mailversand von Supabase ist für einen Verein zu knapp: wenige Mails pro Stunde,
teils nur an Projekt-Mitglieder. Bei rund 500 Konten braucht es einen eigenen Mailserver.
Es gibt zwei kostenlose Wege:
- **Vereinspostfach** der Domain svsoltau.de, zum Beispiel `noreply@svsoltau.de` beim bestehenden Webhoster.
  Dessen SMTP-Daten tragt ihr in Supabase unter *Authentication → Emails → SMTP Settings* ein.
- **Brevo (Gratis-Tarif):** bis zu 300 Mails am Tag. Das reicht auch zum Saisonstart.

## Mail-Versand bei Neuanmeldungen: 0 €

Die Supabase Edge Function ist in beiden Tarifen enthalten: 500.000 Aufrufe im Monat im Gratis-Tarif, 2 Mio. im Pro-Tarif.
Der Verein braucht ein paar hundert im Jahr. Verschickt wird über dasselbe Vereinspostfach wie oben.

## Push-Benachrichtigungen: 0 €

Web Push läuft über die Benachrichtigungsdienste von Google, Apple und Mozilla, die die Browser ohnehin nutzen.
Pro Nachricht fallen keine Kosten an, anders als bei der WhatsApp-Business-Schnittstelle.

## Hosting und Domain: 0 €

- **GitHub Pages:** wie bisher, unter `training.svsoltau.de/verein/`.
- **Domain:** svsoltau.de ist schon vorhanden, es entstehen keine Zusatzkosten.

## Einmalige Kosten

- **Keine Ausgaben.**
- **Zeitaufwand für die Einrichtung:** ca. 1–2 Stunden (siehe `TEAMZENTRALE_EINRICHTUNG.md`).
- **Pro Mannschaft:** Kader anlegen ca. 10 Minuten, Eltern-Links verschicken ca. 10 Minuten.

## Wann würde es teurer?

- **Über 8 GB Datenbank:** Das passiert praktisch nie. Fotos oder Videos speichert die App nicht, Übungsvideos sind nur Links.
- **Über 250 GB Datenverkehr im Monat:** unrealistisch für einen Verein.
- **Mehr Rechenleistung nötig:** bei einigen hundert gleichzeitigen Nutzern nicht nötig. Der kleinste Server ist im Pro-Preis enthalten.
