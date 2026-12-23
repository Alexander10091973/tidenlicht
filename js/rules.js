// Spielregeln des Bretts und Computergegner. Reine Logik ohne Grafik, der Zustand S ist einfaches JSON.
import { UNITS, RITES } from './data.js';
export const GOAL = 15, MAXE = 10, STEP = Math.PI / 6;
export const HEX = [], AT = new Map(), NB = [];
const SIG = [[-1, 2], [1, -2], [-4, 0], [4, 0], [-2, 0], [2, 0]];
for (let r = -4; r <= 4; r++) for (let q = -4; q <= 4; q++) if (Math.abs(q + r) <= 4 && (q || r)) {
  AT.set(q + ',' + r, HEX.length);
  HEX.push({ q, r, x: Math.sqrt(3) * (q + r / 2), z: 1.5 * r, signal: SIG.some(s => s[0] === q && s[1] === r), home: r >= 3 ? 'L' : r <= -3 ? 'T' : null });
}
const DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
HEX.forEach((h, i) => NB[i] = DIR.map(d => AT.get((h.q + d[0]) + ',' + (h.r + d[1]))).filter(v => v !== undefined));
export const SIGNALS = HEX.map((h, i) => h.signal ? i : -1).filter(i => i >= 0);
export const dist = (a, b) => { const A = HEX[a], B = HEX[b], x = A.q - B.q, y = A.r - B.r; return (Math.abs(x) + Math.abs(y) + Math.abs(x + y)) / 2; };
const foe = s => s === 'L' ? 'T' : 'L';
export { foe };

export function newGame(opts = {}) {
  const S = { v: 1, round: 1, turn: 'L', acts: 1, riteUsed: false, phi: Math.PI / 4, gauge: 0, en: { L: 3, T: 3 }, units: [], sig: {}, fx: [], nid: 1, winner: null, kills: { L: 0, T: 0 }, opts };
  const put = (id, q, r) => { const u = UNITS[id]; S.units.push({ id: S.nid++, t: id, s: u.side, h: AT.get(q + ',' + r), hp: u.hp, shield: 0, moved: false }); };
  [['harpunier', -4, 4], ['taucher', -3, 4], ['waerterin', -2, 4], ['krebs', -1, 4], ['harpunier', 0, 4], ['funken', -3, 3], ['moewe', -2, 3], ['funken', 0, 3]].forEach(a => put(...a));
  [['qualle', 4, -4], ['koloss', 3, -4], ['anglerin', 2, -4], ['muraene', 1, -4], ['qualle', 0, -4], ['graetling', 3, -3], ['tinte', 2, -3], ['graetling', 0, -3]].forEach(a => put(...a));
  SIGNALS.forEach(i => S.sig[i] = null); return S;
}
export const unitAt = (S, h) => S.units.find(u => u.h === h);
export const fxAt = (S, h, k) => S.fx.some(f => f.h === h && f.k === k);
// Licht: 1 hell, 0 Zwielicht, -1 dunkel
export function light(S, h) {
  let last = null; for (const f of S.fx) if (f.k === 'flare' || f.k === 'fog') if (f.h === h || NB[f.h].includes(h)) last = f.k; // das jüngste Ritual zählt
  if (last) return last === 'flare' ? 1 : -1;
  const p = HEX[h], c = Math.cos(2 * (Math.atan2(p.z, p.x) - S.phi)); return c > 0.45 ? 1 : c < -0.45 ? -1 : 0;
}
export const favour = (S, h, side) => light(S, h) * (side === 'L' ? 1 : -1);

export function reach(S, u) { // Map Feld -> {p: Weg, foe: bool}
  const def = UNITS[u.t], out = new Map(), seen = new Map([[u.h, null]]); let fr = [u.h];
  for (let d = 0; d < def.mv; d++) { const nx = [];
    for (const h of fr) for (const n of NB[h]) {
      if (seen.has(n)) continue; const w = fxAt(S, n, 'whirl'), o = unitAt(S, n); if (w && !def.fly) continue; seen.set(n, h);
      const path = () => { const p = [n]; let k = h; while (k !== null) { p.unshift(k); k = seen.get(k); } return p; };
      if (!w && (!o || o.s !== u.s)) out.set(n, { p: path(), foe: !!o });
      if (def.fly || !o) nx.push(n);
    } fr = nx; }
  return out;
}
export const canAct = (S, u) => !S.winner && u.s === S.turn && !u.moved && S.acts > 0;

