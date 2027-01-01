// Trainingsregeln und Datumshilfen – an einer Stelle, für Kinder- und Trainer-Ansicht.

const pad = (n) => String(n).padStart(2, '0');

export function isoDatum(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ausIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function plusTage(iso, n) {
  const d = ausIso(iso);
  d.setDate(d.getDate() + n);
  return isoDatum(d);
}

// Montag der Woche als ISO-Datum
export function wocheVon(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return isoDatum(x);
}

export function inWoche(datumIso, wocheIso) {
  return datumIso >= wocheIso && datumIso < plusTage(wocheIso, 7);
}

export function kw(wocheIso) {
  const d = ausIso(wocheIso);
  d.setDate(d.getDate() + 3); // Donnerstag bestimmt die KW
  const jan4 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getDay() + 6) % 7)) / 7);
}

export function wochenText(wocheIso) {
  const f = (iso) => ausIso(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  return `KW ${kw(wocheIso)} · ${f(wocheIso)}–${f(plusTage(wocheIso, 6))}`;
}

// Pro verpasstem Mannschaftstraining: 2 zusätzliche Heimeinheiten.
export const EXTRA_PRO_FEHLTRAINING = 2;

/**
 * Berechnet Soll und Ist einer Woche.
 * basis: Pflicht-Übungen (IDs), verpasst: Anzahl verpasster Trainings,
 * erledigt: Liste der in dieser Woche erledigten Übungs-IDs (Duplikate egal).
 * Extra-Einheiten: jede erledigte Übung, die keine Pflicht-Übung ist.
 */
// sonstige: vom Trainer anerkannte „andere Übungen“ (Anzahl Aufgaben) – füllen erst Pflicht, dann Extra
export function berechneWoche({ basis, verpasst, erledigt, sonstige = 0 }) {
  const set = new Set(erledigt);
  const basisApp = basis.filter((id) => set.has(id)).length;
  const fuellen = Math.min(sonstige, basis.length - basisApp);
  const basisIst = basisApp + fuellen;
  const extraSoll = verpasst * EXTRA_PRO_FEHLTRAINING;
  const extraErledigt = [...set].filter((id) => !basis.includes(id)).length + (sonstige - fuellen);
  const extraIst = Math.min(extraErledigt, extraSoll);
  const soll = basis.length + extraSoll;
  const ist = basisIst + extraIst;
  return { basisSoll: basis.length, basisIst, extraSoll, extraIst, soll, ist, fertig: soll > 0 && ist >= soll };
}

// Automatischer Wochenplan: wechselt nach Kalenderwoche durch die Pläne in uebungen.json
export function standardPlan(daten, wocheIso) {
  const liste = daten.standardWochen && daten.standardWochen.length ? daten.standardWochen : [daten.standardWoche];
  const i = kw(wocheIso) % liste.length;
  return { ...liste[i], nummer: i + 1, anzahl: liste.length };
}

/**
 * Wochenpunkte eines Kindes (einfaches Modell):
 * Training vor Ort = 20 %, jede Pflicht-Aufgabe = 80 % / Anzahl Pflicht-Aufgaben (bei 4 Aufgaben je 20 %).
 * Gibt es in der Woche kein eingetragenes Training, zählen nur die Aufgaben (dann je 25 %).
 */
export function wochenPunkte({ basis, erledigt, trainingsDa, trainingsGesamt, sonstige = 0 }) {
  const set = new Set(erledigt);
  const aufgaben = Math.min(basis.filter((id) => set.has(id)).length + sonstige, basis.length);
  const anteilAufgaben = basis.length ? aufgaben / basis.length : 0;
  const prozent = trainingsGesamt
    ? Math.round(20 * (trainingsDa / trainingsGesamt) + 80 * anteilAufgaben)
    : Math.round(100 * anteilAufgaben);
  return { aufgaben, aufgabenGesamt: basis.length, trainingsDa, trainingsGesamt, prozent };
}

/**
 * Auswertung pro Kind für eine Woche plus Schnitt der letzten abgeschlossenen Wochen.
 * erledigungen: [{kind_id, uebung_id, datum}], trainings: [{datum, anwesenheit:[{kind_id, anwesend}]}]
 * Wochen vor der ersten Aktivität eines Kindes zählen nicht mit (später angelegte Kinder).
 */
// sonstige: anerkannte andere Übungen [{kind_id, datum, aufgaben}]
export function sonstigeInWoche(liste, kindId, w) {
  return liste.filter((s) => s.kind_id === kindId && s.status === 'anerkannt' && inWoche(s.datum, w)).reduce((a, s) => a + s.aufgaben, 0);
}

export function auswertung({ kinder, erledigungen, trainings, woche, schnittWochen, planFuer, sonstige = [] }) {
  const montag = (iso) => wocheVon(ausIso(iso));
  return kinder.map((k) => {
    const meine = erledigungen.filter((e) => e.kind_id === k.id);
    const anw = trainings.flatMap((t) => t.anwesenheit.filter((a) => a.kind_id === k.id).map((a) => ({ datum: t.datum, da: a.anwesend })));
    const ersteAktiv = [...meine.map((e) => montag(e.datum)), ...anw.map((a) => montag(a.datum)), ...sonstige.filter((x) => x.kind_id === k.id).map((x) => montag(x.datum))].sort()[0] || null;
    const punkte = (w) => {
      const tr = anw.filter((a) => inWoche(a.datum, w));
      return wochenPunkte({ basis: planFuer(w).basis, erledigt: meine.filter((e) => inWoche(e.datum, w)).map((e) => e.uebung_id), trainingsDa: tr.filter((a) => a.da).length, trainingsGesamt: tr.length, sonstige: sonstigeInWoche(sonstige, k.id, w) });
    };
    const diese = punkte(woche);
    const gezaehlt = ersteAktiv ? schnittWochen.filter((w) => w >= ersteAktiv) : [];
    const schnitt = gezaehlt.length ? Math.round(gezaehlt.map((w) => punkte(w).prozent).reduce((a, b) => a + b, 0) / gezaehlt.length) : null;
    return { id: k.id, name: k.name, ...diese, schnitt, schnittWochen: gezaehlt.length };
  });
}
