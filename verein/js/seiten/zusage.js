// Zu-/Absagen zu Training und Spiel – nach dem Vorbild von SpielerPlus.
// Eltern/Spieler sagen für ihr Kind zu, ab oder "unsicher"; das Trainerteam sieht den Stand und erinnert,
// wer noch nicht geantwortet hat. Eine Absage zählt automatisch als "Fehlt" in der Anwesenheit.
import { speichere, entferne } from '../daten.js';
import { esc, formular, hinweis, fehlerZeigen, teilen } from '../ui.js';
import { datumLang, datumKurz, uhr } from '../zeit.js';
import { status, rueckmeldung, rueckmeldeStand, fristVorbei, kurzname, spieler, ABWESENHEIT, ANTWORT } from '../logik.js';
import { eins } from '../daten.js';
import { benachrichtigen } from './push.js';

const GRUENDE = Object.entries(ABWESENHEIT).filter(([k]) => !['sperre', 'unentschuldigt'].includes(k));
const terminName = (t) => (t.art === 'spiel' ? `Spiel gegen ${t.gegner}` : t.titel && t.titel !== 'Training' ? `Training (${t.titel})` : 'Training');

// Drei Knöpfe Zusagen / Unsicher / Absagen für einen Spieler
export function knoepfe(t, s, ctx) {
  const st = status(t, s);
  const r = rueckmeldung(t, s);
  const gesperrt = !ctx.trainer && fristVorbei(t, ctx.team);
  const aktiv = st.antwort;
  if (t.abgesagt) return '<p class="grau klein">Termin abgesagt.</p>';
  return `<div class="zusage" role="group" aria-label="Rückmeldung für ${esc(s.vorname)}">
    ${['zu', 'unsicher', 'ab'].map((w) => `<button type="button" class="${aktiv === w ? 'an' : ''} z-${w}" data-a="antwort" data-t="${t.id}" data-s="${s.id}" data-w="${w}" aria-pressed="${aktiv === w}" ${gesperrt ? 'disabled' : ''}>
      ${{ zu: '✓ Zusagen', unsicher: '? Unsicher', ab: '✕ Absagen' }[w]}</button>`).join('')}
  </div>
  ${r?.kommentar || (st.antwort === 'ab' && st.grund) ? `<p class="grau klein">${esc(st.antwort === 'ab' ? st.grund : r.kommentar)}</p>` : ''}
  ${gesperrt ? `<p class="grau klein">Rückmeldefrist abgelaufen${ctx.team.absagefrist ? ` (${ctx.team.absagefrist} Std. vorher)` : ''}. Bitte direkt beim Trainer melden.</p>` : ''}`;
}

// Klick-Behandlung; liefert true, wenn der Klick eine Rückmeldung war
export async function klick(e, ctx) {
  const b = e.target.closest('[data-a="antwort"]');
  if (!b || b.disabled) return false;
  const t = { id: b.dataset.t, mannschaft_id: ctx.team.id };
  const alt = rueckmeldung(t, { id: b.dataset.s });
  const w = b.dataset.w;
  try {
    if (alt?.antwort === w && w === 'zu') { await entferne('tz_rueckmeldung', alt); hinweis('Zusage zurückgenommen'); ctx.neu(); return true; }
    let extra = { grund: '', kommentar: '' };
    if (w === 'ab') {
      const f = await formular('Absagen', [
        { name: 'grund', label: 'Grund', typ: 'auswahl', optionen: GRUENDE },
        { name: 'kommentar', label: 'Nachricht an den Trainer (optional)', platzhalter: 'z. B. Geburtstag, Klassenfahrt' },
      ], alt?.antwort === 'ab' ? alt : { grund: 'krank' }, { speichern: 'Absagen' });
      if (!f) return true;
      extra = f;
    }
    if (w === 'unsicher') {
      const f = await formular('Noch unsicher', [{ name: 'kommentar', label: 'Hinweis für den Trainer (optional)', platzhalter: 'z. B. entscheidet sich Freitag' }], alt || {}, { speichern: 'Speichern' });
      if (!f) return true;
      extra = { grund: '', ...f };
    }
    await speichere('tz_rueckmeldung', { termin_id: t.id, spieler_id: b.dataset.s, mannschaft_id: ctx.team.id, antwort: w, ...extra, geaendert_am: new Date().toISOString() });
    hinweis({ zu: 'Zugesagt', ab: 'Abgesagt – der Trainer sieht es sofort', unsicher: 'Als unsicher gemeldet' }[w]);
    // Kurzfristige Absage durch Eltern/Spieler → Trainerteam per Push informieren
    if (w === 'ab' && !ctx.trainer) {
      const termin = eins('tz_termin', { id: t.id });
      const s = spieler(b.dataset.s);
      if (termin && s) await benachrichtigen(ctx, { art: 'absage', titel: `✕ Absage: ${s.vorname}`, text: `${terminName(termin)} am ${datumKurz(termin.datum)} – ${ABWESENHEIT[extra.grund] || 'abgesagt'}${extra.kommentar ? ': ' + extra.kommentar : ''}`, url: termin.art === 'spiel' ? `#/spiele/vorbereitung/${termin.id}` : `#/training/einheit/${termin.id}`, spieler_ids: [s.id], tag: `absage-${termin.id}-${s.id}` });
    }
    ctx.neu();
  } catch (f) { fehlerZeigen(f); }
  return true;
}

