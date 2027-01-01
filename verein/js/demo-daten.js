// Beispieldaten für den Demo-Modus: 30 Mannschaften von der U6 bis zu den Herren.
// Alle Namen sind erfunden. Wird nur benutzt, solange in verein/config.js ONLINE = false ist.
import { isoDatum, plusTage, montag } from './zeit.js';

export const VEREIN = { name: 'SV Soltau', voll: 'SV Soltau von 1912 e.V.' };

export const MANNSCHAFTEN_VORLAGE = [
  ['U6 Bambini', 'U6', 3], ['U7-1', 'U7', 3], ['U7-2', 'U7', 3], ['U8-1', 'U8', 5], ['U8-2', 'U8', 5],
  ['U9-1', 'U9', 5], ['U9-2', 'U9', 5], ['U10-1', 'U10', 7], ['U10-2', 'U10', 7], ['U11-1', 'U11', 7],
  ['U11-2', 'U11', 7], ['U12-1', 'U12', 9], ['U12-2', 'U12', 9], ['U13-1', 'U13', 9], ['U13-2', 'U13', 9],
  ['U14', 'U14', 11], ['U15', 'U15', 11], ['U16', 'U16', 11], ['U17', 'U17', 11], ['U18', 'U18', 11],
  ['U19', 'U19', 11], ['U11 Juniorinnen', 'U11', 7], ['U13 Juniorinnen', 'U13', 9], ['U15 Juniorinnen', 'U15', 11],
  ['U17 Juniorinnen', 'U17', 11], ['Frauen', 'Frauen', 11], ['Herren I', 'Herren', 11], ['Herren II', 'Herren', 11],
  ['Herren III', 'Herren', 11], ['Alte Herren', 'Ü32', 11],
];

const JUNGS = ['Ben', 'Luca', 'Noah', 'Finn', 'Paul', 'Elias', 'Emil', 'Leon', 'Jonas', 'Mats', 'Theo', 'Anton', 'Felix', 'Henry', 'Jakob', 'Karl', 'Liam', 'Moritz', 'Oskar', 'Max', 'Tim', 'Jan', 'Lasse', 'Mika'];
const MAEDCHEN = ['Emma', 'Mia', 'Lina', 'Lea', 'Ida', 'Clara', 'Lotta', 'Marie', 'Ella', 'Frieda', 'Greta', 'Hanna', 'Jule', 'Lena', 'Nele', 'Paula', 'Romy', 'Sophie'];
const NACHNAMEN = ['Meyer', 'Müller', 'Schulz', 'Behrens', 'Bostelmann', 'Cohrs', 'Dittmer', 'Ehlers', 'Fricke', 'Gerdes', 'Hinrichs', 'Kruse', 'Lüdemann', 'Niebuhr', 'Peters', 'Rabe', 'Schröder', 'Tödter', 'Voigt', 'Wiechern'];
const GEGNER = ['TuS Bispingen', 'MTV Wietzendorf', 'SV Munster', 'TV Jahn Schneverdingen', 'SC Wietzenbruch', 'VfL Westercelle', 'TSV Bergen', 'SV Walsrode', 'MTV Soltau II', 'TSV Dorfmark'];
const POS = { 3: ['FS'], 5: ['TW', 'AB', 'AB', 'ST', 'ST'], 7: ['TW', 'IV', 'LV', 'RV', 'ZM', 'ZM', 'ST'], 9: ['TW', 'IV', 'IV', 'LV', 'RV', 'ZM', 'ZM', 'LA', 'ST'], 11: ['TW', 'IV', 'IV', 'LV', 'RV', 'DM', 'ZM', 'ZM', 'LA', 'RA', 'ST'] };

