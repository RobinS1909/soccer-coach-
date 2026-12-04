// Spiele: Spielplan, Spielvorbereitung mit Freigabe, Aufstellung auf dem Spielfeld, Spielbericht.
import { eins, speichere, entferne } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, teilen } from '../ui.js';
import { heute, datumLang, datumKurz, uhr, saisonStart } from '../zeit.js';
import { kader, termine, status, name, kurzname, spieler } from '../logik.js';
import { terminFelder, leererTermin } from './training.js';
import { icon } from '../icons.js';
import * as zusage from './zusage.js';
import { benachrichtigen } from './push.js';

// Formationen: Positionen als [Kürzel, x %, y %] – y = 0 ist das eigene Tor (unten)
export const FORMATIONEN = {
  3: { 'Funino 3': [['FS', 20, 30], ['FS', 80, 30], ['FS', 50, 70]] },
  5: { '1-2-1': [['TW', 50, 6], ['AB', 50, 30], ['LM', 20, 52], ['RM', 80, 52], ['ST', 50, 78]], '2-2': [['TW', 50, 6], ['AB', 30, 32], ['AB', 70, 32], ['ST', 30, 70], ['ST', 70, 70]] },
  7: {
    '2-3-1': [['TW', 50, 6], ['IV', 32, 26], ['IV', 68, 26], ['LM', 15, 52], ['ZM', 50, 50], ['RM', 85, 52], ['ST', 50, 80]],
    '3-2-1': [['TW', 50, 6], ['LV', 20, 28], ['IV', 50, 24], ['RV', 80, 28], ['ZM', 32, 54], ['ZM', 68, 54], ['ST', 50, 80]],
    '3-1-2': [['TW', 50, 6], ['LV', 20, 28], ['IV', 50, 24], ['RV', 80, 28], ['ZM', 50, 50], ['ST', 32, 78], ['ST', 68, 78]],
  },
  9: {
    '3-3-2': [['TW', 50, 6], ['LV', 20, 26], ['IV', 50, 22], ['RV', 80, 26], ['LM', 18, 52], ['ZM', 50, 48], ['RM', 82, 52], ['ST', 35, 80], ['ST', 65, 80]],
    '3-2-3': [['TW', 50, 6], ['LV', 20, 26], ['IV', 50, 22], ['RV', 80, 26], ['ZM', 35, 48], ['ZM', 65, 48], ['LA', 18, 76], ['ST', 50, 82], ['RA', 82, 76]],
  },
  11: {
    '4-4-2': [['TW', 50, 5], ['LV', 14, 26], ['IV', 38, 22], ['IV', 62, 22], ['RV', 86, 26], ['LM', 14, 54], ['ZM', 38, 50], ['ZM', 62, 50], ['RM', 86, 54], ['ST', 38, 80], ['ST', 62, 80]],
    '4-2-3-1': [['TW', 50, 5], ['LV', 14, 26], ['IV', 38, 22], ['IV', 62, 22], ['RV', 86, 26], ['DM', 36, 42], ['DM', 64, 42], ['LA', 16, 64], ['OM', 50, 62], ['RA', 84, 64], ['ST', 50, 84]],
    '4-3-3': [['TW', 50, 5], ['LV', 14, 26], ['IV', 38, 22], ['IV', 62, 22], ['RV', 86, 26], ['DM', 50, 42], ['ZM', 30, 54], ['ZM', 70, 54], ['LA', 16, 78], ['ST', 50, 84], ['RA', 84, 78]],
    '3-5-2': [['TW', 50, 5], ['IV', 26, 24], ['IV', 50, 20], ['IV', 74, 24], ['LM', 10, 52], ['DM', 36, 44], ['DM', 64, 44], ['RM', 90, 52], ['OM', 50, 62], ['ST', 38, 82], ['ST', 62, 82]],
  },
};

