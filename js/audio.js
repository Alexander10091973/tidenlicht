// Tidenlicht: all music and sound effects, synthesised with WebAudio. Every melody here is original.
// No imports, no files. `audio` is the game's singleton; `createAudio({context})` lets tests inject an
// OfflineAudioContext and drive the scheduler with pump().

// ---------------------------------------------------------------- score helpers
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function midi(n) {
  const m = /^([a-g])(#?)(-?\d)$/.exec(n);
  if (!m) throw new Error('bad note ' + n);
  return PC[m[1]] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1);
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

const CH = {
  Dm: [2, 5, 9], Dm9: [2, 5, 9, 4], D: [2, 6, 9], F: [5, 9, 0], C: [0, 4, 7], G: [7, 11, 2], Gm: [7, 10, 2], Gm7: [7, 10, 2, 5],
  A: [9, 1, 4], A7: [9, 1, 4, 7], Am: [9, 0, 4], Am7: [9, 0, 4, 7], Bb: [10, 2, 5], Bbmaj: [10, 2, 5, 9], Bm: [11, 2, 6], Asus: [9, 2, 4],
};
// chord tones stacked upwards from `low`
function stack(name, low, count) {
  const pcs = CH[name], out = [];
  for (let m = low; out.length < count; m++) if (pcs.includes(m % 12)) out.push(m);
  return out;
}
const root = (name, low) => { let m = low; while (m % 12 !== CH[name][0]) m++; return m; };

// A score is a sorted list of events {u, k, m, d, v, i, bar}: time in units, instrument, midi, length, level, minimum intensity
function score() {
  const ev = [];
  const s = {
    ev,
    add(u, k, m, d, v, i = 0) { ev.push({ u, k, m, d, v, i }); },
    // "d5:3 r:1 | ..." one string per phrase; every bar is checked against barLen
    tune(k, text, barLen, v, { at = 0, oct = 0, i = 0, gate = 0.94 } = {}) {
      text.split('|').forEach((bar, b) => {
        let u = 0;
        for (const tok of bar.trim().split(/\s+/)) {
          const [n, d] = tok.split(':');
          // first note of a bar slightly stronger, as a player would do
          if (n !== 'r') s.add(at + b * barLen + u, k, midi(n) + oct, +d * gate, v * (u === 0 ? 1.08 : 1), i);
          u += +d;
        }
        if (Math.abs(u - barLen) > 1e-6) throw new Error(`bar ${b + 1} of "${text.slice(0, 30)}" has ${u} units`);
      });
    },
    done(sec, bars, barLen, extra) {
      ev.sort((a, b) => a.u - b.u);
      return { ev, unit: sec, len: bars * barLen, barLen, loopFrom: 0, ...extra };
    },
  };
  return s;
}

// ---------------------------------------------------------------- compositions
// Title, "The Keeper's Round": 6/8, D minor with a dorian G major, 32 bars, A A' B A''
function title() {
  const s = score(), B = 6;
  const chords = ('Dm Dm C Dm F C Gm A  Dm Dm C Am Bb C Dm Dm  F C Gm Dm Bb F G A  Dm Dm Bb F Gm A7 Dm Dm').split(/\s+/);
  const A = 'a4:2 e5:1 d5:3 | f5:2 e5:1 a4:3 | g4:2 c5:1 e5:2 d5:1 | d5:5 r:1 | c5:2 d5:1 f5:2 g5:1 | g5:2 e5:1 c5:3 | d5:2 c5:1 a#4:2 g4:1 | a4:3 c#5:3';
  const A2 = 'a4:2 e5:1 d5:3 | f5:2 e5:1 a4:2 a5:1 | g5:2 e5:1 c5:2 e5:1 | e5:3 c5:2 a4:1 | a#4:2 d5:1 f5:2 d5:1 | e5:2 d5:1 c5:2 e5:1 | d5:6 | r:3 a4:1 d5:1 e5:1';
  const Bs = 'f5:3 a5:2 g5:1 | g5:2 e5:1 c5:3 | d5:2 g5:1 a#5:2 a5:1 | a5:3 f5:3 | f5:2 d5:1 a#4:2 d5:1 | c5:2 f5:1 a5:3 | b5:2 a5:1 g5:2 d5:1 | e5:3 c#5:2 e5:1';
  const A3 = 'a5:2 e5:1 f5:2 d5:1 | c5:2 d5:1 f5:3 | d5:2 f5:1 a#5:2 a5:1 | a5:2 g5:1 f5:2 c5:1 | d5:2 a#4:1 g4:2 d5:1 | c#5:2 d5:1 e5:2 g5:1 | f5:2 e5:1 d5:3 | d5:3 r:3';
  s.tune('lead', A, B, 0.2);
  s.tune('lead', A2, B, 0.2, { at: 8 * B });
  s.tune('lead', Bs, B, 0.21, { at: 16 * B });
  s.tune('lead', A3, B, 0.22, { at: 24 * B });
  // the horn answers where the melody rests or holds
  const horn = 'r:6 | r:6 | r:6 | r:2 a3:1 d4:2 e4:1 | f4:6 | e4:6 | d4:6 | e4:6 | f4:6 | a4:6 | g4:6 | e4:6 | d4:6 | g4:6 | r:1 a3:1 d4:1 f4:2 e4:1 | d4:6 |'
    + 'c4:6 | e4:6 | g4:6 | f4:3 a4:3 | d4:6 | f4:6 | g4:6 | e4:6 | f4:6 | a4:6 | f4:6 | c4:6 | a#3:6 | e4:6 | r:1 a3:1 d4:1 f4:2 g4:1 | f4:3 r:3';
  s.tune('horn', horn, B, 0.1);
  chords.forEach((c, b) => {
    const u = b * B, r = root(c, 36), fifth = r + 7 > 47 ? r - 5 : r + 7;
    s.add(u, 'bass', r, 2.6, 0.3);
    s.add(u + 3, 'bass', c === 'A7' || c === 'A' ? r + 7 : fifth, 2.4, 0.23);
    // concertina: low-high-high in each half bar
    const v = stack(c, 57, 3);
    for (const o of [1, 2, 4, 5]) for (const m of v) s.add(u + o, 'reed', m, o % 3 === 1 ? 0.55 : 0.7, 0.05);
    s.add(u, 'pad', v[0] - 12, B, 0.045); s.add(u, 'pad', v[2] - 12, B, 0.045);
    if (b >= 8) { // home-computer arpeggio joins from the second verse
      const a = stack(c, 69, 4), up = [0, 1, 2, 3, 2, 1];
      for (let i = 0; i < 12; i++) s.add(u + i / 2, 'arp', a[up[i % 6]], 0.45, b >= 16 ? 0.05 : 0.034);
    }
    s.add(u, 'stomp', 0, 1, 0.3);
    if (b >= 4) s.add(u + 3, 'brush', 0, 1, 0.09);
    if (b >= 16) { s.add(u + 2, 'hat', 0, 0.3, 0.035); s.add(u + 5, 'hat', 0, 0.3, 0.05); }
    if (b % 4 === 0) s.add(u, 'surf', 0, 14, 0.09);
    if (b % 8 === 0) s.add(u, 'bell', 74, 6, 0.12);
  });
  return s.done(60 / 68 / 3, 32, B, { gain: 0.5, echo: 60 / 68 / 3 * 2, wet: 0.22, chords });
}

// Board, "Ebb Thoughts": 4/4 at 76, 24 bars in three verses with changing colours and lots of air
function board() {
  const s = score(), B = 8;
  const chords = 'Dm9 Dm9 Bbmaj Bbmaj Gm7 Gm7 Am7 Am7 Dm F C G Bb F Gm Asus Bbmaj C Am7 Dm Gm7 C Dm9 Dm9'.split(' ');
  s.tune('bell', 'r:2 a4:2 d5:4 | e5:3 c5:1 a4:4 | r:2 a#4:2 f5:4 | d5:3 c5:1 a4:4 | r:2 g4:2 a#4:2 d5:2 | f5:3 e5:1 d5:4 | e5:4 c5:2 g4:2 | a4:6 r:2', B, 0.2);
  s.tune('flute', 'r:8 | c5:2 a4:2 f4:4 | r:8 | b4:2 g4:2 d5:4 | r:4 f5:2 d5:2 | c5:4 a4:4 | a#4:3 c5:1 d5:4 | d5:4 e5:4', B, 0.16, { at: 8 * B });
  s.tune('bell', 'd6:8 | r:8 | e6:8 | r:8 | f6:8 | r:8 | d6:8 | r:8', B, 0.07, { at: 8 * B });
  s.tune('flute', 'f5:3 d5:1 a#4:4 | e5:3 c5:1 g4:4 | c5:2 e5:2 a5:4 | f5:2 e5:2 d5:4 | r:2 d5:2 g5:3 f5:1 | e5:4 g4:2 c5:2 | d5:8 | r:8', B, 0.15, { at: 16 * B });
  s.tune('bell', 'r:4 a5:2 f5:2 | r:4 g5:2 e5:2 | r:8 | r:4 a5:4 | r:8 | r:4 e5:2 g5:2 | r:2 a4:2 d5:2 f5:2 | e5:4 a4:4', B, 0.1, { at: 16 * B });
  const pat = [[0, 2, 1, 3], [0, 1, 3, 2], [3, 1, 2, 0]];
  chords.forEach((c, b) => {
    const u = b * B, sec = b >> 3, r = root(c, 36);
    s.add(u, 'sub', r, 5.5, 0.26);
    if (b % 2) s.add(u + 6, 'sub', r + (r + 7 > 48 ? -5 : 7), 1.8, 0.17);
    for (const m of stack(c, 53, 4)) s.add(u, 'pad', m, B, 0.05);
    const a = stack(c, 62, 4), p = pat[sec];
    for (let i = 0; i < 8; i++) {
      if (sec === 0 && i % 2) continue;                      // verse 1: quarters only
      if (sec === 1 && (i === 3 || i === 6)) continue;       // verse 2: limping figure
      s.add(u + i, 'pluck', a[p[(i + (sec === 0 ? i / 2 : 0)) % 4 | 0]], 0.9, i % 4 === 0 ? 0.085 : 0.06);
    }
    if (sec > 0) { s.add(u + 4, 'brush', 0, 1, 0.04); s.add(u, 'stomp', 0, 1, 0.13); }
    if (sec === 2) s.add(u + 7, 'hat', 0, 0.3, 0.02);
    if (b % 4 === 2) s.add(u, 'surf', 0, 16, 0.085);
  });
  return s.done(60 / 76 / 2, 24, B, { gain: 0.62, echo: 60 / 76 * 0.75, wet: 0.35, chords });
}

// Arena, "Undertow": 144 bpm, 24 bars, sixteenth units. Layers unlock with intensity.
function arena() {
  const s = score(), B = 16;
  const chords = 'Dm Dm Bb C Dm Dm Gm A Dm Dm Bb C F C Gm A Bb C Am Dm Gm Bb A A7'.split(' ');
  const mel = 'd5:3 a4:3 d5:2 f5:3 e5:3 c5:2 | d5:6 r:2 a4:2 c5:2 d5:2 e5:2 | f5:3 d5:3 a#4:2 f5:3 g5:3 f5:2 | e5:6 c5:2 g5:4 e5:4 |'
    + 'a5:3 f5:3 d5:2 a5:3 g5:3 e5:2 | f5:6 r:2 d5:2 e5:2 f5:2 a5:2 | a#5:3 a5:3 g5:2 d5:3 g5:3 a#5:2 | a5:6 g5:2 e5:4 c#5:4 |'
    + 'd5:3 a4:3 d5:2 f5:3 e5:3 c5:2 | d5:4 f5:2 e5:2 d5:2 c5:2 a4:4 | a#4:3 d5:3 f5:2 a#5:3 a5:3 f5:2 | g5:6 e5:2 c5:4 e5:4 |'
    + 'a5:3 c6:3 a5:2 f5:3 c5:3 f5:2 | g5:3 e5:3 c5:2 g5:3 a5:3 g5:2 | a#5:4 a5:2 g5:2 f5:4 d5:4 | e5:6 a5:2 g5:4 e5:4 |'
    + 'd5:8 f5:8 | e5:8 g5:6 e5:2 | a5:8 e5:4 c5:4 | f5:4 e5:4 d5:8 | g5:6 a5:2 a#5:8 | a#5:4 a5:4 f5:4 d5:4 | e5:12 c#5:2 e5:2 | a5:4 g5:4 e5:4 c#5:4';
  s.tune('lead', mel, B, 0.17, { gate: 0.88 });
  // brass-like stabs answer in the second half of the bar
  chords.forEach((c, b) => {
    const u = b * B, r = root(c, 33), sec = b >> 3;
    const oct = [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 7, 0, 12, 7];
    for (let i = 0; i < 16; i += 1) {
      const strong = i % 4 === 0;
      if (i % 2 === 0) s.add(u + i, 'drive', r + oct[i], 1.5, strong ? 0.3 : 0.24);
      else s.add(u + i, 'drive', r + oct[i], 0.8, 0.15, 0.5);
    }
    for (const k of sec === 2 ? [0, 8] : [0, 4, 8, 12]) s.add(u + k, 'kick', 0, 2, 0.5);
    if (b % 2) s.add(u + 14, 'kick', 0, 2, 0.34, 0.4);
    s.add(u + 4, 'snare', 0, 2, 0.2, 0.2); s.add(u + 12, 'snare', 0, 2, 0.22);
    for (let i = 0; i < 16; i++) {
      if (i % 4 === 2) s.add(u + i, 'hat', 0, 0.8, 0.09);
      else s.add(u + i, 'hat', 0, 0.35, i % 2 ? 0.035 : 0.05, i % 2 ? 0.6 : 0.25);
    }
    if (b % 8 === 7) for (let i = 8; i < 16; i++) s.add(u + i, i % 3 ? 'snare' : 'tom', 50 - i, 1, 0.09 + 0.012 * (i - 8), 0.3);
    const a = stack(c, 62, 4), up = [0, 1, 2, 3, 1, 2, 3, 2];
    for (let i = 0; i < 16; i++) s.add(u + i, 'arp', a[up[i % 8]] + (sec === 2 && i % 4 === 3 ? 12 : 0), 0.8, sec === 2 ? 0.062 : 0.045, 0.3);
    for (const m of stack(c, 57, 3)) {
      s.add(u + 6, 'stab', m, 1.2, 0.06, 0.7); s.add(u + 14, 'stab', m, 1.6, 0.06, 0.7);
      s.add(u, 'pad', m - 12, B, 0.035, 0.15);
    }
    if (b % 8 === 0) s.add(u, 'crash', 0, 12, 0.12);
  });
  return s.done(60 / 144 / 4, 24, B, { gain: 0.52, echo: 60 / 144 * 0.75, wet: 0.13, chords });
}

// Win: a four-bar flourish in D major, then a gentle eight-bar rocking tune that loops
function win() {
  const s = score(), B = 6;
  const chords = 'D G A D D G D A Bm G A D'.split(' ');
  s.tune('lead', 'd5:1 f#5:1 a5:1 d6:3 | b5:2 g5:1 b5:2 d6:1 | c#6:2 a5:1 e5:2 a5:1 | d6:6', B, 0.23);
  s.tune('flute', 'f#5:3 a5:2 f#5:1 | g5:2 f#5:1 d5:3 | a4:2 d5:1 f#5:3 | e5:6 | f#5:2 e5:1 d5:3 | b4:2 d5:1 g5:3 | f#5:2 e5:1 c#5:3 | d5:5 r:1', B, 0.19, { at: 4 * B });
  chords.forEach((c, b) => {
    const u = b * B, r = root(c, 36), v = stack(c, 57, 3), j = b < 4;
    s.add(u, 'bass', r, 2.6, j ? 0.3 : 0.22); s.add(u + 3, 'bass', v[1] - 12, 2.4, j ? 0.22 : 0.15);
    for (const o of [1, 2, 4, 5]) for (const m of v) s.add(u + o, 'reed', m, 0.6, j ? 0.055 : 0.032);
    for (const m of v) s.add(u, 'pad', m, B, 0.035);
    s.add(u, 'stomp', 0, 1, j ? 0.35 : 0.14);
    if (j) { s.add(u + 3, 'snare', 0, 1, 0.12); s.add(u + 5, 'snare', 0, 1, 0.08); }
    const a = stack(c, 74, 4);
    if (j) for (let i = 0; i < 12; i++) s.add(u + i / 2, 'arp', a[i % 4], 0.45, 0.045);
    if (b === 0 || b === 3) s.add(u, 'bell', 86, 6, 0.12);
    if (!j && b % 2 === 0) s.add(u + 3, 'bell', a[1], 4, 0.06);
  });
  return s.done(60 / 92 / 3, 12, B, { loopFrom: 4 * B, gain: 0.56, echo: 60 / 92 / 3 * 2, wet: 0.24, chords });
}

// Lose: a falling lament, then a slow, almost empty eight-bar loop
function lose() {
  const s = score(), B = 8;
  const chords = 'Dm Gm A Dm Dm Bb Gm A Dm F Gm Dm'.split(' ');
  s.tune('horn', 'a4:2 f4:2 e4:2 d4:2 | a#3:3 a3:1 g3:4 | g3:2 e3:2 c#3:4 | d3:8', B, 0.2, { oct: 12 });
  s.tune('bell', 'r:4 a4:4 | r:2 f4:2 d5:4 | r:4 a#4:4 | c#5:4 a4:4 | r:4 f5:4 | c5:4 a4:4 | r:2 d5:2 a#4:2 g4:2 | a4:8', B, 0.17, { at: 4 * B });
  chords.forEach((c, b) => {
    const u = b * B;
    s.add(u, 'sub', root(c, 36), 7, 0.3);
    for (const m of stack(c, 53, 3)) s.add(u, 'pad', m, B, 0.065);
    if (b < 4) s.add(u, 'stomp', 0, 1, 0.3);
    if (b % 4 === 0) s.add(u, 'surf', 0, 16, 0.1);
  });
  return s.done(60 / 66 / 2, 12, B, { loopFrom: 4 * B, gain: 0.68, echo: 60 / 66 * 0.75, wet: 0.35, chords });
}

const makers = { title, board, arena, win, lose };
const cache = {};
export const TRACK_NAMES = Object.keys(makers);
export const getTrack = n => cache[n] || (cache[n] = makers[n]());

// ---------------------------------------------------------------- engine (one per AudioContext)
function engine(ctx) {
  const now = () => ctx.currentTime;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

  // master: gentle compression, then a soft clipper which can never exceed 0.95
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(4097);
  for (let i = 0; i < 4097; i++) {
    const x = (i / 2048 - 1) * 2, a = Math.abs(x);         // input is halved before the shaper
    curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
  }
  clip.curve = curve; clip.connect(ctx.destination);
  const pre = gain(0.5, clip);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4; comp.knee.value = 10; comp.attack.value = 0.004; comp.release.value = 0.18;
  comp.connect(pre);
  const master = gain(0.8, comp);
  // phone speakers cannot play deep bass: trim it so that the melody gets the headroom
  const shelf = ctx.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 140; shelf.gain.value = -5; shelf.connect(master);
  const musicBus = gain(1.2, shelf), sfxBus = gain(1, master);

  // noise: one white buffer of two seconds, made seamless enough by its nature
  const rate = ctx.sampleRate;
  let seed = 20231;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; };
  const white = ctx.createBuffer(1, rate * 2, rate);
  { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(); }

  // small reverb: 1.1 s, darkening tail
  const conv = ctx.createConvolver();
  {
    const n = rate * 1.1 | 0, ir = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let y = 0;
      for (let i = 0; i < n; i++) { const p = i / n; y += (rnd() - y) * (0.7 - 0.6 * p); d[i] = y * Math.pow(1 - p, 3) * Math.min(1, i / 200); }
    }
    conv.buffer = ir;
  }
  conv.connect(gain(0.8, master));

  // pulse waves with fixed duty as periodic waves (cheap), and a slow LFO shared by everything that wobbles
  const waves = {};
  const pulseWave = duty => waves[duty] || (waves[duty] = (() => {
    const n = 40, re = new Float32Array(n), im = new Float32Array(n);
    for (let k = 1; k < n; k++) { re[k] = 2 * Math.sin(Math.PI * k * duty) / (k * Math.PI); }
    return ctx.createPeriodicWave(re, im);
  })());
  const lfo = f => { const o = ctx.createOscillator(); o.frequency.value = f; o.start(); return o; };
  const vib = lfo(5.3), slow = lfo(0.7);

  // release graph of a finished voice
  function reap(src, nodes) { src.onended = () => { for (const n of nodes) try { n.disconnect(); } catch { /* already gone */ } }; }
  function osc(type, f, t, end) {
    const o = ctx.createOscillator();
    if (typeof type === 'number') o.setPeriodicWave(pulseWave(type)); else o.type = type;
    o.frequency.setValueAtTime(f, t); o.start(t); o.stop(end); return o;
  }
  function filt(type, f, q = 0.7) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function noiseSrc(t, end) {
    const s = ctx.createBufferSource(); s.buffer = white; s.loop = true;
    s.start(t, (rnd() + 1) * 0.9); s.stop(end); return s;
  }
  // attack / hold / release envelope; returns the stop time
  function env(g, t, a, d, r, v, sustain = 1) {
    const p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a);
    if (sustain < 1) p.setTargetAtTime(v * sustain, t + a, Math.max(0.03, d * 0.35));
    const off = Math.max(t + a + 0.005, t + d);
    p.setTargetAtTime(0, off, r / 4);
    return off + r * 1.6;
  }
  function perc(g, t, a, d, v) { // percussive exponential decay
    const p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.setTargetAtTime(0, t + a, d / 5); return t + a + d * 1.5;
  }

  // ---- instruments: (out, t, midi, seconds, level)
  const inst = {
    lead(out, t, m, d, v) { // PWM: a saw minus its own delayed copy, the delay swept by the slow LFO
      const f = hz(m), g = gain(0), end = env(g, t, 0.012, d, 0.12, v, 0.72);
      const o = osc('sawtooth', f, t, end), inv = gain(-1), dl = ctx.createDelay(0.02), dep = gain(0.16 / f), lp = filt('lowpass', 1200, 1.2), vb = gain(0);
      dl.delayTime.value = 0.32 / f; slow.connect(dep); dep.connect(dl.delayTime);
      vb.gain.setValueAtTime(0, t); vb.gain.setValueAtTime(0, t + Math.min(0.22, d)); vb.gain.linearRampToValueAtTime(11, t + Math.min(0.22, d) + 0.25);
      vib.connect(vb); vb.connect(o.detune);
      lp.frequency.setValueAtTime(1400 + f * 2, t); lp.frequency.linearRampToValueAtTime(1500 + f * 3.4, t + 0.03); lp.frequency.setTargetAtTime(1100 + f * 1.8, t + 0.03, 0.15);
      o.connect(lp); o.connect(dl); dl.connect(inv); inv.connect(lp); lp.connect(g); g.connect(out);
      o.onended = () => { slow.disconnect(dep); vib.disconnect(vb); for (const n of [o, dl, inv, dep, vb, lp, g]) n.disconnect(); };
    },
    flute(out, t, m, d, v) {
      const f = hz(m), g = gain(0), end = env(g, t, 0.05, d, 0.2, v, 0.85);
      const o = osc('triangle', f, t, end), o2 = osc('sine', f * 2, t, end), g2 = gain(0.18), vb = gain(0);
      vb.gain.setValueAtTime(0, t + 0.25); vb.gain.linearRampToValueAtTime(9, t + 0.7);
      vib.connect(vb); vb.connect(o.detune); vb.connect(o2.detune);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out);
      o.onended = () => { vib.disconnect(vb); for (const n of [o, o2, g2, vb, g]) n.disconnect(); };
    },
    horn(out, t, m, d, v) {
      const f = hz(m), g = gain(0), end = env(g, t, 0.06, d, 0.22, v, 0.8), lp = filt('lowpass', 500, 0.8);
      const o = osc('sawtooth', f, t, end), o2 = osc('sawtooth', f, t, end); o2.detune.value = 7;
      lp.frequency.setValueAtTime(f * 1.4, t); lp.frequency.linearRampToValueAtTime(f * 4, t + 0.12); lp.frequency.setTargetAtTime(f * 2.6, t + 0.12, 0.3);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); reap(o, [o, o2, lp, g]);
    },
    bass(out, t, m, d, v) {
      const f = hz(m), g = gain(0), end = env(g, t, 0.008, d, 0.12, v, 0.6), lp = filt('lowpass', 400, 2);
      const o = osc(0.5, f, t, end), o2 = osc('triangle', f, t, end);
      lp.frequency.setValueAtTime(900, t); lp.frequency.setTargetAtTime(260, t, 0.12);
      o.connect(lp); lp.connect(g); o2.connect(g); g.connect(out); reap(o, [o, o2, lp, g]);
    },
    drive(out, t, m, d, v) {
      const f = hz(m), g = gain(0), end = env(g, t, 0.004, d * 0.8, 0.05, v, 0.7), lp = filt('lowpass', 500, 5);
      const o = osc('sawtooth', f, t, end), o2 = osc(0.5, f / (m > 44 ? 2 : 1), t, end);
      lp.frequency.setValueAtTime(700 + v * 3600, t); lp.frequency.setTargetAtTime(280, t, 0.05);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); reap(o, [o, o2, lp, g]);
    },
    sub(out, t, m, d, v) {
      const g = gain(0), end = env(g, t, 0.03, d, 0.4, v, 0.6), o = osc('triangle', hz(m), t, end), o2 = osc('sine', hz(m + 12), t, end), g2 = gain(0.25);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out); reap(o, [o, o2, g2, g]);
    },
    pad(out, t, m, d, v) {
      const g = gain(0), a = Math.min(0.5, d * 0.3), end = env(g, t, a, d, 0.8, v), lp = filt('lowpass', 750, 0.6);
      const o = osc('sawtooth', hz(m), t, end), o2 = osc('sawtooth', hz(m), t, end); o.detune.value = -6; o2.detune.value = 6;
      lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1050, t + d * 0.6); lp.frequency.linearRampToValueAtTime(600, t + d + 0.5);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); reap(o, [o, o2, lp, g]);
    },
    reed(out, t, m, d, v) {
      const g = gain(0), end = env(g, t, 0.015, d, 0.07, v), lp = filt('lowpass', 1900), o = osc(0.25, hz(m), t, end);
      o.detune.value = 4; o.connect(lp); lp.connect(g); g.connect(out); reap(o, [o, lp, g]);
    },
    stab(out, t, m, d, v) {
      const g = gain(0), end = env(g, t, 0.006, d, 0.09, v, 0.6), lp = filt('lowpass', 2600, 1), o = osc('sawtooth', hz(m), t, end);
      lp.frequency.setTargetAtTime(900, t, 0.09); o.connect(lp); lp.connect(g); g.connect(out); reap(o, [o, lp, g]);
    },
    arp(out, t, m, d, v) {
      const g = gain(0), end = perc(g, t, 0.003, d * 1.6 + 0.04, v), o = osc(0.125, hz(m), t, end); o.connect(g); g.connect(out); reap(o, [o, g]);
    },
    pluck(out, t, m, d, v) {
      const g = gain(0), end = perc(g, t, 0.004, 0.75, v * 1.5), lp = filt('lowpass', 2400, 1), o = osc(0.25, hz(m), t, end);
      lp.frequency.setValueAtTime(2600, t); lp.frequency.setTargetAtTime(500, t, 0.12); o.connect(lp); lp.connect(g); g.connect(out); reap(o, [o, lp, g]);
    },
    bell(out, t, m, d, v) {
      const f = hz(m), g = gain(0), end = perc(g, t, 0.003, Math.max(1.4, d * 1.2), v), o = osc('sine', f, t, end), mod = osc('sine', f * 3.5, t, end), md = gain(0);
      md.gain.setValueAtTime(f * 1.3, t); md.gain.setTargetAtTime(0, t, 0.16); mod.connect(md); md.connect(o.frequency); o.connect(g); g.connect(out); reap(o, [o, mod, md, g]);
    },
    kick(out, t, m, d, v) {
      const g = gain(0), end = perc(g, t, 0.002, 0.26, v), o = osc('sine', 150, t, end); o.frequency.exponentialRampToValueAtTime(48, t + 0.07); o.connect(g); g.connect(out); reap(o, [o, g]);
    },
    tom(out, t, m, d, v) {
      const g = gain(0), end = perc(g, t, 0.002, 0.24, v * 1.6), o = osc('triangle', hz(m) * 1.7, t, end); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.1); o.connect(g); g.connect(out); reap(o, [o, g]);
    },
    stomp(out, t, m, d, v) { // boot on planks
      const g = gain(0), end = perc(g, t, 0.003, 0.28, v), o = osc('sine', 105, t, end); o.frequency.exponentialRampToValueAtTime(52, t + 0.09); o.connect(g); g.connect(out); reap(o, [o, g]);
      hiss(out, t, 'lowpass', 420, 1, 0.08, v * 0.5);
    },
    snare(out, t, m, d, v) {
      hiss(out, t, 'bandpass', 2100, 0.6, 0.16, v * 1.5);
      const g = gain(0), end = perc(g, t, 0.002, 0.1, v * 0.8), o = osc('triangle', 230, t, end); o.frequency.exponentialRampToValueAtTime(150, t + 0.06); o.connect(g); g.connect(out); reap(o, [o, g]);
    },
    brush(out, t, m, d, v) { hiss(out, t, 'bandpass', 3200, 0.5, 0.2, v, 0.02); },
    hat(out, t, m, d, v) { hiss(out, t, 'highpass', 7500, 0.7, 0.04 + d * 0.1, v); },
    crash(out, t, m, d, v) { hiss(out, t, 'highpass', 4200, 0.5, d, v); },
    surf(out, t, m, d, v) { // a wave rolling up the reef and drawing back
      const g = gain(0), end = t + d, s = noiseSrc(t, end), lp = filt('lowpass', 300, 0.5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * 0.4); g.gain.linearRampToValueAtTime(0, end - 0.02);
      lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(1300, t + d * 0.42); lp.frequency.linearRampToValueAtTime(300, end);
      s.connect(lp); lp.connect(g); g.connect(out); reap(s, [s, lp, g]);
    },
  };
  function hiss(out, t, type, f, q, d, v, a = 0.002) {
    const g = gain(0), end = perc(g, t, a, d, v), s = noiseSrc(t, end), b = filt(type, f, q);
    s.connect(b); b.connect(g); g.connect(out); reap(s, [s, b, g]);
  }

  // ---- music player: absolute start time, event index and loop counter; pump() schedules `ahead` seconds
  let cur = null, level = 0.5;
  function play(name) {
    const t0 = now();
    if (cur) {
      const old = cur; cur = null;
      const jingle = name === 'win' || name === 'lose';
      old.out.gain.cancelScheduledValues(t0); old.out.gain.setTargetAtTime(0, t0, jingle ? 0.12 : 0.28);
      const kill = () => { for (const n of old.nodes) n.disconnect(); };
      // timed on the audio clock so it also holds in offline rendering
      const k = ctx.createOscillator(), z = gain(0, master); k.connect(z); k.onended = () => { kill(); k.disconnect(); z.disconnect(); }; k.start(t0); k.stop(t0 + 2);
      start(name, jingle ? 0.02 : 0.25);
    } else start(name, 0.01);
    function start(n, tau) {
      if (!n) return;
      const tr = getTrack(n), out = gain(0, musicBus);
      out.gain.setTargetAtTime(tr.gain, t0, tau);
      const dl = ctx.createDelay(1.2), fb = gain(0.32), lp = filt('lowpass', 2200), send = gain(tr.wet), rev = gain(tr.wet * 0.8);
      dl.delayTime.value = tr.echo; out.connect(rev); rev.connect(conv);
      // echo only for melodic voices: they play into `mel`
      const mel = gain(1, out); mel.connect(send); send.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out);
      cur = { name: n, tr, out, mel, nodes: [out, mel, dl, fb, lp, send, rev], base: t0 + 0.06, i: 0 };
      pump();
    }
  }
  const MEL = { lead: 1, flute: 1, bell: 1, pluck: 1, arp: 1, horn: 1 };
  function pump(ahead = 0.22) {
    if (!cur) return;
    const { tr } = cur, lim = now() + ahead;
    for (;;) {
      if (cur.i >= tr.ev.length) { // loop: jump back, keeping the time grid exact
        cur.base += (tr.len - tr.loopFrom) * tr.unit;
        cur.i = tr.ev.findIndex(e => e.u >= tr.loopFrom);
      }
      const e = tr.ev[cur.i], t = cur.base + e.u * tr.unit;
      if (t >= lim) break;
      cur.i++;
      if (t < now() - 0.03 || level < e.i) continue;       // too late after a stall, or layer not active
      const soft = e.i ? Math.min(1, 0.55 + (level - e.i) * 2) : 1;
      const push = cur.name === 'arena' ? 0.68 + 0.4 * level : 1;
      inst[e.k](MEL[e.k] ? cur.mel : cur.out, Math.max(t, now()), e.m, e.d * tr.unit, e.v * soft * push);
    }
  }

  // ---- sound effects. o(): swept oscillator, n(): swept filtered noise. Times in seconds.
  const last = {}; let active = 0;
  function sfx(name, pan, vol) {
    const def = Object.hasOwn(SFX, name) ? SFX[name] : null, t0 = now();
    if (!def || active > 14 || (last[name] !== undefined && t0 - last[name] < 0.04)) return false;
    last[name] = t0;
    const out = gain(vol * (TRIM[name] || 1), null), nodes = [out]; let tail = out, end = t0;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); out.connect(p); nodes.push(p); tail = p; }
    tail.connect(sfxBus);
    const wet = gain(0); tail.connect(wet); wet.connect(conv); nodes.push(wet);
    const var_ = 1 + rnd() * 0.035;                         // every shot slightly different
    let lastSrc = null;
    const keep = (src, e) => { if (e > end) { end = e; lastSrc = src; } };
    const o = (type, f, to, t, d, v, { a = 0.002, lp = 0, lpTo = 0, q = 1, fm = 0, fr = 1, hold = 0, glide = 1 } = {}) => {
      const st = t0 + t, g = gain(0, out); let e;
      if (hold) e = env(g, st, a, hold, d, v); else e = perc(g, st, a, d, v);
      const s = osc(type, f * var_, st, e);
      if (to !== f) s.frequency.exponentialRampToValueAtTime(Math.max(20, to * var_), st + (hold || d) * glide);
      let h = s;
      if (lp) { h = filt('lowpass', lp, q); if (lpTo) { h.frequency.setValueAtTime(lp, st); h.frequency.exponentialRampToValueAtTime(lpTo, st + (hold || d)); } s.connect(h); nodes.push(h); }
      h.connect(g); nodes.push(s, g);
      if (fm) { const mo = osc('sine', f * fr, st, e), mg = gain(fm); mg.gain.setTargetAtTime(fm * 0.1, st, d / 3); mo.connect(mg); mg.connect(s.frequency); nodes.push(mo, mg); }
      keep(s, e);
    };
    const n = (type, f, to, t, d, v, { a = 0.002, q = 0.8, hold = 0 } = {}) => {
      const st = t0 + t, g = gain(0, out), e = hold ? env(g, st, a, hold, d, v) : perc(g, st, a, d, v), s = noiseSrc(st, e), b = filt(type, f, q);
      b.frequency.setValueAtTime(f, st); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, st + a + (hold || d) * 0.9);
      s.connect(b); b.connect(g); nodes.push(s, b, g); keep(s, e);
    };
    def(o, n, w => { wet.gain.value = w; });
    active++;
    lastSrc.onended = () => { active--; for (const x of nodes) x.disconnect(); };
    return true;
  }
  const bus = (b, v) => b.gain.setTargetAtTime(v, now(), 0.03);
  return { play, pump, sfx, level: v => { level = v; }, music: v => bus(musicBus, v * 1.2), effects: v => bus(sfxBus, v), get active() { return active; } };
}

