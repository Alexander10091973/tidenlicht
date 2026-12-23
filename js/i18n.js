// Sprachen. Neue Sprache: js/lang/de.js kopieren (z. B. it.js), übersetzen und hier mit einer Zeile eintragen.
// Der erste Eintrag ist die Ersatzsprache, falls ein Text fehlt. Prüfen mit: node test/lang.mjs
import de from './lang/de.js';
import en from './lang/en.js';
import fr from './lang/fr.js';
export const LANGS = { de, en, fr };

const first = Object.keys(LANGS)[0];
export let lang = first;
const load = () => { try { return localStorage.getItem('tidenlicht.lang'); } catch { return null; } };
export function setLang(l, keep = true) { lang = LANGS[l] ? l : first; if (keep) try { localStorage.setItem('tidenlicht.lang', lang); } catch { } if (typeof document !== 'undefined') document.documentElement.lang = lang; }
const get = (o, k) => k.split('.').reduce((a, b) => a?.[b], o);
// tr('key', {name: 'Wert'}): Platzhalter {name} werden ersetzt. Texte dürfen auch Funktionen sein, etwa für Mehrzahl.
export function tr(k, v = {}) { let s = get(LANGS[lang], k); if (s === undefined) s = get(LANGS[lang === 'de' ? first : 'en'] || {}, k) ?? get(LANGS[first], k) ?? k; return typeof s === 'function' ? s(v) : typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (m, n) => v[n] ?? m) : s; }
if (typeof navigator !== 'undefined') { const want = [load(), ...(navigator.languages || [navigator.language || ''])].map(l => (l || '').slice(0, 2)); setLang(want.find(l => LANGS[l]) || 'en', false); }
