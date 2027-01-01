// Supabase Edge Function: Push-Benachrichtigungen der Teamzentrale (Web Push, ohne WhatsApp/Meta).
//
// Aufruf aus der App (mit Login):  POST /functions/v1/push
//   { mannschaft_id, art, titel, text, url, spieler_ids? }
//   art: 'mitteilung' | 'termin' | 'aufstellung' | 'erinnerung' | 'absage' | 'test'
// Automatische Erinnerung (Cron, ohne Login):  POST /functions/v1/push  Header x-cron-secret
//   { art: 'auto-erinnerung' }  → alle, die für morgen noch nicht zu-/abgesagt haben
//
// Einrichtung: siehe docs/TEAMZENTRALE_EINRICHTUNG.md, Abschnitt 2d.
//   npx web-push generate-vapid-keys
//   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:info@svsoltau.de CRON_SECRET=<zufällig>
//   supabase functions deploy push --no-verify-jwt     (die Funktion prüft das Login selbst)
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const antwort = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Welche Einstellung gilt für welche Art
const KATEGORIE: Record<string, string> = { mitteilung: 'mitteilungen', termin: 'termine', aufstellung: 'termine', erinnerung: 'erinnerungen', 'auto-erinnerung': 'erinnerungen', absage: 'rueckmeldungen', test: '' };
const kurz = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

type Nachricht = { title: string; body: string; url: string; tag?: string };

export async function senden(admin: SupabaseClient, empfaenger: string[], kategorie: string, n: Nachricht) {
  const ids = [...new Set(empfaenger)].filter(Boolean);
  if (!ids.length) return { geraete: 0, gesendet: 0 };
  const { data: abos } = await admin.from('tz_push').select('endpoint,p256dh,auth,einstellungen').in('user_id', ids);
  const passend = (abos ?? []).filter((a) => !kategorie || a.einstellungen?.[kategorie] !== false);
  const payload = JSON.stringify({ title: kurz(n.title, 120), body: kurz(n.body, 300), url: n.url?.startsWith('#') ? n.url : '#/uebersicht', tag: n.tag });
  const ergebnisse = await Promise.allSettled(passend.map((a) =>
    webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, payload, { TTL: 60 * 60 * 24, urgency: 'normal' })));
  // Abgelaufene Abos (Gerät gewechselt, App gelöscht) aufräumen
  const weg = passend.filter((_, i) => { const r = ergebnisse[i]; return r.status === 'rejected' && [404, 410].includes((r.reason as { statusCode?: number })?.statusCode ?? 0); });
  if (weg.length) await admin.from('tz_push').delete().in('endpoint', weg.map((a) => a.endpoint));
  return { geraete: passend.length, gesendet: ergebnisse.filter((r) => r.status === 'fulfilled').length };
}