// ---------------------------------------------------------------- effects
const SFX = {
  click(o, n) { o('square', 1900, 1300, 0, 0.03, 0.16); n('highpass', 5000, 5000, 0, 0.012, 0.2); },
  select(o) { o(0.25, 587, 587, 0, 0.09, 0.2, { lp: 3000 }); o(0.25, 880, 880, 0.06, 0.17, 0.22, { lp: 3500 }); o('sine', 1760, 1760, 0.06, 0.25, 0.1); },
  move(o, n) { n('bandpass', 500, 1500, 0, 0.17, 0.3, { a: 0.05 }); o('triangle', 260, 150, 0.12, 0.09, 0.45); n('lowpass', 900, 300, 0.12, 0.05, 0.4); },
  step(o, n) { o('sine', 130, 70, 0, 0.06, 0.4); n('bandpass', 750, 420, 0, 0.045, 0.35, { q: 1.2 }); },
  turn(o, n, w) { w(0.35); o('sine', 587, 587, 0, 0.75, 0.24, { fm: 700, fr: 2.76 }); o('sine', 1174, 1172, 0, 0.35, 0.1); o('sine', 98, 60, 0, 0.18, 0.4); },
  beam(o, n, w) { // heavy lens gear, then a sweep of light
    w(0.4); for (const t of [0, 0.09, 0.19]) { n('bandpass', 1300, 900, t, 0.03, 0.35, { q: 4 }); o('square', 95, 70, t, 0.04, 0.16); }
    n('bandpass', 400, 3600, 0.15, 0.4, 0.24, { a: 0.4, q: 2 }); o('triangle', 294, 294, 0.25, 0.7, 0.16, { a: 0.18 }); o('triangle', 440, 440, 0.35, 0.7, 0.14, { a: 0.2 }); o('sine', 1318, 1318, 0.5, 0.6, 0.07, { a: 0.1 });
  },
  rite(o, n, w) { w(0.6); [294, 349, 466, 554, 698, 932].forEach((f, i) => o('sine', f, f, i * 0.09, 0.6, 0.17, { fm: f * 1.5, fr: 1.41 })); o('sawtooth', 73, 147, 0, 0.3, 0.2, { a: 0.3, hold: 0.7, lp: 200, lpTo: 1200, q: 6 }); n('highpass', 3000, 9000, 0.4, 0.5, 0.05, { a: 0.3 }); },
  signal(o, n, w) { w(0.4); n('lowpass', 300, 2600, 0, 0.35, 0.5, { a: 0.09 }); o('sine', 80, 140, 0, 0.25, 0.3, { a: 0.05 }); [440, 587, 880].forEach((f, i) => { o(0.25, f, f, 0.16 + i * 0.1, 0.35, 0.13, { lp: 3000 }); o('sine', f * 2, f * 2, 0.16 + i * 0.1, 0.45, 0.09); }); },
  fightStart(o, n, w) { // two horn blows and a drum
    w(0.35); for (const [t, f, h] of [[0, 147, 0.13], [0.22, 220, 0.42]]) { for (const k of [1, 1.006, 1.5]) o('sawtooth', f * k, f * k, t, 0.16, 0.17, { a: 0.02, hold: h, lp: 700, lpTo: 2600, q: 1 }); o('sine', 140, 45, t, 0.3, 0.55); n('bandpass', 1800, 900, t, 0.13, 0.35); }
  },
  shotLight(o, n) { o('sine', 1900, 620, 0, 0.2, 0.34, { glide: 0.7 }); o('triangle', 2850, 930, 0, 0.13, 0.14); n('highpass', 6000, 9000, 0, 0.06, 0.16); },
  shotSpark(o, n) { o('square', 900, 2300, 0, 0.055, 0.13); [0, 0.025, 0.045, 0.08, 0.105, 0.14].forEach((t, i) => n('bandpass', 4200 + (i * 1733) % 2600, 5200, t, 0.018, 0.55 - i * 0.05, { q: 3 })); },
  shotHarpoon(o, n) { o('sine', 190, 48, 0, 0.17, 0.75); n('lowpass', 3200, 500, 0, 0.09, 0.55); o('sawtooth', 660, 622, 0.015, 0.34, 0.3, { lp: 5200, lpTo: 900, q: 4 }); o('sine', 1870, 1840, 0.01, 0.3, 0.2); n('bandpass', 2600, 1300, 0.07, 0.26, 0.45, { a: 0.03, q: 5 }); },
  shotFeather(o, n) { n('bandpass', 1500, 4200, 0, 0.13, 0.55, { a: 0.03, q: 2.2 }); for (const t of [0.05, 0.09, 0.13]) n('bandpass', 2600, 2100, t, 0.025, 0.3, { q: 1.5 }); o('sine', 1250, 1900, 0, 0.09, 0.07, { a: 0.02 }); },
  flame(o, n) { n('lowpass', 700, 1700, 0, 0.2, 0.55, { a: 0.03, hold: 0.16, q: 1.5 }); n('bandpass', 3000, 1800, 0, 0.18, 0.16, { a: 0.02, hold: 0.12 }); o('sawtooth', 62, 48, 0, 0.15, 0.24, { a: 0.02, hold: 0.18, lp: 260 }); },
  swing(o, n) { n('bandpass', 280, 1150, 0, 0.24, 0.85, { a: 0.09, q: 2.4 }); o('sine', 90, 150, 0.02, 0.2, 0.2, { a: 0.08 }); n('highpass', 5200, 4000, 0.07, 0.05, 0.08); },
  slam(o, n, w) { w(0.35); o('sine', 125, 32, 0, 0.45, 0.95); n('lowpass', 2600, 160, 0, 0.26, 0.8); for (const f of [415, 663, 1097, 1730]) o('sine', f, f * 0.99, 0.01, 0.7, 0.2); n('bandpass', 1500, 700, 0.12, 0.16, 0.15, { q: 1.5 }); },
  shotOrb(o) { o('sine', 260, 720, 0, 0.26, 0.42, { fm: 190, fr: 0.12, a: 0.015 }); o('triangle', 390, 1080, 0.02, 0.2, 0.13, { a: 0.03 }); o('sine', 130, 90, 0, 0.12, 0.3); },
  jab(o, n) { n('bandpass', 2600, 5600, 0, 0.05, 0.75, { a: 0.012, q: 2 }); o('triangle', 1250, 640, 0.035, 0.04, 0.4); n('highpass', 3200, 3200, 0.038, 0.014, 0.4); },
  pulse(o, n, w) { w(0.45); o('sine', 330, 82, 0, 0.42, 0.55, { fm: 120, fr: 2.02 }); o('sine', 495, 124, 0.07, 0.34, 0.25); n('bandpass', 420, 1700, 0, 0.26, 0.2, { a: 0.06, q: 4 }); },
  spit(o, n) { o('sine', 820, 170, 0, 0.09, 0.5); n('lowpass', 2400, 480, 0, 0.1, 0.6, { q: 5 }); o('sine', 260, 520, 0.075, 0.05, 0.26); },
  rock(o, n) { for (const [t, f] of [[0, 420], [0.06, 300], [0.11, 520], [0.15, 360], [0.2, 610]]) n('bandpass', f, f * 0.7, t, 0.045, 0.9, { q: 2.5 }); o('triangle', 120, 62, 0.02, 0.2, 0.5, { a: 0.02 }); n('bandpass', 1100, 700, 0.03, 0.25, 0.3, { a: 0.04, q: 1 }); },
  slash(o, n) { n('highpass', 2300, 7000, 0, 0.065, 0.42, { a: 0.012 }); n('highpass', 6500, 1900, 0.085, 0.1, 0.5, { a: 0.012 }); o('sawtooth', 2100, 700, 0.085, 0.07, 0.08); },
  ink(o, n) { [190, 245, 170, 310, 220].forEach((f, i) => o('sine', f, f * 2.1, i * 0.055, 0.06, 0.42 - i * 0.03)); n('lowpass', 750, 170, 0, 0.32, 0.6, { a: 0.02, q: 3 }); },
  zap(o, n) { o('sawtooth', 140, 96, 0, 0.22, 0.3, { fm: 900, fr: 7.3, lp: 5200 }); for (const t of [0, 0.045, 0.075, 0.13]) { o('square', 2600 - t * 9000, 800, t, 0.028, 0.15); n('highpass', 4500, 4500, t, 0.02, 0.36); } },
  dash(o, n) { n('bandpass', 700, 5200, 0, 0.19, 0.48, { a: 0.06, q: 1.4 }); o(0.25, 210, 840, 0, 0.17, 0.17, { a: 0.02, lp: 2600 }); },
  mine(o, n) { o('square', 640, 600, 0, 0.022, 0.24); n('bandpass', 2600, 2600, 0, 0.02, 0.5, { q: 5 }); o('triangle', 175, 95, 0.09, 0.12, 0.55); o('square', 860, 820, 0.1, 0.03, 0.22); n('highpass', 5500, 3500, 0.15, 0.22, 0.17, { a: 0.03 }); },
  explode(o, n, w) { w(0.4); o('sine', 145, 27, 0, 0.6, 1); n('lowpass', 5200, 90, 0, 0.75, 1.05); n('bandpass', 900, 260, 0.02, 0.4, 0.45); [0.17, 0.26, 0.31, 0.43].forEach(t => n('bandpass', 2400, 1500, t, 0.03, 0.26, { q: 3 })); },
  hit(o, n) { n('bandpass', 1500, 480, 0, 0.08, 0.95, { q: 0.9 }); o('square', 310, 105, 0, 0.085, 0.34, { lp: 1600 }); o('sine', 160, 60, 0, 0.1, 0.5); },
  hurt(o, n) { n('bandpass', 1100, 400, 0, 0.05, 0.5); o('sawtooth', 520, 190, 0.01, 0.24, 0.34, { lp: 2300, lpTo: 600, q: 2 }); o(0.25, 392, 143, 0.01, 0.22, 0.2, { lp: 1800 }); },
  blocked(o, n, w) { w(0.2); for (const [f, v] of [[1040, 0.2], [1530, 0.16], [2370, 0.13], [3490, 0.08]]) o('sine', f, f * 0.995, 0, 0.26, v); n('highpass', 3500, 3500, 0, 0.02, 0.5); o('triangle', 210, 140, 0, 0.05, 0.4); },
  death(o, n, w) { w(0.5); [440, 349, 294, 220, 147].forEach((f, i) => o(0.25, f, f * 0.94, i * 0.1, 0.2, 0.2, { lp: 1700 })); o('sine', 180, 38, 0.1, 0.75, 0.42); n('lowpass', 2200, 150, 0.15, 0.8, 0.42, { a: 0.15 }); },
  tideWarn(o, n, w) { // foghorn, twice, with water behind it
    w(0.45); for (const [t, f, h] of [[0, 116.5, 0.32], [0.46, 87.3, 0.55]]) for (const k of [1, 1.012, 2]) o('sawtooth', f * k, f * k * 0.985, t, 0.22, k === 2 ? 0.12 : 0.28, { a: 0.05, hold: h, lp: 420, lpTo: 640, q: 2 });
    n('lowpass', 350, 1400, 0.1, 0.6, 0.3, { a: 0.6 });
  },
  winFight(o, n, w) { w(0.35); [587, 740, 880, 1175].forEach((f, i) => { const d = i === 3 ? 0.55 : 0.13; o(0.25, f, f, i * 0.09, d, 0.21, { lp: 4200 }); o('triangle', f / 2, f / 2, i * 0.09, d, 0.24); }); o('sine', 2350, 2350, 0.27, 0.6, 0.08, { fm: 2000, fr: 1.5 }); n('highpass', 5000, 7000, 0.27, 0.3, 0.09); },
  error(o) { o('square', 155, 150, 0, 0.05, 0.22, { hold: 0.07, lp: 1100 }); o('square', 116, 110, 0.13, 0.06, 0.24, { hold: 0.11, lp: 1000 }); },
};
// measured level trims: big events around -11 dB, attacks -15, small and frequent sounds -19 to -24
const TRIM = { click: 6.38, select: 2.75, move: 1.18, step: 2.34, turn: 1.64, beam: 1.8, rite: 1.34, signal: 1.9, fightStart: 1.2, shotLight: 3.24, shotSpark: 8.13, shotHarpoon: 2.32, shotFeather: 5.07, flame: 1.27, swing: 1.8, slam: 1.77, shotOrb: 1.84, jab: 3.55, pulse: 1.48, spit: 3.28, rock: 1.93, slash: 2.09, ink: 2.31, zap: 3.55, dash: 4.07, mine: 1.21, explode: 1.8, hit: 3.51, hurt: 4.32, blocked: 3.13, death: 1.18, tideWarn: 1.12, winFight: 1.53, error: 0.66 };
export const SFX_NAMES = Object.keys(SFX);

