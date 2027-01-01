// Teamzentrale – Einstellungen
// ONLINE = false: Demo-Modus. Alles bleibt auf diesem Gerät, mit Beispiel-Daten für 30 Mannschaften.
// ONLINE = true:  echte Daten in Supabase. Vorher supabase/teamzentrale.sql im SQL Editor ausführen
//                 (Anleitung: docs/TEAMZENTRALE_EINRICHTUNG.md). Zugangsdaten kommen aus ../config.js.
export const ONLINE = true;

// Eigener Server für die Teamzentrale (z. B. Supabase auf dem Hostinger-VPS: 'https://team.svs1912.cloud').
// Leer = Zugangsdaten aus ../config.js (Supabase-Projekt der Kinder-App). Der ANON-Schlüssel ist öffentlich gedacht.
// Anleitung: docs/VPS_EINRICHTUNG.md
export const TEAMZENTRALE_URL = 'https://team.svs1912.cloud';
export const TEAMZENTRALE_ANON_KEY = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJzdXBhYmFzZSIsImlhdCI6MTc5ODgwNTA0MCwiZXhwIjo0OTU0NDc4NjQwLCJyb2xlIjoiYW5vbiJ9.JI7bhPcm4m9pNt6pPEN7G2HnmZf5fp0SbAUff8KrwDk';

// Erster Tag der Saison (für Auswertungen "ganze Saison")
export const SAISONSTART_MONAT = 7; // 7 = Juli

// Push-Benachrichtigungen: öffentlicher VAPID-Schlüssel (der private gehört NUR in die Supabase-Secrets).
// Erzeugen mit: npx web-push generate-vapid-keys   (Anleitung: docs/TEAMZENTRALE_EINRICHTUNG.md, Abschnitt 2d)
// Leer = Push noch nicht eingerichtet.
export const PUSH_PUBLIC_KEY = '';
