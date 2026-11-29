// Scouting, Verein (Mannschaften, Trainerteam & Zugänge, Benutzer), Profil.
import { liste, eins, speichere, entferne, einladen, einladungsLink, online, alleMitglieder, sicherung, demoZuruecksetzen, abmelden, nameSetzen, passwortSetzen } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, teilen, bestaetigen } from '../ui.js';
import { heute, datumZahl } from '../zeit.js';
import { ROLLEN } from '../struktur.js';
import { abwesenheiten } from './team.js';

// ---------- Scouting ----------
const SCOUT_STATUS = { beobachtet: 'Beobachtet', angesprochen: 'Angesprochen', probetraining: 'Probetraining', zugesagt: 'Zugesagt', abgesagt: 'Abgesagt' };
let scoutFilter = '';

function scoutListe(el, ctx, art) {
  const alle = liste('tz_scout', { mannschaft_id: ctx.team.id }).filter((x) => x.art === art)
    .filter((x) => !scoutFilter || x.status === scoutFilter || (x.tags || []).includes(scoutFilter))
    .sort((a, b) => b.datum.localeCompare(a.datum));
  const tags = [...new Set(liste('tz_scout', { mannschaft_id: ctx.team.id }).flatMap((x) => x.tags || []))];
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">${art === 'spieler' ? 'Kandidaten außerhalb des Kaders – getrennt vom aktiven Kader.' : 'Berichte über Gegner für die Spielvorbereitung.'}</span>
      <button class="knopf klein" data-a="neu">+ ${art === 'spieler' ? 'Kandidat' : 'Gegnerbericht'}</button></div>
    ${art === 'spieler' ? `<div class="chips-filter">${['', ...Object.keys(SCOUT_STATUS), ...tags].map((s) => `<button data-a="filter" data-w="${esc(s)}" class="${scoutFilter === s ? 'an' : ''}">${esc(SCOUT_STATUS[s] || s || 'Alle')}</button>`).join('')}</div>` : ''}
    ${alle.map((x) => `<section class="karte"><div class="karte-kopf"><h2>${esc(x.name)}</h2>${art === 'spieler' ? `<span class="marke ${x.status === 'zugesagt' ? 'voll' : ''}">${SCOUT_STATUS[x.status]}</span>` : `<span class="grau klein">${datumZahl(x.datum)}</span>`}</div>
      <p class="grau">${[x.verein, x.jahrgang && 'Jg. ' + x.jahrgang, x.position].filter(Boolean).map(esc).join(' · ')}</p>
      ${(x.tags || []).length ? `<p class="tags">${x.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
      ${x.bericht ? `<p>${esc(x.bericht)}</p>` : ''}
      <button class="knopf klein zweit" data-a="alt" data-id="${x.id}">Bearbeiten</button></section>`).join('') || leer('Noch keine Einträge.')}`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'filter') { scoutFilter = b.dataset.w; return ctx.neu(); }
    const alt = b.dataset.id ? eins('tz_scout', { id: b.dataset.id }) : null;
    const felder = art === 'spieler'
      ? [{ name: 'name', label: 'Name', pflicht: true }, { name: 'verein', label: 'Aktueller Verein' }, { name: 'jahrgang', label: 'Jahrgang', typ: 'zahl' },
        { name: 'position', label: 'Position' }, { name: 'status', label: 'Status', typ: 'auswahl', optionen: Object.entries(SCOUT_STATUS) },
        { name: 'tags', label: 'Schlagworte (mit Komma trennen)', platzhalter: 'schnell, linker Fuß' }, { name: 'bericht', label: 'Beobachtung', typ: 'text-lang', zeilen: 4 }, { name: 'datum', label: 'Datum', typ: 'datum' }]
      : [{ name: 'name', label: 'Gegner', pflicht: true }, { name: 'position', label: 'System / Formation' }, { name: 'bericht', label: 'Stärken, Schwächen, Standards, Schlüsselspieler', typ: 'text-lang', zeilen: 6 }, { name: 'datum', label: 'Datum', typ: 'datum' }];
    const w = await formular(alt ? 'Bearbeiten' : art === 'spieler' ? 'Neuer Kandidat' : 'Neuer Gegnerbericht', felder, alt ? { ...alt, tags: (alt.tags || []).join(', ') } : { datum: heute(), status: 'beobachtet' }, { loeschen: Boolean(alt) });
    if (!w) return;
    try {
      if (w._loeschen) await entferne('tz_scout', alt);
      else await speichere('tz_scout', { status: 'beobachtet', verein: '', jahrgang: null, ...(alt || {}), ...w, art, datum: w.datum || heute(), tags: String(w.tags || '').split(',').map((t) => t.trim()).filter(Boolean), mannschaft_id: ctx.team.id });
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}
export const watchlist = (el, ctx) => scoutListe(el, ctx, 'spieler');
export const berichte = (el, ctx) => scoutListe(el, ctx, 'gegner');

// ---------- Verein: Mannschaften ----------
export function mannschaften(el, ctx) {
  const alle = liste('tz_mannschaft').sort((a, b) => a.sortierung - b.sortierung || a.name.localeCompare(b.name));
  const kaderZahl = (id) => liste('tz_spieler', { mannschaft_id: id }).filter((s) => s.status !== 'abgang').length;
  const trainer = (id) => liste('tz_mitglied', { mannschaft_id: id }).filter((m) => m.rolle === 'chef' || m.rolle === 'co').map((m) => m.name).filter(Boolean);
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">${alle.length} Mannschaften im Verein</span>${ctx.vereinsweit ? '<button class="knopf klein" data-a="neu">+ Mannschaft</button>' : ''}</div>
    <section class="karte"><table class="tabelle"><thead><tr><th>Mannschaft</th><th>Spielform</th><th>Liga</th>${online ? '' : '<th>Kader</th><th>Trainer</th>'}<th></th></tr></thead>
    <tbody>${alle.map((m) => `<tr class="${m.id === ctx.team.id ? 'eigen' : ''}"><td><strong>${esc(m.name)}</strong></td><td>${m.spielform} gegen ${m.spielform}</td><td>${esc(m.liga)}</td>
      ${online ? '' : `<td>${kaderZahl(m.id)}</td><td>${esc(trainer(m.id).join(', ') || '–')}</td>`}
      <td class="rechts"><button class="mini" data-a="wechsel" data-id="${m.id}" title="Zu dieser Mannschaft wechseln">→</button>${ctx.vereinsweit ? `<button class="mini" data-a="alt" data-id="${m.id}" title="Bearbeiten">✎</button>` : ''}</td></tr>`).join('')}</tbody></table></section>`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'wechsel') return ctx.teamWechseln(b.dataset.id);
    const alt = b.dataset.id ? eins('tz_mannschaft', { id: b.dataset.id }) : null;
    const w = await formular(alt ? 'Mannschaft bearbeiten' : 'Neue Mannschaft', [
      { name: 'name', label: 'Name', pflicht: true, platzhalter: 'z. B. U12-3' },
      { name: 'altersklasse', label: 'Altersklasse', liste: ['U6', 'U7', 'U8', 'U9', 'U10', 'U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'U17', 'U18', 'U19', 'Herren', 'Frauen', 'Ü32'] },
      { name: 'spielform', label: 'Spielform', typ: 'auswahl', optionen: [[3, 'Funino 3 gegen 3'], [5, '5 gegen 5'], [7, '7 gegen 7'], [9, '9 gegen 9'], [11, '11 gegen 11']] },
      { name: 'liga', label: 'Liga / Staffel' },
      { name: 'absagefrist', label: 'Rückmeldefrist für Zu-/Absagen (Stunden vor Beginn, 0 = bis zum Beginn)', typ: 'zahl', min: 0, max: 168 },
      { name: 'sortierung', label: 'Reihenfolge', typ: 'zahl' },
    ], alt || { spielform: 11, sortierung: alle.length + 1, absagefrist: 3 }, { loeschen: Boolean(alt), text: alt ? 'Achtung: Löschen entfernt auch Kader, Termine und Kasse dieser Mannschaft.' : '' });
    if (!w) return;
    try {
      if (w._loeschen) { if (alt.id === ctx.team.id) return hinweis('Erst zu einer anderen Mannschaft wechseln'); await entferne('tz_mannschaft', alt); }
      else await speichere('tz_mannschaft', { ...(alt || {}), ...w, spielform: Number(w.spielform), sortierung: w.sortierung ?? 99, absagefrist: w.absagefrist ?? 0 });
      ctx.neu(true);
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Verein: Trainerteam & Zugänge ----------
export function trainerteam(el, ctx) {
  const mitglieder = liste('tz_mitglied', { mannschaft_id: ctx.team.id });
  const einl = liste('tz_einladung', { mannschaft_id: ctx.team.id }).filter((x) => x.rolle !== 'spieler');
  const gruppe = (rollen) => mitglieder.filter((m) => rollen.includes(m.rolle));
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">Zugänge für ${esc(ctx.team.name)}</span><button class="knopf klein" data-a="einladen">+ Trainer/Betreuer einladen</button></div>
    <section class="karte"><h2>Trainerteam</h2>${gruppe(['chef', 'co', 'kasse']).length ? `<ul class="einfach">${gruppe(['chef', 'co', 'kasse']).map((m) => `<li><strong>${esc(m.name || 'Ohne Namen')}</strong> · ${ROLLEN[m.rolle]}
      <button class="mini" data-a="entfernen" data-id="${m.id}" aria-label="Zugang entfernen">✕</button></li>`).join('')}</ul>` : leer('Noch niemand eingetragen.')}</section>
    <section class="karte"><h2>Spieler- und Eltern-Zugänge</h2><p class="grau">${gruppe(['spieler']).length} Konten verbunden. Einladungen für Eltern verschickst du im Spielerprofil (Kader → Spieler → „Zugang für Eltern/Spieler“).</p></section>
    ${einl.length ? `<section class="karte"><h2>Offene Einladungen</h2><ul class="einfach">${einl.map((x) => `<li><code>${esc(x.code)}</code> · ${ROLLEN[x.rolle]} · gültig bis ${datumZahl(String(x.gueltig_bis).slice(0, 10))}
      <button class="mini" data-a="teilen" data-id="${x.code}" aria-label="Teilen">↗</button><button class="mini" data-a="widerrufen" data-id="${x.code}" aria-label="Widerrufen">✕</button></li>`).join('')}</ul></section>` : ''}`;
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    try {
      if (b.dataset.a === 'entfernen') {
        const m = eins('tz_mitglied', { id: b.dataset.id });
        if (await bestaetigen(`Zugang von ${m.name || 'diesem Konto'} entfernen?`, 'Entfernen')) { await entferne('tz_mitglied', m); ctx.neu(); }
        return;
      }
      if (b.dataset.a === 'widerrufen') { await entferne('tz_einladung', { code: b.dataset.id }); return ctx.neu(); }
      if (b.dataset.a === 'teilen') return teilenEinladung(eins('tz_einladung', { code: b.dataset.id }), ctx);
      const w = await formular('Einladen', [{ name: 'rolle', label: 'Rolle', typ: 'auswahl', optionen: [['chef', ROLLEN.chef], ['co', ROLLEN.co], ['kasse', ROLLEN.kasse], ...(ctx.vereinsweit ? [['leitung', ROLLEN.leitung + ' (ganzer Verein)']] : [])] }],
        { rolle: 'co' }, { speichern: 'Einladung erstellen', text: 'Es entsteht ein Link mit Code (30 Tage gültig). Wer ihn öffnet und sich registriert, bekommt die Rolle.' });
      if (!w) return;
      if (!online) return hinweis('Im Demo-Modus gibt es keine Einladungen. Nach dem Einrichten funktioniert das.');
      teilenEinladung(await einladen({ rolle: w.rolle, mannschaft_id: ctx.team.id }), ctx);
      ctx.neu();
    } catch (f) { fehlerZeigen(f); }
  };
}

function teilenEinladung(x, ctx) {
  teilen('Einladung teilen', `Einladung zur Teamzentrale des SV Soltau: ${ROLLEN[x.rolle]}${x.rolle === 'leitung' ? '' : ' der ' + ctx.team.name}. Code: ${x.code}`, einladungsLink(x.code));
}

// ---------- Verein: Benutzer & Rollen ----------
export async function benutzer(el, ctx) {
  el.innerHTML = '<p class="laden-text">Wird geladen …</p>';
  let alle = [];
  try { alle = await alleMitglieder(); } catch (f) { fehlerZeigen(f); }
  const teams = Object.fromEntries(liste('tz_mannschaft').map((m) => [m.id, m.name]));
  const reihen = alle.filter((m) => m.rolle !== 'spieler').sort((a, b) => (teams[a.mannschaft_id] || '').localeCompare(teams[b.mannschaft_id] || '') || a.rolle.localeCompare(b.rolle));
  el.innerHTML = `
    <p class="grau">Alle Trainer, Betreuer, Kassenwarte und die Sportliche Leitung. Spieler/Eltern: ${alle.filter((m) => m.rolle === 'spieler').length} Konten.</p>
    <section class="karte"><table class="tabelle"><thead><tr><th>Name</th><th>Rolle</th><th>Mannschaft</th></tr></thead>
    <tbody>${reihen.map((m) => `<tr><td>${esc(m.name || '–')}</td><td>${esc(m.rolle === 'admin' ? 'Vereinsadmin' : ROLLEN[m.rolle])}</td><td>${esc(teams[m.mannschaft_id] || 'ganzer Verein')}</td></tr>`).join('')}</tbody></table></section>
    <section class="karte"><h2>Wer darf was?</h2><ul class="einfach">
      <li><strong>Vereinsadmin / Sportliche Leitung</strong><small>Alle Mannschaften, Mannschaften anlegen, Plätze, Vereinsübungen, alle Zugänge</small></li>
      <li><strong>Cheftrainer / Co-Trainer</strong><small>Alles in der eigenen Mannschaft, Trainer und Eltern einladen</small></li>
      <li><strong>Kassenwart</strong><small>Mannschaftskasse, Termine und Kader lesen</small></li>
      <li><strong>Spieler / Eltern</strong><small>Termine, Treffpunkt und freigegebene Aufstellung sehen, eigenes Kind abmelden, eigene Kassenbeträge</small></li></ul></section>`;
  el.onclick = null;
}

// ---------- Verein: Einstellungen ----------
export function einstellungen(el, ctx) {
  el.innerHTML = `
    <section class="karte"><h2>Betrieb</h2><p>Modus: <strong>${online ? 'Online (Supabase)' : 'Demo – Daten nur auf diesem Gerät'}</strong></p>
      <p class="grau">Umschalten in <code>verein/config.js</code>. Anleitung: <code>docs/TEAMZENTRALE_EINRICHTUNG.md</code></p></section>
    <section class="karte"><h2>Datensicherung</h2><p class="grau">Lädt alle Daten der aktuell geöffneten Mannschaft als Datei herunter (zusätzliche Sicherung neben der Datenbank).</p>
      <button class="knopf klein zweit" data-a="sicherung">Sicherung herunterladen</button></section>
    ${online ? '' : '<section class="karte"><h2>Demo</h2><p class="grau">Setzt alle Beispieldaten auf den Anfang zurück.</p><button class="knopf klein zweit" data-a="reset">Demo zurücksetzen</button></section>'}`;
  el.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'sicherung') {
      const url = URL.createObjectURL(new Blob([sicherung()], { type: 'application/json' }));
      const l = document.createElement('a'); l.href = url; l.download = `teamzentrale-${ctx.team.name}-${heute()}.json`; l.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    if (a === 'reset' && await bestaetigen('Alle Demo-Daten zurücksetzen?', 'Zurücksetzen')) { demoZuruecksetzen(); location.reload(); }
  };
}

// ---------- Profil ----------
export function konto(el, ctx) {
  const rollen = ctx.mitglied.map((m) => `${m.rolle === 'admin' ? 'Vereinsadmin' : ROLLEN[m.rolle]}${m.mannschaft_id ? ' · ' + (eins('tz_mannschaft', { id: m.mannschaft_id })?.name || '') : ''}`);
  el.innerHTML = `
    <section class="karte"><h2>${esc(ctx.ich.name || 'Ohne Namen')}</h2><p class="grau">${esc(ctx.ich.email)}</p>
      <ul class="einfach">${rollen.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <div class="aktionen"><button class="knopf klein zweit" data-a="name">Name ändern</button>${online ? '<button class="knopf klein zweit" data-a="pw">Passwort ändern</button><button class="knopf klein zweit" data-a="ab">Abmelden</button>' : ''}</div></section>
    ${online ? '' : `<section class="karte"><h2>Vorschau: Rollen</h2><p class="grau">Im Demo-Modus kannst du oben die Rolle wechseln. Die App zeigt dann nur, was diese Rolle sehen darf.</p></section>`}`;
  el.onclick = async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    try {
      if (a === 'ab') { abmelden(); location.reload(); }
      if (a === 'name') {
        const w = await formular('Name ändern', [{ name: 'name', label: 'Name', pflicht: true }], { name: ctx.ich.name });
        if (w) { await nameSetzen(w.name); ctx.ich.name = w.name; for (const m of liste('tz_mitglied').filter((x) => x.user_id === ctx.ich.id)) await speichere('tz_mitglied', { ...m, name: w.name }).catch(() => {}); ctx.neu(); }
      }
      if (a === 'pw') {
        const w = await formular('Passwort ändern', [{ name: 'pw', label: 'Neues Passwort (mind. 10 Zeichen)', typ: 'passwort', pflicht: true }]);
        if (!w) return;
        if (w.pw.length < 10) return hinweis('Mindestens 10 Zeichen');
        await passwortSetzen(w.pw); hinweis('Passwort geändert');
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

export const meineAbwesenheiten = (el, ctx) => abwesenheiten(el, ctx, true);

export function dateien(el) {
  const d = [['../eltern-paket/1_Elternbrief_und_Einwilligung.pdf', 'Elternbrief und Einwilligung'], ['../eltern-paket/2_Anleitung_fuer_Eltern_und_Kinder.pdf', 'Anleitung für Eltern und Kinder'],
    ['../trainer-unterlagen/Ablauf_Trainer_einladen.pdf', 'Ablauf: Trainer einladen']];
  el.innerHTML = `<section class="karte"><h2>Unterlagen</h2><ul class="einfach">${d.map(([h, t]) => `<li><a href="${h}" target="_blank" rel="noopener">${esc(t)} (PDF)</a></li>`).join('')}</ul></section>`;
  el.onclick = null;
}
