// Neuanmeldung eines Spielers:
// 1. Trainer bestätigt am Handy "Platz frei" (mit Name + Zeitpunkt)
// 2. Mitgliedsformular – vom Trainer direkt ausgefüllt oder per Link von den Eltern (ohne Konto)
// 3. Mail mit Antrag, Unterschrift, Passfoto und Geburtsurkunde an die Geschäftsstelle (info@svsoltau.de)
// 4. Fehlende Unterlagen über denselben Link nachreichen → eigene Mail
// 5. In den Kader übernehmen (inkl. Passfoto und offenem Haken "Geschäftsstelle")
import * as daten from '../daten.js';
import { esc, $, formular, hinweis, leer, fehlerZeigen, teilen, bestaetigen, bildWaehlen } from '../ui.js';
import { heute, datumZahl, plusTage } from '../zeit.js';

const STATUS = {
  offen: ['Formular offen', 'Wartet auf das Mitgliedsformular'],
  eingereicht: ['Abgeschickt', 'Mail an die Geschäftsstelle steht noch aus'],
  gesendet: ['An Geschäftsstelle gesendet', ''],
  uebernommen: ['Im Kader', ''],
  abgelehnt: ['Abgelehnt', ''],
};
const zeit = (s) => (s ? new Date(s).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const LAENDER = ['deutsch', 'österreichisch', 'schweizerisch', 'polnisch', 'türkisch', 'ukrainisch', 'syrisch', 'italienisch', 'niederländisch', 'rumänisch'];

// ---------- Trainer: Übersicht der Neuanmeldungen ----------
export async function trainerSeite(el, ctx) {
  el.innerHTML = '<p class="laden-text">Lade Anmeldungen …</p>';
  let alle = [];
  try { alle = await daten.anmeldungenLaden(ctx.team.id); } catch (f) { fehlerZeigen(f); }
  const offen = alle.filter((a) => ['offen', 'eingereicht', 'gesendet'].includes(a.status));
  const erledigt = alle.filter((a) => !offen.includes(a));
  const karte = (a) => {
    const [titel, unter] = STATUS[a.status] || [a.status, ''];
    const fotoFehlt = a.status !== 'offen' && !a.hat_foto;
    const urkundeFehlt = a.status !== 'offen' && !a.hat_urkunde;
    return `<section class="karte antrag-karte ${a.status}">
      <div class="karte-kopf"><h2>${esc(`${a.vorname} ${a.nachname}`.trim() || 'Neuer Spieler')}</h2><span class="marke ${a.status === 'gesendet' || a.status === 'uebernommen' ? 'voll' : ''}">${esc(titel)}</span></div>
      <ul class="schritte">
        <li class="fertig"><span class="kasten">✓</span><div><strong>Platz bestätigt</strong><small>von ${esc(a.platz_bestaetigt_von)} am ${zeit(a.platz_bestaetigt_am)}</small></div></li>
        <li class="${a.status !== 'offen' ? 'fertig' : ''}"><span class="kasten">${a.status !== 'offen' ? '✓' : ''}</span><div><strong>Mitgliedsformular</strong><small>${a.eingereicht_am ? 'ausgefüllt am ' + zeit(a.eingereicht_am) : unter || 'noch nicht ausgefüllt'}</small></div></li>
        <li class="${a.gesendet_am ? 'fertig' : ''}"><span class="kasten">${a.gesendet_am ? '✓' : ''}</span><div><strong>Mail an info@svsoltau.de</strong><small>${a.gesendet_am ? 'gesendet am ' + zeit(a.gesendet_am) : a.mail_fehler ? 'Fehler: ' + esc(a.mail_fehler) : 'noch nicht gesendet'}</small></div></li>
        <li class="${a.hat_foto ? 'fertig' : ''}"><span class="kasten">${a.hat_foto ? '✓' : ''}</span><div><strong>Passfoto</strong><small>${a.hat_foto ? 'liegt vor' + (a.foto_datum ? ' (aufgenommen ' + datumZahl(a.foto_datum) + ')' : '') : fotoFehlt ? 'wird nachgereicht' : '–'}</small></div></li>
        <li class="${a.hat_urkunde ? 'fertig' : ''}"><span class="kasten">${a.hat_urkunde ? '✓' : ''}</span><div><strong>Geburtsurkunde</strong><small>${a.hat_urkunde ? 'liegt vor' : urkundeFehlt ? 'wird nachgereicht' : '–'}</small></div></li>
      </ul>
      <div class="aktionen">
        ${a.status === 'offen' ? `<a class="knopf klein" href="#/anmeldung/${a.token}">Formular jetzt ausfüllen</a><button class="knopf klein zweit" data-a="link" data-id="${a.id}">Link an Eltern schicken</button>` : ''}
        ${['eingereicht', 'gesendet', 'uebernommen'].includes(a.status) && (!a.hat_foto || !a.hat_urkunde) ? `<a class="knopf klein zweit" href="#/anmeldung/${a.token}">Unterlagen nachreichen</a><button class="knopf klein zweit" data-a="link" data-id="${a.id}">Nachreich-Link schicken</button>` : ''}
        ${a.status === 'eingereicht' || a.mail_fehler ? `<button class="knopf klein" data-a="mail" data-id="${a.id}">Mail jetzt senden</button>` : ''}
        ${a.status === 'gesendet' ? `<button class="knopf klein" data-a="kader" data-id="${a.id}">In den Kader übernehmen</button><button class="knopf klein leise" data-a="mail" data-id="${a.id}">Mail erneut senden</button>` : ''}
        ${a.status === 'uebernommen' && a.spieler_id ? `<a class="knopf klein zweit" href="#/spieler/kader/${a.spieler_id}">Zum Spielerprofil</a>` : ''}
        ${a.status !== 'uebernommen' ? `<button class="knopf klein leise" data-a="loeschen" data-id="${a.id}">Löschen</button>` : ''}
      </div></section>`;
  };
  el.innerHTML = `
    <section class="karte held-karte">
      <h2>Neuen Spieler anmelden</h2>
      <p class="grau">Du bestätigst als Trainer, dass in der ${esc(ctx.team.name)} ein Platz frei ist. Danach wird das Mitgliedsformular ausgefüllt – von dir oder per Link von den Eltern – und geht mit Passfoto und Geburtsurkunde an die Geschäftsstelle (info@svsoltau.de). Fehlende Unterlagen können nachgereicht werden.</p>
      <button class="knopf" data-a="neu">+ Neuen Spieler anmelden</button>
    </section>
    ${offen.length ? `<h2 class="zwischen">In Bearbeitung (${offen.length})</h2>${offen.map(karte).join('')}` : ''}
    ${erledigt.length ? `<h2 class="zwischen">Erledigt (${erledigt.length})</h2>${erledigt.map(karte).join('')}` : ''}
    ${!alle.length ? leer('Noch keine Neuanmeldungen.') : ''}`;

  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = alle.find((x) => x.id === b.dataset.id);
    try {
      if (b.dataset.a === 'neu') return neueAnmeldung(ctx);
      if (b.dataset.a === 'link') return linkTeilen(a, ctx);
      if (b.dataset.a === 'mail') { await mailSenden(a.token, 'antrag'); return ctx.neu(); }
      if (b.dataset.a === 'kader') { await inKader(a, ctx); return; }
      if (b.dataset.a === 'loeschen' && await bestaetigen(`Anmeldung von ${a.vorname || 'diesem Spieler'} löschen? Der Link funktioniert dann nicht mehr.`, 'Löschen')) {
        await daten.entferne('tz_anmeldung', a); ctx.neu();
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

async function neueAnmeldung(ctx) {
  const w = await formular('Neuen Spieler anmelden', [
    { name: 'vorname', label: 'Vorname des Kindes / Spielers', pflicht: true },
    { name: 'nachname', label: 'Nachname', pflicht: true },
    { name: 'platz', label: `Ich bestätige als Trainer der ${ctx.team.name}: Es ist ein Platz frei und ich bin mit der Aufnahme einverstanden.`, typ: 'haken' },
  ], {}, { speichern: 'Platz bestätigen', text: `Bestätigt wird mit deinem Zugang (${ctx.ich.name || ctx.ich.email}) und dem aktuellen Zeitpunkt.` });
  if (!w) return;
  if (!w.platz) return hinweis('Bitte den Platz mit dem Haken bestätigen');
  const a = await daten.anmeldungAnlegen(ctx.team.id, w.vorname, w.nachname, ctx.ich.name || ctx.ich.email);
  hinweis('Platz bestätigt');
  const weiter = await formular('Wie geht es weiter?', [{ name: 'weg', label: 'Mitgliedsformular', typ: 'auswahl', optionen: [['link', 'Link an die Eltern schicken (WhatsApp)'], ['jetzt', 'Jetzt selbst ausfüllen – die Eltern sind dabei']] }],
    { weg: 'link' }, { speichern: 'Weiter', text: 'Platz ist bestätigt. Das Formular kann auch später noch ausgefüllt werden.' });
  if (weiter?.weg === 'jetzt') location.hash = `#/anmeldung/${a.token}`;
  else { linkTeilen(a, ctx); ctx.neu(); }
}

function linkTeilen(a, ctx) {
  const offen = a.status === 'offen';
  teilen(offen ? 'Anmeldelink an die Eltern' : 'Link zum Nachreichen',
    offen ? `Hallo! ${a.vorname} kann bei uns in der ${ctx.team.name} mitspielen – der Platz ist bestätigt. Bitte füllt über diesen Link den Mitgliedsantrag des SV Soltau aus (ca. 5 Minuten). Passfoto und Geburtsurkunde könnt ihr direkt hochladen oder später nachreichen.`
      : `Hallo! Für die Anmeldung von ${a.vorname} fehlt noch: ${[!a.hat_foto && 'Passfoto', !a.hat_urkunde && 'Geburtsurkunde'].filter(Boolean).join(' und ')}. Über diesen Link könnt ihr es hochladen:`,
    daten.anmeldeLink(a.token));
}

async function mailSenden(token, art) {
  const r = await daten.anmeldungMailSenden(token, art);
  if (r?.vorschau) return mailVorschau(r);
  hinweis(art === 'antrag' ? 'Mail an die Geschäftsstelle gesendet' : 'Nachreichung an die Geschäftsstelle gesendet');
  return r;
}

// Demo: Mail anzeigen statt senden
function mailVorschau(r) {
  return new Promise((fertig) => {
    const box = document.createElement('div');
    box.className = 'dialog-huelle';
    box.innerHTML = `<div class="dialog breit" role="dialog" aria-modal="true" aria-label="Mail-Vorschau">
      <p class="ueberzeile">Vorschau – im Demo-Modus wird nichts verschickt</p>
      <h2>Mail an ${esc(r.an)}</h2>
      <p><strong>Betreff:</strong> ${esc(r.vorschau.betreff)}</p>
      <p class="grau klein">Anhänge: ${esc(r.anhaenge.join(', ') || 'keine')}</p>
      <div class="mail-vorschau">${r.vorschau.html.replace('cid:unterschrift', '')}</div>
      <div class="knoepfe"><button class="knopf" data-a="ok">Schließen</button></div></div>`;
    document.body.appendChild(box);
    box.querySelector('.mail-vorschau img[alt="Unterschrift"]')?.remove();
    box.querySelector('[data-a=ok]').onclick = () => { box.remove(); fertig(r); };
  });
}

async function inKader(liste, ctx) {
  const a = await daten.anmeldungVoll(liste.id);
  const d = a.daten || {};
  const k = daten.liste('tz_spieler', { mannschaft_id: ctx.team.id });
  const nr = Math.max(0, ...k.map((s) => s.nr || 0)) + 1;
  const w = await formular('In den Kader übernehmen', [
    { name: 'nr', label: 'Rückennummer', typ: 'zahl', min: 0, max: 99 },
    { name: 'positionen', label: 'Position(en), mit Komma getrennt', platzhalter: 'z. B. ZM, ST' },
  ], { nr: nr > 99 ? '' : nr }, { speichern: 'Übernehmen', text: `${d.vorname} ${d.nachname} wird angelegt – mit Kontakt der Eltern${a.foto ? ', Passfoto' : ''} und offenem Haken „Geschäftsstelle geklärt“.` });
  if (!w) return;
  const s = await daten.speichere('tz_spieler', {
    mannschaft_id: ctx.team.id, vorname: d.vorname || a.vorname, nachname: d.nachname || a.nachname, nr: w.nr ?? null,
    positionen: String(w.positionen || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean),
    jahrgang: d.geburtsdatum ? Number(String(d.geburtsdatum).slice(0, 4)) : null, status: 'aktiv', seit: d.eintritt || heute(), bis: null,
  });
  await daten.speichere('tz_kontakt', { spieler_id: s.id, mannschaft_id: ctx.team.id, eltern: [d.eltern1_name, d.eltern2_name].filter(Boolean).join(', '), telefon: [d.eltern1_telefon, d.eltern2_telefon].filter(Boolean).join(', '), email: d.eltern1_email || '', notiz: `Neuanmeldung, Geburtsdatum ${datumZahl(d.geburtsdatum)}` });
  if (a.foto) await daten.speichere('tz_passfoto', { spieler_id: s.id, mannschaft_id: ctx.team.id, datum: a.foto_datum || heute(), bild: a.foto });
  await daten.speichere('tz_spielerlaubnis', { spieler_id: s.id, mannschaft_id: ctx.team.id, geklaert: false, geklaert_am: null, passnummer: '', notiz: `Neuanmeldung vom ${datumZahl(String(a.eingereicht_am || '').slice(0, 10))}${d.vorverein ? ' – Vereinswechsel von ' + d.vorverein : ''}${a.hat_urkunde ? '' : ' – Geburtsurkunde fehlt noch'}` });
  await daten.anmeldungAendern(a.id, { status: 'uebernommen', spieler_id: s.id });
  hinweis(`${s.vorname} ist im Kader`);
  location.hash = `#/spieler/kader/${s.id}`;
}

// ---------- Formular über den Link (Eltern oder Trainer) ----------
let zustand = null;

export async function formularSeite(el, token, { zurueck = null } = {}) {
  const kopf = `<div class="anmeldung-kopf"><img src="bilder/wappen.png" alt="Wappen SV Soltau" width="64" height="64"><div><strong>SV Soltau von 1912 e.V.</strong><span>Mitgliedsantrag</span></div></div>
    ${zurueck ? `<p><a class="zurueck" href="${zurueck}">‹ Zurück zur Teamzentrale</a></p>` : ''}`;
  el.innerHTML = `<div class="antrag">${kopf}<p class="laden-text">Lade Formular …</p></div>`;
  let info;
  try { info = await daten.anmeldungFormular(token); } catch (f) {
    el.innerHTML = `<div class="antrag">${kopf}<section class="karte"><h2>Link ungültig</h2><p>${esc(f.message)}</p><p class="grau">Bitte beim Trainer einen neuen Link anfordern.</p></section></div>`;
    return;
  }
  zustand = { token, info, unterschrift: null, foto: null, fotoDatum: heute(), urkunde: null, urkundeName: '' };
  if (info.status === 'offen') antragZeichnen(el, kopf);
  else nachreichenZeichnen(el, kopf);
}

const feld = (name, label, { typ = 'text', pflicht = false, wert = '', extra = '', hilfe = '' } = {}) =>
  `<label>${esc(label)}${pflicht ? ' *' : ''}<input name="${name}" type="${typ}" value="${esc(wert)}" ${pflicht ? 'required' : ''} ${extra}>${hilfe ? `<small>${esc(hilfe)}</small>` : ''}</label>`;

function dokumentBlock(art) {
  const foto = art === 'foto';
  const hat = foto ? zustand.foto : zustand.urkunde;
  return `<div class="dokument" data-dok="${art}">
    <div class="dok-vorschau">${hat ? (foto ? `<img src="${hat}" alt="Passfoto">` : hat.startsWith('data:application/pdf') ? `<span>PDF<br>${esc(zustand.urkundeName)}</span>` : `<img src="${hat}" alt="Geburtsurkunde">`) : `<span>${foto ? 'Kein Foto' : 'Keine Datei'}</span>`}</div>
    <div class="dok-text"><strong>${foto ? 'Passfoto' : 'Geburtsurkunde'}</strong>
      <small>${foto ? 'Gesicht von vorn, heller Hintergrund, nicht älter als 6 Monate.' : 'Foto oder Scan (Bild oder PDF, max. 3 MB). Wird für den Spielerpass benötigt.'}</small>
      ${foto && hat ? `<label class="klein-feld">Aufgenommen am <input type="date" name="foto_datum" value="${esc(zustand.fotoDatum)}" max="${heute()}"></label>` : ''}
      <span class="aktionen"><button type="button" class="knopf klein ${hat ? 'zweit' : ''}" data-a="dok-${art}">${hat ? 'Ändern' : foto ? 'Foto aufnehmen / auswählen' : 'Datei auswählen'}</button>
      ${hat ? `<button type="button" class="knopf klein leise" data-a="dok-weg-${art}">Entfernen</button>` : '<span class="grau klein nachreichen">Ohne Datei: wird nachgereicht</span>'}</span></div>
  </div>`;
}

function antragZeichnen(el, kopf) {
  const i = zustand.info;
  el.innerHTML = `<div class="antrag">${kopf}
    <section class="karte bestaetigt"><span class="kasten">✓</span><div><strong>Platz in der ${esc(i.mannschaft)} bestätigt</strong>
      <small>von Trainer/in ${esc(i.trainer)} am ${zeit(i.bestaetigt_am)}</small></div></section>
    <form class="formular antrag-form" novalidate>
      <section class="karte"><h2>1. Mitglied</h2><div class="felder zwei">
        ${feld('vorname', 'Vorname', { pflicht: true, wert: i.vorname, extra: 'autocomplete="off"' })}
        ${feld('nachname', 'Nachname', { pflicht: true, wert: i.nachname, extra: 'autocomplete="off"' })}
        ${feld('geburtsdatum', 'Geburtsdatum', { typ: 'date', pflicht: true, extra: `max="${heute()}"` })}
        ${feld('geburtsort', 'Geburtsort', { pflicht: true })}
        <label>Geschlecht *<select name="geschlecht" required><option value="">bitte wählen</option><option>männlich</option><option>weiblich</option><option>divers</option></select></label>
        <label>Staatsangehörigkeit *<input name="nationalitaet" list="laender" value="deutsch" required><datalist id="laender">${LAENDER.map((l) => `<option value="${l}">`).join('')}</datalist></label>
        ${feld('strasse', 'Straße und Hausnummer', { pflicht: true, extra: 'autocomplete="street-address"' })}
        <div class="plz-ort">${feld('plz', 'PLZ', { pflicht: true, extra: 'inputmode="numeric" maxlength="5" autocomplete="postal-code"' })}${feld('ort', 'Ort', { pflicht: true, wert: 'Soltau', extra: 'autocomplete="address-level2"' })}</div>
      </div></section>
      <section class="karte"><h2>2. Erziehungsberechtigte bzw. Kontakt</h2><p class="grau klein">Bei Volljährigen die eigenen Kontaktdaten.</p><div class="felder zwei">
        ${feld('eltern1_name', 'Name', { pflicht: true, extra: 'autocomplete="name"' })}
        ${feld('eltern1_telefon', 'Telefon', { typ: 'tel', pflicht: true, extra: 'autocomplete="tel"' })}
        ${feld('eltern1_email', 'E-Mail', { typ: 'email', pflicht: true, extra: 'autocomplete="email"' })}
        ${feld('eltern2_name', 'Zweite/r Erziehungsberechtigte/r (optional)')}
        ${feld('eltern2_telefon', 'Telefon 2 (optional)', { typ: 'tel' })}
      </div></section>
      <section class="karte"><h2>3. Fußball</h2><div class="felder zwei">
        ${feld('eintritt', 'Eintritt zum', { typ: 'date', pflicht: true, wert: heute() })}
        ${feld('vorverein', 'Bisheriger Verein (bei Vereinswechsel)', { hilfe: 'Leer lassen, wenn noch in keinem Verein gespielt' })}
        ${feld('vorverein_abgemeldet', 'Dort abgemeldet am', { typ: 'date' })}
        <label>Bemerkungen<textarea name="bemerkung" rows="2" placeholder="z. B. Allergien, Geschwister im Verein"></textarea></label>
      </div></section>
      <section class="karte"><h2>4. Unterlagen</h2>
        <p class="grau klein">Kann auch später über denselben Link nachgereicht werden.</p>
        ${dokumentBlock('foto')}${dokumentBlock('urkunde')}
      </section>
      <section class="karte"><h2>5. Erklärungen</h2>
        <label class="haken-feld"><input type="checkbox" name="satzung"> Ich erkenne die Satzung und die Beitragsordnung des SV Soltau von 1912 e.V. an. *</label>
        <label class="haken-feld"><input type="checkbox" name="datenschutz"> Ich habe die Datenschutzhinweise des Vereins zur Kenntnis genommen. Die Daten werden zur Mitgliederverwaltung und für den Spielbetrieb (Spielerpass beim Verband) verwendet. *</label>
        <label class="haken-feld"><input type="checkbox" name="fotos"> Ich bin einverstanden, dass Fotos von Training und Spielen auf der Vereinswebsite, in der Presse und in sozialen Medien veröffentlicht werden (freiwillig, jederzeit widerrufbar).</label>
        <label>Mitgliedsbeitrag / SEPA-Lastschriftmandat<select name="sepa"><option>wird auf Papier bei der Geschäftsstelle nachgereicht</option><option>liegt der Geschäftsstelle bereits vor (Geschwisterkind)</option></select>
          <small>Kontodaten werden aus Sicherheitsgründen nicht über die App erfasst.</small></label>
        <p class="grau klein">Satzung, Beitragsordnung und Datenschutzhinweise gibt es bei der Geschäftsstelle und auf der Vereinswebsite.</p>
      </section>
      <section class="karte"><h2>6. Unterschrift *</h2>
        <p class="grau klein">Mitglied bzw. bei Minderjährigen ein/e Erziehungsberechtigte/r. Mit dem Finger oder der Maus unterschreiben.</p>
        <div class="unterschrift-feld"><canvas width="600" height="200" aria-label="Unterschriftsfeld"></canvas><button type="button" class="knopf klein leise" data-a="unterschrift-weg">Löschen</button></div>
        <div class="felder zwei">${feld('unterschrift_ort', 'Ort', { pflicht: true, wert: 'Soltau' })}${feld('unterschrift_datum', 'Datum', { typ: 'date', pflicht: true, wert: heute() })}</div>
      </section>
      <p class="fehler" aria-live="polite"></p>
      <button class="knopf gross-knopf" type="submit">Antrag an die Geschäftsstelle senden</button>
      <p class="grau klein mitte">Der Antrag geht per Mail an info@svsoltau.de. * = Pflichtfeld</p>
    </form></div>`;
  unterschriftFeld(el.querySelector('canvas'));
  const form = el.querySelector('form');
  el.onclick = (e) => dokumentKlick(e, el, kopf, antragZeichnen);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const f = form.elements; const fehler = el.querySelector('.fehler'); fehler.textContent = '';
    const pflicht = [...form.querySelectorAll('[required]')].find((x) => !x.value.trim());
    if (pflicht) { fehler.textContent = `Bitte „${pflicht.closest('label').firstChild.textContent.replace(' *', '').trim()}“ ausfüllen.`; pflicht.focus(); return; }
    if (!/^\d{5}$/.test(f.plz.value.trim())) { fehler.textContent = 'Bitte eine 5-stellige Postleitzahl eingeben.'; f.plz.focus(); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.eltern1_email.value.trim())) { fehler.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.'; f.eltern1_email.focus(); return; }
    if (f.geburtsdatum.value > heute()) { fehler.textContent = 'Das Geburtsdatum liegt in der Zukunft.'; return; }
    if (!f.satzung.checked || !f.datenschutz.checked) { fehler.textContent = 'Bitte Satzung/Beitragsordnung und Datenschutzhinweise bestätigen.'; return; }
    if (!zustand.unterschrift) { fehler.textContent = 'Bitte im Unterschriftsfeld unterschreiben.'; el.querySelector('canvas').scrollIntoView({ block: 'center' }); return; }
    if (zustand.foto && f.foto_datum && f.foto_datum.value < plusTage(heute(), -183)) {
      if (!await bestaetigen('Das Passfoto ist älter als 6 Monate und wird für den Spielerpass vermutlich nicht akzeptiert. Trotzdem senden?', 'Trotzdem senden')) return;
    }
    const d = {};
    ['vorname', 'nachname', 'geburtsdatum', 'geburtsort', 'geschlecht', 'nationalitaet', 'strasse', 'plz', 'ort', 'eltern1_name', 'eltern1_telefon', 'eltern1_email', 'eltern2_name', 'eltern2_telefon',
      'eintritt', 'vorverein', 'vorverein_abgemeldet', 'bemerkung', 'sepa', 'unterschrift_ort', 'unterschrift_datum'].forEach((k) => { d[k] = f[k].value.trim(); });
    d.satzung = f.satzung.checked; d.datenschutz = f.datenschutz.checked; d.fotos = f.fotos.checked;
    const knopf = form.querySelector('[type=submit]'); knopf.disabled = true; knopf.textContent = 'Wird gesendet …';
    try {
      await daten.anmeldungAbsenden(zustand.token, { daten: d, unterschrift: zustand.unterschrift, foto: zustand.foto, foto_datum: f.foto_datum?.value || heute(), urkunde: zustand.urkunde });
      let mailOk = true;
      try { await mailSenden(zustand.token, 'antrag'); } catch { mailOk = false; }
      danke(el, kopf, d, mailOk);
    } catch (x) { fehler.textContent = x.message; knopf.disabled = false; knopf.textContent = 'Antrag an die Geschäftsstelle senden'; }
  };
}

function danke(el, kopf, d, mailOk) {
  const fehlt = [!zustand.foto && 'Passfoto', !zustand.urkunde && 'Geburtsurkunde'].filter(Boolean);
  el.innerHTML = `<div class="antrag">${kopf}<section class="karte bestaetigt gross"><span class="kasten">✓</span><div>
    <h2>Vielen Dank!</h2>
    <p>Der Mitgliedsantrag für <strong>${esc(d.vorname)} ${esc(d.nachname)}</strong> ist ${mailOk ? 'an die Geschäftsstelle (info@svsoltau.de) gesendet' : 'gespeichert. Die Mail an die Geschäftsstelle wird vom Trainer nachgeschickt'}.</p>
    ${fehlt.length ? `<p><strong>Noch offen: ${esc(fehlt.join(' und '))}.</strong> Öffnet einfach diesen Link später noch einmal, um es nachzureichen.</p>` : '<p>Alle Unterlagen sind vollständig.</p>'}
    <p class="grau">Euer Trainer sieht den Stand in der Teamzentrale.</p></div></section></div>`;
}

function nachreichenZeichnen(el, kopf) {
  const i = zustand.info;
  const fehltFoto = i.foto_fehlt; const fehltUrkunde = i.urkunde_fehlt;
  el.innerHTML = `<div class="antrag">${kopf}
    <section class="karte bestaetigt"><span class="kasten">✓</span><div><strong>Antrag für ${esc(i.vorname)} ${esc(i.nachname)} ist eingegangen</strong>
      <small>${i.eingereicht_am ? 'am ' + zeit(i.eingereicht_am) + ' · ' : ''}${esc(i.mannschaft)}</small></div></section>
    ${fehltFoto || fehltUrkunde ? `<section class="karte"><h2>Unterlagen nachreichen</h2>
      <p class="grau">Es fehlt noch: <strong>${esc([fehltFoto && 'Passfoto', fehltUrkunde && 'Geburtsurkunde'].filter(Boolean).join(' und '))}</strong>.</p>
      ${fehltFoto ? dokumentBlock('foto') : ''}${fehltUrkunde ? dokumentBlock('urkunde') : ''}
      <p class="fehler" aria-live="polite"></p>
      <button class="knopf gross-knopf" data-a="nachreichen" ${zustand.foto || zustand.urkunde ? '' : 'disabled'}>An die Geschäftsstelle senden</button></section>`
    : '<section class="karte"><h2>Alles vollständig</h2><p>Passfoto und Geburtsurkunde liegen der Geschäftsstelle vor. Danke!</p></section>'}</div>`;
  el.onclick = async (e) => {
    if (await dokumentKlick(e, el, kopf, nachreichenZeichnen)) return;
    const b = e.target.closest('[data-a=nachreichen]'); if (!b) return;
    b.disabled = true; b.textContent = 'Wird gesendet …';
    try {
      const fd = el.querySelector('[name=foto_datum]')?.value || heute();
      await daten.anmeldungNachreichen(zustand.token, { foto: zustand.foto, foto_datum: fd, urkunde: zustand.urkunde });
      let mailOk = true;
      try { await mailSenden(zustand.token, 'nachreichung'); } catch { mailOk = false; }
      hinweis(mailOk ? 'An die Geschäftsstelle gesendet' : 'Gespeichert – der Trainer schickt es weiter');
      zustand.info = await daten.anmeldungFormular(zustand.token).catch(() => ({ ...i, foto_fehlt: fehltFoto && !zustand.foto, urkunde_fehlt: fehltUrkunde && !zustand.urkunde }));
      zustand.foto = null; zustand.urkunde = null;
      nachreichenZeichnen(el, kopf);
    } catch (x) { el.querySelector('.fehler').textContent = x.message; b.disabled = false; b.textContent = 'An die Geschäftsstelle senden'; }
  };
}

// Foto / Urkunde auswählen; zeichnet den Bereich neu, ohne die Formulareingaben zu verlieren
async function dokumentKlick(e, el, kopf, neuZeichnen) {
  const b = e.target.closest('[data-a]');
  if (!b) return false;
  const a = b.dataset.a;
  if (a === 'unterschrift-weg') { const c = el.querySelector('canvas'); c.getContext('2d').clearRect(0, 0, c.width, c.height); zustand.unterschrift = null; return true; }
  if (!a.startsWith('dok-')) return false;
  const art = a.endsWith('foto') ? 'foto' : 'urkunde';
  if (a.startsWith('dok-weg')) { zustand[art] = null; }
  else if (art === 'foto') { const bild = await bildWaehlen(); if (!bild) return true; zustand.foto = bild; }
  else { const u = await urkundeWaehlen(); if (!u) return true; zustand.urkunde = u.url; zustand.urkundeName = u.name; }
  const fd = el.querySelector('[name=foto_datum]'); if (fd) zustand.fotoDatum = fd.value;
  const block = el.querySelector(`[data-dok="${art}"]`);
  block.outerHTML = dokumentBlock(art);
  const nr = el.querySelector('[data-a=nachreichen]'); if (nr) nr.disabled = !(zustand.foto || zustand.urkunde);
  return true;
}

// Geburtsurkunde: Bild (verkleinert auf max. 1600 px) oder PDF bis 3 MB
export function urkundeWaehlen() {
  return new Promise((fertig) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*,application/pdf'; input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = () => {
      const datei = input.files && input.files[0]; input.remove();
      if (!datei) return fertig(null);
      if (datei.type === 'application/pdf') {
        if (datei.size > 3 * 1024 * 1024) { hinweis('Das PDF ist größer als 3 MB. Bitte als Foto aufnehmen.'); return fertig(null); }
        const r = new FileReader(); r.onload = () => fertig({ url: r.result, name: datei.name }); r.onerror = () => fertig(null); r.readAsDataURL(datei); return;
      }
      if (!datei.type.startsWith('image/')) { hinweis('Bitte ein Bild oder PDF auswählen'); return fertig(null); }
      const url = URL.createObjectURL(datei); const img = new Image();
      img.onload = () => {
        const f = Math.min(1, 1600 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        fertig({ url: c.toDataURL('image/jpeg', 0.82), name: datei.name });
      };
      img.onerror = () => { URL.revokeObjectURL(url); hinweis('Bild konnte nicht gelesen werden'); fertig(null); };
      img.src = url;
    };
    input.click();
  });
}

// Unterschrift mit Finger/Maus (Pointer Events), gespeichert als PNG
function unterschriftFeld(c) {
  const g = c.getContext('2d');
  g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#000';
  let zeichnet = false; let striche = 0;
  const punkt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height)]; };
  c.addEventListener('pointerdown', (e) => { zeichnet = true; c.setPointerCapture(e.pointerId); const [x, y] = punkt(e); g.beginPath(); g.moveTo(x, y); e.preventDefault(); });
  c.addEventListener('pointermove', (e) => { if (!zeichnet) return; const [x, y] = punkt(e); g.lineTo(x, y); g.stroke(); striche++; });
  const ende = () => { if (!zeichnet) return; zeichnet = false; if (striche > 5) zustand.unterschrift = c.toDataURL('image/png'); };
  c.addEventListener('pointerup', ende); c.addEventListener('pointercancel', ende);
}

export { $ };
