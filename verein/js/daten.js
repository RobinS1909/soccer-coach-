// Datenschicht der Teamzentrale.
// Demo: alles im Speicher des Geräts (localStorage). Online: Supabase-Schnittstelle (PostgREST) direkt per fetch.
// Die Seiten benutzen nur: liste, eins, speichere, entferne, ladeTeam, belegung, Einladungen und Login.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../config.js';
import { ONLINE } from '../config.js';
import { demoDaten } from './demo-daten.js';
import { saisonStart } from './zeit.js';

export const online = Boolean(ONLINE && SUPABASE_URL && SUPABASE_ANON_KEY);
const BASIS = String(SUPABASE_URL || '').replace(/\/$/, '');
const SITZUNG = 'tz-sitzung';
const DEMO = 'tz-demo-v3';

export const TABELLEN = ['tz_spieler', 'tz_kontakt', 'tz_termin', 'tz_teilnahme', 'tz_abwesenheit', 'tz_uebung',
  'tz_bewertung', 'tz_gespraech', 'tz_kasse', 'tz_dienst', 'tz_scout', 'tz_mitglied', 'tz_einladung',
  'tz_spielerlaubnis', 'tz_passfoto', 'tz_rueckmeldung'];
const VEREINSTABELLEN = ['tz_mannschaft', 'tz_platz'];

// Schlüssel je Tabelle (meist "id")
const SCHLUESSEL = { tz_teilnahme: ['termin_id', 'spieler_id'], tz_rueckmeldung: ['termin_id', 'spieler_id'], tz_kontakt: ['spieler_id'], tz_spielerlaubnis: ['spieler_id'], tz_passfoto: ['spieler_id'], tz_einladung: ['code'] };
const schluessel = (t) => SCHLUESSEL[t] || ['id'];
const gleich = (t, a, b) => schluessel(t).every((k) => a[k] === b[k]);

const speicher = {
  lesen(k, ersatz) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : ersatz; } catch { return ersatz; } },
  schreiben(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll/gesperrt */ } },
};

export class DatenFehler extends Error {}

// ---------- Zwischenspeicher ----------
let cache = {};
let demoStand = null;

function demoSpeichern() { speicher.schreiben(DEMO, demoStand); }

export function liste(tabelle, filter = {}) {
  const zeilen = cache[tabelle] || [];
  const k = Object.entries(filter);
  return k.length ? zeilen.filter((z) => k.every(([f, w]) => z[f] === w)) : zeilen.slice();
}
export const eins = (tabelle, filter) => liste(tabelle, filter)[0] || null;

export const neueId = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2));

function inCache(tabelle, zeile) {
  const z = cache[tabelle] || (cache[tabelle] = []);
  const i = z.findIndex((x) => gleich(tabelle, x, zeile));
  if (i >= 0) z[i] = { ...z[i], ...zeile }; else z.push(zeile);
}

export async function speichere(tabelle, zeile) {
  const z = { ...zeile };
  if (schluessel(tabelle)[0] === 'id' && !z.id) z.id = neueId();
  if (online) {
    const [antwort] = await anfrage(`/rest/v1/${tabelle}?on_conflict=${schluessel(tabelle).join(',')}`, {
      method: 'POST', body: [z], headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    });
    inCache(tabelle, antwort || z);
    return antwort || z;
  }
  inCache(tabelle, z);
  demoStand[tabelle] = cache[tabelle];
  demoSpeichern();
  return z;
}

export async function speichereViele(tabelle, zeilen) {
  if (!zeilen.length) return [];
  const alle = zeilen.map((z) => (schluessel(tabelle)[0] === 'id' && !z.id ? { ...z, id: neueId() } : { ...z }));
  if (online) {
    const antwort = await anfrage(`/rest/v1/${tabelle}?on_conflict=${schluessel(tabelle).join(',')}`, {
      method: 'POST', body: alle, headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    });
    antwort.forEach((z) => inCache(tabelle, z));
    return antwort;
  }
  alle.forEach((z) => inCache(tabelle, z));
  demoStand[tabelle] = cache[tabelle];
  demoSpeichern();
  return alle;
}

export async function entferne(tabelle, zeile) {
  if (online) {
    const f = schluessel(tabelle).map((k) => `${k}=eq.${encodeURIComponent(zeile[k])}`).join('&');
    await anfrage(`/rest/v1/${tabelle}?${f}`, { method: 'DELETE' });
  }
  cache[tabelle] = (cache[tabelle] || []).filter((x) => !gleich(tabelle, x, zeile));
  if (!online) { demoStand[tabelle] = cache[tabelle]; demoSpeichern(); }
}

