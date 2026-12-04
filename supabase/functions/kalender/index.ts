// Supabase Edge Function: persönlicher Kalender-Abo-Link (ICS) für Handy- und PC-Kalender.
// Aufruf: GET /functions/v1/kalender?t=<token>  (Token aus tz_kalender, erzeugt im Profil der Teamzentrale)
// Liefert Trainings und Spiele der eigenen Mannschaften (14 Tage zurück bis 9 Monate voraus).
// Deploy: supabase functions deploy kalender --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const esc = (s: string) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const zeit = (datum: string, uhr: string | null) => `${datum.replace(/-/g, '')}T${(uhr ?? '00:00').slice(0, 5).replace(':', '')}00`;
const plusMin = (uhr: string, min: number) => {
  const [h, m] = uhr.slice(0, 5).split(':').map(Number);
  const t = h * 60 + m + min;
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get('t') ?? '';
  if (!/^[0-9a-f]{32}$/.test(token)) return new Response('Ungültiger Link', { status: 400 });
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: k } = await sb.from('tz_kalender').select('user_id').eq('token', token).maybeSingle();
  if (!k) return new Response('Link unbekannt oder deaktiviert', { status: 404 });
  const { data: mitglied } = await sb.from('tz_mitglied').select('mannschaft_id').eq('user_id', k.user_id).not('mannschaft_id', 'is', null);
  const teams = [...new Set((mitglied ?? []).map((m) => m.mannschaft_id))];
  const { data: mannschaften } = await sb.from('tz_mannschaft').select('id,name').in('id', teams.length ? teams : ['00000000-0000-0000-0000-000000000000']);
  const name = Object.fromEntries((mannschaften ?? []).map((m) => [m.id, m.name]));

  const von = new Date(Date.now() - 14 * 864e5); const bis = new Date(Date.now() + 270 * 864e5);
  const { data: termine } = teams.length
    ? await sb.from('tz_termin').select('id,mannschaft_id,art,datum,beginn,ende,ort,titel,gegner,heim,treffpunkt,abgesagt')
      .in('mannschaft_id', teams).gte('datum', iso(von)).lte('datum', iso(bis))
    : { data: [] };

  const jetzt = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const zeilen = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SV Soltau//Teamzentrale//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:SV Soltau Teamzentrale', 'X-WR-TIMEZONE:Europe/Berlin', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H'];
  for (const t of termine ?? []) {
    const beginn = t.beginn ?? '00:00';
    const ende = t.ende ?? plusMin(beginn, t.art === 'spiel' ? 120 : 90);
    const titel = t.art === 'spiel' ? `${name[t.mannschaft_id] ?? ''}: ${t.heim ? 'Heim' : 'Auswärts'} gegen ${t.gegner}` : `${name[t.mannschaft_id] ?? ''}: ${t.titel || 'Training'}`;
    zeilen.push('BEGIN:VEVENT', `UID:${t.id}@teamzentrale.svsoltau.de`, `DTSTAMP:${jetzt}`,
      `DTSTART;TZID=Europe/Berlin:${zeit(t.datum, beginn)}`, `DTEND;TZID=Europe/Berlin:${zeit(t.datum, ende)}`,
      `SUMMARY:${esc((t.abgesagt ? 'ABGESAGT: ' : '') + titel)}`, `LOCATION:${esc(t.ort ?? '')}`,
      `DESCRIPTION:${esc(t.treffpunkt ? `Treffpunkt ${String(t.treffpunkt).slice(0, 5)} Uhr` : '')}`,
      `STATUS:${t.abgesagt ? 'CANCELLED' : 'CONFIRMED'}`, 'END:VEVENT');
  }
  zeilen.push('END:VCALENDAR');
  return new Response(zeilen.join('\r\n'), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=900' } });
});
