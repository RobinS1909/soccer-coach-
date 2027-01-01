// Trainer-Bereich: Übersicht, Anwesenheit, Wochenplan, Kinder verwalten.
import { demo, trainerSitzung, trainerLogin, trainerLogout, passwortVergessen, passwortSetzen } from './api.js';
import { daten as td } from './trainer-daten.js';
import { wocheVon, plusTage, isoDatum, ausIso, wochenText, berechneWoche, standardPlan, kw, auswertung, sonstigeInWoche } from './regeln.js';
import { esc, $, frage, meldung } from './util.js';
import { teilen } from './teilen.js';
import { pdfsErstellen, mailText, mailOeffnen, herunterladen, EMPFAENGER, datumDe, ZAHLWEISE, NFV_ART, GESCHLECHT, brauchtInternational } from './antrag-pdf.js';

// Knopf sperren, solange die Anfrage läuft – verhindert doppeltes Anlegen bei Doppel-Tipp
async function gesperrt(knopf, fn) {
  if (!knopf || knopf.disabled) return;
  knopf.disabled = true;
  try { return await fn(); } finally { if (knopf.isConnected) knopf.disabled = false; }
}

let el;
let daten;
let tab = 'uebersicht';
let woche = wocheVon();
let tag = isoDatum();

export function zeigeTrainer(container, inhalt, unterseite) {
  el = container;
  daten = inhalt;
  if (!trainerSitzung()) return zeigeLogin();
  if (unterseite === 'passwort' && !demo) return zeigePasswortSetzen();
  render();
}

function zeigePasswortSetzen() {
  el.innerHTML = `
    <section class="karte">
      <h1>Passwort festlegen</h1>
      <p class="klein">Mindestens 10 Zeichen. Damit meldest du dich künftig im Trainer-Bereich an.</p>
      <form id="pw-form">
        <label>Neues Passwort<input type="password" id="pw1" autocomplete="new-password" minlength="10" required></label>
        <label>Passwort wiederholen<input type="password" id="pw2" autocomplete="new-password" minlength="10" required></label>
        <p class="fehler" id="fehler"></p>
        <button class="knopf" type="submit">Passwort speichern</button>
      </form>
    </section>`;
  $('#pw-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const a = $('#pw1').value;
    if (a.length < 10) return ($('#fehler').textContent = 'Bitte mindestens 10 Zeichen.');
    if (a !== $('#pw2').value) return ($('#fehler').textContent = 'Die beiden Passwörter sind nicht gleich.');
    try {
      await passwortSetzen(a);
      await meldung('Passwort gespeichert. Du bist angemeldet.');
      location.hash = '#/trainer';
    } catch (e) {
      $('#fehler').textContent = e.status === 401 || e.status === 403 ? 'Der Link ist abgelaufen. Bitte „Passwort vergessen?“ erneut nutzen.' : e.message;
    }
  });
}

function zeigeLogin(meldung = '') {
  el.innerHTML = `
    <section class="karte">
      <h1>Trainer-Bereich</h1>
      <p class="klein">Nur für das Trainerteam.</p>
      <form id="login">
        ${demo ? `<div class="hinweis gelb"><strong>Demo-Modus:</strong> Einfach auf „Anmelden“ tippen – kein Passwort nötig. Alle Daten sind Beispiele und bleiben auf diesem Gerät.</div>` : `
        <label>E-Mail<input type="email" id="email" autocomplete="username" required></label>
        <label>Passwort<input type="password" id="pw" autocomplete="current-password" required></label>`}
        <p class="fehler" id="fehler">${esc(meldung)}</p>
        <button class="knopf" type="submit">Anmelden</button>
      </form>
      ${demo ? '' : '<button class="link" id="vergessen">Passwort vergessen?</button>'}
    </section>`;
  $('#vergessen')?.addEventListener('click', async () => {
    const email = $('#email').value.trim();
    if (!email) return ($('#fehler').textContent = 'Bitte oben zuerst deine E-Mail eintragen.');
    try {
      await passwortVergessen(email);
      meldung(`Falls ${email} als Trainer eingetragen ist, kommt gleich eine E-Mail mit einem Link zum Festlegen des Passworts. Bitte auch im Spam-Ordner schauen.`);
    } catch (e) {
      $('#fehler').textContent = e.status === 429 ? 'Zu viele Versuche – bitte in einer Stunde erneut probieren.' : e.message;
    }
  });
  $('#login').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await trainerLogin($('#email')?.value.trim(), $('#pw')?.value);
      render();
    } catch (e) {
      $('#fehler').textContent = e.status ? 'E-Mail oder Passwort falsch.' : e.message;
    }
  });
}

async function render() {
  const tabs = { uebersicht: 'Übersicht', auswertung: 'Auswertung', anwesenheit: 'Anwesenheit', plan: 'Wochenplan', kinder: 'Kinder', antraege: 'Anträge', team: 'Team' };
  el.innerHTML = `
    <div class="kopfzeile"><h1>Trainer</h1><div><a class="link" href="#/qr">QR-Code</a><button class="link" id="logout">Abmelden</button></div></div>
    <div class="tabs">${Object.entries(tabs).map(([k, n]) => `<button data-tab="${k}" class="${tab === k ? 'aktiv' : ''}">${n}</button>`).join('')}</div>
    <div id="inhalt"><div class="laden">⚽</div></div>`;
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));
  $('#logout').addEventListener('click', () => { trainerLogout(); zeigeLogin(); });
  const inhalt = $('#inhalt');
  try {
    if (tab === 'uebersicht') await uebersicht(inhalt);
    if (tab === 'anwesenheit') await anwesenheit(inhalt);
    if (tab === 'plan') await plan(inhalt);
    if (tab === 'kinder') await kinder(inhalt);
    if (tab === 'team') await team(inhalt);
    if (tab === 'antraege') await antraege(inhalt);
    if (tab === 'auswertung') await auswertungAnzeigen(inhalt);
  } catch (e) {
    if (e.status === 401 || !trainerSitzung()) return zeigeLogin('Bitte neu anmelden.');
    inhalt.innerHTML = `<div class="hinweis">Fehler: ${esc(e.message)}</div>`;
  }
}

function wochenWahl() {
  return `<div class="wochenwahl"><button class="rund" id="vor" aria-label="Vorige Woche">‹</button><strong>${esc(wochenText(woche))}</strong><button class="rund" id="nach" aria-label="Nächste Woche">›</button></div>`;
}
function wochenWahlAktiv() {
  $('#vor').addEventListener('click', () => { woche = plusTage(woche, -7); render(); });
  $('#nach').addEventListener('click', () => { woche = plusTage(woche, 7); render(); });
}

