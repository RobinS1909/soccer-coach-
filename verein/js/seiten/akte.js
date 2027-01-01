// Spielerakte: Dokumente (Spielerpass, Einwilligung, Attest …) mit Ablaufdatum und Sichtbarkeit,
// sowie Entwicklungsziele mit Fortschritt. Nach dem Vorbild von Kaderraum.
import { liste, eins, speichere, entferne, aendere, dokumentDatei } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, bestaetigen } from '../ui.js';
import { heute, plusTage, datumZahl, ausIso } from '../zeit.js';
import { kader, name, spieler } from '../logik.js';
import { urkundeWaehlen } from './anmeldung.js';

export const KATEGORIE = { spielerpass: 'Spielerpass', einwilligung: 'Einwilligung', attest: 'Attest', ausweis: 'Ausweis/Geburtsurkunde', vereinsinfo: 'Vereinsinfo', sonstiges: 'Sonstiges' };
const tageBis = (d) => Math.round((ausIso(d) - ausIso(heute())) / 864e5);

// Ablauf-Status: null | 'bald' (≤ 30 Tage) | 'abgelaufen'
export function ablaufStatus(dok) {
  if (!dok.ablauf) return null;
  const t = tageBis(dok.ablauf);
  return t < 0 ? 'abgelaufen' : t <= 30 ? 'bald' : null;
}
const ablaufText = (dok) => {
  if (!dok.ablauf) return 'ohne Ablaufdatum';
  const t = tageBis(dok.ablauf);
  return t < 0 ? `abgelaufen seit ${datumZahl(dok.ablauf)}` : t === 0 ? 'läuft heute ab' : `gültig bis ${datumZahl(dok.ablauf)}${t <= 30 ? ` (noch ${t} Tage)` : ''}`;
};

function dokZeile(d, ctx) {
  const st = ablaufStatus(d);
  return `<li class="dok ${st || ''}"><span class="dok-icon" aria-hidden="true">${d.dateiname?.toLowerCase().endsWith('.pdf') ? 'PDF' : 'BILD'}</span>
    <span class="wer"><strong>${esc(d.titel)}</strong><small>${KATEGORIE[d.kategorie] || d.kategorie} · ${ablaufText(d)}${ctx.trainer ? ` · ${d.sichtbar_eltern ? 'für Eltern sichtbar' : 'nur Trainerteam'}` : ''}</small></span>
    ${st ? `<em class="warn">${st === 'abgelaufen' ? 'Abgelaufen' : 'Läuft ab'}</em>` : ''}
    <button class="knopf mini-text zweit" data-a="dok-oeffnen" data-id="${d.id}">Öffnen</button>
    ${ctx.trainer ? `<button class="mini" data-a="dok-bearbeiten" data-id="${d.id}" aria-label="Bearbeiten">✎</button>` : ''}</li>`;
}

// Karte im Spielerprofil bzw. auf der Elternseite
export function dokumenteKarte(s, ctx) {
  const docs = liste('tz_dokument', { spieler_id: s.id }).filter((d) => ctx.trainer || d.sichtbar_eltern)
    .sort((a, b) => String(b.hochgeladen_am).localeCompare(String(a.hochgeladen_am)));
  return `<section class="karte"><div class="karte-kopf"><h2>Dokumente</h2>
      <button class="knopf klein zweit" data-a="dok-neu" data-s="${s.id}">+ Dokument</button></div>
    ${docs.length ? `<ul class="dok-liste">${docs.map((d) => dokZeile(d, ctx)).join('')}</ul>` : leer('Noch keine Dokumente – z. B. Spielerpass, Einwilligung oder Attest.')}
  </section>`;
}

// Entwicklungsziele
export function zieleKarte(s, ctx) {
  const ziele = liste('tz_ziel', { spieler_id: s.id }).filter((z) => ctx.trainer || z.sichtbar)
    .sort((a, b) => (a.fortschritt >= 100) - (b.fortschritt >= 100) || String(a.zieldatum || '9').localeCompare(String(b.zieldatum || '9')));
  return `<section class="karte"><div class="karte-kopf"><h2>Entwicklungsziele</h2>
      ${ctx.trainer ? `<button class="knopf klein zweit" data-a="ziel-neu" data-s="${s.id}">+ Ziel</button>` : ''}</div>
    ${ziele.length ? `<ul class="ziel-liste">${ziele.map((z) => zielZeile(z, ctx)).join('')}</ul>` : leer(ctx.trainer ? 'Noch keine Ziele. Ein bis drei konkrete Ziele pro Spieler reichen.' : 'Der Trainer hat noch keine Ziele eingetragen.')}
  </section>`;
}

