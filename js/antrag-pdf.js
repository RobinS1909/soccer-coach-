// Füllt die Original-Formulare aus (NFV-Spielerlaubnis + Mitgliedsantrag SV Soltau) und
// bereitet die E-Mail an Passstelle und Geschäftsstelle vor. Läuft nur im Trainer-Bereich,
// komplett im Browser – die PDFs werden nirgends gespeichert.

export const EMPFAENGER = ['passstelle@svsoltau.de', 'info@svsoltau.de'];
const VEREIN = 'SV Soltau von 1912 e.V.';

let libs = null;
function ladeLibs() {
  if (!libs) {
    libs = (async () => {
      const pdfLib = await import('./vendor/pdf-lib.esm.min.js');
      if (!window.fontkit) {
        await new Promise((ok, fehler) => {
          const s = document.createElement('script');
          s.src = 'js/vendor/fontkit.umd.min.js';
          s.onload = ok;
          s.onerror = () => fehler(new Error('Der PDF-Baustein konnte nicht geladen werden. Bitte Internet prüfen.'));
          document.head.appendChild(s);
        });
      }
      const schrift = await fetch('formulare/schrift.ttf').then((r) => r.arrayBuffer());
      return { ...pdfLib, fontkit: window.fontkit, schrift };
    })().catch((e) => { libs = null; throw e; });
  }
  return libs;
}

async function ladePdf(pfad) {
  const r = await fetch(pfad);
  if (!r.ok) throw new Error('Formular konnte nicht geladen werden. Bitte Internet prüfen.');
  return r.arrayBuffer();
}

// ---------- kleine Helfer ----------
export const datumDe = (iso) => (iso ? iso.split('-').reverse().join('.') : '');
const heuteIso = () => new Date().toISOString().slice(0, 10);
export const ZAHLWEISE = { viertel: '¼-jährlich', halb: '½-jährlich', jahr: 'jährlich' };
export const NFV_ART = { erst: 'Erstausstellung', wechsel: 'Vereinswechsel', international: 'Internationaler Wechsel' };
export const GESCHLECHT = { m: 'männlich', w: 'weiblich', d: 'divers / k. A.' };
const istDeutsch = (n) => /^(deutsch|deutschland|de|ger)$/i.test(String(n || '').trim());
export const brauchtInternational = (d) => d.nfv?.art === 'international' || (d.nfv?.art === 'erst' && !istDeutsch(d.kind?.nationalitaet));

// Unterschrift (PNG) in ein Rechteck einpassen, links ausgerichtet
async function unterschreiben(doc, seite, png, { x, y, w, h }) {
  const bild = await doc.embedPng(png);
  const f = Math.min(w / bild.width, h / bild.height);
  seite.drawImage(bild, { x, y, width: bild.width * f, height: bild.height * f });
}

// Text so verkleinern, dass er in die Breite passt
function passend(font, text, groesse, breite) {
  let g = groesse;
  while (g > 6 && font.widthOfTextAtSize(text, g) > breite) g -= 0.5;
  return g;
}