const FREIGABE = { treffpunkt: 'Nur Treffpunkt', kader: 'Treffpunkt + Kader', startelf: 'Treffpunkt + Kader + Startelf' };
const titel = (t) => `${t.heim ? 'SV Soltau' : t.gegner} – ${t.heim ? t.gegner : 'SV Soltau'}`;
const ergebnis = (t) => (t.tore_wir == null ? '' : t.heim ? `${t.tore_wir}:${t.tore_gegner}` : `${t.tore_gegner}:${t.tore_wir}`);
const ausgang = (t) => (t.tore_wir == null ? '' : t.tore_wir > t.tore_gegner ? 's' : t.tore_wir < t.tore_gegner ? 'n' : 'u');

function spielWaehlen(ctx, vergangen = false) {
  if (ctx.param) return eins('tz_termin', { id: ctx.param });
  const alle = termine(ctx.team.id, 'spiel').filter((t) => !t.abgesagt);
  return vergangen ? alle.filter((t) => t.datum <= heute()).pop() || null : alle.find((t) => t.datum >= heute()) || alle[alle.length - 1] || null;
}

function spielKopf(t, ctx, aktiv) {
  return `<section class="karte termin-kopf druck-kopf">
    <p class="ueberzeile">${esc(t.wettbewerb || 'Spiel')} · ${t.heim ? 'Heim' : 'Auswärts'} · ${esc(ctx.team.name)}</p>
    <h2>${esc(titel(t))} ${ergebnis(t) ? `<span class="ergebnis">${ergebnis(t)}</span>` : ''}</h2>
    <p>${esc(datumLang(t.datum))} · Anstoß ${uhr(t.beginn)} Uhr${t.treffpunkt ? ` · Treffpunkt ${uhr(t.treffpunkt)} Uhr` : ''}</p>
    <p class="grau">${icon('ort')} ${esc(t.ort || (t.heim ? 'Heimplatz' : 'Auswärts'))}</p>
    ${ctx.trainer ? `<nav class="reiter klein nicht-drucken">${[['vorbereitung', 'Vorbereitung'], ['aufstellung', 'Aufstellung'], ['bericht', 'Bericht']].map(([id, l]) => `<a href="#/spiele/${id}/${t.id}" class="${aktiv === id ? 'aktiv' : ''}">${l}</a>`).join('')}</nav>` : ''}
  </section>`;
}

