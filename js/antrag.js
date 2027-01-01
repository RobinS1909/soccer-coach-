// Eltern-Formular: Mitgliedsantrag SV Soltau + Antrag auf Spielerlaubnis (NFV) in einem Rutsch.
// Die Angaben liegen nur so lange in der Datenbank, bis das Trainerteam den Antrag verschickt hat.
import * as kind from './kind.js';
import { esc, $, frage, meldung } from './util.js';
import { lesen, schreiben } from './speicher.js';

const entwurfKey = () => `sc_antrag_entwurf_${kind.kindCode()}`;
const MONATE = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

// Die nächsten 4 Monatsersten (Eintritt zum …)
function eintrittsTermine() {
  const d = new Date();
  return Array.from({ length: 4 }, (_, i) => {
    const t = new Date(d.getFullYear(), d.getMonth() + 1 + i, 1);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-01`;
  });
}

const STATUS_TEXT = {
  offen: '⏳ Eingereicht – das Trainerteam prüft den Antrag.',
  zurueck: '✏️ Bitte noch einmal anschauen – das Trainerteam hat einen Hinweis für euch.',
  gesendet: '✅ Geprüft und an den Verein geschickt.',
};

export async function zeigeAntrag(app) {
  if (!kind.kindCode()) {
    app.innerHTML = `<button class="zurueck" data-zurueck>‹ Zurück</button><div class="karte"><p>Bitte zuerst den Code des Kindes eingeben.</p><a class="knopf" href="#/">Code eingeben</a></div>`;
    return;
  }
  app.innerHTML = '<div class="laden">⚽</div>';
  let a;
  try {
    a = await kind.antragLaden();
  } catch (e) {
    app.innerHTML = `<button class="zurueck" data-zurueck>‹ Zurück</button><div class="karte"><h2>Ups!</h2><p>${esc(e.status ? e.message : 'Für den Antrag braucht ihr Internet.')}</p></div>`;
    return;
  }
  if (a && a.status !== 'zurueck') return zeigeStatus(app, a);
  zeigeFormular(app, a);
}

function zeigeStatus(app, a) {
  app.innerHTML = `
    <button class="zurueck" data-zurueck>‹ Zurück</button>
    <section class="karte">
      <h1>📝 Anmeldung & Spielerpass</h1>
      <p class="antrag-status ${a.status}">${STATUS_TEXT[a.status]}</p>
      ${a.status === 'gesendet' ? `<p>Der Antrag ging am ${esc(new Date(a.gesendet_am).toLocaleDateString('de-DE'))} an die Passstelle und die Geschäftsstelle. Eure Angaben wurden danach aus der App gelöscht.</p>
        <p class="klein">Für den Mitgliedsantrag fehlt noch das <strong>SEPA-Lastschriftmandat</strong> (IBAN + Unterschrift Kontoinhaber) auf Papier – bitte beim Training abgeben.</p>`
        : `<p>Eingereicht am ${esc(new Date(a.eingereicht).toLocaleDateString('de-DE'))}. Solange das Trainerteam noch nicht geprüft hat, könnt ihr den Antrag ändern oder zurückziehen.</p>
        <button class="knopf zweit" id="aendern">✏️ Angaben ändern</button>
        <button class="link rot mitte block" id="zurueckziehen">Antrag zurückziehen und Angaben löschen</button>`}
    </section>`;
  $('#aendern')?.addEventListener('click', () => zeigeFormular(app, a));
  $('#zurueckziehen')?.addEventListener('click', async () => {
    if (!(await frage('Antrag zurückziehen? Alle Angaben werden gelöscht.', 'Zurückziehen', true))) return;
    await kind.antragZurueckziehen();
    schreiben(entwurfKey(), null);
    location.hash = '#/';
  });
}

function zeigeFormular(app, a) {
  // Vorbelegung: gespeicherter Antrag > Entwurf auf diesem Gerät > leer
  const d = a?.daten || lesen(entwurfKey(), null) || { antraege: { eintritt: true, nfv: true }, kind: { nationalitaet: 'deutsch' }, nfv: { art: 'erst' }, mitglied: { zahlweise: 'viertel' } };
  const v = (pfad) => esc(pfad.split('.').reduce((o, k) => o?.[k], d) ?? '');
  const an = (pfad) => (pfad.split('.').reduce((o, k) => o?.[k], d) ? 'checked' : '');
  const gl = (pfad, wert) => (pfad.split('.').reduce((o, k) => o?.[k], d) === wert ? 'checked' : '');
  const [gj, gm, gt] = (d.kind?.geburtsdatum || '--').split('-');
  const jahr = new Date().getFullYear();
  const termine = eintrittsTermine();
  const auswahl = (id, werte, aktuell, leer) => `<select id="${id}" required><option value="">${leer}</option>${werte.map(([w, t]) => `<option value="${w}" ${String(aktuell) === String(w) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;

  app.innerHTML = `
    <button class="zurueck" data-zurueck>‹ Zurück</button>
    <section class="karte">
      <h1>📝 Anmeldung & Spielerpass</h1>
      <p>Für die <strong>Eltern</strong>: Hier füllt ihr den <strong>Mitgliedsantrag</strong> für den SV Soltau und den <strong>Antrag auf Spielerlaubnis</strong> (Spielerpass beim NFV) in einem Rutsch aus – ganz ohne Papier. Das Trainerteam prüft alles und schickt es an die Passstelle und die Geschäftsstelle.</p>
      ${a?.hinweis ? `<div class="hinweis gelb"><strong>Hinweis vom Trainerteam:</strong> ${esc(a.hinweis)}</div>` : ''}
    </section>
    <form id="antrag" class="antrag-form" novalidate>
      <section class="karte">
        <h2>1. Was braucht ihr?</h2>
        <label class="check"><input type="checkbox" id="a-eintritt" ${an('antraege.eintritt')}> <span><strong>Mitgliedsantrag Verein</strong> – mein Kind ist noch kein Mitglied im SV Soltau</span></label>
        <label class="check"><input type="checkbox" id="a-nfv" ${an('antraege.nfv')}> <span><strong>Spielerpass (Spielerlaubnis NFV)</strong> – mein Kind braucht eine Spielberechtigung für den SV Soltau</span></label>
      </section>

      <section class="karte">
        <h2>2. Angaben zum Kind</h2>
        <div class="zwei"><label>Vorname(n) *<input id="k-vorname" autocomplete="off" maxlength="60" value="${v('kind.vorname')}"></label>
        <label>Nachname *<input id="k-nachname" autocomplete="off" maxlength="60" value="${v('kind.nachname')}"></label></div>
        <label>Geburtsdatum *</label>
        <div class="drei">${auswahl('k-tag', Array.from({ length: 31 }, (_, i) => [String(i + 1).padStart(2, '0'), i + 1]), gt, 'Tag')}
          ${auswahl('k-monat', MONATE.map((m, i) => [String(i + 1).padStart(2, '0'), m]), gm, 'Monat')}
          ${auswahl('k-jahr', Array.from({ length: 16 }, (_, i) => [jahr - 4 - i, jahr - 4 - i]), gj, 'Jahr')}</div>
        <label>Geschlecht *${auswahl('k-geschlecht', [['m', 'männlich'], ['w', 'weiblich'], ['d', 'divers / keine Angabe']], d.kind?.geschlecht, 'bitte wählen')}</label>
        <label>Staatsangehörigkeit *<input id="k-nationalitaet" maxlength="40" value="${v('kind.nationalitaet')}" placeholder="z. B. deutsch"></label>
        <label id="geburtsort-feld">Geburtsort *<input id="k-geburtsort" maxlength="60" value="${v('kind.geburtsort')}"><span class="klein">Nur nötig bei anderer Staatsangehörigkeit als deutsch oder wenn das Kind zuletzt im Ausland gespielt hat.</span></label>
        <label>Straße und Hausnummer *<input id="k-strasse" autocomplete="street-address" maxlength="80" value="${v('kind.strasse')}"></label>
        <div class="plz-ort"><label>PLZ *<input id="k-plz" inputmode="numeric" autocomplete="postal-code" maxlength="5" value="${v('kind.plz')}"></label>
        <label>Wohnort *<input id="k-ort" autocomplete="address-level2" maxlength="60" value="${v('kind.ort')}"></label></div>
      </section>

      <section class="karte">
        <h2>3. Erziehungsberechtigte(r)</h2>
        <label>Vor- und Nachname *<input id="e-name" autocomplete="name" maxlength="80" value="${v('eltern.name')}"></label>
        <label>Handy *<input id="e-telefon" type="tel" autocomplete="tel" maxlength="30" value="${v('eltern.telefon')}"></label>
        <label>Telefon Festnetz (freiwillig)<input id="e-festnetz" type="tel" maxlength="30" value="${v('eltern.festnetz')}"></label>
        <label>E-Mail *<input id="e-email" type="email" autocomplete="email" maxlength="100" value="${v('eltern.email')}"></label>
      </section>

      <section class="karte" id="teil-eintritt">
        <h2>4. Mitgliedschaft</h2>
        <p class="klein">Abteilung <strong>Jugendfußball</strong>, Mitgliedschaft <strong>aktiv</strong>. Beitrag: 8,00 € im Monat (bis 18 Jahre), beim Eintritt einmalig eine Verwaltungspauschale in Höhe eines Monatsbeitrags. Mindestmitgliedschaft 1 Jahr.</p>
        <label>Eintritt zum *${auswahl('m-eintritt', termine.map((t) => [t, t.split('-').reverse().join('.')]), d.mitglied?.eintritt_zum, 'bitte wählen')}</label>
        <label>Zahlungsweise per Lastschrift *</label>
        <div class="wahl">${[['viertel', '¼-jährlich'], ['halb', '½-jährlich'], ['jahr', 'jährlich']].map(([w, t]) => `<label class="check"><input type="radio" name="zahlweise" value="${w}" ${gl('mitglied.zahlweise', w)}> ${t}</label>`).join('')}</div>
        <p class="klein">🏦 Bankdaten (IBAN) tragt ihr <strong>nicht</strong> hier ein: Das SEPA-Lastschriftmandat bekommt ihr vom Trainer auf Papier zum Unterschreiben.</p>
      </section>

      <section class="karte" id="teil-nfv">
        <h2>5. Spielerpass</h2>
        <p class="klein">Wo hat euer Kind bisher gespielt?</p>
        <div class="wahl">
          <label class="check"><input type="radio" name="nfv-art" value="erst" ${gl('nfv.art', 'erst')}> <span><strong>Noch nie in einem Verein</strong> (Erstausstellung)</span></label>
          <label class="check"><input type="radio" name="nfv-art" value="wechsel" ${gl('nfv.art', 'wechsel')}> <span><strong>Zuletzt in einem anderen Verein in Deutschland</strong> (Vereinswechsel)</span></label>
          <label class="check"><input type="radio" name="nfv-art" value="international" ${gl('nfv.art', 'international')}> <span><strong>Zuletzt in einem Verein im Ausland</strong> (internationaler Wechsel)</span></label>
        </div>
        <div id="nfv-wechsel">
          <label>Bisheriger Verein *<input id="n-verein" maxlength="80" value="${v('nfv.alter_verein')}"></label>
          <label>Passnummer (falls bekannt)<input id="n-passnr" maxlength="20" value="${v('nfv.passnr')}"></label>
          <label class="check"><input type="checkbox" id="n-vollmacht" ${an('nfv.vollmacht')}> <span>Der SV Soltau darf mein Kind beim alten Verein <strong>online abmelden</strong> (Vollmacht). <span class="klein">Das ist keine Kündigung der Mitgliedschaft im alten Verein – die müsst ihr ggf. selbst schreiben.</span></span></label>
        </div>
        <div id="nfv-international">
          <label>Land des letzten Wohnorts außerhalb Deutschlands *<input id="n-land" maxlength="60" value="${v('nfv.land')}"></label>
          <label>Name des letzten Vereins im Ausland<input id="n-verein-ausland" maxlength="80" value="${v('nfv.verein_ausland')}"></label>
          <label>Fußballverband dieses Landes (falls bekannt)<input id="n-fifa" maxlength="80" value="${v('nfv.fifa_verband')}"></label>
        </div>
        <p class="klein" id="nfv-anlagen"></p>
      </section>

      <section class="karte">
        <h2>6. Einverständnis</h2>
        <p class="klein"><strong>Freiwillig</strong> – ohne Häkchen kann euer Kind trotzdem ganz normal mitspielen:</p>
        <label class="check nur-nfv"><input type="checkbox" id="w-nfv-name" ${an('einwilligung.nfv_name')}> <span>Vor- und Nachname sowie Spielberichtsdaten (Aufstellung, Tore, Karten …) dürfen auf FUSSBALL.DE veröffentlicht werden.</span></label>
        <label class="check nur-nfv"><input type="checkbox" id="w-nfv-foto" ${an('einwilligung.nfv_foto')}> <span>Das Spielerfoto darf zur Öffentlichkeitsarbeit (z. B. FUSSBALL.DE) veröffentlicht werden.</span></label>
        <label class="check nur-eintritt"><input type="checkbox" id="w-fotos" ${an('einwilligung.verein_fotos')}> <span>Fotos meines Kindes dürfen in Vereinsberichten (Website, Social Media, Presse) erscheinen.</span></label>
        <p class="klein"><strong>Pflicht:</strong></p>
        <label class="check nur-eintritt"><input type="checkbox" id="w-satzung" ${an('einwilligung.satzung')}> <span>Ich erkenne die Vereinssatzung an. Mindestmitgliedschaft ein Jahr, Kündigung schriftlich mit 6 Wochen Frist zum Quartalsende. *</span></label>
        <label class="check"><input type="checkbox" id="w-richtig" ${an('einwilligung.richtig')}> <span>Ich bin erziehungsberechtigt und alle Angaben sind richtig. *</span></label>
        <label class="check"><input type="checkbox" id="w-datenschutz" ${an('einwilligung.datenschutz')}> <span>Ich bin einverstanden, dass diese Angaben in der App gespeichert werden, bis das Trainerteam den Antrag per E-Mail an die Passstelle und die Geschäftsstelle des SV Soltau geschickt hat. Danach werden sie aus der App gelöscht. Der Verein und der NFV (bei der Spielerlaubnis) verarbeiten sie dann nach ihren Datenschutzhinweisen. *</span></label>
        <label>Bemerkung (freiwillig)<textarea id="bemerkung" rows="2" maxlength="300">${v('bemerkung')}</textarea></label>
      </section>

      <section class="karte">
        <h2>7. Unterschrift</h2>
        <p class="klein">Bitte mit dem Finger unterschreiben (Erziehungsberechtigte/r). Die Unterschrift wird in die Anträge eingesetzt.</p>
        <div class="unterschrift-feld"><canvas id="unterschrift" aria-label="Unterschrift-Feld"></canvas><span class="unterschrift-linie" aria-hidden="true">✕</span></div>
        <button type="button" class="link" id="u-loeschen">Unterschrift löschen</button>
      </section>

      <p class="fehler" id="a-fehler" role="alert"></p>
      <button class="knopf" type="submit">📨 Antrag absenden</button>
      <p class="klein mitte">Das Trainerteam prüft den Antrag und schickt ihn an <strong>passstelle@svsoltau.de</strong> und <strong>info@svsoltau.de</strong>.</p>
    </form>`;

  const form = $('#antrag');
  const pad = unterschriftPad($('#unterschrift'));
  $('#u-loeschen').addEventListener('click', () => pad.leeren());

  const sammeln = () => ({
    antraege: { eintritt: $('#a-eintritt').checked, nfv: $('#a-nfv').checked },
    kind: {
      vorname: $('#k-vorname').value.trim(), nachname: $('#k-nachname').value.trim(),
      geburtsdatum: $('#k-jahr').value && $('#k-monat').value && $('#k-tag').value ? `${$('#k-jahr').value}-${$('#k-monat').value}-${$('#k-tag').value}` : '',
      geschlecht: $('#k-geschlecht').value, nationalitaet: $('#k-nationalitaet').value.trim(), geburtsort: $('#k-geburtsort').value.trim(),
      strasse: $('#k-strasse').value.trim(), plz: $('#k-plz').value.trim(), ort: $('#k-ort').value.trim(),
    },
    eltern: { name: $('#e-name').value.trim(), telefon: $('#e-telefon').value.trim(), festnetz: $('#e-festnetz').value.trim(), email: $('#e-email').value.trim() },
    mitglied: { eintritt_zum: $('#m-eintritt').value, zahlweise: form.querySelector('[name=zahlweise]:checked')?.value || '' },
    nfv: {
      art: form.querySelector('[name=nfv-art]:checked')?.value || '',
      alter_verein: $('#n-verein').value.trim(), passnr: $('#n-passnr').value.trim(), vollmacht: $('#n-vollmacht').checked,
      land: $('#n-land').value.trim(), verein_ausland: $('#n-verein-ausland').value.trim(), fifa_verband: $('#n-fifa').value.trim(),
    },
    einwilligung: {
      nfv_name: $('#w-nfv-name').checked, nfv_foto: $('#w-nfv-foto').checked, verein_fotos: $('#w-fotos').checked,
      satzung: $('#w-satzung').checked, richtig: $('#w-richtig').checked, datenschutz: $('#w-datenschutz').checked,
    },
    bemerkung: $('#bemerkung').value.trim(),
  });

  const deutsch = () => /^(deutsch|deutschland|de)$/i.test($('#k-nationalitaet').value.trim());
  const anpassen = () => {
    const x = sammeln();
    $('#teil-eintritt').hidden = !x.antraege.eintritt;
    $('#teil-nfv').hidden = !x.antraege.nfv;
    form.querySelectorAll('.nur-nfv').forEach((e) => { e.hidden = !x.antraege.nfv; });
    form.querySelectorAll('.nur-eintritt').forEach((e) => { e.hidden = !x.antraege.eintritt; });
    $('#nfv-wechsel').hidden = x.nfv.art !== 'wechsel';
    $('#nfv-international').hidden = x.nfv.art !== 'international';
    $('#geburtsort-feld').hidden = !(x.antraege.nfv && (x.nfv.art === 'international' || (x.nfv.art === 'erst' && !deutsch())));
    $('#nfv-anlagen').innerHTML = x.nfv.art === 'wechsel'
      ? '📎 Bitte beim Training abgeben: Nachweis der Abmeldung beim alten Verein – außer ihr erteilt oben die Vollmacht.'
      : '📎 Bitte beim Training abgeben: <strong>Kopie der Geburtsurkunde oder des Ausweises</strong> (bei anderer Staatsangehörigkeit ab 10 Jahren: Ausweis mit Foto + Meldebestätigung eines Elternteils).';
  };
  form.addEventListener('input', () => { anpassen(); schreiben(entwurfKey(), sammeln()); });
  form.addEventListener('change', anpassen);
  anpassen();

  const pruefen = (x) => {
    if (!x.antraege.eintritt && !x.antraege.nfv) return 'Bitte oben mindestens einen Antrag ankreuzen.';
    const k = x.kind;
    if (!k.vorname || !k.nachname) return 'Bitte Vor- und Nachname des Kindes eintragen.';
    if (!k.geburtsdatum) return 'Bitte das Geburtsdatum vollständig auswählen.';
    const gd = new Date(`${k.geburtsdatum}T12:00:00`);
    if (Number.isNaN(gd.getTime()) || gd.toISOString().slice(0, 10) !== k.geburtsdatum) return 'Dieses Geburtsdatum gibt es nicht – bitte prüfen.';
    if (!k.geschlecht) return 'Bitte das Geschlecht auswählen.';
    if (!k.nationalitaet) return 'Bitte die Staatsangehörigkeit eintragen.';
    if (!k.strasse || !k.ort || !/^\d{5}$/.test(k.plz)) return 'Bitte Straße, Postleitzahl (5 Ziffern) und Wohnort eintragen.';
    const e = x.eltern;
    if (!e.name || !e.telefon) return 'Bitte Name und Handynummer der/des Erziehungsberechtigten eintragen.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email)) return 'Bitte eine gültige E-Mail-Adresse eintragen.';
    if (x.antraege.eintritt) {
      if (!x.mitglied.eintritt_zum) return 'Bitte auswählen, ab wann die Mitgliedschaft beginnt.';
      if (!x.mitglied.zahlweise) return 'Bitte die Zahlungsweise auswählen.';
      if (!x.einwilligung.satzung) return 'Bitte bestätigen, dass ihr die Vereinssatzung anerkennt.';
    }
    if (x.antraege.nfv) {
      if (!x.nfv.art) return 'Bitte auswählen, wo euer Kind bisher gespielt hat.';
      if (x.nfv.art === 'wechsel' && !x.nfv.alter_verein) return 'Bitte den bisherigen Verein eintragen.';
      if (x.nfv.art === 'international' && !x.nfv.land) return 'Bitte das Land des letzten Wohnorts eintragen.';
      if ((x.nfv.art === 'international' || (x.nfv.art === 'erst' && !deutsch())) && !k.geburtsort) return 'Bitte den Geburtsort eintragen.';
    }
    if (!x.einwilligung.richtig || !x.einwilligung.datenschutz) return 'Bitte die beiden Pflicht-Häkchen bei „Einverständnis“ setzen.';
    if (pad.leer()) return 'Bitte unten mit dem Finger unterschreiben.';
    return '';
  };

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const x = sammeln();
    // nicht benötigte Teile nicht mitschicken (Datensparsamkeit)
    if (!x.antraege.eintritt) { delete x.mitglied; x.einwilligung.verein_fotos = false; x.einwilligung.satzung = false; }
    if (!x.antraege.nfv) { delete x.nfv; x.einwilligung.nfv_name = false; x.einwilligung.nfv_foto = false; }
    else {
      if (x.nfv.art !== 'wechsel') { delete x.nfv.alter_verein; delete x.nfv.passnr; delete x.nfv.vollmacht; }
      if (x.nfv.art !== 'international') { delete x.nfv.land; delete x.nfv.verein_ausland; delete x.nfv.fifa_verband; }
    }
    if ($('#geburtsort-feld').hidden) x.kind.geburtsort = '';
    const f = pruefen(sammeln());
    $('#a-fehler').textContent = f;
    if (f) return;
    x.unterschrieben = new Date().toISOString().slice(0, 10);
    const knopf = form.querySelector('[type=submit]');
    knopf.disabled = true;
    try {
      await kind.antragSenden(x, pad.bild());
      schreiben(entwurfKey(), null);
      await meldung('Danke! Der Antrag ist beim Trainerteam angekommen. Ihr seht hier, sobald er an den Verein geschickt wurde.');
      zeigeAntrag(app);
    } catch (e) {
      $('#a-fehler').textContent = e.status ? e.message : 'Keine Verbindung – bitte mit Internet noch einmal auf „Antrag absenden“ tippen.';
    } finally {
      if (knopf.isConnected) knopf.disabled = false;
    }
  });
}

// Unterschrift mit Finger / Maus / Stift
function unterschriftPad(canvas) {
  const ctx = canvas.getContext('2d');
  let striche = 0;
  let malt = false;
  const groesse = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const bild = striche ? canvas.toDataURL() : null;
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0d2a80';
    if (bild) { const i = new Image(); i.onload = () => ctx.drawImage(i, 0, 0, r.width, r.height); i.src = bild; }
  };
  groesse();
  new ResizeObserver(groesse).observe(canvas);
  const punkt = (ev) => { const r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (ev) => {
    malt = true;
    canvas.setPointerCapture(ev.pointerId);
    const [x, y] = punkt(ev);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1);
    ctx.stroke();
    striche++;
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!malt) return;
    const [x, y] = punkt(ev);
    ctx.lineTo(x, y);
    ctx.stroke();
  });
  const ende = () => { malt = false; };
  canvas.addEventListener('pointerup', ende);
  canvas.addEventListener('pointercancel', ende);
  return {
    leer: () => striche === 0,
    leeren: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); striche = 0; },
    bild: () => canvas.toDataURL('image/png'),
  };
}
