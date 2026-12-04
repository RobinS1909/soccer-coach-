// Teamkommunikation: Mitteilungen mit Lesebestätigung und Fahrgemeinschaften (nach dem Vorbild von Kaderraum).
import { liste, eins, speichere, entferne, gelesenMarkieren } from '../daten.js';
import { esc, formular, hinweis, leer, fehlerZeigen, teilen, bestaetigen } from '../ui.js';
import { heute, plusTage, datumKurz, datumLang, uhr } from '../zeit.js';
import { kader, termine, name, kurzname, spieler } from '../logik.js';
import { benachrichtigen } from './push.js';

const zeitpunkt = (s) => new Date(s).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const nachrichten = (teamId) => liste('tz_nachricht', { mannschaft_id: teamId }).sort((a, b) => String(b.erstellt_am).localeCompare(String(a.erstellt_am)));
export const gelesen = (n, ich) => liste('tz_gelesen', { nachricht_id: n.id }).some((g) => g.user_id === ich?.id);

// Für die Übersicht: ungelesene Mitteilungen
export function neueKarte(ctx) {
  const neu = nachrichten(ctx.team.id).filter((n) => !gelesen(n, ctx.ich)).slice(0, 3);
  if (!neu.length) return '';
  return `<section class="karte mitteilung-neu"><div class="karte-kopf"><h2>Neue Mitteilungen</h2><a class="knopf klein zweit" href="#/team/mitteilungen">Alle lesen</a></div>
    <ul class="einfach">${neu.map((n) => `<li><strong>${n.wichtig ? '❗ ' : ''}${esc(n.titel)}</strong><small>${esc(n.von)} · ${zeitpunkt(n.erstellt_am)}</small></li>`).join('')}</ul></section>`;
}

// ---------- Mitteilungen ----------
export function mitteilungen(el, ctx) {
  const alle = nachrichten(ctx.team.id);
  // Empfänger für die Lesequote: Konten der Mannschaft (online) bzw. Kader (Demo)
  const konten = liste('tz_mitglied', { mannschaft_id: ctx.team.id }).filter((m) => m.rolle === 'spieler').length || kader(ctx.team.id).length;
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">Infos für Spieler und Eltern – statt WhatsApp-Gruppe. Ihr seht, wer gelesen hat.</span>
      ${ctx.trainer ? '<button class="knopf klein" data-a="neu">+ Mitteilung</button>' : ''}</div>
    ${alle.map((n) => {
      const leser = liste('tz_gelesen', { nachricht_id: n.id });
      const ungelesen = !gelesen(n, ctx.ich);
      return `<article class="karte mitteilung ${n.wichtig ? 'wichtig' : ''}">
        <div class="karte-kopf"><h2>${n.wichtig ? '❗ ' : ''}${esc(n.titel)}</h2>${ungelesen ? '<span class="marke voll">Neu</span>' : ''}</div>
        <p class="grau klein">${esc(n.von)} · ${zeitpunkt(n.erstellt_am)}</p>
        <p class="mitteilung-text">${esc(n.text).replace(/\n/g, '<br>')}</p>
        ${ctx.trainer ? `<details class="leser"><summary>Gelesen: ${leser.length} von ${konten}</summary><p class="grau klein">${leser.map((g) => esc(g.name || 'Konto')).join(', ') || 'Noch niemand.'}</p></details>
          <div class="aktionen"><button class="knopf klein zweit" data-a="teilen" data-id="${n.id}">Per WhatsApp teilen</button><button class="knopf klein leise" data-a="loeschen" data-id="${n.id}">Löschen</button></div>` : ''}
      </article>`;
    }).join('') || leer('Noch keine Mitteilungen.')}`;
  // Beim Ansehen als gelesen markieren
  alle.filter((n) => !gelesen(n, ctx.ich)).forEach((n) => gelesenMarkieren(n, ctx.ich).catch(() => {}));
  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const n = b.dataset.id ? eins('tz_nachricht', { id: b.dataset.id }) : null;
    try {
      if (b.dataset.a === 'teilen') return teilen('Mitteilung teilen', `📣 ${ctx.team.name}: ${n.titel}\n${n.text}`, `${location.origin}${location.pathname}#/team/mitteilungen`);
      if (b.dataset.a === 'loeschen' && await bestaetigen('Mitteilung löschen?', 'Löschen')) { await entferne('tz_nachricht', n); return ctx.neu(); }
      if (b.dataset.a === 'neu') {
        const w = await formular('Neue Mitteilung', [
          { name: 'titel', label: 'Betreff', pflicht: true },
          { name: 'text', label: 'Text', typ: 'text-lang', zeilen: 6, pflicht: true },
          { name: 'wichtig', label: 'Wichtig (wird hervorgehoben)', typ: 'haken' },
        ], {}, { speichern: 'Veröffentlichen' });
        if (!w) return;
        const neu = await speichere('tz_nachricht', { ...w, mannschaft_id: ctx.team.id, von: ctx.ich?.name || 'Trainerteam', erstellt_am: new Date().toISOString() });
        await gelesenMarkieren(neu, ctx.ich).catch(() => {});
        hinweis('Mitteilung veröffentlicht');
        await benachrichtigen(ctx, { art: 'mitteilung', titel: `${w.wichtig ? '❗ ' : '📣 '}${ctx.team.name}: ${w.titel}`, text: w.text, url: '#/team/mitteilungen', tag: `mitteilung-${neu.id}` });
        ctx.neu();
      }
    } catch (f) { fehlerZeigen(f); }
  };
}

