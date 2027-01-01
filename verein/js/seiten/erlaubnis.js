// Spielerlaubnis: Passfoto (nicht älter als 6 Monate) und Zugehörigkeit, geklärt über die Geschäftsstelle.
import { liste, eins, speichere, entferne, passfoto } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, bildWaehlen, bestaetigen } from '../ui.js';
import { heute, plusTage, datumZahl } from '../zeit.js';
import { kader, name, erlaubnis, FOTO } from '../logik.js';
import * as akte from './akte.js';

let nurOffene = false;

// kleine Marken für Listen
export function marken(s) {
  const e = erlaubnis(s);
  return `<span class="erlaubnis-marken" title="${esc(FOTO[e.foto])} · ${e.geklaert ? 'Geschäftsstelle geklärt' : 'Geschäftsstelle offen'}">
    <i class="${e.foto === 'ok' ? 'ok' : 'offen'}">Foto ${e.foto === 'ok' ? '✓' : e.foto === 'alt' ? '!' : '✕'}</i>
    <i class="${e.geklaert ? 'ok' : 'offen'}">GS ${e.geklaert ? '✓' : '✕'}</i></span>`;
}

// Karte im Spielerprofil (Trainer) bzw. auf der Elternseite
export function karte(s, ctx) {
  const e = erlaubnis(s);
  return `<section class="karte erlaubnis ${e.ok ? '' : 'unvollstaendig'}">
    <div class="karte-kopf"><h2>Spielerlaubnis</h2><span class="marke ${e.ok ? 'voll' : ''}">${e.ok ? 'Vollständig' : 'Unvollständig'}</span></div>
    <div class="erlaubnis-raster">
      <figure class="passfoto-rahmen"><img class="passfoto" data-foto="${s.id}" alt="Passfoto ${esc(s.vorname)}" hidden><span class="ohne-foto" ${e.foto === 'fehlt' ? '' : 'hidden'}>Kein Foto</span></figure>
      <ul class="pruefliste">
        <li class="${e.foto === 'ok' ? 'erledigt' : ''}"><span class="kasten">${e.foto === 'ok' ? '✓' : ''}</span>
          <div><strong>Passfoto, nicht älter als 6 Monate</strong>
          <small>${e.foto === 'fehlt' ? 'Noch kein Foto hinterlegt.' : `Aufgenommen am ${datumZahl(e.fotoDatum)} · ${e.foto === 'alt' ? 'zu alt, bitte neues Foto' : 'gültig bis ' + datumZahl(e.gueltigBis)}`}</small>
          <span class="aktionen"><button class="knopf klein ${e.foto === 'ok' ? 'zweit' : ''}" data-a="foto-hoch" data-s="${s.id}">${e.foto === 'fehlt' ? 'Foto hinterlegen' : 'Neues Foto'}</button>
          ${e.foto !== 'fehlt' ? `<button class="knopf klein leise" data-a="foto-weg" data-s="${s.id}">Foto löschen</button>` : ''}</span></div></li>
        <li class="${e.geklaert ? 'erledigt' : ''}">
          ${ctx.trainer ? `<button class="kasten" data-a="gs-haken" data-s="${s.id}" aria-pressed="${e.geklaert}" aria-label="Geschäftsstelle geklärt">${e.geklaert ? '✓' : ''}</button>` : `<span class="kasten">${e.geklaert ? '✓' : ''}</span>`}
          <div><strong>Mannschafts- bzw. Vereinszugehörigkeit mit der Geschäftsstelle geklärt</strong>
          <small>${e.geklaert ? `Geklärt${e.geklaertAm ? ' am ' + datumZahl(e.geklaertAm) : ''}${e.passnummer ? ' · Pass-Nr. ' + esc(e.passnummer) : ''}` : ctx.trainer ? 'Haken setzen, sobald die Geschäftsstelle bestätigt hat.' : 'Wird vom Trainer mit der Geschäftsstelle geklärt.'}</small>
          ${e.notiz ? `<small>${esc(e.notiz)}</small>` : ''}
          ${ctx.trainer ? `<span class="aktionen"><button class="knopf klein leise" data-a="gs-details" data-s="${s.id}">Details</button></span>` : ''}</div></li>
      </ul>
    </div>
  </section>`;
}

// Fotos nachladen (online werden Bilder erst bei Bedarf geholt)
export async function fotosLaden(el) {
  for (const img of el.querySelectorAll('img[data-foto]')) {
    try {
      const f = await passfoto(img.dataset.foto);
      if (f?.bild) { img.src = f.bild; img.hidden = false; img.nextElementSibling.hidden = true; }
    } catch { /* ohne Foto weiter */ }
  }
}

async function fotoHochladen(spielerId, ctx) {
  const bild = await bildWaehlen();
  if (!bild) return;
  const w = await formular('Passfoto speichern', [
    { name: 'datum', label: 'Wann wurde das Foto aufgenommen?', typ: 'datum', pflicht: true, max: heute(), hilfe: 'Für die Spielerlaubnis darf das Foto höchstens 6 Monate alt sein.' },
  ], { datum: heute() }, { speichern: 'Foto speichern', text: 'Gut erkennbares Gesicht, von vorn, heller Hintergrund.' });
  if (!w) return;
  if (w.datum > heute()) return hinweis('Das Datum darf nicht in der Zukunft liegen');
  if (w.datum < plusTage(heute(), -183)) hinweis('Achtung: Das Foto ist älter als 6 Monate');
  await speichere('tz_passfoto', { spieler_id: spielerId, mannschaft_id: ctx.team.id, datum: w.datum, bild });
  hinweis('Passfoto gespeichert');
  ctx.neu();
}