function hurtBoard(S, u, d, ev) { u.hp -= d; ev.push({ e: 'burn', u: u.id }); if (u.hp <= 0) kill(S, u, ev); }
function kill(S, u, ev) { S.units = S.units.filter(x => x !== u); const v = UNITS[u.t].val; S.gauge += u.s === 'T' ? v : -v; S.kills[foe(u.s)]++; ev.push({ e: 'dead', u: u.id, t: u.t }); check(S); }
function check(S) {
  if (S.winner) return; const l = S.units.some(u => u.s === 'L'), t = S.units.some(u => u.s === 'T');
  if (!t || S.gauge >= GOAL) S.winner = 'L'; else if (!l || S.gauge <= -GOAL) S.winner = 'T';
  S.gauge = Math.max(-GOAL, Math.min(GOAL, S.gauge));
}
function settle(S, u, ev) { if (HEX[u.h].signal && S.sig[u.h] !== u.s) { S.sig[u.h] = u.s; ev.push({ e: 'signal', h: u.h, s: u.s }); } }
// Zug ausführen. Bei Gegner auf dem Feld entsteht S.fight, der Kampf wird danach mit resolve() eingetragen.
export function move(S, u, h) {
  const ev = [], r = reach(S, u).get(h); if (!r || !canAct(S, u)) return null; u.moved = true; S.acts--;
  if (r.foe) { S.fight = { a: u.id, d: unitAt(S, h).id, h }; ev.push({ e: 'fight', p: r.p }); return ev; }
  u.h = h; ev.push({ e: 'move', u: u.id, p: r.p }); if (fxAt(S, h, 'oil')) hurtBoard(S, u, 22, ev); if (u.hp > 0) settle(S, u, ev); return ev;
}
// winSide gewinnt mit hp Restleben und shield Restschild
export function resolve(S, winSide, hp) {
  const ev = [], f = S.fight, a = S.units.find(u => u.id === f.a), d = S.units.find(u => u.id === f.d), w = a.s === winSide ? a : d, l = w === a ? d : a; S.fight = null;
  w.hp = Math.max(1, Math.round(hp)); w.shield = 0; kill(S, l, ev);
  if (w === a) { a.h = f.h; ev.push({ e: 'enter', u: a.id, h: f.h }); if (fxAt(S, f.h, 'oil')) hurtBoard(S, a, 22, ev); }
  if (w.hp > 0) settle(S, w, ev); check(S); return ev;
}
export function riteTargets(S, id, first = null) {
  const s = S.turn, all = HEX.map((_, i) => i);
  if (id === 'linse' || id === 'kugel' || id === 'nebel') return all;
  if (id === 'glas') return S.units.filter(u => u.s === s && !u.shield).map(u => u.h);
  if (id === 'oel') return all.filter(h => !fxAt(S, h, 'oil') && !fxAt(S, h, 'whirl'));
  if (id === 'strudel') return all.filter(h => !unitAt(S, h) && !fxAt(S, h, 'whirl') && !HEX[h].signal);
  if (id === 'laich') { const m = S.units.find(u => u.t === 'anglerin'); return !m || S.units.filter(u => u.t === 'graetling').length >= 3 ? [] : NB[m.h].filter(h => !unitAt(S, h) && !fxAt(S, h, 'whirl')); }
  if (id === 'strom') { if (first === null) return S.units.filter(u => u.s !== s).map(u => u.h); return all.filter(h => dist(h, first) <= 2 && !unitAt(S, h) && !fxAt(S, h, 'whirl')); }
  return [];
}
export const riteOk = (S, r) => !S.winner && S.acts > 0 && !S.riteUsed && S.en[S.turn] >= r.cost && riteTargets(S, r.id).length > 0;
export function rite(S, id, h, h2) {
  const r = RITES[S.turn].find(x => x.id === id), ev = [{ e: 'rite', id, h, h2 }]; if (!riteOk(S, r) || !riteTargets(S, id).includes(h)) return null;
  if (id === 'strom' && !riteTargets(S, id, h).includes(h2)) return null;
  S.en[S.turn] -= r.cost; S.acts--; S.riteUsed = true;
  const fx = (k, n) => S.fx.push({ k, h, until: S.round + n });
  if (id === 'linse') { const p = HEX[h], a = Math.atan2(p.z, p.x), d = a - S.phi; S.phi += Math.atan2(Math.sin(2 * d), Math.cos(2 * d)) / 2; ev.push({ e: 'beam' }); }
  if (id === 'kugel') fx('flare', 2); if (id === 'nebel') fx('fog', 2); if (id === 'strudel') fx('whirl', 3);
  if (id === 'glas') unitAt(S, h).shield = 35;
  if (id === 'oel') { fx('oil', 3); const u = unitAt(S, h); if (u) hurtBoard(S, u, 22, ev); }
  if (id === 'laich') { const u = { id: S.nid++, t: 'graetling', s: 'T', h, hp: UNITS.graetling.hp, shield: 0, moved: true }; S.units.push(u); ev.push({ e: 'spawn', u: u.id }); settle(S, u, ev); }
  if (id === 'strom') { const u = unitAt(S, h); u.h = h2; ev.push({ e: 'move', u: u.id, p: [h, h2] }); if (fxAt(S, h2, 'oil')) hurtBoard(S, u, 22, ev); if (u.hp > 0) settle(S, u, ev); }
  return ev;
}
export const sigCount = (S, s) => SIGNALS.filter(i => S.sig[i] === s).length;
export function endTurn(S) {
  const ev = []; if (S.winner) return ev;
  S.units.forEach(u => u.moved = false); const was = S.turn; S.turn = foe(was); S.acts = 2; S.riteUsed = false;
  if (was === 'T') { // Rundenende
    S.round++; S.fx = S.fx.filter(f => f.until > S.round - 1); S.phi += STEP; ev.push({ e: 'beam' });
    for (const u of [...S.units]) { const m = UNITS[u.t].hp; if (fxAt(S, u.h, 'oil')) { hurtBoard(S, u, 22, ev); continue; } u.hp = Math.min(m, Math.round(u.hp + (S.sig[u.h] === u.s ? 0.15 : favour(S, u.h, u.s) > 0 ? 0.07 : 0.02) * m)); }
    check(S);
  }
  { const me = S.turn, d = sigCount(S, me) - sigCount(S, was); // Wer am eigenen Zugbeginn mehr Signalsteine hält, verschiebt den Pegel
    if (d > 0 && !S.winner) { S.gauge += me === 'L' ? d : -d; ev.push({ e: 'gauge', d, s: me }); check(S); } }
  S.en[S.turn] = Math.min(MAXE, S.en[S.turn] + 1 + Math.floor(sigCount(S, S.turn) / 2)); ev.push({ e: 'turn' }); return ev;
}