// ---------- Fahrgemeinschaften ----------
export function fahrgemeinschaften(el, ctx) {
  const bis = plusTage(heute(), 35);
  const fahrten = liste('tz_fahrt', { mannschaft_id: ctx.team.id });
  const ts = termine(ctx.team.id).filter((t) => t.datum >= heute() && t.datum <= bis && !t.abgesagt
    && (t.art === 'spiel' && !t.heim || fahrten.some((f) => f.termin_id === t.id)));
  const meine = (ctx.meineSpieler || []);
  const kann = (f) => ctx.trainer || f.erstellt_von === ctx.ich?.id;
  el.innerHTML = `
    <div class="werkzeug"><span class="grau">Auswärtsspiele der nächsten 5 Wochen. Wer fährt, bietet Plätze an – wer mitfahren will, trägt sich ein.</span>
      <button class="knopf klein zweit" data-a="anderer">+ Fahrt zu anderem Termin</button></div>
    ${ts.map((t) => {
      const fs = fahrten.filter((f) => f.termin_id === t.id);
      const plaetze = fs.reduce((n, f) => n + f.plaetze, 0);
      const belegt = fs.reduce((n, f) => n + liste('tz_mitfahrt', { fahrt_id: f.id }).length, 0);
      return `<section class="karte"><div class="karte-kopf"><h2>${datumKurz(t.datum)} · ${t.art === 'spiel' ? 'Auswärts gegen ' + esc(t.gegner) : esc(t.titel || 'Training')}</h2>
        <span class="grau klein">${belegt}/${plaetze} Plätze belegt</span></div>
        <p class="grau klein">${t.treffpunkt ? 'Treffpunkt ' + uhr(t.treffpunkt) + ' Uhr · ' : ''}Anstoß ${uhr(t.beginn)} Uhr · ${esc(t.ort)}</p>
        ${fs.map((f) => {
          const mit = liste('tz_mitfahrt', { fahrt_id: f.id });
          const frei = f.plaetze - mit.length;
          return `<div class="fahrt"><div class="fahrt-kopf"><strong>🚗 ${esc(f.fahrer)}</strong><span>${frei > 0 ? frei + ' frei' : 'voll'}</span></div>
            <small>${f.abfahrt ? 'Abfahrt ' + uhr(f.abfahrt) + ' Uhr · ' : ''}${esc(f.treffpunkt || '')} · ${esc(f.richtung)}</small>
            <ul class="mitfahrer">${mit.map((m) => `<li>${esc(kurzname(spieler(m.spieler_id)))}${ctx.trainer || meine.some((s) => s.id === m.spieler_id) ? ` <button class="mini" data-a="aus" data-f="${f.id}" data-s="${m.spieler_id}" aria-label="austragen">✕</button>` : ''}</li>`).join('')}
              ${Array.from({ length: Math.max(0, frei) }, () => '<li class="frei">frei</li>').join('')}</ul>
            <div class="aktionen">${frei > 0 ? `<button class="knopf klein" data-a="mit" data-f="${f.id}">Mitfahren</button>` : ''}
              ${kann(f) ? `<button class="knopf klein leise" data-a="fahrt-weg" data-f="${f.id}">Fahrt löschen</button>` : ''}</div></div>`;
        }).join('') || '<p class="leer">Noch keine Fahrt angeboten.</p>'}
        <button class="knopf klein zweit" data-a="anbieten" data-t="${t.id}">🚗 Ich fahre – Plätze anbieten</button>
      </section>`;
    }).join('') || leer('Keine Auswärtsspiele in den nächsten 5 Wochen.')}`;

  el.onclick = async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    try {
      if (a === 'anbieten' || a === 'anderer') {
        let terminId = b.dataset.t;
        if (a === 'anderer') {
          const w0 = await formular('Termin wählen', [{ name: 't', label: 'Termin', typ: 'auswahl', optionen: termine(ctx.team.id).filter((t) => t.datum >= heute() && t.datum <= bis && !t.abgesagt).map((t) => [t.id, `${datumKurz(t.datum)} · ${t.art === 'spiel' ? 'Spiel gegen ' + t.gegner : 'Training'} ${uhr(t.beginn)}`]) }], {}, { speichern: 'Weiter' });
          if (!w0) return; terminId = w0.t;
        }
        const t = eins('tz_termin', { id: terminId });
        const w = await formular(`Fahrt zu ${datumLang(t.datum)}`, [
          { name: 'fahrer', label: 'Fahrer/in', pflicht: true },
          { name: 'plaetze', label: 'Freie Plätze für Kinder', typ: 'zahl', min: 1, max: 8, pflicht: true },
          { name: 'abfahrt', label: 'Abfahrt', typ: 'zeit' },
          { name: 'treffpunkt', label: 'Treffpunkt', liste: ['Parkplatz Sportplatz Soltau', 'Schulzentrum'] },
          { name: 'richtung', label: 'Fahrt', typ: 'auswahl', optionen: [['hin und zurück', 'Hin und zurück'], ['nur hin', 'Nur hin'], ['nur zurück', 'Nur zurück']] },
        ], { fahrer: ctx.ich?.name || '', plaetze: 3, abfahrt: t.treffpunkt || t.beginn, treffpunkt: 'Parkplatz Sportplatz Soltau', richtung: 'hin und zurück' }, { speichern: 'Anbieten' });
        if (!w) return;
        await speichere('tz_fahrt', { ...w, mannschaft_id: ctx.team.id, termin_id: t.id, abfahrt: w.abfahrt || null, erstellt_von: ctx.ich?.id });
        hinweis('Fahrt angeboten – danke!'); return ctx.neu();
      }
      if (a === 'mit') {
        const f = eins('tz_fahrt', { id: b.dataset.f });
        const besetzt = liste('tz_mitfahrt', { fahrt_id: f.id }).map((m) => m.spieler_id);
        const auswahl = (ctx.trainer ? kader(ctx.team.id) : meine).filter((s) => !besetzt.includes(s.id));
        if (!auswahl.length) return hinweis(ctx.trainer ? 'Alle Spieler sind schon eingetragen' : 'Deinem Konto ist kein Spieler zugeordnet');
        let sid = auswahl[0].id;
        if (auswahl.length > 1) { const w = await formular('Wer fährt mit?', [{ name: 's', label: 'Spieler', typ: 'auswahl', optionen: auswahl.map((s) => [s.id, name(s)]) }], {}, { speichern: 'Eintragen' }); if (!w) return; sid = w.s; }
        // Nicht doppelt in verschiedenen Autos zum selben Termin
        for (const andere of liste('tz_fahrt', { termin_id: f.termin_id })) { const alt = eins('tz_mitfahrt', { fahrt_id: andere.id, spieler_id: sid }); if (alt) await entferne('tz_mitfahrt', alt); }
        await speichere('tz_mitfahrt', { fahrt_id: f.id, spieler_id: sid, mannschaft_id: ctx.team.id });
        hinweis('Eingetragen'); return ctx.neu();
      }
      if (a === 'aus') { await entferne('tz_mitfahrt', { fahrt_id: b.dataset.f, spieler_id: b.dataset.s }); return ctx.neu(); }
      if (a === 'fahrt-weg' && await bestaetigen('Fahrt löschen? Eingetragene Mitfahrer werden ausgetragen.', 'Löschen')) { await entferne('tz_fahrt', { id: b.dataset.f }); return ctx.neu(); }
    } catch (f) { fehlerZeigen(f); }
  };
}