const titel = (id) => daten.uebungen.find((u) => u.id === id)?.titel || id;

// Plan einer Woche: eigener Plan aus der Datenbank, sonst der automatische Wechsel-Plan
async function ladePlan(w) {
  const p = await td.plan(w);
  const auto = standardPlan(daten, w);
  const rows = p.length ? p : [...auto.basis.map((id) => ({ uebung_id: id, art: 'basis' })), ...auto.zusatz.map((id) => ({ uebung_id: id, art: 'zusatz' }))];
  return { rows, basis: rows.filter((x) => x.art === 'basis').map((x) => x.uebung_id), eigener: p.length > 0, auto };
}

// Text für die WhatsApp-Gruppe (ohne Namen der Kinder)
function wochenstandText({ kinderAnzahl, fertig, prozent, wocheIso, istAktuell }) {
  const kopf = `⚽ *Wochenstand KW ${kw(wocheIso)} – U10*`;
  const zahl = `🏆 *${fertig} von ${kinderAnzahl}* Kindern haben ihr Wochenziel schon geschafft!\n📊 Team-Fortschritt: *${prozent} %*`;
  let schluss;
  if (!istAktuell) schluss = prozent >= 80 ? 'Super Woche, Leute – das merkt man auf dem Platz! 💪' : 'Danke an alle, die dabei waren! Diese Woche schaffen wir noch mehr. 💪';
  else if (prozent >= 80) schluss = 'Stark, Leute! 🔥 Wer noch fehlt: Bis Sonntag ist Zeit – holt euch euer Häkchen!';
  else if (prozent >= 40) schluss = 'Halbzeit! ⏱️ Noch ein paar Minuten Training und der gelbe Balken ist voll. Bis Sonntag ist Zeit! 💪';
  else schluss = 'Los geht’s! 🚀 Jede Übung dauert nur 5–10 Minuten. Wer beim Training gefehlt hat: denkt an die Extra-Einheiten!';
  return `${kopf}\n\n${zahl}\n\n${schluss}\n\n👉 https://training.svsoltau.de/`;
}

