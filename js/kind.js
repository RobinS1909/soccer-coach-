// Daten für die Kinder-Ansicht.
// Ohne Supabase: alles bleibt auf dem Gerät. Mit Supabase: Anmeldung per Zugangscode.
import { online, rpc, ApiFehler } from './api.js';
import { lesen, schreiben } from './speicher.js';
import { isoDatum, wocheVon, inWoche } from './regeln.js';

const LOKAL = 'sc_lokal_historie'; // [{uebung_id, datum}]
const CODE = 'sc_kind_code'; // aktuell ausgewähltes Kind
const LISTE = 'sc_kinder_geraet'; // alle Kinder auf diesem Gerät: [{code, name}]
const WARTESCHLANGE = 'sc_kind_offen'; // offline abgehakt, noch nicht gesendet (enthält den Code)
// Pro Kind getrennt gespeichert:
const cacheKey = (code) => `sc_kind_cache_${code}`;
const erfolgeKey = (code) => `sc_erfolge_${code || 'geraet'}`;

export const kindCode = () => lesen(CODE, null);

// Nur ein unbekannter Code ist ein „echter“ Fehler. Server-Störungen (5xx) oder fehlendes Internet
// dürfen niemals dazu führen, dass ein Kind abgemeldet wird oder Häkchen verloren gehen.
export const istCodeFehler = (e) => e?.status === 400 && /Code unbekannt/i.test(e.message || '');
const spaeterNochmal = (e) => !e?.status || e.status >= 500 || e.status === 408 || e.status === 429;

// Umstellung von älteren Versionen (nur ein Kind pro Gerät)
(function umstellen() {
  const code = lesen(CODE, null);
  if (!code || lesen(LISTE, null)) return;
  const alt = lesen('sc_kind_cache', null);
  schreiben(LISTE, [{ code, name: alt?.name || 'Kind' }]);
  if (alt) schreiben(cacheKey(code), alt);
  const altErfolge = lesen('sc_erfolge', null);
  if (altErfolge) schreiben(erfolgeKey(code), altErfolge);
  schreiben('sc_kind_cache', null);
  schreiben('sc_erfolge', null);
})();

export const kinderAufGeraet = () => lesen(LISTE, []);

export function erfolge() {
  return lesen(erfolgeKey(kindCode()), { wocheFertig: false, quizPerfekt: false, bekannt: [] });
}
export function erfolgeSpeichern(e) {
  schreiben(erfolgeKey(kindCode()), e);
}

function merken(code, name) {
  const liste = kinderAufGeraet().filter((k) => k.code !== code);
  schreiben(LISTE, [...liste, { code, name: name || 'Kind' }].sort((a, b) => a.name.localeCompare(b.name, 'de')));
}

export async function anmelden(code) {
  const sauber = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (sauber.length < 4) throw new ApiFehler('Der Code ist zu kurz.');
  const daten = await rpc('kind_daten', { p_code: sauber, p_woche: wocheVon() });
  schreiben(CODE, sauber);
  schreiben(cacheKey(sauber), daten);
  merken(sauber, daten.name);
  return daten;
}

// Zu einem anderen Kind auf diesem Gerät wechseln
export function wechseln(code) {
  if (kinderAufGeraet().some((k) => k.code === code)) schreiben(CODE, code);
}

// Ein Kind von diesem Gerät entfernen (Standard: das aktuelle)
export function abmelden(code = kindCode()) {
  if (!code) return;
  schreiben(LISTE, kinderAufGeraet().filter((k) => k.code !== code));
  schreiben(cacheKey(code), null);
  schreiben(erfolgeKey(code), null);
  schreiben(WARTESCHLANGE, lesen(WARTESCHLANGE, []).filter((a) => a.args.p_code !== code));
  if (kindCode() === code) schreiben(CODE, kinderAufGeraet()[0]?.code || null);
}

async function sendeWarteschlange() {
  const offen = lesen(WARTESCHLANGE, []);
  if (!offen.length) return;
  const rest = [];
  for (const a of offen) {
    try {
      await rpc(a.typ === 'weg' ? 'kind_zuruecknehmen' : 'kind_abhaken', a.args);
    } catch (e) {
      if (spaeterNochmal(e)) rest.push(a); // bei fehlender Verbindung oder Server-Störung später erneut
    }
  }
  schreiben(WARTESCHLANGE, rest);
}

/**
 * Liefert {name, basis, zusatz, verpasst, historie, offline, planVomTrainer}
 * standardWoche: Fallback-Plan aus uebungen.json
 */
