// SV Soltau – Teamzentrale: Start, Anmeldung, Navigation, Rollen, Mannschaftswahl und Seiten.
import { BEREICHE, ROLLEN, sichtbar, bereich, unten } from './struktur.js';
import { VEREIN } from './demo-daten.js';
import * as daten from './daten.js';
import { liste } from './daten.js';
import { icon } from './icons.js';
import { esc, $, hinweis, fehlerZeigen, formular } from './ui.js';
import * as uebersicht from './seiten/uebersicht.js';
import * as training from './seiten/training.js';
import * as spiele from './seiten/spiele.js';
import * as spielerS from './seiten/spieler.js';
import * as team from './seiten/team.js';
import * as verein from './seiten/verein.js';
import * as erlaubnis from './seiten/erlaubnis.js';
import * as anmeldung from './seiten/anmeldung.js';
import * as akte from './seiten/akte.js';
import * as kommunikation from './seiten/kommunikation.js';
import * as orga from './seiten/orga.js';
import * as push from './seiten/push.js';

const SEITEN = {
  'uebersicht/start': uebersicht.start,
  'training/kalender': training.kalender, 'training/einheit': training.einheit, 'training/uebungen': training.uebungen,
  'training/analyse': training.analyse, 'training/belastung': orga.belastung, 'training/plaetze': training.plaetzeSeite,
  'spiele/spielplan': spiele.spielplan, 'spiele/vorbereitung': spiele.vorbereitung, 'spiele/aufstellung': spiele.aufstellung, 'spiele/bericht': spiele.bericht, 'spiele/statistik': orga.statistik,
  'spieler/kader': spielerS.kaderSeite, 'spieler/spielerlaubnis': erlaubnis.uebersicht, 'spieler/neuanmeldung': anmeldung.trainerSeite, 'spieler/ziele': akte.zieleSeite, 'spieler/bewertung': spielerS.bewertung, 'spieler/gespraeche': spielerS.gespraeche,
  'team/abwesenheiten': team.abwesenheiten, 'team/mitteilungen': kommunikation.mitteilungen, 'team/fahrgemeinschaften': kommunikation.fahrgemeinschaften,
  'team/aufgaben': orga.aufgaben, 'team/dokumente': akte.dokumenteSeite, 'team/material': team.material, 'team/kasse': team.kasse,
  'scouting/watchlist': verein.watchlist, 'scouting/berichte': verein.berichte,
  'verein/mannschaften': verein.mannschaften, 'verein/trainerteam': verein.trainerteam, 'verein/benutzer': verein.benutzer, 'verein/datenschutz': orga.anfragenVerein, 'verein/einstellungen': verein.einstellungen,
  'profil/konto': verein.konto, 'profil/mein-kind': erlaubnis.meinKind, 'profil/kalender': orga.kalenderAbo, 'profil/benachrichtigungen': push.einstellungenSeite, 'profil/datenschutz': orga.datenschutz, 'profil/meine-abwesenheiten': verein.meineAbwesenheiten, 'profil/dateien': verein.dateien,
};

const merke = (k, v) => { try { if (v !== undefined) localStorage.setItem('tz-' + k, v); return localStorage.getItem('tz-' + k); } catch { return v ?? null; } };
const RANG = { admin: 6, leitung: 5, chef: 4, co: 3, kasse: 2, spieler: 1 };

const z = { ich: null, mitglied: [], teamId: null, demoRolle: merke('rolle') || 'chef' };
const inhalt = () => $('#inhalt');

// ---------- Rollen & Mannschaften ----------
const vereinsweitEcht = () => z.mitglied.some((m) => m.rolle === 'admin' || m.rolle === 'leitung');

function meineTeams() {
  const alle = liste('tz_mannschaft').slice().sort((a, b) => a.sortierung - b.sortierung || a.name.localeCompare(b.name));
  if (!daten.online || vereinsweitEcht()) return alle;
  const ids = new Set(z.mitglied.map((m) => m.mannschaft_id));
  return alle.filter((m) => ids.has(m.id));
}

