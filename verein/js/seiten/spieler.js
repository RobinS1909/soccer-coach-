// Spieler: Kader mit Profil, Bewertungen & Entwicklung, Spielergespräche.
import { liste, eins, speichere, entferne, einladen, einladungsLink, online } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, teilen } from '../ui.js';
import { heute, datumZahl, saisonStart } from '../zeit.js';
import { kader, beteiligung, name, spieler, POSITIONEN, ABWESENHEIT, termine } from '../logik.js';
import * as erlaubnis from './erlaubnis.js';
import * as akte from './akte.js';
import { kaderImport } from './orga.js';

export const KRITERIEN = ['Technik', 'Passspiel', 'Spielverständnis', 'Einsatz', 'Defensive', 'Offensive'];
let gewaehlt = null;
let vergleich = '';

const spielerFelder = (trainer) => [
  { name: 'vorname', label: 'Vorname', pflicht: true },
  { name: 'nachname', label: 'Nachname' },
  { name: 'nr', label: 'Rückennummer', typ: 'zahl', min: 0, max: 99 },
  { name: 'jahrgang', label: 'Jahrgang', typ: 'zahl', min: 1940, max: 2030 },
  { name: 'positionen', label: 'Positionen', typ: 'mehrfach', optionen: POSITIONEN.map((p) => [p, p]) },
  { name: 'status', label: 'Status', typ: 'auswahl', optionen: [['aktiv', 'Aktiv im Kader'], ['abgang', 'Abgang (bleibt in der Statistik)']] },
  ...(trainer ? [{ typ: 'abschnitt', label: 'Kontakt (nur Trainerteam sichtbar)' },
    { name: 'eltern', label: 'Eltern / Ansprechpartner' }, { name: 'telefon', label: 'Telefon' },
    { name: 'email', label: 'E-Mail', typ: 'email' }, { name: 'notiz', label: 'Notiz', typ: 'text-lang' }] : []),
];

async function spielerBearbeiten(ctx, alt) {
  const kontakt = alt ? eins('tz_kontakt', { spieler_id: alt.id }) || {} : {};
  const w = await formular(alt ? 'Spieler bearbeiten' : 'Spieler anlegen', spielerFelder(true), { status: 'aktiv', ...alt, ...kontakt }, { loeschen: Boolean(alt), text: alt ? '' : 'Spieler brauchen keine eigene App. Sie werden trotzdem voll geführt.' });
  if (!w) return null;
  if (w._loeschen) { await entferne('tz_spieler', alt); hinweis('Spieler gelöscht'); return 'weg'; }
  const { eltern, telefon, email, notiz, ...daten } = w;
  const s = await speichere('tz_spieler', {
    ...(alt || {}), ...daten, mannschaft_id: ctx.team.id,
    bis: daten.status === 'abgang' ? alt?.bis || heute() : null, seit: alt?.seit || heute(),
  });
  await speichere('tz_kontakt', { spieler_id: s.id, mannschaft_id: ctx.team.id, eltern, telefon, email, notiz });
  hinweis('Gespeichert');
  return s;
}

