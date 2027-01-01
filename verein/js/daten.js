// Datenschicht der Teamzentrale.
// Demo: alles im Speicher des Geräts (localStorage). Online: Supabase-Schnittstelle (PostgREST) direkt per fetch.
// Die Seiten benutzen nur: liste, eins, speichere, entferne, ladeTeam, belegung, Einladungen und Login.
import * as basis from '../../config.js';
import { ONLINE, TEAMZENTRALE_URL, TEAMZENTRALE_ANON_KEY } from '../config.js';

import { demoDaten } from './demo-daten.js';
import { saisonStart } from './zeit.js';
import { anmeldungMail } from '../../supabase/functions/_shared/mailvorlage.js';

// Eigener Server (VPS) hat Vorrang, sonst das Supabase-Projekt der Kinder-App
const SUPABASE_URL = TEAMZENTRALE_URL || basis.SUPABASE_URL;
const SUPABASE_ANON_KEY = TEAMZENTRALE_URL ? TEAMZENTRALE_ANON_KEY : basis.SUPABASE_ANON_KEY;

export const online = Boolean(ONLINE && SUPABASE_URL && SUPABASE_ANON_KEY);
const BASIS = String(SUPABASE_URL || '').replace(/\/$/, '');
const SITZUNG = 'tz-sitzung';
const DEMO = 'tz-demo-v5';

export const TABELLEN = ['tz_spieler', 'tz_kontakt', 'tz_termin', 'tz_teilnahme', 'tz_abwesenheit', 'tz_uebung',
  'tz_bewertung', 'tz_gespraech', 'tz_kasse', 'tz_dienst', 'tz_scout', 'tz_mitglied', 'tz_einladung',
  'tz_spielerlaubnis', 'tz_passfoto', 'tz_rueckmeldung',
  'tz_dokument', 'tz_ziel', 'tz_aufgabe', 'tz_nachricht', 'tz_gelesen', 'tz_fahrt', 'tz_mitfahrt'];
const VEREINSTABELLEN = ['tz_mannschaft', 'tz_platz'];

// Schlüssel je Tabelle (meist "id")
const SCHLUESSEL = { tz_teilnahme: ['termin_id', 'spieler_id'], tz_rueckmeldung: ['termin_id', 'spieler_id'], tz_kontakt: ['spieler_id'], tz_spielerlaubnis: ['spieler_id'], tz_passfoto: ['spieler_id'], tz_einladung: ['code'], tz_gelesen: ['nachricht_id', 'user_id'], tz_mitfahrt: ['fahrt_id', 'spieler_id'], tz_kalender: ['token'] };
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

// Einzelne Felder ändern (PATCH) – für Zeilen, deren großer Inhalt nicht mitgeschickt werden soll (z. B. Dokument-Datei)
export async function aendere(tabelle, zeile, felder) {
  if (online) {
    const f = schluessel(tabelle).map((k) => `${k}=eq.${encodeURIComponent(zeile[k])}`).join('&');
    await anfrage(`/rest/v1/${tabelle}?${f}`, { method: 'PATCH', body: felder, headers: { Prefer: 'return=minimal' } });
    inCache(tabelle, { ...zeile, ...felder });
    return { ...zeile, ...felder };
  }
  return speichere(tabelle, { ...zeile, ...felder });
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
    // Dokumente ohne Dateiinhalt (der wird erst beim Öffnen geladen)
    tz_dokument: `/rest/v1/tz_dokument?select=id,mannschaft_id,spieler_id,titel,kategorie,ablauf,sichtbar_eltern,dateiname,hochgeladen_von,hochgeladen_am&${f}`,
    tz_nachricht: `/rest/v1/tz_nachricht?${f}&order=erstellt_am.desc&limit=100`,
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

// Dateiinhalt eines Dokuments (nur bei Bedarf)
export async function dokumentDatei(id) {
  const z = eins('tz_dokument', { id });
  if (z?.datei || !online) return z?.datei || null;
  const [r] = await anfrage(`/rest/v1/tz_dokument?id=eq.${id}&select=datei`);
  if (r && z) z.datei = r.datei;
  return r?.datei || null;
}

// Lesebestätigung (doppelte Einträge werden ignoriert)
export async function gelesenMarkieren(nachricht, ich) {
  const z = { nachricht_id: nachricht.id, user_id: ich.id, mannschaft_id: nachricht.mannschaft_id, name: ich.name || ich.email || '', gelesen_am: new Date().toISOString() };
  if (liste('tz_gelesen', { nachricht_id: z.nachricht_id, user_id: z.user_id }).length) return;
  if (online) {
    await anfrage('/rest/v1/tz_gelesen?on_conflict=nachricht_id,user_id', { method: 'POST', body: [z], headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } });
    inCache('tz_gelesen', z);
  } else await speichere('tz_gelesen', z);
}