// Platzhalter-Passfoto (Silhouette mit Initiale) – nur für die Demo
export function platzhalterFoto(vorname) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150"><rect width="120" height="150" fill="#e6e6e6"/><circle cx="60" cy="58" r="28" fill="#9a9a9a"/><path d="M14 150c4-34 22-50 46-50s42 16 46 50z" fill="#9a9a9a"/><text x="60" y="68" font-family="sans-serif" font-size="30" font-weight="700" text-anchor="middle" fill="#fff">${vorname[0]}</text></svg>`;
  return 'data:image/svg+xml;base64,' + btoa(svg);
}

// Fester Zufall, damit die Demo bei jedem Start gleich aussieht
function zufall(start) { let s = start; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function demoDaten() {
  const r = zufall(1912);
  const id = () => 'd' + Math.floor(r() * 1e12).toString(36) + Math.floor(r() * 1e12).toString(36);
  const wahl = (a) => a[Math.floor(r() * a.length)];
  const heute = isoDatum();
  const d = {
    tz_mannschaft: [], tz_platz: [], tz_spieler: [], tz_kontakt: [], tz_termin: [], tz_teilnahme: [], tz_abwesenheit: [],
    tz_uebung: [], tz_bewertung: [], tz_gespraech: [], tz_kasse: [], tz_dienst: [], tz_scout: [], tz_mitglied: [], tz_einladung: [],
    tz_spielerlaubnis: [], tz_passfoto: [], tz_rueckmeldung: [], tz_anmeldung: [],
    tz_dokument: [], tz_ziel: [], tz_aufgabe: [], tz_nachricht: [], tz_gelesen: [], tz_fahrt: [], tz_mitfahrt: [], tz_anfrage: [],
  };
  const plaetze = ['Hauptplatz Rasen', 'Kunstrasen', 'Nebenplatz', 'Halle Schulzentrum'];
  plaetze.forEach((name) => d.tz_platz.push({ id: id(), name }));

  MANNSCHAFTEN_VORLAGE.forEach(([name, ak, form], i) => {
    const m = { id: id(), name, altersklasse: ak, spielform: form, liga: ak.startsWith('U') ? 'Kreisliga Heidekreis' : i === 26 ? 'Bezirksliga' : 'Kreisliga', sortierung: i + 1, absagefrist: ak.startsWith('U') ? 3 : 24 };
    d.tz_mannschaft.push(m);
    const maedchen = name.includes('Juniorinnen') || name === 'Frauen';
    const anzahl = Math.max(8, form + 4 + Math.floor(r() * 5));
    const jahrgang = ak.startsWith('U') ? 2026 - Number(ak.slice(1)) + 1 : null;
    const pos = POS[form];
    const genutzt = new Set();
    for (let k = 0; k < anzahl; k++) {
      let vor; do { vor = wahl(maedchen ? MAEDCHEN : JUNGS); } while (genutzt.has(vor) && genutzt.size < 18); genutzt.add(vor);
      const s = { id: id(), mannschaft_id: m.id, vorname: vor, nachname: wahl(NACHNAMEN), nr: k + 1, positionen: [pos[k % pos.length]], jahrgang: jahrgang ?? 1985 + Math.floor(r() * 18), status: 'aktiv', seit: null, bis: null };
      d.tz_spieler.push(s);
      d.tz_kontakt.push({ spieler_id: s.id, mannschaft_id: m.id, eltern: jahrgang ? `Familie ${s.nachname}` : '', telefon: '0171 ' + Math.floor(1e6 + r() * 8e6), email: '', notiz: '' });
    }
    const kader = d.tz_spieler.filter((s) => s.mannschaft_id === m.id);

    // Trainingsserie: zwei Tage pro Woche, 8 Wochen zurück bis 8 Wochen voraus
    const tage = i < 8 ? [2, 4] : i < 21 ? [1, 3] : [2, 4];
    const beginn = i < 11 ? '16:30' : i < 21 ? '17:30' : '19:00';
    const ende = i < 11 ? '18:00' : i < 21 ? '19:00' : '20:30';
    const ort = plaetze[i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 0];
    const serie = id();
    const start = plusTage(montag(heute), -56);
    for (let w = 0; w < 17; w++) {
      for (const t of tage) {
        const datum = plusTage(start, w * 7 + t - 1);
        const termin = { id: id(), mannschaft_id: m.id, art: 'training', datum, beginn, ende, ort, titel: 'Training', serie, gegner: '', heim: true, wettbewerb: '', treffpunkt: null, tore_wir: null, tore_gegner: null, freigabe: 'treffpunkt', ablauf: [], aufstellung: {}, notiz: '', abgesagt: false, intensitaet: 4 + Math.floor(r() * 4) };
        d.tz_termin.push(termin);
        if (datum < heute) {
          for (const s of kader) {
            const x = r();
            if (x < 0.1) d.tz_teilnahme.push({ termin_id: termin.id, spieler_id: s.id, mannschaft_id: m.id, status: 'weg' });
            else if (x < 0.14) d.tz_teilnahme.push({ termin_id: termin.id, spieler_id: s.id, mannschaft_id: m.id, status: 'individuell' });
          }
        }
      }
      // Spiel am Samstag (Herren sonntags)
      if (w % 1 === 0 && w !== 9) {
        const sonntag = ak === 'Herren' || ak === 'Frauen' || ak === 'Ü32';
        const datum = plusTage(start, w * 7 + (sonntag ? 6 : 5));
        const heim = r() < 0.5;
        const anstoss = sonntag ? '15:00' : wahl(['10:00', '11:00', '13:00']);
        const vergangen = datum < heute;
        const tw = vergangen ? Math.floor(r() * 5) : null;
        // gespielte Spiele: Startelf + Torschützen, damit die Statistik etwas zeigt
        const elf = [...kader].sort(() => r() - 0.5).slice(0, form);
        const tore = {};
        for (let g = 0; g < (tw || 0); g++) { const sch = elf[1 + Math.floor(r() * (elf.length - 1))] || elf[0]; tore[sch.id] = (tore[sch.id] || 0) + 1; }
        d.tz_termin.push({
          id: id(), mannschaft_id: m.id, art: 'spiel', datum, beginn: anstoss, ende: null, ort: heim ? plaetze[0] : 'Auswärts', titel: '', serie: null,
          gegner: wahl(GEGNER), heim, wettbewerb: 'Punktspiel', treffpunkt: anstoss.replace(/^(\d\d)/, (h) => String(Number(h) - 1).padStart(2, '0')),
          tore_wir: tw, tore_gegner: vergangen ? Math.floor(r() * 4) : null, intensitaet: 8,
          freigabe: 'kader', ablauf: [], aufstellung: vergangen ? { slots: elf.map((x) => x.id), nicht: [], tore } : {}, notiz: '', abgesagt: false,
        });
      }
    }
    // Spielerlaubnis + Passfoto: die meisten erledigt, einige offen oder Foto zu alt
    kader.forEach((s, k) => {
      const x = r();
      d.tz_spielerlaubnis.push({ spieler_id: s.id, mannschaft_id: m.id, geklaert: x > 0.15, geklaert_am: x > 0.15 ? plusTage(heute, -Math.floor(r() * 120)) : null, passnummer: x > 0.15 ? String(Math.floor(1e7 + r() * 9e7)) : '', notiz: '' });
      if (k % 7 !== 3) d.tz_passfoto.push({ spieler_id: s.id, mannschaft_id: m.id, datum: plusTage(heute, -(k % 5 === 1 ? 200 + Math.floor(r() * 200) : Math.floor(r() * 150))), bild: platzhalterFoto(s.vorname) });
    });
    // Zu-/Absagen für die nächsten 14 Tage (wie bei SpielerPlus: zu, ab, unsicher oder noch keine Antwort)
    d.tz_termin.filter((t) => t.mannschaft_id === m.id && t.datum >= heute && t.datum <= plusTage(heute, 14)).forEach((t) => {
      kader.forEach((s) => {
        const x = r();
        if (x < 0.6) d.tz_rueckmeldung.push({ termin_id: t.id, spieler_id: s.id, mannschaft_id: m.id, antwort: 'zu', grund: '', kommentar: '', geaendert_am: new Date().toISOString() });
        else if (x < 0.68) d.tz_rueckmeldung.push({ termin_id: t.id, spieler_id: s.id, mannschaft_id: m.id, antwort: 'ab', grund: wahl(['krank', 'schule', 'sonstiges']), kommentar: wahl(['', 'Geburtstag Oma', 'Klassenfahrt']), geaendert_am: new Date().toISOString() });
        else if (x < 0.73) d.tz_rueckmeldung.push({ termin_id: t.id, spieler_id: s.id, mannschaft_id: m.id, antwort: 'unsicher', grund: '', kommentar: 'Entscheidet sich kurzfristig', geaendert_am: new Date().toISOString() });
      });
    });
    // Abwesenheiten
    d.tz_abwesenheit.push({ id: id(), mannschaft_id: m.id, spieler_id: kader[2].id, von: heute, bis: plusTage(heute, 6), art: 'krank', text: '' });
    d.tz_abwesenheit.push({ id: id(), mannschaft_id: m.id, spieler_id: kader[5].id, von: plusTage(heute, 2), bis: plusTage(heute, 12), art: 'urlaub', text: 'Familienurlaub' });
    // Trainerteam
    d.tz_mitglied.push({ id: id(), user_id: 'u' + i + 'a', mannschaft_id: m.id, rolle: 'chef', spieler_id: null, name: `${wahl(['Thomas', 'Sven', 'Andreas', 'Jens', 'Marco', 'Sandra', 'Katrin'])} ${wahl(NACHNAMEN)}` });
    if (r() < 0.7) d.tz_mitglied.push({ id: id(), user_id: 'u' + i + 'b', mannschaft_id: m.id, rolle: 'co', spieler_id: null, name: `${wahl(['Dirk', 'Nils', 'Björn', 'Tobias', 'Anja', 'Maren'])} ${wahl(NACHNAMEN)}` });
    // Kasse
    d.tz_kasse.push({ id: id(), mannschaft_id: m.id, spieler_id: null, datum: plusTage(heute, -40), art: 'einnahme', betrag: 150, text: 'Zuschuss Förderverein', bezahlt: true });
    d.tz_kasse.push({ id: id(), mannschaft_id: m.id, spieler_id: null, datum: plusTage(heute, -20), art: 'ausgabe', betrag: 42.5, text: 'Getränke Heimspieltag', bezahlt: true });
    kader.slice(0, 6).forEach((s, k) => d.tz_kasse.push({ id: id(), mannschaft_id: m.id, spieler_id: s.id, datum: plusTage(heute, -30), art: 'beitrag', betrag: 10, text: 'Mannschaftskasse Hinrunde', bezahlt: k < 4 }));
    // Bewertungen für einige Spieler
    kader.slice(0, 6).forEach((s) => {
      for (let b = 0; b < 3; b++) {
        d.tz_bewertung.push({ id: id(), mannschaft_id: m.id, spieler_id: s.id, termin_id: null, datum: plusTage(heute, -50 + b * 20), werte: { Technik: 4 + Math.floor(r() * 4) + b, Passspiel: 4 + Math.floor(r() * 4), Spielverständnis: 3 + Math.floor(r() * 4) + b, Einsatz: 6 + Math.floor(r() * 4), Defensive: 4 + Math.floor(r() * 5) }, notiz: '' });
      }
    });
    d.tz_scout.push({ id: id(), mannschaft_id: m.id, art: 'spieler', name: `${wahl(maedchen ? MAEDCHEN : JUNGS)} ${wahl(NACHNAMEN)}`, verein: wahl(GEGNER), jahrgang, position: 'ZM', status: 'beobachtet', tags: ['schnell', 'linker Fuß'], bericht: 'Gute Ballannahme, spielt mutig nach vorne.', datum: plusTage(heute, -12) });
    // Kaderraum-Ergänzungen: Dokumente, Ziele, Aufgaben, Mitteilungen, Fahrgemeinschaft, Mitgliedsnummern
    kader.forEach((x, k) => { x.mitgliedsnr = String(10000 + i * 100 + k); });
    const doc = (titel) => platzhalterFoto(titel[0]);
    kader.slice(0, 4).forEach((x, k) => d.tz_dokument.push({ id: id(), mannschaft_id: m.id, spieler_id: x.id, titel: 'Spielerpass', kategorie: 'spielerpass', ablauf: null, sichtbar_eltern: true, dateiname: 'spielerpass.jpg', datei: doc('S'), hochgeladen_von: 'Trainer', hochgeladen_am: new Date(Date.now() - (k + 3) * 864e5).toISOString() }));
    d.tz_dokument.push({ id: id(), mannschaft_id: m.id, spieler_id: kader[1].id, titel: 'Sportattest', kategorie: 'attest', ablauf: plusTage(heute, 20), sichtbar_eltern: true, dateiname: 'attest.jpg', datei: doc('A'), hochgeladen_von: 'Eltern', hochgeladen_am: new Date(Date.now() - 30 * 864e5).toISOString() });
    d.tz_dokument.push({ id: id(), mannschaft_id: m.id, spieler_id: kader[2].id, titel: 'Einwilligung Fotos', kategorie: 'einwilligung', ablauf: plusTage(heute, -5), sichtbar_eltern: false, dateiname: 'einwilligung.jpg', datei: doc('E'), hochgeladen_von: 'Trainer', hochgeladen_am: new Date(Date.now() - 300 * 864e5).toISOString() });
    d.tz_dokument.push({ id: id(), mannschaft_id: m.id, spieler_id: null, titel: 'Hallenordnung Winter', kategorie: 'vereinsinfo', ablauf: null, sichtbar_eltern: true, dateiname: 'hallenordnung.jpg', datei: doc('H'), hochgeladen_von: 'Trainer', hochgeladen_am: new Date(Date.now() - 10 * 864e5).toISOString() });
    const ZIELE = [['Schwacher Fuß: 10 Pässe sauber', 'Technik'], ['Schulterblick vor der Ballannahme', 'Spielverständnis'], ['Kopfball-Timing', 'Technik'], ['Laut coachen in der Abwehr', 'Persönlichkeit']];
    kader.slice(0, 5).forEach((x, k) => d.tz_ziel.push({ id: id(), mannschaft_id: m.id, spieler_id: x.id, titel: ZIELE[k % 4][0], bereich: ZIELE[k % 4][1], fortschritt: [30, 55, 72, 90, 15][k], zieldatum: plusTage(heute, 30 + k * 10), notiz: '', sichtbar: true, erstellt_am: plusTage(heute, -40) }));
    [['Hallenzeiten für Januar beantragen', 6], ['Trikotsatz zur Wäscherei bringen', -1], ['Elternabend vorbereiten', 14]].forEach(([titel, t], k) => d.tz_aufgabe.push({ id: id(), mannschaft_id: m.id, titel, faellig: plusTage(heute, t), zustaendig: k === 1 ? 'Co-Trainer' : 'Cheftrainer', erledigt: false, erstellt_am: new Date().toISOString() }));
    const n1 = { id: id(), mannschaft_id: m.id, titel: 'Weihnachtsfeier am 19.12.', text: 'Wir feiern nach dem letzten Training im Vereinsheim. Bitte bringt etwas fürs Buffet mit – Liste folgt.', von: 'Trainerteam', wichtig: false, erstellt_am: new Date(Date.now() - 2 * 864e5).toISOString() };
    const n2 = { id: id(), mannschaft_id: m.id, titel: 'Ab sofort Training in der Halle', text: 'Wegen Platzsperre trainieren wir bis Februar in der Halle Schulzentrum. Bitte Hallenschuhe mitbringen!', von: 'Trainerteam', wichtig: true, erstellt_am: new Date(Date.now() - 5 * 864e5).toISOString() };
    d.tz_nachricht.push(n1, n2);
    kader.slice(0, Math.floor(kader.length * 0.6)).forEach((x, k) => d.tz_gelesen.push({ nachricht_id: n2.id, user_id: 'e' + i + '-' + k, mannschaft_id: m.id, name: 'Eltern ' + x.vorname, gelesen_am: new Date().toISOString() }));
    const auswaerts = d.tz_termin.find((t) => t.mannschaft_id === m.id && t.art === 'spiel' && !t.heim && t.datum >= heute);
    if (auswaerts) {
      const f1 = { id: id(), mannschaft_id: m.id, termin_id: auswaerts.id, fahrer: `Familie ${kader[3].nachname}`, plaetze: 3, abfahrt: auswaerts.treffpunkt, treffpunkt: 'Parkplatz Sportplatz Soltau', richtung: 'hin und zurück', erstellt_von: 'x' };
      d.tz_fahrt.push(f1);
      d.tz_mitfahrt.push({ fahrt_id: f1.id, spieler_id: kader[4].id, mannschaft_id: m.id });
    }
  });
  // Zwei Beispiel-Neuanmeldungen in der U10-1: eine abgeschickt (Geburtsurkunde fehlt noch), eine wartet auf die Eltern
  const u10 = d.tz_mannschaft.find((m) => m.name === 'U10-1');
  const trainer = d.tz_mitglied.find((x) => x.mannschaft_id === u10.id && x.rolle === 'chef')?.name || 'Trainer';
  const tok = () => [...Array(32)].map(() => Math.floor(r() * 16).toString(16)).join('');
  const vor = (tage) => new Date(Date.now() - tage * 864e5).toISOString();
  d.tz_anmeldung.push({
    id: id(), mannschaft_id: u10.id, token: tok(), status: 'gesendet', vorname: 'Hannes', nachname: 'Wiechern', platz_bestaetigt_von: trainer, platz_bestaetigt_am: vor(6),
    daten: { vorname: 'Hannes', nachname: 'Wiechern', geburtsdatum: '2017-03-14', geburtsort: 'Soltau', geschlecht: 'männlich', nationalitaet: 'deutsch', strasse: 'Marktstraße 1', plz: '29614', ort: 'Soltau',
      eltern1_name: 'Katrin Wiechern', eltern1_telefon: '0171 0000000', eltern1_email: 'beispiel@example.org', eintritt: plusTage(heute, -5), vorverein: '', satzung: true, datenschutz: true, fotos: true, sepa: 'wird auf Papier nachgereicht', unterschrift_ort: 'Soltau', unterschrift_datum: plusTage(heute, -5) },
    unterschrift: null, foto: platzhalterFoto('H'), foto_datum: plusTage(heute, -10), foto_nachreichen: false, urkunde: null, urkunde_nachreichen: true, hat_foto: true, hat_urkunde: false,
    erstellt_am: vor(6), eingereicht_am: vor(5), gesendet_am: vor(5), mail_fehler: null, spieler_id: null,
  });
  d.tz_anmeldung.push({
    id: id(), mannschaft_id: u10.id, token: tok(), status: 'offen', vorname: 'Ole', nachname: 'Behrens', platz_bestaetigt_von: trainer, platz_bestaetigt_am: vor(1),
    daten: {}, unterschrift: null, foto: null, foto_datum: null, foto_nachreichen: false, urkunde: null, urkunde_nachreichen: false, hat_foto: false, hat_urkunde: false,
    erstellt_am: vor(1), eingereicht_am: null, gesendet_am: null, mail_fehler: null, spieler_id: null,
  });
  return d;
}
