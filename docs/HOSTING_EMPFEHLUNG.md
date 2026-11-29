# Hosting für die Vereins-Apps (und eine Arbeits-App): Lohnt sich Hostinger?

## Der Plan für Robin (ca. 6 Projekte)

Geplant sind die Teamzentrale, die Soccer-App für alle Jahrgänge, ein Dashboard für die Arbeit
und 2–3 weitere Projekte.

| Bereich | Wo | Wer zahlt | Kosten/Monat |
|---|---|---|---|
| **Verein**: Teamzentrale, Soccer-App, weitere Vereins-Apps | **1 Supabase-Projekt** (Konto des Vereins) + GitHub Pages | Verein | 0 € im Pilot, dann **25 $** (Pro, tägliche Backups) |
| **Eigene Projekte**: Arbeits-Dashboard*, 2–3 weitere | **Hostinger VPS KVM 2** (8 GB RAM) mit Coolify, Rechenzentrum EU | Robin | ca. **9 $** (24 Mon. im Voraus), danach ca. **15 $** |

\* Nur, wenn der Arbeitgeber zustimmt bzw. keine Firmendaten verarbeitet werden. Sonst stellt die Firma das Hosting.

**Warum diese Aufteilung:**
- **Vereinsdaten bei Supabase Cloud:** Kinderdaten, Passfotos und Geburtsurkunden liegen dort mit
  täglichen Backups und ohne eigenen Server, um den sich jemand kümmern muss. Das Konto gehört dem
  Verein, sodass die Apps weiterlaufen, auch wenn sich Zuständigkeiten ändern.
- **Eigene Projekte auf dem VPS:** Fester Preis, egal wie viele Projekte. Zum Vergleich: Bei Supabase
  Pro kosten 4 eigene Projekte etwa 25 $ + 3 × 10 $ = 55 $/Monat, beim VPS ca. 15 $.
- **Nicht KVM 1:** 4 GB RAM sind für Supabase plus weitere Apps zu knapp.
- **Kein Hostinger-Webhosting (Premium/Business) nötig:** Es bringt für diese Apps nichts.

---


Stand: 29.11.2026. Die Preise stammen aus Vergleichsportalen in US-Dollar, Stand November 2026.
Die Seite von Hostinger selbst konnte ich von hier aus nicht abrufen.
**Vor dem Kauf bitte auf hostinger.de prüfen.**

## Woraus unsere Apps bestehen

| Teil | Was es ist | Wo es heute läuft | Kosten heute |
|---|---|---|---|
| Oberfläche (HTML/JS) | statische Dateien, kein Server nötig | GitHub Pages (`training.svsoltau.de`) | 0 € |
| Datenbank, Login, Mail-Funktion | Supabase (Postgres, Region EU) | Supabase Cloud | 0 € (Gratis) bzw. 25 $ (Pro) |
| E-Mail-Postfach für den Versand | SMTP, z. B. `noreply@svsoltau.de` | beim Hoster der Vereinsdomain | meist schon bezahlt |

Hostinger kann die **Oberfläche** und das **Postfach** übernehmen. Mit einem VPS, also einem eigenen
virtuellen Server, auch die **Datenbank**. Die einfachen Webhosting-Tarife (Premium/Business) können
Supabase **nicht** ersetzen. Sie bieten PHP/MySQL und Node.js, aber nicht die Zugriffsregeln, Logins und
Funktionen, auf denen die Apps aufbauen.

## Hostinger-Tarife, die in Frage kommen

| Tarif | Einstieg* | Verlängerung | Passt für |
|---|---|---|---|
| Webhosting **Premium** | ca. 2–3 $/Monat (48 Mon. im Voraus) | ca. 11 $/Monat | Oberflächen + Postfächer, kein Node.js |
| Webhosting **Business** | ca. 3–4 $/Monat | ca. 17 $/Monat | wie Premium, dazu tägliche Backups und bis zu 5 Node.js-Apps |
| Cloud **Startup** | ca. 8 $/Monat | ca. 26 $/Monat | mehr Leistung; für uns unnötig |
| VPS **KVM 1** (1 CPU, 4 GB RAM) | ca. 6,50 $/Monat (24 Mon.) | ca. 12 $/Monat | zu knapp für Supabase |
| VPS **KVM 2** (2 CPU, 8 GB RAM) | ca. 9 $/Monat (24 Mon.) | ca. 15 $/Monat | **Supabase selbst betreiben**, mehrere Apps |
| VPS **KVM 4** (4 CPU, 16 GB RAM) | ca. 13 $/Monat | ca. 29 $/Monat | nur bei vielen Apps |

\* Die Einstiegspreise gelten nur bei Vorauszahlung für 24–48 Monate. Danach steigt der Preis auf das
2- bis 5-Fache. Rechnet deshalb immer mit dem Verlängerungspreis.

## Drei Wege im Vergleich

