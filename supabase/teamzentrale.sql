-- =====================================================================
-- SV Soltau – Teamzentrale: Datenbank (Supabase, Region EU)
-- Einmal komplett im Supabase "SQL Editor" ausführen (gleiches Projekt wie
-- die Heimtrainings-App möglich – alle Tabellen beginnen mit tz_ und
-- berühren die Tabellen der Kinder-App nicht). Mehrfaches Ausführen schadet nicht.
--
-- Rollen (Tabelle tz_mitglied):
--   admin    – Vereinsadmin: alles, alle Mannschaften
--   leitung  – Sportliche Leitung: alles, alle Mannschaften
--   chef/co  – Trainerteam einer Mannschaft: alles in dieser Mannschaft
--   kasse    – Kassenwart einer Mannschaft: Kasse + Kader lesen
--   spieler  – Spieler/Eltern: Termine sehen, eigene Abwesenheiten eintragen
--
-- Nach dem Ausführen: sich in der App registrieren, dann EINMAL hier ausführen
-- (E-Mail anpassen), um sich zum Vereinsadmin zu machen:
--   insert into public.tz_mitglied (user_id, rolle)
--   select id, 'admin' from auth.users where email = 'DEINE@MAIL.de';
-- =====================================================================

-- ---------- Tabellen ----------
create table if not exists public.tz_mannschaft (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  altersklasse text not null default '',
  spielform int not null default 11 check (spielform in (3, 5, 7, 9, 11)),
  liga text not null default '',
  sortierung int not null default 0
);

