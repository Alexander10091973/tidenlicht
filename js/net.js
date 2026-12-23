// Online-Partien von Gerät zu Gerät (WebRTC über PeerJS), ohne eigenen Server.
// Wer den Raum eröffnet, ist Host: Er vergibt die Plätze, rechnet die Echtzeitkämpfe und verteilt Züge an alle.
// Brettzüge laufen auf jedem Gerät durch dieselben Regeln (rules.js), übertragen wird nur die Aktion mit einer Prüfsumme.
import { UNITS } from './data.js';
import { HEX, SIGNALS } from './rules.js';
export const PLAY_URL = 'https://alexander10091973.github.io/tidenlicht/'; // öffentliche Webseite; Einladungen aus der Claude-App führen dorthin
const PREFIX = 'tidenlicht-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const normCode = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const roomURL = (c, watch) => (window.claude ? PLAY_URL : location.origin + location.pathname) + '?raum=' + c + (watch ? '&zuschauen=1' : '');
// Öffnet die Android-App im selben Raum. Ohne installierte App bleibt der Browser auf der Einladung.
export const appURL = (c, watch) => `intent://raum/${c}${watch ? '?zuschauen=1' : ''}#Intent;scheme=tidenlicht;package=io.github.alexander10091973.tidenlicht;S.browser_fallback_url=${encodeURIComponent(roomURL(c, watch))};end`;
const mkCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ABC[b % ABC.length]).join('');
const num = (v, a, b, d = 0) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }, int = (v, a, b, d) => Math.round(num(v, a, b, d)), txt = v => String(v ?? '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 16), side = v => v === 'T' ? 'T' : 'L', foe = s => s === 'L' ? 'T' : 'L';
const err = key => Object.assign(new Error(key), { key });

// Baut den empfangenen Spielstand aus geprüften Einzelwerten neu auf. Nichts Fremdes landet ungeprüft im Spiel.
export function cleanState(o) {
  const n = HEX.length - 1, S = { v: 1, round: int(o.round, 1, 9999, 1), turn: side(o.turn), acts: int(o.acts, 0, 2), riteUsed: !!o.riteUsed, phi: num(o.phi, -1e5, 1e5), gauge: int(o.gauge, -15, 15), en: { L: int(o.en?.L, 0, 10), T: int(o.en?.T, 0, 10) }, sig: {}, nid: int(o.nid, 1, 1e6, 99), winner: o.winner === 'L' || o.winner === 'T' ? o.winner : null, kills: { L: int(o.kills?.L, 0, 999), T: int(o.kills?.T, 0, 999) }, opts: { mode: 'net', host: side(o.opts?.host) } };
  S.units = (Array.isArray(o.units) ? o.units : []).slice(0, 40).filter(u => u && Object.hasOwn(UNITS, u.t)).map(u => ({ id: int(u.id, 1, 1e6), t: u.t, s: UNITS[u.t].side, h: int(u.h, 0, n), hp: num(u.hp, 0, 999), shield: num(u.shield, 0, 99), moved: !!u.moved }));
  for (const i of SIGNALS) S.sig[i] = o.sig?.[i] === 'L' || o.sig?.[i] === 'T' ? o.sig[i] : null;
  S.fx = (Array.isArray(o.fx) ? o.fx : []).slice(0, 60).filter(f => ['flare', 'fog', 'oil', 'whirl'].includes(f?.k)).map(f => ({ k: f.k, h: int(f.h, 0, n), until: int(f.until, 0, 9999) }));
  if (o.fight) { const f = { a: int(o.fight.a, 0, 1e6), d: int(o.fight.d, 0, 1e6), h: int(o.fight.h, 0, n) }; if ([f.a, f.d].every(i => S.units.some(u => u.id === i))) S.fight = f; }
  return S; }
const digest = S => { let h = 5381; const t = JSON.stringify([S.round, S.turn, S.acts, S.gauge, S.en.L, S.en.T, S.phi.toFixed(3), S.units.map(u => [u.id, u.h, u.hp, u.shield, +u.moved]), SIGNALS.map(i => S.sig[i]), S.fx.map(f => [f.k, f.h, f.until])]); for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h; };

// ---------- Kampfbild: kompakt verpackt, 30-mal je Sekunde ----------
const FK = ['x', 'z', 'vx', 'vz', 'face', 'hp', 'mv', 'at', 'aw', 'st', 'sw', 'dg', 'stun', 'slow', 'hide', 'hurt', 'dash', 'poison', 'shield', 'scd', 'dcd'], PK = ['x', 'z', 'y', 'a', 'v', 'tx', 'tz', 'x0', 'z0', 'u', 'dur'], EN = ['attack', 'special', 'hit', 'shield', 'blocked', 'dodge', 'impact', 'fizz', 'boom', 'tide', 'death'];
const q = v => Math.round((v || 0) * 1000) / 1000;
export function pack(s, ev) { return { k: 'f', t: q(s.t), p: q(s.phi), d: s.tide === 11 ? 11 : q(s.tide), w: s.winner, F: s.F.map(f => [...FK.map(k => q(f[k])), (f.low ? 1 : 0) + (f.wet ? 2 : 0) + (f.sd ? 4 : 0)]), P: s.P.map(p => [p.id, p.i, p.A === s.F[p.i].D.s ? 1 : 0, p.lob ? 1 : 0, ...PK.map(k => q(p[k]))]), H: s.H.map(h => [h.id, h.k === 'mine' ? 1 : 0, h.i, q(h.x), q(h.z)]), E: ev.map(e => { const { A, ...o } = e; for (const k in o) if (typeof o[k] === 'number') o[k] = q(o[k]); if (A) o.A = A === s.F[e.i].D.s ? 1 : 0; return o; }) }; }
export function unpack(m, s) { // s: örtlicher Kampf, liefert die Werte der Figuren
  const n = v => num(v, -1e4, 1e4), D = (i, sp) => s.F[i ? 1 : 0].D[sp ? 's' : 'a'];
  return { t: n(m.t), phi: n(m.p), tide: num(m.d, 0, 11, 11), winner: m.w === 'L' || m.w === 'T' ? m.w : null, F: [0, 1].map(i => { const a = m.F?.[i] || [], o = {}; FK.forEach((k, j) => o[k] = n(a[j])); const b = a[FK.length] | 0; o.low = !!(b & 1); o.wet = !!(b & 2); o.sd = !!(b & 4); return o; }),
    P: (m.P || []).slice(0, 80).map(a => { const p = { id: int(a[0], 0, 1e7), i: a[1] ? 1 : 0, A: D(a[1], a[2]), lob: !!a[3] }; PK.forEach((k, j) => p[k] = n(a[4 + j])); return p; }).filter(p => p.A.fx),
    H: (m.H || []).slice(0, 30).map(a => ({ id: int(a[0], 0, 1e7), k: a[1] ? 'mine' : 'ink', i: a[2] ? 1 : 0, x: n(a[3]), z: n(a[4]) })),
    E: (m.E || []).slice(0, 60).filter(e => EN.includes(e?.e)).map(e => ({ e: e.e, i: e.i ? 1 : 0, x: n(e.x), z: n(e.z), y: num(e.y, 0, 9, 1), f: n(e.f), d: n(e.d), rad: num(e.rad, 0, 12, 1), big: !!e.big, wall: !!e.wall, fx: typeof e.fx === 'string' ? e.fx.slice(0, 12) : 'light', A: e.A === undefined ? undefined : D(e.i, e.A) })) }; }

let lib; const loadLib = () => lib ||= new Promise((r, j) => { if (window.Peer) return r(); const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = r; s.onerror = () => { lib = null; j(err('eNet')); }; document.head.append(s); });
const myId = (() => { try { return sessionStorage.tideId ||= mkCode() + mkCode(); } catch { return mkCode() + mkCode(); } })();
const options = () => window.TIDE_PEER || {}; // Tests können einen eigenen Vermittlungsserver setzen

export class Net {
  constructor(hooks, name) { this.h = hooks; this.name = txt(name); this.role = 'pending'; this.side = null; this.foe = ''; this.names = { L: '', T: '' }; this.specs = new Set(); this.box = []; this.waiter = null; this.ready = new Set(); this.res = new Map(); this.offs = new Set(); this.sync = 0; this.timer = setInterval(() => this.beat(), 3000); }
  nameOf(s) { return this.names[s]; }
  // ----- Verbindungsaufbau -----
  async peer(id) { await loadLib(); if (!window.RTCPeerConnection) throw err('eRtc'); const p = this.p = id ? new window.Peer(id, { debug: 0, ...options() }) : new window.Peer({ debug: 0, ...options() });
    await new Promise((r, j) => { const t = setTimeout(() => j(err('eNet')), 15000); p.once('open', () => { clearTimeout(t); r(); }); p.once('error', e => { clearTimeout(t); j(Object.assign(err(e.type === 'browser-incompatible' ? 'eRtc' : 'eNet'), { type: e.type })); }); });
    p.on('disconnected', () => setTimeout(() => this.wake(), 1500)); return p; }
  wake() { if (!this.dead && this.p && this.p.disconnected && !this.p.destroyed) try { this.p.reconnect(); } catch { } }
  async host(mySide) {
    for (let n = 0; ; n++) { this.code = mkCode(); try { await this.peer(PREFIX + this.code); break; } catch (e) { this.p?.destroy(); if (e.type !== 'unavailable-id' || n > 3) throw e; } }
    this.role = 'host'; this.hostSide = side(mySide); this.p.on('error', () => { }); this.p.on('connection', c => this.greet(c)); }
  greet(c) { // Host: neue Verbindung wartet auf ihre Vorstellung
    c.on('data', m => { if (this.dead || !m || typeof m !== 'object') return; c.seen = Date.now(); if (!c.role) { if (m.k !== 'hello') return; c.name = txt(m.name) || '?'; c.uid = String(m.id).slice(0, 20); const g = this.guest;
          if (!m.watch && (!g || !g.open || g.uid === c.uid)) { this.guest = c; c.role = 'guest'; this.foe = c.name; if (g && g !== c) { g.role = 'old'; g.close(); } } else { c.role = 'spec'; this.specs.add(c); }
          this.put(c, { k: 'hi', role: c.role, full: !m.watch && c.role === 'spec', host: this.name, code: this.code });
          if (c.role === 'guest') this.h.start(null, this); else { const S = this.h.state(); if (S?.opts.mode === 'net') this.put(c, this.wrap(S)); this.h.specs(this.specs.size); } return; }
        if (c === this.guest) this.recv(m); });
    const bye = () => { this.specs.delete(c); if (c === this.guest && !this.dead) { this.guest = null; this.h.gone(this); } }; c.on('close', bye); c.on('error', bye); c.bye = bye; c.seen = Date.now(); }
  join(code, watch, onSearch) { this.code = code; return new Promise(async (ok, no) => { let p; try { p = await this.peer(); } catch (e) { return no(e); } const t0 = Date.now(); let found = false, tm;
      const end = e => { clearTimeout(tm); no(e); };
      const go = () => { if (this.dead) return; const c = this.c = p.connect(PREFIX + code, { reliable: true, serialization: 'json' }); clearTimeout(tm); tm = setTimeout(() => { if (this.role !== 'pending') return; if (Date.now() - t0 > 45000) return end(err('eIce')); c.close(); go(); }, 14000);
        c.on('open', () => { found = true; c.seen = Date.now(); this.put(c, { k: 'hello', name: this.name, id: myId, watch }); });
        c.on('data', m => { if (this.dead || c !== this.c || !m || typeof m !== 'object') return; c.seen = Date.now(); if (m.k === 'hi') { clearTimeout(tm); this.role = m.role === 'guest' ? 'guest' : 'spec'; this.foe = txt(m.host); if (m.full) this.h.full(); return ok(); } this.recv(m); });
        const bye = () => { if (c === this.c && this.role !== 'pending' && !this.dead) this.h.lost(this); }; c.on('close', bye); c.on('error', bye); c.bye = bye; };
      p.on('error', e => { if (this.dead || this.role !== 'pending') return; if (e.type === 'peer-unavailable') { if (Date.now() - t0 > 60000) return end(err('eRoom')); onSearch?.(); clearTimeout(tm); tm = setTimeout(go, 3000); } else if (!found && !p.open) end(err('eNet')); }); go(); }); }
  // ----- Senden und Empfangen -----
  put(c, m) { try { if (c?.open) c.send(m); } catch { } }
  send(m) { if (this.role === 'host') { if (m.k === 'start') { m = this.wrap(m.S); } this.put(this.guest, m); this.specs.forEach(c => this.put(c, m)); } else this.put(this.c, m); }
  wrap(S) { this.seat(S); return { k: 'start', S: JSON.parse(JSON.stringify(S)), n: this.names }; }
  seat(S) { const h = S.opts.host; if (this.role === 'host') { this.side = h; this.hostSide = h; this.names = { [h]: this.name, [foe(h)]: this.foe }; } else this.side = this.role === 'guest' ? foe(h) : null; }
  reset() { this.box = []; this.waiter?.(null); this.waiter = null; this.ready.clear(); this.res.clear(); this.offs.clear(); this.A = null; }
  beat() { const now = Date.now(), old = c => c && c.seen && now - c.seen > (this.offs.size ? 150000 : 25000); this.send({ k: 'hb' }); if (this.role === 'host') { if (old(this.guest)) { const c = this.guest; c.close(); c.bye(); } this.specs.forEach(c => old(c) && (c.close(), c.bye())); } else if (this.role !== 'pending' && old(this.c)) this.c.bye(); }
  recv(m) {
    if (m.k === 'start' && this.role !== 'host') { const S = cleanState(m.S || {}); this.reset(); this.seat(S); this.names = { L: txt(m.n?.L), T: txt(m.n?.T) }; return this.h.start(S, this); }
    if (m.k === 'act') { const a = { a: m.a, u: int(m.u, 0, 1e6), h: int(m.h, 0, 99), h2: m.h2 === undefined ? undefined : int(m.h2, 0, 99), id: String(m.id), c: m.c }; if (this.waiter) { const w = this.waiter; this.waiter = null; w(a); } else if (this.box.length < 50) this.box.push(a); return; }
    if (m.k === 'in' && this.role === 'host') { this.inp = { mx: num(m.x, -1, 1), mz: num(m.z, -1, 1), atk: !!m.a, sp: !!m.s, dodge: !!m.d }; return; }
    if (m.k === 'ready' && this.role === 'host') { this.ready.add(String(m.f)); return this.poke?.(); }
    if (m.k === 'go') { this.ready.add(String(m.f)); return this.poke?.(); }
    if (m.k === 'res') { this.res.set(String(m.f), { w: side(m.w), hp: num(m.hp, 1, 999, 1) }); return this.poke?.(); }
    if (m.k === 'f') return this.h.frame(m, this);
    if (m.k === 'off') { m.v ? this.offs.add('foe') : this.offs.delete('foe'); if (this.role === 'host') this.specs.forEach(c => this.put(c, m)); return this.h.hold(this.offs.size > 0, this.foe, this); }
    if (m.k === 'resync' && this.role === 'host') this.resync(); }
  // ----- Brett -----
  next() { return this.box.length ? Promise.resolve(this.box.shift()) : new Promise(r => this.waiter = r); }
  act(a) { this.send({ k: 'act', ...a, c: digest(this.h.state()) }); }
  same(a, S) { return a.c === digest(S); }
  relay(a) { if (this.role === 'host') this.specs.forEach(c => this.put(c, { k: 'act', ...a })); }
  resync() { if (++this.sync > 20) return this.role === 'host' ? this.guest?.close() : this.h.lost(this); this.role === 'host' ? this.begin(this.h.state()) : this.role === 'guest' ? this.send({ k: 'resync' }) : this.h.lost(this); }
  begin(S) { this.reset(); this.h.start(S, this); }
  newGame(hostSide) { this.hostSide = side(hostSide); this.reset(); this.h.start(null, this); }
  // ----- Arena -----
  key() { const S = this.h.state(), f = S?.fight; return f ? `${S.round}/${S.turn}/${f.a}/${f.h}` : ''; }
  until(test) { return new Promise(r => { const t = () => { if (this.dead) { clearInterval(iv); return r(false); } if (test()) { clearInterval(iv); r(true); } }, iv = setInterval(t, 100); this.poke = t; t(); }); }
  async arenaReady(A) { const f = this.key(); this.A = A; this.inp = {}; if (this.role === 'spec') return true; let shown = false; const t = setTimeout(() => { shown = true; this.h.wait(this.foe); }, 1500);
    if (this.role === 'guest') this.put(this.c, { k: 'ready', f }); const ok = await this.until(() => this.ready.has(f) || this.h.arena() !== A); clearTimeout(t); if (!ok || this.h.arena() !== A) return false;
    if (this.role === 'host') { this.send({ k: 'go', f }); let ev = [], last = 0; const me = this.side === 'L' ? 0 : 1; A.onStep = e => { for (const x of e) ev.push({ ...x }); }; A.remoteInput = () => this.inp; A.guest = 1 - me; A.onFrame = now => { if (now - last < 1 / 32 && !A.sim.winner) return; if (A.sent) return; last = now; this.send(pack(A.sim, ev)); if (A.sim.winner) A.sent = true; ev = []; }; }
    return true; }
  async fightResult(w, hp) { const f = this.key(); if (this.role === 'host') { this.send({ k: 'res', f, w, hp: q(hp) }); return q(hp); } const A = this.h.arena(); if (!await this.until(() => this.res.has(f) || this.h.arena() !== A)) return hp; return this.res.get(f)?.hp ?? hp; }
  input(o) { if (this.role !== 'guest') return; const m = { k: 'in', x: q(o.mx), z: q(o.mz), a: +!!o.atk, s: +!!o.sp, d: +!!o.dodge }, t = JSON.stringify(m), now = performance.now(), press = m.a + m.s * 2 + m.d * 4; if (t === this.li && now - this.lt < 250 || press === this.lp && now - this.lt < 33) return; this.li = t; this.lt = now; this.lp = press; this.send(m); }
  away(on) { if (this.role === 'pending' || this.role === 'spec') return; on ? this.offs.add('me') : this.offs.delete('me'); this.send({ k: 'off', v: on ? 1 : 0 }); const A = this.h.arena(); if (A) A.hold = this.offs.size > 0; }
  close() { if (this.dead) return; this.dead = true; clearInterval(this.timer); this.waiter?.(null); this.poke?.(); const p = this.p; [this.guest, this.c, ...this.specs].forEach(c => { try { c?.close(); } catch { } }); setTimeout(() => { try { p?.destroy(); } catch { } }, 300); }
}
