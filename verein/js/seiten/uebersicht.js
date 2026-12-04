// Übersicht: nächstes Training, nächstes Spiel, Monatskalender, Hinweise.
import { liste, speichere } from '../daten.js';
import { esc, formular, hinweis, fehlerZeigen, euro } from '../ui.js';
import { heute, plusTage, datumLang, datumKurz, uhr, ausIso, isoDatum } from '../zeit.js';
import { kader, termine, naechster, status, name, kurzname, kassenstand, ABWESENHEIT, STATUS } from '../logik.js';
import { icon } from '../icons.js';
import * as zusage from './zusage.js';
import * as kommunikation from './kommunikation.js';
import * as push from './push.js';
import { offeneAufgaben } from './orga.js';
import { ablaufStatus } from './akte.js';
import { erlaubnis } from '../logik.js';

let monat = heute().slice(0, 7);

function terminKarte(t, ueberschrift, ctx) {
  if (!t) return `<section class="karte termin leer-karte"><p class="ueberzeile">${esc(ueberschrift)}</p><p class="grau">Nichts geplant.</p></section>`;
  const ziel = t.art === 'spiel' ? `#/spiele/vorbereitung/${t.id}` : `#/training/einheit/${t.id}`;
  const k = kader(ctx.team.id);
  const dabei = k.filter((s) => status(t, s).status !== 'weg').length;
  return `<a class="karte termin" href="${ziel}">
    <p class="ueberzeile">${esc(ueberschrift)}${t.art === 'spiel' ? ` · ${t.heim ? 'Heim' : 'Auswärts'}` : ''}</p>
    <h3>${esc(t.art === 'spiel' ? `${t.heim ? 'SV Soltau' : t.gegner} – ${t.heim ? t.gegner : 'SV Soltau'}` : t.titel || 'Training')}</h3>
    <p>${esc(datumLang(t.datum))} · ${uhr(t.beginn)}${t.ende ? ` – ${uhr(t.ende)}` : ''} Uhr</p>
    ${t.treffpunkt ? `<p class="grau">Treffpunkt ${uhr(t.treffpunkt)} Uhr</p>` : ''}
    <p class="grau">${icon('ort')} ${esc(t.ort || 'Ort offen')}</p>
    ${ctx.trainer ? `<p class="marke voll inline">${dabei} von ${k.length} dabei</p> ${zusage.stand(t, ctx)}` : ''}
  </a>`;
}

function kalender(ctx) {
  const erster = `${monat}-01`;
  const d0 = ausIso(erster);
  const tage = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const versatz = (d0.getDay() + 6) % 7;
  const alle = termine(ctx.team.id).filter((t) => t.datum.startsWith(monat) && !t.abgesagt);
  let zellen = '<span></span>'.repeat(versatz);
  for (let n = 1; n <= tage; n++) {
    const iso = `${monat}-${String(n).padStart(2, '0')}`;
    const ts = alle.filter((t) => t.datum === iso);
    const ziel = ts.length ? (ts[0].art === 'spiel' ? `#/spiele/vorbereitung/${ts[0].id}` : `#/training/einheit/${ts[0].id}`) : null;
    const inhalt = `${n}<span class="punkte">${ts.map((t) => `<i class="${t.art}"></i>`).join('')}</span>`;
    const klasse = `${iso === heute() ? 'heute' : ''} ${ts.length ? 'hat' : ''}`;
    zellen += ziel ? `<a href="${ziel}" class="${klasse}" title="${esc(ts.map((t) => (t.art === 'spiel' ? 'Spiel: ' + t.gegner : 'Training') + ' ' + uhr(t.beginn)).join(', '))}">${inhalt}</a>` : `<span class="${klasse}">${inhalt}</span>`;
  }
  return `<section class="karte">
    <div class="karte-kopf"><div class="blaettern"><button class="knopf klein zweit" data-a="mz" aria-label="Voriger Monat">‹</button>
      <h2>${d0.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h2>
      <button class="knopf klein zweit" data-a="mv" aria-label="Nächster Monat">›</button></div>
    <span class="legende"><i class="training"></i>Training <i class="spiel"></i>Spiel</span></div>
    <div class="kalender">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => `<b>${w}</b>`).join('')}${zellen}</div>
  </section>`;
}