create table if not exists public.tz_mitglied (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mannschaft_id uuid references public.tz_mannschaft (id) on delete cascade, -- null = vereinsweit
  rolle text not null check (rolle in ('admin', 'leitung', 'chef', 'co', 'kasse', 'spieler')),
  spieler_id uuid, -- bei Rolle spieler: zu welchem Spieler (Kind) das Konto gehört
  name text not null default ''
);
create unique index if not exists tz_mitglied_eindeutig on public.tz_mitglied (user_id, coalesce(mannschaft_id, '00000000-0000-0000-0000-000000000000'::uuid), rolle, coalesce(spieler_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists public.tz_spieler (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  vorname text not null check (char_length(btrim(vorname)) between 1 and 40),
  nachname text not null default '',
  nr int check (nr between 0 and 99),
  positionen text[] not null default '{}',
  jahrgang int,
  status text not null default 'aktiv' check (status in ('aktiv', 'abgang')),
  seit date,
  bis date
);
create index if not exists tz_spieler_team on public.tz_spieler (mannschaft_id);

-- Kontaktdaten getrennt: nur Trainerteam darf sie sehen
create table if not exists public.tz_kontakt (
  spieler_id uuid primary key references public.tz_spieler (id) on delete cascade,
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  eltern text not null default '',
  telefon text not null default '',
  email text not null default '',
  notiz text not null default ''
);

create table if not exists public.tz_termin (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  art text not null check (art in ('training', 'spiel', 'sonstiges')),
  datum date not null,
  beginn time,
  ende time,
  ort text not null default '',
  titel text not null default '',
  serie text, -- gleiche Kennung = gleiche Trainingsserie
  gegner text not null default '',
  heim boolean not null default true,
  wettbewerb text not null default '',
  treffpunkt time,
  tore_wir int,
  tore_gegner int,
  freigabe text not null default 'treffpunkt' check (freigabe in ('treffpunkt', 'kader', 'startelf')),
  ablauf jsonb not null default '[]',
  aufstellung jsonb not null default '{}',
  notiz text not null default '',
  abgesagt boolean not null default false
);
create index if not exists tz_termin_team_datum on public.tz_termin (mannschaft_id, datum);
create index if not exists tz_termin_datum on public.tz_termin (datum);

create table if not exists public.tz_teilnahme (
  termin_id uuid not null references public.tz_termin (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  status text not null check (status in ('da', 'weg', 'individuell')),
  primary key (termin_id, spieler_id)
);

create table if not exists public.tz_abwesenheit (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  von date not null,
  bis date not null check (bis >= von),
  art text not null check (art in ('krank', 'verletzt', 'urlaub', 'sperre', 'schule', 'unentschuldigt', 'sonstiges')),
  text text not null default ''
);

create table if not exists public.tz_uebung (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid references public.tz_mannschaft (id) on delete cascade, -- null = für den ganzen Verein
  titel text not null,
  schwerpunkt text not null default '',
  minuten int not null default 10,
  material text not null default '',
  beschreibung text not null default '',
  video text not null default ''
);

create table if not exists public.tz_bewertung (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  termin_id uuid references public.tz_termin (id) on delete set null,
  datum date not null,
  werte jsonb not null default '{}',
  notiz text not null default ''
);

create table if not exists public.tz_gespraech (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  datum date not null,
  inhalt text not null default '',
  ziele text not null default '',
  wiedervorlage date
);

create table if not exists public.tz_kasse (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  spieler_id uuid references public.tz_spieler (id) on delete set null,
  datum date not null,
  art text not null check (art in ('beitrag', 'strafe', 'einnahme', 'ausgabe')),
  betrag numeric(8, 2) not null check (betrag >= 0),
  text text not null default '',
  bezahlt boolean not null default false
);

create table if not exists public.tz_dienst (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  termin_id uuid not null references public.tz_termin (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  aufgabe text not null
);

create table if not exists public.tz_scout (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  art text not null default 'spieler' check (art in ('spieler', 'gegner')),
  name text not null,
  verein text not null default '',
  jahrgang int,
  position text not null default '',
  status text not null default 'beobachtet' check (status in ('beobachtet', 'angesprochen', 'probetraining', 'zugesagt', 'abgesagt')),
  tags text[] not null default '{}',
  bericht text not null default '',
  datum date not null default current_date
);

create table if not exists public.tz_platz (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table if not exists public.tz_einladung (
  code text primary key,
  mannschaft_id uuid references public.tz_mannschaft (id) on delete cascade,
  rolle text not null check (rolle in ('leitung', 'chef', 'co', 'kasse', 'spieler')),
  spieler_id uuid references public.tz_spieler (id) on delete cascade,
  gueltig_bis timestamptz not null default now() + interval '30 days'
);

-- ---------- Spielerlaubnis, Passfoto, Zu-/Absagen ----------
-- Absagefrist je Mannschaft (Stunden vor Beginn; 0 = bis zum Beginn)
alter table public.tz_mannschaft add column if not exists absagefrist int not null default 0 check (absagefrist between 0 and 168);

-- Spielerlaubnis: Klärung mit der Geschäftsstelle (nur Trainerteam setzt den Haken)
create table if not exists public.tz_spielerlaubnis (
  spieler_id uuid primary key references public.tz_spieler (id) on delete cascade,
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  geklaert boolean not null default false,
  geklaert_am date,
  passnummer text not null default '',
  notiz text not null default ''
);

-- Passfoto (verkleinertes JPEG als Daten-URL, ca. 20–40 KB). Aufnahmedatum für die 6-Monats-Regel.
-- Eltern dürfen das Foto ihres eigenen Kindes hochladen.
create table if not exists public.tz_passfoto (
  spieler_id uuid primary key references public.tz_spieler (id) on delete cascade,
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  datum date not null,
  bild text not null check (char_length(bild) < 400000 and bild like 'data:image/%')
);

-- Zu-/Absagen zu Training und Spiel (durch Eltern/Spieler oder Trainer)
create table if not exists public.tz_rueckmeldung (
  termin_id uuid not null references public.tz_termin (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  antwort text not null check (antwort in ('zu', 'ab', 'unsicher')),
  grund text not null default '',
  kommentar text not null default '' check (char_length(kommentar) <= 300),
  geaendert_am timestamptz not null default now(),
  primary key (termin_id, spieler_id)
);
create index if not exists tz_rueckmeldung_team on public.tz_rueckmeldung (mannschaft_id);

-- ---------- Neuanmeldung (Mitgliedsantrag) ----------
-- Ablauf: Trainer bestätigt "Platz frei" → Formular (vom Trainer oder per Link von den Eltern) →
-- Mail an die Geschäftsstelle (Edge Function anmeldung-mail) → Foto/Geburtsurkunde ggf. nachreichen → in den Kader übernehmen.
create table if not exists public.tz_anmeldung (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  status text not null default 'offen' check (status in ('offen', 'eingereicht', 'gesendet', 'uebernommen', 'abgelehnt')),
  vorname text not null default '',
  nachname text not null default '',
  platz_bestaetigt_von text not null,
  platz_bestaetigt_am timestamptz not null default now(),
  daten jsonb not null default '{}',
  unterschrift text check (unterschrift is null or (unterschrift like 'data:image/png;base64,%' and char_length(unterschrift) < 200000)),
  foto text check (foto is null or (foto like 'data:image/%' and char_length(foto) < 400000)),
  foto_datum date,
  foto_nachreichen boolean not null default false,
  urkunde text check (urkunde is null or ((urkunde like 'data:image/%' or urkunde like 'data:application/pdf%') and char_length(urkunde) < 4500000)),
  urkunde_nachreichen boolean not null default false,
  hat_foto boolean generated always as (foto is not null) stored,
  hat_urkunde boolean generated always as (urkunde is not null) stored,
  erstellt_am timestamptz not null default now(),
  eingereicht_am timestamptz,
  gesendet_am timestamptz,
  mail_fehler text,
  spieler_id uuid references public.tz_spieler (id) on delete set null
);
create index if not exists tz_anmeldung_team on public.tz_anmeldung (mannschaft_id);

-- ---------- Kaderraum-Ergänzungen: Dokumente, Ziele, Aufgaben, Mitteilungen, Fahrgemeinschaften, Belastung ----------
alter table public.tz_termin add column if not exists intensitaet int check (intensitaet between 1 and 10); -- Belastung 1–10
alter table public.tz_spieler add column if not exists mitgliedsnr text not null default '';

-- Dokumente: je Spieler (Spielerakte) oder für die ganze Mannschaft (spieler_id null)
create table if not exists public.tz_dokument (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  spieler_id uuid references public.tz_spieler (id) on delete cascade,
  titel text not null,
  kategorie text not null default 'sonstiges' check (kategorie in ('spielerpass', 'einwilligung', 'attest', 'ausweis', 'vereinsinfo', 'sonstiges')),
  ablauf date,
  sichtbar_eltern boolean not null default false,
  dateiname text not null default '',
  datei text not null check ((datei like 'data:image/%' or datei like 'data:application/pdf%') and char_length(datei) < 4500000),
  hochgeladen_von text not null default '',
  hochgeladen_am timestamptz not null default now()
);
create index if not exists tz_dokument_team on public.tz_dokument (mannschaft_id);

-- Entwicklungsziele je Spieler
create table if not exists public.tz_ziel (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  titel text not null,
  bereich text not null default '',
  fortschritt int not null default 0 check (fortschritt between 0 and 100),
  zieldatum date,
  notiz text not null default '',
  sichtbar boolean not null default true,
  erstellt_am date not null default current_date
);

-- Aufgaben des Trainerteams
create table if not exists public.tz_aufgabe (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  titel text not null,
  faellig date,
  zustaendig text not null default '',
  erledigt boolean not null default false,
  erstellt_am timestamptz not null default now()
);

-- Mitteilungen an die Mannschaft + Lesebestätigung
create table if not exists public.tz_nachricht (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  titel text not null,
  text text not null default '' check (char_length(text) <= 4000),
  von text not null default '',
  wichtig boolean not null default false,
  erstellt_am timestamptz not null default now()
);
create table if not exists public.tz_gelesen (
  nachricht_id uuid not null references public.tz_nachricht (id) on delete cascade,
  user_id uuid not null default auth.uid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  name text not null default '',
  gelesen_am timestamptz not null default now(),
  primary key (nachricht_id, user_id)
);

-- Fahrgemeinschaften zu Terminen
create table if not exists public.tz_fahrt (
  id uuid primary key default gen_random_uuid(),
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  termin_id uuid not null references public.tz_termin (id) on delete cascade,
  fahrer text not null,
  plaetze int not null check (plaetze between 1 and 8),
  abfahrt time,
  treffpunkt text not null default '',
  richtung text not null default 'hin und zurück' check (richtung in ('hin und zurück', 'nur hin', 'nur zurück')),
  erstellt_von uuid default auth.uid()
);
create table if not exists public.tz_mitfahrt (
  fahrt_id uuid not null references public.tz_fahrt (id) on delete cascade,
  spieler_id uuid not null references public.tz_spieler (id) on delete cascade,
  mannschaft_id uuid not null references public.tz_mannschaft (id) on delete cascade,
  primary key (fahrt_id, spieler_id)
);

-- Persönlicher Kalender-Link (Abo im Handy-Kalender)
create table if not exists public.tz_kalender (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  erstellt_am timestamptz not null default now()
);

-- Datenschutzanfragen (Auskunft, Berichtigung, Löschung)
create table if not exists public.tz_anfrage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  art text not null check (art in ('auskunft', 'berichtigung', 'loeschung')),
  text text not null default '',
  status text not null default 'offen' check (status in ('offen', 'erledigt')),
  erstellt_am timestamptz not null default now(),
  erledigt_am timestamptz
);

-- ---------- Push-Benachrichtigungen (Web Push, ohne WhatsApp/Meta) ----------
-- Ein Eintrag pro Gerät/Browser. einstellungen: {"mitteilungen":true,"termine":true,"erinnerungen":true,"rueckmeldungen":true}
create table if not exists public.tz_push (
  endpoint text primary key check (char_length(endpoint) < 1000 and endpoint like 'https://%'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100),
  geraet text not null default '' check (char_length(geraet) < 120),
  einstellungen jsonb not null default '{}',
  erstellt_am timestamptz not null default now()
);
create index if not exists tz_push_user on public.tz_push (user_id);

-- ---------- Rechte-Funktionen ----------
create or replace function public.tz_vereinsweit() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tz_mitglied where user_id = auth.uid() and rolle in ('admin', 'leitung'));
$$;

-- Trainerteam dieser Mannschaft (oder vereinsweit)
create or replace function public.tz_trainer(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tz_vereinsweit() or exists (
    select 1 from public.tz_mitglied where user_id = auth.uid() and mannschaft_id = m and rolle in ('chef', 'co'));
$$;

create or replace function public.tz_kassenwart(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tz_trainer(m) or exists (
    select 1 from public.tz_mitglied where user_id = auth.uid() and mannschaft_id = m and rolle = 'kasse');
$$;

-- irgendeine Rolle in dieser Mannschaft
create or replace function public.tz_mitglied_in(m uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tz_vereinsweit() or exists (
    select 1 from public.tz_mitglied where user_id = auth.uid() and mannschaft_id = m);
$$;

-- gehört dieser Spieler (Kind) zum angemeldeten Eltern-/Spielerkonto?
create or replace function public.tz_mein_spieler(s uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tz_mitglied where user_id = auth.uid() and spieler_id = s);
$$;

-- ---------- Row Level Security ----------
do $$
declare t text;
begin
  foreach t in array array['tz_mannschaft','tz_mitglied','tz_spieler','tz_kontakt','tz_termin','tz_teilnahme','tz_abwesenheit',
                           'tz_uebung','tz_bewertung','tz_gespraech','tz_kasse','tz_dienst','tz_scout','tz_platz','tz_einladung',
                           'tz_spielerlaubnis','tz_passfoto','tz_rueckmeldung','tz_anmeldung',
                           'tz_dokument','tz_ziel','tz_aufgabe','tz_nachricht','tz_gelesen','tz_fahrt','tz_mitfahrt','tz_kalender','tz_anfrage','tz_push'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Hilfsmakro: Richtlinien neu anlegen
create or replace function public.tz_policy(t text, name text, befehl text, bedingung text, pruefung text default null)
returns void language plpgsql as $$
begin
  execute format('drop policy if exists %I on public.%I', name, t);
  execute format('create policy %I on public.%I for %s to authenticated %s %s', name, t, befehl,
    case when befehl = 'insert' then '' else 'using (' || bedingung || ')' end,
    case when befehl in ('insert', 'update', 'all') then 'with check (' || coalesce(pruefung, bedingung) || ')' else '' end);
end $$;

-- Mannschaften: alle Mitglieder lesen, nur vereinsweit ändern
do $$ begin
  perform public.tz_policy('tz_mannschaft', 'lesen', 'select', 'public.tz_mitglied_in(id)');
  perform public.tz_policy('tz_mannschaft', 'aendern', 'all', 'public.tz_vereinsweit()');

  -- Mitglieder: eigene Einträge + Trainerteam sieht seine Mannschaft; Verwaltung vereinsweit
  perform public.tz_policy('tz_mitglied', 'lesen', 'select', 'user_id = auth.uid() or public.tz_trainer(mannschaft_id) or public.tz_vereinsweit()');
  perform public.tz_policy('tz_mitglied', 'aendern', 'all', 'public.tz_vereinsweit() or (rolle <> ''admin'' and rolle <> ''leitung'' and public.tz_trainer(mannschaft_id))');

  -- Kader: Mitglieder der Mannschaft lesen, Trainerteam ändert
  perform public.tz_policy('tz_spieler', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_spieler', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');
  perform public.tz_policy('tz_kontakt', 'alles', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Termine: Mitglieder lesen, Trainerteam ändert
  perform public.tz_policy('tz_termin', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_termin', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Teilnahme: Trainerteam; Eltern sehen die des eigenen Kindes
  perform public.tz_policy('tz_teilnahme', 'lesen', 'select', 'public.tz_trainer(mannschaft_id) or public.tz_mein_spieler(spieler_id)');
  perform public.tz_policy('tz_teilnahme', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Abwesenheiten: Trainerteam alles, Eltern/Spieler für das eigene Kind
  perform public.tz_policy('tz_abwesenheit', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_abwesenheit', 'aendern', 'all', 'public.tz_trainer(mannschaft_id) or (public.tz_mein_spieler(spieler_id) and public.tz_mitglied_in(mannschaft_id))');

  -- Übungen: alle angemeldeten Mitglieder lesen; Vereinsübungen nur vereinsweit ändern
  perform public.tz_policy('tz_uebung', 'lesen', 'select', 'mannschaft_id is null or public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_uebung', 'aendern', 'all', 'case when mannschaft_id is null then public.tz_vereinsweit() else public.tz_trainer(mannschaft_id) end');

  -- Nur Trainerteam
  perform public.tz_policy('tz_bewertung', 'alles', 'all', 'public.tz_trainer(mannschaft_id)');
  perform public.tz_policy('tz_gespraech', 'alles', 'all', 'public.tz_trainer(mannschaft_id)');
  perform public.tz_policy('tz_scout', 'alles', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Kasse: Kassenwart + Trainerteam; Eltern sehen Einträge des eigenen Kindes
  perform public.tz_policy('tz_kasse', 'lesen', 'select', 'public.tz_kassenwart(mannschaft_id) or public.tz_mein_spieler(spieler_id)');
  perform public.tz_policy('tz_kasse', 'aendern', 'all', 'public.tz_kassenwart(mannschaft_id)');

  -- Materialdienst: Mitglieder lesen, Trainerteam plant
  perform public.tz_policy('tz_dienst', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_dienst', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Plätze: alle lesen, vereinsweit ändern
  perform public.tz_policy('tz_platz', 'lesen', 'select', 'true');
  perform public.tz_policy('tz_platz', 'aendern', 'all', 'public.tz_vereinsweit()');

  -- Einladungen: nur wer einlädt (Annehmen läuft über die Funktion unten)
  perform public.tz_policy('tz_einladung', 'alles', 'all',
    'case when rolle = ''leitung'' then public.tz_vereinsweit() else public.tz_trainer(mannschaft_id) end');

  -- Spielerlaubnis: Trainerteam sieht und pflegt; Eltern sehen den Stand des eigenen Kindes
  perform public.tz_policy('tz_spielerlaubnis', 'lesen', 'select', 'public.tz_trainer(mannschaft_id) or public.tz_mein_spieler(spieler_id)');
  perform public.tz_policy('tz_spielerlaubnis', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Passfoto: Trainerteam und Eltern des Kindes
  perform public.tz_policy('tz_passfoto', 'alles', 'all', 'public.tz_trainer(mannschaft_id) or (public.tz_mein_spieler(spieler_id) and public.tz_mitglied_in(mannschaft_id))');

  -- Zu-/Absagen: Gründe sieht nur das Trainerteam und die Familie selbst (Datenschutz, z. B. "krank").
  -- Wer kommt, sieht die ganze Mannschaft über die Funktion tz_wer_kommt (ohne Gründe).
  perform public.tz_policy('tz_rueckmeldung', 'lesen', 'select', 'public.tz_trainer(mannschaft_id) or public.tz_mein_spieler(spieler_id)');
  perform public.tz_policy('tz_rueckmeldung', 'aendern', 'all', 'public.tz_trainer(mannschaft_id) or (public.tz_mein_spieler(spieler_id) and public.tz_mitglied_in(mannschaft_id))');

  -- Neuanmeldungen: nur das Trainerteam der Mannschaft (Eltern füllen über den geheimen Link aus, siehe Funktionen unten)
  perform public.tz_policy('tz_anmeldung', 'alles', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Dokumente: Trainerteam alles; Eltern sehen freigegebene Dokumente (eigenes Kind oder Mannschaft)
  -- und dürfen für ihr Kind selbst hochladen (z. B. Attest) – dann automatisch für sich sichtbar
  perform public.tz_policy('tz_dokument', 'lesen', 'select', 'public.tz_trainer(mannschaft_id) or (sichtbar_eltern and public.tz_mitglied_in(mannschaft_id) and (spieler_id is null or public.tz_mein_spieler(spieler_id)))');
  perform public.tz_policy('tz_dokument', 'neu', 'insert', '', 'public.tz_trainer(mannschaft_id) or (sichtbar_eltern and spieler_id is not null and public.tz_mein_spieler(spieler_id) and public.tz_mitglied_in(mannschaft_id))');
  perform public.tz_policy('tz_dokument', 'aendern', 'update', 'public.tz_trainer(mannschaft_id)');
  perform public.tz_policy('tz_dokument', 'loeschen', 'delete', 'public.tz_trainer(mannschaft_id)');

  -- Entwicklungsziele: Trainerteam pflegt; Spieler/Eltern sehen sichtbare Ziele des eigenen Kindes
  perform public.tz_policy('tz_ziel', 'lesen', 'select', 'public.tz_trainer(mannschaft_id) or (sichtbar and public.tz_mein_spieler(spieler_id))');
  perform public.tz_policy('tz_ziel', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Aufgaben: nur Trainerteam
  perform public.tz_policy('tz_aufgabe', 'alles', 'all', 'public.tz_trainer(mannschaft_id)');

  -- Mitteilungen: alle Mitglieder lesen, Trainerteam schreibt; Lesebestätigung schreibt jeder für sich
  perform public.tz_policy('tz_nachricht', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_nachricht', 'aendern', 'all', 'public.tz_trainer(mannschaft_id)');
  perform public.tz_policy('tz_gelesen', 'lesen', 'select', 'user_id = auth.uid() or public.tz_trainer(mannschaft_id)');
  perform public.tz_policy('tz_gelesen', 'neu', 'insert', '', 'user_id = auth.uid() and public.tz_mitglied_in(mannschaft_id)');

  -- Fahrgemeinschaften: alle Mitglieder sehen; jeder bietet eigene Fahrten an; Mitfahrt fürs eigene Kind
  perform public.tz_policy('tz_fahrt', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_fahrt', 'neu', 'insert', '', 'public.tz_mitglied_in(mannschaft_id) and erstellt_von = auth.uid()');
  perform public.tz_policy('tz_fahrt', 'aendern', 'update', 'public.tz_trainer(mannschaft_id) or erstellt_von = auth.uid()');
  perform public.tz_policy('tz_fahrt', 'loeschen', 'delete', 'public.tz_trainer(mannschaft_id) or erstellt_von = auth.uid()');
  perform public.tz_policy('tz_mitfahrt', 'lesen', 'select', 'public.tz_mitglied_in(mannschaft_id)');
  perform public.tz_policy('tz_mitfahrt', 'aendern', 'all', 'public.tz_trainer(mannschaft_id) or (public.tz_mein_spieler(spieler_id) and public.tz_mitglied_in(mannschaft_id))');

  -- Kalender-Link: nur der eigene
  perform public.tz_policy('tz_kalender', 'alles', 'all', 'user_id = auth.uid()');

  -- Datenschutzanfragen: eigene stellen und sehen; Vereinsadmin/Leitung bearbeitet alle
  perform public.tz_policy('tz_anfrage', 'lesen', 'select', 'user_id = auth.uid() or public.tz_vereinsweit()');
  perform public.tz_policy('tz_anfrage', 'neu', 'insert', '', 'user_id = auth.uid()');
  perform public.tz_policy('tz_anfrage', 'aendern', 'update', 'public.tz_vereinsweit()');

  -- Push-Abos: nur die eigenen Geräte
  perform public.tz_policy('tz_push', 'alles', 'all', 'user_id = auth.uid()');
end $$;

-- ---------- Wer kommt? (Zu-/Absagen der Mannschaft ohne Gründe) ----------
create or replace function public.tz_wer_kommt(m uuid, ab date)
returns table (termin_id uuid, spieler_id uuid, mannschaft_id uuid, antwort text)
language sql stable security definer set search_path = public as $$
  select r.termin_id, r.spieler_id, r.mannschaft_id, r.antwort
  from public.tz_rueckmeldung r join public.tz_termin t on t.id = r.termin_id
  where r.mannschaft_id = m and t.datum >= ab and public.tz_mitglied_in(m);
$$;

-- ---------- Einladung annehmen ----------
create or replace function public.tz_einladung_annehmen(p_code text, p_name text) returns json
language plpgsql security definer set search_path = public as $$
declare e public.tz_einladung;
begin
  if auth.uid() is null then raise exception 'Bitte zuerst anmelden' using errcode = '42501'; end if;
  select * into e from public.tz_einladung where code = upper(btrim(p_code)) and gueltig_bis > now();
  if e.code is null then
    perform pg_sleep(1);
    raise exception 'Einladung unbekannt oder abgelaufen' using errcode = 'P0001';
  end if;
  insert into public.tz_mitglied (user_id, mannschaft_id, rolle, spieler_id, name)
  values (auth.uid(), case when e.rolle = 'leitung' then null else e.mannschaft_id end, e.rolle, e.spieler_id, btrim(coalesce(p_name, '')))
  on conflict do nothing;
  -- Spieler-/Eltern-Einladungen gelten für ein Konto, Trainer-Einladungen für das ganze Trainerteam
  if e.rolle = 'spieler' then delete from public.tz_einladung where code = e.code; end if;
  return json_build_object('rolle', e.rolle, 'mannschaft_id', e.mannschaft_id);
end $$;

revoke execute on function public.tz_einladung_annehmen(text, text) from public, anon;
revoke execute on function public.tz_wer_kommt(uuid, date) from public, anon;
grant execute on function public.tz_wer_kommt(uuid, date) to authenticated;
grant execute on function public.tz_einladung_annehmen(text, text) to authenticated;
grant execute on function public.tz_vereinsweit(), public.tz_trainer(uuid), public.tz_kassenwart(uuid),
  public.tz_mitglied_in(uuid), public.tz_mein_spieler(uuid) to authenticated;
revoke execute on function public.tz_policy(text, text, text, text, text) from public, anon, authenticated;


-- ---------- Neuanmeldung: Formular über geheimen Link (ohne Konto) ----------
create or replace function public.tz_anmeldung_formular(p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare a public.tz_anmeldung; m public.tz_mannschaft;
begin
  select * into a from public.tz_anmeldung where token = p_token and status in ('offen', 'eingereicht', 'gesendet')
    and erstellt_am > now() - interval '90 days';
  if a.id is null then perform pg_sleep(1); raise exception 'Link ungültig oder abgelaufen' using errcode = 'P0001'; end if;
  select * into m from public.tz_mannschaft where id = a.mannschaft_id;
  return json_build_object('mannschaft', m.name, 'status', a.status, 'vorname', a.vorname, 'nachname', a.nachname,
    'trainer', a.platz_bestaetigt_von, 'bestaetigt_am', a.platz_bestaetigt_am,
    'foto_fehlt', not a.hat_foto, 'urkunde_fehlt', not a.hat_urkunde, 'eingereicht_am', a.eingereicht_am);
end $$;

create or replace function public.tz_anmeldung_absenden(p_token text, p_daten jsonb, p_unterschrift text,
  p_foto text, p_foto_datum date, p_urkunde text) returns boolean
language plpgsql security definer set search_path = public as $$
declare a public.tz_anmeldung;
begin
  select * into a from public.tz_anmeldung where token = p_token and status = 'offen' and erstellt_am > now() - interval '90 days' for update;
  if a.id is null then perform pg_sleep(1); raise exception 'Link ungültig oder Formular schon abgeschickt' using errcode = 'P0001'; end if;
  if coalesce(p_daten->>'vorname', '') = '' or coalesce(p_daten->>'nachname', '') = '' or coalesce(p_daten->>'geburtsdatum', '') = ''
     or p_unterschrift is null then
    raise exception 'Pflichtangaben fehlen' using errcode = 'P0001';
  end if;
  update public.tz_anmeldung set daten = p_daten, vorname = p_daten->>'vorname', nachname = p_daten->>'nachname',
    unterschrift = p_unterschrift, foto = p_foto, foto_datum = case when p_foto is null then null else p_foto_datum end,
    foto_nachreichen = p_foto is null, urkunde = p_urkunde, urkunde_nachreichen = p_urkunde is null,
    status = 'eingereicht', eingereicht_am = now()
  where id = a.id;
  return true;
end $$;

create or replace function public.tz_anmeldung_nachreichen(p_token text, p_foto text, p_foto_datum date, p_urkunde text) returns boolean
language plpgsql security definer set search_path = public as $$
declare a public.tz_anmeldung;
begin
  select * into a from public.tz_anmeldung where token = p_token and status in ('eingereicht', 'gesendet', 'uebernommen')
    and erstellt_am > now() - interval '90 days' for update;
  if a.id is null then perform pg_sleep(1); raise exception 'Link ungültig oder abgelaufen' using errcode = 'P0001'; end if;
  if p_foto is null and p_urkunde is null then raise exception 'Bitte Foto oder Geburtsurkunde auswählen' using errcode = 'P0001'; end if;
  update public.tz_anmeldung set
    foto = coalesce(p_foto, foto), foto_datum = case when p_foto is null then foto_datum else p_foto_datum end,
    foto_nachreichen = case when p_foto is null then foto_nachreichen else false end,
    urkunde = coalesce(p_urkunde, urkunde), urkunde_nachreichen = case when p_urkunde is null then urkunde_nachreichen else false end
  where id = a.id;
  return true;
end $$;

revoke execute on function public.tz_anmeldung_formular(text), public.tz_anmeldung_absenden(text, jsonb, text, text, date, text),
  public.tz_anmeldung_nachreichen(text, text, date, text) from public;
grant execute on function public.tz_anmeldung_formular(text), public.tz_anmeldung_absenden(text, jsonb, text, text, date, text),
  public.tz_anmeldung_nachreichen(text, text, date, text) to anon, authenticated;

-- ---------- Push-Abo speichern (übernimmt das Gerät, falls es vorher einem anderen Konto gehörte) ----------
create or replace function public.tz_push_abo(p_endpoint text, p_p256dh text, p_auth text, p_geraet text, p_einstellungen jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Bitte anmelden' using errcode = '42501'; end if;
  insert into public.tz_push (endpoint, user_id, p256dh, auth, geraet, einstellungen)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, left(coalesce(p_geraet, ''), 119), coalesce(p_einstellungen, '{}'))
  on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth,
    geraet = excluded.geraet, einstellungen = excluded.einstellungen;
  return true;
end $$;
revoke execute on function public.tz_push_abo(text, text, text, text, jsonb) from public, anon;
grant execute on function public.tz_push_abo(text, text, text, text, jsonb) to authenticated;

-- ---------- Mannschaften des SV Soltau (Vorschlag, jederzeit änderbar) ----------
insert into public.tz_mannschaft (name, altersklasse, spielform, sortierung)
select * from (values
  ('U6 Bambini', 'U6', 3, 1), ('U7-1', 'U7', 3, 2), ('U7-2', 'U7', 3, 3),
  ('U8-1', 'U8', 5, 4), ('U8-2', 'U8', 5, 5), ('U9-1', 'U9', 5, 6), ('U9-2', 'U9', 5, 7),
  ('U10-1', 'U10', 7, 8), ('U10-2', 'U10', 7, 9), ('U11-1', 'U11', 7, 10), ('U11-2', 'U11', 7, 11),
  ('U12-1', 'U12', 9, 12), ('U12-2', 'U12', 9, 13), ('U13-1', 'U13', 9, 14), ('U13-2', 'U13', 9, 15),
  ('U14', 'U14', 11, 16), ('U15', 'U15', 11, 17), ('U16', 'U16', 11, 18), ('U17', 'U17', 11, 19),
  ('U18', 'U18', 11, 20), ('U19', 'U19', 11, 21), ('U11 Juniorinnen', 'U11', 7, 22), ('U13 Juniorinnen', 'U13', 9, 23),
  ('U15 Juniorinnen', 'U15', 11, 24), ('U17 Juniorinnen', 'U17', 11, 25), ('Frauen', 'Frauen', 11, 26),
  ('Herren I', 'Herren', 11, 27), ('Herren II', 'Herren', 11, 28), ('Herren III', 'Herren', 11, 29), ('Alte Herren', 'Ü32', 11, 30)
) as v(name, altersklasse, spielform, sortierung)
where not exists (select 1 from public.tz_mannschaft);