// ---------- Kader ----------
export function kaderSeite(el, ctx) {
  if (ctx.param) return profil(el, ctx, ctx.param);
  const alle = kader(ctx.team.id, true);
  const aktiv = alle.filter((s) => s.status !== 'abgang');
  const abgang = alle.filter((s) => s.status === 'abgang');
  const quote = Object.fromEntries(beteiligung(ctx.team.id, saisonStart()).map((b) => [b.spieler.id, b.quote]));
  const zeile = (s) => `<li><a href="#/spieler/kader/${s.id}"><span class="nr">${s.nr ?? ''}</span><span class="wer"><strong>${esc(name(s))}</strong><small>${esc((s.positionen || []).join(', ') || '–')}${s.jahrgang ? ' · Jg. ' + s.jahrgang : ''}</small></span>
    ${erlaubnis.marken(s)}${quote[s.id] != null ? `<span class="quote" title="Trainingsbeteiligung">${quote[s.id]} %</span>` : ''}</a></li>`;
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">${aktiv.length} Spieler · ${abgang.length} Abgänge</span>
      <div class="aktionen"><button class="knopf klein" data-a="neu">+ Spieler</button><button class="knopf klein zweit" data-a="import">Import aus Excel/CSV</button><button class="knopf klein zweit" data-a="viele">Mehrere anlegen</button></div></div>
    <section class="karte"><ul class="kader-liste link">${aktiv.map(zeile).join('') || leer('Noch keine Spieler angelegt.')}</ul></section>
    ${abgang.length ? `<section class="karte"><h2>Abgänge</h2><ul class="kader-liste link weg">${abgang.map(zeile).join('')}</ul></section>` : ''}`;
  el.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    try {
      if (a === 'neu') { if (await spielerBearbeiten(ctx, null)) ctx.neu(); }
      if (a === 'import') { if (await kaderImport(ctx)) ctx.neu(); }
      if (a === 'viele') {
        const w = await formular('Mehrere Spieler anlegen', [{ name: 'liste', label: 'Ein Spieler pro Zeile: Vorname Nachname', typ: 'text-lang', zeilen: 10 }], {}, { speichern: 'Anlegen' });
        if (!w) return;
        let nr = Math.max(0, ...aktiv.map((s) => s.nr || 0));
        const namen = w.liste.split('\n').map((x) => x.trim()).filter(Boolean);
        for (const n of namen) {
          const [vor, ...nach] = n.split(/\s+/);
          await speichere('tz_spieler', { mannschaft_id: ctx.team.id, vorname: vor, nachname: nach.join(' '), nr: ++nr > 99 ? null : nr, positionen: [], jahrgang: null, status: 'aktiv', seit: heute(), bis: null });
        }
        hinweis(`${namen.length} Spieler angelegt`); ctx.neu();
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

function profil(el, ctx, id) {
  const s = spieler(id);
  if (!s) { el.innerHTML = leer('Spieler nicht gefunden.'); return; }
  const k = eins('tz_kontakt', { spieler_id: id });
  const b = beteiligung(ctx.team.id, saisonStart()).find((x) => x.spieler.id === id) || { da: 0, individuell: 0, weg: 0, gesamt: 0, quote: null };
  const abw = liste('tz_abwesenheit', { spieler_id: id }).sort((a, c) => c.von.localeCompare(a.von)).slice(0, 6);
  const bew = liste('tz_bewertung', { spieler_id: id }).sort((a, c) => a.datum.localeCompare(c.datum));
  const gesp = liste('tz_gespraech', { spieler_id: id }).sort((a, c) => c.datum.localeCompare(a.datum));
  const tore = termine(ctx.team.id, 'spiel').filter((t) => t.datum >= saisonStart()).reduce((n, t) => n + (t.aufstellung?.tore?.[id] || 0), 0);
  el.innerHTML = `
    <p><a href="#/spieler/kader" class="zurueck">‹ Kader</a></p>
    <section class="karte profil-kopf"><span class="nr gross">${s.nr ?? ''}</span><div><h2>${esc(name(s))}</h2>
      <p class="grau">${esc((s.positionen || []).join(', ') || 'Keine Position')}${s.jahrgang ? ' · Jahrgang ' + s.jahrgang : ''}${s.status === 'abgang' ? ' · Abgang' : ''}</p></div>
      <div class="aktionen"><button class="knopf klein zweit" data-a="bearbeiten">Bearbeiten</button><button class="knopf klein zweit" data-a="einladen">Zugang für Eltern/Spieler</button></div></section>
    ${erlaubnis.karte(s, ctx)}
    <div class="raster drei">
      <section class="karte kennzahl"><span>Trainingsbeteiligung</span><strong>${b.quote ?? '–'}${b.quote != null ? ' %' : ''}</strong><small>${b.da} Team · ${b.individuell} indiv. · ${b.weg} gefehlt</small></section>
      <section class="karte kennzahl"><span>Tore (Saison)</span><strong>${tore}</strong></section>
      <section class="karte kennzahl"><span>Bewertungen</span><strong>${bew.length}</strong></section>
    </div>
    ${k && (k.eltern || k.telefon || k.email || k.notiz) ? `<section class="karte"><h2>Kontakt</h2>
      ${k.eltern ? `<p>${esc(k.eltern)}</p>` : ''}${k.telefon ? `<p><a href="tel:${esc(k.telefon.replace(/\s/g, ''))}">${esc(k.telefon)}</a></p>` : ''}
      ${k.email ? `<p><a href="mailto:${esc(k.email)}">${esc(k.email)}</a></p>` : ''}${k.notiz ? `<p class="grau">${esc(k.notiz)}</p>` : ''}</section>` : ''}
    ${akte.zieleKarte(s, ctx)}
    ${akte.dokumenteKarte(s, ctx)}
    <section class="karte"><div class="karte-kopf"><h2>Entwicklung</h2><a class="knopf klein zweit" href="#/spieler/bewertung" data-a="bewerten">Bewerten</a></div>${entwicklung(bew)}</section>
    <section class="karte"><h2>Abwesenheiten</h2>${abw.length ? `<ul class="einfach">${abw.map((a) => `<li>${datumZahl(a.von)} – ${datumZahl(a.bis)} · ${ABWESENHEIT[a.art]}${a.text ? ' · ' + esc(a.text) : ''}</li>`).join('')}</ul>` : leer('Keine.')}</section>
    <section class="karte"><div class="karte-kopf"><h2>Gespräche</h2><a class="knopf klein zweit" href="#/spieler/gespraeche">Alle Gespräche</a></div>${gesp.length ? `<ul class="einfach">${gesp.map((g) => `<li><strong>${datumZahl(g.datum)}</strong> ${esc(g.inhalt)}${g.ziele ? `<small>Ziele: ${esc(g.ziele)}</small>` : ''}</li>`).join('')}</ul>` : leer('Noch keine Gespräche dokumentiert.')}</section>`;
  erlaubnis.fotosLaden(el);
  el.onclick = async (e) => {
    if (await erlaubnis.klick(e, ctx)) return;
    if (await akte.klick(e, ctx)) return;
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    try {
      if (a === 'bewerten') { gewaehlt = id; return; }
      if (a === 'bearbeiten') { const r = await spielerBearbeiten(ctx, s); if (r === 'weg') location.hash = '#/spieler/kader'; else if (r) ctx.neu(); }
      if (a === 'einladen') {
        if (!online) return hinweis('Im Demo-Modus gibt es keine Einladungen. Nach dem Einrichten funktioniert das.');
        const inv = await einladen({ rolle: 'spieler', mannschaft_id: ctx.team.id, spieler_id: id });
        teilen('Zugang für Eltern/Spieler', `Hallo! Hier ist der Zugang zur Teamzentrale des SV Soltau (${ctx.team.name}) für ${s.vorname}. Einmal registrieren, dann siehst du Termine und Treffpunkte und kannst ${s.vorname} abmelden. Code: ${inv.code}`, einladungsLink(inv.code));
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

const schnitt = (b) => { const v = Object.values(b.werte || {}).map(Number).filter((x) => x > 0); return v.length ? v.reduce((a, c) => a + c, 0) / v.length : 0; };

function entwicklung(bew) {
  if (!bew.length) return leer('Noch keine Bewertung.');
  if (bew.length < 2) return `<p class="grau">Entwicklung ab 2 Bewertungen sichtbar. Letzte: Ø ${schnitt(bew[0]).toFixed(1)}</p>`;
  return `<div class="saeulen" role="img" aria-label="Durchschnittsnote je Bewertung">${bew.map((b) => `<div><span style="height:${schnitt(b) * 10}%"><b>${schnitt(b).toFixed(1)}</b></span><small>${datumZahl(b.datum).slice(0, 6)}</small></div>`).join('')}</div>`;
}

function kriterienMittel(id, letzte = 3) {
  const bew = liste('tz_bewertung', { spieler_id: id }).sort((a, c) => c.datum.localeCompare(a.datum)).slice(0, letzte);
  return Object.fromEntries(KRITERIEN.map((k) => {
    const v = bew.map((b) => Number(b.werte?.[k])).filter((x) => x > 0);
    return [k, v.length ? v.reduce((a, c) => a + c, 0) / v.length : null];
  }));
}

// ---------- Bewertungen ----------
export function bewertung(el, ctx) {
  const k = kader(ctx.team.id);
  if (!k.length) { el.innerHTML = leer('Erst Spieler im Kader anlegen.'); return; }
  if (!k.some((s) => s.id === gewaehlt)) gewaehlt = k[0].id;
  const s = spieler(gewaehlt);
  const bew = liste('tz_bewertung', { spieler_id: gewaehlt }).sort((a, c) => c.datum.localeCompare(a.datum));
  const m1 = kriterienMittel(gewaehlt);
  const m2 = vergleich ? kriterienMittel(vergleich) : null;
  const optionen = (wahl, leerText) => (leerText ? `<option value="">${leerText}</option>` : '') + k.map((x) => `<option value="${x.id}" ${x.id === wahl ? 'selected' : ''}>${esc(name(x))}</option>`).join('');
  el.innerHTML = `
    <div class="werkzeug"><label class="inline">Spieler <select class="wahl-spieler">${optionen(gewaehlt)}</select></label>
      <label class="inline">Vergleichen mit <select class="wahl-vergleich">${optionen(vergleich, '— niemand —')}</select></label>
      <button class="knopf klein" data-a="neu">+ Bewertung</button></div>
    <section class="karte"><div class="karte-kopf"><h2>${esc(name(s))}${m2 ? ' im Vergleich' : ''}</h2><span class="grau klein">Ø der letzten 3 Bewertungen, Skala 1–10</span></div>
      <ul class="vergleich">${KRITERIEN.map((kr) => `<li><span>${kr}</span>
        <span class="doppel"><i class="a" style="width:${(m1[kr] || 0) * 10}%"><b>${m1[kr]?.toFixed(1) ?? '–'}</b></i>${m2 ? `<i class="b" style="width:${(m2[kr] || 0) * 10}%"><b>${m2[kr]?.toFixed(1) ?? '–'}</b></i>` : ''}</span></li>`).join('')}</ul>
      ${m2 ? `<p class="legende"><i class="l-da"></i>${esc(s.vorname)} <i class="l-weg"></i>${esc(spieler(vergleich).vorname)}</p>` : ''}</section>
    <section class="karte"><h2>Entwicklung</h2>${entwicklung([...bew].reverse())}</section>
    <section class="karte"><h2>Alle Bewertungen</h2>${bew.length ? `<ul class="einfach">${bew.map((b) => `<li><button class="link-knopf" data-a="alt" data-id="${b.id}"><strong>${datumZahl(b.datum)}</strong> · Ø ${schnitt(b).toFixed(1)}</button>
      <small>${Object.entries(b.werte || {}).map(([x, v]) => `${esc(x)} ${v}`).join(' · ')}${b.notiz ? ' — ' + esc(b.notiz) : ''}</small></li>`).join('')}</ul>` : leer('Noch keine Bewertung.')}</section>`;
  el.querySelector('.wahl-spieler').onchange = (e) => { gewaehlt = e.target.value; ctx.neu(); };
  el.querySelector('.wahl-vergleich').onchange = (e) => { vergleich = e.target.value; ctx.neu(); };
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const alt = b.dataset.id ? eins('tz_bewertung', { id: b.dataset.id }) : null;
    const w = await formular(`${alt ? 'Bewertung' : 'Neue Bewertung'}: ${name(s)}`, [
      { name: 'datum', label: 'Datum', typ: 'datum', pflicht: true },
      ...KRITERIEN.map((kr) => ({ name: 'k_' + kr, label: kr, typ: 'regler', min: 1, max: 10 })),
      { name: 'notiz', label: 'Notiz', typ: 'text-lang' },
    ], { datum: heute(), ...Object.fromEntries(KRITERIEN.map((kr) => ['k_' + kr, alt?.werte?.[kr] || 5])), ...(alt || {}) }, { loeschen: Boolean(alt) });
    if (!w) return;
    try {
      if (w._loeschen) { await entferne('tz_bewertung', alt); return ctx.neu(); }
      const werte = Object.fromEntries(KRITERIEN.map((kr) => [kr, w['k_' + kr]]));
      await speichere('tz_bewertung', { ...(alt || {}), mannschaft_id: ctx.team.id, spieler_id: gewaehlt, termin_id: null, datum: w.datum, werte, notiz: w.notiz });
      hinweis('Bewertung gespeichert'); ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Gespräche ----------
export function gespraeche(el, ctx) {
  const k = kader(ctx.team.id, true);
  const alle = liste('tz_gespraech', { mannschaft_id: ctx.team.id }).sort((a, b) => b.datum.localeCompare(a.datum));
  const faellig = alle.filter((g) => g.wiedervorlage && g.wiedervorlage <= heute());
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">${alle.length} Gespräche</span><button class="knopf klein" data-a="neu">+ Gespräch</button></div>
    ${faellig.length ? `<section class="karte termin"><h2>Wiedervorlage fällig</h2><ul class="einfach">${faellig.map((g) => `<li>${esc(name(spieler(g.spieler_id)))} · seit ${datumZahl(g.wiedervorlage)}</li>`).join('')}</ul></section>` : ''}
    <section class="karte">${alle.length ? `<ul class="einfach">${alle.map((g) => `<li><button class="link-knopf" data-a="alt" data-id="${g.id}"><strong>${esc(name(spieler(g.spieler_id)))}</strong> · ${datumZahl(g.datum)}</button>
      <small>${esc(g.inhalt)}${g.ziele ? ` — Ziele: ${esc(g.ziele)}` : ''}${g.wiedervorlage ? ` — Wiedervorlage ${datumZahl(g.wiedervorlage)}` : ''}</small></li>`).join('')}</ul>` : leer('Noch keine Gespräche dokumentiert.')}</section>`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const alt = b.dataset.id ? eins('tz_gespraech', { id: b.dataset.id }) : null;
    const w = await formular(alt ? 'Gespräch' : 'Gespräch dokumentieren', [
      { name: 'spieler_id', label: 'Spieler', typ: 'auswahl', optionen: k.map((s) => [s.id, name(s)]) },
      { name: 'datum', label: 'Datum', typ: 'datum', pflicht: true },
      { name: 'inhalt', label: 'Inhalt', typ: 'text-lang', zeilen: 4, pflicht: true },
      { name: 'ziele', label: 'Vereinbarte Ziele', typ: 'text-lang' },
      { name: 'wiedervorlage', label: 'Wiedervorlage am', typ: 'datum' },
    ], alt || { datum: heute() }, { loeschen: Boolean(alt) });
    if (!w) return;
    try {
      if (w._loeschen) await entferne('tz_gespraech', alt);
      else await speichere('tz_gespraech', { ...(alt || {}), ...w, mannschaft_id: ctx.team.id });
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}
