// Trainer-Bereich: Übersicht, Anwesenheit, Wochenplan, Kinder verwalten.
import { demo, trainerSitzung, trainerLogin, trainerLogout, passwortVergessen, passwortSetzen } from './api.js';
import { daten as td } from './trainer-daten.js';
import { wocheVon, plusTage, isoDatum, ausIso, wochenText, berechneWoche, standardPlan, kw, auswertung } from './regeln.js';
import { esc, $, frage, meldung } from './util.js';

let el;
let daten;
let tab = 'uebersicht';
let woche = wocheVon();
let tag = isoDatum();
let zeitraum = 4; // Wochen oder 'alle'
let sortierung = 'gesamt';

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
  const tabs = { uebersicht: 'Übersicht', auswertung: 'Auswertung', anwesenheit: 'Anwesenheit', plan: 'Wochenplan', kinder: 'Kinder', team: 'Team' };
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
  const [kids, erl, trainings, p] = await Promise.all([
    td.kinder(),
    td.erledigungen(woche, bis),
    td.trainings(woche, bis),
    ladePlan(woche),
  ]);
  const zeilen = kids.map((k) => {
    const erledigt = erl.filter((e) => e.kind_id === k.id).map((e) => e.uebung_id);
    const verpasst = trainings.filter((t) => t.anwesenheit.some((a) => a.kind_id === k.id && !a.anwesend)).length;
    return { k, erledigt: [...new Set(erledigt)], verpasst, r: berechneWoche({ basis: p.basis, verpasst, erledigt }) };
  });
  const fertig = zeilen.filter((z) => z.r.fertig).length;
  const summeIst = zeilen.reduce((a, z) => a + z.r.ist, 0);
  const summeSoll = zeilen.reduce((a, z) => a + z.r.soll, 0);
  const prozent = summeSoll ? Math.round((summeIst / summeSoll) * 100) : 0;
  inhalt.innerHTML = `
    ${wochenWahl()}
    ${!p.eigener ? `<div class="hinweis">Automatischer Plan ${p.auto.nummer} von ${p.auto.anzahl} (wechselt jede Woche). Ändern unter „Wochenplan“.</div>` : ''}
    <section class="karte"><p class="zahl"><strong>${fertig}</strong> von ${kids.length} Kindern haben ihr Soll erfüllt</p>
    <div class="balken"><span style="width:${prozent}%"></span></div>
    <p class="klein">Team-Fortschritt: ${prozent} % · ${trainings.length} Training(s) eingetragen · Pflicht: ${p.basis.length} Einheiten · +2 je verpasstes Training</p>
    ${kids.length ? '<button class="knopf zweit" id="whatsapp">📋 Wochenstand für WhatsApp kopieren</button>' : ''}</section>
    <div class="liste">${zeilen.map(({ k, erledigt, verpasst, r }) => `
      <details class="kind-zeile ${r.fertig ? 'fertig' : ''}">
        <summary><span class="name">${esc(k.name)}</span><span class="mini-balken"><span style="width:${r.soll ? (r.ist / r.soll) * 100 : 0}%"></span></span><span class="wert">${r.ist}/${r.soll}${r.fertig ? ' ✓' : ''}</span></summary>
        <p class="klein">${verpasst ? `Training verpasst: ${verpasst}× → ${r.extraSoll} Extra-Einheiten (${r.extraIst} erledigt)` : 'Kein Training verpasst'}</p>
        <p class="klein">Erledigt: ${erledigt.length ? erledigt.map((id) => esc(titel(id))).join(', ') : '–'}</p>
      </details>`).join('') || '<p>Noch keine Kinder angelegt.</p>'}</div>`;
  wochenWahlAktiv();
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
  $('#anlegen')?.addEventListener('click', async () => {
    await td.trainingAnlegen(tag);
    // Alle zunächst als „da“ eintragen – dann nur noch die Fehlenden antippen
    const [neu] = await td.trainings(tag, plusTage(tag, 1));
    if (neu && kids.length) await td.anwesenheitSetzen(kids.map((k) => ({ training_id: neu.id, kind_id: k.id, anwesend: true })));
    render();
  });
  $('#alleda')?.addEventListener('click', async () => {
    await td.anwesenheitSetzen(kids.map((k) => ({ training_id: t.id, kind_id: k.id, anwesend: true })));
    render();
  });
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
    const r = await td.kindAnlegen(name);
    zeigeCode(name, r.code);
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
    const r = await td.trainerFreischalten(email);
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

