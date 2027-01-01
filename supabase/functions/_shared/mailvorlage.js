// Mail an die Geschäftsstelle für eine Neuanmeldung (Mitgliedsantrag).
// Wird von der App (Vorschau im Demo-Modus) UND von der Edge Function "anmeldung-mail" benutzt,
// damit Vorschau und echte Mail identisch sind. Reines JavaScript ohne Browser- oder Deno-Abhängigkeiten.

export const FELDER = [
  ['Mitglied', [
    ['vorname', 'Vorname'], ['nachname', 'Nachname'], ['geburtsdatum', 'Geburtsdatum', 'datum'], ['geburtsort', 'Geburtsort'],
    ['geschlecht', 'Geschlecht'], ['nationalitaet', 'Staatsangehörigkeit'],
    ['strasse', 'Straße und Hausnummer'], ['plz', 'PLZ'], ['ort', 'Ort'],
  ]],
  ['Erziehungsberechtigte / Kontakt', [
    ['eltern1_name', 'Erziehungsberechtigte/r 1'], ['eltern1_telefon', 'Telefon'], ['eltern1_email', 'E-Mail'],
    ['eltern2_name', 'Erziehungsberechtigte/r 2'], ['eltern2_telefon', 'Telefon 2'],
  ]],
  ['Fußball', [
    ['eintritt', 'Eintritt zum', 'datum'], ['vorverein', 'Bisheriger Verein (Vereinswechsel)'], ['vorverein_abgemeldet', 'Abgemeldet beim alten Verein am', 'datum'],
    ['bemerkung', 'Bemerkungen'],
  ]],
  ['Erklärungen', [
    ['satzung', 'Satzung und Beitragsordnung anerkannt', 'janein'], ['datenschutz', 'Datenschutzhinweise zur Kenntnis genommen', 'janein'],
    ['fotos', 'Einwilligung Fotos/Veröffentlichung (Website, Presse, Social Media)', 'janein'],
    ['sepa', 'SEPA-Lastschriftmandat', 'text'], ['unterschrift_ort', 'Ort der Unterschrift'], ['unterschrift_datum', 'Datum der Unterschrift', 'datum'],
  ]],
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const datum = (s) => { if (!s) return ''; const [j, m, t] = String(s).slice(0, 10).split('-'); return t ? `${t}.${m}.${j}` : String(s); };
const zeit = (s) => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? String(s) : d.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const wert = (v, typ) => (typ === 'datum' ? datum(v) : typ === 'janein' ? (v === true || v === 'ja' ? 'Ja' : 'Nein') : v ?? '');

// a = Zeile aus tz_anmeldung, mannschaft = Name, art = 'antrag' | 'nachreichung', verein = Anzeigename
export function anmeldungMail({ a, mannschaft, art = 'antrag', verein = 'SV Soltau von 1912 e.V.' }) {
  const d = a.daten || {};
  const name = `${d.vorname || a.vorname || ''} ${d.nachname || a.nachname || ''}`.trim();
  const fehlt = [!a.foto && 'Passfoto', !a.urkunde && 'Geburtsurkunde'].filter(Boolean);
  if (art === 'nachreichung') {
    const neu = [a.foto && 'Passfoto', a.urkunde && 'Geburtsurkunde'].filter(Boolean);
    const betreff = `Nachreichung Unterlagen: ${name} (${mannschaft})`;
    const text = `Für die Neuanmeldung von ${name} (${mannschaft}) wurden Unterlagen nachgereicht.\n`
      + `Im Anhang: ${neu.join(', ') || '–'}.\n${fehlt.length ? 'Weiterhin offen: ' + fehlt.join(', ') + '.' : 'Damit sind alle Unterlagen vollständig.'}\n\nTeamzentrale ${verein}`;
    const html = `<div style="font-family:Arial,sans-serif;color:#000;max-width:640px">
      <h2 style="margin:0 0 8px">Nachreichung zur Neuanmeldung</h2>
      <p><strong>${esc(name)}</strong> · ${esc(mannschaft)}</p>
      <p>Im Anhang: ${esc(neu.join(', ') || '–')}.</p>
      <p>${fehlt.length ? 'Weiterhin offen: <strong>' + esc(fehlt.join(', ')) + '</strong>.' : '<strong>Damit sind alle Unterlagen vollständig.</strong>'}</p>
      <p style="color:#555;font-size:12px">Automatisch gesendet von der Teamzentrale des ${esc(verein)}.</p></div>`;
    return { betreff, text, html };
  }
  const betreff = `Neuanmeldung: ${name} (${mannschaft})${fehlt.length ? ' – ' + fehlt.join(' und ') + ' folgt' : ''}`;
  const zeilen = FELDER.map(([titel, felder]) => ({ titel, felder: felder.filter(([k]) => d[k] !== undefined && d[k] !== '' && d[k] !== null) }));
  const text = [`Neuanmeldung für die Mannschaft ${mannschaft}`, '',
    `Platz bestätigt von Trainer/in ${a.platz_bestaetigt_von} am ${zeit(a.platz_bestaetigt_am)}.`, '',
    ...zeilen.flatMap(({ titel, felder }) => [titel.toUpperCase(), ...felder.map(([k, l, t]) => `${l}: ${wert(d[k], t)}`), '']),
    `Passfoto: ${a.foto ? 'im Anhang' + (a.foto_datum ? ` (aufgenommen am ${datum(a.foto_datum)})` : '') : 'wird nachgereicht'}`,
    `Geburtsurkunde: ${a.urkunde ? 'im Anhang' : 'wird nachgereicht'}`,
    `Unterschrift: im Anhang`, '', `Eingereicht am ${zeit(a.eingereicht_am)} über die Teamzentrale ${verein}.`].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;color:#000;max-width:680px">
    <h2 style="margin:0 0 4px">Neuanmeldung – Mitgliedsantrag</h2>
    <p style="margin:0 0 12px">Mannschaft <strong>${esc(mannschaft)}</strong></p>
    <p style="border:2px solid #000;padding:8px 10px;margin:0 0 14px">✓ Platz bestätigt von Trainer/in <strong>${esc(a.platz_bestaetigt_von)}</strong> am ${esc(zeit(a.platz_bestaetigt_am))}</p>
    ${zeilen.map(({ titel, felder }) => `<h3 style="margin:16px 0 6px;font-size:14px;text-transform:uppercase;letter-spacing:.05em">${esc(titel)}</h3>
      <table style="border-collapse:collapse;width:100%;font-size:14px">${felder.map(([k, l, t]) => `<tr><td style="padding:4px 8px 4px 0;color:#555;width:45%;vertical-align:top">${esc(l)}</td><td style="padding:4px 0;border-bottom:1px solid #ddd">${esc(wert(d[k], t))}</td></tr>`).join('')}</table>`).join('')}
    <h3 style="margin:16px 0 6px;font-size:14px;text-transform:uppercase;letter-spacing:.05em">Unterlagen</h3>
    <table style="border-collapse:collapse;width:100%;font-size:14px">
      <tr><td style="padding:4px 8px 4px 0;color:#555;width:45%">Passfoto</td><td style="padding:4px 0"><strong>${a.foto ? 'im Anhang' + (a.foto_datum ? ` (aufgenommen am ${esc(datum(a.foto_datum))})` : '') : 'wird nachgereicht'}</strong></td></tr>
      <tr><td style="padding:4px 8px 4px 0;color:#555">Geburtsurkunde</td><td style="padding:4px 0"><strong>${a.urkunde ? 'im Anhang' : 'wird nachgereicht'}</strong></td></tr>
    </table>
    ${a.unterschrift ? `<p style="margin:16px 0 4px;color:#555;font-size:13px">Unterschrift Erziehungsberechtigte/r</p><img src="cid:unterschrift" alt="Unterschrift" style="max-width:300px;border-bottom:1px solid #000">` : ''}
    <p style="color:#555;font-size:12px;margin-top:20px">Eingereicht am ${esc(zeit(a.eingereicht_am))} über die Teamzentrale des ${esc(verein)}. Unterlagen, die nachgereicht werden, kommen mit einer eigenen Mail.</p>
  </div>`;
  return { betreff, text, html };
}

// Daten-URL → { inhalt (base64), typ, endung }
export function datenUrlTeile(url) {
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(url || '');
  if (!m) return null;
  const typ = m[1];
  const endung = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf', 'image/svg+xml': 'svg', 'image/webp': 'webp' }[typ] || 'bin';
  return { inhalt: m[2] ? m[3] : btoa(decodeURIComponent(m[3])), typ, endung };
}