// ---------- NFV: Antrag auf Spielerlaubnis (ausfüllbares PDF) ----------
async function nfvAusfuellen(L, d, png) {
  const doc = await L.PDFDocument.load(await ladePdf('formulare/nfv-spielerlaubnis.pdf'));
  doc.registerFontkit(L.fontkit);
  const font = await doc.embedFont(L.schrift, { subset: true });
  const form = doc.getForm();
  const text = (feld, wert) => { if (wert) form.getTextField(feld).setText(String(wert)); };
  const kreuz = (feld) => form.getCheckBox(feld).check();
  const k = d.kind;
  const n = d.nfv || {};
  const datum = datumDe(d.unterschrieben || heuteIso());

  kreuz('Fußball');
  text('Vereinsname', VEREIN);
  text('Nachname', k.nachname);
  text('Vorname', k.vorname);
  text('Geb', datumDe(k.geburtsdatum).replace(/\./g, ''));
  kreuz({ m: 'männlich', w: 'weiblich', d: 'kAdivers' }[k.geschlecht] || 'kAdivers');
  text('Nationalität', k.nationalitaet);
  kreuz({ erst: 'Erstausstellung', wechsel: 'Vereinswechsel', international: 'Internationaler Wechsel' }[n.art] || 'Erstausstellung');
  if (n.art === 'wechsel') {
    text('Passnr', n.passnr);
    text('Verein', n.alter_verein);
  }
  text('Datum1', `${k.ort || 'Soltau'}, ${datum}`);
  const [s1, s2] = doc.getPages();
  await unterschreiben(doc, s1, png, { x: 362, y: 79, w: 185, h: 34 });

  // Seite 2: Zusatzangaben international
  if (brauchtInternational(d)) {
    text('Geburtsort', k.geburtsort);
    text('international', n.land);
    text('Ausland', n.verein_ausland);
    text('FIFA', n.fifa_verband);
    await unterschreiben(doc, s2, png, { x: 222, y: 614, w: 160, h: 26 });
  }
  // Seite 2: Vollmacht für die Online-Abmeldung beim alten Verein
  if (n.art === 'wechsel' && n.vollmacht) {
    const [jj, mm, tt] = (d.unterschrieben || heuteIso()).split('-');
    text('Regel zur Unwirksamkeit der Abmeldung und wird nach Anhang 2 Ziff IV SpO sanktioniert', `${tt}${mm}`);
    text('Eine stellvertretende Abmeldung ohne diese Vollmacht oder vor dem nachstehenden Datum verstößt gegen die Bestimmungen der Spielordnung führt in der', jj.slice(2));
    await unterschreiben(doc, s2, png, { x: 222, y: 422, w: 160, h: 30 });
  }
  // Seite 2: freiwillige Einwilligungen (Name / Foto auf FUSSBALL.DE)
  if (d.einwilligung?.nfv_name) {
    text('Einwilligung Name', datum);
    await unterschreiben(doc, s2, png, { x: 200, y: 240, w: 170, h: 28 });
  }
  if (d.einwilligung?.nfv_foto) {
    text('Einwilligung Foto', datum);
    await unterschreiben(doc, s2, png, { x: 200, y: 132, w: 170, h: 28 });
  }
  form.updateFieldAppearances(font);
  return doc.save();
}