// ---------- Übersicht ----------
async function uebersicht(inhalt) {
  const bis = plusTage(woche, 7);
  const [kids, erl, trainings, p, sonst, antr] = await Promise.all([
    td.kinder(),
    td.erledigungen(woche, bis),
    td.trainings(woche, bis),
    ladePlan(woche),
    td.sonstige(plusTage(woche, -56), plusTage(isoDatum(), 2)),
    td.antraege().catch(() => []),
  ]);
  const offeneAntraege = antr.filter((x) => x.status === 'offen').length;
  const zeilen = kids.map((k) => {
    const erledigt = erl.filter((e) => e.kind_id === k.id).map((e) => e.uebung_id);
    const verpasst = trainings.filter((t) => t.anwesenheit.some((a) => a.kind_id === k.id && !a.anwesend)).length;
    const sonstige = sonstigeInWoche(sonst, k.id, woche);
    const eintraege = sonst.filter((x) => x.kind_id === k.id && x.datum >= woche && x.datum < bis);
    return { k, erledigt: [...new Set(erledigt)], verpasst, eintraege, r: berechneWoche({ basis: p.basis, verpasst, erledigt, sonstige }) };
  });
  const fertig = zeilen.filter((z) => z.r.fertig).length;
  const offen = sonst.filter((x) => x.status === 'offen');
  const nameVon = Object.fromEntries(kids.map((k) => [k.id, k.name]));
  const summeIst = zeilen.reduce((a, z) => a + z.r.ist, 0);
  const summeSoll = zeilen.reduce((a, z) => a + z.r.soll, 0);
  const prozent = summeSoll ? Math.round((summeIst / summeSoll) * 100) : 0;
  inhalt.innerHTML = `
    ${offeneAntraege ? `<button class="antrag-karte offen" id="zu-antraegen"><span class="antrag-icon">📝</span><span><strong>${offeneAntraege === 1 ? 'Neuer Antrag' : `${offeneAntraege} neue Anträge`} zum Prüfen</strong><br><span class="klein">Mitgliedsantrag / Spielerpass von Eltern</span></span><span class="pfeil">›</span></button>` : ''}
    ${offen.length ? `<section class="karte pruefen">
      <h2>📝 Andere Übungen prüfen <span class="zaehler">${offen.length}</span></h2>
      <p class="klein">Von den Eltern eingetragen (ohne App trainiert). Anerkennen = zählt als Wochenaufgabe(n).</p>
      <div class="liste">${offen.map((x) => `
        <div class="sonstige-eintrag">
          <div class="sonstige-kopf"><strong>${esc(nameVon[x.kind_id] || '?')}</strong><span class="sonstige-status">${esc(ausIso(x.datum).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }))} · ${x.minuten} Min</span></div>
          <p>${esc(x.text)}</p>
          <div class="pruef-knoepfe">
            <label class="klein">zählt als <select data-aufgaben="${x.id}">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${n === Math.min(4, Math.max(1, Math.floor(x.minuten / 10))) ? 'selected' : ''}>${n} ${n === 1 ? 'Aufgabe' : 'Aufgaben'}</option>`).join('')}</select></label>
            <button class="anw da" data-anerkennen="${x.id}">✓ Anerkennen</button>
            <button class="anw" data-ablehnen="${x.id}">✗ Ablehnen</button>
          </div>
        </div>`).join('')}</div>
    </section>` : ''}
    ${wochenWahl()}
    ${!p.eigener ? `<div class="hinweis">Automatischer Plan ${p.auto.nummer} von ${p.auto.anzahl} (wechselt jede Woche). Ändern unter „Wochenplan“.</div>` : ''}
    <section class="karte"><p class="zahl"><strong>${fertig}</strong> von ${kids.length} Kindern haben ihr Soll erfüllt</p>
    <div class="balken"><span style="width:${prozent}%"></span></div>
    <p class="klein">Team-Fortschritt: ${prozent} % · ${trainings.length} Training(s) eingetragen · Pflicht: ${p.basis.length} Einheiten · +2 je verpasstes Training</p>
    ${kids.length ? '<button class="knopf zweit" id="whatsapp">📋 Wochenstand für WhatsApp kopieren</button>' : ''}
    <button class="knopf zweit" id="app-teilen">📣 App weiterempfehlen</button></section>
    <div class="liste">${zeilen.map(({ k, erledigt, verpasst, eintraege, r }) => `
      <details class="kind-zeile ${r.fertig ? 'fertig' : ''}">
        <summary><span class="name">${esc(k.name)}</span><span class="mini-balken"><span style="width:${r.soll ? (r.ist / r.soll) * 100 : 0}%"></span></span><span class="wert">${r.ist}/${r.soll}${r.fertig ? ' ✓' : ''}</span></summary>
        <p class="klein">${verpasst ? `Training verpasst: ${verpasst}× → ${r.extraSoll} Extra-Einheiten (${r.extraIst} erledigt)` : 'Kein Training verpasst'}</p>
        <p class="klein">Erledigt: ${erledigt.length ? erledigt.map((id) => esc(titel(id))).join(', ') : '–'}</p>
        ${eintraege.length ? `<p class="klein">Andere Übungen: ${eintraege.map((x) => `${x.minuten} Min (${x.status === 'anerkannt' ? `✅ ${x.aufgaben}` : x.status === 'offen' ? '⏳' : '❌'}) – ${esc(x.text)}`).join(' · ')}</p>` : ''}
      </details>`).join('') || '<p>Noch keine Kinder angelegt.</p>'}</div>`;
  wochenWahlAktiv();
  $('#zu-antraegen')?.addEventListener('click', () => { tab = 'antraege'; render(); });
  inhalt.querySelectorAll('[data-anerkennen]').forEach((b) => b.addEventListener('click', async () => {
    const n = Number(inhalt.querySelector(`[data-aufgaben="${b.dataset.anerkennen}"]`).value);
    try { await gesperrt(b, () => td.sonstigeSetzen(b.dataset.anerkennen, 'anerkannt', n)); } catch (e) { return meldung(e.message); }
    render();
  }));
  inhalt.querySelectorAll('[data-ablehnen]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await frage('Diesen Eintrag nicht anerkennen? Die Eltern sehen dann „nicht anerkannt“.', 'Nicht anerkennen', true))) return;
    try { await td.sonstigeSetzen(b.dataset.ablehnen, 'abgelehnt', 0); } catch (e) { return meldung(e.message); }
    render();
  }));
  $('#app-teilen')?.addEventListener('click', () => teilen('trainer'));
  $('#whatsapp')?.addEventListener('click', async () => {
    const text = wochenstandText({ kinderAnzahl: kids.length, fertig, prozent, wocheIso: woche, istAktuell: woche === wocheVon() });
    let kopiert = false;
    try { await navigator.clipboard.writeText(text); kopiert = true; } catch { /* Fallback unten */ }
    zeigeText(kopiert ? 'Kopiert! In WhatsApp einfügen und senden.' : 'Text markieren, kopieren und in WhatsApp einfügen:', text);
  });
}

function zeigeText(titel, text) {
  const div = document.createElement('div');
  div.className = 'feier';
  div.innerHTML = `<div class="feier-box"><h2>${esc(titel)}</h2>
    <textarea class="whatsapp-text" rows="10" readonly aria-label="Text für WhatsApp">${esc(text)}</textarea>
    <button class="knopf">Fertig</button></div>`;
  document.body.appendChild(div);
  $('textarea', div).addEventListener('focus', (ev) => ev.target.select());
  $('button', div).addEventListener('click', () => div.remove());
}

// ---------- Anwesenheit ----------
async function anwesenheit(inhalt) {
  const [kids, tr] = await Promise.all([
    td.kinder(),
    td.trainings(tag, plusTage(tag, 1)),
  ]);
  const t = tr[0];
  const status = (kid) => t?.anwesenheit.find((a) => a.kind_id === kid)?.anwesend;
  inhalt.innerHTML = `
    <section class="karte">
      <p class="klein" style="margin:0 0 8px">Trainingstag</p>
      <div class="wochenwahl tageswahl">
        <button class="rund" id="tag-vor" aria-label="Einen Tag zurück">‹</button>
        <strong>${ausIso(tag).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</strong>
        <button class="rund" id="tag-nach" aria-label="Einen Tag vor">›</button>
      </div>
      ${tag !== isoDatum() ? '<button class="link mitte block-link" id="tag-heute">Zurück zu heute</button>' : '<p class="klein mitte" style="margin:6px 0 0">Heute</p>'}
    </section>
    ${!t ? `<button class="knopf" id="anlegen">Training an diesem Tag eintragen</button>` : `
      <div class="zeile-knoepfe"><button class="knopf zweit" id="alleda">Alle waren da</button></div>
      <div class="liste">${kids.map((k) => { const s = status(k.id); return `
        <div class="anw-zeile"><span class="name">${esc(k.name)}</span>
          <button class="anw ${s === true ? 'da' : ''}" data-kid="${k.id}" data-wert="true">✓ Da</button>
          <button class="anw ${s === false ? 'weg' : ''}" data-kid="${k.id}" data-wert="false">✗ Fehlt</button></div>`; }).join('')}</div>
      <p class="klein">Beim Eintragen sind erst einmal alle „da“ – tippe nur bei den Kindern auf „Fehlt“, die nicht da waren. Wer fehlt, bekommt 2 Extra-Einheiten in dieser Woche.</p>
      <button class="link" id="tr-loeschen">Dieses Training löschen</button>`}`;
  $('#tag-vor').addEventListener('click', () => { tag = plusTage(tag, -1); render(); });
  $('#tag-nach').addEventListener('click', () => { tag = plusTage(tag, 1); render(); });
  $('#tag-heute')?.addEventListener('click', () => { tag = isoDatum(); render(); });
  $('#anlegen')?.addEventListener('click', (ev) => gesperrt(ev.currentTarget, async () => {
    await td.trainingAnlegen(tag);
    // Alle zunächst als „da“ eintragen – dann nur noch die Fehlenden antippen
    const [neu] = await td.trainings(tag, plusTage(tag, 1));
    if (neu && kids.length) await td.anwesenheitSetzen(kids.map((k) => ({ training_id: neu.id, kind_id: k.id, anwesend: true })));
    render();
  }));
  $('#alleda')?.addEventListener('click', (ev) => gesperrt(ev.currentTarget, async () => {
    await td.anwesenheitSetzen(kids.map((k) => ({ training_id: t.id, kind_id: k.id, anwesend: true })));
    render();
  }));
  inhalt.querySelectorAll('.anw').forEach((b) => b.addEventListener('click', async () => {
    const zeile = b.parentElement;
    zeile.querySelectorAll('.anw').forEach((x) => x.classList.remove('da', 'weg'));
    b.classList.add(b.dataset.wert === 'true' ? 'da' : 'weg');
    try {
      await td.anwesenheitSetzen([{ training_id: t.id, kind_id: b.dataset.kid, anwesend: b.dataset.wert === 'true' }]);
    } catch (e) { meldung(e.message); render(); }
  }));
  $('#tr-loeschen')?.addEventListener('click', async () => {
    if (!(await frage('Training samt Anwesenheit löschen?', 'Löschen', true))) return;
    await td.trainingLoeschen(t.id);
    render();
  });
}

// ---------- Wochenplan ----------
async function plan(inhalt) {
  const p = await ladePlan(woche);
  const art = Object.fromEntries(p.rows.map((r) => [r.uebung_id, r.art]));
  inhalt.innerHTML = `
    ${wochenWahl()}
    ${!p.eigener ? `<div class="hinweis gelb">Diese Woche gilt der <strong>automatische Plan ${p.auto.nummer} von ${p.auto.anzahl}</strong> – er wechselt jede Woche von selbst. Du musst nichts tun. Tippst du unten etwas an, wird daraus dein eigener Plan für diese Woche.</div>` : `<div class="hinweis">Eigener Plan für diese Woche. <button class="link" id="auto">Zurück zum automatischen Plan</button></div>`}
    <p class="klein"><strong>Pflicht</strong> = für alle Kinder. <strong>Extra</strong> = Vorschläge für Kinder, die beim Training gefehlt haben (je Fehltraining 2 Einheiten).</p>
    <div class="liste">${[...daten.uebungen].sort((x, y) => Object.keys(daten.schwerpunkte).indexOf(x.schwerpunkt) - Object.keys(daten.schwerpunkte).indexOf(y.schwerpunkt)).map((u) => { const a = art[u.id] || ''; const sp = daten.schwerpunkte[u.schwerpunkt]; return `
      <div class="plan-zeile"><div><strong>${esc(u.titel)}</strong><span class="klein">${sp.icon} ${esc(sp.name)} · ${daten.arten[u.art].icon} · ${u.dauer} Min</span></div>
        <div class="segment" data-id="${esc(u.id)}">
          <button data-art="" class="${a === '' ? 'aktiv' : ''}">–</button>
          <button data-art="basis" class="${a === 'basis' ? 'aktiv' : ''}">Pflicht</button>
          <button data-art="zusatz" class="${a === 'zusatz' ? 'aktiv' : ''}">Extra</button>
        </div></div>`; }).join('')}</div>`;
  wochenWahlAktiv();
  $('#auto')?.addEventListener('click', async () => {
    if (!(await frage('Eigenen Plan dieser Woche löschen und den automatischen Plan verwenden?', 'Ja, automatisch'))) return;
    for (const r of p.rows) await td.planEntfernen(woche, r.uebung_id);
    render();
  });
  inhalt.querySelectorAll('.segment button').forEach((b) => b.addEventListener('click', async () => {
    const id = b.parentElement.dataset.id;
    const neu = b.dataset.art;
    try {
      // Erste Änderung: automatischen Plan als eigenen Plan übernehmen, dann ändern
      if (!p.eigener) await td.planSetzen(p.rows.map((r) => ({ woche, uebung_id: r.uebung_id, art: r.art })));
      if (neu) await td.planSetzen([{ woche, uebung_id: id, art: neu }]);
      else await td.planEntfernen(woche, id);
      b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('aktiv', x === b));
      if (!p.eigener) render();
    } catch (e) { meldung(e.message); }
  }));
}

// ---------- Kinder ----------
async function kinder(inhalt) {
  const kids = await td.kinder();
  inhalt.innerHTML = `
    <section class="karte">
      <h2>Kind hinzufügen</h2>
      <p class="klein">Nur Vorname oder Spitzname – keine Nachnamen, keine weiteren Daten.</p>
      <form id="neu">
        <input id="name" maxlength="30" placeholder="Vorname / Spitzname" aria-label="Vorname oder Spitzname" required>
        <label class="check"><input type="checkbox" id="einwilligung" required> Die unterschriebene Einwilligung der Eltern liegt mir vor.</label>
        <button class="knopf">Anlegen</button>
      </form>
    </section>
    <details class="karte" id="viele-box">
      <summary><h2 class="inline">Viele Kinder auf einmal anlegen</h2></summary>
      <p class="klein">Ein Vorname pro Zeile. Gleiche Vornamen bitte unterscheiden, z. B. „Max B.“ und „Max K.“ (nur der erste Buchstabe des Nachnamens).</p>
      <form id="viele">
        <textarea id="namen" rows="10" placeholder="Max&#10;Lena&#10;Tom&#10;…" aria-label="Vornamen, einer pro Zeile"></textarea>
        <p class="klein" id="anzahl">0 Kinder</p>
        <label class="check"><input type="checkbox" id="einwilligung-alle"> Für alle diese Kinder liegt mir die unterschriebene Einwilligung der Eltern vor.</label>
        <button class="knopf">Alle anlegen und Codes erzeugen</button>
      </form>
    </details>
    <div class="liste">${kids.map((k) => `
      <div class="kind-verw"><span class="name">${esc(k.name)}</span>
        <button class="link" data-code="${k.id}">Neuer Code</button>
        <button class="link rot" data-del="${k.id}" data-name="${esc(k.name)}">Löschen</button></div>`).join('') || '<p>Noch keine Kinder angelegt.</p>'}</div>
    <p class="klein">Codes werden nur verschlüsselt gespeichert und können nicht erneut angezeigt werden. Hat ein Kind seinen Code verloren, erzeuge einfach einen neuen – der alte wird dann ungültig.</p>`;
  $('#neu').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = $('#name').value.trim();
    if (!name) return;
    if (!$('#einwilligung').checked) return meldung('Bitte erst bestätigen, dass die Einwilligung der Eltern vorliegt.');
    const r = await gesperrt($('#neu button'), () => td.kindAnlegen(name));
    if (r) zeigeCode(name, r.code);
  });
  const namenListe = () => [...new Set($('#namen').value.split('\n').map((n) => n.trim().slice(0, 30)).filter(Boolean))];
  $('#namen').addEventListener('input', () => { const n = namenListe().length; $('#anzahl').textContent = `${n} ${n === 1 ? 'Kind' : 'Kinder'}`; });
  $('#viele').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const namen = namenListe();
    if (!namen.length) return meldung('Bitte mindestens einen Vornamen eintragen.');
    if (!$('#einwilligung-alle').checked) return meldung('Bitte erst bestätigen, dass für alle Kinder die Einwilligung der Eltern vorliegt.');
    const vorhanden = new Set(kids.map((k) => k.name.toLowerCase()));
    const doppelt = namen.filter((n) => vorhanden.has(n.toLowerCase()));
    if (doppelt.length && !(await frage(`Diese Namen gibt es schon: ${doppelt.join(', ')}. Trotzdem zusätzlich anlegen?`, 'Trotzdem anlegen'))) return;
    const knopf = $('#viele button');
    knopf.disabled = true;
    const ergebnis = [];
    try {
      for (const [i, name] of namen.entries()) {
        knopf.textContent = `Lege an … ${i + 1} von ${namen.length}`;
        const r = await td.kindAnlegen(name);
        ergebnis.push({ name, code: r.code });
      }
    } catch (e) {
      meldung(`Fehler nach ${ergebnis.length} Kindern: ${e.message}`);
    }
    if (ergebnis.length) zeigeCodeListe(ergebnis);
    else render();
  });
  inhalt.querySelectorAll('[data-code]').forEach((b) => b.addEventListener('click', async () => {
    const name = b.parentElement.querySelector('.name').textContent;
    if (!(await frage(`Neuen Code für ${name} erzeugen? Der alte Code funktioniert dann nicht mehr.`, 'Neuer Code'))) return;
    const code = await td.codeNeu(b.dataset.code);
    zeigeCode(name, code);
  }));
  inhalt.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await frage(`${b.dataset.name} und ALLE Daten (erledigte Einheiten, Anwesenheit) endgültig löschen?`, 'Endgültig löschen', true))) return;
    await td.kindLoeschen(b.dataset.del);
    render();
  }));
}

function zeigeCode(name, code) {
  const div = document.createElement('div');
  div.className = 'feier';
  div.innerHTML = `<div class="feier-box">
    <h2>Code für ${esc(name)}</h2>
    <p class="code-anzeige">${esc(code)}</p>
    <p class="klein">Jetzt notieren oder als Screenshot sichern und dem Kind bzw. den Eltern geben. Der Code wird nicht noch einmal angezeigt.</p>
    <button class="knopf">Notiert – fertig</button></div>`;
  document.body.appendChild(div);
  $('button', div).addEventListener('click', () => { div.remove(); render(); });
}


// Liste aller neuen Codes + Druckansicht als Code-Karten
function zeigeCodeListe(liste) {
  const appAdresse = (location.origin + location.pathname).replace(/index\.html$/, '').replace(/^https?:\/\//, '');
  const div = document.createElement('div');
  div.className = 'code-liste-seite';
  div.innerHTML = `
    <div class="nicht-drucken">
      <h1>${liste.length} Codes erstellt</h1>
      <div class="hinweis gelb"><strong>Wichtig:</strong> Die Codes werden nur jetzt angezeigt. Drucke die Karten aus oder mach Screenshots, bevor du auf „Fertig“ tippst.</div>
      <table class="code-tabelle"><thead><tr><th>Name</th><th>Code</th></tr></thead>
        <tbody>${liste.map((k) => `<tr><td>${esc(k.name)}</td><td class="code">${esc(k.code)}</td></tr>`).join('')}</tbody></table>
      <button class="knopf" id="drucken">Als Code-Karten drucken</button>
      <button class="knopf zweit" id="fertig-liste">Fertig – Codes sind gesichert</button>
    </div>
    <div class="druck-karten">${liste.map((k) => `
      <div class="druck-karte"><div class="dk-kopf"><img src="icons/logo-klein.png" alt=""><div><b>SV Soltau</b><br>Soccer Coach</div></div>
        <div class="dk-name">${esc(k.name)}</div><div class="dk-l">Dein Code</div><div class="dk-code">${esc(k.code)}</div>
        <div class="dk-app">App: ${esc(appAdresse)}</div><div class="dk-tipp">Code nicht weitergeben – nur für dich!</div></div>`).join('')}</div>`;
  document.body.appendChild(div);
  document.body.classList.add('druckmodus');
  $('#drucken', div).addEventListener('click', () => window.print());
  $('#fertig-liste', div).addEventListener('click', async () => {
    if (!(await frage('Hast du alle Codes ausgedruckt oder gesichert? Sie werden danach nicht mehr angezeigt.', 'Ja, gesichert'))) return;
    div.remove();
    document.body.classList.remove('druckmodus');
    render();
  });
}

// ---------- Team: Trainer freischalten, entfernen, eigenes Passwort ----------
// ---------- Anträge: Mitgliedsantrag + Spielerpass ----------
const ANTRAG_STATUS = { offen: '⏳ zu prüfen', zurueck: '✏️ bei den Eltern', gesendet: '✅ verschickt' };

async function antraege(inhalt) {
  const [liste, kids] = await Promise.all([td.antraege(), td.kinder()]);
  const nameVon = Object.fromEntries(kids.map((k) => [k.id, k.name]));
  const zeile = (a) => `
    <button class="antrag-zeile ${a.status}" data-antrag="${esc(a.id)}" ${a.status === 'gesendet' ? 'disabled' : ''}>
      <span><strong>${esc(a.daten ? `${a.daten.kind.vorname} ${a.daten.kind.nachname}` : nameVon[a.kind_id] || 'Kind')}</strong>
      <span class="klein">App-Name: ${esc(nameVon[a.kind_id] || '?')} · ${a.status === 'gesendet' ? `verschickt am ${esc(new Date(a.gesendet_am).toLocaleDateString('de-DE'))}` : `eingereicht am ${esc(new Date(a.eingereicht).toLocaleDateString('de-DE'))}`}</span></span>
      <span class="sonstige-status">${ANTRAG_STATUS[a.status]}</span>
    </button>`;
  const offen = liste.filter((a) => a.status !== 'gesendet');
  const fertig = liste.filter((a) => a.status === 'gesendet');
  inhalt.innerHTML = `
    <section class="karte">
      <h2>📝 Mitgliedsantrag & Spielerpass</h2>
      <p class="klein">Eltern füllen beides in der App aus und unterschreiben mit dem Finger (Wochenansicht → „Anmeldung & Spielerpass“). Ihr prüft hier, dann öffnet sich euer Mail-Programm mit den fertig ausgefüllten Original-PDFs an <strong>${EMPFAENGER.join('</strong> und <strong>')}</strong>. Nach dem Versand werden die Angaben aus der App gelöscht.</p>
    </section>
    ${offen.length ? `<div class="liste">${offen.map(zeile).join('')}</div>` : '<p class="klein">Gerade keine offenen Anträge.</p>'}
    ${fertig.length ? `<details class="karte"><summary><strong>Verschickt (${fertig.length})</strong></summary><div class="liste">${fertig.map(zeile).join('')}</div>
      <p class="klein">Hier stehen nur noch Name und Datum – alle anderen Angaben sind gelöscht.</p></details>` : ''}`;
  inhalt.querySelectorAll('[data-antrag]').forEach((b) => b.addEventListener('click', () => {
    const a = liste.find((x) => x.id === b.dataset.antrag);
    antragDetail(inhalt, a, nameVon[a.kind_id]);
  }));
}

function antragDetail(inhalt, a, appName) {
  const d = a.daten;
  const k = d.kind;
  const e = d.eltern || {};
  const ja = (w) => (w ? 'ja' : 'nein');
  const zeilen = [
    ['Anträge', [d.antraege?.eintritt && 'Mitgliedsantrag', d.antraege?.nfv && 'Spielerlaubnis (NFV)'].filter(Boolean).join(' + ')],
    ['Kind', `${k.vorname} ${k.nachname}`],
    ['Geburtsdatum', datumDe(k.geburtsdatum)],
    ['Geschlecht', GESCHLECHT[k.geschlecht]],
    ['Staatsangehörigkeit', k.nationalitaet],
    ...(k.geburtsort ? [['Geburtsort', k.geburtsort]] : []),
    ['Anschrift', `${k.strasse}, ${k.plz} ${k.ort}`],
    ['Erziehungsberechtigte(r)', e.name],
    ['Handy', e.telefon],
    ...(e.festnetz ? [['Festnetz', e.festnetz]] : []),
    ['E-Mail', e.email],
    ...(d.antraege?.eintritt ? [['Eintritt zum', datumDe(d.mitglied?.eintritt_zum)], ['Zahlungsweise', ZAHLWEISE[d.mitglied?.zahlweise]], ['Fotos Vereinsberichte', ja(d.einwilligung?.verein_fotos)]] : []),
    ...(d.antraege?.nfv ? [['Spielerlaubnis', NFV_ART[d.nfv?.art]],
      ...(d.nfv?.art === 'wechsel' ? [['Bisheriger Verein', d.nfv.alter_verein], ['Passnummer', d.nfv.passnr || '–'], ['Vollmacht Online-Abmeldung', ja(d.nfv.vollmacht)]] : []),
      ...(d.nfv?.art === 'international' ? [['Letztes Land', d.nfv.land], ['Verein im Ausland', d.nfv.verein_ausland || '–'], ['FIFA-Verband', d.nfv.fifa_verband || '–']] : []),
      ['Name auf FUSSBALL.DE', ja(d.einwilligung?.nfv_name)], ['Spielerfoto veröffentlichen', ja(d.einwilligung?.nfv_foto)]] : []),
    ...(d.bemerkung ? [['Bemerkung', d.bemerkung]] : []),
  ];
  inhalt.innerHTML = `
    <button class="zurueck" id="zur-liste">‹ Alle Anträge</button>
    <section class="karte">
      <h2>${esc(k.vorname)} ${esc(k.nachname)}</h2>
      <p class="klein">App-Name: ${esc(appName || '?')} · eingereicht am ${esc(new Date(a.eingereicht).toLocaleDateString('de-DE'))} · ${ANTRAG_STATUS[a.status]}</p>
      ${a.hinweis ? `<div class="hinweis">Euer Hinweis an die Eltern: ${esc(a.hinweis)}</div>` : ''}
      <dl class="antrag-daten">${zeilen.map(([t, w]) => `<dt>${esc(t)}</dt><dd>${esc(w ?? '')}</dd>`).join('')}</dl>
      <p class="klein">Unterschrift:</p>
      <img class="unterschrift-bild" src="${esc(a.unterschrift)}" alt="Unterschrift der/des Erziehungsberechtigten">
      ${d.antraege?.nfv && brauchtInternational(d) ? '<p class="klein">ℹ️ Zusatzangaben „international“ werden auf Seite 2 des NFV-Antrags eingetragen.</p>' : ''}
    </section>
    <div id="pdf-bereich"></div>
    ${a.status === 'offen' ? '<button class="knopf" id="bestaetigen">✓ Bestätigen & PDFs erstellen</button>' : ''}
    <button class="knopf zweit" id="nur-ansehen">📄 PDFs nur ansehen</button>
    ${a.status === 'offen' ? '<button class="knopf zweit" id="zurueckgeben">↩ Zurück an die Eltern (mit Hinweis)</button>' : ''}
    <button class="link rot mitte block" id="antrag-weg">Antrag löschen</button>`;

  $('#zur-liste').addEventListener('click', () => render());
  let dateien = null;
  const erstellen = async (knopf) => {
    if (dateien) return dateien;
    const alt = knopf.textContent;
    knopf.disabled = true;
    knopf.textContent = '⏳ PDFs werden erstellt …';
    try {
      dateien = await pdfsErstellen(a);
    } finally {
      knopf.disabled = false;
      knopf.textContent = alt;
    }
    $('#pdf-bereich').innerHTML = `<section class="karte"><h3>Fertige PDFs</h3>${dateien.map((f, i) => `
      <div class="pdf-zeile"><span>📄 ${esc(f.name)}</span><a class="link" href="${URL.createObjectURL(f)}" target="_blank" rel="noopener">Öffnen</a><button class="link" data-laden="${i}">Speichern</button></div>`).join('')}
      <p class="klein">Bitte kurz anschauen, ob alles stimmt.</p></section>`;
    document.querySelectorAll('[data-laden]').forEach((b) => b.addEventListener('click', () => herunterladen(dateien[Number(b.dataset.laden)])));
    return dateien;
  };
  $('#nur-ansehen').addEventListener('click', (ev) => erstellen(ev.currentTarget).catch((e) => meldung(e.message)));
  $('#bestaetigen')?.addEventListener('click', async (ev) => {
    try { await erstellen(ev.currentTarget); } catch (e) { return meldung(e.message); }
    mailFenster(a, dateien);
  });
  $('#zurueckgeben')?.addEventListener('click', async () => {
    const hinweis = await texteingabe('Was sollen die Eltern ändern?', 'z. B. Bitte die Staatsangehörigkeit ergänzen.');
    if (!hinweis) return;
    await gesperrt($('#zurueckgeben'), () => td.antragSetzen(a.id, { status: 'zurueck', hinweis }));
    await meldung('Zurückgegeben. Die Eltern sehen euren Hinweis in der App, sobald sie sie öffnen.');
    render();
  });
  $('#antrag-weg').addEventListener('click', async () => {
    if (!(await frage('Antrag mit allen Angaben löschen? Die Eltern können danach einen neuen einreichen.', 'Löschen', true))) return;
    await td.antragLoeschen(a.id);
    render();
  });
}

// Schritt 2: E-Mail öffnen (eigener Tipp nötig, damit das Handy das Teilen-Menü erlaubt)
function mailFenster(a, dateien) {
  const div = document.createElement('div');
  div.className = 'feier';
  div.innerHTML = `<div class="feier-box sonstige-form" role="dialog" aria-modal="true" aria-label="Antrag per E-Mail senden">
    <h2>📧 Per E-Mail senden</h2>
    <p class="klein">Empfänger (schon in die Zwischenablage kopiert – im Mail-Programm einfach ins Feld <strong>„An“</strong> einfügen):</p>
    <p class="mail-empfaenger">${EMPFAENGER.map(esc).join('<br>')}</p>
    <p class="klein">Im Teilen-Menü <strong>„Mail“</strong> wählen. Die ${dateien.length === 1 ? 'PDF ist' : `${dateien.length} PDFs sind`} schon angehängt, Betreff und Text stehen drin.</p>
    <button class="knopf" id="mail-los">📧 Mail-Programm öffnen</button>
    <button class="knopf zweit" id="mail-zu">Abbrechen</button>
  </div>`;
  document.body.appendChild(div);
  const zu = () => div.remove();
  $('#mail-zu', div).addEventListener('click', zu);
  $('#mail-los', div).addEventListener('click', async () => {
    const r = await mailOeffnen(dateien, mailText(a.daten));
    if (r === 'abgebrochen') return;
    zu();
    // kurz warten, bis man aus dem Mail-Programm zurück ist
    setTimeout(async () => {
      const ok = await frage('Ist die E-Mail an Passstelle und Geschäftsstelle verschickt? Dann werden die Angaben jetzt aus der App gelöscht.', '✓ Ja, verschickt');
      if (!ok) return;
      await td.antragSetzen(a.id, { status: 'gesendet', daten: null, unterschrift: null, hinweis: null, gesendet_am: new Date().toISOString() });
      await meldung('Erledigt! Die Eltern sehen in der App „an den Verein geschickt“. Denkt an das SEPA-Mandat auf Papier.');
      render();
    }, r === 'mailto' ? 1500 : 300);
  });
}

function texteingabe(titel, platzhalter) {
  return new Promise((fertig) => {
    const div = document.createElement('div');
    div.className = 'feier';
    div.innerHTML = `<div class="feier-box sonstige-form" role="dialog" aria-modal="true">
      <h2>${esc(titel)}</h2>
      <textarea id="t-text" rows="4" maxlength="300" placeholder="${esc(platzhalter)}"></textarea>
      <button class="knopf" id="t-ok">Senden</button>
      <button class="knopf zweit" id="t-ab">Abbrechen</button></div>`;
    document.body.appendChild(div);
    $('#t-text', div).focus();
    $('#t-ok', div).addEventListener('click', () => { const t = $('#t-text', div).value.trim(); if (!t) return; div.remove(); fertig(t); });
    $('#t-ab', div).addEventListener('click', () => { div.remove(); fertig(''); });
  });
}

async function team(inhalt) {
  const liste = await td.trainerListe();
  inhalt.innerHTML = `
    <section class="karte">
      <h2>Trainerteam</h2>
      <p class="klein">${liste.length} Trainer · ${liste.filter((t) => t.aktiv !== false).length} aktiv</p>
      <div class="liste">${liste.map((t) => `
        <div class="kind-verw trainer-zeile"><div class="trainer-info"><span class="name">${esc(t.email)}${t.ich ? ' <span class="klein">(du)</span>' : ''}</span>
          <span class="status ${t.aktiv === false ? 'offen' : 'aktiv'}">${t.aktiv === false ? '✉️ Einladung noch nicht angenommen' : `✅ aktiv${t.zuletzt ? ` · zuletzt angemeldet ${new Date(t.zuletzt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : ''}`}</span></div>
          ${t.ich ? '' : `<button class="link rot" data-raus="${esc(t.email)}">Entfernen</button>`}</div>`).join('')}</div>
      <p class="klein">Neue Trainer: siehe Ablauf-Zettel (Konto in Supabase anlegen, dann unten freischalten) – oder Claude die E-Mail schicken.</p>
    </section>
    <section class="karte">
      <h2>Trainer freischalten</h2>
      <p class="klein">Zuerst in Supabase anlegen: <strong>Authentication → Users → Add user → Create new user</strong> (E-Mail + Startpasswort, Haken bei „Auto Confirm User“). Dann hier die gleiche E-Mail eintragen.</p>
      <form id="frei" class="inline-form"><input id="frei-mail" type="email" placeholder="trainer@svsoltau.de" aria-label="E-Mail des Trainers" required><button class="knopf">Freischalten</button></form>
    </section>
    ${demo ? '' : `<section class="karte">
      <h2>Mein Passwort ändern</h2>
      <form id="pw-neu">
        <label>Neues Passwort<input type="password" id="pwn1" autocomplete="new-password" minlength="10" required></label>
        <label>Wiederholen<input type="password" id="pwn2" autocomplete="new-password" minlength="10" required></label>
        <p class="fehler" id="pw-fehler"></p>
        <button class="knopf zweit">Passwort ändern</button>
      </form>
    </section>`}`;
  $('#frei').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const email = $('#frei-mail').value.trim();
    const r = await gesperrt($('#frei button'), () => td.trainerFreischalten(email));
    if (!r) return;
    if (r === 'ok') await meldung(`${email} ist jetzt Trainer. Schick ihr/ihm die App-Adresse, die E-Mail und das Startpasswort – und bitte darum, unter „Team“ ein eigenes Passwort festzulegen.`);
    else if (r === 'schon') await meldung(`${email} ist bereits Trainer.`);
    else await meldung(`Zu ${email} gibt es noch kein Konto. Bitte zuerst in Supabase unter Authentication → Users → Add user anlegen (Schreibweise genau gleich).`);
    render();
  });
  inhalt.querySelectorAll('[data-raus]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await frage(`${b.dataset.raus} aus dem Trainerteam entfernen? Danach ist kein Zugriff auf die Kinderdaten mehr möglich.`, 'Entfernen', true))) return;
    const r = await td.trainerEntfernen(b.dataset.raus);
    if (r === 'letzter') await meldung('Der letzte Trainer kann nicht entfernt werden.');
    render();
  }));
  $('#pw-neu')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const a = $('#pwn1').value;
    if (a.length < 10) return ($('#pw-fehler').textContent = 'Bitte mindestens 10 Zeichen.');
    if (a !== $('#pwn2').value) return ($('#pw-fehler').textContent = 'Die beiden Passwörter sind nicht gleich.');
    try {
      await passwortSetzen(a);
      await meldung('Dein neues Passwort ist gespeichert.');
      render();
    } catch (e) {
      $('#pw-fehler').textContent = e.message;
    }
  });
}