function zielZeile(z, ctx, mitName = false) {
  const fertig = z.fortschritt >= 100;
  return `<li class="${fertig ? 'fertig' : ''}">
    <div class="ziel-kopf"><strong>${mitName ? esc(name(spieler(z.spieler_id))) + ': ' : ''}${esc(z.titel)}</strong><span>${z.fortschritt} %</span></div>
    <div class="fortschritt" role="progressbar" aria-valuenow="${z.fortschritt}" aria-valuemin="0" aria-valuemax="100"><i style="width:${z.fortschritt}%"></i></div>
    <small>${esc(z.bereich || '')}${z.zieldatum ? ` · bis ${datumZahl(z.zieldatum)}` : ''}${fertig ? ' · erreicht ✓' : ''}${ctx.trainer && !z.sichtbar ? ' · nur Trainerteam' : ''}${z.notiz ? ' · ' + esc(z.notiz) : ''}</small>
    ${ctx.trainer ? `<button class="knopf mini-text zweit" data-a="ziel-bearbeiten" data-id="${z.id}">Fortschritt / Bearbeiten</button>` : ''}
  </li>`;
}

// Datei anzeigen: Bild im Dialog, PDF in neuem Tab
async function oeffnen(id) {
  const d = eins('tz_dokument', { id });
  const url = await dokumentDatei(id);
  if (!url) return hinweis('Datei nicht gefunden');
  const istPdf = url.startsWith('data:application/pdf');
  let blobUrl = '';
  if (istPdf) {
    const bytes = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
    blobUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  }
  const box = document.createElement('div');
  box.className = 'dialog-huelle';
  box.innerHTML = `<div class="dialog breit" role="dialog" aria-modal="true" aria-label="${esc(d.titel)}">
    <h2>${esc(d.titel)}</h2><p class="grau klein">${KATEGORIE[d.kategorie]} · ${ablaufText(d)} · hochgeladen von ${esc(d.hochgeladen_von || '–')} am ${datumZahl(String(d.hochgeladen_am).slice(0, 10))}</p>
    ${istPdf ? `<p><a class="knopf" href="${blobUrl}" target="_blank" rel="noopener">PDF öffnen</a></p>` : `<img class="dok-bild" src="${url}" alt="${esc(d.titel)}">`}
    <div class="knoepfe"><button class="knopf" data-a="zu">Schließen</button></div></div>`;
  box.querySelector('[data-a=zu]').onclick = () => { box.remove(); if (blobUrl) URL.revokeObjectURL(blobUrl); };
  document.body.appendChild(box);
}

const dokFelder = (ctx, mitSpieler) => [
  ...(mitSpieler ? [{ name: 'spieler_id', label: 'Für', typ: 'auswahl', optionen: [['', 'Ganze Mannschaft'], ...kader(ctx.team.id).map((s) => [s.id, name(s)])] }] : []),
  { name: 'titel', label: 'Bezeichnung', pflicht: true, platzhalter: 'z. B. Sportattest 2027' },
  { name: 'kategorie', label: 'Kategorie', typ: 'auswahl', optionen: Object.entries(KATEGORIE) },
  { name: 'ablauf', label: 'Gültig bis (optional)', typ: 'datum', hilfe: 'Die App warnt 30 Tage vorher.' },
  ...(ctx.trainer ? [{ name: 'sichtbar_eltern', label: 'Für Eltern/Spieler sichtbar', typ: 'haken' }] : []),
];

