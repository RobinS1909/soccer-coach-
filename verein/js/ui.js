// Kleine Oberflächen-Helfer: Escaping, Formular-Dialog, Bestätigung, Hinweis, Teilen.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const euro = (n) => Number(n || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

function huelle(inhalt, label) {
  const box = document.createElement('div');
  box.className = 'dialog-huelle';
  box.innerHTML = `<div class="dialog" role="dialog" aria-modal="true" aria-label="${esc(label)}">${inhalt}</div>`;
  document.body.appendChild(box);
  return box;
}

function feld(f, wert) {
  const id = 'f-' + f.name;
  const p = f.pflicht ? 'required' : '';
  const hilfe = f.hilfe ? `<small>${esc(f.hilfe)}</small>` : '';
  const v = wert ?? f.standard ?? '';
  switch (f.typ) {
    case 'text-lang':
      return `<label for="${id}">${esc(f.label)}<textarea id="${id}" name="${f.name}" rows="${f.zeilen || 3}" ${p}>${esc(v)}</textarea>${hilfe}</label>`;
    case 'auswahl':
      return `<label for="${id}">${esc(f.label)}<select id="${id}" name="${f.name}" ${p}>${f.optionen.map(([w, l]) => `<option value="${esc(w)}" ${String(w) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${hilfe}</label>`;
    case 'haken':
      return `<label class="haken-feld"><input type="checkbox" name="${f.name}" ${v ? 'checked' : ''}> ${esc(f.label)}</label>`;
    case 'mehrfach': {
      const gewaehlt = new Set(Array.isArray(v) ? v : []);
      return `<fieldset class="chips"><legend>${esc(f.label)}</legend>${f.optionen.map(([w, l]) => `<label><input type="checkbox" name="${f.name}" value="${esc(w)}" ${gewaehlt.has(w) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</fieldset>`;
    }
    case 'regler':
      return `<label class="regler" for="${id}"><span>${esc(f.label)} <output>${esc(v || f.min)}</output></span><input type="range" id="${id}" name="${f.name}" min="${f.min}" max="${f.max}" step="1" value="${esc(v || f.min)}" oninput="this.previousElementSibling.querySelector('output').textContent=this.value"></label>`;
    default: {
      const typ = { zahl: 'number', datum: 'date', zeit: 'time', email: 'email', passwort: 'password' }[f.typ] || 'text';
      const extra = [f.min != null ? `min="${f.min}"` : '', f.max != null ? `max="${f.max}"` : '', f.schritt ? `step="${f.schritt}"` : '', f.liste ? `list="${id}-l"` : '', f.platzhalter ? `placeholder="${esc(f.platzhalter)}"` : ''].join(' ');
      const dl = f.liste ? `<datalist id="${id}-l">${f.liste.map((x) => `<option value="${esc(x)}">`).join('')}</datalist>` : '';
      return `<label for="${id}">${esc(f.label)}<input id="${id}" name="${f.name}" type="${typ}" value="${esc(typ === 'time' ? String(v).slice(0, 5) : v)}" ${extra} ${p}>${dl}${hilfe}</label>`;
    }
  }
}

// Formular als Dialog. Liefert die Werte oder null (Abbrechen). loeschen: true zeigt einen Löschen-Knopf (Ergebnis { _loeschen: true }).
export function formular(titel, felder, werte = {}, { speichern = 'Speichern', loeschen = false, text = '' } = {}) {
  return new Promise((fertig) => {
    const box = huelle(`<form class="formular" novalidate>
      <h2>${esc(titel)}</h2>${text ? `<p class="grau">${esc(text)}</p>` : ''}
      <div class="felder">${felder.map((f) => (f.typ === 'abschnitt' ? `<h3>${esc(f.label)}</h3>` : feld(f, werte[f.name]))).join('')}</div>
      <p class="fehler" aria-live="polite"></p>
      <div class="knoepfe">
        ${loeschen ? '<button type="button" class="knopf leise gefahr" data-x="loeschen">Löschen</button>' : ''}
        <button type="button" class="knopf zweit" data-x="abbrechen">Abbrechen</button>
        <button type="submit" class="knopf">${esc(speichern)}</button>
      </div></form>`, titel);
    const form = box.querySelector('form');
    const zu = (w) => { box.remove(); fertig(w); };
    box.addEventListener('click', (e) => { if (e.target === box) zu(null); });
    box.querySelector('[data-x=abbrechen]').onclick = () => zu(null);
    const lk = box.querySelector('[data-x=loeschen]');
    if (lk) lk.onclick = async () => { if (await bestaetigen('Wirklich löschen?', 'Löschen')) zu({ _loeschen: true }); };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fehlt = felder.find((f) => f.pflicht && !form.elements[f.name]?.value?.trim());
      if (fehlt) { box.querySelector('.fehler').textContent = `Bitte „${fehlt.label}“ ausfüllen.`; return; }
      const w = {};
      for (const f of felder) {
        if (f.typ === 'abschnitt') continue;
        if (f.typ === 'haken') w[f.name] = form.elements[f.name].checked;
        else if (f.typ === 'mehrfach') w[f.name] = $$(`input[name="${f.name}"]:checked`, form).map((x) => x.value);
        else {
          const roh = form.elements[f.name].value.trim();
          w[f.name] = (f.typ === 'zahl' || f.typ === 'regler') ? (roh === '' ? null : Number(roh.replace(',', '.'))) : (f.typ === 'datum' || f.typ === 'zeit') ? (roh || null) : roh;
        }
      }
      zu(w);
    });
    const erstes = form.querySelector('input:not([type=checkbox]), select, textarea');
    if (erstes) erstes.focus();
  });
}