### Weg A: Wie bisher (GitHub Pages + Supabase Cloud). **Empfehlung für den Verein**
- **Oberflächen:** kostenlos auf GitHub Pages, jede App unter einer eigenen Subdomain
  (`training.`, `team.`, `kasse.svsoltau.de` …).
- **Ein Supabase-Projekt „SV Soltau“ für alle Vereins-Apps.** Großer Vorteil: **ein Login für alle
  Vereins-Apps**. Kinder-App und Teamzentrale teilen sich die Datenbank schon heute; neue Apps bekommen
  eigene Tabellen mit Präfix.
- **Kosten:** 0 € im Pilot, später Supabase Pro **25 $/Monat für alle Vereins-Apps zusammen**,
  inklusive täglicher Backups.
- **Kein Server, den jemand pflegen muss.** Updates, Sicherheit und Backups macht Supabase.

### Weg B: Hostinger Webhosting (Business) + Supabase Cloud
- Hostinger übernimmt Oberflächen und Postfächer, die Datenbank bleibt bei Supabase.
- **Sinnvoll, wenn** der Verein noch kein Postfach für den App-Versand hat oder alles unter einem
  Vertrag haben möchte.
- **Kosten:** ca. 17 $/Monat nach der Aktionszeit plus Supabase. Gegenüber Weg A kommt für die Apps
  nichts Wesentliches dazu.

### Weg C: Hostinger VPS KVM 2 mit selbst betriebenem Supabase (z. B. über Coolify)
- Ein Server für **alle** Apps, mit beliebig vielen Projekten.
- **Kosten:** ca. 15 $/Monat nach der Aktionszeit, egal wie viele Apps. Das ist bei vielen Apps
  günstiger als Weg A.
- **Aber:** Jemand muss den Server betreuen. Dazu gehören Updates, Sicherheitslücken, Backups
  einrichten und testen, Überwachung, und im Fehlerfall ist man selbst dran. Bei Kinderdaten,
  Passfotos und Geburtsurkunden haftet dann der Verein für Fehler.
- **Empfehlung:** nur, wenn sich jemand mit Linux-Servern auskennt und das dauerhaft übernimmt.

## Die App für die Arbeit: getrennt halten

- **Nicht ins Vereinsprojekt:** eigenes Supabase-Projekt, bei Supabase am besten in einer eigenen
  Organisation, oder eigener Server. Dienstliche Daten haben in der Vereinsdatenbank nichts verloren.
- **Vorher mit dem Arbeitgeber klären,** ob Firmendaten auf privat gebuchtem Hosting liegen dürfen
  (Datenschutz, Auftragsverarbeitungsvertrag, IT-Richtlinien). Oft muss der Arbeitgeber das Hosting
  stellen oder freigeben.
- **Kosten bei Supabase:** Ein zweites Projekt im Gratis-Tarif ist möglich, es sind 2 aktive Projekte
  frei. In einer Pro-Organisation kostet jedes weitere Projekt etwa 10 $/Monat Rechenleistung.

## Kostenübersicht pro Monat, nach der Aktionszeit

| Ausbau | Weg A (Supabase Cloud) | Weg C (Hostinger VPS KVM 2) |
|---|---|---|
| Pilot, wenige Mannschaften | 0 € | ca. 15 $ |
| Alle 30 Mannschaften + weitere Vereins-Apps | ca. 25 $ | ca. 15 $ + Betreuungsaufwand |
| + Arbeits-App (getrennt) | 0 $ (Gratis) bis ca. 25 $ (eigene Pro-Organisation) | ca. 15 $ (eigener VPS, empfohlen) |

## Empfehlung

1. **Für den Verein Weg A** – kein Kauf bei Hostinger nötig. Die Vereins-Apps laufen alle in einem
   Supabase-Projekt. Wenn alle Mannschaften dabei sind: Pro für 25 $/Monat.
2. **Vorher beim Vorstand fragen:** Wo liegt `svsoltau.de` mit `info@svsoltau.de` heute? Oft ist dort
   schon Webspace mit Postfächern inklusive. Dann gibt es das Versand-Postfach (`noreply@`) gratis.
   **Die Mail-Einstellungen (MX) der Vereinsdomain nicht umziehen,** sonst kommen Mails an info@ nicht mehr an.
3. **Hostinger Business** lohnt sich nur, wenn ihr kein Postfach habt oder Webseiten mit PHP oder
   WordPress plant.
4. **Hostinger VPS KVM 2** erst, wenn es mehr als 3–4 Apps mit eigener Datenbank werden und jemand den
   Server betreut. Rechenzentrum in der EU wählen (Frankfurt oder Niederlande) und den
   Auftragsverarbeitungsvertrag (AVV) abschließen. Hostinger ist ein Anbieter aus der EU (Litauen).
5. **Arbeits-App** immer getrennt vom Verein und vorher mit dem Arbeitgeber abstimmen.
