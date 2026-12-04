// Teamzentrale – Einstellungen
// ONLINE = false: Demo-Modus. Alles bleibt auf diesem Gerät, mit Beispiel-Daten für 30 Mannschaften.
// ONLINE = true:  echte Daten in Supabase. Vorher supabase/teamzentrale.sql im SQL Editor ausführen
//                 (Anleitung: docs/TEAMZENTRALE_EINRICHTUNG.md). Zugangsdaten kommen aus ../config.js.
export const ONLINE = false;

// Erster Tag der Saison (für Auswertungen "ganze Saison")
export const SAISONSTART_MONAT = 7; // 7 = Juli

// Push-Benachrichtigungen: öffentlicher VAPID-Schlüssel (der private gehört NUR in die Supabase-Secrets).
// Erzeugen mit: npx web-push generate-vapid-keys   (Anleitung: docs/TEAMZENTRALE_EINRICHTUNG.md, Abschnitt 2d)
// Leer = Push noch nicht eingerichtet.
export const PUSH_PUBLIC_KEY = '';