// ---------- Mitgliedsantrag SV Soltau (Druckvorlage ohne Felder: Text an feste Stellen) ----------
async function eintrittAusfuellen(L, d, png, geprueftAm) {
  const doc = await L.PDFDocument.load(await ladePdf('formulare/sv-soltau-eintritt.pdf'));
  doc.registerFontkit(L.fontkit);
  const font = await doc.embedFont(L.schrift, { subset: true });
  const [p1, p2, p3] = doc.getPages();
  const k = d.kind;
  const e = d.eltern || {};
  const m = d.mitglied || {};
  const schreib = (seite, t, x, y, groesse = 11, breite = 400) => {
    if (!t) return;
    seite.drawText(String(t), { x, y, size: passend(font, String(t), groesse, breite), font });
  };
  const mitte = (seite, t, cx, y, groesse = 10) => {
    seite.drawText(t, { x: cx - font.widthOfTextAtSize(t, groesse) / 2, y, size: groesse, font });
  };

  // Seite 1 (A4, 1 pt = 1/72 Zoll)
  schreib(p1, `${k.nachname}, ${k.vorname}`, 62, 568, 12, 505);
  schreib(p1, k.strasse, 62, 521, 12, 505);
  schreib(p1, k.plz, 62, 465, 11, 70);
  schreib(p1, k.ort, 138, 465, 11, 280);
  schreib(p1, e.festnetz, 425, 465, 10, 140);
  schreib(p1, e.telefon, 62, 420, 11, 235);
  schreib(p1, e.email, 302, 420, 11, 268);
  // Datumskästchen TT|MM|JJ – jedes Kästchen hat in der Mitte einen Strich, also je eine Ziffer pro Hälfte
  const ziffern = (iso, xs) => {
    const [j, mo, t] = iso.split('-');
    [...`${t}${mo}${j.slice(2)}`].forEach((z, i) => mitte(p1, z, xs[i], 360, 10));
  };
  ziffern(k.geburtsdatum, [65.2, 80.3, 95.4, 110.9, 126.4, 141.5]);
  if (k.geschlecht === 'm') mitte(p1, 'X', 208, 359, 13);
  if (k.geschlecht === 'w') mitte(p1, 'X', 259.6, 359, 13);
  if (m.eintritt_zum) ziffern(m.eintritt_zum, [367.6, 382.7, 398, 413.5, 428.8, 443.9]);
  mitte(p1, 'X', 505, 359, 13); // aktiv
  mitte(p1, 'X', 216, 242, 14); // Jugendfußball
  const zx = { viertel: 244.8, halb: 367.2, jahr: 489.6 }[m.zahlweise];
  if (zx) mitte(p1, 'X', zx, 120, 12);

  // Seite 2: Datum + Unterschrift, Bemerkung für den Verein
  schreib(p2, datumDe(d.unterschrieben || heuteIso()), 124, 226, 11, 120);
  await unterschreiben(doc, p2, png, { x: 340, y: 224, w: 180, h: 34 });
  const foto = d.einwilligung?.verein_fotos ? 'ja' : 'nein';
  schreib(p2, `Online über die Soccer-Coach-App (U10) eingereicht, vom Trainerteam geprüft am ${datumDe(geprueftAm)}. Foto-Einwilligung Vereinsberichte: ${foto}.`, 70, 158, 8, 455);
  schreib(p2, `Erziehungsberechtigte(r): ${e.name || ''}${e.telefon ? `, Tel. ${e.telefon}` : ''}${k.geschlecht === 'd' ? ' · Geschlecht: divers/k. A.' : ''}`, 70, 148, 8, 455);

  // Seite 3: SEPA-Mandat vorbereiten – IBAN und Unterschrift des Kontoinhabers kommen auf Papier
  if (p3) {
    schreib(p3, `${k.vorname} ${k.nachname} (Jugendfußball, aktiv)`, 96, 458, 9, 320);
    schreib(p3, e.name, 52, 295.5, 9, 360);
    schreib(p3, k.strasse, 58, 265.5, 9, 360);
    schreib(p3, `${k.plz || ''} ${k.ort || ''}`.trim(), 87, 235, 9, 330);
  }
  return doc.save();
}

const dateiName = (d, art) => `${art}_${d.kind.nachname}_${d.kind.vorname}.pdf`.replace(/[^\p{L}\p{N}.-]+/gu, '_');

// Erstellt die benötigten PDFs als File-Objekte
export async function pdfsErstellen(eintrag, geprueftAm = heuteIso()) {
  const L = await ladeLibs();
  const d = eintrag.daten;
  const png = eintrag.unterschrift;
  const dateien = [];
  if (d.antraege?.nfv) dateien.push(new File([await nfvAusfuellen(L, d, png)], dateiName(d, 'NFV-Spielerlaubnis'), { type: 'application/pdf' }));
  if (d.antraege?.eintritt) dateien.push(new File([await eintrittAusfuellen(L, d, png, geprueftAm)], dateiName(d, 'Mitgliedsantrag'), { type: 'application/pdf' }));
  return dateien;
}

