// Große Feier, wenn das Wochenziel geschafft ist: Konfetti-Kanonen + Feuerwerk.
// Reines Canvas – keine fremden Dienste, funktioniert offline.
import { esc } from './util.js';
import { teilen } from './teilen.js';

const FARBEN = ['#FFD500', '#ffffff', '#2fbf71', '#ff5a5f', '#4da3ff', '#ff9f1c', '#c77dff'];
const zufall = (a, b) => a + Math.random() * (b - a);

export function grosseFeier({ name = '', abzeichen = [] } = {}) {
  return new Promise((fertig) => {
    const ruhig = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const div = document.createElement('div');
    div.className = 'grosse-feier';
    div.innerHTML = `
      <canvas aria-hidden="true"></canvas>
      <span class="popper links" aria-hidden="true">🎉</span>
      <span class="popper rechts" aria-hidden="true">🎉</span>
      <div class="gf-box" role="dialog" aria-modal="true" aria-label="Wochenziel geschafft">
        <picture class="gf-rudi"><source media="(prefers-reduced-motion: reduce)" srcset="icons/rudi.png"><source srcset="icons/rudi.webp" type="image/webp"><img src="icons/rudi.gif" alt="Unser Maskottchen zeigt Daumen hoch" width="180" height="180"></picture>
        <h1>Wochenziel geschafft!</h1>
        <div class="emoji-reihe" aria-hidden="true">${['🎉', '🏆', '⚽', '🥳', '🔥'].map((e, i) => `<span style="animation-delay:${0.5 + i * 0.15}s">${e}</span>`).join('')}</div>
        <p>${name ? `${esc(name)}, du` : 'Du'} hast alle Aufgaben dieser Woche erledigt. Weltklasse! ⚽</p>
        ${abzeichen.map((a) => `<div class="neues-abzeichen"><span>${a.icon}</span><div><strong>Neues Abzeichen!</strong><br>${esc(a.name)}</div></div>`).join('')}
        <button class="knopf" data-juhu>Juhu! 🎉</button>
        <button class="knopf zweit" data-teilen>📣 Erfolg teilen</button>
      </div>`;
    document.body.appendChild(div);
    navigator.vibrate?.([120, 80, 120, 80, 300]);

    const canvas = div.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    let breite, hoehe, laeuft = !ruhig, raf;
    const groesse = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      breite = window.innerWidth; hoehe = window.innerHeight;
      canvas.width = breite * dpr; canvas.height = hoehe * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    groesse();
    window.addEventListener('resize', groesse);

    const teile = []; // Konfetti und Funken
    const raketen = [];

    // Konfetti-Kanone aus einer Ecke
    const kanone = (links) => {
      const x = links ? 0 : breite, y = hoehe;
      for (let i = 0; i < 110; i++) {
        const winkel = links ? zufall(-1.35, -0.55) : Math.PI - zufall(-1.35, -0.55);
        const tempo = zufall(0.022, 0.042) * Math.max(hoehe, 500); // Schwung passend zur Bildschirmhöhe
        teile.push({ art: 'konfetti', x, y, vx: Math.cos(winkel) * tempo, vy: Math.sin(winkel) * tempo,
          w: zufall(6, 11), h: zufall(10, 18), dreh: zufall(0, 6.3), dv: zufall(-0.3, 0.3), farbe: FARBEN[i % FARBEN.length], leben: zufall(160, 230), alter: 0 });
      }
    };
    // Feuerwerksrakete steigt auf und explodiert
    const rakete = () => raketen.push({ x: zufall(breite * 0.12, breite * 0.88), y: hoehe, vy: -zufall(0.014, 0.019) * Math.max(hoehe, 500), ziel: zufall(hoehe * 0.08, hoehe * 0.38), farbe: FARBEN[Math.floor(zufall(0, FARBEN.length))] });
    const explosion = (x, y, farbe) => {
      const anzahl = 70;
      for (let i = 0; i < anzahl; i++) {
        const w = (Math.PI * 2 * i) / anzahl, tempo = zufall(2.5, 7);
        teile.push({ art: 'funke', x, y, vx: Math.cos(w) * tempo, vy: Math.sin(w) * tempo, farbe: Math.random() < 0.25 ? '#ffffff' : farbe, leben: zufall(55, 85), alter: 0 });
      }
    };

    // Ablauf: Kanonen sofort, dann mehrere Feuerwerks-Wellen
    const plan = [[0, () => { kanone(true); kanone(false); }], [250, rakete], [700, rakete], [1100, rakete], [1300, () => { kanone(true); kanone(false); }],
      [1700, rakete], [2000, rakete], [2400, rakete], [2900, rakete], [3300, () => { kanone(true); kanone(false); }], [3600, rakete], [4000, rakete]];
    const start = performance.now();
    let schritt = 0;

    const zeichne = (jetzt) => {
      const zeit = jetzt - start;
      while (schritt < plan.length && plan[schritt][0] <= zeit) plan[schritt++][1]();
      ctx.clearRect(0, 0, breite, hoehe);

      for (let i = raketen.length - 1; i >= 0; i--) {
        const r = raketen[i];
        r.y += r.vy; r.vy *= 0.985;
        ctx.fillStyle = r.farbe;
        ctx.beginPath(); ctx.arc(r.x, r.y, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,213,0,.35)';
        ctx.beginPath(); ctx.arc(r.x, r.y + 10, 2, 0, Math.PI * 2); ctx.fill();
        if (r.y <= r.ziel || r.vy > -2) { explosion(r.x, r.y, r.farbe); raketen.splice(i, 1); }
      }
      for (let i = teile.length - 1; i >= 0; i--) {
        const t = teile[i];
        t.alter++;
        const rest = 1 - t.alter / t.leben;
        if (rest <= 0) { teile.splice(i, 1); continue; }
        ctx.globalAlpha = Math.min(1, rest * 1.6);
        ctx.fillStyle = t.farbe;
        if (t.art === 'konfetti') {
          t.vy += 0.32; t.vx *= 0.985; t.vy *= 0.985; t.x += t.vx; t.y += t.vy; t.dreh += t.dv;
          ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.dreh); ctx.scale(1, Math.cos(t.alter * 0.18));
          ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h); ctx.restore();
        } else {
          t.vy += 0.06; t.vx *= 0.97; t.vy *= 0.97; t.x += t.vx; t.y += t.vy;
          ctx.beginPath(); ctx.arc(t.x, t.y, 2.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (laeuft && (schritt < plan.length || teile.length || raketen.length)) raf = requestAnimationFrame(zeichne);
    };
    if (laeuft) raf = requestAnimationFrame(zeichne);

    const zu = () => {
      laeuft = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', groesse);
      div.remove();
      fertig();
    };
    div.querySelector('[data-juhu]').addEventListener('click', zu);
    div.querySelector('[data-teilen]').addEventListener('click', () => teilen('erfolg'));
    div.querySelector('[data-juhu]').focus({ preventScroll: true });
  });
}
