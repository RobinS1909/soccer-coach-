// Organisation: Aufgaben, Spielstatistik, Belastungssteuerung, Kader-Import (Excel/CSV), Kalender-Abo, Datenschutzanfragen.
import * as daten from '../daten.js';
import { liste, eins, speichere, entferne } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, bestaetigen } from '../ui.js';
import { heute, plusTage, montag, datumZahl, datumKurz, uhr, kw, saisonStart } from '../zeit.js';
import { kader, termine, name, beteiligung, POSITIONEN } from '../logik.js';

// ---------- Aufgaben (Trainerteam) ----------
let erledigteZeigen = false;
export const offeneAufgaben = (teamId) => liste('tz_aufgabe', { mannschaft_id: teamId }).filter((a) => !a.erledigt);

export function aufgaben(el, ctx) {
  const alle = liste('tz_aufgabe', { mannschaft_id: ctx.team.id });
  const offen = alle.filter((a) => !a.erledigt).sort((a, b) => String(a.faellig || '9').localeCompare(String(b.faellig || '9')));
  const fertig = alle.filter((a) => a.erledigt);
  const zeile = (a) => {
    const ueber = !a.erledigt && a.faellig && a.faellig < heute();
    return `<li class="aufgabe ${a.erledigt ? 'erledigt' : ''} ${ueber ? 'ueberfaellig' : ''}">
      <button class="kasten" data-a="haken" data-id="${a.id}" aria-pressed="${a.erledigt}" aria-label="Erledigt: ${esc(a.titel)}">${a.erledigt ? '✓' : ''}</button>
      <button class="link-knopf wer" data-a="bearbeiten" data-id="${a.id}"><strong>${esc(a.titel)}</strong>
        <small>${a.faellig ? (ueber ? 'überfällig seit ' : 'fällig ') + datumZahl(a.faellig) : 'ohne Termin'}${a.zustaendig ? ' · ' + esc(a.zustaendig) : ''}</small></button></li>`;
  };
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">To-dos des Trainerteams – nur für euch sichtbar.</span><button class="knopf klein" data-a="neu">+ Aufgabe</button></div>
    <section class="karte"><h2>Offen (${offen.length})</h2>${offen.length ? `<ul class="aufgaben">${offen.map(zeile).join('')}</ul>` : leer('Alles erledigt.')}</section>
    ${fertig.length ? `<section class="karte"><button class="link-knopf" data-a="zeigen">${erledigteZeigen ? 'Erledigte ausblenden' : `Erledigte anzeigen (${fertig.length})`}</button>
      ${erledigteZeigen ? `<ul class="aufgaben">${fertig.map(zeile).join('')}</ul>` : ''}</section>` : ''}`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const alt = b.dataset.id ? eins('tz_aufgabe', { id: b.dataset.id }) : null;
    try {
      if (b.dataset.a === 'zeigen') { erledigteZeigen = !erledigteZeigen; return ctx.neu(); }
      if (b.dataset.a === 'haken') { await speichere('tz_aufgabe', { ...alt, erledigt: !alt.erledigt }); return ctx.neu(); }
      const w = await formular(alt ? 'Aufgabe' : 'Neue Aufgabe', [
        { name: 'titel', label: 'Was ist zu tun?', pflicht: true },
        { name: 'faellig', label: 'Bis wann?', typ: 'datum' },
        { name: 'zustaendig', label: 'Wer?', liste: ['Cheftrainer', 'Co-Trainer', 'Betreuer', 'Kassenwart'] },
      ], alt || { faellig: plusTage(heute(), 7) }, { loeschen: Boolean(alt) });
      if (!w) return;
      if (w._loeschen) await entferne('tz_aufgabe', alt);
      else await speichere('tz_aufgabe', { erledigt: false, erstellt_am: new Date().toISOString(), ...(alt || {}), ...w, faellig: w.faellig || null, mannschaft_id: ctx.team.id });
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Spielstatistik (automatisch aus Aufstellungen und Spielberichten) ----------
export function statistik(el, ctx) {
  const spiele = termine(ctx.team.id, 'spiel').filter((t) => t.datum >= saisonStart() && t.tore_wir != null && !t.abgesagt);
  const mitAufstellung = spiele.filter((t) => (t.aufstellung?.slots || []).some(Boolean));
  const quote = Object.fromEntries(beteiligung(ctx.team.id, saisonStart()).map((b) => [b.spieler.id, b.quote]));
  const reihen = kader(ctx.team.id).map((s) => {
    const startelf = mitAufstellung.filter((t) => t.aufstellung.slots.includes(s.id)).length;
    const kaderSpiele = mitAufstellung.filter((t) => !(t.aufstellung.nicht || []).includes(s.id)).length;
    const tore = spiele.reduce((n, t) => n + (t.aufstellung?.tore?.[s.id] || 0), 0);
    return { s, startelf, kaderSpiele, tore, quote: quote[s.id] };
  }).sort((a, b) => b.tore - a.tore || b.startelf - a.startelf);
  const z = (f) => spiele.filter(f).length;
  const tore = spiele.reduce((n, t) => n + t.tore_wir, 0); const gegen = spiele.reduce((n, t) => n + t.tore_gegner, 0);
  const torjaeger = reihen.filter((r) => r.tore).slice(0, 3);
  el.innerHTML = `
    <div class="raster drei">
      <section class="karte kennzahl"><span>Spiele (S/U/N)</span><strong>${spiele.length}</strong><small>${z((t) => t.tore_wir > t.tore_gegner)} / ${z((t) => t.tore_wir === t.tore_gegner)} / ${z((t) => t.tore_wir < t.tore_gegner)}</small></section>
      <section class="karte kennzahl"><span>Tore</span><strong>${tore}:${gegen}</strong><small>Ø ${spiele.length ? (tore / spiele.length).toFixed(1) : '–'} pro Spiel</small></section>
      <section class="karte kennzahl"><span>Torjäger</span><strong>${torjaeger[0] ? esc(torjaeger[0].s.vorname) : '–'}</strong><small>${torjaeger.map((r) => `${esc(r.s.vorname)} ${r.tore}`).join(' · ')}</small></section>
    </div>
    <section class="karte"><div class="karte-kopf"><h2>Spieler-Statistik Saison</h2><span class="grau klein">${mitAufstellung.length} von ${spiele.length} Spielen mit Aufstellung erfasst</span></div>
      <table class="tabelle"><thead><tr><th>Spieler</th><th class="rechts">Kader</th><th class="rechts">Startelf</th><th class="rechts">Tore</th><th class="rechts">Training</th></tr></thead>
      <tbody>${reihen.map((r) => `<tr><td><a href="#/spieler/kader/${r.s.id}">${esc(name(r.s))}</a></td><td class="rechts">${r.kaderSpiele}</td><td class="rechts">${r.startelf}</td><td class="rechts"><strong>${r.tore || ''}</strong></td><td class="rechts">${r.quote != null ? r.quote + ' %' : '–'}</td></tr>`).join('')}</tbody></table>
      <p class="grau klein">Wird automatisch aus Aufstellung und Spielbericht berechnet.</p></section>`;
  el.onclick = null;
}

// ---------- Belastungssteuerung (Training) ----------
const minuten = (t) => {
  if (t.beginn && t.ende) { const m = (x) => Number(uhr(x).slice(0, 2)) * 60 + Number(uhr(x).slice(3)); return Math.max(0, m(t.ende) - m(t.beginn)); }
  return t.art === 'spiel' ? 80 : 90;
};
export const last = (t) => minuten(t) * (t.intensitaet || (t.art === 'spiel' ? 8 : 5));

export function belastung(el, ctx) {
  const start = plusTage(montag(heute()), -7 * 9);
  const wochen = [...Array(12)].map((_, i) => plusTage(start, i * 7));
  const ts = termine(ctx.team.id).filter((t) => !t.abgesagt && t.datum >= start);
  const proWoche = wochen.map((w) => { const x = ts.filter((t) => t.datum >= w && t.datum < plusTage(w, 7)); return { w, last: x.reduce((n, t) => n + last(t), 0), anzahl: x.length, geplant: w > montag(heute()) }; });
  const i = wochen.indexOf(montag(heute()));
  const akut = proWoche[i]?.last || 0;
  const chronisch = proWoche.slice(Math.max(0, i - 4), i).reduce((n, x) => n + x.last, 0) / 4 || 0;
  const faktor = chronisch ? akut / chronisch : null;
  const max = Math.max(1, ...proWoche.map((x) => x.last));
  const bewertung = faktor == null ? 'Noch zu wenige Daten.' : faktor > 1.3 ? 'Deutlich mehr als in den letzten 4 Wochen – Verletzungsrisiko steigt. Intensität senken oder Pause einplanen.' : faktor < 0.8 ? 'Weniger als zuletzt – gut für Regeneration, auf Dauer aber Formverlust.' : 'Im grünen Bereich – Belastung passt zu den letzten Wochen.';
  el.innerHTML = `
    <div class="raster drei">
      <section class="karte kennzahl"><span>Diese Woche</span><strong>${akut}</strong><small>Belastungspunkte</small></section>
      <section class="karte kennzahl"><span>Ø letzte 4 Wochen</span><strong>${Math.round(chronisch)}</strong><small>Punkte pro Woche</small></section>
      <section class="karte kennzahl"><span>Verhältnis</span><strong>${faktor ? faktor.toFixed(2) : '–'}</strong><small>ideal 0,8 – 1,3</small></section>
    </div>
    <section class="karte ${faktor > 1.3 ? 'warnung-karte' : ''}"><h2>Einschätzung</h2><p>${bewertung}</p>
      <p class="grau klein">Belastung = Dauer in Minuten × Intensität (1–10). Die Intensität stellst du bei jeder Einheit unter „Bearbeiten“ ein (Standard: Training 5, Spiel 8).</p></section>
    <section class="karte"><h2>Wochenbelastung</h2>
      <div class="saeulen breit" role="img" aria-label="Belastung pro Woche">${proWoche.map((x) => `<div class="${x.geplant ? 'geplant' : ''} ${x.w === montag(heute()) ? 'jetzt' : ''}"><span style="height:${(x.last / max) * 100}%"><b>${x.last || ''}</b></span><small>KW ${kw(x.w)}</small></div>`).join('')}</div>
      <p class="legende"><i class="l-da"></i>vergangen <i class="l-weg"></i>geplant</p></section>
    <section class="karte"><h2>Diese und nächste Woche</h2><ul class="einfach">${ts.filter((t) => t.datum >= montag(heute()) && t.datum < plusTage(montag(heute()), 14)).map((t) => `<li><a href="#/${t.art === 'spiel' ? 'spiele/vorbereitung' : 'training/einheit'}/${t.id}"><strong>${datumKurz(t.datum)} · ${t.art === 'spiel' ? 'Spiel' : esc(t.titel || 'Training')}</strong></a><small>${minuten(t)} Min. × Intensität ${t.intensitaet || (t.art === 'spiel' ? 8 : 5)} = ${last(t)} Punkte</small></li>`).join('') || '<li class="leer">Keine Termine.</li>'}</ul></section>`;
  el.onclick = null;
}

// ---------- Kader-Import aus Excel / CSV ----------
const SPALTEN = {
  vorname: ['vorname', 'first name', 'firstname'], nachname: ['nachname', 'name', 'familienname', 'last name', 'lastname'], nr: ['nr', 'nummer', 'rückennummer', 'trikot', 'trikotnummer'],
  geburtsdatum: ['geburtsdatum', 'geb.', 'geboren', 'geburtstag'], jahrgang: ['jahrgang', 'jg', 'jg.'], position: ['position', 'pos', 'positionen'],
  mitgliedsnr: ['mitgliedsnummer', 'mitgliedsnr', 'mitglieds-nr', 'mitglied'], eltern: ['eltern', 'erziehungsberechtigte', 'ansprechpartner', 'kontakt'],
  telefon: ['telefon', 'tel', 'handy', 'mobil'], email: ['e-mail', 'email', 'mail'],
};
function tabelleLesen(text) {
  const zeilen = text.replace(/\r/g, '').split('\n').filter((z) => z.trim());
  if (!zeilen.length) return [];
  const trenner = zeilen[0].includes('\t') ? '\t' : zeilen[0].split(';').length >= zeilen[0].split(',').length ? ';' : ',';
  const teile = (z) => z.split(trenner).map((x) => x.trim().replace(/^"|"$/g, ''));
  const kopf = teile(zeilen[0]).map((k) => k.toLowerCase());
  const index = Object.fromEntries(Object.entries(SPALTEN).map(([feld, namen]) => [feld, kopf.findIndex((k) => namen.includes(k))]));
  if (index.vorname < 0 && index.nachname < 0) return null; // keine Kopfzeile erkannt
  return zeilen.slice(1).map((z) => { const w = teile(z); return Object.fromEntries(Object.entries(index).map(([f, i]) => [f, i >= 0 ? w[i] || '' : ''])); });
}
const datumIso = (s) => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s || ''); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? s : ''; };

export async function kaderImport(ctx) {
  const w = await formular('Kader importieren (Excel / CSV)', [
    { name: 'text', label: 'In Excel die Tabelle mit Kopfzeile markieren, kopieren und hier einfügen – oder eine CSV-Datei öffnen und den Inhalt einfügen.', typ: 'text-lang', zeilen: 10, platzhalter: 'Vorname\tNachname\tGeburtsdatum\tMitgliedsnummer\tTelefon\nBen\tMeyer\t14.03.2017\t10234\t0171 …' },
  ], {}, { speichern: 'Vorschau', text: 'Erkannte Spalten: Vorname, Nachname, Nr, Geburtsdatum/Jahrgang, Position, Mitgliedsnummer, Eltern, Telefon, E-Mail. Nur diese Felder werden übernommen.' });
  if (!w) return false;
  const reihen = tabelleLesen(w.text);
  if (!reihen) { hinweis('Keine Kopfzeile mit „Vorname“ oder „Nachname“ gefunden'); return false; }
  const vorhanden = new Set(kader(ctx.team.id, true).map((s) => `${s.vorname} ${s.nachname}`.toLowerCase().trim()));
  const neu = reihen.map((r) => {
    let vor = r.vorname; let nach = r.nachname;
    if (!vor && nach.includes(' ')) { const t = nach.split(' '); vor = t[0]; nach = t.slice(1).join(' '); }
    return { ...r, vorname: vor, nachname: nach };
  }).filter((r) => r.vorname);
  const doppelt = neu.filter((r) => vorhanden.has(`${r.vorname} ${r.nachname}`.toLowerCase().trim()));
  const anlegen = neu.filter((r) => !doppelt.includes(r));
  if (!anlegen.length) { hinweis(doppelt.length ? 'Alle Spieler sind schon im Kader' : 'Keine Spieler erkannt'); return false; }
  if (!await bestaetigen(`${anlegen.length} Spieler anlegen?${doppelt.length ? ` ${doppelt.length} schon vorhandene werden übersprungen.` : ''} Es werden keine Einladungen verschickt.`, 'Importieren')) return false;
  for (const r of anlegen) {
    const geb = datumIso(r.geburtsdatum);
    const pos = r.position.split(/[,/ ]+/).map((p) => p.toUpperCase()).filter((p) => POSITIONEN.includes(p));
    const s = await speichere('tz_spieler', { mannschaft_id: ctx.team.id, vorname: r.vorname, nachname: r.nachname, nr: Number(r.nr) || null, positionen: pos,
      jahrgang: Number(r.jahrgang) || (geb ? Number(geb.slice(0, 4)) : null), status: 'aktiv', seit: heute(), bis: null, mitgliedsnr: r.mitgliedsnr || '' });
    if (r.eltern || r.telefon || r.email || geb) await speichere('tz_kontakt', { spieler_id: s.id, mannschaft_id: ctx.team.id, eltern: r.eltern, telefon: r.telefon, email: r.email, notiz: geb ? `Geburtsdatum ${datumZahl(geb)}` : '' });
  }
  hinweis(`${anlegen.length} Spieler importiert`);
  return true;
}

// ---------- Kalender-Abo (Profil) ----------
export async function kalenderAbo(el, ctx) {
  const anleitung = `<ul class="einfach"><li><strong>iPhone/iPad:</strong><small>Einstellungen → Kalender → Accounts → Account hinzufügen → Andere → Kalenderabo hinzufügen → Link einfügen.</small></li>
    <li><strong>Android / Google Kalender:</strong><small>calendar.google.com am PC → links „Weitere Kalender +“ → „Per URL“ → Link einfügen. Erscheint danach auch auf dem Handy.</small></li>
    <li><strong>Outlook:</strong><small>Kalender hinzufügen → Aus dem Internet abonnieren → Link einfügen.</small></li></ul>`;
  if (!daten.online) {
    el.innerHTML = `<section class="karte"><h2>Termine im eigenen Kalender</h2><p>Alle Trainings und Spiele deiner Mannschaften erscheinen automatisch im Handy-Kalender – Änderungen und Absagen inklusive.</p>
      <p class="grau">In der Vorschau gibt es noch keinen echten Link. Nach dem Einrichten erzeugst du ihn hier mit einem Tipp.</p>${anleitung}</section>`;
    el.onclick = null; return;
  }
  el.innerHTML = '<p class="laden-text">Lade …</p>';
  const zeichne = (link) => {
    el.innerHTML = `<section class="karte"><h2>Termine im eigenen Kalender</h2><p>Mit diesem persönlichen Link erscheinen alle Trainings und Spiele deiner Mannschaften automatisch im Handy-Kalender.</p>
      <p class="code-zeile"><code>${esc(link)}</code></p>
      <div class="aktionen"><button class="knopf klein" data-a="kopie">Link kopieren</button><button class="knopf klein leise" data-a="neu">Link erneuern (alter Link wird ungültig)</button></div>
      <p class="grau klein">Nur für deinen eigenen Kalender – nicht weitergeben.</p>${anleitung}</section>`;
    el.onclick = async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'kopie') { try { await navigator.clipboard.writeText(link); hinweis('Kopiert'); } catch { hinweis('Bitte den Link markieren und kopieren'); } }
      if (a === 'neu' && await bestaetigen('Neuen Link erzeugen? Der alte funktioniert dann nicht mehr.', 'Erneuern')) zeichne(await daten.kalenderLink(true));
    };
  };
  try { zeichne(await daten.kalenderLink()); } catch (f) { fehlerZeigen(f); }
}

// ---------- Datenschutz (Profil) ----------
const ART = { auskunft: 'Auskunft über meine Daten', berichtigung: 'Berichtigung von Daten', loeschung: 'Löschung meiner Daten' };
export async function datenschutz(el, ctx) {
  let eigene = [];
  try { eigene = (await daten.anfragen()).filter((a) => !daten.online || a.user_id === ctx.ich.id); } catch (f) { fehlerZeigen(f); }
  el.innerHTML = `<section class="karte"><h2>Deine Rechte</h2>
      <p>Du kannst jederzeit Auskunft über deine gespeicherten Daten und die deines Kindes verlangen, falsche Daten berichtigen oder sie löschen lassen. Die Anfrage geht an die Vereinsverwaltung.</p>
      <div class="aktionen">${Object.entries(ART).map(([k, l]) => `<button class="knopf klein zweit" data-a="${k}">${l}</button>`).join('')}</div>
      <p class="grau klein">Gesetzlich vorgeschriebene Unterlagen (z. B. Mitgliedsantrag) können für die gesetzliche Frist gesperrt aufbewahrt werden.</p></section>
    <section class="karte"><h2>Meine Anfragen</h2>${eigene.length ? `<ul class="einfach">${eigene.map((a) => `<li><strong>${ART[a.art]}</strong> · ${a.status === 'erledigt' ? 'erledigt' : 'in Bearbeitung'}<small>${datumZahl(String(a.erstellt_am).slice(0, 10))}${a.text ? ' · ' + esc(a.text) : ''}</small></li>`).join('')}</ul>` : leer('Keine.')}</section>`;
  el.onclick = async (e) => {
    const art = e.target.closest('[data-a]')?.dataset.a; if (!ART[art]) return;
    const w = await formular(ART[art], [{ name: 'text', label: art === 'berichtigung' ? 'Was soll korrigiert werden?' : 'Hinweis (optional, z. B. welches Kind)', typ: 'text-lang' }], {}, { speichern: 'Anfrage senden' });
    if (!w) return;
    try { await daten.anfrageStellen(art, w.text, ctx.ich.name || ctx.ich.email); hinweis('Anfrage gesendet'); ctx.neu(); } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Datenschutzanfragen bearbeiten (Verein) ----------
export async function anfragenVerein(el, ctx) {
  let alle = [];
  try { alle = await daten.anfragen(); } catch (f) { fehlerZeigen(f); }
  const offen = alle.filter((a) => a.status !== 'erledigt');
  el.innerHTML = `<section class="karte"><h2>Offene Datenschutzanfragen (${offen.length})</h2>
    <p class="grau klein">Gesetzliche Frist: 1 Monat (Art. 12 DSGVO).</p>
    ${offen.length ? `<ul class="einfach">${offen.map((a) => { const frist = plusTage(String(a.erstellt_am).slice(0, 10), 30);
      return `<li class="mit-knopf"><span><strong>${ART[a.art]} – ${esc(a.name || 'Konto')}</strong><small>eingegangen ${datumZahl(String(a.erstellt_am).slice(0, 10))} · Frist ${datumZahl(frist)}${frist < heute() ? ' · ÜBERFÄLLIG' : ''}${a.text ? ' · ' + esc(a.text) : ''}</small></span>
        <button class="knopf mini-text" data-a="erledigt" data-id="${a.id}">Erledigt</button></li>`; }).join('')}</ul>` : leer('Keine offenen Anfragen.')}</section>
    ${alle.length - offen.length ? `<section class="karte"><h2>Erledigt</h2><ul class="einfach">${alle.filter((a) => a.status === 'erledigt').map((a) => `<li>${ART[a.art]} – ${esc(a.name || '')}<small>erledigt ${datumZahl(String(a.erledigt_am || '').slice(0, 10))}</small></li>`).join('')}</ul></section>` : ''}`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a=erledigt]'); if (!b) return;
    try { await daten.anfrageErledigt(b.dataset.id); ctx.neu(); } catch (f) { fehlerZeigen(f); }
  };
}