// ---------- Laden ----------
let geladenesTeam = null;

export async function start() {
  if (online) {
    if (!sitzung()) return { angemeldet: false };
    const ich = await anfrage('/auth/v1/user');
    const mitglied = await anfrage(`/rest/v1/tz_mitglied?user_id=eq.${ich.id}`);
    const [mannschaften, plaetze] = await Promise.all(VEREINSTABELLEN.map((t) => anfrage(`/rest/v1/${t}?order=${t === 'tz_mannschaft' ? 'sortierung,name' : 'name'}`)));
    cache = { tz_mannschaft: mannschaften, tz_platz: plaetze };
    return { angemeldet: true, ich: { id: ich.id, email: ich.email, name: ich.user_metadata?.name || '' }, mitglied };
  }
  demoStand = speicher.lesen(DEMO, null);
  if (!demoStand || !demoStand.tz_mannschaft) { demoStand = demoDaten(); demoSpeichern(); }
  cache = demoStand;
  return { angemeldet: true, ich: { id: 'demo', email: 'demo@svsoltau.de', name: 'Demo-Trainer' }, mitglied: [{ rolle: 'admin', mannschaft_id: null }] };
}

export async function ladeTeam(teamId) {
  if (!online || geladenesTeam === teamId) return;
  const f = `mannschaft_id=eq.${teamId}`;
  // Termine und Anwesenheit nur ab Saisonbeginn laden – spart Datenverkehr (wichtig für die Gratis-Grenze)
  const ab = saisonStart();
  const PFADE = {
    tz_uebung: `/rest/v1/tz_uebung?or=(mannschaft_id.is.null,${f.replace('=', '.')})`,
    tz_termin: `/rest/v1/tz_termin?${f}&datum=gte.${ab}`,
    tz_teilnahme: `/rest/v1/tz_teilnahme?select=termin_id,spieler_id,mannschaft_id,status,tz_termin!inner(datum)&${f}&tz_termin.datum=gte.${ab}`,
    tz_rueckmeldung: `/rest/v1/tz_rueckmeldung?select=termin_id,spieler_id,mannschaft_id,antwort,grund,kommentar,geaendert_am,tz_termin!inner(datum)&${f}&tz_termin.datum=gte.${ab}`,
    // Passfotos ohne das Bild selbst (das wird erst im Spielerprofil geladen)
    tz_passfoto: `/rest/v1/tz_passfoto?select=spieler_id,mannschaft_id,datum&${f}`,
  };
  const ergebnisse = await Promise.all(TABELLEN.map((t) => anfrage(PFADE[t] || `/rest/v1/${t}?${f}`).catch(() => [])));
  ['tz_teilnahme', 'tz_rueckmeldung'].forEach((t) => ergebnisse[TABELLEN.indexOf(t)].forEach((z) => delete z.tz_termin));
  // Zu-/Absagen der übrigen Spieler (ohne Gründe) – für Eltern/Spieler, die nur ihr eigenes Kind direkt lesen dürfen
  const rm = ergebnisse[TABELLEN.indexOf('tz_rueckmeldung')];
  const alle = await anfrage('/rest/v1/rpc/tz_wer_kommt', { method: 'POST', body: { m: teamId, ab } }).catch(() => []);
  for (const z of alle) if (!rm.some((x) => x.termin_id === z.termin_id && x.spieler_id === z.spieler_id)) rm.push({ ...z, grund: '', kommentar: '' });
  TABELLEN.forEach((t, i) => { cache[t] = ergebnisse[i]; });
  geladenesTeam = teamId;
}

// Passfoto eines Spielers (Bild wird nur bei Bedarf geladen)
export async function passfoto(spielerId) {
  const z = eins('tz_passfoto', { spieler_id: spielerId });
  if (!z) return null;
  if (z.bild || !online) return z;
  const [r] = await anfrage(`/rest/v1/tz_passfoto?spieler_id=eq.${spielerId}&select=bild`);
  if (r) z.bild = r.bild;
  return z;
}

// Termine aller Mannschaften in einem Zeitraum (Platzbelegung)
export async function belegung(von, bis) {
  if (!online) return liste('tz_termin').filter((t) => t.datum >= von && t.datum <= bis && !t.abgesagt);
  return anfrage(`/rest/v1/tz_termin?datum=gte.${von}&datum=lte.${bis}&abgesagt=is.false&select=id,mannschaft_id,art,datum,beginn,ende,ort,titel,gegner`);
}

