// Fachlogik, die mehrere Seiten brauchen: Kader, Termine, Anwesenheit, Beteiligung, Kasse.
import { liste } from './daten.js';
import { heute } from './zeit.js';

export const ABWESENHEIT = { krank: 'Krank', verletzt: 'Verletzt', urlaub: 'Urlaub', sperre: 'Sperre', schule: 'Schule/Arbeit', unentschuldigt: 'Unentschuldigt', sonstiges: 'Sonstiges' };
export const STATUS = { da: 'Dabei', weg: 'Fehlt', individuell: 'Individuell' };
export const KASSENART = { beitrag: 'Beitrag', strafe: 'Strafe', einnahme: 'Einnahme', ausgabe: 'Ausgabe' };

export const name = (s) => (s ? `${s.vorname}${s.nachname ? ' ' + s.nachname : ''}` : '—');
export const kurzname = (s) => (s ? `${s.vorname}${s.nachname ? ' ' + s.nachname[0] + '.' : ''}` : '—');

export const kader = (teamId, mitAbgaengen = false) =>
  liste('tz_spieler', { mannschaft_id: teamId })
    .filter((s) => mitAbgaengen || s.status !== 'abgang')
    .sort((a, b) => (a.nr ?? 999) - (b.nr ?? 999) || a.vorname.localeCompare(b.vorname));

export const spieler = (id) => liste('tz_spieler', { id })[0] || null;

export const termine = (teamId, art) =>
  liste('tz_termin', { mannschaft_id: teamId })
    .filter((t) => !art || t.art === art)
    .sort((a, b) => (a.datum + (a.beginn || '')).localeCompare(b.datum + (b.beginn || '')));

export const naechster = (teamId, art) => termine(teamId, art).find((t) => t.datum >= heute() && !t.abgesagt) || null;

export function abwesenheitAm(spielerId, datum) {
  return liste('tz_abwesenheit', { spieler_id: spielerId }).find((a) => a.von <= datum && a.bis >= datum) || null;
}

export const ANTWORT = { zu: 'Zugesagt', ab: 'Abgesagt', unsicher: 'Unsicher' };
export const rueckmeldung = (termin, s) => liste('tz_rueckmeldung', { termin_id: termin.id, spieler_id: s.id })[0] || null;
const absageText = (r) => (r.grund ? ABWESENHEIT[r.grund] || r.grund : 'Abgesagt') + (r.kommentar ? ` – ${r.kommentar}` : '');

// Reihenfolge: Eintrag des Trainers > Abwesenheit > Zu-/Absage > Grundannahme "dabei".
// "antwort" sagt zusätzlich, ob zu-/abgesagt wurde (null = noch keine Rückmeldung).
export function status(termin, s) {
  const r = rueckmeldung(termin, s);
  const antwort = r ? r.antwort : null;
  const t = liste('tz_teilnahme', { termin_id: termin.id, spieler_id: s.id })[0];
  const a = abwesenheitAm(s.id, termin.datum);
  if (t) return { status: t.status, grund: t.status === 'weg' ? (a ? ABWESENHEIT[a.art] : r?.antwort === 'ab' ? absageText(r) : 'abgemeldet') : '', manuell: true, antwort: a ? 'ab' : antwort };
  if (a) return { status: 'weg', grund: ABWESENHEIT[a.art] + (a.text ? ` – ${a.text}` : ''), manuell: false, antwort: 'ab' }; // Abwesenheit gilt als Absage
  if (r?.antwort === 'ab') return { status: 'weg', grund: absageText(r), manuell: false, antwort };
  return { status: 'da', grund: r?.antwort === 'unsicher' ? 'unsicher' + (r.kommentar ? ` – ${r.kommentar}` : '') : '', manuell: false, antwort };
}

// Stand der Rückmeldungen für einen Termin (wie bei SpielerPlus: zu / ab / unsicher / keine Antwort)
export function rueckmeldeStand(termin, teamId) {
  const z = { zu: [], ab: [], unsicher: [], offen: [] };
  kader(teamId).forEach((s) => { const st = status(termin, s); z[st.antwort || 'offen'].push(s); });
  return z;
}

// Absagefrist: so viele Stunden vor Beginn sind Zu-/Absagen durch Eltern/Spieler gesperrt
export function fristVorbei(termin, team) {
  const [j, m, t] = termin.datum.split('-').map(Number);
  const [h, mi] = String(termin.beginn || '00:00').split(':').map(Number);
  const beginn = new Date(j, m - 1, t, h, mi);
  return Date.now() > beginn.getTime() - (Number(team?.absagefrist) || 0) * 3600e3;
}

// Spielerlaubnis: Passfoto (nicht älter als 6 Monate) + Zugehörigkeit mit der Geschäftsstelle geklärt
export function erlaubnis(s) {
  const e = liste('tz_spielerlaubnis', { spieler_id: s.id })[0] || {};
  const f = liste('tz_passfoto', { spieler_id: s.id })[0];
  let foto = 'fehlt'; let gueltigBis = null;
  if (f) {
    const d = new Date(f.datum + 'T12:00'); d.setMonth(d.getMonth() + 6);
    gueltigBis = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    foto = gueltigBis < heute() ? 'alt' : 'ok';
  }
  return { foto, fotoDatum: f?.datum || null, gueltigBis, geklaert: Boolean(e.geklaert), geklaertAm: e.geklaert_am || null, passnummer: e.passnummer || '', notiz: e.notiz || '', ok: foto === 'ok' && Boolean(e.geklaert) };
}
export const FOTO = { ok: 'Foto aktuell', alt: 'Foto älter als 6 Monate', fehlt: 'Foto fehlt' };

// Beteiligung je Spieler über vergangene, nicht abgesagte Trainings im Zeitraum
export function beteiligung(teamId, von, bis = heute()) {
  const trainings = termine(teamId, 'training').filter((t) => !t.abgesagt && t.datum >= von && t.datum <= bis && t.datum <= heute());
  return kader(teamId).map((s) => {
    const z = { da: 0, individuell: 0, weg: 0 };
    trainings.forEach((t) => { z[status(t, s).status]++; });
    const gesamt = trainings.length;
    return { spieler: s, ...z, gesamt, quote: gesamt ? Math.round(((z.da + z.individuell) / gesamt) * 100) : null };
  });
}

// Kassenstand: Einnahmen + bezahlte Beiträge/Strafen − Ausgaben
export function kassenstand(teamId) {
  let stand = 0; let offen = 0;
  for (const k of liste('tz_kasse', { mannschaft_id: teamId })) {
    const b = Number(k.betrag) || 0;
    if (k.art === 'ausgabe') stand -= b;
    else if (k.art === 'einnahme' || k.bezahlt) stand += b;
    else offen += b;
  }
  return { stand, offen };
}

export const POSITIONEN = ['TW', 'IV', 'LV', 'RV', 'AB', 'DM', 'ZM', 'OM', 'LA', 'RA', 'ST', 'FS'];