// Klicks; true = behandelt
export async function klick(e, ctx) {
  const b = e.target.closest('[data-a]');
  if (!b || !/^(dok|ziel)-/.test(b.dataset.a)) return false;
  const a = b.dataset.a;
  try {
    if (a === 'dok-oeffnen') { await oeffnen(b.dataset.id); return true; }
    if (a === 'dok-neu') {
      const datei = await urkundeWaehlen();
      if (!datei) return true;
      const team = b.dataset.team === '1';
      const w = await formular('Dokument speichern', dokFelder(ctx, team), { kategorie: team ? 'vereinsinfo' : 'attest', sichtbar_eltern: true, spieler_id: '' }, { speichern: 'Hochladen', text: datei.name });
      if (!w) return true;
      if (w.kategorie === 'attest' && !ctx.trainer && !await bestaetigen('Ein Attest enthält Gesundheitsdaten. Es ist nur für das Trainerteam und für euch sichtbar. Hochladen?', 'Hochladen')) return true;
      await speichere('tz_dokument', {
        mannschaft_id: ctx.team.id, spieler_id: team ? (w.spieler_id || null) : b.dataset.s, titel: w.titel, kategorie: w.kategorie, ablauf: w.ablauf || null,
        sichtbar_eltern: ctx.trainer ? Boolean(w.sichtbar_eltern) : true, dateiname: datei.name, datei: datei.url,
        hochgeladen_von: ctx.ich?.name || (ctx.trainer ? 'Trainer' : 'Eltern'), hochgeladen_am: new Date().toISOString(),
      });
      hinweis('Dokument gespeichert'); ctx.neu(); return true;
    }
    if (a === 'dok-bearbeiten') {
      const alt = eins('tz_dokument', { id: b.dataset.id });
      const w = await formular('Dokument', dokFelder(ctx, false), alt, { loeschen: true });
      if (!w) return true;
      if (w._loeschen) await entferne('tz_dokument', alt);
      else await aendere('tz_dokument', alt, { titel: w.titel, kategorie: w.kategorie, ablauf: w.ablauf || null, sichtbar_eltern: Boolean(w.sichtbar_eltern) });
      ctx.neu(); return true;
    }
    if (a === 'ziel-neu' || a === 'ziel-bearbeiten') {
      const alt = a === 'ziel-bearbeiten' ? eins('tz_ziel', { id: b.dataset.id }) : null;
      const w = await formular(alt ? 'Ziel bearbeiten' : 'Neues Entwicklungsziel', [
        { name: 'titel', label: 'Ziel', pflicht: true, platzhalter: 'z. B. Mit links 10 Pässe sauber spielen' },
        { name: 'bereich', label: 'Bereich', liste: ['Technik', 'Taktik', 'Spielverständnis', 'Athletik', 'Persönlichkeit', 'Torwart'] },
        { name: 'fortschritt', label: 'Fortschritt in %', typ: 'regler', min: 0, max: 100 },
        { name: 'zieldatum', label: 'Bis wann?', typ: 'datum' },
        { name: 'notiz', label: 'Notiz / nächster Schritt' },
        { name: 'sichtbar', label: 'Für Spieler und Eltern sichtbar', typ: 'haken' },
      ], alt || { fortschritt: 0, sichtbar: true, zieldatum: plusTage(heute(), 42) }, { loeschen: Boolean(alt) });
      if (!w) return true;
      if (w._loeschen) await entferne('tz_ziel', alt);
      else await speichere('tz_ziel', { ...(alt || { erstellt_am: heute() }), ...w, fortschritt: Math.max(0, Math.min(100, Number(w.fortschritt) || 0)), zieldatum: w.zieldatum || null, mannschaft_id: ctx.team.id, spieler_id: alt?.spieler_id || b.dataset.s });
      ctx.neu(); return true;
    }
  } catch (f) { fehlerZeigen(f); return true; }
  return false;
}