// Persönlicher Kalender-Link (ICS-Abo)
export async function kalenderLink(neu = false) {
  if (!online) return null;
  let [k] = await anfrage('/rest/v1/tz_kalender?select=token');
  if (k && neu) { await anfrage('/rest/v1/tz_kalender?token=eq.' + k.token, { method: 'DELETE' }); k = null; }
  if (!k) [k] = await anfrage('/rest/v1/tz_kalender?select=token', { method: 'POST', body: [{}], headers: { Prefer: 'return=representation' } });
  return `${BASIS}/functions/v1/kalender?t=${k.token}`;
}

// ---------- Push-Benachrichtigungen ----------
// Benachrichtigung über die Edge Function "push" senden. Demo: nichts senden, nur zählen.
export async function pushSenden(nachricht) {
  if (!online) return { demo: true };
  return anfrage('/functions/v1/push', { method: 'POST', body: nachricht });
}
export async function pushAboSpeichern(abo, geraet, einstellungen) {
  const j = abo.toJSON();
  if (!online) return true;
  return anfrage('/rest/v1/rpc/tz_push_abo', { method: 'POST', body: { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_geraet: geraet, p_einstellungen: einstellungen } });
}
export async function pushAboLoeschen(endpoint) {
  if (!online) return true;
  return anfrage(`/rest/v1/tz_push?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' });
}
export async function pushGeraete() {
  if (!online) return [];
  return anfrage('/rest/v1/tz_push?select=endpoint,geraet,einstellungen,erstellt_am&order=erstellt_am.desc');
}
export async function pushEinstellungenSpeichern(endpoint, einstellungen) {
  if (!online) return true;
  return anfrage(`/rest/v1/tz_push?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'PATCH', body: { einstellungen } });
}