export async function ladeWoche(woche, standardWoche) {
  if (!online || !kindCode()) {
    return { name: null, basis: standardWoche.basis, zusatz: standardWoche.zusatz, verpasst: 0, historie: lesen(LOKAL, []), sonstige: [], offline: false, planVomTrainer: false };
  }
  let daten;
  let offline = false;
  try {
    await sendeWarteschlange();
    daten = await rpc('kind_daten', { p_code: kindCode(), p_woche: woche });
    schreiben(cacheKey(kindCode()), daten);
    merken(kindCode(), daten.name);
  } catch (e) {
    if (istCodeFehler(e)) {
      // Code ungültig (z. B. Kind gelöscht oder neuer Code)
      abmelden();
      throw e;
    }
    daten = lesen(cacheKey(kindCode()), null);
    offline = true;
    if (!daten) throw e;
  }
  // offline abgehakte Einheiten schon anzeigen
  let historie = daten.historie || [];
  for (const a of lesen(WARTESCHLANGE, []).filter((x) => x.args.p_code === kindCode())) {
    if (a.typ === 'weg') historie = historie.filter((h) => !(h.uebung_id === a.args.p_uebung && inWoche(h.datum, a.args.p_woche)));
    else historie = [...historie, { uebung_id: a.args.p_uebung, datum: a.args.p_datum }];
  }
  const plan = daten.plan || [];
  const planVomTrainer = plan.length > 0;
  return {
    name: daten.name,
    basis: planVomTrainer ? plan.filter((p) => p.art === 'basis').map((p) => p.uebung_id) : standardWoche.basis,
    zusatz: planVomTrainer ? plan.filter((p) => p.art === 'zusatz').map((p) => p.uebung_id) : standardWoche.zusatz,
    verpasst: daten.verpasst || 0,
    historie,
    sonstige: daten.sonstige || [],
    antrag: daten.antrag || null,
    offline,
    planVomTrainer,
  };
}

export async function abhaken(uebungId) {
  const datum = isoDatum();
  if (!online || !kindCode()) {
    const h = lesen(LOKAL, []);
    if (!h.some((e) => e.uebung_id === uebungId && inWoche(e.datum, wocheVon()))) h.push({ uebung_id: uebungId, datum });
    schreiben(LOKAL, h);
    return;
  }
  const args = { p_code: kindCode(), p_uebung: uebungId, p_datum: datum };
  try {
    await rpc('kind_abhaken', args);
  } catch (e) {
    if (!spaeterNochmal(e)) throw e;
    schreiben(WARTESCHLANGE, [...lesen(WARTESCHLANGE, []), { typ: 'neu', args }]);
  }
}

export async function zuruecknehmen(uebungId) {
  const woche = wocheVon();
  if (!online || !kindCode()) {
    schreiben(LOKAL, lesen(LOKAL, []).filter((e) => !(e.uebung_id === uebungId && inWoche(e.datum, woche))));
    return;
  }
  const args = { p_code: kindCode(), p_uebung: uebungId, p_woche: woche };
  try {
    await rpc('kind_zuruecknehmen', args);
  } catch (e) {
    if (!spaeterNochmal(e)) throw e;
    schreiben(WARTESCHLANGE, [...lesen(WARTESCHLANGE, []), { typ: 'weg', args }]);
  }
}

export function lokaleDatenLoeschen() {
  [LOKAL, erfolgeKey(null)].forEach((k) => schreiben(k, null));
}

// Team-Fortschritt der Woche (nur Summen aller Kinder, keine Namen). null = nicht verfügbar.
export async function teamFortschritt(woche, basis) {
  if (!online || !kindCode() || !basis.length) return null;
  try {
    return await rpc('team_fortschritt', { p_code: kindCode(), p_woche: woche, p_basis: basis });
  } catch {
    return null;
  }
}

// „Andere Übungen“ ohne App – Eltern tragen ein, Trainer erkennt an (nur online)
export async function sonstigeEintragen({ datum, minuten, text }) {
  return rpc('kind_sonstige_eintragen', { p_code: kindCode(), p_datum: datum, p_minuten: minuten, p_text: text });
}
export async function sonstigeLoeschen(id) {
  return rpc('kind_sonstige_loeschen', { p_code: kindCode(), p_id: id });
}

// Anträge (Vereinseintritt + Spielerpass) – Eltern füllen aus, Trainer prüft und verschickt
export const antragLaden = () => rpc('kind_antrag', { p_code: kindCode() });
export const antragSenden = (daten, unterschrift) => rpc('kind_antrag_senden', { p_code: kindCode(), p_daten: daten, p_unterschrift: unterschrift });
export const antragZurueckziehen = () => rpc('kind_antrag_zurueckziehen', { p_code: kindCode() });