// ---------- Auswertung: pro Woche 100 % = Training 20 % + 4 Aufgaben je 20 % ----------
const farbe = (p) => (p === null ? '' : p >= 80 ? 'gut' : p >= 40 ? 'mittel' : 'schwach');
let awWoche = wocheVon();

async function auswertungAnzeigen(inhalt) {
  const schnittBis = wocheVon();
  const schnittVon = plusTage(schnittBis, -28); // letzte 4 abgeschlossene Wochen
  const von = awWoche < schnittVon ? awWoche : schnittVon;
  const bis = plusTage(awWoche > schnittBis ? awWoche : schnittBis, 7);
  const [kids, erl, tr, plaene, sonst] = await Promise.all([td.kinder(), td.erledigungen(von, bis), td.trainings(von, bis), td.plaene(von, bis), td.sonstige(von, bis)]);
  const planFuer = (w) => {
    const eigen = plaene.filter((p) => p.woche === w && p.art === 'basis').map((p) => p.uebung_id);
    return { basis: eigen.length ? eigen : standardPlan(daten, w).basis };
  };
  const schnittWochen = [0, 1, 2, 3].map((n) => plusTage(schnittVon, 7 * n));
  const zeilen = auswertung({ kinder: kids, erledigungen: erl, trainings: tr, woche: awWoche, schnittWochen, planFuer, sonstige: sonst })
    .sort((a, b) => b.prozent - a.prozent || a.name.localeCompare(b.name, 'de'));
  const trainingsWoche = tr.filter((t) => t.datum >= awWoche && t.datum < plusTage(awWoche, 7)).length;
  const aufgabenAnzahl = planFuer(awWoche).basis.length;
  const proAufgabe = trainingsWoche ? Math.round(80 / (aufgabenAnzahl || 1)) : Math.round(100 / (aufgabenAnzahl || 1));
  const laeuft = awWoche === wocheVon();
  const trainingZeichen = (z) => (!z.trainingsGesamt ? '<span class="aw-t leer" title="kein Training eingetragen">–</span>'
    : z.trainingsDa ? `<span class="aw-t da" title="war beim Training">✓</span>` : `<span class="aw-t weg" title="hat gefehlt">✗</span>`);
  const punkteZeichen = (z) => Array.from({ length: z.aufgabenGesamt }, (_, i) => `<span class="aw-punkt ${i < z.aufgaben ? 'voll' : ''}"></span>`).join('');

  inhalt.innerHTML = `
    <div class="wochenwahl"><button class="rund" id="aw-vor" aria-label="Vorige Woche">‹</button><strong>${esc(wochenText(awWoche))}</strong><button class="rund" id="aw-nach" aria-label="Nächste Woche" ${laeuft ? 'disabled' : ''}>›</button></div>
    <section class="karte aw-regel">
      <p><strong>100 % pro Woche:</strong> ${trainingsWoche ? `🏟️ Training vor Ort <strong>20 %</strong> + 🏠 ${aufgabenAnzahl} Aufgaben je <strong>${proAufgabe} %</strong>` : `🏠 ${aufgabenAnzahl} Aufgaben je <strong>${proAufgabe} %</strong> (diese Woche ist kein Training eingetragen)`}</p>
      ${laeuft ? '<p class="klein">Diese Woche läuft noch – Aufgaben können bis Sonntag erledigt werden.</p>' : ''}
    </section>
    <div class="aw-kopf klein"><span>Spieler</span><span><span class="lang">Training</span><span class="kurz" aria-label="Training">🏟️</span></span><span><span class="lang">Aufgaben</span><span class="kurz" aria-label="Aufgaben">🏠</span></span><span>Woche</span></div>
    <div class="liste aw-liste">${zeilen.map((z) => `
      <div class="aw-zeile">
        <span class="name">${esc(z.name)}<span class="klein aw-schnitt-klein">${z.schnitt === null ? '' : `Ø 4 Wo.: ${z.schnitt} %`}</span></span>
        ${trainingZeichen(z)}
        <span class="aw-punkte" aria-label="${z.aufgaben} von ${z.aufgabenGesamt} Aufgaben">${punkteZeichen(z)}</span>
        <strong class="aw-prozent ${farbe(z.prozent)}">${z.prozent} %</strong>
      </div>`).join('') || '<p>Noch keine Kinder angelegt.</p>'}</div>
    <p class="klein">✓ beim Training · ✗ gefehlt · – kein Training eingetragen · ● erledigte Aufgabe. „Ø 4 Wochen“ = Schnitt der letzten 4 abgeschlossenen Wochen. Nur für Trainer sichtbar.</p>
    <button class="knopf zweit" id="aw-kopieren">📋 Als Tabelle kopieren</button>`;
  $('#aw-vor').addEventListener('click', () => { awWoche = plusTage(awWoche, -7); render(); });
  $('#aw-nach').addEventListener('click', () => { if (!laeuft) { awWoche = plusTage(awWoche, 7); render(); } });
  $('#aw-kopieren').addEventListener('click', async () => {
    const text = [`Auswertung U10 · ${wochenText(awWoche)}`, ['Name', 'Training', 'Aufgaben', 'Woche %', 'Ø 4 Wochen %'].join('\t'),
      ...zeilen.map((z) => [z.name, z.trainingsGesamt ? `${z.trainingsDa}/${z.trainingsGesamt}` : '–', `${z.aufgaben}/${z.aufgabenGesamt}`, z.prozent, z.schnitt ?? ''].join('\t'))].join('\n');
    let kopiert = false;
    try { await navigator.clipboard.writeText(text); kopiert = true; } catch { /* Anzeige unten */ }
    zeigeText(kopiert ? 'Kopiert! In Excel, Numbers oder Notizen einfügen.' : 'Text markieren und kopieren:', text);
  });
}
