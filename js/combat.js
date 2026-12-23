// Echtzeitkampf als reine Simulation (60 Schritte je Sekunde), ohne Grafik. Meldet Ereignisse über sim.ev.
import { UNITS } from './data.js';
export const R = 11, DT = 1 / 60;
const TH = { 1: -0.6, 0: 0, '-1': 0.6 };
export function createFight({ a, d, light = 0, obstacles = [], rnd = Math.random }) { // a, d: {t, hp, shield}; Index 0 = Lampenwacht, 1 = Tiefenvolk
  const mk = (u, i) => { const D = UNITS[u.t]; return { i, t: u.t, D, side: D.side, hp: u.hp, max: D.hp, shield: u.shield || 0, x: 0, z: i ? -8 : 8, vx: 0, vz: 0, kx: 0, kz: 0, f: i ? 0 : Math.PI, mv: 0,
    at: -1, aw: 0, acd: 0.3, hit: false, st: -1, sw: 0, scd: 2.5, sd: false, dg: 0, dcd: 0, dx: 0, dz: 0, stun: 0, slow: 0, poison: 0, hide: 0, hurt: 0, dash: 0, inv: 0, brain: { t: 0, mx: 0, mz: 0, side: rnd() < 0.5 ? 1 : -1, react: 0 } }; };
  const F = a.t in UNITS && UNITS[a.t].side === 'L' ? [mk(a, 0), mk(d, 1)] : [mk(d, 0), mk(a, 1)];
  return { t: 0, F, P: [], H: [], ev: [], obs: obstacles, light, th: TH[light], phi: rnd() * Math.PI, dir: rnd() < 0.5 ? 1 : -1, tide: R, winner: null, rnd, pid: 1 };
}
export const litAt = (s, x, z) => Math.cos(2 * (Math.atan2(z, x) - s.phi)) > s.th;
export const strong = (s, f) => litAt(s, f.x, f.z) === (f.side === 'L');
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const aim = (f, e) => Math.atan2(e.x - f.x, e.z - f.z); // Blickrichtung: 0 = +z

function damage(s, e, d, by, o = {}) {
  if (e.inv > 0 || e.hp <= 0) { if (e.inv > 0) s.ev.push({ e: 'blocked', x: e.x, z: e.z }); return false; }
  if (by && strong(s, by)) d *= 1.25; if (e.shield > 0) { const q = Math.min(e.shield, d); e.shield -= q; d -= q; s.ev.push({ e: 'shield', x: e.x, z: e.z }); }
  e.hp -= d; e.hurt = 1; s.ev.push({ e: 'hit', i: e.i, x: e.x, z: e.z, d, big: d > 15 });
  if (o.stun) e.stun = Math.max(e.stun, o.stun); if (o.slow) e.slow = Math.max(e.slow, o.slow); if (o.poison) e.poison += o.poison;
  if (o.kx !== undefined) { e.kx += o.kx; e.kz += o.kz; } return true;
}
function shoot(s, f, A, dir) {
  const n = A.n3 || 1; for (let k = 0; k < n; k++) { const a = dir + (k - (n - 1) / 2) * (A.spread || 0); s.P.push({ id: s.pid++, i: f.i, x: f.x + Math.sin(a) * (f.D.r + 0.3), z: f.z + Math.cos(a) * (f.D.r + 0.3), a, v: A.v, left: A.range, A, y: 1.1 }); }
}
function hitArc(s, f, e, A, dir) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (d < A.range + e.D.r * 0.6 && (Math.abs(wrap(aim(f, e) - dir)) < A.arc || d < 1.3)) damage(s, e, A.dmg, f, { kx: Math.sin(dir) * 3, kz: Math.cos(dir) * 3 }); }

