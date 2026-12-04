// Push-Benachrichtigungen (Web Push): Einschalten pro Gerät, Einstellungen, und Senden bei Ereignissen.
// Ersetzt automatische WhatsApp-Nachrichten – ohne Meta, ohne Kosten. Die WhatsApp-Teilen-Knöpfe bleiben.
import * as daten from '../daten.js';
import { liste } from '../daten.js';
import { PUSH_PUBLIC_KEY } from '../../config.js';
import { esc, hinweis, fehlerZeigen } from '../ui.js';
import { kader } from '../logik.js';

export const ARTEN = {
  mitteilungen: ['Neue Mitteilungen', 'Infos vom Trainerteam'],
  termine: ['Termin-Änderungen', 'Absagen, neue Uhrzeit oder neuer Ort, freigegebene Aufstellung'],
  erinnerungen: ['Erinnerung zu-/absagen', 'Wenn für einen Termin noch keine Rückmeldung da ist'],
  rueckmeldungen: ['Absagen von Spielern', 'Nur für das Trainerteam: wer kurzfristig absagt'],
};
const STANDARD = { mitteilungen: true, termine: true, erinnerungen: true, rueckmeldungen: true };
const MERK = 'tz-push-einstellungen';

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const alsApp = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const unterstuetzt = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const eingerichtet = () => Boolean(daten.online && PUSH_PUBLIC_KEY);

function lokaleEinstellungen() { try { return { ...STANDARD, ...JSON.parse(localStorage.getItem(MERK) || '{}') }; } catch { return { ...STANDARD }; } }
function lokalSpeichern(e) { try { localStorage.setItem(MERK, JSON.stringify(e)); } catch { /* egal */ } }

// Service Worker beim Start registrieren (nur wo möglich)
export function registrieren() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').catch(() => { /* z. B. in der Vorschau nicht erlaubt */ });
}

async function aktuellesAbo() {
  if (!unterstuetzt()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

const schluessel = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const roh = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(roh, (c) => c.charCodeAt(0)); };
const geraetName = () => `${/iPhone|iPad/.test(navigator.userAgent) ? 'iPhone/iPad' : /Android/.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.userAgent) ? 'Mac' : /Windows/.test(navigator.userAgent) ? 'Windows' : 'Gerät'} · ${new Date().toLocaleDateString('de-DE')}`;

async function einschalten() {
  const erlaubnis = await Notification.requestPermission();
  if (erlaubnis !== 'granted') throw new Error('Benachrichtigungen wurden im Browser nicht erlaubt. Bitte in den Einstellungen des Handys freigeben.');
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  const abo = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: schluessel(PUSH_PUBLIC_KEY) });
  await daten.pushAboSpeichern(abo, geraetName(), lokaleEinstellungen());
  return abo;
}

// ---------- Senden bei Ereignissen ----------
// an: 'alle' (Mannschaft), 'erinnerung' (Eltern der spieler_ids), 'absage' (Trainerteam)
export async function benachrichtigen(ctx, { art, titel, text, url, spieler_ids = [], tag }) {
  try {
    const r = await daten.pushSenden({ mannschaft_id: ctx.team.id, art, titel, text, url, spieler_ids, tag });
    if (r?.demo) {
      const n = art === 'erinnerung' ? spieler_ids.length : art === 'absage' ? liste('tz_mitglied', { mannschaft_id: ctx.team.id }).filter((m) => m.rolle === 'chef' || m.rolle === 'co').length : kader(ctx.team.id).length;
      hinweis(`🔔 Push an ${n} ${art === 'absage' ? 'Trainer' : 'Familien'} (Vorschau)`);
    } else if (r?.gesendet) hinweis(`🔔 Push an ${r.gesendet} Gerät${r.gesendet === 1 ? '' : 'e'} gesendet`);
    return r;
  } catch (f) {
    console.warn('Push nicht gesendet:', f);
    return null; // die eigentliche Aktion ist trotzdem gespeichert
  }
}

// ---------- Hinweis auf der Startseite ----------
export function hinweisKarte() {
  if (!eingerichtet() || !unterstuetzt() || Notification.permission !== 'default') return '';
  try { if (localStorage.getItem('tz-push-hinweis') === 'weg') return ''; } catch { /* egal */ }
  return `<section class="karte push-hinweis"><div><strong>🔔 Benachrichtigungen einschalten</strong>
    <small>Absagen, Änderungen und neue Mitteilungen direkt aufs Handy – statt in der WhatsApp-Gruppe unterzugehen.</small></div>
    <div class="aktionen"><a class="knopf klein" href="#/profil/benachrichtigungen">Einschalten</a><button class="knopf klein leise" data-a="push-spaeter">Später</button></div></section>`;
}
export function hinweisKlick(e) {
  if (!e.target.closest('[data-a=push-spaeter]')) return false;
  try { localStorage.setItem('tz-push-hinweis', 'weg'); } catch { /* egal */ }
  e.target.closest('.push-hinweis')?.remove();
  return true;
}