// Morgen in deutscher Zeit (JJJJ-MM-TT)
const morgen = () => new Date(Date.now() + 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

async function autoErinnerung(admin: SupabaseClient) {
  const tag = morgen();
  const { data: termine } = await admin.from('tz_termin').select('id,mannschaft_id,art,beginn,gegner,titel').eq('datum', tag).eq('abgesagt', false);
  let gesendet = 0;
  for (const t of termine ?? []) {
    const [{ data: kader }, { data: rm }, { data: abw }, { data: mitglied }, { data: team }] = await Promise.all([
      admin.from('tz_spieler').select('id,vorname').eq('mannschaft_id', t.mannschaft_id).eq('status', 'aktiv'),
      admin.from('tz_rueckmeldung').select('spieler_id').eq('termin_id', t.id),
      admin.from('tz_abwesenheit').select('spieler_id').eq('mannschaft_id', t.mannschaft_id).lte('von', tag).gte('bis', tag),
      admin.from('tz_mitglied').select('user_id,spieler_id').eq('mannschaft_id', t.mannschaft_id).eq('rolle', 'spieler'),
      admin.from('tz_mannschaft').select('name').eq('id', t.mannschaft_id).single(),
    ]);
    const erledigt = new Set([...(rm ?? []), ...(abw ?? [])].map((x) => x.spieler_id));
    const offen = new Map((kader ?? []).filter((s) => !erledigt.has(s.id)).map((s) => [s.id, s.vorname]));
    // Pro Konto eine Nachricht (auch bei Geschwistern)
    const proKonto = new Map<string, string[]>();
    for (const m of mitglied ?? []) if (offen.has(m.spieler_id)) proKonto.set(m.user_id, [...(proKonto.get(m.user_id) ?? []), offen.get(m.spieler_id)!]);
    const was = t.art === 'spiel' ? `das Spiel gegen ${t.gegner}` : (t.titel && t.titel !== 'Training' ? `das Training (${t.titel})` : 'das Training');
    for (const [user, namen] of proKonto) {
      const r = await senden(admin, [user], 'erinnerungen', {
        title: `⚽ ${team?.name ?? ''}: Bitte zu- oder absagen`,
        body: `${namen.join(' und ')} – ${was} morgen um ${String(t.beginn ?? '').slice(0, 5)} Uhr. Noch keine Rückmeldung.`,
        url: '#/uebersicht', tag: `erinnerung-${t.id}`,
      });
      gesendet += r.gesendet;
    }
  }
  return { termine: termine?.length ?? 0, gesendet };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwort({ message: 'Nur POST' }, 405);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return antwort({ message: 'Ungültige Anfrage' }, 400); }

  const pub = Deno.env.get('VAPID_PUBLIC_KEY'); const priv = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return antwort({ message: 'Push ist noch nicht eingerichtet (VAPID-Schlüssel fehlen)' }, 503);
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:info@svsoltau.de', pub, priv);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Zeitgesteuert (Cron)
  if (b.art === 'auto-erinnerung') {
    const geheim = Deno.env.get('CRON_SECRET');
    if (!geheim || req.headers.get('x-cron-secret') !== geheim) return antwort({ message: 'Nicht erlaubt' }, 403);
    return antwort(await autoErinnerung(admin));
  }

  // Aus der App: Login prüfen und Rechte über die Datenbank-Funktionen klären
  const auth = req.headers.get('Authorization') ?? '';
  const nutzer = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await nutzer.auth.getUser();
  if (!user) return antwort({ message: 'Bitte anmelden' }, 401);

  const art = String(b.art ?? '');
  if (!(art in KATEGORIE) || art === 'auto-erinnerung') return antwort({ message: 'Unbekannte Art' }, 400);
  const n: Nachricht = { title: kurz(b.titel, 120), body: kurz(b.text, 300), url: String(b.url ?? '#/uebersicht'), tag: kurz(b.tag, 80) || undefined };
  if (art === 'test') return antwort(await senden(admin, [user.id], '', { ...n, title: n.title || 'SV Soltau Teamzentrale', body: n.body || 'Benachrichtigungen funktionieren ✓' }));

  const m = String(b.mannschaft_id ?? '');
  if (!/^[0-9a-f-]{36}$/.test(m)) return antwort({ message: 'Mannschaft fehlt' }, 400);
  const spielerIds = Array.isArray(b.spieler_ids) ? (b.spieler_ids as string[]).slice(0, 60).map(String) : [];
  const { data: mitglieder } = await admin.from('tz_mitglied').select('user_id,rolle,spieler_id').eq('mannschaft_id', m);

  let empfaenger: string[] = [];
  if (art === 'absage') {
    // Eltern/Spieler melden eine Absage → an das Trainerteam
    const { data: istMitglied } = await nutzer.rpc('tz_mitglied_in', { m });
    if (!istMitglied || !spielerIds.length) return antwort({ message: 'Nicht erlaubt' }, 403);
    for (const s of spielerIds) { const { data: meins } = await nutzer.rpc('tz_mein_spieler', { s }); const { data: tr } = await nutzer.rpc('tz_trainer', { m }); if (!meins && !tr) return antwort({ message: 'Nicht erlaubt' }, 403); }
    empfaenger = (mitglieder ?? []).filter((x) => x.rolle === 'chef' || x.rolle === 'co').map((x) => x.user_id);
  } else {
    const { data: istTrainer } = await nutzer.rpc('tz_trainer', { m });
    if (!istTrainer) return antwort({ message: 'Nur das Trainerteam darf Benachrichtigungen senden' }, 403);
    empfaenger = art === 'erinnerung'
      ? (mitglieder ?? []).filter((x) => x.rolle === 'spieler' && spielerIds.includes(x.spieler_id)).map((x) => x.user_id)
      : (mitglieder ?? []).map((x) => x.user_id);
  }
  empfaenger = empfaenger.filter((u) => u !== user.id);
  return antwort(await senden(admin, empfaenger, KATEGORIE[art], n));
});
