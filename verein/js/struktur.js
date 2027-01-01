// SV Soltau – Teamzentrale: Aufbau der App an EINER Stelle.
// Bereiche → Unterseiten → wer sie sehen darf. Navigation, Reiter und Rechte-Filter entstehen daraus.
// Rollen: chef = Cheftrainer, co = Co-Trainer/Betreuer, leitung = Sportliche Leitung (vereinsweit),
//         kasse = Kassenwart, spieler = Spieler/Eltern. "admin" (Vereinsadmin) zählt wie leitung.

export const ROLLEN = {
  chef: 'Cheftrainer',
  co: 'Co-Trainer / Betreuer',
  leitung: 'Sportliche Leitung',
  kasse: 'Kassenwart',
  spieler: 'Spieler / Eltern',
};

const TRAINERTEAM = ['chef', 'co', 'leitung'];
const ALLE = ['chef', 'co', 'leitung', 'kasse', 'spieler'];

export const BEREICHE = [
  {
    id: 'uebersicht', titel: 'Übersicht', icon: 'haus', rollen: ALLE, unten: true,
    text: 'Nächstes Training, nächstes Spiel, Kalender und offene Aufgaben auf einen Blick.',
    seiten: [{ id: 'start', titel: 'Start' }],
  },
  {
    id: 'training', titel: 'Training', icon: 'pfeife', rollen: ALLE, unten: true,
    text: 'Trainingswoche planen, Einheiten aus Übungen zusammenstellen, Anwesenheit nebenbei erfassen.',
    seiten: [
      { id: 'kalender', titel: 'Kalender' },
      { id: 'einheit', titel: 'Einheit' },
      { id: 'uebungen', titel: 'Übungen', rollen: TRAINERTEAM },
      { id: 'analyse', titel: 'Analyse', rollen: TRAINERTEAM },
      { id: 'belastung', titel: 'Belastung', rollen: TRAINERTEAM },
      { id: 'plaetze', titel: 'Plätze & Belegung', rollen: TRAINERTEAM },
    ],
  },
  {
    id: 'spiele', titel: 'Spiele', icon: 'ball', rollen: ALLE, unten: true,
    text: 'Spielplan, Spielvorbereitung mit Freigabe, Aufstellung und Spielbericht.',
    seiten: [
      { id: 'spielplan', titel: 'Spielplan' },
      { id: 'vorbereitung', titel: 'Spielvorbereitung' },
      { id: 'aufstellung', titel: 'Aufstellung', rollen: TRAINERTEAM },
      { id: 'bericht', titel: 'Spielbericht', rollen: TRAINERTEAM },
      { id: 'statistik', titel: 'Statistik', rollen: TRAINERTEAM },
    ],
  },
  {
    id: 'spieler', titel: 'Spieler', icon: 'personen', rollen: TRAINERTEAM, unten: true,
    text: 'Kader mit Spielerprofilen, Spielerlaubnis (Passfoto, Geschäftsstelle), Bewertungen und Gesprächen.',
    seiten: [
      { id: 'kader', titel: 'Kader' },
      { id: 'spielerlaubnis', titel: 'Spielerlaubnis' },
      { id: 'neuanmeldung', titel: 'Neuanmeldung' },
      { id: 'ziele', titel: 'Entwicklungsziele' },
      { id: 'bewertung', titel: 'Bewertungen' },
      { id: 'gespraeche', titel: 'Gespräche' },
    ],
  },
  {
    id: 'team', titel: 'Teammanagement', icon: 'klemmbrett', rollen: ALLE, unten: 'kasse',
    text: 'Mitteilungen, Abwesenheiten, Fahrgemeinschaften, Aufgaben, Dokumente, Materialdienst und Kasse.',
    seiten: [
      { id: 'mitteilungen', titel: 'Mitteilungen' },
      { id: 'abwesenheiten', titel: 'Abwesenheiten', rollen: ['chef', 'co', 'leitung', 'spieler'] },
      { id: 'fahrgemeinschaften', titel: 'Fahrgemeinschaften', rollen: ['chef', 'co', 'leitung', 'spieler'] },
      { id: 'aufgaben', titel: 'Aufgaben', rollen: TRAINERTEAM },
      { id: 'dokumente', titel: 'Dokumente', rollen: ['chef', 'co', 'leitung', 'spieler'] },
      { id: 'material', titel: 'Materialdienst', rollen: ['chef', 'co', 'leitung', 'spieler'] },
      { id: 'kasse', titel: 'Mannschaftskasse' },
      { id: 'standards', titel: 'Standards', rollen: TRAINERTEAM, geplant: ['Ecken, Freistöße und Einwürfe als Skizze mit Laufwegen', 'Für Spieler freigeben'] },
    ],
  },
  {
    id: 'scouting', titel: 'Scouting', icon: 'lupe', rollen: TRAINERTEAM,
    text: 'Beobachtungsliste für Spieler außerhalb des Kaders und Berichte über Gegner.',
    seiten: [
      { id: 'watchlist', titel: 'Beobachtungsliste' },
      { id: 'berichte', titel: 'Gegnerberichte' },
    ],
  },
  {
    id: 'verein', titel: 'Verein', icon: 'wappen', rollen: ['leitung', 'chef', 'co'],
    text: 'Vereinsebene über allen Mannschaften: Teams, Trainerteam, Benutzer und Rollen.',
    seiten: [
      { id: 'mannschaften', titel: 'Mannschaften' },
      { id: 'trainerteam', titel: 'Trainerteam & Zugänge' },
      { id: 'benutzer', titel: 'Benutzer & Rollen', rollen: ['leitung'] },
      { id: 'datenschutz', titel: 'Datenschutzanfragen', rollen: ['leitung'] },
      { id: 'einstellungen', titel: 'Einstellungen', rollen: ['leitung', 'chef'] },
    ],
  },
  {
    id: 'profil', titel: 'Profil', icon: 'person', rollen: ALLE,
    text: 'Eigene Daten, eigene Abwesenheiten, Unterlagen und Abmelden.',
    seiten: [
      { id: 'konto', titel: 'Mein Konto' },
      { id: 'mein-kind', titel: 'Passfoto & Spielerlaubnis', rollen: ['spieler'] },
      { id: 'meine-abwesenheiten', titel: 'Abwesenheiten', rollen: ['spieler'] },
      { id: 'benachrichtigungen', titel: 'Benachrichtigungen' },
      { id: 'kalender', titel: 'Kalender-Abo' },
      { id: 'datenschutz', titel: 'Datenschutz' },
      { id: 'dateien', titel: 'Unterlagen' },
    ],
  },
];

const r = (rolle) => (rolle === 'admin' ? 'leitung' : rolle);
export const sichtbar = (eintrag, rolle) => !eintrag.rollen || eintrag.rollen.includes(r(rolle));
export const bereich = (id) => BEREICHE.find((b) => b.id === id);
// In der unteren Leiste: Bereiche mit unten: true, oder unten: '<rolle>' nur für diese Rolle
export const unten = (b, rolle) => b.unten === true || b.unten === r(rolle);