function anwesenheit(t, ctx) {
  if (!t) return '';
  const k = kader(ctx.team.id).map((s) => ({ s, ...status(t, s) }));
  const da = k.filter((x) => x.status !== 'weg');
  const weg = k.filter((x) => x.status === 'weg');
  return `<section class="karte">
    <div class="karte-kopf"><h2>Nächstes Training · ${datumKurz(t.datum)}</h2><span class="marke voll">${da.length} dabei</span></div>
    <ul class="spieler-liste">${da.map(({ s, status: st }) => `<li><span class="nr">${s.nr ?? ''}</span>${esc(kurzname(s))}<em>${st === 'individuell' ? 'indiv.' : (s.positionen || [])[0] || ''}</em></li>`).join('')}</ul>
    ${weg.length ? `<h3 class="zwischen">Abgemeldet (${weg.length})</h3><ul class="spieler-liste weg">${weg.map(({ s, grund }) => `<li><span class="nr">${s.nr ?? ''}</span>${esc(kurzname(s))}<em>${esc(grund)}</em></li>`).join('')}</ul>` : ''}
  </section>`;
}

function hinweise(ctx) {
  const h = [];
  const k = kader(ctx.team.id);
  const heuteWeg = liste('tz_abwesenheit', { mannschaft_id: ctx.team.id }).filter((a) => a.von <= heute() && a.bis >= heute());
  if (ctx.trainer && heuteWeg.length) h.push(`<li><a href="#/team/abwesenheiten"><strong>${heuteWeg.length} aktuell abwesend</strong><small>${heuteWeg.map((a) => `${esc(kurzname(k.find((s) => s.id === a.spieler_id)))} (${ABWESENHEIT[a.art]})`).join(', ')}</small></a></li>`);
  if (ctx.kasse) { const { stand, offen } = kassenstand(ctx.team.id); h.push(`<li><a href="#/team/kasse"><strong>Kasse: ${euro(stand)}</strong><small>${offen ? euro(offen) + ' offen' : 'Nichts offen'}</small></a></li>`); }
  if (ctx.trainer) {
    const faellig = liste('tz_gespraech', { mannschaft_id: ctx.team.id }).filter((g) => g.wiedervorlage && g.wiedervorlage <= heute());
    if (faellig.length) h.push(`<li><a href="#/spieler/gespraeche"><strong>${faellig.length} Gespräch(e) zur Wiedervorlage</strong></a></li>`);
    const spiel = naechster(ctx.team.id, 'spiel');
    if (spiel && !(spiel.aufstellung?.slots || []).some(Boolean) && spiel.datum <= plusTage(heute(), 7)) h.push(`<li><a href="#/spiele/aufstellung/${spiel.id}"><strong>Aufstellung fürs nächste Spiel fehlt</strong><small>${datumKurz(spiel.datum)} gegen ${esc(spiel.gegner)}</small></a></li>`);
    const aufg = offeneAufgaben(ctx.team.id);
    const ueber = aufg.filter((a) => a.faellig && a.faellig < heute());
    if (aufg.length) h.push(`<li><a href="#/team/aufgaben"><strong>${aufg.length} offene Aufgabe(n)${ueber.length ? `, ${ueber.length} überfällig` : ''}</strong><small>${esc(aufg.slice(0, 2).map((a) => a.titel).join(' · '))}</small></a></li>`);
    const dok = liste('tz_dokument', { mannschaft_id: ctx.team.id }).filter((d) => d.spieler_id && ablaufStatus(d));
    if (dok.length) h.push(`<li><a href="#/team/dokumente"><strong>${dok.length} Dokument(e) laufen ab oder sind abgelaufen</strong><small>z. B. Atteste, Einwilligungen</small></a></li>`);
    const offen = k.filter((x) => !erlaubnis(x).ok);
    if (offen.length) h.push(`<li><a href="#/spieler/spielerlaubnis"><strong>${offen.length} Spieler ohne vollständige Spielerlaubnis</strong><small>Passfoto fehlt/zu alt oder Geschäftsstelle nicht geklärt</small></a></li>`);
    const ohneAblauf = naechster(ctx.team.id, 'training');
    if (ohneAblauf && !(ohneAblauf.ablauf || []).length) h.push(`<li><a href="#/training/einheit/${ohneAblauf.id}"><strong>Nächstes Training hat noch keinen Ablauf</strong><small>${datumKurz(ohneAblauf.datum)}</small></a></li>`);
  }
  if (!ctx.trainer) (ctx.meineSpieler || []).filter((s) => erlaubnis(s).foto !== 'ok').forEach((s) => h.push(`<li><a href="#/profil/mein-kind"><strong>Passfoto für ${esc(s.vorname)} ${erlaubnis(s).foto === 'alt' ? 'ist älter als 6 Monate' : 'fehlt'}</strong><small>Für die Spielerlaubnis bitte ein aktuelles Foto hochladen</small></a></li>`));
  const meine = new Set((ctx.meineSpieler || []).map((s) => s.id));
  const dienste = liste('tz_dienst', { mannschaft_id: ctx.team.id }).filter((d) => meine.has(d.spieler_id));
  const termin = (id) => liste('tz_termin', { id })[0];
  dienste.filter((d) => termin(d.termin_id)?.datum >= heute()).slice(0, 3).forEach((d) => h.push(`<li><a href="#/team/material"><strong>Dienst: ${esc(d.aufgabe)}</strong><small>${datumKurz(termin(d.termin_id).datum)}</small></a></li>`));
  return h.length ? `<section class="karte"><h2>Hinweise</h2><ul class="hinweise">${h.join('')}</ul></section>` : '';
}