// Teilnehmerliste wie bei SpielerPlus: wer kommt, wer nicht, wer hat noch nicht geantwortet.
// Gründe von Absagen sieht nur das Trainerteam (Datenschutz).
export function teilnehmer(t, ctx) {
  const z = rueckmeldeStand(t, ctx.team.id);
  const gruppe = (titel, l, mitGrund) => (l.length ? `<h3 class="zwischen">${titel} (${l.length})</h3><ul class="spieler-liste ${titel === 'Zugesagt' ? '' : 'weg'}">${l.map((s) => `<li><span class="nr">${s.nr ?? ''}</span>${esc(kurzname(s))}${mitGrund ? `<em>${esc(status(t, s).grund)}</em>` : ''}</li>`).join('')}</ul>` : '');
  return `${gruppe('Zugesagt', z.zu)}${gruppe('Unsicher', z.unsicher, ctx.trainer)}${gruppe('Abgesagt', z.ab, ctx.trainer)}${gruppe('Noch keine Rückmeldung', z.offen)}`;
}

// Kurzer Stand als Zahlen
export function stand(t, ctx) {
  const z = rueckmeldeStand(t, ctx.team.id);
  return `<span class="rm-stand" title="zugesagt / unsicher / abgesagt / keine Rückmeldung"><b>✓ ${z.zu.length}</b><span>? ${z.unsicher.length}</span><span>✕ ${z.ab.length}</span><span>– ${z.offen.length}</span></span>`;
}

// Karte für das Trainerteam: Stand + Erinnerung per WhatsApp
export function trainerKarte(t, ctx) {
  const z = rueckmeldeStand(t, ctx.team.id);
  return `<section class="karte">
    <div class="karte-kopf"><h2>Zu- und Absagen</h2>${stand(t, ctx)}</div>
    <p class="grau klein">Eltern und Spieler melden sich in der App. ${ctx.team.absagefrist ? `Rückmeldefrist: ${ctx.team.absagefrist} Std. vor Beginn.` : 'Rückmeldungen bis zum Beginn möglich.'} Absagen zählen automatisch als „Fehlt“.</p>
    ${teilnehmer(t, ctx)}
    ${z.offen.length ? `<button class="knopf klein zweit nicht-drucken" data-a="erinnern" data-t="${t.id}">Erinnerung an ${z.offen.length} ohne Rückmeldung</button>` : ''}
  </section>`;
}

// Erinnerung: zuerst Push an die Familien ohne Rückmeldung, danach auf Wunsch zusätzlich in die WhatsApp-Gruppe
export async function erinnern(t, ctx) {
  const z = rueckmeldeStand(t, ctx.team.id);
  await benachrichtigen(ctx, { art: 'erinnerung', titel: `⚽ ${ctx.team.name}: Bitte zu- oder absagen`, text: `${terminName(t)} am ${datumLang(t.datum)} um ${uhr(t.beginn)} Uhr – noch keine Rückmeldung.`, url: '#/uebersicht', spieler_ids: z.offen.map((s) => s.id), tag: `erinnerung-${t.id}` });
  const text = `⚽ ${ctx.team.name}: Bitte zu- oder absagen für ${terminName(t)} am ${datumLang(t.datum)} um ${uhr(t.beginn)} Uhr.\nNoch offen: ${z.offen.map(kurzname).join(', ')}`;
  teilen('Zusätzlich in die WhatsApp-Gruppe?', text, `${location.origin}${location.pathname}#/uebersicht`);
}

export const kurzStatus = (t, s) => {
  const a = status(t, s).antwort;
  return a ? ANTWORT[a] : 'Keine Rückmeldung';
};
export { datumKurz };