function rolleIn(teamId) {
  if (!daten.online) return z.demoRolle;
  if (vereinsweitEcht()) return 'leitung';
  const r = z.mitglied.filter((m) => m.mannschaft_id === teamId).map((m) => m.rolle).sort((a, b) => RANG[b] - RANG[a])[0];
  return r || 'spieler';
}

function kontext(param) {
  const teamObj = liste('tz_mannschaft', { id: z.teamId })[0];
  const rolle = rolleIn(z.teamId);
  const trainer = ['chef', 'co', 'leitung'].includes(rolle);
  let meineSpieler = [];
  if (rolle === 'spieler') {
    const ids = daten.online ? z.mitglied.filter((m) => m.rolle === 'spieler' && m.mannschaft_id === z.teamId).map((m) => m.spieler_id)
      : [liste('tz_spieler', { mannschaft_id: z.teamId })[0]?.id];
    meineSpieler = ids.map((id) => liste('tz_spieler', { id })[0]).filter(Boolean);
  }
  return {
    team: teamObj, rolle, trainer, kasse: trainer || rolle === 'kasse', vereinsweit: rolle === 'leitung',
    meineSpieler, param, ich: z.ich, mitglied: daten.online ? z.mitglied : [{ rolle: z.demoRolle === 'leitung' ? 'admin' : z.demoRolle, mannschaft_id: z.demoRolle === 'leitung' ? null : z.teamId }],
    neu: (kopfAuch) => { if (kopfAuch) zeichneKopf(); zeigeSeite(); },
    teamWechseln: (id) => teamWechseln(id),
  };
}

async function teamWechseln(id) {
  z.teamId = id; merke('team', id);
  inhalt().innerHTML = '<p class="laden-text">Lade Mannschaft …</p>';
  try { await daten.ladeTeam(id); } catch (f) { fehlerZeigen(f); }
  zeichneKopf();
  location.hash = '#/uebersicht';
  zeigeSeite();
}

// ---------- Navigation ----------
const bereiche = (rolle) => BEREICHE.filter((b) => sichtbar(b, rolle));
const navLink = (b, aktiv) => `<a href="#/${b.id}" class="${aktiv ? 'aktiv' : ''}" ${aktiv ? 'aria-current="page"' : ''}>${icon(b.icon)}<span>${esc(b.titel)}</span></a>`;

function zeichneNavigation(aktivId, rolle) {
  const l = bereiche(rolle);
  $('#seitenleiste-links').innerHTML = l.map((b) => navLink(b, b.id === aktivId)).join('');
  const u = l.filter((b) => unten(b, rolle)).slice(0, 4);
  $('#unten-nav').innerHTML = u.map((b) => navLink(b, b.id === aktivId)).join('')
    + `<button type="button" id="mehr-knopf" class="${u.some((b) => b.id === aktivId) ? '' : 'aktiv'}">${icon('mehr')}<span>Mehr</span></button>`;
  $('#mehr-knopf').onclick = () => oeffneMehr(l.filter((b) => !unten(b, rolle)));
}

function oeffneMehr(rest) {
  const box = document.createElement('div');
  box.className = 'blatt-huelle';
  box.innerHTML = `<div class="blatt" role="dialog" aria-modal="true" aria-label="Weitere Bereiche"><div class="blatt-griff"></div>
    <nav class="blatt-liste">${rest.map((b) => `<a href="#/${b.id}">${icon(b.icon)}<span><strong>${esc(b.titel)}</strong><small>${esc(b.text)}</small></span></a>`).join('')}</nav></div>`;
  box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('a')) box.remove(); });
  document.body.appendChild(box);
}