function meinKind(ctx) {
  const kommend = termine(ctx.team.id).filter((t) => t.datum >= heute() && !t.abgesagt).slice(0, 6);
  return (ctx.meineSpieler || []).map((s) => `<section class="karte"><div class="karte-kopf"><h2>${esc(name(s))}: Zu- und Absagen</h2></div>
    <p class="grau klein">Bitte für jeden Termin zu- oder absagen. Der Trainer sieht es sofort.</p>
    <ul class="zusage-liste">${kommend.map((t) => `<li><div><strong>${datumKurz(t.datum)} · ${t.art === 'spiel' ? 'Spiel gegen ' + esc(t.gegner) : 'Training'}</strong>
      <small>${uhr(t.beginn)} Uhr${t.treffpunkt ? ' · Treffpunkt ' + uhr(t.treffpunkt) : ''} · ${esc(t.ort || '')}</small></div>
      ${zusage.knoepfe(t, s, ctx)}</li>`).join('') || '<li class="leer">Keine Termine.</li>'}</ul></section>`).join('');
}

export function start(el, ctx) {
  const nt = naechster(ctx.team.id, 'training');
  const ns = naechster(ctx.team.id, 'spiel');
  el.innerHTML = `
    ${push.hinweisKarte()}
    ${kommunikation.neueKarte(ctx)}
    <div class="raster">${terminKarte(nt, 'Nächstes Training', ctx)}${terminKarte(ns, 'Nächstes Spiel', ctx)}</div>
    ${ctx.trainer ? '' : meinKind(ctx)}
    ${hinweise(ctx)}
    <div class="raster">${kalender(ctx)}${ctx.trainer ? anwesenheit(nt, ctx) : ''}</div>`;
  el.onclick = async (e) => {
    if (await zusage.klick(e, ctx)) return;
    if (push.hinweisKlick(e)) return;
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'erinnern') return zusage.erinnern(liste('tz_termin', { id: b.dataset.t })[0], ctx);
    if (b.dataset.a === 'mz' || b.dataset.a === 'mv') {
      const d = ausIso(`${monat}-01`); d.setMonth(d.getMonth() + (b.dataset.a === 'mv' ? 1 : -1));
      monat = isoDatum(d).slice(0, 7); return ctx.neu();
    }
    if (b.dataset.a === 'absagen') {
      const w = await formular('Absagen', [{ name: 'art', label: 'Grund', typ: 'auswahl', optionen: Object.entries(ABWESENHEIT).filter(([k]) => k !== 'sperre' && k !== 'unentschuldigt') }, { name: 'text', label: 'Nachricht an den Trainer (optional)' }], { art: 'krank' }, { speichern: 'Absagen' });
      if (!w) return;
      try {
        await speichere('tz_abwesenheit', { mannschaft_id: ctx.team.id, spieler_id: b.dataset.s, von: b.dataset.d, bis: b.dataset.d, ...w });
        hinweis('Abgesagt – der Trainer sieht es sofort'); ctx.neu();
      } catch (f) { fehlerZeigen(f); }
    }
  };
}