// ---------- Auswertung: Trainingsteilnahme + Heimaufgaben in Prozent ----------
const farbe = (p) => (p === null ? '' : p >= 80 ? 'gut' : p >= 50 ? 'mittel' : 'schwach');
const prozentText = (p) => (p === null ? '–' : `${p} %`);

async function auswertungAnzeigen(inhalt) {
  const bis = wocheVon(); // aktuelle Woche zählt noch nicht – sie läuft ja noch
  const [kids, erlAlle, trAlle] = await Promise.all([td.kinder(), td.erledigungen('2000-01-01', bis), td.trainings('2000-01-01', bis)]);
  const ersteWoche = [...erlAlle.map((e) => e.datum), ...trAlle.map((t) => t.datum)].sort()[0];
  let von = zeitraum === 'alle' ? (ersteWoche ? wocheVon(ausIso(ersteWoche)) : bis) : plusTage(bis, -7 * zeitraum);
  const wochen = [];
  for (let w = von; w < bis; w = plusTage(w, 7)) wochen.push(w);
  const plaene = wochen.length ? await td.plaene(von, bis) : [];
  const planFuer = (w) => {
    const eigen = plaene.filter((p) => p.woche === w && p.art === 'basis').map((p) => p.uebung_id);
    return { basis: eigen.length ? eigen : standardPlan(daten, w).basis };
  };
  const erl = erlAlle.filter((e) => e.datum >= von);
  const tr = trAlle.filter((t) => t.datum >= von);
  let zeilen = auswertung({ kinder: kids, erledigungen: erl, trainings: tr, wochen, planFuer });
  const sortierer = {
    gesamt: (a, b) => (b.gesamt ?? -1) - (a.gesamt ?? -1) || a.name.localeCompare(b.name, 'de'),
    training: (a, b) => (b.trainingProzent ?? -1) - (a.trainingProzent ?? -1) || a.name.localeCompare(b.name, 'de'),
    heim: (a, b) => (b.heimProzent ?? -1) - (a.heimProzent ?? -1) || a.name.localeCompare(b.name, 'de'),
    name: (a, b) => a.name.localeCompare(b.name, 'de'),
  };
  zeilen = [...zeilen].sort(sortierer[sortierung]);
  const schnitt = (feld) => { const w = zeilen.map((z) => z[feld]).filter((x) => x !== null); return w.length ? Math.round(w.reduce((a, b) => a + b, 0) / w.length) : null; };
  const zeitraumText = wochen.length ? `${ausIso(von).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}–${ausIso(plusTage(bis, -1)).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${wochen.length} ${wochen.length === 1 ? 'Woche' : 'Wochen'}` : '';
  const balken = (p) => `<span class="aw-balken ${farbe(p)}"><span style="width:${p ?? 0}%"></span></span>`;

  inhalt.innerHTML = `
    <div class="filter aw-filter">
      ${[[4, '4 Wochen'], [8, '8 Wochen'], ['alle', 'Gesamt']].map(([z, t]) => `<button class="chip ${zeitraum === z ? 'gelb' : ''}" data-zeitraum="${z}">${t}</button>`).join('')}
    </div>
    ${!wochen.length ? '<div class="hinweis">Noch keine abgeschlossene Woche – die Auswertung startet nach der ersten vollen Trainingswoche.</div>' : `
    <section class="karte">
      <p class="klein">${esc(zeitraumText)} (abgeschlossene Wochen)</p>
      <div class="aw-schnitt">
        <div><span class="klein">Ø Gesamt</span><strong class="${farbe(schnitt('gesamt'))}">${prozentText(schnitt('gesamt'))}</strong></div>
        <div><span class="klein">Ø Training</span><strong class="${farbe(schnitt('trainingProzent'))}">${prozentText(schnitt('trainingProzent'))}</strong></div>
        <div><span class="klein">Ø Zuhause</span><strong class="${farbe(schnitt('heimProzent'))}">${prozentText(schnitt('heimProzent'))}</strong></div>
      </div>
      <p class="klein">Gesamt = Mittelwert aus Trainingsteilnahme und Heimaufgaben. 🟢 ab 80 % · 🟡 ab 50 % · 🔴 darunter</p>
    </section>
    <div class="aw-sort klein">Sortieren: ${[['gesamt', 'Gesamt'], ['training', 'Training'], ['heim', 'Heimaufgaben'], ['name', 'Name']].map(([k, t]) => `<button class="link ${sortierung === k ? 'aktiv' : ''}" data-sort="${k}">${t}</button>`).join(' ')}</div>
    <div class="liste">${zeilen.map((z, i) => `
      <details class="kind-zeile aw-zeile">
        <summary>
          <span class="aw-platz">${sortierung === 'name' ? '' : i + 1}</span>
          <span class="name">${esc(z.name)}</span>
          <span class="aw-gesamt ${farbe(z.gesamt)}">${prozentText(z.gesamt)}</span>
        </summary>
        <div class="aw-detail">
          <div class="aw-wert"><span class="aw-label">🏟️ Training</span>${balken(z.trainingProzent)}<strong>${prozentText(z.trainingProzent)}</strong><span class="klein">${z.trainings ? `${z.da} von ${z.trainings} Trainings da` : 'keine Trainings eingetragen'}</span></div>
          <div class="aw-wert"><span class="aw-label">🏠 Zuhause</span>${balken(z.heimProzent)}<strong>${prozentText(z.heimProzent)}</strong><span class="klein">${z.soll ? `${z.ist} von ${z.soll} Einheiten · Wochenziel ${z.zielWochen}× von ${z.wochen} erreicht` : '–'}</span></div>
          ${z.aktiv ? '' : '<p class="klein">Noch keine Aktivität – weder abgehakt noch beim Training eingetragen.</p>'}
        </div>
      </details>`).join('') || '<p>Noch keine Kinder angelegt.</p>'}</div>
    <button class="knopf zweit" id="aw-kopieren">📋 Auswertung als Tabelle kopieren</button>
    <p class="klein">Nur für das Trainerteam. Grundlage sind nur Anwesenheit und erledigte Heimeinheiten – es werden keine zusätzlichen Daten gespeichert.</p>`}`;
  inhalt.querySelectorAll('[data-zeitraum]').forEach((b) => b.addEventListener('click', () => { zeitraum = b.dataset.zeitraum === 'alle' ? 'alle' : Number(b.dataset.zeitraum); render(); }));
  inhalt.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => { sortierung = b.dataset.sort; render(); }));
  $('#aw-kopieren')?.addEventListener('click', async () => {
    const kopf = ['Name', 'Gesamt %', 'Training %', 'Trainings da', 'Trainings gesamt', 'Heimaufgaben %', 'Einheiten erledigt', 'Einheiten Soll', 'Wochenziel erreicht'];
    const zeilenText = zeilen.map((z) => [z.name, z.gesamt ?? '', z.trainingProzent ?? '', z.da, z.trainings, z.heimProzent ?? '', z.ist, z.soll, `${z.zielWochen}/${z.wochen}`].join('\t'));
    const text = [`Auswertung U10 · ${zeitraumText}`, kopf.join('\t'), ...zeilenText].join('\n');
    let kopiert = false;
    try { await navigator.clipboard.writeText(text); kopiert = true; } catch { /* Anzeige unten */ }
    zeigeText(kopiert ? 'Kopiert! In Excel, Numbers oder Notizen einfügen.' : 'Text markieren und kopieren:', text);
  });
}