function zeichneKopf() {
  const teams = meineTeams();
  $('#team-wahl').innerHTML = teams.map((m) => `<option value="${m.id}" ${m.id === z.teamId ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
  const rw = $('#rollen-wahl');
  rw.closest('label').hidden = daten.online;
  rw.innerHTML = Object.entries(ROLLEN).map(([id, t]) => `<option value="${id}" ${id === z.demoRolle ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const t = liste('tz_mannschaft', { id: z.teamId })[0];
  document.title = `${t ? t.name + ' · ' : ''}${VEREIN.name} Teamzentrale`;
  $('.seitenleiste .fuss').textContent = daten.online ? (z.ich?.email || '') : 'Demo-Modus · Daten nur auf diesem Gerät';
}

// ---------- Seiten ----------
function zeigeSeite() {
  document.querySelectorAll('.blatt-huelle').forEach((x) => x.remove());
  const [bId, sId, param] = location.hash.replace(/^#\/?/, '').split('/');
  if (bId === 'einladung') return einladungSeite(sId);
  if (bId === 'anmeldung') return anmeldungsformular(sId);
  document.body.classList.remove('ohne-nav');
  const ctx = kontext(param ? decodeURIComponent(param) : null);
  let b = bereich(bId);
  if (!b || !sichtbar(b, ctx.rolle)) b = bereich('uebersicht');
  const seiten = b.seiten.filter((s) => sichtbar(s, ctx.rolle));
  const seite = seiten.find((s) => s.id === sId) || seiten[0];
  zeichneNavigation(b.id, ctx.rolle);

  const el = inhalt();
  el.innerHTML = `<header class="seitenkopf"><p class="ueberzeile">${esc(VEREIN.name)} · ${esc(ctx.team.name)} · ${esc(ROLLEN[ctx.rolle] || '')}</p><h1>${esc(b.titel)}</h1></header>
    ${seiten.length > 1 ? `<nav class="reiter" aria-label="${esc(b.titel)}">${seiten.map((s) => `<a href="#/${b.id}/${s.id}" class="${s.id === seite.id ? 'aktiv' : ''}">${esc(s.titel)}</a>`).join('')}</nav>` : ''}
    <div id="seite"></div>`;
  const ziel = $('#seite');
  const render = SEITEN[`${b.id}/${seite.id}`];
  try {
    if (render) {
      const r = render(ziel, ctx);
      if (r && r.catch) r.catch(fehlerZeigen);
    } else {
      ziel.innerHTML = `<section class="karte geplant"><div class="karte-kopf"><h2>${esc(seite.titel)}</h2><span class="marke">Kommt später</span></div>
        <ul class="haken">${(seite.geplant || []).map((g) => `<li>${esc(g)}</li>`).join('')}</ul></section>`;
    }
  } catch (f) { fehlerZeigen(f); ziel.innerHTML = '<p class="fehler">Diese Seite konnte nicht angezeigt werden.</p>'; }
  if (!zeigeSeite.ersterAufruf) zeigeSeite.ersterAufruf = true; else el.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

// ---------- Anmeldung & Einladung (nur online) ----------
function vollbild(html) {
  document.body.classList.add('ohne-nav');
  inhalt().innerHTML = `<div class="anmeldung"><div class="marke-kopf gross"><img src="bilder/wappen.png" alt="Wappen SV Soltau" width="72" height="72"><div><strong>SV Soltau</strong><span>Teamzentrale</span></div></div>${html}</div>`;
}

function anmeldeSeite(meldung = '') {
  let modus = 'anmelden';
  const zeichne = () => {
    vollbild(`
      <div class="reiter mitte"><a href="#" data-m="anmelden" class="${modus === 'anmelden' ? 'aktiv' : ''}">Anmelden</a><a href="#" data-m="registrieren" class="${modus === 'registrieren' ? 'aktiv' : ''}">Registrieren</a></div>
      ${meldung ? `<p class="karte termin">${esc(meldung)}</p>` : ''}
      <form class="karte formular" id="login">
        ${modus === 'registrieren' ? '<label>Dein Name<input name="name" autocomplete="name" required></label>' : ''}
        <label>E-Mail<input name="email" type="email" autocomplete="email" required></label>
        <label>Passwort${modus === 'registrieren' ? ' (mind. 10 Zeichen)' : ''}<input name="pw" type="password" autocomplete="${modus === 'registrieren' ? 'new-password' : 'current-password'}" minlength="${modus === 'registrieren' ? 10 : 1}" required></label>
        <p class="fehler" aria-live="polite"></p>
        <button class="knopf" type="submit">${modus === 'anmelden' ? 'Anmelden' : 'Konto erstellen'}</button>
        ${modus === 'anmelden' ? '<button class="link-knopf" type="button" data-a="vergessen">Passwort vergessen?</button>' : '<p class="grau klein">Registrieren lohnt sich mit einem Einladungslink vom Trainer oder Verein.</p>'}
      </form>`);
    inhalt().querySelectorAll('[data-m]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); modus = a.dataset.m; meldung = ''; zeichne(); }));
    const f = $('#login');
    f.onsubmit = async (e) => {
      e.preventDefault();
      const fehler = f.querySelector('.fehler'); fehler.textContent = '';
      try {
        if (modus === 'anmelden') await daten.anmelden(f.email.value.trim(), f.pw.value);
        else {
          if (f.pw.value.length < 10) { fehler.textContent = 'Bitte mindestens 10 Zeichen.'; return; }
          merke('name', f.name.value.trim());
          if (!await daten.registrieren(f.email.value.trim(), f.pw.value, f.name.value.trim())) {
            meldung = 'Fast geschafft: Bitte bestätige deine E-Mail-Adresse über den Link, den wir dir geschickt haben.'; modus = 'anmelden'; return zeichne();
          }
        }
        starten();
      } catch (x) { fehler.textContent = x.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch.' : x.message; }
    };
    const v = f.querySelector('[data-a=vergessen]');
    if (v) v.onclick = async () => {
      if (!f.email.value.trim()) { f.querySelector('.fehler').textContent = 'Bitte zuerst die E-Mail eintragen.'; return; }
      try { await daten.passwortVergessen(f.email.value.trim()); meldung = 'Wir haben dir einen Link zum Zurücksetzen geschickt.'; zeichne(); } catch (x) { f.querySelector('.fehler').textContent = x.message; }
    };
  };
  zeichne();
}

function ohneRolleSeite() {
  vollbild(`<section class="karte"><h2>Willkommen${z.ich.name ? ', ' + esc(z.ich.name) : ''}!</h2>
    <p>Dein Konto ist noch keiner Mannschaft zugeordnet. Öffne den Einladungslink deines Trainers oder gib den Code ein.</p>
    <form id="code" class="formular"><label>Einladungscode<input name="code" autocomplete="off" required style="text-transform:uppercase"></label>
    <p class="fehler"></p><button class="knopf">Einlösen</button></form>
    <button class="link-knopf" data-a="ab">Abmelden</button></section>`);
  $('#code').onsubmit = (e) => { e.preventDefault(); einloesen(e.target.code.value, e.target.querySelector('.fehler')); };
  inhalt().querySelector('[data-a=ab]').onclick = () => { daten.abmelden(); location.reload(); };
}

async function einloesen(code, fehlerEl) {
  try {
    await daten.einladungAnnehmen(code.trim(), z.ich?.name || merke('name') || '');
    try { sessionStorage.removeItem('tz-code'); } catch { /* egal */ }
    hinweis('Einladung angenommen');
    location.hash = '#/uebersicht';
    starten();
  } catch (x) { if (fehlerEl) fehlerEl.textContent = x.message; else fehlerZeigen(x); }
}

function einladungSeite(code) {
  if (!daten.online) { hinweis('Einladungen funktionieren erst nach dem Einrichten.'); location.hash = '#/uebersicht'; return; }
  try { sessionStorage.setItem('tz-code', code); } catch { /* egal */ }
  if (!daten.sitzung()) return anmeldeSeite('Du wurdest in die Teamzentrale eingeladen. Bitte registriere dich oder melde dich an – danach wird die Einladung automatisch eingelöst.');
  einloesen(code);
}

async function passwortNeuSeite() {
  const w = await formular('Neues Passwort festlegen', [{ name: 'pw', label: 'Neues Passwort (mind. 10 Zeichen)', typ: 'passwort', pflicht: true }]);
  if (w && w.pw.length >= 10) { try { await daten.passwortSetzen(w.pw); hinweis('Passwort gespeichert'); } catch (f) { fehlerZeigen(f); } }
  location.hash = '#/uebersicht';
}

// ---------- Mitgliedsantrag über Link (auch ohne Konto) ----------
function anmeldungsformular(token) {
  document.body.classList.add('ohne-nav');
  window.scrollTo(0, 0);
  anmeldung.formularSeite(inhalt(), token, { zurueck: z.teamId ? '#/spieler/neuanmeldung' : null });
}

// ---------- Start ----------
async function starten() {
  const linkTyp = daten.sitzungAusLink();
  if (linkTyp) history.replaceState(null, '', location.pathname + (linkTyp === 'recovery' ? '#/passwort' : '#/uebersicht'));
  inhalt().innerHTML = '<p class="laden-text">Lade …</p>';
  let s;
  try { s = await daten.start(); } catch (f) {
    if (f.status === 401 || f.status === 403) { daten.abmelden(); return anmeldeSeite('Bitte erneut anmelden.'); }
    vollbild(`<section class="karte"><h2>Keine Verbindung</h2><p>${esc(f.message)}</p><button class="knopf" onclick="location.reload()">Erneut versuchen</button></section>`);
    return;
  }
  if (!s.angemeldet) {
    const [b, c] = location.hash.replace(/^#\/?/, '').split('/');
    if (b === 'anmeldung') return anmeldungsformular(c);
    if (b === 'einladung') return einladungSeite(c);
    return anmeldeSeite();
  }
  z.ich = s.ich; z.mitglied = s.mitglied;
  let offen = null; try { offen = sessionStorage.getItem('tz-code'); } catch { /* egal */ }
  if (daten.online && offen) return einloesen(offen);
  if (location.hash.startsWith('#/einladung/')) return einladungSeite(location.hash.split('/')[2]);
  const teams = meineTeams();
  if (!teams.length && location.hash.startsWith('#/anmeldung/')) return anmeldungsformular(location.hash.split('/')[2]);
  if (!teams.length) return ohneRolleSeite();
  document.body.classList.remove('ohne-nav');
  const gemerkt = merke('team');
  z.teamId = teams.some((t) => t.id === gemerkt) ? gemerkt : (teams.find((t) => t.name.startsWith('U10')) || teams[0]).id;
  try { await daten.ladeTeam(z.teamId); } catch (f) { fehlerZeigen(f); }
  zeichneKopf();
  if (location.hash === '#/passwort') passwortNeuSeite();
  zeigeSeite();
}

$('#team-wahl').addEventListener('change', (e) => teamWechseln(e.target.value));
$('#rollen-wahl').addEventListener('change', (e) => { z.demoRolle = merke('rolle', e.target.value) || e.target.value; zeichneKopf(); zeigeSeite(); });
window.addEventListener('hashchange', () => {
  if (z.teamId) zeigeSeite();
  else if (location.hash.startsWith('#/einladung/')) einladungSeite(location.hash.split('/')[2]);
  else if (location.hash.startsWith('#/anmeldung/')) anmeldungsformular(location.hash.split('/')[2]);
});
push.registrieren();
starten();