// Datenschutzanfragen
export async function anfragen() {
  if (!online) return liste('tz_anfrage');
  return anfrage('/rest/v1/tz_anfrage?order=erstellt_am.desc');
}
export async function anfrageStellen(art, text, name) {
  const z = { art, text, name, status: 'offen' };
  if (online) return anfrage('/rest/v1/tz_anfrage', { method: 'POST', body: [z], headers: { Prefer: 'return=minimal' } });
  return speichere('tz_anfrage', { ...z, user_id: 'demo', erstellt_am: new Date().toISOString() });
}
export async function anfrageErledigt(id) {
  if (online) return anfrage(`/rest/v1/tz_anfrage?id=eq.${id}`, { method: 'PATCH', body: { status: 'erledigt', erledigt_am: new Date().toISOString() } });
  return speichere('tz_anfrage', { ...eins('tz_anfrage', { id }), status: 'erledigt', erledigt_am: new Date().toISOString() });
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

// ---------- Neuanmeldung (Mitgliedsantrag) ----------
const ANMELDUNG_LISTE = 'id,mannschaft_id,token,status,vorname,nachname,platz_bestaetigt_von,platz_bestaetigt_am,daten,foto_datum,foto_nachreichen,urkunde_nachreichen,hat_foto,hat_urkunde,erstellt_am,eingereicht_am,gesendet_am,mail_fehler,spieler_id';
const demoAnmeldung = (token) => liste('tz_anmeldung').find((a) => a.token === token && Date.now() - new Date(a.erstellt_am) < 90 * 864e5);

export async function anmeldungenLaden(teamId) {
  if (online) cache.tz_anmeldung = await anfrage(`/rest/v1/tz_anmeldung?mannschaft_id=eq.${teamId}&select=${ANMELDUNG_LISTE}&order=erstellt_am.desc`);
  return liste('tz_anmeldung', { mannschaft_id: teamId }).sort((a, b) => String(b.erstellt_am).localeCompare(String(a.erstellt_am)));
}

// komplette Anmeldung inkl. Foto/Urkunde (nur Trainerteam)
export async function anmeldungVoll(id) {
  if (!online) return eins('tz_anmeldung', { id });
  const [a] = await anfrage(`/rest/v1/tz_anmeldung?id=eq.${id}&select=*`);
  return a || null;
}

// Trainer bestätigt "Platz frei" → neue Anmeldung mit geheimem Link
export async function anmeldungAnlegen(teamId, vorname, nachname, trainer) {
  const z = { mannschaft_id: teamId, vorname, nachname, platz_bestaetigt_von: trainer, status: 'offen' };
  if (online) {
    const [a] = await anfrage(`/rest/v1/tz_anmeldung?select=${ANMELDUNG_LISTE}`, { method: 'POST', body: [z], headers: { Prefer: 'return=representation' } });
    inCache('tz_anmeldung', a);
    return a;
  }
  const b = new Uint8Array(16); crypto.getRandomValues(b);
  return speichere('tz_anmeldung', { ...z, token: [...b].map((x) => x.toString(16).padStart(2, '0')).join(''), platz_bestaetigt_am: new Date().toISOString(), daten: {}, erstellt_am: new Date().toISOString(), hat_foto: false, hat_urkunde: false, foto_nachreichen: false, urkunde_nachreichen: false });
}

// Formular über den geheimen Link – funktioniert auch ohne Konto
export async function anmeldungFormular(token) {
  if (online) return anfrage('/rest/v1/rpc/tz_anmeldung_formular', { method: 'POST', body: { p_token: token }, ohneToken: !sitzung() });
  const a = demoAnmeldung(token);
  if (!a || !['offen', 'eingereicht', 'gesendet'].includes(a.status)) throw new DatenFehler('Link ungültig oder abgelaufen');
  const m = eins('tz_mannschaft', { id: a.mannschaft_id });
  return { mannschaft: m?.name || '', status: a.status, vorname: a.vorname, nachname: a.nachname, trainer: a.platz_bestaetigt_von, bestaetigt_am: a.platz_bestaetigt_am, foto_fehlt: !a.foto, urkunde_fehlt: !a.urkunde, eingereicht_am: a.eingereicht_am };
}

export async function anmeldungAbsenden(token, { daten, unterschrift, foto = null, foto_datum = null, urkunde = null }) {
  if (online) return anfrage('/rest/v1/rpc/tz_anmeldung_absenden', { method: 'POST', body: { p_token: token, p_daten: daten, p_unterschrift: unterschrift, p_foto: foto, p_foto_datum: foto_datum, p_urkunde: urkunde }, ohneToken: !sitzung() });
  const a = demoAnmeldung(token);
  if (!a || a.status !== 'offen') throw new DatenFehler('Link ungültig oder Formular schon abgeschickt');
  await speichere('tz_anmeldung', { ...a, daten, vorname: daten.vorname, nachname: daten.nachname, unterschrift, foto, foto_datum: foto ? foto_datum : null, foto_nachreichen: !foto, urkunde, urkunde_nachreichen: !urkunde, hat_foto: Boolean(foto), hat_urkunde: Boolean(urkunde), status: 'eingereicht', eingereicht_am: new Date().toISOString() });
  return true;
}

export async function anmeldungNachreichen(token, { foto = null, foto_datum = null, urkunde = null }) {
  if (online) return anfrage('/rest/v1/rpc/tz_anmeldung_nachreichen', { method: 'POST', body: { p_token: token, p_foto: foto, p_foto_datum: foto_datum, p_urkunde: urkunde }, ohneToken: !sitzung() });
  const a = demoAnmeldung(token);
  if (!a || !['eingereicht', 'gesendet', 'uebernommen'].includes(a.status)) throw new DatenFehler('Link ungültig oder abgelaufen');
  await speichere('tz_anmeldung', { ...a, ...(foto ? { foto, foto_datum, foto_nachreichen: false, hat_foto: true } : {}), ...(urkunde ? { urkunde, urkunde_nachreichen: false, hat_urkunde: true } : {}) });
  return true;
}

// Mail an die Geschäftsstelle. Demo: es wird nichts verschickt, sondern die Mail als Vorschau zurückgegeben.
export async function anmeldungMailSenden(token, art = 'antrag') {
  if (online) {
    return anfrage('/functions/v1/anmeldung-mail', { method: 'POST', body: { token, art }, ohneToken: true });
  }
  const a = liste('tz_anmeldung').find((x) => x.token === token);
  const m = eins('tz_mannschaft', { id: a.mannschaft_id });
  await speichere('tz_anmeldung', { ...a, gesendet_am: new Date().toISOString(), mail_fehler: null, status: a.status === 'eingereicht' ? 'gesendet' : a.status });
  return { gesendet: false, vorschau: anmeldungMail({ a, mannschaft: m?.name || '', art }), an: 'info@svsoltau.de', anhaenge: [a.foto && 'Passfoto', a.urkunde && 'Geburtsurkunde', art === 'antrag' && a.unterschrift && 'Unterschrift'].filter(Boolean) };
}

// Felder einer Anmeldung ändern (Status, Kader-Übernahme). PATCH statt Upsert, weil hat_foto/hat_urkunde berechnet werden.
export async function anmeldungAendern(id, felder) {
  if (online) {
    const [a] = await anfrage(`/rest/v1/tz_anmeldung?id=eq.${id}&select=${ANMELDUNG_LISTE}`, { method: 'PATCH', body: felder, headers: { Prefer: 'return=representation' } });
    if (a) inCache('tz_anmeldung', a);
    return a;
  }
  return speichere('tz_anmeldung', { ...eins('tz_anmeldung', { id }), ...felder });
}

export const anmeldeLink = (token) => `${location.origin}${location.pathname}#/anmeldung/${token}`;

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