export function bestaetigen(text, ja = 'OK') {
  return new Promise((fertig) => {
    const box = huelle(`<p class="dialog-text">${esc(text)}</p><div class="knoepfe"><button class="knopf zweit" data-a="0">Abbrechen</button><button class="knopf" data-a="1">${esc(ja)}</button></div>`, text);
    box.querySelectorAll('button').forEach((b) => (b.onclick = () => { box.remove(); fertig(b.dataset.a === '1'); }));
    box.querySelector('[data-a="1"]').focus();
  });
}

export function hinweis(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

export function fehlerZeigen(e) {
  console.error(e);
  hinweis(e?.message || 'Es ist ein Fehler aufgetreten.');
}

// Link teilen: Handy-Teilen-Menü, sonst WhatsApp + Kopieren anbieten
export function teilen(titel, text, link) {
  const voll = `${text}\n${link}`;
  const box = huelle(`<h2>${esc(titel)}</h2><p class="dialog-text">${esc(text)}</p>
    <p class="code-zeile"><code>${esc(link)}</code></p>
    <div class="knoepfe">
      <a class="knopf zweit" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(voll)}">WhatsApp</a>
      <button class="knopf zweit" data-a="kopie">Kopieren</button>
      <button class="knopf" data-a="zu">Fertig</button></div>`, titel);
  box.querySelector('[data-a=zu]').onclick = () => box.remove();
  box.querySelector('[data-a=kopie]').onclick = async () => {
    try { await navigator.clipboard.writeText(voll); hinweis('Kopiert'); } catch { hinweis('Bitte Link markieren und kopieren'); }
  };
}

export const leer = (text) => `<p class="leer">${esc(text)}</p>`;

// Foto auswählen (Handy: Kamera oder Galerie), auf Passbildgröße verkleinern (max. 360×450, JPEG).
// Liefert eine Daten-URL (ca. 20–40 KB) oder null.
export function bildWaehlen() {
  return new Promise((fertig) => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = () => {
      const datei = input.files && input.files[0];
      input.remove();
      if (!datei) return fertig(null);
      if (!datei.type.startsWith('image/')) { hinweis('Bitte ein Bild auswählen'); return fertig(null); }
      const url = URL.createObjectURL(datei);
      const img = new Image();
      img.onload = () => {
        // Hochformat 4:5 aus der Bildmitte zuschneiden
        const ziel = 4 / 5; let sw = img.width; let sh = img.height;
        if (sw / sh > ziel) sw = sh * ziel; else sh = sw / ziel;
        const sx = (img.width - sw) / 2; const sy = (img.height - sh) / 2;
        const c = document.createElement('canvas'); c.width = 360; c.height = 450;
        c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, 360, 450);
        URL.revokeObjectURL(url);
        fertig(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); hinweis('Bild konnte nicht gelesen werden'); fertig(null); };
      img.src = url;
    };
    input.click();
  });
}
