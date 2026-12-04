// Training: Kalender, Einheit (Anwesenheit + Ablauf), Übungen, Analyse, Plätze & Belegung.
import { liste, eins, speichere, speichereViele, entferne, belegung } from '../daten.js';
import { esc, formular, bestaetigen, hinweis, leer, fehlerZeigen } from '../ui.js';
import { heute, plusTage, montag, datumLang, datumKurz, uhr, kw, WOCHENTAGE, saisonStart, ausIso } from '../zeit.js';
import { kader, termine, naechster, status, beteiligung, name, STATUS } from '../logik.js';
import { GRUNDSTOCK, SCHWERPUNKTE } from '../grundstock.js';
import { icon } from '../icons.js';
import * as zusage from './zusage.js';
import { benachrichtigen } from './push.js';

let woche = montag(heute());
let belegWoche = montag(heute());
let filterSchwerpunkt = '';
let suche = '';
let zeitraum = 'saison';

const plaetze = () => liste('tz_platz').map((p) => p.name).sort();
const zeitText = (t) => `${uhr(t.beginn)}${t.ende ? '–' + uhr(t.ende) : ''} Uhr`;

export const terminFelder = (art) => [
  { name: 'datum', label: 'Datum', typ: 'datum', pflicht: true },
  { name: 'beginn', label: art === 'spiel' ? 'Anstoß' : 'Beginn', typ: 'zeit', pflicht: true },
  ...(art === 'spiel'
    ? [{ name: 'treffpunkt', label: 'Treffpunkt (Uhrzeit)', typ: 'zeit' }, { name: 'gegner', label: 'Gegner', pflicht: true },
      { name: 'heim', label: 'Spielort', typ: 'auswahl', optionen: [['true', 'Heimspiel'], ['false', 'Auswärtsspiel']] },
      { name: 'wettbewerb', label: 'Wettbewerb', liste: ['Punktspiel', 'Pokal', 'Testspiel', 'Turnier', 'Hallenturnier'] }]
    : [{ name: 'ende', label: 'Ende', typ: 'zeit' }, { name: 'titel', label: 'Schwerpunkt / Titel', platzhalter: 'z. B. Passspiel' }]),
  { name: 'ort', label: 'Ort / Platz', liste: plaetze() },
  { name: 'intensitaet', label: 'Intensität / Belastung (1 = locker, 10 = maximal)', typ: 'regler', min: 1, max: 10, standard: art === 'spiel' ? 8 : 5 },
];

function terminKarte(t, ctx) {
  const ziel = t.art === 'spiel' ? `#/spiele/vorbereitung/${t.id}` : `#/training/einheit/${t.id}`;
  const titel = t.art === 'spiel' ? `${t.heim ? 'Heim' : 'Auswärts'} gegen ${t.gegner}` : t.titel || 'Training';
  return `<a class="termin-zeile ${t.abgesagt ? 'abgesagt' : ''} ${t.art}" href="${ziel}">
    <span class="art-symbol">${icon(t.art === 'spiel' ? 'ball' : 'pfeife')}</span>
    <span class="termin-text"><strong>${esc(titel)}</strong><small>${zeitText(t)} · ${esc(t.ort || 'Ort offen')}${t.abgesagt ? ' · ABGESAGT' : ''}</small></span>
    ${ctx.trainer && !t.abgesagt ? zusage.stand(t, ctx) : ''}
    ${!ctx.trainer && !t.abgesagt ? (ctx.meineSpieler || []).map((s) => `<span class="zahl-marke">${esc(s.vorname)}: ${zusage.kurzStatus(t, s)}</span>`).join('') : ''}
  </a>`;
}