// ---------- Seite: Dokumente der Mannschaft (Teammanagement) ----------
export function dokumenteSeite(el, ctx) {
  const alle = liste('tz_dokument', { mannschaft_id: ctx.team.id }).filter((d) => ctx.trainer || d.sichtbar_eltern);
  const team = alle.filter((d) => !d.spieler_id);
  const faellig = ctx.trainer ? alle.filter((d) => d.spieler_id && ablaufStatus(d)).sort((a, b) => a.ablauf.localeCompare(b.ablauf)) : [];
  const meine = new Set((ctx.meineSpieler || []).map((s) => s.id));
  const eigene = ctx.trainer ? [] : alle.filter((d) => d.spieler_id && meine.has(d.spieler_id));
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">Unterlagen für die Mannschaft und die Spielerakten.</span>
      ${ctx.trainer ? '<button class="knopf klein" data-a="dok-neu" data-team="1">+ Dokument hochladen</button>' : ''}</div>
    ${ctx.trainer ? `<section class="karte"><h2>Läuft ab / abgelaufen (${faellig.length})</h2>
      ${faellig.length ? `<ul class="dok-liste">${faellig.map((d) => dokZeile({ ...d, titel: `${name(spieler(d.spieler_id))}: ${d.titel}` }, ctx)).join('')}</ul>` : leer('Alles aktuell.')}</section>` : ''}
    <section class="karte"><h2>Für die ganze Mannschaft</h2>${team.length ? `<ul class="dok-liste">${team.map((d) => dokZeile(d, ctx)).join('')}</ul>` : leer('Keine Dokumente.')}</section>
    ${!ctx.trainer ? `<section class="karte"><h2>Unterlagen meines Kindes</h2>${eigene.length ? `<ul class="dok-liste">${eigene.map((d) => dokZeile(d, ctx)).join('')}</ul>` : leer('Keine.')}
      <p class="grau klein">Neue Unterlagen (z. B. Attest) ladet ihr unter Profil → Passfoto & Spielerlaubnis hoch.</p></section>` : ''}
    ${ctx.trainer ? `<section class="karte"><h2>Spielerakten</h2><table class="tabelle"><thead><tr><th>Spieler</th><th>Dokumente</th><th>Hinweis</th></tr></thead><tbody>
      ${kader(ctx.team.id).map((s) => { const d = alle.filter((x) => x.spieler_id === s.id); const w = d.filter(ablaufStatus);
        return `<tr><td><a href="#/spieler/kader/${s.id}">${esc(name(s))}</a></td><td>${d.length ? d.map((x) => esc(KATEGORIE[x.kategorie])).join(', ') : '–'}</td><td>${w.length ? `<strong>${w.length}× Ablauf prüfen</strong>` : ''}</td></tr>`; }).join('')}
      </tbody></table></section>` : ''}`;
  el.onclick = (e) => klick(e, ctx);
}

// ---------- Seite: Entwicklungsziele (Spieler) ----------
let zielFilter = 'offen';
export function zieleSeite(el, ctx) {
  const alle = liste('tz_ziel', { mannschaft_id: ctx.team.id });
  const zeigen = alle.filter((z) => zielFilter === 'alle' || (zielFilter === 'offen' ? z.fortschritt < 100 : z.fortschritt >= 100))
    .sort((a, b) => a.fortschritt - b.fortschritt);
  const ohne = kader(ctx.team.id).filter((s) => !alle.some((z) => z.spieler_id === s.id && z.fortschritt < 100));
  const schnitt = alle.length ? Math.round(alle.reduce((n, z) => n + z.fortschritt, 0) / alle.length) : 0;
  el.innerHTML = `
    <div class="raster drei">
      <section class="karte kennzahl"><span>Offene Ziele</span><strong>${alle.filter((z) => z.fortschritt < 100).length}</strong></section>
      <section class="karte kennzahl"><span>Erreicht</span><strong>${alle.filter((z) => z.fortschritt >= 100).length}</strong></section>
      <section class="karte kennzahl"><span>Ø Fortschritt</span><strong>${schnitt} %</strong></section>
    </div>
    <div class="chips-filter">${[['offen', 'Offen'], ['erreicht', 'Erreicht'], ['alle', 'Alle']].map(([w, l]) => `<button data-f="${w}" class="${zielFilter === w ? 'an' : ''}">${l}</button>`).join('')}</div>
    <section class="karte">${zeigen.length ? `<ul class="ziel-liste">${zeigen.map((z) => zielZeile(z, ctx, true)).join('')}</ul>` : leer('Keine Ziele in dieser Ansicht.')}</section>
    ${ohne.length ? `<section class="karte"><h2>Ohne offenes Ziel (${ohne.length})</h2><ul class="spieler-liste">${ohne.map((s) => `<li><button class="link-knopf" data-a="ziel-neu" data-s="${s.id}">${esc(name(s))} +</button></li>`).join('')}</ul></section>` : ''}`;
  el.onclick = async (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { zielFilter = f.dataset.f; return ctx.neu(); }
    await klick(e, ctx);
  };
}