// ---------- Seite: Profil → Benachrichtigungen ----------
export async function einstellungenSeite(el, ctx) {
  const e = lokaleEinstellungen();
  const arten = Object.entries(ARTEN).filter(([k]) => k !== 'rueckmeldungen' || ctx.trainer);
  const schalter = (aktiv) => `<ul class="schalter-liste">${arten.map(([k, [t, u]]) => `<li><label class="schalter"><input type="checkbox" data-art="${k}" ${e[k] !== false ? 'checked' : ''} ${aktiv ? '' : 'disabled'}><span class="regler-knopf" aria-hidden="true"></span>
    <span><strong>${esc(t)}</strong><small>${esc(u)}</small></span></label></li>`).join('')}</ul>`;
  const erklaerung = `<p class="grau klein">Benachrichtigungen kommen von der Teamzentrale selbst – kostenlos, ohne WhatsApp und ohne Weitergabe an Meta. Die WhatsApp-Knöpfe zum Teilen in eure Gruppen bleiben zusätzlich.</p>`;

  if (!eingerichtet()) {
    el.innerHTML = `<section class="karte"><h2>Benachrichtigungen</h2>
      <p>${daten.online ? 'Push ist noch nicht eingerichtet (Schlüssel fehlt). Anleitung: docs/TEAMZENTRALE_EINRICHTUNG.md, Abschnitt 2d.' : 'In der Vorschau werden keine echten Benachrichtigungen verschickt. Du siehst aber, wann eine Nachricht rausgehen würde (🔔-Hinweis unten am Bildschirm).'}</p>
      ${schalter(false)}${erklaerung}</section>`;
    el.onclick = null; return;
  }
  if (!unterstuetzt() || (ios() && !alsApp())) {
    el.innerHTML = `<section class="karte"><h2>Benachrichtigungen</h2>
      ${ios() && !alsApp() ? `<p><strong>Auf dem iPhone zuerst die App zum Home-Bildschirm hinzufügen:</strong></p>
        <ol class="schritte-liste"><li>Unten in Safari auf „Teilen“ <span aria-hidden="true">⬆︎</span> tippen</li><li>„Zum Home-Bildschirm“ wählen</li><li>Die Teamzentrale über das neue Symbol öffnen und hier Benachrichtigungen einschalten</li></ol>`
        : '<p>Dieser Browser unterstützt keine Benachrichtigungen. Bitte Chrome, Firefox, Edge oder Safari (ab iOS 16.4) verwenden.</p>'}
      ${erklaerung}</section>`;
    el.onclick = null; return;
  }
  el.innerHTML = '<p class="laden-text">Lade …</p>';
  let abo = null;
  try { abo = await aktuellesAbo(); } catch { /* egal */ }
  const verweigert = Notification.permission === 'denied';
  el.innerHTML = `<section class="karte"><div class="karte-kopf"><h2>Benachrichtigungen auf diesem Gerät</h2><span class="marke ${abo ? 'voll' : ''}">${abo ? 'An' : 'Aus'}</span></div>
      ${verweigert ? '<p><strong>Im Browser blockiert.</strong> Bitte in den Handy-/Browser-Einstellungen für diese Seite „Benachrichtigungen erlauben“ und neu laden.</p>' : ''}
      <div class="aktionen">${abo ? '<button class="knopf klein zweit" data-a="test">Test-Benachrichtigung</button><button class="knopf klein leise" data-a="aus">Ausschalten</button>' : `<button class="knopf" data-a="an" ${verweigert ? 'disabled' : ''}>🔔 Benachrichtigungen einschalten</button>`}</div>
    </section>
    <section class="karte"><h2>Was möchtest du bekommen?</h2>${schalter(true)}${erklaerung}</section>`;
  el.onclick = async (ev) => {
    const a = ev.target.closest('[data-a]')?.dataset.a; if (!a) return;
    try {
      if (a === 'an') { await einschalten(); hinweis('Benachrichtigungen sind an'); return ctx.neu(); }
      if (a === 'aus') { const x = await aktuellesAbo(); if (x) { await daten.pushAboLoeschen(x.endpoint); await x.unsubscribe(); } hinweis('Ausgeschaltet'); return ctx.neu(); }
      if (a === 'test') { const r = await daten.pushSenden({ art: 'test', titel: 'SV Soltau Teamzentrale', text: 'Benachrichtigungen funktionieren ✓', url: '#/profil/benachrichtigungen' }); hinweis(r?.gesendet ? 'Test gesendet – kommt gleich an' : 'Kein Gerät erreicht'); }
    } catch (f) { fehlerZeigen(f); }
  };
  el.onchange = async (ev) => {
    const k = ev.target.dataset.art; if (!k) return;
    const neu = { ...lokaleEinstellungen(), [k]: ev.target.checked };
    lokalSpeichern(neu);
    try { if (abo) await daten.pushEinstellungenSpeichern(abo.endpoint, neu); hinweis('Gespeichert'); } catch (f) { fehlerZeigen(f); }
  };
}