export function mailText(d) {
  const k = d.kind;
  const e = d.eltern || {};
  const m = d.mitglied || {};
  const n = d.nfv || {};
  const teile = [];
  if (d.antraege?.nfv) teile.push('Spielerlaubnis');
  if (d.antraege?.eintritt) teile.push('Vereinseintritt');
  const betreff = `Antrag ${teile.join(' + ')}: ${k.nachname}, ${k.vorname} (geb. ${datumDe(k.geburtsdatum)}) – U10`;
  const z = [];
  z.push('Hallo liebe Passstelle, hallo liebe Geschäftsstelle,', '');
  z.push(`anbei ${d.antraege?.nfv && d.antraege?.eintritt ? 'die Anträge' : 'der Antrag'} für ein Kind der U10. Die Eltern haben alles über die Soccer-Coach-App ausgefüllt und digital unterschrieben, das Trainerteam hat es geprüft.`, '');
  z.push(`Kind: ${k.vorname} ${k.nachname}, geb. ${datumDe(k.geburtsdatum)}, ${GESCHLECHT[k.geschlecht] || ''}, Staatsangehörigkeit: ${k.nationalitaet}${k.geburtsort ? `, Geburtsort: ${k.geburtsort}` : ''}`);
  z.push(`Anschrift: ${k.strasse}, ${k.plz} ${k.ort}`);
  z.push(`Erziehungsberechtigte(r): ${e.name} · Tel. ${e.telefon}${e.festnetz ? ` · Festnetz ${e.festnetz}` : ''} · ${e.email}`, '');
  let nr = 1;
  z.push('Anhänge:');
  if (d.antraege?.nfv) {
    z.push(`${nr++}) NFV-Antrag Spielerlaubnis – ${NFV_ART[n.art] || ''}${n.art === 'wechsel' ? ` (bisheriger Verein: ${n.alter_verein || '–'}${n.passnr ? `, Pass-Nr. ${n.passnr}` : ''}${n.vollmacht ? ', Vollmacht zur Online-Abmeldung erteilt' : ''})` : ''}${n.art === 'international' ? ` (letztes Land: ${n.land || '–'}, Verein: ${n.verein_ausland || '–'})` : ''}.`);
    z.push('   Bitte noch ergänzen: Vereinsnummer, Unterschrift Vereinsvertreter und Stempel.');
    z.push(`   Einwilligung Name auf FUSSBALL.DE: ${d.einwilligung?.nfv_name ? 'ja' : 'nein'} · Spielerfoto: ${d.einwilligung?.nfv_foto ? 'ja' : 'nein'}`);
  }
  if (d.antraege?.eintritt) {
    z.push(`${nr++}) Mitgliedsantrag SV Soltau – Jugendfußball, aktiv, Eintritt zum ${datumDe(m.eintritt_zum)}, Zahlung ${ZAHLWEISE[m.zahlweise] || ''}.`);
    z.push('   Das SEPA-Lastschriftmandat (IBAN + Unterschrift Kontoinhaber) geben die Eltern auf Papier ab.');
    z.push(`   Foto-Einwilligung für Vereinsberichte: ${d.einwilligung?.verein_fotos ? 'ja' : 'nein'}`);
  }
  if (d.antraege?.nfv) {
    z.push('');
    z.push(n.art === 'wechsel'
      ? 'Noch nötig: Nachweis der Abmeldung beim alten Verein (falls keine Online-Abmeldung durch uns).'
      : 'Noch nötig: Kopie Geburtsurkunde oder Ausweis (bei anderer Staatsangehörigkeit ggf. Ausweis mit Foto und Meldebestätigung).');
  }
  if (d.bemerkung) z.push('', `Bemerkung der Eltern: ${d.bemerkung}`);
  z.push('', 'Viele Grüße', 'Trainerteam U10 · SV Soltau von 1912 e.V.');
  return { betreff, text: z.join('\n') };
}

// E-Mail vorbereiten: Handy → Teilen-Menü mit PDFs (Empfänger vorher in die Zwischenablage),
// Computer → PDFs herunterladen + Mail-Programm mit Empfängern, Betreff und Text öffnen.
export async function mailOeffnen(dateien, { betreff, text }) {
  const an = EMPFAENGER.join(', ');
  try { await navigator.clipboard.writeText(an); } catch { /* egal */ }
  if (navigator.canShare && navigator.canShare({ files: dateien })) {
    try {
      await navigator.share({ files: dateien, title: betreff, text: `An: ${an}\nBetreff: ${betreff}\n\n${text}` });
      return 'geteilt';
    } catch (e) {
      if (e?.name === 'AbortError') return 'abgebrochen';
    }
  }
  for (const f of dateien) herunterladen(f);
  location.href = `mailto:${EMPFAENGER.join(',')}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(`${text}\n\n(Bitte die heruntergeladenen PDFs anhängen: ${dateien.map((f) => f.name).join(', ')})`)}`;
  return 'mailto';
}

export function herunterladen(datei) {
  const url = URL.createObjectURL(datei);
  const a = document.createElement('a');
  a.href = url;
  a.download = datei.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function ansehen(datei) {
  const url = URL.createObjectURL(datei);
  const fenster = window.open(url, '_blank');
  if (!fenster) herunterladen(datei);
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