// Mitglieder aller Mannschaften (Benutzerverwaltung)
export async function alleMitglieder() {
  if (!online) return liste('tz_mitglied');
  return anfrage('/rest/v1/tz_mitglied?order=name');
}

export function demoZuruecksetzen() { speicher.schreiben(DEMO, null); }

export function sicherung() {
  return JSON.stringify({ erstellt: new Date().toISOString(), daten: cache }, null, 1);
}

// ---------- Einladungen ----------
const ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function code() {
  const b = new Uint8Array(8); crypto.getRandomValues(b);
  return [...b].map((x) => ZEICHEN[x % ZEICHEN.length]).join('');
}

export async function einladen({ rolle, mannschaft_id = null, spieler_id = null }) {
  const e = { code: code(), rolle, mannschaft_id, spieler_id, gueltig_bis: new Date(Date.now() + 30 * 864e5).toISOString() };
  await speichere('tz_einladung', e);
  return e;
}

export async function einladungAnnehmen(c, name) {
  if (!online) throw new DatenFehler('Im Demo-Modus gibt es keine Einladungen.');
  return anfrage('/rest/v1/rpc/tz_einladung_annehmen', { method: 'POST', body: { p_code: c, p_name: name } });
}

export const einladungsLink = (c) => `${location.origin}${location.pathname}#/einladung/${c}`;

// ---------- Anmeldung (Supabase Auth) ----------
export const sitzung = () => speicher.lesen(SITZUNG, null);

function sitzungMerken(s) {
  speicher.schreiben(SITZUNG, {
    access_token: s.access_token, refresh_token: s.refresh_token,
    expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
  });
}

export async function anmelden(email, passwort) {
  sitzungMerken(await anfrage('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password: passwort }, ohneToken: true }));
}

// Liefert true, wenn direkt angemeldet; false, wenn erst die E-Mail bestätigt werden muss.
export async function registrieren(email, passwort, name) {
  const ziel = location.origin + location.pathname;
  const r = await anfrage(`/auth/v1/signup?redirect_to=${encodeURIComponent(ziel)}`, { method: 'POST', body: { email, password: passwort, data: { name } }, ohneToken: true });
  if (r.access_token) { sitzungMerken(r); return true; }
  return false;
}

export async function passwortVergessen(email) {
  const ziel = location.origin + location.pathname + '#/passwort';
  await anfrage(`/auth/v1/recover?redirect_to=${encodeURIComponent(ziel)}`, { method: 'POST', body: { email }, ohneToken: true });
}

export async function passwortSetzen(passwort) {
  await anfrage('/auth/v1/user', { method: 'PUT', body: { password: passwort } });
}

export async function nameSetzen(name) {
  if (online) await anfrage('/auth/v1/user', { method: 'PUT', body: { data: { name } } });
}

// Link aus E-Mail (Bestätigung / Passwort vergessen) enthält die Sitzung in der Adresse
export function sitzungAusLink() {
  const p = new URLSearchParams(location.hash.replace(/^#/, '').split('#').pop());
  if (!p.get('access_token')) return false;
  sitzungMerken({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600 });
  return p.get('type') || true;
}

export function abmelden() {
  const s = sitzung();
  speicher.schreiben(SITZUNG, null);
  if (online && s) fetch(BASIS + '/auth/v1/logout', { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
}

async function token() {
  const s = sitzung();
  if (!s) throw new DatenFehler('Bitte anmelden.');
  if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
  try {
    const neu = await anfrage('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, ohneToken: true });
    sitzungMerken(neu);
    return neu.access_token;
  } catch (e) {
    if (e.status) speicher.schreiben(SITZUNG, null);
    throw e;
  }
}

async function anfrage(pfad, { method = 'GET', body, headers = {}, ohneToken = false } = {}) {
  let res;
  try {
    res = await fetch(BASIS + pfad, {
      method,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        ...(ohneToken ? {} : { Authorization: `Bearer ${await token()}` }),
        'Content-Type': 'application/json',
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (e instanceof DatenFehler) throw e;
    throw new DatenFehler('Keine Verbindung zum Internet.');
  }
  const text = await res.text();
  let daten = null;
  try { daten = text ? JSON.parse(text) : null; } catch { daten = text; }
  if (!res.ok) {
    const f = new DatenFehler((daten && (daten.message || daten.msg || daten.error_description || daten.error)) || `Fehler ${res.status}`);
    f.status = res.status;
    throw f;
  }
  return daten;
}
