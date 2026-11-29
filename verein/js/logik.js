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

// Grundannahme: wer nichts einträgt, ist dabei. Eintrag des Trainers geht vor, dann Abwesenheit.
export function status(termin, s) {
  const t = liste('tz_teilnahme', { termin_id: termin.id, spieler_id: s.id })[0];
  if (t) return { status: t.status, grund: t.status === 'weg' ? (abwesenheitAm(s.id, termin.datum) ? ABWESENHEIT[abwesenheitAm(s.id, termin.datum).art] : 'abgemeldet') : '', manuell: true };
  const a = abwesenheitAm(s.id, termin.datum);
  if (a) return { status: 'weg', grund: ABWESENHEIT[a.art] + (a.text ? ` – ${a.text}` : ''), manuell: false };
  return { status: 'da', grund: '', manuell: false };
}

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
