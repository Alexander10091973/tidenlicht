// Prüft, ob alle Sprachen dieselben Texte und Platzhalter haben.
import { LANGS } from '../js/i18n.js';
const flat = (o, p = '', r = {}) => { for (const [k, v] of Object.entries(o)) v && typeof v === 'object' ? flat(v, p + k + '.', r) : r[p + k] = v; return r; };
const all = Object.fromEntries(Object.entries(LANGS).map(([l, o]) => [l, flat(o)])), [ref, ...rest] = Object.keys(all); let bad = 0;
const ph = s => typeof s === 'string' ? (s.match(/\{\w+\}/g) || []).sort().join() : typeof s;
for (const l of rest) { for (const k in all[ref]) if (all[l][k] === undefined) bad++, console.log(l, 'fehlt', k); else if (ph(all[l][k]) !== ph(all[ref][k])) bad++, console.log(l, 'Platzhalter', k); for (const k in all[l]) if (all[ref][k] === undefined) bad++, console.log(l, 'überzählig', k); }
console.log(Object.entries(all).map(([l, o]) => l + ' ' + Object.keys(o).length).join(', '), bad ? 'FEHLER ' + bad : 'ok'); process.exit(bad ? 1 : 0);