// ---------- Spielplan ----------
export function spielplan(el, ctx) {
  const alle = termine(ctx.team.id, 'spiel').filter((t) => t.datum >= saisonStart());
  const gespielt = alle.filter((t) => t.tore_wir != null);
  const z = (x) => gespielt.filter((t) => ausgang(t) === x).length;
  const tore = gespielt.reduce((n, t) => n + t.tore_wir, 0);
  const gegentore = gespielt.reduce((n, t) => n + t.tore_gegner, 0);
  const kommend = alle.filter((t) => t.datum >= heute());
  const vorbei = alle.filter((t) => t.datum < heute()).reverse();
  const zeile = (t) => `<a class="termin-zeile spiel ${t.abgesagt ? 'abgesagt' : ''}" href="#/spiele/${ctx.trainer ? 'vorbereitung' : 'vorbereitung'}/${t.id}">
    <span class="datum-block"><b>${datumKurz(t.datum).split(',')[0]}</b>${datumKurz(t.datum).split(', ')[1] || ''}</span>
    <span class="termin-text"><strong>${esc(titel(t))}</strong><small>${uhr(t.beginn)} Uhr · ${esc(t.wettbewerb || 'Spiel')}${t.abgesagt ? ' · ABGESAGT' : ''}</small></span>
    ${ergebnis(t) ? `<span class="ergebnis ${ausgang(t)}">${ergebnis(t)}</span>` : ''}</a>`;
  el.innerHTML = `
    <div class="raster drei">
      <section class="karte kennzahl"><span>Bilanz S / U / N</span><strong>${z('s')} / ${z('u')} / ${z('n')}</strong></section>
      <section class="karte kennzahl"><span>Tore</span><strong>${tore}:${gegentore}</strong></section>
      <section class="karte kennzahl"><span>Spiele</span><strong>${gespielt.length} / ${alle.length}</strong></section>
    </div>
    ${ctx.trainer ? '<div class="werkzeug"><button class="knopf klein" data-a="neu">+ Spiel anlegen</button></div>' : ''}
    <section class="karte"><h2>Nächste Spiele</h2>${kommend.map(zeile).join('') || leer('Keine Spiele geplant.')}</section>
    <section class="karte"><h2>Gespielt</h2>${vorbei.map(zeile).join('') || leer('Noch keine Spiele in dieser Saison.')}</section>`;
  el.onclick = async (e) => {
    if (e.target.closest('[data-a]')?.dataset.a !== 'neu') return;
    const w = await formular('Spiel anlegen', terminFelder('spiel'), { datum: heute(), beginn: '11:00', heim: 'true', wettbewerb: 'Punktspiel' });
    if (!w) return;
    try {
      const t = await speichere('tz_termin', { ...leererTermin(ctx.team.id, 'spiel', w), freigabe: 'treffpunkt' });
      location.hash = `#/spiele/vorbereitung/${t.id}`;
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Vorbereitung ----------
export function vorbereitung(el, ctx) {
  const t = spielWaehlen(ctx);
  if (!t) { el.innerHTML = leer('Noch kein Spiel angelegt. Lege im Spielplan ein Spiel an.'); return; }
  const a = t.aufstellung || {};
  const k = kader(ctx.team.id);
  const imKader = k.filter((s) => !(a.nicht || []).includes(s.id));
  const startelf = (a.slots || []).filter(Boolean).map(spieler).filter(Boolean);
  const fehlen = k.filter((s) => status(t, s).status === 'weg');
  const freigabe = t.freigabe || 'treffpunkt';

  const spielerAnsicht = `
    <section class="karte"><h2>Treffpunkt</h2>
      <p><strong>${t.treffpunkt ? uhr(t.treffpunkt) + ' Uhr' : 'Uhrzeit folgt'}</strong> · ${esc(t.ort || (t.heim ? 'Heimplatz' : 'Auswärts'))}</p>
</section>
    ${freigabe !== 'treffpunkt' ? `<section class="karte"><h2>Kader (${imKader.length})</h2><ul class="spieler-liste">${imKader.map((s) => `<li><span class="nr">${s.nr ?? ''}</span>${esc(kurzname(s))}</li>`).join('')}</ul></section>` : ''}
    ${freigabe === 'startelf' && startelf.length ? `<section class="karte"><h2>Startelf</h2><ul class="spieler-liste">${startelf.map((s) => `<li><span class="nr">${s.nr ?? ''}</span>${esc(kurzname(s))}</li>`).join('')}</ul></section>` : ''}`;

  if (!ctx.trainer) {
    el.innerHTML = spielKopf(t, ctx, 'vorbereitung')
      + (ctx.meineSpieler || []).map((s) => `<section class="karte"><div class="karte-kopf"><h2>${esc(name(s))}: Zu- oder Absage</h2></div>${zusage.knoepfe(t, s, ctx)}</section>`).join('')
      + spielerAnsicht
      + `<section class="karte"><h2>Wer kommt?</h2>${zusage.teilnehmer(t, ctx)}</section>`;
    el.onclick = (e) => zusage.klick(e, ctx);
    return;
  }

  el.innerHTML = `${spielKopf(t, ctx, 'vorbereitung')}
    <div class="werkzeug"><div class="aktionen">
      <button class="knopf klein zweit" data-a="bearbeiten">Spiel bearbeiten</button>
      <button class="knopf klein zweit" data-a="absagen">${t.abgesagt ? 'Wieder ansetzen' : 'Absagen'}</button>
      <button class="knopf klein" data-a="teilen">An Mannschaft schicken</button></div></div>
    ${zusage.trainerKarte(t, ctx)}
    <div class="raster">
      <section class="karte"><h2>Verfügbarkeit</h2>
        <p><strong>${k.length - fehlen.length}</strong> von ${k.length} verfügbar</p>
        ${fehlen.length ? `<ul class="spieler-liste weg">${fehlen.map((s) => `<li><span class="nr">${s.nr ?? ''}</span>${esc(kurzname(s))}<em>${esc(status(t, s).grund)}</em></li>`).join('')}</ul>` : '<p class="grau">Alle dabei.</p>'}
        <a class="knopf klein zweit" href="#/spiele/aufstellung/${t.id}">Zur Aufstellung</a></section>
      <section class="karte"><h2>Freigabe für Spieler & Eltern</h2>
        <p class="grau klein">Der Treffpunkt wird immer freigegeben. Was soll zusätzlich sichtbar sein?</p>
        <div class="optionen">${Object.entries(FREIGABE).map(([w, l]) => `<label class="option"><input type="radio" name="freigabe" value="${w}" ${freigabe === w ? 'checked' : ''}> ${l}</label>`).join('')}</div></section>
    </div>
    <section class="karte"><h2>Gegner & Taktik (nur Trainerteam)</h2>
      <textarea class="notiz" rows="4" placeholder="Stärken/Schwächen des Gegners, Standards, Matchplan">${esc(t.notiz)}</textarea>
      <button class="knopf klein zweit" data-a="notiz">Speichern</button></section>
    <section class="vorschau"><h2 class="zwischen">So sehen es Spieler & Eltern</h2>${spielerAnsicht}</section>`;

  el.onchange = async (e) => {
    if (e.target.name !== 'freigabe') return;
    try {
      await speichere('tz_termin', { ...t, freigabe: e.target.value });
      hinweis('Freigabe gespeichert');
      if (e.target.value !== 'treffpunkt' && e.target.value !== t.freigabe) {
        await benachrichtigen(ctx, { art: 'aufstellung', titel: `⚽ ${ctx.team.name}: ${e.target.value === 'startelf' ? 'Startelf' : 'Kader'} für ${datumKurz(t.datum)} ist da`, text: `${titel(t)} · Treffpunkt ${t.treffpunkt ? uhr(t.treffpunkt) + ' Uhr' : 'folgt'}`, url: `#/spiele/vorbereitung/${t.id}`, tag: `aufstellung-${t.id}` });
      }
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
  el.onclick = async (e) => {
    if (await zusage.klick(e, ctx)) return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'erinnern') return zusage.erinnern(t, ctx);
    try {
      if (b.dataset.a === 'notiz') { await speichere('tz_termin', { ...t, notiz: el.querySelector('.notiz').value }); return hinweis('Gespeichert'); }
      if (b.dataset.a === 'absagen') {
        await speichere('tz_termin', { ...t, abgesagt: !t.abgesagt });
        await benachrichtigen(ctx, { art: 'termin', titel: `⚽ ${ctx.team.name}: Spiel ${t.abgesagt ? 'findet doch statt' : 'abgesagt'}`, text: `${titel(t)} · ${datumLang(t.datum)}, ${uhr(t.beginn)} Uhr`, url: `#/spiele/vorbereitung/${t.id}`, tag: `termin-${t.id}` });
        return ctx.neu();
      }
      if (b.dataset.a === 'teilen') {
        let text = `⚽ ${ctx.team.name}: ${titel(t)}\n${datumLang(t.datum)}, Anstoß ${uhr(t.beginn)} Uhr\nTreffpunkt: ${t.treffpunkt ? uhr(t.treffpunkt) + ' Uhr' : 'folgt'}, ${t.ort || ''}`;
        if (freigabe !== 'treffpunkt') text += `\n\nKader: ${imKader.map(kurzname).join(', ')}`;
        return teilen('Spielinfo teilen', text, `${location.origin}${location.pathname}#/spiele/vorbereitung/${t.id}`);
      }
      if (b.dataset.a === 'bearbeiten') {
        const w = await formular('Spiel bearbeiten', [...terminFelder('spiel'), { name: 'push', label: '🔔 Mannschaft über Änderungen von Datum, Zeit, Treffpunkt oder Ort benachrichtigen', typ: 'haken' }], { ...t, heim: String(t.heim), push: true }, { loeschen: true });
        if (!w) return;
        if (w._loeschen) { await entferne('tz_termin', t); location.hash = '#/spiele/spielplan'; return; }
        const { push, ...rest } = w;
        const neu = { ...t, ...rest, heim: rest.heim !== 'false' };
        await speichere('tz_termin', neu); hinweis('Gespeichert');
        const geaendert = neu.datum !== t.datum || uhr(neu.beginn) !== uhr(t.beginn) || uhr(neu.treffpunkt) !== uhr(t.treffpunkt) || (neu.ort || '') !== (t.ort || '');
        if (push && geaendert) await benachrichtigen(ctx, { art: 'termin', titel: `⚽ ${ctx.team.name}: Spiel geändert`, text: `${titel(neu)} · ${datumLang(neu.datum)}, Anstoß ${uhr(neu.beginn)} Uhr${neu.treffpunkt ? ', Treffpunkt ' + uhr(neu.treffpunkt) + ' Uhr' : ''}`, url: `#/spiele/vorbereitung/${t.id}`, tag: `termin-${t.id}` });
        ctx.neu();
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Aufstellung ----------
export function aufstellung(el, ctx) {
  const t = spielWaehlen(ctx);
  if (!t) { el.innerHTML = leer('Noch kein Spiel angelegt.'); return; }
  const form = ctx.team.spielform || 11;
  const vorlagen = FORMATIONEN[form] || FORMATIONEN[11];
  const a = { formation: Object.keys(vorlagen)[0], slots: [], nicht: [], ...(t.aufstellung || {}) };
  if (!vorlagen[a.formation]) a.formation = Object.keys(vorlagen)[0];
  const pos = vorlagen[a.formation];
  const k = kader(ctx.team.id);
  const belegt = new Set(a.slots.filter(Boolean));
  const bank = k.filter((s) => !belegt.has(s.id) && !a.nicht.includes(s.id));
  const nicht = k.filter((s) => a.nicht.includes(s.id));
  const sichern = (neu) => speichere('tz_termin', { ...t, aufstellung: { ...a, ...neu } }).then(() => ctx.neu()).catch(fehlerZeigen);

  el.innerHTML = `${spielKopf(t, ctx, 'aufstellung')}
    <div class="werkzeug nicht-drucken"><label class="inline">Formation <select class="formation">${Object.keys(vorlagen).map((f) => `<option ${f === a.formation ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      <div class="aktionen"><button class="knopf klein zweit" data-a="leeren">Leeren</button><button class="knopf klein zweit" data-a="drucken">PDF / Drucken</button></div></div>
    <div class="aufstellung-raster">
      <div class="feld" aria-label="Spielfeld">
        <div class="linie mitte"></div><div class="kreis"></div><div class="strafraum unten"></div><div class="strafraum oben"></div>
        ${pos.map(([p, x, y], i) => { const s = spieler(a.slots[i]); const weg = s && status(t, s).status === 'weg';
          return `<button class="slot ${s ? 'besetzt' : ''} ${weg ? 'warnung' : ''}" style="left:${x}%;bottom:${y}%" data-a="slot" data-i="${i}" aria-label="${p}: ${s ? esc(name(s)) : 'frei'}">
            <span class="punkt">${s ? s.nr ?? '' : '+'}</span><span class="slot-name">${s ? esc(kurzname(s)) : p}</span></button>`; }).join('')}
      </div>
      <div>
        <section class="karte"><h2>Startelf ${belegt.size}/${pos.length}</h2><p class="grau klein">Tippe auf eine Position, um einen Spieler zu setzen.</p></section>
        <section class="karte"><h2>Bank (${bank.length})</h2>${bank.length ? `<ul class="kader-liste">${bank.map((s) => zeileSpieler(s, t, 'raus', 'Nicht im Kader')).join('')}</ul>` : leer('Niemand auf der Bank.')}</section>
        <section class="karte"><h2>Nicht im Kader (${nicht.length})</h2>${nicht.length ? `<ul class="kader-liste">${nicht.map((s) => zeileSpieler(s, t, 'rein', 'In den Kader')).join('')}</ul>` : leer('Alle im Kader.')}</section>
      </div>
    </div>`;

  el.querySelector('.formation').onchange = (e) => sichern({ formation: e.target.value, slots: [] });
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const x = b.dataset.a;
    if (x === 'drucken') return window.print();
    if (x === 'leeren') return sichern({ slots: [] });
    if (x === 'raus') return sichern({ nicht: [...a.nicht, b.dataset.s], slots: a.slots.map((id) => (id === b.dataset.s ? null : id)) });
    if (x === 'rein') return sichern({ nicht: a.nicht.filter((id) => id !== b.dataset.s) });
    if (x === 'slot') {
      const i = Number(b.dataset.i);
      const w = await formular(`Position ${pos[i][0]}`, [{ name: 's', label: 'Spieler', typ: 'auswahl', optionen: [['', '— frei —'], ...k.filter((s) => !a.nicht.includes(s.id)).map((s) => {
        const st = status(t, s); const woanders = a.slots.indexOf(s.id);
        return [s.id, `${s.nr ?? ''} ${name(s)} · ${(s.positionen || []).join('/')}${st.status === 'weg' ? ' · fehlt' : ''}${woanders >= 0 && woanders !== i ? ' · steht auf ' + pos[woanders]?.[0] : ''}`];
      })] }], { s: a.slots[i] || '' }, { speichern: 'Setzen' });
      if (!w) return;
      const slots = [...a.slots]; while (slots.length < pos.length) slots.push(null);
      const alt = slots.indexOf(w.s);
      if (w.s && alt >= 0) slots[alt] = slots[i]; // tauschen
      slots[i] = w.s || null;
      sichern({ slots });
    }
  };
}

function zeileSpieler(s, t, aktion, label) {
  const st = status(t, s);
  return `<li><span class="nr">${s.nr ?? ''}</span><span class="wer"><strong>${esc(name(s))}</strong><small>${esc((s.positionen || []).join(', '))}${st.status === 'weg' ? ' · fehlt: ' + esc(st.grund) : ''}</small></span>
    <button class="knopf mini-text zweit nicht-drucken" data-a="${aktion}" data-s="${s.id}">${label}</button></li>`;
}

// ---------- Spielbericht ----------
export function bericht(el, ctx) {
  const t = spielWaehlen(ctx, true);
  if (!t) { el.innerHTML = leer('Noch kein Spiel gespielt.'); return; }
  const a = t.aufstellung || {};
  const tore = a.tore || {};
  const k = kader(ctx.team.id).filter((s) => !(a.nicht || []).includes(s.id));
  el.innerHTML = `${spielKopf(t, ctx, 'bericht')}
    <form class="karte bericht">
      <h2>Ergebnis</h2>
      <div class="ergebnis-eingabe"><label>SV Soltau<input type="number" name="wir" min="0" max="99" value="${t.tore_wir ?? ''}"></label><span>:</span>
      <label>${esc(t.gegner)}<input type="number" name="gegner" min="0" max="99" value="${t.tore_gegner ?? ''}"></label></div>
      <h2>Torschützen</h2>
      <ul class="tor-liste">${k.map((s) => `<li><span>${esc(name(s))}</span><input type="number" min="0" max="20" name="tor-${s.id}" value="${tore[s.id] || ''}" aria-label="Tore ${esc(s.vorname)}"></li>`).join('')}</ul>
      <h2>Notizen zum Spiel</h2>
      <textarea name="text" rows="4">${esc(a.bericht || '')}</textarea>
      <div class="knoepfe"><button class="knopf" type="submit">Bericht speichern</button><a class="knopf zweit" href="#/spieler/bewertung">Spieler bewerten</a></div>
    </form>`;
  el.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const neu = {};
    k.forEach((s) => { const n = Number(f['tor-' + s.id].value); if (n > 0) neu[s.id] = n; });
    try {
      await speichere('tz_termin', { ...t, tore_wir: f.wir.value === '' ? null : Number(f.wir.value), tore_gegner: f.gegner.value === '' ? null : Number(f.gegner.value), aufstellung: { ...a, tore: neu, bericht: f.text.value } });
      hinweis('Bericht gespeichert'); ctx.neu();
    } catch (x) { fehlerZeigen(x); }
  };
  el.onclick = null;
}
