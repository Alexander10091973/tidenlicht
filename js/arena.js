// Darstellung eines Kampfes: Szene, Kamera, Effekte. Die Regeln stehen in combat.js.
import { THREE, beam, standardLights } from './kit.js';
import { buildArena } from './env.js';
import { figures } from './figures.js';
import { createFight, step, brain, DT } from './combat.js';
import { Fx, Shots, COL } from './fx.js';
import { audio } from './audio.js';
import { unpack } from './net.js';
const SC = 1.15;
export class Arena {
  constructor({ a, d, figA, figD, light, kind, seed, az, env, human, level, duo, own = -1, remote = false }) {
    this.own = own; this.remote = remote; // own: eigene Figur (-1 keine), remote: der Host rechnet, hier wird nur gezeigt
    this.human = human; this.level = level; this.az = az; this.duo = duo;
    const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color(0x06262b); sc.environment = env; sc.environmentIntensity = 0.8; standardLights(sc, 14);
    this.env = buildArena({ seed, kind }); sc.add(this.env.group);
    this.sim = createFight({ a, d, light, obstacles: this.env.obstacles }); this.figs = this.sim.F[0].t === a.t ? [figA, figD] : [figD, figA];
    this.fx = new Fx(sc); this.shots = new Shots(sc); this.acc = 0; this.time = 0; this.slow = 1; this.stop = 0; this.end = -1; this.fzx = 0; this.cam = null; this.go = false; this.dead = [-1, -1]; this.step = [0, 0];
    this.sim.F.forEach((f, i) => { const g = this.figs[i]; g.root.visible = true; g.root.scale.setScalar(SC); g.root.position.set(f.x, 0, f.z); g.root.rotation.set(0, f.f, 0); sc.add(g.root); });
    const mk = (r0, r1, c, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.renderOrder = 3; sc.add(m); return m; };
    this.marks = [mk(0.86, 1, 0xffd27a, 0.95), mk(0.86, 1, 0xff4fc0, 0.95)]; this.warn = [mk(0.9, 1, 0xff5a4a, 0.9), mk(0.9, 1, 0xff5a4a, 0.9)]; this.warnF = [mk(0, 1, 0xff5a4a, 0.2), mk(0, 1, 0xff5a4a, 0.2)]; [...this.warn, ...this.warnF].forEach(m => m.visible = false);
  }
  events(ev) {
    const { fx, sim } = this, S = (n, x, o) => audio.sfx(n, { pan: Math.max(-1, Math.min(1, (x || 0) / 11)), ...o });
    for (const e of ev) { const f = sim.F[e.i];
      if (e.e === 'attack') { S(e.A.snd, e.x); const sx = e.x + Math.sin(e.f) * 0.9, sz = e.z + Math.cos(e.f) * 0.9; if (e.A.kind === 'cone') fx.cone(sx, 0.9, sz, e.f, e.A.arc * 0.6, e.A.range * 0.95, 0xff8a2a, 20, 0.9); else if (e.A.kind === 'melee') { for (let k = -5; k <= 5; k++) { const a = e.f + k / 5 * e.A.arc * 0.8; fx.glow.emit(e.x + Math.sin(a) * e.A.range * 0.8, 1, e.z + Math.cos(a) * e.A.range * 0.8, Math.sin(a) * 2, 0, Math.cos(a) * 2, f.side === 'L' ? 0xffd9a0 : 0xa8fff0, 0.7, 0.22 + k * 0.012, { drag: 3 }); } } else fx.burst(sx, 1.1, sz, COL[e.A.fx], 6, 3, 0.5, { life: 0.25 }); }
      if (e.e === 'special') { S(e.A.snd, e.x, { vol: 1 }); const c = COL[e.A.fx] || 0xffffff, k = e.A.kind; if (k === 'nova') { fx.ring(e.x, e.z, 0.5, e.A.rad, c, 0.55, { w: 0.35, f: 0.25 }); fx.ring(e.x, e.z, 0.3, e.A.rad * 0.75, 0xffffff, 0.4); fx.burst(e.x, e.A.fx === 'ground' ? 0.2 : 1.6, e.z, c, 26, e.A.rad * 2, 0.7, { life: 0.6 }); if (e.A.fx === 'ground') { fx.puff(e.x, 0.2, e.z, 0xb8b49a, 16, 6, 1.6); fx.shake = 0.55; } else fx.shake = 0.25; }
        if (k === 'dash') { fx.ring(e.x, e.z, 0.4, 2, c, 0.35); fx.puff(e.x, 0.2, e.z, 0xcfe0dd, 6, 2.5, 1); } if (k === 'pull') { for (let q = 0; q < 34; q++) { const a = q * 0.62, r = 2 + (q % 8); fx.glow.emit(e.x + Math.cos(a) * r, 0.4, e.z + Math.sin(a) * r, -Math.cos(a + 0.7) * r * 2, 0.4, -Math.sin(a + 0.7) * r * 2, c, 0.65, 0.6, { drag: 0.6 }); } fx.ring(e.x, e.z, e.A.rad, 0.8, c, 0.6, { w: 0.3 }); }
        if (k === 'ink') { fx.puff(e.x, 0.8, e.z, COL.ink, 34, 4, 2.6, { life: 2.6, a: 0.8, grow: 0.6, drag: 2 }); } if (k === 'shot') { fx.burst(e.x + Math.sin(e.f), 1.2, e.z + Math.cos(e.f), c, 14, 6, 0.6); fx.shake = 0.3; } if (k === 'mine') fx.puff(e.x - Math.sin(e.f) * 1.3, 0.5, e.z - Math.cos(e.f) * 1.3, 0xffffff, 8, 1.5, 0.9); }
      if (e.e === 'hit') { S(e.big ? 'hit' : 'hurt', e.x); this.figs[e.i].uFlash.value = 0.7; const c = f.side === 'L' ? 0xffc27a : 0xff6fd0; fx.burst(e.x, 1.2, e.z, c, e.big ? 18 : 9, e.big ? 7 : 4.5, 0.55); fx.shake = Math.max(fx.shake, e.big ? 0.45 : 0.15); this.stop = e.big ? 0.06 : 0.02; this.onHit?.(e.i, e.d); }
      if (e.e === 'shield') { S('blocked', e.x); fx.ring(e.x, e.z, 0.8, 1.6, 0xbfe8ff, 0.3); } if (e.e === 'blocked') S('blocked', e.x); if (e.e === 'dodge') { S('dash', e.x, { vol: 0.5 }); fx.puff(e.x, 0.15, e.z, 0xcfe0dd, 6, 2, 0.9); }
      if (e.e === 'impact' || e.e === 'fizz') { if (e.e === 'impact' && e.wall) S('blocked', e.x, { vol: 0.5 }); fx.burst(e.x, e.y, e.z, COL[e.fx], e.e === 'fizz' ? 4 : 9, 3.5, 0.45, { life: 0.35 }); }
      if (e.e === 'boom') { S(e.fx === 'mine' ? 'explode' : 'slam', e.x, { vol: 0.8 }); fx.ring(e.x, e.z, 0.3, e.rad, COL[e.fx], 0.4, { f: 0.3 }); fx.burst(e.x, 0.3, e.z, COL[e.fx], 18, 6, 0.6); fx.puff(e.x, 0.3, e.z, 0xd8dcd0, 10, 3, 1.4); fx.shake = Math.max(fx.shake, 0.4); }
      if (e.e === 'tide') { S('tideWarn', 0); this.onTide?.(); }
      if (e.e === 'death') { S('death', e.x); this.end = 0; this.slow = 0.25; fx.shake = 0.7; fx.ring(e.x, e.z, 0.4, 5, f.side === 'L' ? 0xffc46b : 0x5dfbe0, 0.9, { f: 0.3 }); fx.burst(e.x, 1, e.z, f.side === 'L' ? 0xffc46b : 0x5dfbe0, 50, 8, 0.8, { life: 1.2, g: 2 }); this.onEnd?.(sim.winner); }
    }
  }
  // Online beim Gast: Kampfbild vom Host übernehmen. Die eigene Figur läuft sofort mit, alles andere wird sanft nachgeführt.
  apply(m) { const n = this.snap = unpack(m, this.sim), s = this.sim, own = new Map(s.P.map(p => [p.id, p])); s.t = n.t; s.tide = n.tide; s.phi += Math.atan2(Math.sin(n.phi - s.phi), Math.cos(n.phi - s.phi)); s.H = n.H;
    n.F.forEach((o, i) => { const f = s.F[i], { x, z, face, ...r } = o; f.first ??= (f.x = x, f.z = z, true); Object.assign(f, r); f.tx = x; f.tz = z; f.tf = face; });
    s.P = n.P.map(p => { const e = own.get(p.id); if (e && !p.lob) { p.x += (e.x - p.x) * 0.5; p.z += (e.z - p.z) * 0.5; } return p; }); if (n.winner) s.winner = n.winner; this.events(n.E); }
  follow(dt, inputs) { const s = this.sim; if (!this.snap || this.hold) return; s.phi += s.winner ? 0 : dt * (this.dirS ||= 0);
    s.F.forEach((f, i) => { f.tx += f.vx * dt * (f.dash > 0 ? 0 : 1); f.tz += f.vz * dt * (f.dash > 0 ? 0 : 1); if (f.at >= 0) f.at = Math.min(0.999, f.at + dt / (f.aw || 0.5)); if (f.st >= 0) f.st = Math.min(0.999, f.st + dt / (f.sw || 0.8)); for (const k of ['scd', 'dcd', 'stun', 'hide', 'poison']) f[k] = Math.max(0, f[k] - dt); f.hurt = Math.max(0, f.hurt - dt * 4);
      let k = 14; if (i === this.own && this.go && !s.winner && f.stun <= 0 && f.dash <= 0 && f.dg <= 0) { const I = inputs[i], v = f.D.spd * (f.slow > 0 ? 0.55 : 1) * (f.at >= 0 ? 0.62 : 1) * (f.st >= 0 ? 0.25 : 1); f.x += (I.mx || 0) * v * dt; f.z += (I.mz || 0) * v * dt; k = Math.hypot(f.tx - f.x, f.tz - f.z) > 2 ? 14 : 5; if (!f.D.fly) for (const o of s.obs) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz) || 0.01, m = o.r + f.D.r * 0.8; if (d < m) { f.x = o.x + dx / d * m; f.z = o.z + dz / d * m; } } }
      const e = 1 - Math.exp(-dt * k); f.x += (f.tx - f.x) * e; f.z += (f.tz - f.z) * e; f.face ??= f.tf; f.face += Math.atan2(Math.sin(f.tf - f.face), Math.cos(f.tf - f.face)) * (1 - Math.exp(-dt * 16)); });
    for (const p of s.P) if (p.lob) { p.u = Math.min(1, p.u + dt / (p.dur || 1)); p.x = p.x0 + (p.tx - p.x0) * p.u; p.z = p.z0 + (p.tz - p.z0) * p.u; p.y = 1.5 * (1 - p.u) + Math.sin(p.u * Math.PI) * 3.2; } else { p.x += Math.sin(p.a) * p.v * dt; p.z += Math.cos(p.a) * p.v * dt; } }
  update(dt, inputs, w, h) {
    const s = this.sim, fx = this.fx; this.time += dt;
    if (this.stop > 0) this.stop -= dt; else if (this.remote) this.follow(dt, inputs); else if (this.go && !this.hold) { this.acc += Math.min(dt, 0.05) * this.slow; while (this.acc >= DT) { this.acc -= DT; const I = [0, 1].map(i => this.guest === i ? this.remoteInput() : this.human[i] ? inputs[i] : this.train ? {} : brain(s, i, this.level)); const hp = this.train && s.F.map(f => f.hp), ev = step(s, I); this.onStep?.(ev); if (hp) { s.F.forEach((f, i) => { f.hp = hp[i]; f.poison = 0; }); s.t = 0; ev.forEach(this.train); } this.events(ev); } }
    if (this.end >= 0) { this.end += dt; this.slow = Math.min(1, 0.25 + this.end * 0.5); }
    beam.uPhi.value = s.phi; beam.uTh.value = s.th; beam.uC.value.set(0, 0);
    s.F.forEach((f, i) => { const g = this.figs[i], r = g.root, alive = f.hp > 0; if (!alive) this.dead[i] = Math.min(1, Math.max(0, this.dead[i]) + dt * 0.9);
      r.position.set(f.x, f.stun > 0 ? Math.abs(Math.sin(this.time * 30)) * 0.04 : 0, f.z); r.rotation.y = f.face ?? f.f; r.rotation.x = f.dg > 0 ? 0.35 : 0;
      const st = this.st ||= [{}, {}]; Object.assign(st[i], { t: this.time + i * 3, dt, move: f.mv, attack: f.at, special: f.st, hurt: f.hurt, death: this.dead[i] }); figures[f.t].animate(g, st[i]); g.uFlash.value = Math.max(0, g.uFlash.value - dt * 5);
      const vis = f.hide <= 0 || i === this.own; r.visible = vis || Math.sin(this.time * 24) > 0.7; const m = this.marks[i]; m.visible = vis && alive; m.position.x = f.x; m.position.z = f.z; m.scale.setScalar(f.D.r * 1.25 + (f.low ? 0.12 * Math.sin(this.time * 7) : 0)); m.material.opacity = f.low ? 1 : 0.5;
      const Q = f.D.s, go = Q.kind === 'dash' ? 0.3 : 0.5, wn = alive && f.st >= 0 && !f.sd && Q.kind === 'nova'; this.warn[i].visible = this.warnF[i].visible = wn; if (wn) { for (const q of [this.warn[i], this.warnF[i]]) { q.position.x = f.x; q.position.z = f.z; } this.warn[i].scale.setScalar(Q.rad); this.warnF[i].scale.setScalar(Q.rad * f.st / go); }
      if (this.go && !s.winner) { if (f.mv > 0.5 && (this.step[i] -= dt) < 0) { this.step[i] = 0.28; fx.puff(f.x, 0.08, f.z, f.wet ? 0xdff6f5 : 0xa8b5a8, f.wet ? 5 : 2, 1.2, 0.6, { a: 0.3 }); }
        if (f.dash > 0) fx.burst(f.x, 0.8, f.z, COL[Q.fx], 3, 2, 0.8, { life: 0.4, g: 1 }); if (f.poison > 0 && Math.random() < 0.3) fx.burst(f.x, 1.4, f.z, COL.venom, 1, 1, 0.4, { g: -1 }); if (f.stun > 0 && Math.random() < 0.4) fx.burst(f.x, 2, f.z, 0xfff3b0, 1, 1.5, 0.4, { g: -0.5 }); if (f.shield > 0 && Math.random() < 0.15) fx.ring(f.x, f.z, 1, 1.25, 0xbfe8ff, 0.4, { a: 0.5 }); } });
    for (const p of s.P) { const m = this.shots.get(p.id, p.A.fx); m.position.set(p.x, p.y, p.z); m.rotation.set(p.lob ? this.time * 9 : 0, p.a, p.A.fx === 'spark' ? this.time * 20 : 0); if (p.A.fx !== 'rock' && p.A.fx !== 'feather' && Math.random() < 0.6) fx.glow.emit(p.x, p.y, p.z, 0, 0, 0, COL[p.A.fx], 0.42, 0.28); if (p.lob) { const t = p.id; if (!(this.lz ||= {})[t]) { this.lz[t] = 1; fx.ring(p.tx, p.tz, p.A.rad, p.A.rad * 0.9, 0xff5a4a, p.dur, { w: 0.2, f: 0.25 }); } } }
    for (const q of s.H) if (q.k === 'mine') { const m = this.shots.get(q.id, 'mine'); m.position.set(q.x, 0, q.z); m.rotation.set(0, this.time, 0); if (Math.random() < 0.06) fx.puff(q.x, 0.5, q.z, 0xffffff, 1, 0.4, 0.5, { a: 0.3 }); } else if (Math.random() < 0.5) fx.puff(q.x + (Math.random() - 0.5) * 4.5, 0.6, q.z + (Math.random() - 0.5) * 4.5, COL.ink, 1, 0.6, 2.4, { a: 0.7 });
    this.shots.sweep(); this.onFrame?.(this.time); this.env.update(this.time, dt, { tide: s.tide });
  }
  camera(c, w, h, dt) {
    const [a, b] = this.sim.F, asp = w / h, por = asp < 1; let mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; const ca = Math.cos(this.az), sa = Math.sin(this.az), dx = b.x - a.x, dz = b.z - a.z, sw = Math.abs(dx * ca - dz * sa) + 4.6, sh = Math.abs(dx * sa + dz * ca) * 0.8 + (this.duo ? 7 : 4.8); // Ausdehnung auf dem Schirm
    c.fov = por ? 34 : 28; const t = Math.tan(c.fov * Math.PI / 360); let D = Math.max(sw / (2 * t * asp), sh / (2 * t) * (por ? 1.5 : 1.3), por ? (this.duo ? 23 : 19) : this.duo ? 20 : 15); if (this.end > 0) { const w_ = this.sim.F[this.sim.winner === 'L' ? 0 : 1]; mx += (w_.x - mx) * Math.min(1, this.end); mz += (w_.z - mz) * Math.min(1, this.end); D *= 1 - 0.25 * Math.min(1, this.end); }
    const k = this.cam ? 1 - Math.exp(-dt * 5) : 1, C = this.cam ||= { x: mx, z: mz, D: D * 1.5 }; C.x += (mx - C.x) * k; C.z += (mz - C.z) * k; C.D += (D - C.D) * k * (this.go ? 1 : 0.4);
    const el = 0.86, q = this.fx.shake ** 2 * 0.9, r = () => (Math.random() - 0.5) * q; const off = por && !this.duo ? C.D * 0.045 : 0, X = C.x + sa * off, Z = C.z + ca * off;
    c.position.set(X + sa * Math.cos(el) * C.D + r(), Math.sin(el) * C.D + r(), Z + ca * Math.cos(el) * C.D + r()); c.lookAt(X, 0.6, Z);
  }
  dispose() { this.figs.forEach((g, i) => { this.scene.remove(g.root); g.root.rotation.set(0, 0, 0); g.uFlash.value = 0; g.root.visible = true; }); this.env.dispose(); this.scene.traverse(o => { if (o.isPoints || o.isMesh && o.material?.isShaderMaterial || o.geometry?.type === 'RingGeometry') { o.geometry.dispose(); o.material.dispose(); } if (o.isDirectionalLight) o.shadow.map?.dispose(); }); }
}