// ---------------------------------------------------------------- public facade
const unit = (v, d) => (Number.isFinite(+v) ? Math.min(1, Math.max(0, +v)) : d);
export function createAudio({ context = null } = {}) {
  let ctx = null, en = null, timer = 0, want = null, held = false, failed = false, level = 0.5;
  const vols = { music: 0.7, sfx: 0.8 };
  const shape = v => v * v * 0.6 + v * 0.4;                  // slider feels even to the ear, 1 stays 1
  const hidden = () => typeof document !== 'undefined' && document.hidden;
  const wake = () => { if (ctx && !context && !held && !hidden() && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  const sleep = () => { if (ctx && !context && ctx.state === 'running') ctx.suspend().catch(() => {}); };
  return {
    init() {
      if (en) { wake(); return true; }
      if (failed) return false;
      try {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!context && !AC) { failed = true; return false; }
        ctx = context || new AC({ latencyHint: 'interactive' });
        en = engine(ctx);
      } catch (e) { failed = true; en = null; try { if (!context) ctx?.close?.(); } catch { /* nothing to close */ } ctx = null; return false; }
      en.music(shape(vols.music)); en.effects(shape(vols.sfx)); en.level(level);
      if (want) en.play(want);
      if (!context) {
        wake();
        timer = setInterval(() => { if (ctx.state === 'running') en.pump(); }, 40);
        if (typeof document !== 'undefined') {
          // a suspended context freezes the audio clock, so music continues exactly where it stopped
          document.addEventListener('visibilitychange', () => (hidden() ? sleep() : wake()));
          // iOS may leave the context interrupted after a call: the next touch revives it
          for (const e of ['pointerup', 'keydown']) addEventListener(e, wake, { passive: true });
        }
      }
      return true;
    },
    setMusic(name) {
      if (name != null && !Object.hasOwn(makers, name)) return;
      name = name ?? null;
      if (name === want) return;
      want = name; en?.play(name);
    },
    sfx(name, { pan = 0, vol = 1 } = {}) { if (en && (context || ctx.state === 'running')) en.sfx(name, Number.isFinite(pan) ? pan : 0, unit(vol, 1)); },
    setVolumes({ music, sfx } = {}) {
      vols.music = unit(music, vols.music); vols.sfx = unit(sfx, vols.sfx);
      en?.music(shape(vols.music)); en?.effects(shape(vols.sfx));
    },
    intensity(v) { level = unit(v, level); en?.level(level); },
    suspend() { held = true; sleep(); },
    resume() { held = false; wake(); },
    get debug() { return { state: ctx?.state, music: want, active: en?.active, timer, pump: a => en?.pump(a) }; },
  };
}
export const audio = createAudio();
