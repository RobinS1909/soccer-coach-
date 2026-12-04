// Teammanagement: Abwesenheiten, Materialdienst, Mannschaftskasse.
import { liste, eins, speichere, speichereViele, entferne } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, euro } from '../ui.js';
import { heute, plusTage, datumZahl, datumKurz, uhr } from '../zeit.js';
import { kader, termine, name, spieler, abwesenheitAm, kassenstand, ABWESENHEIT, KASSENART } from '../logik.js';
import { benachrichtigen } from './push.js';

// ---------- Abwesenheiten ----------
export function abwesenheiten(el, ctx, nurEigene = false) {
  const erlaubt = nurEigene || !ctx.trainer ? (ctx.meineSpieler || []) : kader(ctx.team.id);
  const ids = new Set(erlaubt.map((s) => s.id));
  const alle = liste('tz_abwesenheit', { mannschaft_id: ctx.team.id }).filter((a) => ids.has(a.spieler_id)).sort((a, b) => a.von.localeCompare(b.von));
  const aktuell = alle.filter((a) => a.bis >= heute());
  const vorbei = alle.filter((a) => a.bis < heute()).reverse().slice(0, 20);
  const zeile = (a) => `<li><button class="link-knopf" data-a="alt" data-id="${a.id}"><strong>${esc(name(spieler(a.spieler_id)))}</strong> · ${ABWESENHEIT[a.art]}</button>
    <small>${a.von === a.bis ? datumZahl(a.von) : `${datumZahl(a.von)} – ${datumZahl(a.bis)}`}${a.text ? ' · ' + esc(a.text) : ''}</small></li>`;
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">Wer nichts einträgt, gilt als dabei. Hier tragt ihr nur Ausnahmen ein.</span>
      ${erlaubt.length ? '<button class="knopf klein" data-a="neu">+ Abwesenheit</button>' : ''}</div>
    ${!erlaubt.length ? leer('Deinem Konto ist noch kein Spieler zugeordnet. Bitte den Trainer um einen Einladungslink.') : ''}
    <section class="karte"><h2>Aktuell & geplant (${aktuell.length})</h2>${aktuell.length ? `<ul class="einfach">${aktuell.map(zeile).join('')}</ul>` : leer('Keine.')}</section>
    ${vorbei.length ? `<section class="karte"><h2>Vergangen</h2><ul class="einfach">${vorbei.map(zeile).join('')}</ul></section>` : ''}`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const alt = b.dataset.id ? eins('tz_abwesenheit', { id: b.dataset.id }) : null;
    const w = await formular(alt ? 'Abwesenheit' : 'Neue Abwesenheit', [
      { name: 'spieler_id', label: 'Für', typ: 'auswahl', optionen: erlaubt.map((s) => [s.id, name(s)]) },
      { name: 'von', label: 'Von', typ: 'datum', pflicht: true },
      { name: 'bis', label: 'Bis', typ: 'datum', pflicht: true },
      { name: 'art', label: 'Art', typ: 'auswahl', optionen: Object.entries(ABWESENHEIT) },
      { name: 'text', label: 'Beschreibung (optional)' },
    ], alt || { von: heute(), bis: heute(), art: 'krank' }, { loeschen: Boolean(alt), speichern: alt ? 'Speichern' : 'Eintragen' });
    if (!w) return;
    try {
      if (w._loeschen) await entferne('tz_abwesenheit', alt);
      else {
        if (w.bis < w.von) w.bis = w.von;
        await speichere('tz_abwesenheit', { ...(alt || {}), ...w, mannschaft_id: ctx.team.id });
        hinweis('Eingetragen');
        // Eltern melden eine (neue) Abwesenheit → Trainerteam informieren
        if (!ctx.trainer && !alt) await benachrichtigen(ctx, { art: 'absage', titel: `✕ Abwesend: ${spieler(w.spieler_id)?.vorname || ''}`, text: `${datumZahl(w.von)}${w.bis !== w.von ? ' – ' + datumZahl(w.bis) : ''} · ${ABWESENHEIT[w.art]}${w.text ? ': ' + w.text : ''}`, url: '#/team/abwesenheiten', spieler_ids: [w.spieler_id] });
      }
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Materialdienst ----------
export function material(el, ctx) {
  const ab = heute();
  const dienste = liste('tz_dienst', { mannschaft_id: ctx.team.id });
  const kommend = termine(ctx.team.id).filter((t) => t.datum >= ab && !t.abgesagt && dienste.some((d) => d.termin_id === t.id));
  const meine = new Set((ctx.meineSpieler || []).map((s) => s.id));
  const zaehler = {};
  dienste.forEach((d) => { zaehler[d.spieler_id] = (zaehler[d.spieler_id] || 0) + 1; });
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">Wer wäscht die Trikots, wer bringt Bälle und Leibchen?</span>
      ${ctx.trainer ? '<button class="knopf klein" data-a="plan">Dienstplan erstellen</button>' : ''}</div>
    <section class="karte"><h2>Nächste Dienste</h2>
      ${kommend.length ? `<ul class="einfach">${kommend.slice(0, 30).map((t) => `<li><strong>${datumKurz(t.datum)} · ${t.art === 'spiel' ? 'Spiel gegen ' + esc(t.gegner) : 'Training'} ${uhr(t.beginn)}</strong>
        ${dienste.filter((d) => d.termin_id === t.id).map((d) => `<small class="${meine.has(d.spieler_id) ? 'meins' : ''}">${esc(d.aufgabe)}: ${esc(name(spieler(d.spieler_id)))}${ctx.trainer ? ` <button class="mini" data-a="tauschen" data-id="${d.id}" aria-label="ändern">✎</button>` : ''}</small>`).join('')}</li>`).join('')}</ul>` : leer('Noch kein Dienstplan.')}</section>
    ${ctx.trainer && Object.keys(zaehler).length ? `<section class="karte"><h2>Verteilung (alle Dienste)</h2><ul class="spieler-liste">${kader(ctx.team.id).map((s) => `<li>${esc(name(s))}<em>${zaehler[s.id] || 0}×</em></li>`).join('')}</ul></section>` : ''}`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    try {
      if (b.dataset.a === 'tauschen') {
        const d = eins('tz_dienst', { id: b.dataset.id });
        const w = await formular(d.aufgabe, [{ name: 'spieler_id', label: 'Zuständig', typ: 'auswahl', optionen: kader(ctx.team.id).map((s) => [s.id, name(s)]) }], d, { loeschen: true });
        if (!w) return;
        if (w._loeschen) await entferne('tz_dienst', d); else await speichere('tz_dienst', { ...d, ...w });
        return ctx.neu();
      }
      const w = await formular('Dienstplan erstellen', [
        { name: 'aufgabe', label: 'Aufgabe', pflicht: true, liste: ['Trikots waschen', 'Bälle & Leibchen', 'Getränke', 'Kuchen Heimspiel', 'Fahrdienst'] },
        { name: 'fuer', label: 'Für', typ: 'auswahl', optionen: [['spiel', 'Spiele'], ['training', 'Trainings'], ['beide', 'Spiele und Trainings']] },
        { name: 'bis', label: 'Bis', typ: 'datum', pflicht: true },
      ], { aufgabe: 'Trikots waschen', fuer: 'spiel', bis: plusTage(ab, 60) }, { speichern: 'Reihum verteilen', text: 'Verteilt reihum auf alle Spieler. Wer an dem Tag abwesend ist, wird übersprungen.' });
      if (!w) return;
      const ziel = termine(ctx.team.id).filter((t) => !t.abgesagt && t.datum >= ab && t.datum <= w.bis && (w.fuer === 'beide' || t.art === w.fuer))
        .filter((t) => !dienste.some((d) => d.termin_id === t.id && d.aufgabe === w.aufgabe));
      const k = kader(ctx.team.id);
      if (!k.length) return hinweis('Erst Spieler anlegen');
      // Start dort, wo zuletzt aufgehört wurde: wer diese Aufgabe am seltensten hatte, ist zuerst dran
      const anzahl = Object.fromEntries(k.map((s) => [s.id, dienste.filter((d) => d.spieler_id === s.id && d.aufgabe === w.aufgabe).length]));
      const neu = [];
      for (const t of ziel) {
        const frei = k.filter((s) => !abwesenheitAm(s.id, t.datum)).sort((a, c) => anzahl[a.id] - anzahl[c.id] || (a.nr ?? 99) - (c.nr ?? 99));
        const s = frei[0] || k[0];
        anzahl[s.id]++;
        neu.push({ mannschaft_id: ctx.team.id, termin_id: t.id, spieler_id: s.id, aufgabe: w.aufgabe });
      }
      await speichereViele('tz_dienst', neu);
      hinweis(`${neu.length} Dienste verteilt`); ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Mannschaftskasse ----------
export function kasse(el, ctx) {
  const alle = liste('tz_kasse', { mannschaft_id: ctx.team.id }).sort((a, b) => b.datum.localeCompare(a.datum));
  const { stand, offen } = kassenstand(ctx.team.id);
  const k = kader(ctx.team.id, true);
  const offenJe = {};
  alle.filter((x) => (x.art === 'beitrag' || x.art === 'strafe') && !x.bezahlt && x.spieler_id).forEach((x) => { offenJe[x.spieler_id] = (offenJe[x.spieler_id] || 0) + Number(x.betrag); });
  if (!ctx.kasse) {
    const meine = new Set((ctx.meineSpieler || []).map((s) => s.id));
    const eigene = alle.filter((x) => meine.has(x.spieler_id));
    el.innerHTML = `<section class="karte"><h2>Meine offenen Beträge</h2><p class="gross-zahl">${euro(eigene.filter((x) => !x.bezahlt).reduce((n, x) => n + Number(x.betrag), 0))}</p>
      ${eigene.length ? `<ul class="einfach">${eigene.map((x) => `<li>${datumZahl(x.datum)} · ${KASSENART[x.art]} · ${esc(x.text)} <strong>${euro(x.betrag)}</strong> ${x.bezahlt ? '✓ bezahlt' : 'offen'}</li>`).join('')}</ul>` : leer('Keine Einträge.')}</section>`;
    el.onclick = null; return;
  }
  el.innerHTML = `
    <div class="raster drei">
      <section class="karte kennzahl"><span>Kassenstand</span><strong>${euro(stand)}</strong></section>
      <section class="karte kennzahl"><span>Offene Beiträge/Strafen</span><strong>${euro(offen)}</strong></section>
      <section class="karte kennzahl"><span>Buchungen</span><strong>${alle.length}</strong></section>
    </div>
    <div class="werkzeug"><div class="aktionen"><button class="knopf klein" data-a="neu">+ Buchung</button><button class="knopf klein zweit" data-a="alle">Beitrag für alle</button></div></div>
    ${Object.keys(offenJe).length ? `<section class="karte"><h2>Offen je Spieler</h2><ul class="spieler-liste">${Object.entries(offenJe).sort((a, b) => b[1] - a[1]).map(([id, b]) => `<li>${esc(name(spieler(id)))}<em>${euro(b)}</em></li>`).join('')}</ul></section>` : ''}
    <section class="karte"><h2>Buchungen</h2>${alle.length ? `<ul class="buchungen">${alle.map((x) => `<li class="${x.art}">
      <button class="link-knopf" data-a="alt" data-id="${x.id}"><span><strong>${esc(x.text || KASSENART[x.art])}</strong><small>${datumZahl(x.datum)} · ${KASSENART[x.art]}${x.spieler_id ? ' · ' + esc(name(spieler(x.spieler_id))) : ''}</small></span></button>
      <span class="betrag">${x.art === 'ausgabe' ? '−' : ''}${euro(x.betrag)}</span>
      ${x.art === 'beitrag' || x.art === 'strafe' ? `<button class="knopf mini-text ${x.bezahlt ? '' : 'zweit'}" data-a="bezahlt" data-id="${x.id}">${x.bezahlt ? '✓ bezahlt' : 'offen'}</button>` : ''}</li>`).join('')}</ul>` : leer('Noch keine Buchungen.')}</section>`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    const alt = b.dataset.id ? eins('tz_kasse', { id: b.dataset.id }) : null;
    try {
      if (a === 'bezahlt') { await speichere('tz_kasse', { ...alt, bezahlt: !alt.bezahlt }); return ctx.neu(); }
      if (a === 'alle') {
        const w = await formular('Beitrag für alle Spieler', [{ name: 'betrag', label: 'Betrag in €', typ: 'zahl', min: 0, schritt: '0.01', pflicht: true }, { name: 'text', label: 'Wofür', pflicht: true, platzhalter: 'z. B. Mannschaftskasse Rückrunde' }], {}, { speichern: 'Für alle buchen' });
        if (!w) return;
        await speichereViele('tz_kasse', kader(ctx.team.id).map((s) => ({ mannschaft_id: ctx.team.id, spieler_id: s.id, datum: heute(), art: 'beitrag', betrag: w.betrag, text: w.text, bezahlt: false })));
        hinweis('Gebucht'); return ctx.neu();
      }
      const w = await formular(alt ? 'Buchung' : 'Neue Buchung', [
        { name: 'art', label: 'Art', typ: 'auswahl', optionen: Object.entries(KASSENART) },
        { name: 'betrag', label: 'Betrag in €', typ: 'zahl', min: 0, schritt: '0.01', pflicht: true },
        { name: 'text', label: 'Text', platzhalter: 'z. B. Zu spät zum Training' },
        { name: 'spieler_id', label: 'Spieler (bei Beitrag/Strafe)', typ: 'auswahl', optionen: [['', '— keiner —'], ...k.map((s) => [s.id, name(s)])] },
        { name: 'datum', label: 'Datum', typ: 'datum', pflicht: true },
        { name: 'bezahlt', label: 'Bereits bezahlt', typ: 'haken' },
      ], alt || { art: 'strafe', datum: heute() }, { loeschen: Boolean(alt) });
      if (!w) return;
      if (w._loeschen) await entferne('tz_kasse', alt);
      else await speichere('tz_kasse', { ...(alt || {}), ...w, spieler_id: w.spieler_id || null, mannschaft_id: ctx.team.id });
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}
