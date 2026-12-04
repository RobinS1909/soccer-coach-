# SV Soltau – Teamzentrale: Analyse und Struktur

Stand: 29.11.2026 · Abschnitte 1–9 umgesetzt

Die Teamzentrale ist die Trainer- und Vereins-App des SV Soltau. Vorbild ist **Teamodo**
(teamodo.de). Die Gestaltung ist schwarz-weiß. Sie liegt im Ordner `verein/` und läuft neben
der Heimtrainings-App der Kinder, ohne sie zu verändern: **training.svsoltau.de/verein/**

---

## 1. Was Teamodo ist (Analyse)

**Produkt:** All-in-One-App für Fußballtrainer und Vereine im Amateurfußball. Sie ersetzt
Excel-Listen, WhatsApp-Gruppen und mehrere Einzel-Apps. Es gibt sie im Browser und als App
für iOS und Android.

**Kernprinzipien**
- *Anwesenheit ist die Grundannahme:* Wer nichts angibt, gilt als dabei. Eingetragen werden nur Absagen.
- *Drei Zahlen statt einer:* Die Analyse trennt Teamtraining, individuell trainiert und gefehlt.
- *Kader zuerst:* Training, Aufstellung, Kasse und Bewertung bauen auf dem Kader auf.
- *Vereinsebene:* Alle Mannschaften liegen unter einem Verein, mit Rollen.
- *Spieler ohne App* werden trotzdem vollständig geführt, auch in Kasse und Anwesenheit.
- *Freigabe-Stufen* für die Spielvorbereitung: nur Treffpunkt, Kader oder Kader und Startelf.

**Interne App-Struktur** (aus dem Programmcode von teamodo.de gelesen)

| Bereich | Unterseiten |
|---|---|
| Übersicht | Kalender, nächstes Training, nächstes Spiel |
| Training | Trainingsplan, Einheit (Spieler / Ablauf / Notizen), Übungen, Analyse, Plätze, Belegung |
| Spiele | Spielliste, Aufstellung je Spiel, Spielvorbereitung (teilbarer Link) |
| Spieler | Kader, Spielerprofil, Spielergespräche, Bewertungen |
| Teammanagement | Kader-Übersicht, Abwesenheiten, Formationen, Standards, Materialdienst, Mannschaftskasse |
| Scouting | Beobachtungsliste, Spieler- und Teamberichte, Vergleich, Tags, Schattenkader |
| Staff | Trainerteam, Trainer-Gespräche |
| Finanzen (Vereinstarif) | Sponsoring, Gehälter, Vereinbarungen, Boni (Einsatz-, Saison-, Spielerboni), Auszahlungen |
| Profil | Konto, meine Abwesenheiten, meine Dateien, Trainer werben, Support |
| Admin | Benutzer, Vereine, Abos, Versionen |

**Rollen:** Cheftrainer, Co-Trainer/Betreuer, Jugendtrainer, Sportlicher Leiter, Kassenwart, Spieler.

**Bewusst nicht enthalten:** Mitgliederverwaltung mit Beitragseinzug, Videoanalyse, andere Sportarten.

**Preise (zum Vergleich):** 19,90 €/Monat für 1 Team, 34,90 € für 2 Teams, 44,90 € für 3 Teams.
Der Vereinstarif kostet 50–100 €/Monat. Spieler nutzen die App kostenlos.

**Design:** Desktop mit Seitenleiste links, Handy mit Leiste unten und „Mehr“-Menü.
Oben gibt es eine Mannschafts- und Vereinswahl. Unterseiten erscheinen als Reiter, Inhalte als Karten.

---

## 2. Unsere Struktur (umgesetzt)

Die Struktur steht zentral in **`verein/js/struktur.js`**: Bereiche, Unterseiten und Rollen.
Navigation, Reiter und Rollen-Filter werden daraus erzeugt.

| Bereich | Unterseiten | Wer sieht es |
|---|---|---|
| Übersicht | nächstes Training/Spiel, Hinweise, Monatskalender, Anwesenheit; für Eltern: „Mein Kind“ mit Absagen-Knopf | alle |
| Training | Kalender (Woche, Serien), Einheit (Anwesenheit Dabei/Fehlt/Individuell, Ablauf aus Übungen, Notizen, PDF), Übungen*, Analyse*, Plätze & Belegung* | alle (*Trainerteam) |
| Spiele | Spielplan mit Bilanz, Spielvorbereitung mit Freigabe-Stufen + WhatsApp, Aufstellung auf dem Spielfeld*, Spielbericht* | alle (*Trainerteam) |
| Spieler | Kader + Profil (Kontakt, Beteiligung, Tore, Entwicklung), **Spielerlaubnis** (Passfoto max. 6 Monate alt, Haken „Geschäftsstelle geklärt“, Pass-Nr.), Bewertungen + Vergleich, Gespräche | Trainerteam |
| Teammanagement | Abwesenheiten, Materialdienst (reihum), Mannschaftskasse, Standards (kommt später) | je nach Rolle |
| Scouting | Beobachtungsliste mit Status und Tags, Gegnerberichte | Trainerteam |
| Verein | Mannschaften (30), Trainerteam & Einladungen, Benutzer & Rollen, Einstellungen/Sicherung | Leitung, Trainer |
| Profil | Konto, Passfoto & Spielerlaubnis fürs eigene Kind, Abwesenheiten, Unterlagen | alle |

**Ergänzungen nach dem Vorbild von Kaderraum (kaderraum.de):**
- **Spielerakte / Dokumente:** Spielerpass, Einwilligung, Attest, Ausweis je Spieler oder für die ganze Mannschaft.
  Mit Ablaufdatum und Warnung 30 Tage vorher. Das Trainerteam entscheidet, ob Eltern ein Dokument sehen.
  Eltern laden Unterlagen ihres Kindes selbst hoch, zum Beispiel ein Attest.
- **Entwicklungsziele** je Spieler: Fortschritt in %, Zieldatum, sichtbar für Spieler und Eltern (umschaltbar). Übersicht unter Spieler → Entwicklungsziele.
- **Aufgaben** des Trainerteams: fällig am, zuständig, erledigt. Überfällige erscheinen auf der Startseite.
- **Mitteilungen** an die Mannschaft mit Lesebestätigung („Gelesen: 7 von 12“) und Teilen per WhatsApp.
- **Fahrgemeinschaften** zu Auswärtsspielen: Plätze anbieten, Kind eintragen, freie Plätze werden angezeigt.
- **Belastungssteuerung:** Dauer × Intensität (1–10) pro Termin, Wochenbelastung und Verhältnis zu den letzten 4 Wochen (ideal 0,8–1,3).
- **Spielstatistik** automatisch aus Aufstellungen und Spielberichten: Kader, Startelf, Tore, Trainingsquote.
- **Kader-Import** aus Excel/CSV durch Kopieren und Einfügen, inklusive Mitgliedsnummer. Es werden keine Einladungen verschickt, Doppelte werden übersprungen.
- **Kalender-Abo:** persönlicher Link für iPhone, Google oder Outlook (Edge Function `kalender`).
- **Datenschutzanfragen** (Auskunft, Berichtigung, Löschung) im Profil. Die Vereinsleitung bearbeitet sie mit Monatsfrist.

**Push-Benachrichtigungen (Profil → Benachrichtigungen):** Web Push ohne WhatsApp oder Meta. Bei folgenden Ereignissen geht eine Benachrichtigung raus:
- neue Mitteilung
- Training oder Spiel abgesagt, wieder angesetzt oder in Datum, Zeit oder Ort geändert
- Kader bzw. Startelf freigegeben
- Erinnerung an Familien ohne Rückmeldung: per Knopf oder automatisch am Vortag
- Absage oder Abwesenheit durch Eltern, an das Trainerteam

Jede Person wählt selbst, welche Arten sie bekommt. Die Edge Function `push` prüft Login und Rolle.

**Neuanmeldung (Spieler → Neuanmeldung):** Der Trainer bestätigt am Handy mit seinem Zugang, dass ein Platz frei ist. Name und Zeitpunkt werden gespeichert. Danach füllt er das Mitgliedsformular selbst aus oder schickt den Eltern einen Link; die Eltern brauchen kein Konto. Das Formular enthält Mitglied, Erziehungsberechtigte, Vereinswechsel, Erklärungen, Unterschrift per Finger sowie Passfoto und Geburtsurkunde. Foto und Urkunde lassen sich auch später über denselben Link nachreichen. Die App schickt den Antrag mit Anhängen an info@svsoltau.de, eine Nachreichung als eigene Mail. Zum Schluss übernimmt der Trainer das Kind mit einem Knopf in den Kader, mit Kontakt, Passfoto und offenem Haken „Geschäftsstelle“.

**Zu- und Absagen (wie SpielerPlus):** Eltern/Spieler sagen in der Übersicht, beim Training und beim Spiel für ihr Kind zu, ab (mit Grund) oder „unsicher“. Das Trainerteam sieht den Stand (✓ / ? / ✕ / keine Antwort), kann per WhatsApp an Offene erinnern, und Absagen zählen automatisch als „Fehlt“. Je Mannschaft gibt es eine Rückmeldefrist (Stunden vor Beginn). Absagegründe sehen nur Trainerteam und die eigene Familie.

### Dateien

| Pfad | Inhalt |
|---|---|
| `verein/index.html`, `verein/css/verein.css` | Gerüst und schwarz-weißes Design (inklusive Druck/PDF) |
| `verein/config.js` | `ONLINE = false` (Demo) oder `true` (Supabase) |
| `verein/js/struktur.js` | Bauplan: Bereiche, Unterseiten, Rollen |
| `verein/js/app.js` | Start, Anmeldung, Einladungen, Navigation, Rollen |
| `verein/js/daten.js` | Datenzugriff: Demo (Gerät) oder Supabase |
| `verein/js/logik.js` | Anwesenheit, Beteiligung, Kasse |
| `verein/js/seiten/*.js` | die einzelnen Bereiche |
| `verein/js/grundstock.js` | 17 mitgelieferte Mannschaftsübungen |
| `verein/js/demo-daten.js` | Beispieldaten für 30 Mannschaften |
| `supabase/teamzentrale.sql` | Tabellen `tz_*`, Zugriffsregeln, Einladungen, 30 Mannschaften |

Weitere Dokumente: `TEAMZENTRALE_EINRICHTUNG.md` (Einrichtung) und `TEAMZENTRALE_KOSTEN.md` (Kosten).

## 3. Abschnitte

1. Struktur ✔
2. Datenbank, Login, Einladungen ✔
3. Kader ✔
4. Training mit Anwesenheit, Ablauf und PDF ✔
5. Abwesenheiten (auch durch Eltern) ✔
6. Spiele, Aufstellung und Freigabe ✔
7. Analyse und Bewertungen ✔
8. Kasse und Materialdienst ✔ – Standards folgen später
9. Scouting und Vereinsebene ✔

**Mögliche nächste Schritte:**
- Standards als Skizze
- Spielplan-Import von fussball.de
- Push-Benachrichtigungen
- Fahrgemeinschaften
- Anbindung an die Heimtrainings-App der Kinder
