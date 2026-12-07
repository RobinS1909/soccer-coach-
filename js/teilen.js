// Teilen: App weiterempfehlen, eine Übung oder einen Erfolg verschicken.
// Nutzt das Teilen-Menü des Handys (WhatsApp, Nachrichten, …). Gibt es das nicht
// (z. B. am Computer), erscheint ein eigenes Fenster mit WhatsApp, E-Mail und „Link kopieren“.
// Datenschutz: Es werden NIE Namen oder Zugangscodes geteilt – nur Werbetext und Link.
import { esc, $ } from './util.js';

export const APP_URL = 'https://training.svsoltau.de/';

const TEXTE = {
  app: () => ({
    titel: 'SV Soltau – Soccer Coach',
    text: '⚽ Heimtraining mit Spaß! Die U10 des SV Soltau trainiert mit der eigenen App „Soccer Coach“: kurze Übungen für zu Hause, Quiz zu Spielsituationen und Abzeichen.\n\n👉 Jetzt mitmachen:',
    url: APP_URL,
  }),
  trainer: () => ({
    titel: 'SV Soltau – Soccer Coach',
    text: 'Hallo! Für das Heimtraining unserer U10 nutzen wir beim SV Soltau eine eigene App: Übungen für zu Hause (5–10 Min.), Quiz zu Spielsituationen, Abzeichen und eine Wochenübersicht für das Trainerteam. Ohne Werbung, ohne Tracking, Server in der EU.\n\n👉 Jetzt reinschauen (Übungen gehen auch ohne Code):',
    url: APP_URL,
  }),
  erfolg: () => ({
    titel: 'Wochenziel geschafft! 🏆',
    text: '🏆 Ich habe diese Woche alle meine Heimtrainings-Aufgaben geschafft! ⚽💪\nHeimtraining mit „Soccer Coach“ vom SV Soltau.\n\n👉 Mach auch mit:',
    url: APP_URL,
  }),
  uebung: (u) => ({
    titel: u.titel,
    text: `⚽ Übung „${u.titel}“ (${u.dauer} Min.) – aus der Heimtrainings-App des SV Soltau.\n\n👉 Jetzt ausprobieren:`,
    url: `${APP_URL}#/uebung/${encodeURIComponent(u.id)}`,
  }),
};

export async function teilen(art = 'app', extra) {
  const t = (TEXTE[art] || TEXTE.app)(extra);
  if (navigator.share) {
    try {
      await navigator.share({ title: t.titel, text: t.text, url: t.url });
      return;
    } catch (e) {
      if (e?.name === 'AbortError') return; // abgebrochen – alles gut
      // sonst: eigenes Fenster zeigen
    }
  }
  zeigeFenster(t);
}

function zeigeFenster(t) {
  const voll = `${t.text}\n${t.url}`;
  const div = document.createElement('div');
  div.className = 'feier';
  div.innerHTML = `<div class="feier-box teilen-box" role="dialog" aria-modal="true" aria-label="Teilen">
    <h2>📣 Teilen</h2>
    <p class="klein">${esc(t.text)}</p>
    <a class="knopf whatsapp" href="https://wa.me/?text=${encodeURIComponent(voll)}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="knopf zweit" href="mailto:?subject=${encodeURIComponent(t.titel)}&body=${encodeURIComponent(voll)}">E-Mail</a>
    <button class="knopf zweit" data-kopieren>🔗 Link kopieren</button>
    <input class="teilen-link" value="${esc(t.url)}" readonly aria-label="Link">
    <a class="knopf zweit" href="#/qr" data-zu>📱 QR-Code zeigen</a>
    <button class="link" data-zu>Schließen</button>
  </div>`;
  document.body.appendChild(div);
  const zu = () => div.remove();
  div.querySelectorAll('[data-zu]').forEach((b) => b.addEventListener('click', zu));
  div.addEventListener('click', (ev) => { if (ev.target === div) zu(); });
  const knopf = $('[data-kopieren]', div);
  knopf.addEventListener('click', async () => {
    const feld = $('.teilen-link', div);
    try {
      await navigator.clipboard.writeText(voll);
    } catch {
      feld.select();
      try { document.execCommand('copy'); } catch { /* Link steht markiert im Feld */ }
    }
    knopf.textContent = '✓ Kopiert!';
  });
  knopf.focus({ preventScroll: true });
}
