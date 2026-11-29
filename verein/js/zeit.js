// Datums-Helfer. Daten werden als "JJJJ-MM-TT" (ISO, lokale Zeit) gespeichert.
import { SAISONSTART_MONAT } from '../config.js';

const zwei = (n) => String(n).padStart(2, '0');
export const isoDatum = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export const ausIso = (s) => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t, 12); };
export const plusTage = (s, n) => { const d = ausIso(s); d.setDate(d.getDate() + n); return isoDatum(d); };
export const montag = (s) => plusTage(s, -((ausIso(s).getDay() + 6) % 7));
export const heute = () => isoDatum();
export const uhr = (t) => (t ? String(t).slice(0, 5) : '');

export const datumLang = (s) => ausIso(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
export const datumKurz = (s) => ausIso(s).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
export const datumZahl = (s) => (s ? ausIso(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const monatName = (s) => ausIso(s).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
export const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

export function saisonStart(s = heute()) {
  const d = ausIso(s);
  const jahr = d.getMonth() + 1 >= SAISONSTART_MONAT ? d.getFullYear() : d.getFullYear() - 1;
  return `${jahr}-${zwei(SAISONSTART_MONAT)}-01`;
}

export const kw = (s) => {
  const d = ausIso(s); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
};