// ---------- Kalender ----------
export function kalender(el, ctx) {
  const bis = plusTage(woche, 6);
  const alle = termine(ctx.team.id).filter((t) => t.datum >= woche && t.datum <= bis);
  const tage = [...Array(7)].map((_, i) => plusTage(woche, i));
  el.innerHTML = `
    <div class="werkzeug">
      <div class="blaettern"><button class="knopf klein zweit" data-a="zurueck" aria-label="Vorige Woche">‹</button>
        <strong>KW ${kw(woche)} · ${datumKurz(woche)} – ${datumKurz(bis)}</strong>
        <button class="knopf klein zweit" data-a="vor" aria-label="Nächste Woche">›</button>
        <button class="knopf klein leise" data-a="heute">Heute</button></div>
      ${ctx.trainer ? `<div class="aktionen"><button class="knopf klein" data-a="neu">+ Training</button><button class="knopf klein zweit" data-a="serie">+ Trainingsserie</button></div>` : ''}
    </div>
    ${tage.map((d) => {
      const ts = alle.filter((t) => t.datum === d);
      return `<section class="tag ${d === heute() ? 'ist-heute' : ''}"><h3>${esc(datumLang(d))}</h3>${ts.length ? ts.map((t) => terminKarte(t, ctx)).join('') : '<p class="leer klein">Kein Termin</p>'}</section>`;
    }).join('')}`;

  el.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'zurueck') { woche = plusTage(woche, -7); return ctx.neu(); }
    if (a === 'vor') { woche = plusTage(woche, 7); return ctx.neu(); }
    if (a === 'heute') { woche = montag(heute()); return ctx.neu(); }
    try {
      if (a === 'neu') {
        const w = await formular('Training anlegen', terminFelder('training'), { datum: heute(), beginn: '17:00', ende: '18:30', titel: '' });
        if (!w) return;
        await speichere('tz_termin', leererTermin(ctx.team.id, 'training', w));
        woche = montag(w.datum); hinweis('Training angelegt'); ctx.neu();
      }
      if (a === 'serie') await serieAnlegen(ctx);
    } catch (f) { fehlerZeigen(f); }
  };
}

export const leererTermin = (teamId, art, w) => ({
  mannschaft_id: teamId, art, datum: w.datum, beginn: w.beginn, ende: w.ende || null, ort: w.ort || '', titel: w.titel || '',
  serie: w.serie || null, gegner: w.gegner || '', heim: w.heim !== 'false' && w.heim !== false, wettbewerb: w.wettbewerb || '',
  treffpunkt: w.treffpunkt || null, intensitaet: w.intensitaet ?? null, tore_wir: null, tore_gegner: null, freigabe: 'treffpunkt', ablauf: [], aufstellung: {}, notiz: '', abgesagt: false,
});

async function serieAnlegen(ctx) {
  const w = await formular('Trainingsserie anlegen', [
    { name: 'tage', label: 'Wochentage', typ: 'mehrfach', optionen: WOCHENTAGE.map((t, i) => [String(i), t.slice(0, 2)]) },
    { name: 'beginn', label: 'Beginn', typ: 'zeit', pflicht: true },
    { name: 'ende', label: 'Ende', typ: 'zeit', pflicht: true },
    { name: 'ort', label: 'Ort / Platz', liste: plaetze() },
    { name: 'von', label: 'Von', typ: 'datum', pflicht: true },
    { name: 'bis', label: 'Bis', typ: 'datum', pflicht: true, hilfe: 'z. B. bis zu den Sommerferien' },
  ], { tage: ['1', '3'], beginn: '17:00', ende: '18:30', von: heute(), bis: plusTage(heute(), 90) }, { speichern: 'Serie anlegen' });
  if (!w) return;
  if (!w.tage.length) return hinweis('Bitte mindestens einen Wochentag wählen');
  if (w.bis < w.von || plusTage(w.von, 400) < w.bis) return hinweis('Zeitraum prüfen (höchstens etwa ein Jahr)');
  const serie = 's' + Date.now().toString(36);
  const neu = [];
  const vorhanden = new Set(termine(ctx.team.id, 'training').map((x) => x.datum + uhr(x.beginn)));
  for (let d = w.von; d <= w.bis; d = plusTage(d, 1)) {
    if (w.tage.includes(String((ausIso(d).getDay() + 6) % 7)) && !vorhanden.has(d + w.beginn)) neu.push(leererTermin(ctx.team.id, 'training', { ...w, datum: d, serie }));
  }
  await speichereViele('tz_termin', neu);
  hinweis(`${neu.length} Trainings angelegt`);
  woche = montag(w.von); ctx.neu();
}

