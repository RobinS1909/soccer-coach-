// Supabase Edge Function: schickt eine Neuanmeldung (oder nachgereichte Unterlagen) per Mail an die Geschäftsstelle.
// Aufruf aus der App: POST /functions/v1/anmeldung-mail  { token, art: 'antrag' | 'nachreichung' }
//
// Einrichtung (einmalig, siehe docs/TEAMZENTRALE_EINRICHTUNG.md):
//   supabase secrets set SMTP_HOST=smtp.ionos.de SMTP_PORT=465 SMTP_USER=noreply@svsoltau.de SMTP_PASS=... \
//                        MAIL_FROM="SV Soltau Teamzentrale <noreply@svsoltau.de>" MAIL_TO=info@svsoltau.de
//   supabase functions deploy anmeldung-mail --no-verify-jwt
// Hinweis: Supabase erlaubt aus Edge Functions kein SMTP über Port 25/587 – daher Port 465 (SSL).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import nodemailer from 'npm:nodemailer@6.9.15';
import { anmeldungMail, datenUrlTeile } from '../_shared/mailvorlage.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const antwort = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwort({ message: 'Nur POST' }, 405);

  let token = '', art = 'antrag';
  try { ({ token, art = 'antrag' } = await req.json()); } catch { return antwort({ message: 'Ungültige Anfrage' }, 400); }
  if (!/^[0-9a-f]{32}$/.test(token) || !['antrag', 'nachreichung'].includes(art)) return antwort({ message: 'Ungültige Anfrage' }, 400);

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: a, error } = await sb.from('tz_anmeldung').select('*, tz_mannschaft(name)').eq('token', token).maybeSingle();
  if (error || !a || !['eingereicht', 'gesendet', 'uebernommen'].includes(a.status)) return antwort({ message: 'Anmeldung nicht gefunden' }, 404);

  // Schutz gegen Mehrfachklicks: höchstens eine Mail pro Minute und Anmeldung
  if (a.gesendet_am && Date.now() - new Date(a.gesendet_am).getTime() < 60_000) return antwort({ gesendet: true, hinweis: 'bereits gesendet' });

  const mannschaft = a.tz_mannschaft?.name ?? '';
  const { betreff, text, html } = anmeldungMail({ a, mannschaft, art });
  const name = `${a.vorname}_${a.nachname}`.replace(/[^A-Za-z0-9ÄÖÜäöüß_-]/g, '');
  const anhaenge: Record<string, unknown>[] = [];
  const anhang = (url: string | null, datei: string, cid?: string) => {
    const t = url ? datenUrlTeile(url) : null;
    if (t) anhaenge.push({ filename: `${datei}.${t.endung}`, content: t.inhalt, encoding: 'base64', contentType: t.typ, ...(cid ? { cid } : {}) });
  };
  anhang(a.foto, `Passfoto_${name}`);
  anhang(a.urkunde, `Geburtsurkunde_${name}`);
  if (art === 'antrag') anhang(a.unterschrift, `Unterschrift_${name}`, 'unterschrift');

  try {
    const port = Number(Deno.env.get('SMTP_PORT') ?? 465);
    const transport = nodemailer.createTransport({
      host: Deno.env.get('SMTP_HOST'), port, secure: port === 465,
      auth: { user: Deno.env.get('SMTP_USER'), pass: Deno.env.get('SMTP_PASS') },
    });
    await transport.sendMail({
      from: Deno.env.get('MAIL_FROM') ?? Deno.env.get('SMTP_USER'),
      to: Deno.env.get('MAIL_TO') ?? 'info@svsoltau.de',
      replyTo: a.daten?.eltern1_email || undefined,
      subject: betreff, text, html, attachments: anhaenge,
    });
    await sb.from('tz_anmeldung').update({
      gesendet_am: new Date().toISOString(), mail_fehler: null,
      ...(a.status === 'eingereicht' ? { status: 'gesendet' } : {}),
    }).eq('id', a.id);
    return antwort({ gesendet: true });
  } catch (e) {
    const meldung = String((e as Error)?.message ?? e).slice(0, 300);
    await sb.from('tz_anmeldung').update({ mail_fehler: meldung }).eq('id', a.id);
    return antwort({ message: 'Mail konnte nicht gesendet werden', fehler: meldung }, 502);
  }
});
