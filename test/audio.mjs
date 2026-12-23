// node test/audio.mjs [outDir]   renders all music and effects offline in Chromium and checks them; with outDir also writes WAV files
import http from 'http'; import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright-core';
const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), outDir = process.argv[2];
const src = fs.readFileSync(path.join(dir, 'js/audio.js'));
const sv = http.createServer((q, r) => { const js = q.url === '/js/audio.js'; r.writeHead(200, { 'content-type': js ? 'text/javascript' : 'text/html' }); r.end(js ? src : '<!doctype html><title>audio</title>'); }).listen(0, '127.0.0.1');
await new Promise(r => sv.on('listening', r));
const args = ['--autoplay-policy=no-user-gesture-required'];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args }).catch(() => chromium.launch({ executablePath: '/usr/bin/google-chrome', args }));
const p = await b.newPage(); let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log('  FAIL', msg); } };
p.on('pageerror', e => check(false, 'page error ' + e.message));
await p.goto(`http://127.0.0.1:${sv.address().port}/`);
await p.evaluate(async () => {
  const M = window.M = await import('/js/audio.js'), R = 44100;
  // render in slices: the scheduler runs exactly as in the game, just on the offline clock
  window.render = async (sec, setup, onSlice) => {
    const c = new OfflineAudioContext(2, sec * R, R), a = M.createAudio({ context: c });
    a.setVolumes({ music: 1, sfx: 1 }); a.init(); setup(a);
    for (let t = 0.1; t < sec; t += 0.1) c.suspend(t).then(() => { a.debug.pump(); onSlice?.(a, t); c.resume(); });
    const buf = await c.startRendering(); return [buf.getChannelData(0), buf.getChannelData(1)];
  };
  window.stats = ([l, r], from = 0, to = l.length) => {
    let peak = 0, sum = 0, nan = 0, jump = 0, dc = 0;
    for (let i = from; i < to; i++) { const x = l[i], y = r[i]; if (!(isFinite(x) && isFinite(y))) nan++; peak = Math.max(peak, Math.abs(x), Math.abs(y)); sum += (x * x + y * y) / 2; dc += x; if (i > from) jump = Math.max(jump, Math.abs(x - l[i - 1])); }
    return { peak, rms: 10 * Math.log10(sum / (to - from) + 1e-12), nan, jump, dc: dc / (to - from) };
  };
  window.wav = ([l, r]) => { const v = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { v[2 * i] = l[i] * 32767; v[2 * i + 1] = r[i] * 32767; } let s = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
});
const save = (name, b64) => { if (!outDir) return; fs.mkdirSync(outDir, { recursive: true }); const d = Buffer.from(b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(path.join(outDir, name + '.wav'), Buffer.concat([h, d])); };

const loud = {};
for (const name of await p.evaluate(() => M.TRACK_NAMES)) {
  const r = await p.evaluate(async ({ name, wantWav }) => {
    const tr = M.getTrack(name), R = 44100, end = tr.len * tr.unit, sec = end + 6;
    const pcm = await render(sec, a => { a.intensity(0.8); a.setMusic(name); });
    const st = stats(pcm), win = R * 0.4 | 0; let gap = 0, run = 0;
    for (let i = R * 0.2 | 0; i + win < pcm[0].length; i += win / 4 | 0) { if (stats(pcm, i, i + win).rms < -48) { run += 0.1; gap = Math.max(gap, run); } else run = 0; }
    const at = (0.06 + end) * R | 0, loop = stats(pcm, at - 2205, at + 2205);
    // theory: pitched notes in the scale; long melody notes on a beat must not rub a semitone against the chord
    const major = name === 'win', scale = new Set(major ? [2, 4, 6, 7, 9, 11, 1] : [2, 4, 5, 7, 9, 10, 11, 0, 1]);
    const drums = new Set(['kick', 'snare', 'hat', 'brush', 'stomp', 'crash', 'surf', 'tom']), off = [], rub = [];
    let mel = 0, onChord = 0, lo = 999, hi = 0;
    const roots = {};
    for (const e of tr.ev) if (e.k === 'pad' || e.k === 'reed') (roots[e.u / tr.barLen | 0] ||= new Set()).add(e.m % 12);
    for (const e of tr.ev) {
      if (drums.has(e.k)) continue;
      if (!scale.has(e.m % 12)) off.push(e.k + e.m);
      if (['lead', 'flute', 'bell', 'horn'].includes(e.k)) {
        lo = Math.min(lo, e.m); hi = Math.max(hi, e.m); const cs = roots[e.u / tr.barLen | 0];
        const beats = e.d * tr.unit; if (beats < 0.35 || !cs) continue;
        mel += beats; if (cs.has(e.m % 12)) onChord += beats;
        else if (cs.has((e.m + 11) % 12)) rub.push(`${e.k} bar ${(e.u / tr.barLen | 0) + 1} midi ${e.m}`);
      }
    }
    return { ...st, sec: end, loopSec: (tr.len - tr.loopFrom) * tr.unit, gap, loop, off, rub, chordal: onChord / mel, lo, hi, notes: tr.ev.length, wav: wantWav ? wav(pcm) : '' };
  }, { name, wantWav: !!outDir });
  save(name, r.wav); loud[name] = r.rms;
  console.log(`${name.padEnd(6)} ${r.sec.toFixed(1)}s loop ${r.loopSec.toFixed(1)}s  peak ${r.peak.toFixed(3)}  rms ${r.rms.toFixed(1)} dB  gap ${r.gap.toFixed(1)}s  step ${r.jump.toFixed(3)} (loop ${r.loop.jump.toFixed(3)})  long notes on chord ${(r.chordal * 100).toFixed(0)}%  range ${r.lo}-${r.hi}  events ${r.notes}`);
  check(!r.nan, 'NaN'); check(r.peak < 1, 'peak'); check(r.gap < 0.5, 'silence gap'); check(r.loop.jump <= r.jump * 0.9 + 0.02, 'click at loop'); check(Math.abs(r.dc) < 0.01, 'dc ' + r.dc);
  check(!r.off.length, 'out of scale ' + r.off.slice(0, 5)); check(!r.rub.length, 'semitone rub: ' + r.rub.join('; ')); check(r.chordal > 0.6, 'melody ignores chords');
}
const ref = ['title', 'arena', 'win', 'lose'].map(k => loud[k]);
check(Math.max(...ref) - Math.min(...ref) <= 3, 'track loudness spread ' + (Math.max(...ref) - Math.min(...ref)).toFixed(1));
const bd = loud.title - loud.board; check(bd > 1 && bd < 5, 'board should be 1-5 dB softer than title, is ' + bd.toFixed(1));

const inten = await p.evaluate(async () => { const o = []; for (const v of [0, 0.5, 1]) o.push(stats(await render(8, a => { a.intensity(v); a.setMusic('arena'); })).rms); return o; });
console.log('arena rms at intensity 0/.5/1:', inten.map(x => x.toFixed(1)).join(' ')); check(inten[0] < inten[1] && inten[1] < inten[2], 'intensity has no effect');

const names = 'click select move step turn beam rite signal fightStart shotLight shotSpark shotHarpoon shotFeather flame swing slam shotOrb jab pulse spit rock slash ink zap dash mine explode hit hurt blocked death tideWarn winFight error'.split(' ');
const fx = await p.evaluate(async ({ names, wantWav }) => {
  const R = 44100, out = [], feats = [], all = [[], []];
  const missing = names.filter(n => !M.SFX_NAMES.includes(n));
  for (const n of names) {
    const pcm = await render(2.6, a => a.sfx(n)), st = stats(pcm), x = pcm[0]; let last = 0, first = -1;
    for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > st.peak * 0.03) { last = i; if (first < 0) first = i; }
    // log-band fingerprint over time (12 bands by 10 time steps of growing length)
    const f = []; let e = 0;
    for (let s = 0; s < 10; s++) { const a = first + R * 0.004 * s * s * 1.6 | 0, N = 512; for (let k = 0; k < 12; k++) { const w = 2 * Math.PI * 90 * 2 ** (k * 0.6) / R; let re = 0, im = 0; for (let i = 0; i < N; i++) { const h = (x[a + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); re += h * Math.cos(w * i); im += h * Math.sin(w * i); } const m = Math.sqrt(Math.hypot(re, im)); f.push(m); e += m * m; } }
    feats.push(f.map(v => v / Math.sqrt(e)));
    let loudMax = -99; for (let i = 0; i + 2205 < x.length; i += 1102) loudMax = Math.max(loudMax, stats(pcm, i, i + 2205).rms);
    out.push({ n, peak: st.peak, nan: st.nan, start: first / R, dur: (last - first) / R, tail: Math.abs(x[x.length - 1]), loud: loudMax });
    if (wantWav) for (const c of [0, 1]) for (let i = 0; i < R * 1.8; i++) all[c].push(pcm[c][i]);
  }
  const near = []; for (let i = 0; i < names.length; i++) for (let j = 0; j < i; j++) near.push([feats[i].reduce((s, v, k) => s + v * feats[j][k], 0), names[i], names[j]]);
  near.sort((a, b) => b[0] - a[0]);
  // stress: everything at once over arena music, repeats, unknown names, music switches; must stay clean
  let act = 0; const st = stats(await render(9, a => { a.intensity(1); a.setMusic('arena'); }, (a, t) => {
    for (let k = 0; k < 3; k++) { const n = names[(t * 10 + k * 7 | 0) % names.length]; a.sfx(n, { pan: Math.sin(t) }); a.sfx(n); } a.sfx('nope'); a.sfx('toString');
    if (Math.abs(t - 3) < 0.01) a.setMusic('win'); if (Math.abs(t - 3.3) < 0.01) a.setMusic('board'); if (Math.abs(t - 5) < 0.01) a.setMusic(null); if (Math.abs(t - 6) < 0.01) a.setMusic('title');
    act = Math.max(act, a.debug.active);
  }));
  const one = stats(await render(1, a => a.sfx('hit'))), dup = stats(await render(1, a => { a.sfx('hit'); a.sfx('hit'); }));
  return { out, missing, near: near.slice(0, 5), st, act, limited: Math.abs(one.rms - dup.rms) < 0.5, wav: wantWav ? wav(all) : '' };
}, { names, wantWav: !!outDir });
save('sfx', fx.wav); check(!fx.missing.length, 'missing sfx ' + fx.missing);
for (const s of fx.out) {
  console.log(`${s.n.padEnd(12)} peak ${s.peak.toFixed(2)}  loud ${s.loud.toFixed(1)} dB  dur ${s.dur.toFixed(2)}s`);
  check(!s.nan && s.peak < 1, s.n + ' NaN/peak'); check(s.loud > -34 && s.loud < -5, s.n + ' loudness ' + s.loud.toFixed(1)); check(s.start < 0.03, s.n + ' starts late'); check(s.dur < 2 && s.tail < 0.003, s.n + ' too long');
}
console.log('most similar sfx:', fx.near.map(x => `${x[1]}/${x[2]} ${x[0].toFixed(2)}`).join(', ')); check(fx.near[0][0] < 0.96, 'two sfx sound alike');
console.log(`stress: peak ${fx.st.peak.toFixed(3)}, max active effects ${fx.act}`); check(!fx.st.nan && fx.st.peak < 1, 'stress NaN/peak'); check(fx.limited, 'rate limit');

// live context: facade behaviour, suspend/resume, missing WebAudio
const live = await p.evaluate(async () => {
  const w = ms => new Promise(r => setTimeout(r, ms)), a = M.audio, o = {};
  a.setMusic('title'); a.sfx('click'); a.suspend(); a.resume();             // before init: harmless
  o.init = a.init() && a.init(); await w(500); o.run = a.debug.state; a.sfx('hit'); await w(500); o.freed = a.debug.active === 0;
  a.suspend(); await w(150); o.sus = a.debug.state; a.resume(); await w(150); o.res = a.debug.state; a.setMusic(null); await w(100);
  const AC = window.AudioContext; window.AudioContext = undefined; const q = M.createAudio(); o.none = q.init(); q.setMusic('board'); q.sfx('hit'); q.suspend(); q.resume(); q.intensity(1); q.setVolumes({ music: 0 }); window.AudioContext = AC; return o;
});
console.log('live:', JSON.stringify(live));
check(live.init && live.run === 'running' && live.sus === 'suspended' && live.res === 'running' && live.none === false && live.freed, 'live behaviour');
await b.close(); sv.close(); console.log(bad ? `${bad} checks failed` : 'all audio checks passed'); process.exit(bad ? 1 : 0);