export function step(s, inp) {
  const dt = DT; s.ev.length = 0; if (s.winner) { for (const f of s.F) { f.mv *= 0.9; f.at = f.st = -1; f.hurt = Math.max(0, f.hurt - dt * 4); } return s.ev; }
  s.t += dt; s.phi += s.dir * dt * 0.42; const ot = s.tide; s.tide = s.t < 30 ? R : Math.max(4, R - (s.t - 30) * 0.17); if (ot === R && s.tide < R) s.ev.push({ e: 'tide' });
  for (const f of s.F) {
    const e = s.F[1 - f.i], I = inp[f.i] || {}, A = f.D.a, Q = f.D.s;
    for (const k of ['stun', 'slow', 'hide', 'inv', 'dcd', 'acd', 'scd', 'dg', 'dash']) f[k] = Math.max(0, f[k] - dt); f.hurt = Math.max(0, f.hurt - dt * 4);
    if (f.poison > 0) { const p = Math.min(f.poison, dt * 3.5); f.poison -= p; f.hp -= p; }
    f.low = strong(s, f); if (f.low) f.hp = Math.min(f.max, f.hp + dt * 0.9);
    const rr = Math.hypot(f.x, f.z); if (rr > s.tide - 0.2 && s.tide < R) { f.hp -= dt * 9; f.wet = true; } else f.wet = false;
    if (s.t > 80) f.hp -= dt * (s.t - 80) * 0.35;
    let mx = I.mx || 0, mz = I.mz || 0, ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; }
    const seen = e.hide <= 0, toE = aim(f, e), dirE = seen ? toE : ml > 0.2 ? Math.atan2(mx, mz) : f.f; const free = f.stun <= 0 && f.dash <= 0;
    if (free) {
      if (I.dodge && f.dcd <= 0 && f.st < 0) { const n = ml > 0.2 ? Math.atan2(mx, mz) : toE + Math.PI; f.dg = 0.24; f.inv = 0.26; f.dcd = 1.5; f.dx = Math.sin(n); f.dz = Math.cos(n); f.at = -1; s.ev.push({ e: 'dodge', x: f.x, z: f.z, i: f.i }); }
      else if (I.sp && f.scd <= 0 && f.st < 0 && f.dg <= 0) { f.st = 0; f.sw = Q.kind === 'dash' ? 0.62 : 0.8; f.sd = false; f.scd = Q.cd; f.at = -1; f.f = dirE; }
      else if (I.atk && f.acd <= 0 && f.at < 0 && f.st < 0 && f.dg <= 0) { f.at = 0; f.aw = Math.min(A.cd, 0.62); f.acd = A.cd; f.hit = false; f.f = dirE; }
    }
    if (f.at >= 0) { f.at += dt / f.aw; if (!f.hit && f.at >= 0.4) { f.hit = true; f.f = dirE; s.ev.push({ e: 'attack', i: f.i, x: f.x, z: f.z, f: f.f, A });
        if (A.kind === 'shot') shoot(s, f, A, f.f); if (A.kind === 'melee' || A.kind === 'cone') hitArc(s, f, e, A, f.f);
        if (A.kind === 'lob') { const d = seen ? Math.min(A.range, Math.hypot(e.x + e.vx * 0.45 - f.x, e.z + e.vz * 0.45 - f.z)) : 6, a = seen ? Math.atan2(e.x + e.vx * 0.45 - f.x, e.z + e.vz * 0.45 - f.z) : f.f; s.P.push({ id: s.pid++, i: f.i, v: A.v, x: f.x, z: f.z, x0: f.x, z0: f.z, tx: f.x + Math.sin(a) * d, tz: f.z + Math.cos(a) * d, u: 0, dur: Math.max(0.45, d / A.v), a, A, y: 1.5, lob: true }); } }
      if (f.at >= 1) f.at = -1; }
    if (f.st >= 0) { f.st += dt / f.sw; const go = Q.kind === 'dash' ? 0.3 : 0.5;
      if (!f.sd && f.st >= go) { f.sd = true; const D = Math.hypot(e.x - f.x, e.z - f.z), dir = seen ? aim(f, e) : dirE; s.ev.push({ e: 'special', i: f.i, x: f.x, z: f.z, f: dir, A: Q });
        if (Q.kind === 'dash') { f.f = dir; f.dash = 0.3; f.dx = Math.sin(dir); f.dz = Math.cos(dir); f.dv = Q.len / 0.3; f.dh = false; f.inv = 0.15; }
        if (Q.kind === 'nova' && D < Q.rad + e.D.r * 0.5) { const k = Q.knock || 3; damage(s, e, Q.dmg, f, { stun: Q.stun, slow: Q.slow, kx: Math.sin(dir) * k, kz: Math.cos(dir) * k }); }
        if (Q.kind === 'shot') { f.f = dir; shoot(s, f, Q, dir); }
        if (Q.kind === 'mine') s.H.push({ k: 'mine', i: f.i, x: f.x - Math.sin(f.f) * 1.3, z: f.z - Math.cos(f.f) * 1.3, t: 14, arm: 0.6, A: Q, id: s.pid++ });
        if (Q.kind === 'pull' && D < Q.rad) damage(s, e, Q.dmg, f, { slow: 0.8, kx: -Math.sin(dir) * Math.min(D - 1.6, 6) * 3.4, kz: -Math.cos(dir) * Math.min(D - 1.6, 6) * 3.4 });
        if (Q.kind === 'ink') { f.hide = Q.hide; s.H.push({ k: 'ink', i: f.i, x: f.x, z: f.z, t: 3.6, A: Q, id: s.pid++ }); } }
      if (f.st >= 1) f.st = -1; }
    // Bewegung
    const ox = f.x, oz = f.z; let sp = f.D.spd * (f.slow > 0 ? 0.55 : 1) * (f.at >= 0 ? 0.62 : 1) * (f.st >= 0 ? 0.25 : 1); if (f.stun > 0) sp = 0;
    if (f.dash > 0) { f.x += f.dx * f.dv * dt; f.z += f.dz * f.dv * dt; if (!f.dh && Math.hypot(e.x - f.x, e.z - f.z) < f.D.r + e.D.r + 0.5) { f.dh = damage(s, e, Q.dmg, f, { kx: f.dx * 6, kz: f.dz * 6 }); f.dh = true; } }
    else if (f.dg > 0) { f.x += f.dx * 13 * dt; f.z += f.dz * 13 * dt; } else { f.x += mx * sp * dt; f.z += mz * sp * dt; }
    f.x += f.kx * dt; f.z += f.kz * dt; f.kx *= 0.9; f.kz *= 0.9;
    if (!f.D.fly && !(f.dash > 0 && f.D.fly)) for (const o of s.obs) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz) || 0.01, m = o.r + f.D.r * 0.8; if (d < m) { f.x = o.x + dx / d * m; f.z = o.z + dz / d * m; } }
    const q = Math.hypot(f.x, f.z), lim = R - f.D.r * 0.7; if (q > lim) { f.x *= lim / q; f.z *= lim / q; }
    f.vx = (f.x - ox) / dt; f.vz = (f.z - oz) / dt; const mvT = Math.min(1, ml * 1.1) * (f.stun > 0 ? 0 : 1); f.mv += (mvT - f.mv) * 0.18;
    const want = f.at >= 0 || f.st >= 0 || f.dash > 0 ? f.f : ml > 0.15 ? Math.atan2(mx, mz) : seen ? toE : f.f; if (f.stun <= 0) f.face = (f.face ?? f.f) + wrap(want - (f.face ?? f.f)) * (f.at >= 0 ? 0.4 : 0.2); if (f.at < 0 && f.st < 0 && f.dash <= 0) f.f = want;
  }
  { const [a, b] = s.F, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, m = (a.D.r + b.D.r) * 0.9; if (d < m && a.dash <= 0 && b.dash <= 0) { const k = (m - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
  for (const p of s.P) { const f = s.F[p.i], e = s.F[1 - p.i], A = p.A;
    if (p.lob) { p.u += dt / p.dur; const u = Math.min(1, p.u); p.x = p.x0 + (p.tx - p.x0) * u; p.z = p.z0 + (p.tz - p.z0) * u; p.y = 1.5 * (1 - u) + Math.sin(u * Math.PI) * 3.2; if (u >= 1) { p.dead = true; s.ev.push({ e: 'boom', x: p.x, z: p.z, fx: A.fx, rad: A.rad }); const d = Math.hypot(e.x - p.x, e.z - p.z); if (d < A.rad + e.D.r * 0.6) damage(s, e, A.dmg, f, { kx: (e.x - p.x) / (d || 1) * 4, kz: (e.z - p.z) / (d || 1) * 4 }); } continue; }
    if (A.home && e.hide <= 0) p.a += Math.max(-A.home * dt, Math.min(A.home * dt, wrap(aim(p, e) - p.a)));
    const l = p.v * dt; p.x += Math.sin(p.a) * l; p.z += Math.cos(p.a) * l; p.left -= l; if (p.left <= 0 || Math.hypot(p.x, p.z) > R + 1) { p.dead = true; s.ev.push({ e: 'fizz', x: p.x, z: p.z, y: p.y, fx: A.fx }); continue; }
    if (Math.hypot(e.x - p.x, e.z - p.z) < e.D.r + 0.32 && !(e.inv > 0)) { const o = { poison: A.poison, kx: Math.sin(p.a) * 2.5, kz: Math.cos(p.a) * 2.5 }; if (A.drag) { const D = Math.max(0, Math.hypot(e.x - f.x, e.z - f.z) - 3); o.kx = -Math.sin(p.a) * D * 5; o.kz = -Math.cos(p.a) * D * 5; o.stun = 0.35; } damage(s, e, A.dmg, f, o); p.dead = true; s.ev.push({ e: 'impact', x: p.x, z: p.z, y: p.y, fx: A.fx }); continue; }
    if (!f.D.fly) for (const o of s.obs) if (Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.12) { p.dead = true; s.ev.push({ e: 'impact', x: p.x, z: p.z, y: p.y, fx: A.fx, wall: true }); break; } }
  s.P = s.P.filter(p => !p.dead);
  for (const h of s.H) { h.t -= dt; const e = s.F[1 - h.i], d = Math.hypot(e.x - h.x, e.z - h.z); if (h.k === 'mine') { h.arm -= dt; if (h.arm <= 0 && d < 1.3 + e.D.r * 0.5) { h.t = 0; s.ev.push({ e: 'boom', x: h.x, z: h.z, fx: 'mine', rad: h.A.rad }); damage(s, e, h.A.dmg, s.F[h.i], { kx: (e.x - h.x) / (d || 1) * 7, kz: (e.z - h.z) / (d || 1) * 7 }); } } else if (d < h.A.rad) { e.slow = Math.max(e.slow, 0.2); e.hp -= dt * h.A.dmg; } }
  s.H = s.H.filter(h => h.t > 0);
  const [a, b] = s.F; if (!s.train && (a.hp <= 0 || b.hp <= 0)) { s.winner = a.hp > b.hp ? 'L' : 'T'; const l = s.F[s.winner === 'L' ? 1 : 0], w = s.F[1 - l.i]; l.hp = 0; w.hp = Math.max(1, w.hp); w.stun = 0; s.ev.push({ e: 'death', i: l.i, x: l.x, z: l.z }); }
  return s.ev;
}

// ---------- Computersteuerung im Kampf ----------
const LV = [{ think: 0.42, dodge: 0.12, atk: 0.55, sp: 0.35, spd: 0.8, lead: 0 }, { think: 0.22, dodge: 0.4, atk: 0.85, sp: 0.75, spd: 0.95, lead: 0.5 }, { think: 0.11, dodge: 0.75, atk: 1, sp: 1, spd: 1, lead: 1 }];
export function brain(s, i, level = 1) {
  const f = s.F[i], e = s.F[1 - i], B = f.brain, L = LV[level], A = f.D.a, Q = f.D.s, dx = e.x - f.x, dz = e.z - f.z, D = Math.hypot(dx, dz) || 0.01, out = B.out ||= {}; out.dodge = false; out.sp = false;
  B.t -= DT; const seen = e.hide <= 0;
  // Ausweichen
  if (f.dcd <= 0) { for (const p of s.P) if (p.i !== i && !p.chk?.[i]) { const px = f.x - p.x, pz = f.z - p.z, d = Math.hypot(px, pz); const near = p.lob ? p.u > 0.55 && Math.hypot(f.x - p.tx, f.z - p.tz) < p.A.rad + 0.7 : d < p.v * 0.24 && Math.abs(wrap(Math.atan2(px, pz) - p.a)) < 0.45; if (near) { (p.chk ||= {})[i] = 1; if (s.rnd() < L.dodge * (p.A.dmg > 9 ? 1 : 0.5)) { out.dodge = true; const sd = B.side; out.mx = Math.cos(p.a) * sd; out.mz = -Math.sin(p.a) * sd; B.t = 0.2; return out; } } }
    if (e.st >= 0 && !e.sd && e.st > 0.2 && !B.sq) { B.sq = true; if (s.rnd() < L.dodge && D < (e.D.s.rad || e.D.s.len || 6) + 1) { out.dodge = true; out.mx = e.D.s.kind === 'nova' ? -dx / D : dz / D * B.side; out.mz = e.D.s.kind === 'nova' ? -dz / D : -dx / D * B.side; B.t = 0.2; return out; } } } if (e.st < 0) B.sq = false;
  if (B.t <= 0) { B.t = L.think * (0.7 + s.rnd() * 0.6); if (s.rnd() < 0.12) B.side *= -1;
    const melee = A.kind === 'melee' || A.kind === 'cone', em = e.D.a.kind === 'melee' || e.D.a.kind === 'cone'; let want = melee ? A.range * 0.72 : em ? Math.min(A.range * 0.8, 6.5) : Math.min(A.range * 0.68, 6.5); if (f.hp < f.max * 0.3 && !melee) want += 1;
    if (melee && f.acd > 0.35 && level > 0) want += 1.2; const c = Math.max(-1, Math.min(1, (D - want) / 1.4)); let mx = dx / D * c, mz = dz / D * c; const t = melee ? 0.35 : 0.8; mx += dz / D * B.side * t * (1 - Math.abs(c) * 0.5); mz += -dx / D * B.side * t * (1 - Math.abs(c) * 0.5);
    if (level > 0 && !strong(s, f)) { let bd = 9, ba = 0; const a0 = Math.atan2(f.z, f.x), r = Math.hypot(f.x, f.z); for (let k = -6; k <= 6; k++) { const a = a0 + k * 0.2; if (litAt(s, Math.cos(a), Math.sin(a)) === (f.side === 'L') && Math.abs(k) < bd) { bd = Math.abs(k); ba = a; } } if (bd < 9) { const w = 0.5 * L.lead + 0.15; mx += (Math.cos(ba) * r - f.x) / (r * 0.4 + 0.5) * w; mz += (Math.sin(ba) * r - f.z) / (r * 0.4 + 0.5) * w; } }
    const r = Math.hypot(f.x, f.z), lim = s.tide - 1.6; if (r > lim) { mx -= f.x / r * (r - lim) * 1.6; mz -= f.z / r * (r - lim) * 1.6; if (r > R - 1.5 && s.rnd() < 0.1) B.side *= -1; }
    for (const h of s.H) if (h.i !== i) { const hx = f.x - h.x, hz = f.z - h.z, d = Math.hypot(hx, hz) || 0.01, q = h.k === 'mine' ? 2.6 : h.A.rad + 0.8; if (d < q) { mx += hx / d * 1.6; mz += hz / d * 1.6; } }
    B.block = false; if (!f.D.fly) for (const o of s.obs) { const ox = o.x - f.x, oz = o.z - f.z, d = Math.hypot(ox, oz), al = (ox * mx + oz * mz) / (d * (Math.hypot(mx, mz) || 1)); if (d < o.r + f.D.r + 1.1 && al > 0.2) { const sd = oz * mx - ox * mz > 0 ? -1 : 1; mx += (-ox / d * 0.7) - oz / d * sd * -1.2; mz += (-oz / d * 0.7) + ox / d * sd * -1.2; } const u = (ox * dx + oz * dz) / (D * D); if (u > 0 && u < 1 && Math.hypot(ox - dx * u, oz - dz * u) < o.r + 0.2) B.block = true; }
    const m = Math.hypot(mx, mz) || 1; out.mx = mx / Math.max(1, m) * L.spd; out.mz = mz / Math.max(1, m) * L.spd;
    const inR = melee ? D < A.range + e.D.r * 0.5 : D < A.range * 0.95; out.atk = seen && inR && (!B.block || A.kind === 'lob' || f.D.fly || melee) && s.rnd() < L.atk;
    if (f.scd <= 0 && s.rnd() < L.sp * 0.5 && seen) { const k = Q.kind; out.sp = k === 'dash' ? D < Q.len * 0.95 && D > 1.5 && !B.block : k === 'nova' ? D < Q.rad * 0.85 : k === 'shot' ? D < 11 && !B.block : k === 'mine' ? D < 6 : k === 'pull' ? D < Q.rad * 0.9 && D > 2.5 : true; } }
  return out;
}
export function autoFight(cfg, lv = [1, 1]) { const s = createFight(cfg); let n = 0; while (!s.winner && n++ < 9000) step(s, [brain(s, 0, lv[0]), brain(s, 1, lv[1])]); const w = s.F[s.winner === 'L' ? 0 : 1]; return { winner: s.winner, hp: w.hp, t: s.t }; }