// ---------- Einheit ----------
export function einheit(el, ctx) {
  const t = (ctx.param && eins('tz_termin', { id: ctx.param })) || naechster(ctx.team.id, 'training');
  if (!t) { el.innerHTML = leer('Noch kein Training geplant. Lege im Trainingskalender eine Trainingsserie an.'); return; }
  const k = kader(ctx.team.id);
  const stat = k.map((s) => ({ s, ...status(t, s) }));
  const zahl = (x) => stat.filter((z) => z.status === x).length;
  const minuten = (t.ablauf || []).reduce((n, u) => n + (Number(u.minuten) || 0), 0);
  const min = (z) => Number(uhr(z).slice(0, 2)) * 60 + Number(uhr(z).slice(3));
  const geplant = t.beginn && t.ende ? min(t.ende) - min(t.beginn) : null;
  const vorher = termine(ctx.team.id, 'training').filter((x) => x.datum < t.datum).pop();
  const nachher = termine(ctx.team.id, 'training').find((x) => x.datum > t.datum);

  el.innerHTML = `
    <section class="karte termin-kopf druck-kopf">
      <div class="blaettern">
        ${vorher ? `<a class="knopf klein zweit" href="#/training/einheit/${vorher.id}" aria-label="Voriges Training">‹</a>` : ''}
        <div><p class="ueberzeile">${t.abgesagt ? 'Abgesagt' : 'Training'} · ${esc(ctx.team.name)}</p>
        <h2>${esc(t.titel || 'Training')}</h2>
        <p>${esc(datumLang(t.datum))} · ${zeitText(t)}</p><p class="grau">${icon('ort')} ${esc(t.ort || 'Ort offen')}${ctx.trainer ? ` · Intensität ${t.intensitaet || 5}/10` : ''}</p></div>
        ${nachher ? `<a class="knopf klein zweit" href="#/training/einheit/${nachher.id}" aria-label="Nächstes Training">›</a>` : ''}
      </div>
      ${ctx.trainer ? `<div class="aktionen nicht-drucken">
        <button class="knopf klein zweit" data-a="bearbeiten">Bearbeiten</button>
        <button class="knopf klein zweit" data-a="absagen">${t.abgesagt ? 'Wieder ansetzen' : 'Absagen'}</button>
        <button class="knopf klein zweit" data-a="drucken">PDF / Drucken</button></div>` : ''}
    </section>
    ${ctx.trainer ? `
    ${zusage.trainerKarte(t, ctx)}
    <section class="karte">
      <div class="karte-kopf"><h2>Anwesenheit</h2><span class="grau">${zahl('da')} dabei · ${zahl('individuell')} individuell · ${zahl('weg')} fehlen</span></div>
      <p class="grau klein nicht-drucken">Wer nichts einträgt, ist dabei. Absagen und Abwesenheiten werden automatisch übernommen. Nach dem Training hier eintragen, wer wirklich da war.</p>
      <ul class="anwesenheit">${stat.map(({ s, status: st, grund, manuell }) => `
        <li><span class="nr">${s.nr ?? ''}</span><span class="wer"><strong>${esc(name(s))}</strong><small>${esc((s.positionen || []).join(', '))}${grund ? ' · ' + esc(grund) : ''} · ${zusage.kurzStatus(t, s)}</small></span>
        <span class="umschalter" role="group" aria-label="Status ${esc(s.vorname)}">${Object.entries(STATUS).map(([w, l]) => `<button data-a="status" data-s="${s.id}" data-w="${w}" class="${st === w ? 'an' : ''}" aria-pressed="${st === w}">${l}</button>`).join('')}</span>
        ${manuell ? `<button class="mini nicht-drucken" data-a="reset" data-s="${s.id}" title="Eigenen Eintrag entfernen">↺</button>` : ''}</li>`).join('')}</ul>
    </section>
    <section class="karte">
      <div class="karte-kopf"><h2>Ablauf</h2><span class="grau">${minuten} Min.${geplant ? ` von ${geplant} Min.` : ''}</span></div>
      ${(t.ablauf || []).length ? `<ol class="ablauf">${t.ablauf.map((u, i) => `<li><div><strong>${esc(u.titel)}</strong> <span class="grau">· ${u.minuten} Min.</span>${u.material ? `<small>Material: ${esc(u.material)}</small>` : ''}${u.beschreibung ? `<small>${esc(u.beschreibung)}</small>` : ''}</div>
        <span class="nicht-drucken reihe-knoepfe"><button class="mini" data-a="hoch" data-i="${i}" aria-label="nach oben">↑</button><button class="mini" data-a="runter" data-i="${i}" aria-label="nach unten">↓</button><button class="mini" data-a="weg" data-i="${i}" aria-label="entfernen">✕</button></span></li>`).join('')}</ol>` : leer('Noch keine Übungen im Ablauf.')}
      <button class="knopf klein zweit nicht-drucken" data-a="uebung">+ Übung hinzufügen</button>
    </section>
    <section class="karte">
      <h2>Notizen</h2>
      <textarea class="notiz" rows="3" placeholder="z. B. Schwerpunkt, Beobachtungen, Material">${esc(t.notiz)}</textarea>
      <button class="knopf klein zweit nicht-drucken" data-a="notiz">Notiz speichern</button>
    </section>` : spielerSicht(t, ctx)}`;

  el.onclick = async (e) => {
    if (await zusage.klick(e, ctx)) return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    try {
      if (a === 'erinnern') return zusage.erinnern(t, ctx);
      if (a === 'status') {
        await speichere('tz_teilnahme', { termin_id: t.id, spieler_id: b.dataset.s, mannschaft_id: ctx.team.id, status: b.dataset.w });
        return ctx.neu();
      }
      if (a === 'reset') { await entferne('tz_teilnahme', { termin_id: t.id, spieler_id: b.dataset.s }); return ctx.neu(); }
      if (a === 'drucken') return window.print();
      if (a === 'absagen') {
        await speichere('tz_termin', { ...t, abgesagt: !t.abgesagt });
        hinweis(t.abgesagt ? 'Training findet wieder statt' : 'Training abgesagt');
        await benachrichtigen(ctx, { art: 'termin', titel: `⚽ ${ctx.team.name}: Training ${t.abgesagt ? 'findet doch statt' : 'abgesagt'}`, text: `${datumLang(t.datum)}, ${zeitText(t)}${t.abgesagt ? ' · ' + (t.ort || '') : ''}`, url: `#/training/einheit/${t.id}`, tag: `termin-${t.id}` });
        return ctx.neu();
      }
      if (a === 'notiz') { await speichere('tz_termin', { ...t, notiz: el.querySelector('.notiz').value }); return hinweis('Gespeichert'); }
      if (['hoch', 'runter', 'weg'].includes(a)) {
        const l = [...t.ablauf]; const i = Number(b.dataset.i);
        if (a === 'weg') l.splice(i, 1);
        else { const j = a === 'hoch' ? i - 1 : i + 1; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; }
        await speichere('tz_termin', { ...t, ablauf: l }); return ctx.neu();
      }
      if (a === 'uebung') {
        const alle = [...GRUNDSTOCK, ...liste('tz_uebung')];
        const w = await formular('Übung hinzufügen', [
          { name: 'id', label: 'Übung', typ: 'auswahl', optionen: alle.map((u) => [u.id, `${u.schwerpunkt}: ${u.titel} (${u.minuten} Min.)`]) },
          { name: 'minuten', label: 'Dauer in Minuten (leer = Vorgabe)', typ: 'zahl', min: 1, max: 120 },
        ], {}, { speichern: 'Hinzufügen' });
        if (!w) return;
        const u = alle.find((x) => x.id === w.id);
        await speichere('tz_termin', { ...t, ablauf: [...(t.ablauf || []), { uebung_id: u.id, titel: u.titel, minuten: w.minuten || u.minuten, material: u.material, beschreibung: u.beschreibung }] });
        return ctx.neu();
      }
      if (a === 'bearbeiten') {
        const w = await formular('Training bearbeiten', [...terminFelder('training'),
          ...(t.serie ? [{ name: 'alle', label: 'Uhrzeit und Ort auch für alle folgenden Trainings dieser Serie übernehmen', typ: 'haken' }] : []),
          { name: 'push', label: '🔔 Mannschaft über Änderungen von Datum, Zeit oder Ort benachrichtigen', typ: 'haken' }], { ...t, push: true }, { loeschen: true });
        if (!w) return;
        const folgende = t.serie ? termine(ctx.team.id, 'training').filter((x) => x.serie === t.serie && x.datum > t.datum) : [];
        if (w._loeschen) {
          const auchFolgende = folgende.length && await bestaetigen(`Auch die ${folgende.length} folgenden Trainings dieser Serie löschen?`, 'Ja, alle folgenden');
          for (const x of [t, ...(auchFolgende ? folgende : [])]) await entferne('tz_termin', x);
          hinweis('Gelöscht'); location.hash = '#/training/kalender'; return;
        }
        const { alle, push, ...rest } = w;
        await speichere('tz_termin', { ...t, ...rest });
        if (alle && folgende.length) await speichereViele('tz_termin', folgende.map((x) => ({ ...x, beginn: rest.beginn, ende: rest.ende, ort: rest.ort })));
        hinweis('Gespeichert');
        const geaendert = rest.datum !== t.datum || uhr(rest.beginn) !== uhr(t.beginn) || uhr(rest.ende) !== uhr(t.ende) || (rest.ort || '') !== (t.ort || '');
        if (push && geaendert) {
          const neu = { ...t, ...rest };
          await benachrichtigen(ctx, { art: 'termin', titel: `⚽ ${ctx.team.name}: Training geändert${alle && folgende.length ? ' (ab sofort)' : ''}`, text: `${datumLang(neu.datum)}, ${zeitText(neu)} · ${neu.ort || 'Ort offen'}`, url: `#/training/einheit/${t.id}`, tag: `termin-${t.id}` });
        }
        ctx.neu();
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

function spielerSicht(t, ctx) {
  return ((ctx.meineSpieler || []).map((s) => `<section class="karte"><div class="karte-kopf"><h2>${esc(name(s))}</h2></div>
      ${zusage.knoepfe(t, s, ctx)}</section>`).join('') || leer('Deinem Konto ist noch kein Spieler zugeordnet.'))
    + `<section class="karte"><h2>Wer kommt?</h2>${zusage.teilnehmer(t, ctx)}</section>`;
}

// ---------- Übungen ----------
export function uebungen(el, ctx) {
  const eigene = liste('tz_uebung');
  const alle = [...eigene, ...GRUNDSTOCK]
    .filter((u) => !filterSchwerpunkt || u.schwerpunkt === filterSchwerpunkt)
    .filter((u) => !suche || (u.titel + ' ' + u.beschreibung).toLowerCase().includes(suche.toLowerCase()));
  el.innerHTML = `
    <div class="werkzeug">
      <input type="search" class="suche" placeholder="Übung suchen" value="${esc(suche)}" aria-label="Übung suchen">
      ${ctx.trainer ? '<button class="knopf klein" data-a="neu">+ Eigene Übung</button>' : ''}
    </div>
    <div class="chips-filter">${['', ...SCHWERPUNKTE].map((s) => `<button data-a="filter" data-w="${esc(s)}" class="${filterSchwerpunkt === s ? 'an' : ''}">${esc(s || 'Alle')}</button>`).join('')}</div>
    <p class="grau klein">${alle.length} Übungen · ${eigene.length} eigene, ${GRUNDSTOCK.length} aus dem Grundstock</p>
    ${alle.map((u) => `<details class="karte uebung"><summary><span><strong>${esc(u.titel)}</strong><small>${esc(u.schwerpunkt)} · ${u.minuten} Min.${u.grundstock ? ' · Grundstock' : u.mannschaft_id ? '' : ' · Verein'}</small></span></summary>
      <p>${esc(u.beschreibung)}</p>${u.material ? `<p class="grau">Material: ${esc(u.material)}</p>` : ''}
      ${u.video ? `<p><a href="${esc(u.video)}" target="_blank" rel="noopener">Video ansehen</a></p>` : ''}
      ${ctx.trainer && !u.grundstock && (u.mannschaft_id || ctx.vereinsweit) ? `<button class="knopf klein zweit" data-a="bearbeiten" data-id="${u.id}">Bearbeiten</button>` : ''}
    </details>`).join('') || leer('Keine Übung gefunden.')}`;

  const s = el.querySelector('.suche');
  s.oninput = () => { suche = s.value; const pos = s.selectionStart; uebungen(el, ctx); const n = el.querySelector('.suche'); n.focus(); n.setSelectionRange(pos, pos); };
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'filter') { filterSchwerpunkt = b.dataset.w; return ctx.neu(); }
    const alt = b.dataset.id ? eigene.find((u) => u.id === b.dataset.id) : null;
    const w = await formular(alt ? 'Übung bearbeiten' : 'Eigene Übung', [
      { name: 'titel', label: 'Name', pflicht: true },
      { name: 'schwerpunkt', label: 'Schwerpunkt', typ: 'auswahl', optionen: SCHWERPUNKTE.map((x) => [x, x]) },
      { name: 'minuten', label: 'Dauer (Minuten)', typ: 'zahl', min: 1, max: 120 },
      { name: 'material', label: 'Material' },
      { name: 'beschreibung', label: 'Ablauf / Beschreibung', typ: 'text-lang', zeilen: 5 },
      { name: 'video', label: 'Video-Link (optional)', platzhalter: 'https://' },
      ...(ctx.vereinsweit ? [{ name: 'verein', label: 'Für alle Mannschaften des Vereins freigeben', typ: 'haken' }] : []),
    ], alt ? { ...alt, verein: !alt.mannschaft_id } : { minuten: 15 }, { loeschen: Boolean(alt) });
    if (!w) return;
    try {
      if (w._loeschen) { await entferne('tz_uebung', alt); return ctx.neu(); }
      const { verein, ...rest } = w;
      if (rest.video && !/^https?:\/\//.test(rest.video)) rest.video = '';
      await speichere('tz_uebung', { ...(alt || {}), ...rest, minuten: rest.minuten || 10, mannschaft_id: verein ? null : ctx.team.id });
      hinweis('Gespeichert'); ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Analyse ----------
export function analyse(el, ctx) {
  const von = zeitraum === 'saison' ? saisonStart() : plusTage(heute(), zeitraum === '4w' ? -28 : -91);
  const daten = beteiligung(ctx.team.id, von).sort((a, b) => (b.quote ?? -1) - (a.quote ?? -1));
  const n = daten[0]?.gesamt || 0;
  const schnitt = daten.length && n ? Math.round(daten.reduce((x, d) => x + d.quote, 0) / daten.length) : null;
  el.innerHTML = `
    <div class="werkzeug"><label class="inline">Zeitraum
      <select class="zeitraum"><option value="saison" ${zeitraum === 'saison' ? 'selected' : ''}>Ganze Saison</option><option value="4w" ${zeitraum === '4w' ? 'selected' : ''}>Letzte 4 Wochen</option><option value="3m" ${zeitraum === '3m' ? 'selected' : ''}>Letzte 3 Monate</option></select></label></div>
    <div class="raster drei">
      <section class="karte kennzahl"><span>Trainings</span><strong>${n}</strong></section>
      <section class="karte kennzahl"><span>Ø Beteiligung</span><strong>${schnitt ?? '–'}${schnitt != null ? ' %' : ''}</strong></section>
      <section class="karte kennzahl"><span>Spieler</span><strong>${daten.length}</strong></section>
    </div>
    <section class="karte">
      <div class="karte-kopf"><h2>Beteiligung je Spieler</h2>
      <span class="legende"><i class="l-da"></i>Teamtraining <i class="l-ind"></i>Individuell <i class="l-weg"></i>Gefehlt</span></div>
      ${n ? `<ul class="balken-liste">${daten.map((d) => `<li><span class="wer">${esc(name(d.spieler))}</span>
        <span class="stapel" aria-label="${d.da} Teamtraining, ${d.individuell} individuell, ${d.weg} gefehlt">
          <i class="l-da" style="width:${(d.da / n) * 100}%"></i><i class="l-ind" style="width:${(d.individuell / n) * 100}%"></i><i class="l-weg" style="width:${(d.weg / n) * 100}%"></i></span>
        <span class="werte">${d.quote} %<small>${d.da}/${d.individuell}/${d.weg}</small></span></li>`).join('')}</ul>` : leer('Im Zeitraum gab es noch keine Trainings.')}
    </section>`;
  el.querySelector('.zeitraum').onchange = (e) => { zeitraum = e.target.value; ctx.neu(); };
}

// ---------- Plätze & Belegung ----------
export async function plaetzeSeite(el, ctx) {
  const bis = plusTage(belegWoche, 6);
  el.innerHTML = '<p class="laden-text">Belegung wird geladen …</p>';
  let alle;
  try { alle = await belegung(belegWoche, bis); } catch (f) { fehlerZeigen(f); alle = []; }
  const teams = Object.fromEntries(liste('tz_mannschaft').map((m) => [m.id, m.name]));
  const orte = [...new Set([...plaetze(), ...alle.map((t) => t.ort).filter((o) => o && o !== 'Auswärts')])];
  const minuten = (z) => (z ? Number(uhr(z).slice(0, 2)) * 60 + Number(uhr(z).slice(3)) : 0);
  const konflikt = (a, b) => a.id !== b.id && a.ort === b.ort && a.datum === b.datum && minuten(a.beginn) < minuten(b.ende || b.beginn) + (b.ende ? 0 : 90) && minuten(b.beginn) < minuten(a.ende || a.beginn) + (a.ende ? 0 : 90);
  el.innerHTML = `
    <div class="werkzeug"><div class="blaettern"><button class="knopf klein zweit" data-a="zurueck" aria-label="Vorige Woche">‹</button>
      <strong>KW ${kw(belegWoche)} · ${datumKurz(belegWoche)} – ${datumKurz(bis)}</strong>
      <button class="knopf klein zweit" data-a="vor" aria-label="Nächste Woche">›</button></div>
      ${ctx.vereinsweit ? '<button class="knopf klein zweit" data-a="platz">Plätze verwalten</button>' : ''}</div>
    <p class="grau klein">Belegung aller Mannschaften. ⚠ = Überschneidung auf demselben Platz.</p>
    ${[...Array(7)].map((_, i) => {
      const d = plusTage(belegWoche, i);
      const tag = alle.filter((t) => t.datum === d && t.ort && t.ort !== 'Auswärts');
      if (!tag.length) return '';
      return `<section class="karte"><h2>${esc(datumLang(d))}</h2><div class="belegung">${orte.map((o) => {
        const hier = tag.filter((t) => t.ort === o).sort((a, b) => minuten(a.beginn) - minuten(b.beginn));
        return hier.length ? `<div class="platz"><h3>${esc(o)}</h3><ul>${hier.map((t) => `<li class="${t.mannschaft_id === ctx.team.id ? 'eigen' : ''}">
          <span>${uhr(t.beginn)}${t.ende ? '–' + uhr(t.ende) : ''}</span><strong>${esc(teams[t.mannschaft_id] || '?')}</strong><small>${t.art === 'spiel' ? 'Spiel' + (t.gegner ? ' · ' + esc(t.gegner) : '') : 'Training'}</small>
          ${hier.some((x) => konflikt(t, x)) ? '<em title="Überschneidung">⚠</em>' : ''}</li>`).join('')}</ul></div>` : '';
      }).join('')}</div></section>`;
    }).join('') || leer('In dieser Woche ist nichts eingetragen.')}`;
  el.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'zurueck') { belegWoche = plusTage(belegWoche, -7); return ctx.neu(); }
    if (a === 'vor') { belegWoche = plusTage(belegWoche, 7); return ctx.neu(); }
    if (a === 'platz') {
      const w = await formular('Plätze verwalten', [{ name: 'liste', label: 'Ein Platz pro Zeile', typ: 'text-lang', zeilen: 6 }], { liste: plaetze().join('\n') });
      if (!w) return;
      const neu = [...new Set(w.liste.split('\n').map((x) => x.trim()).filter(Boolean))];
      try {
        for (const p of liste('tz_platz')) if (!neu.includes(p.name)) await entferne('tz_platz', p);
        for (const n of neu) if (!liste('tz_platz', { name: n }).length) await speichere('tz_platz', { name: n });
        hinweis('Plätze gespeichert'); ctx.neu();
      } catch (f) { fehlerZeigen(f); }
    }
  };
}