// ---------- Computergegner ----------
let MATRIX = {}; export const setMatrix = m => MATRIX = m; // MATRIX[a][b] = Stärkeverhältnis (log) von a gegen b, aus Simulationen
export function winChance(S, a, d, h) {
  const base = MATRIX[a.t]?.[d.t] ?? 0, L = favour(S, h, a.s); const f = u => Math.log((u.hp + u.shield) / UNITS[u.t].hp);
  return 1 / (1 + Math.exp(-(base + 1.7 * (f(a) - f(d)) + 0.65 * L)));
}
const worth = u => (UNITS[u.t].val + 0.6) * (0.45 + 0.55 * Math.min(1.2, (u.hp + u.shield) / UNITS[u.t].hp));
function evaluate(S, me) { // aus Sicht von me
  if (S.winner) return S.winner === me ? 1000 : -1000; let v = 0; const sg = me === 'L' ? 1 : -1;
  v += S.gauge * sg * (0.55 + 0.05 * Math.abs(S.gauge)) + (sigCount(S, me) - sigCount(S, foe(me))) * 1.25 + (S.en[me] - S.en[foe(me)]) * 0.12;
  for (const u of S.units) {
    const m = u.s === me ? 1 : -1; let w = worth(u) * 1.5 + favour(S, u.h, u.s) * 0.16; let best = 9;
    for (const i of SIGNALS) if (S.sig[i] !== u.s) best = Math.min(best, dist(u.h, i)); if (best < 9) w -= best * 0.1; if (fxAt(S, u.h, 'oil')) w -= 0.8; v += m * w;
  }
  for (const u of S.units) if (u.s === me) { let risk = 0; // Bedrohung durch Gegner
    for (const e of S.units) if (e.s !== me && dist(e.h, u.h) <= UNITS[e.t].mv) { const p = winChance(S, e, u, u.h); risk = Math.max(risk, p * (UNITS[u.t].val + 1) - (1 - p) * (UNITS[e.t].val + 1)); }
    v -= Math.max(0, risk) * 0.6; }
  return v;
}
const clone = S => JSON.parse(JSON.stringify(S));
// Liefert die nächste Aktion: {k:'move',u,h} | {k:'rite',id,h,h2} | {k:'end'}
export function think(S, level = 1, rnd = Math.random) {
  const me = S.turn, base = evaluate(S, me), noise = [1.6, 0.45, 0.08][level]; let best = { k: 'end' }, bv = base + 0.02;
  const tryIt = (v, a) => { v += (rnd() - 0.5) * noise; if (v > bv) { bv = v; best = a; } };
  for (const u of S.units) if (canAct(S, u)) for (const [h, r] of reach(S, u)) {
    if (r.foe) { const d = unitAt(S, h), p = winChance(S, u, d, h); const A = clone(S); A.fight = { a: u.id, d: d.id, h }; const B = clone(A);
      resolve(A, me, Math.max(4, u.hp * Math.min(0.85, p * 0.8))); resolve(B, d.s, Math.max(4, d.hp * Math.min(0.85, (1 - p) * 0.8))); tryIt(p * evaluate(A, me) + (1 - p) * evaluate(B, me), { k: 'move', u: u.id, h }); }
    else { const A = clone(S), x = A.units.find(q => q.id === u.id); move(A, x, h); tryIt(evaluate(A, me), { k: 'move', u: u.id, h }); }
  }
  if (level > 0 || rnd() < 0.3) for (const r of RITES[me]) if (riteOk(S, r)) for (const h of riteTargets(S, r.id)) {
    const near = S.units.some(u => dist(u.h, h) <= 1); if ((r.id === 'kugel' || r.id === 'nebel' || r.id === 'linse' || r.id === 'strudel') && !near) continue;
    for (const h2 of r.id === 'strom' ? riteTargets(S, r.id, h) : [undefined]) { const A = clone(S); rite(A, r.id, h, h2); tryIt(evaluate(A, me) - 0.25 + (r.id === 'laich' ? 0.6 : 0), { k: 'rite', id: r.id, h, h2 }); }
  }
  return best;
}
