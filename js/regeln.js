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
export function berechneWoche({ basis, verpasst, erledigt }) {
  const set = new Set(erledigt);
  const basisIst = basis.filter((id) => set.has(id)).length;
  const extraSoll = verpasst * EXTRA_PRO_FEHLTRAINING;
  const extraErledigt = [...set].filter((id) => !basis.includes(id)).length;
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
 * Auswertung pro Kind über mehrere abgeschlossene Wochen.
 * wochen: Liste von Montagen (ISO); planFuer(woche) -> {basis:[...]}.
 * erledigungen: [{kind_id, uebung_id, datum}], trainings: [{id, datum, anwesenheit:[{kind_id, anwesend}]}]
 * Gewertet wird ab der ersten Aktivität eines Kindes (Abhaken oder Training), damit
 * später angelegte Kinder nicht für Wochen davor schlechter dastehen.
 */
export function auswertung({ kinder, erledigungen, trainings, wochen, planFuer }) {
  const woche = (iso) => wocheVon(ausIso(iso));
  return kinder.map((k) => {
    const meine = erledigungen.filter((e) => e.kind_id === k.id);
    const anw = trainings.flatMap((t) => t.anwesenheit.filter((a) => a.kind_id === k.id).map((a) => ({ datum: t.datum, da: a.anwesend })));
    const ersteAktiv = [...meine.map((e) => woche(e.datum)), ...anw.map((a) => woche(a.datum))].sort()[0] || null;
    const gezaehlt = ersteAktiv ? wochen.filter((w) => w >= ersteAktiv) : []; // ohne Aktivität: noch keine Wertung
    let ist = 0, soll = 0, zielWochen = 0;
    for (const w of gezaehlt) {
      const verpasst = anw.filter((a) => !a.da && inWoche(a.datum, w)).length;
      const r = berechneWoche({ basis: planFuer(w).basis, verpasst, erledigt: meine.filter((e) => inWoche(e.datum, w)).map((e) => e.uebung_id) });
      ist += r.ist; soll += r.soll; if (r.fertig) zielWochen++;
    }
    const imZeitraum = anw.filter((a) => wochen.some((w) => inWoche(a.datum, w)));
    const da = imZeitraum.filter((a) => a.da).length;
    const trainingsAnzahl = imZeitraum.length;
    const heimProzent = soll ? Math.round((ist / soll) * 100) : null;
    const trainingProzent = trainingsAnzahl ? Math.round((da / trainingsAnzahl) * 100) : null;
    const teile = [heimProzent, trainingProzent].filter((x) => x !== null);
    const gesamt = teile.length ? Math.round(teile.reduce((a, b) => a + b, 0) / teile.length) : null;
    return { id: k.id, name: k.name, da, trainings: trainingsAnzahl, trainingProzent, ist, soll, heimProzent, zielWochen, wochen: gezaehlt.length, gesamt, aktiv: Boolean(ersteAktiv) };
  });
}