// Klicks der Karte; true = behandelt
export async function klick(e, ctx) {
  const b = e.target.closest('[data-a]');
  if (!b || !['foto-hoch', 'foto-weg', 'gs-haken', 'gs-details'].includes(b.dataset.a)) return false;
  const id = b.dataset.s;
  const alt = eins('tz_spielerlaubnis', { spieler_id: id }) || { spieler_id: id, mannschaft_id: ctx.team.id, geklaert: false, geklaert_am: null, passnummer: '', notiz: '' };
  try {
    if (b.dataset.a === 'foto-hoch') await fotoHochladen(id, ctx);
    if (b.dataset.a === 'foto-weg' && await bestaetigen('Passfoto löschen?', 'Löschen')) { await entferne('tz_passfoto', { spieler_id: id }); ctx.neu(); }
    if (b.dataset.a === 'gs-haken') {
      await speichere('tz_spielerlaubnis', { ...alt, mannschaft_id: ctx.team.id, geklaert: !alt.geklaert, geklaert_am: alt.geklaert ? null : heute() });
      hinweis(alt.geklaert ? 'Haken entfernt' : 'Als geklärt markiert'); ctx.neu();
    }
    if (b.dataset.a === 'gs-details') {
      const w = await formular('Spielerlaubnis – Geschäftsstelle', [
        { name: 'geklaert', label: 'Zugehörigkeit mit der Geschäftsstelle geklärt', typ: 'haken' },
        { name: 'geklaert_am', label: 'Geklärt am', typ: 'datum' },
        { name: 'passnummer', label: 'Spielerpass-Nummer (optional)' },
        { name: 'notiz', label: 'Notiz', typ: 'text-lang', platzhalter: 'z. B. Vereinswechsel beantragt am …, Freigabe vom alten Verein fehlt' },
      ], alt);
      if (!w) return true;
      await speichere('tz_spielerlaubnis', { ...alt, ...w, mannschaft_id: ctx.team.id, geklaert_am: w.geklaert ? w.geklaert_am || heute() : null });
      ctx.neu();
    }
  } catch (f) { fehlerZeigen(f); }
  return true;
}

// Übersicht für das Trainerteam: Wer darf spielen?
export function uebersicht(el, ctx) {
  const alle = kader(ctx.team.id).map((s) => ({ s, e: erlaubnis(s) }));
  const offen = alle.filter((x) => !x.e.ok);
  const zeigen = nurOffene ? offen : alle;
  const z = (f) => alle.filter(f).length;
  el.innerHTML = `
    <div class="raster drei">
      <section class="karte kennzahl"><span>Vollständig</span><strong>${alle.length - offen.length} / ${alle.length}</strong></section>
      <section class="karte kennzahl"><span>Foto fehlt / zu alt</span><strong>${z((x) => x.e.foto === 'fehlt')} / ${z((x) => x.e.foto === 'alt')}</strong></section>
      <section class="karte kennzahl"><span>Geschäftsstelle offen</span><strong>${z((x) => !x.e.geklaert)}</strong></section>
    </div>
    <div class="werkzeug"><label class="haken-inline"><input type="checkbox" class="nur-offene" ${nurOffene ? 'checked' : ''}> Nur offene anzeigen</label>
      <span class="grau klein">Foto: höchstens 6 Monate alt · GS = Geschäftsstelle</span></div>
    <section class="karte"><table class="tabelle"><thead><tr><th>Spieler</th><th>Passfoto</th><th>Geschäftsstelle</th><th></th></tr></thead>
    <tbody>${zeigen.map(({ s, e }) => `<tr><td><a href="#/spieler/kader/${s.id}"><strong>${esc(name(s))}</strong></a></td>
      <td>${e.foto === 'ok' ? `✓ bis ${datumZahl(e.gueltigBis)}` : e.foto === 'alt' ? `<strong>! zu alt</strong> (${datumZahl(e.fotoDatum)})` : '<strong>✕ fehlt</strong>'}</td>
      <td><button class="kasten" data-a="gs-haken" data-s="${s.id}" aria-pressed="${e.geklaert}" aria-label="Geschäftsstelle geklärt: ${esc(s.vorname)}">${e.geklaert ? '✓' : ''}</button></td>
      <td class="rechts"><button class="knopf mini-text zweit" data-a="foto-hoch" data-s="${s.id}">Foto</button></td></tr>`).join('') || `<tr><td colspan="4">${leer('Alles vollständig.')}</td></tr>`}</tbody></table></section>`;
  el.querySelector('.nur-offene').onchange = (e) => { nurOffene = e.target.checked; ctx.neu(); };
  el.onclick = (e) => klick(e, ctx);
}

// Seite für Eltern/Spieler: Passfoto des eigenen Kindes hochladen, Stand sehen
export function meinKind(el, ctx) {
  const k = ctx.meineSpieler || [];
  el.innerHTML = k.length ? k.map((s) => karte(s, ctx) + akte.zieleKarte(s, ctx) + akte.dokumenteKarte(s, ctx)).join('') : leer('Deinem Konto ist noch kein Spieler zugeordnet.');
  el.onclick = async (e) => { if (await klick(e, ctx)) return; await akte.klick(e, ctx); };
  fotosLaden(el);
}

export { liste };
