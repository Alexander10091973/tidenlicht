// Spielablauf: Brettansicht, Eingabe, Oberfläche und Wechsel in die Arena.
import { THREE, beam, makeEnv, standardLights, ease } from './kit.js';
import { figures } from './figures.js';
import { buildBoard } from './env.js';
import { UNITS, RITES } from './data.js';
import * as R from './rules.js';
import { autoFight, createFight, brain, DT } from './combat.js';
import { matrix } from './matrix.js';
import { Arena } from './arena.js';
import { Fx } from './fx.js';
import { audio } from './audio.js';
import { tr, lang, LANGS, setLang } from './i18n.js';
import { Net, PLAY_URL, roomURL, appURL, normCode } from './net.js';
R.setMatrix(matrix);
const uN = t => tr(`unit.${t}.0`), uText = t => tr(`unit.${t}.1`), uA = t => tr(`unit.${t}.2`), uS = t => tr(`unit.${t}.3`), rN = id => tr(`ritual.${id}.0`), rText = id => tr(`ritual.${id}.1`), sN = s => tr(s);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let net = null; // laufende Online-Verbindung (net.js)
const mySide = () => S?.opts.mode === 'net' ? net?.side ?? null : S?.opts.me;
const $ = i => document.getElementById(i), wait = async ms => { await new Promise(r => setTimeout(r, ms * SPEED)); while (paused) await new Promise(r => setTimeout(r, 80)); }, Q = new URLSearchParams(location.search);
let SPEED = 1, paused = false; const store = { get(k) { try { return JSON.parse(localStorage.getItem('tidenlicht.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('tidenlicht.' + k, JSON.stringify(v)); } catch { } } };
const opt = Object.assign({ music: 0.6, sfx: 0.8, mOn: true, sOn: true, q: 'auto' }, store.get('opt'));

// ---------- Grafik ----------
const ren = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.25; ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
const env = makeEnv(ren), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.5, 260); scene.background = new THREE.Color(0x06262b); scene.environment = env; scene.environmentIntensity = 0.8; const sun = standardLights(scene, 11);
let W = 1, H = 1, pr = 1; const maxPr = () => opt.q === 'low' ? 1 : Math.min(devicePixelRatio || 1, opt.q === 'high' ? 2 : 1.75);
function resize() { W = innerWidth; H = innerHeight; pr = Math.min(pr || 9, maxPr()); ren.setPixelRatio(pr); ren.setSize(W, H, false); }
addEventListener('resize', resize); pr = maxPr(); ren.shadowMap.enabled = opt.q !== 'low'; resize();
const SC = 0.86, board = buildBoard({ tiles: R.HEX }); scene.add(board.group); const fx = new Fx(scene);
// Lebensbalken über den Figuren
const barM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, vertexShader: 'attribute vec4 d;varying vec2 v;varying vec4 k;void main(){v=uv;k=d;vec4 p=viewMatrix*vec4(instanceMatrix[3].xyz,1.);p.xy+=position.xy*vec2(1.05,.17);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying vec4 k;void main(){vec3 c=k.y>.5?vec3(1.,.31,.72):vec3(1.,.72,.25);float e=step(.035,v.x)*step(v.x,.965)*step(.2,v.y)*step(v.y,.8);vec3 o=mix(k.z>0.?vec3(.6,.9,1.):vec3(.01,.06,.07),v.x<k.x*.93+.035?c:vec3(.12,.2,.21),e);gl_FragColor=vec4(o,k.w);}' }), 24); barM.geometry.setAttribute('d', new THREE.InstancedBufferAttribute(new Float32Array(96), 4)); barM.frustumCulled = false; barM.renderOrder = 9; barM.count = 0; scene.add(barM);

let S = null, busy = true, sel = null, riteSel = null, riteFirst = null, reachM = null, arena = null, mode = 'title', gen = 0; const views = new Map(), pool = {}, portraits = {};
const human = s => !!S && (S.opts.mode === 'duo' || mySide() === s), hexPos = h => R.HEX[h], az = { v: 0.42, t: 0.42 }; let zoom = 1, zoomT = 1, focus = null, shownPhi = 0.35;

function getFig(t) { return (pool[t] ||= []).pop() || figures[t].build(); }
function addView(u) { const g = getFig(u.t), p = hexPos(u.h); scene.add(g.root); const v = { g, t: u.t, id: u.id, x: p.x, z: p.z, y: 0, rot: u.s === 'L' ? Math.PI : 0, st: { attack: -1, special: -1, death: -1, hurt: 0, move: 0 }, seed: u.id * 1.37, s: u.s }; v.want = v.rot; views.set(u.id, v); g.root.visible = true; return v; }
function dropView(id) { const v = views.get(id); if (!v) return; scene.remove(v.g.root); (pool[v.t] ||= []).push(v.g); views.delete(id); }
function syncViews() { for (const id of [...views.keys()]) dropView(id); S.units.forEach(addView); refresh(); }
function portrait(t, g) { // kleines Bild jeder Figur für Karten
  const c = document.createElement('canvas'); c.width = c.height = 224; const s = portrait.s ||= (() => { const s = new THREE.Scene(); s.background = new THREE.Color(0x0f454b); s.environment = env; standardLights(s, 4); return s; })(), k = new THREE.PerspectiveCamera(22, 1, 0.1, 40), h = figures[t].height; s.add(g.root); beam.uC.value.set(-30, 40); beam.uPhi.value = UNITS[t].side === 'L' ? -0.93 : 0.64; figures[t].animate(g, { t: 1, dt: 0.016, move: 0, attack: -1, special: -1, hurt: 0, death: -1 });
  const big = ['krebs', 'muraene', 'koloss', 'taucher', 'moewe'].includes(t); k.position.set(big ? 2.2 : 1.6, h * 0.8 + 0.9, big ? 5.7 : 4.9); k.lookAt(0, h * (big ? 0.5 : 0.62), 0); ren.setPixelRatio(1); ren.setSize(224, 224, false); ren.render(s, k); c.getContext('2d').drawImage(ren.domElement, 0, 0); s.remove(g.root); beam.uC.value.set(0, 0); portraits[t] = c; }
const face = (el, t) => { el.width = el.height = 224; el.getContext('2d').drawImage(portraits[t], 0, 0); };

// ---------- Bildschleife ----------
let last = 0, T = 0, frames = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (now - last) / 1000 || 0.016); if (document.hidden) { last = now; return; }
  if (!arena && !tweens.size && !drag && mode !== 'title' && !busy && now - last < 24) return; last = now; if (paused) return; // Brett im Ruhezustand sparsamer
  frames++; acc += dt; if (acc > 2.5) { const f = frames / acc; acc = frames = 0; if (opt.q === 'auto' && f < (arena ? 38 : 24)) slower(); }
  T += dt; tick(dt); draw(dt);
}
// Wird es zu langsam, sinkt erst die Auflösung, dann entfallen die Schatten.
function slower() { if (pr > 1.05) { pr = Math.max(1, pr - 0.3); resize(); } else if (ren.shadowMap.enabled) shadows(false); }
function shadows(on) { ren.shadowMap.enabled = on; for (const s of [scene, arena?.scene]) s?.traverse(o => o.material && (o.material.needsUpdate = true)); }
const tweens = new Set(); const tween = (d, fn) => new Promise(r => { const t = { u: 0, d: d * SPEED, fn, r }; tweens.add(t); });
function tick(dt) { for (const t of tweens) { t.u = t.d <= 0 ? 1 : Math.min(1, t.u + dt / t.d); t.fn(t.u); if (t.u >= 1) { tweens.delete(t); t.r(); } }
  if (arena) { if (!arena.done) readInputs(); arena.update(dt, inputs, W, H); arena.fx.update(dt, H * pr * 1.3); hudFight(); } }
function draw(dt) {
  if (arena) { cam.aspect = W / H; arena.camera(cam, W, H, dt); cam.updateProjectionMatrix(); ren.render(arena.scene, cam); return; }
  beam.uPhi.value = shownPhi; beam.uTh.value = 0.45; beam.uC.value.set(0, 0); board.update(T, dt); let n = 0; const D = barM.geometry.attributes.d.array, m = draw.m ||= new THREE.Matrix4();
  for (const v of views.values()) { const r = v.g.root; r.scale.setScalar(SC); r.position.set(v.x, v.y, v.z); let d = v.want - v.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); v.rot += d * Math.min(1, dt * 10); r.rotation.set(0, v.rot, 0); v.st.t = T + v.seed; v.st.dt = dt; figures[v.t].animate(v.g, v.st); v.g.uFlash.value = Math.max(0, v.g.uFlash.value - dt * 4);
    const u = S?.units.find(q => q.id === v.id); if (u && mode === 'play' && v.st.death < 0) { m.makeTranslation(v.x, v.y + figures[v.t].height * SC + 0.3, v.z); barM.setMatrixAt(n, m); D.set([Math.max(0, u.hp / UNITS[u.t].hp), u.s === 'T' ? 1 : 0, u.shield ? 1 : 0, u.moved && u.s === S.turn ? 0.5 : 1], n * 4); n++; } }
  barM.count = n; barM.instanceMatrix.needsUpdate = barM.geometry.attributes.d.needsUpdate = true; fx.update(dt, H * pr * 1.3);
  if (mode === 'title') az.t += dt * 0.05; az.v += (az.t - az.v) * Math.min(1, dt * 6); zoom += (zoomT - zoom) * Math.min(1, dt * 7);
  const por = W < H; cam.fov = 28; cam.aspect = W / H; const el = mode === 'title' ? 0.62 : 0.9, t = Math.tan(14 * Math.PI / 180), Dd = Math.max(16.6 / (2 * t * cam.aspect), (por ? 17 : 15.5) / (2 * t)) * (mode === 'title' ? (por ? 0.8 : 0.85) : 1) / zoom; const f = focus || { x: 0, z: 0 }; draw.f ||= { x: 0, z: 0 }; draw.f.x += (f.x - draw.f.x) * Math.min(1, dt * 6); draw.f.z += (f.z - draw.f.z) * Math.min(1, dt * 6); const q = fx.shake ** 2 * 0.6, sa = Math.sin(az.v), ca = Math.cos(az.v), side = !por && mode === 'play' ? 1.9 : 0, dn = por && mode === 'play' ? 0.9 : mode === 'title' && por ? 0 : 0.2, X = draw.f.x + ca * side + sa * dn, Z = draw.f.z - sa * side + ca * dn;
  cam.position.set(X + sa * Math.cos(el) * Dd + (Math.random() - 0.5) * q, Math.sin(el) * Dd, Z + ca * Math.cos(el) * Dd + (Math.random() - 0.5) * q); cam.lookAt(X, 0.4, Z); cam.updateProjectionMatrix(); ren.render(scene, cam);
}

// ---------- Oberfläche ----------
let toastT; function toast(t, ms = 2600) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); }
function sheet(html, acts = {}) { const p = $('sheet').firstElementChild; p.innerHTML = html; $('sheet').hidden = false; p.scrollTop = 0; paintSnd(); p.querySelectorAll('canvas[data-t]').forEach(c => face(c, c.dataset.t)); return new Promise(r => p.querySelectorAll('button[data-a]').forEach(b => b.onclick = () => { audio.sfx('click'); const f = acts[b.dataset.a]; if (f) { f(b); if (f.stay !== false) return; } $('sheet').hidden = true; r(b.dataset.a); })); }
// Warum eine Figur gerade nicht ziehen kann, sonst was zu tun ist
function whyNot(u) {
  if (!human(S.turn)) return ['no', tr(S.opts.mode === 'net' ? 'why.net' : 'why.cpu')];
  if (u.s !== S.turn) return ['no', S.opts.mode === 'duo' ? tr('why.side', { side: sN(S.turn) }) : tr('why.foe')];
  if (u.moved) return ['no', tr('why.moved')]; if (S.acts <= 0) return ['no', tr('why.noActs')];
  if (!R.reach(S, u).size) return ['no', tr('why.stuck')];
  return ['yes', tr([...R.reach(S, u).values()].some(q => q.foe) ? 'why.goAtk' : 'why.go')]; }
function card(u) {
  const c = $('card'); c.className = ''; if (!u) { c.innerHTML = ''; return; } const D = UNITS[u.t], l = R.light(S, u.h), f = R.favour(S, u.h, u.s);
  c.className = u.s; c.innerHTML = `<canvas></canvas><div><h3>${uN(u.t)}</h3><strong class="why ${whyNot(u)[0]}">${whyNot(u)[1]}</strong><div class="hp"><i style="width:${u.hp / D.hp * 100}%"></i><b>${tr('life', { a: Math.max(0, u.hp), b: D.hp })}${u.shield ? ' + ' + tr('shield') : ''}</b></div><p>${tr('stands')[l + 1]}${f > 0 ? tr('good') : f < 0 ? tr('bad') : ''}. ${tr('moves', { n: D.mv, fly: D.fly })}. ${uA(u.t)} ${tr('and')} ${uS(u.t)}.</p></div>`; face(c.firstElementChild, u.t);
}
function hint(t) { const c = $('card'); c.className = 'txt'; c.innerHTML = '<div></div>'; c.firstElementChild.textContent = t; }
function refresh() {
  if (!S) return; const mine = human(S.turn) && !busy && !S.winner; const tg = new Set(riteSel ? R.riteTargets(S, riteSel, riteFirst) : []);
  R.HEX.forEach((h, i) => { const u = R.unitAt(S, i); let mark = null; if (riteSel) mark = tg.has(i) ? 'target' : i === riteFirst ? 'select' : null; else if (sel) mark = i === sel.h ? 'select' : reachM?.has(i) ? reachM.get(i).foe ? 'attack' : 'move' : null; else if (mine && u && R.canAct(S, u)) mark = 'own';
    const f = S.fx.filter(q => q.h === i).pop(); board.setTile(i, { light: R.light(S, i), mark, fx: f ? f.k : null }); if (h.signal) board.setSignalOwner(i, S.sig[i]); });
  $('gL').style.width = Math.max(0, S.gauge) / R.GOAL * 50 + '%'; $('gT').style.width = Math.max(0, -S.gauge) / R.GOAL * 50 + '%'; $('needle').style.left = 50 - S.gauge / R.GOAL * 50 + '%';
  const sg = n => tr('signals', { n }); $('gLt').textContent = sg(R.sigCount(S, 'L')); $('gTt').textContent = sg(R.sigCount(S, 'T')); $('turnT').textContent = S.winner ? '' : tr('round', { n: S.round });
  $('who').className = S.turn; $('who').textContent = S.winner ? '' : human(S.turn) ? `${S.opts.mode === 'duo' ? tr('turnSide', { side: sN(S.turn) }) : tr('turnYou')}: ${tr('acts', { n: S.acts })}` : S.opts.mode === 'net' ? tr('turnFoe', { name: net?.nameOf(S.turn) || '?', side: sN(S.turn) }) : tr('turnCpu', { side: sN(S.turn) });
  $('riteB').textContent = riteSel || !$('rites').hidden ? tr('cancel') : tr('rites', { n: S.en[S.turn] }); $('riteB').disabled = !mine; $('endB').disabled = !mine; $('endB').textContent = tr(mine ? 'endTurn' : 'foeMoves');
}
function clearSel() { sel = null; reachM = null; riteSel = null; riteFirst = null; $('rites').hidden = true; card(null); refresh(); idleHint(); }
function idleHint() { if (busy || !human(S.turn) || S.winner) return; hint(tr(S.acts > 0 ? 'idle' : 'idleNone')); }
function save() { if (!S || S.opts.mode === 'demo' || S.opts.mode === 'net') return; store.set('save', S && !S.winner ? S : null); }

// ---------- Abspielen der Ereignisse ----------
async function walk(v, p, fly) { v.st.move = 1; for (let i = 1; i < p.length; i++) { const a = hexPos(p[i - 1]), b = hexPos(p[i]); v.want = Math.atan2(b.x - a.x, b.z - a.z); audio.sfx('step', { vol: 0.6 }); await tween(0.27, u => { v.x = a.x + (b.x - a.x) * u; v.z = a.z + (b.z - a.z) * u; const g = fly ? 0.7 : 0.12; v.y = fly ? g * Math.min(1, (i - 1 + u) * 2, (p.length - i - u + 0.001) * 2) : Math.abs(Math.sin(u * Math.PI)) * g; }); } v.st.move = 0; v.y = 0; v.want = v.s === 'L' ? Math.PI : 0; }
async function die(v) { audio.sfx('death'); fx.burst(v.x, 0.8, v.z, v.s === 'L' ? 0xffc46b : 0x5dfbe0, 36, 5, 0.7, { life: 1 }); await tween(0.9, u => v.st.death = u); await tween(0.4, u => v.y = -u * 1.6); dropView(v.id); }
async function play(ev) {
  for (const e of ev) { const v = views.get(e.u);
    if (e.e === 'move') { audio.sfx('move'); await walk(v, e.p, UNITS[v.t].fly); refresh(); }
    if (e.e === 'enter') { const p = hexPos(e.h); v.x = p.x; v.z = p.z; }
    if (e.e === 'signal') { const p = hexPos(e.h); audio.sfx('signal'); fx.ring(p.x, p.z, 0.3, 2.2, e.s === 'L' ? 0xffc46b : 0x5dfbe0, 0.8, { f: 0.3 }); fx.burst(p.x, 0.8, p.z, e.s === 'L' ? 0xffc46b : 0xff4fc0, 24, 4, 0.6, { life: 0.9 }); refresh(); }
    if (e.e === 'burn') { audio.sfx('flame'); v.g.uFlash.value = 0.8; fx.burst(v.x, 0.5, v.z, 0xff8a2a, 26, 4, 0.8, { g: -3 }); await wait(350); }
    if (e.e === 'dead' && v) await die(v);
    if (e.e === 'spawn') { const n = addView(S.units.find(q => q.id === e.u)); audio.sfx('spit'); fx.ring(n.x, n.z, 0.2, 1.6, 0x5dfbe0, 0.7, { f: 0.4 }); await tween(0.6, u => n.y = -1.3 * (1 - ease.back(u))); }
    if (e.e === 'rite') { const p = hexPos(e.h), L = S.turn === 'L'; audio.sfx('rite'); fx.shake = 0.3; fx.ring(p.x, p.z, 0.2, 3, L ? 0xffc46b : 0xff4fc0, 0.9, { f: 0.35 }); fx.burst(p.x, 0.4, p.z, L ? 0xffd27a : 0x5dfbe0, 34, 4, 0.7, { life: 1.1, g: -2 }); refresh(); await wait(500); }
    if (e.e === 'beam') { audio.sfx('beam'); const a = shownPhi, b = S.phi; await tween(0.9, u => shownPhi = a + (b - a) * ease.io(u)); refresh(); }
    if (e.e === 'gauge') { audio.sfx('signal', { vol: 0.6 }); toast(tr('gaugeMove', { side: sN(e.s), n: e.d })); refresh(); await wait(350); }
  } }
const veil = async on => { $('veil').classList.toggle('on', on); await wait(370); };

// ---------- Zugablauf ----------
async function act(fn) { const my = gen; busy = true; sel = null; reachM = null; riteSel = null; riteFirst = null; $('rites').hidden = true; card(null); refresh(); await fn(); if (my !== gen) return; busy = false; await after(); }
async function after() {
  const my = gen; save(); if (S.fight) { await doFight(true); if (my !== gen) return; save(); } if (S.winner) return finish(); refresh();
  if (S.acts <= 0 || !S.units.some(u => R.canAct(S, u)) && !RITES[S.turn].some(r => R.riteOk(S, r))) return endTurn();
  if (!human(S.turn)) return S.opts.mode === 'net' ? remote() : ai(); clearSel(); }
async function endTurn() {
  const my = gen; busy = true; card(null); sel = riteSel = reachM = null; $('rites').hidden = true; const ev = R.endTurn(S); refresh(); await play(ev); if (my !== gen) return; if (S.winner) { save(); return finish(); }
  audio.sfx('turn'); toast(S.opts.mode !== 'duo' && human(S.turn) ? tr('turnYou') : tr('turnToast', { side: sN(S.turn) }), S.opts.mode === 'duo' ? 2600 : 1500); await wait(300); if (my === gen) { busy = false; await after(); } }
async function ai() {
  const my = gen; busy = true; refresh(); await wait(450); if (my !== gen) return; const a = R.think(S, S.opts.level); if (a.k === 'end') { busy = false; return endTurn(); }
  if (a.k === 'rite') { const r = RITES[S.turn].find(q => q.id === a.id); toast(tr('rite', { n: rN(r.id) })); await play(R.rite(S, a.id, a.h, a.h2)); } else { const u = S.units.find(q => q.id === a.u), ev = R.move(S, u, a.h); if (!S.fight) await play(ev); else S.fight.ai = true; }
  if (my !== gen) return; busy = false; await after(); }

// Online: Züge des Gegenübers kommen als Aktion an und laufen hier durch dieselben Regeln.
async function remote() {
  const my = gen; busy = true; refresh(); const a = await net.next(); if (my !== gen || !a) return; let ev = null;
  try { if (a.a === 'end') { net.relay(a); busy = false; return endTurn(); } if (a.a === 'rite') { ev = R.rite(S, a.id, a.h, a.h2); if (ev) toast(tr('rite', { n: rN(a.id) })); } else if (a.a === 'move') { const u = S.units.find(q => q.id === a.u); ev = u && R.move(S, u, a.h); } } catch (e) { console.warn(e); }
  if (!ev || !net.same(a, S)) return net.resync(); net.relay(a); if (!S.fight) await play(ev); if (my !== gen) return; busy = false; await after(); }
const share = a => { if (S.opts.mode === 'net') net?.act(a); };

async function finish() {
  busy = true; refresh(); card(null); mode = 'over'; $('dock').hidden = true; const won = S.opts.mode === 'duo' || mySide() === S.winner || mySide() === null; audio.setMusic(won ? 'win' : 'lose'); store.set('save', null);
  const by = tr(Math.abs(S.gauge) >= R.GOAL ? 'end.gauge' : 'end.wipe'); const my = gen;
  for (let i = 0; i < 6; i++) setTimeout(() => my === gen && [...views.values()].forEach(v => v.s === S?.winner && fx.burst(v.x, 1, v.z, v.s === 'L' ? 0xffc46b : 0x5dfbe0, 10, 5, 0.7, { life: 1 })), i * 500);
  await wait(1200); if (my !== gen) return; const nt = S.opts.mode === 'net', a = await sheet(`<h2>${S.opts.mode === 'duo' || nt && !net?.side ? tr('end.side', { side: sN(S.winner) }) : tr(won ? 'end.win' : 'end.lose')}</h2><p>${tr('end.' + S.winner)} ${by}</p><p>${tr('end.stat', { n: S.round, l: S.kills.L, t: S.kills.T })}</p>${nt && net?.role !== 'host' ? `<p>${tr('net.hostAgain')}</p>` : ''}<div class="row">${nt && net?.role !== 'host' ? '' : `<button data-a="again" class="pri">${tr('end.again')}</button>`}<button data-a="menu">${tr('end.menu')}</button></div>`);
  if (my !== gen) return; if (a !== 'again') return title(); nt ? net.newGame(S.opts.host === 'L' ? 'T' : 'L') : start({ ...S.opts }); }

// ---------- Kampf ----------
async function fightCard(a, d, h, back) {
  const l = R.light(S, h), p = R.winChance(S, a, d, h), L = a.s === 'L' ? a : d, O = L === a ? d : a, pl = Math.round((L === a ? p : 1 - p) * 100), me = human('L') || human('T');
  const nt = S.opts.mode === 'net'; return sheet(`<h2>${tr(R.HEX[h].signal ? 'fight.signal' : 'fight.reef')}</h2><div class="vs"><div><canvas data-t="${L.t}"></canvas><strong>${uN(L.t)}</strong>${tr('lifeN', { n: L.hp })}</div><b>${tr('fight.vs')}</b><div><canvas data-t="${O.t}"></canvas><strong>${uN(O.t)}</strong>${tr('lifeN', { n: O.hp })}</div></div>
   <div class="odds"><i style="width:${Math.max(16, Math.min(84, pl))}%">${pl} %</i><i>${100 - pl} %</i></div><p>${tr(l > 0 ? 'fight.lit' : l < 0 ? 'fight.dark' : 'fight.dusk')}</p>
   <div class="row"><button class="pri" data-a="go">${tr('fight.go')}</button>${nt ? '' : `<button data-a="auto">${tr('fight.auto')}</button><button data-a="train">${tr('fight.train')}</button>`}${back ? `<button data-a="back">${tr('fight.back')}</button>` : ''}</div>`); }
let fightChoice = null, wantTraining = false;
async function doFight() {
  const my = gen, f = S.fight, a = S.units.find(u => u.id === f.a), d = S.units.find(u => u.id === f.d), l = R.light(S, f.h), va = views.get(a.id), vd = views.get(d.id); busy = true; refresh(); audio.sfx('fightStart');
  const p = hexPos(f.h), o = hexPos(a.h); va.want = Math.atan2(p.x - o.x, p.z - o.z); vd.want = va.want + Math.PI; const keep = zoomT; focus = p; zoomT = 1.9; await wait(500); const c = S.opts.mode === 'net' ? 'go' : fightChoice || await fightCard(a, d, f.h); fightChoice = null; if (my !== gen) return; wantTraining = c === 'train'; let w, hp;
  if (c === 'auto') { const r = autoFight({ a, d, light: l, obstacles: [{ x: 0, z: 0, r: 0.75 }, { x: 4, z: 3, r: 0.8 }, { x: -4, z: -3, r: 0.8 }, { x: 5, z: -4, r: 0.7 }, { x: -5, z: 4, r: 0.7 }] }); w = r.winner; hp = r.hp; await tween(0.35, u => { va.st.attack = u; }); audio.sfx('hit'); va.st.attack = -1; vd.g.uFlash.value = 1; }
  else { zoomT = 3; await veil(true); scene.remove(va.g.root); scene.remove(vd.g.root); const r = await runArena(a, d, va.g, vd.g, l, f.h); if (r === null || my !== gen) return; w = r.w; hp = r.hp; scene.add(va.g.root); scene.add(vd.g.root); }
  focus = null; zoomT = keep; const ev = R.resolve(S, w, hp); const e0 = ev.findIndex(e => e.e === 'enter'); const loser = ev[0]; toast(tr('fight.won', { side: sN(w) })); va.want = a.s === 'L' ? Math.PI : 0; vd.want = d.s === 'L' ? Math.PI : 0; refresh(); void loser; void e0;
  if (w === a.s && ev.length) { await play(ev.slice(0, 1)); const s = { x: va.x, z: va.z }; va.st.move = 1; await tween(0.4, u => { va.x = s.x + (p.x - s.x) * u; va.z = s.z + (p.z - s.z) * u; }); va.st.move = 0; await play(ev.slice(1)); } else await play(ev); busy = false; }
// Manche Handys (etwa mit Stift) melden eine Maus. Sobald ein Touchschirm da ist, bleiben die Knöpfe deshalb immer sichtbar.
const hasTouch = () => navigator.maxTouchPoints > 0 || 'ontouchstart' in window || matchMedia('(any-pointer:coarse)').matches;
// Übung in der echten Arena: Der Gegner steht still, niemand verliert Leben, danach beginnt der Kampf von vorn.
async function training(A, touch, duo) {
  const s = A.sim, start = s.F.map(f => ({ ...f, brain: { ...f.brain } })), me = duo ? [0, 1] : [pads[0].i], f0 = () => me.map(i => s.F[i]), g = $('guide'); let skip = false, seen = new Set(), walked = 0;
  $('guideX').onclick = () => { skip = true; audio.sfx('click'); }; g.hidden = false; A.train = e => seen.add(e.e + ':' + e.i); s.train = true; A.go = true;
  const txt = tr(touch ? 'train.touch' : 'train.keys'), steps = [['.stick', txt[0], () => walked > 0.7], ['.bA', txt[1], () => me.some(i => seen.has('attack:' + i))], ['.bS', txt[2], () => me.some(i => seen.has('special:' + i))], ['.bD', txt[3], () => me.some(i => seen.has('dodge:' + i))]];
  for (let n = 0; n < steps.length && !skip; n++) { const [q, t, ok] = steps[n]; $('guideT').textContent = t; $('guideN').textContent = tr('train.n', { a: n + 1, b: steps.length }); document.querySelectorAll('#fight .glow').forEach(e => e.classList.remove('glow')); document.querySelectorAll('.pad ' + q).forEach(e => e.classList.add('glow')); seen.clear();
    while (!skip && !ok()) { await new Promise(r => setTimeout(r, 40)); if (arena !== A) break; if (!paused && f0().some(f => f.mv > 0.4)) walked += 0.04; if (n === 2) f0().forEach(f => { if (f.scd > 0.2 && f.st < 0 && !seen.has('special:' + f.i)) f.scd = 0; }); }
    if (arena !== A) break; if (!skip) { audio.sfx('signal'); $('guideT').textContent = tr('train.ok'); await wait(650); } if (arena !== A) break; }
  g.hidden = true; document.querySelectorAll('#fight .glow').forEach(e => e.classList.remove('glow')); if (arena !== A) return false;
  A.go = false; A.train = null; s.train = false; s.F.forEach((f, i) => Object.assign(f, start[i])); s.P = []; s.H = []; s.t = 0; s.tide = 11; pads.forEach(p => p.reset()); store.set('seenTraining', 1); return true; }
const inputs = [{}, {}], keys = {};
async function runArena(a, d, fa, fd, light, h) {
  const duo = S.opts.mode === 'duo', nt = S.opts.mode === 'net', me = duo ? 'L' : mySide() || 'L', hu = nt ? [true, true] : [human('L'), human('T')], mine = nt && !mySide() ? -1 : me === 'L' ? 0 : 1; mode = 'fight'; $('hud').hidden = $('dock').hidden = $('menuB').hidden = $('sndB').hidden = true; $('toast').classList.remove('on');
  const A = arena = new Arena({ a, d, figA: fa, figD: fd, light, kind: R.HEX[h].signal ? 'signal' : R.HEX[h].home ? 'home' : 'reef', seed: 1 + h * 7 + S.round, az: (me === 'T' ? Math.PI : 0) + 0.3 * (duo ? 0 : 1), env, human: hu, level: S.opts.level ?? 1, duo, own: duo ? -1 : mine, remote: nt && net.role !== 'host' });
  A.sim.F.forEach((f, i) => { const b = $('fb' + i); b.className = 'fb ' + f.side; b.querySelector('span').textContent = nt ? `${net.nameOf(f.side)}: ${uN(f.t)}` : uN(f.t); face(b.querySelector('canvas'), f.t); });
  const touch = hasTouch(); $('fight').className = (duo ? 'duo' : '') + (touch ? '' : ' keys');
  (duo ? [0, 1] : [me === 'L' ? 0 : 1]).forEach((s, i) => { const p = pads[i]; p.i = s; p.el.querySelector('.bA').innerHTML = `${tr('ctl.atk')}<small>${uA(A.sim.F[s].t)}</small>`; p.el.querySelector('.bS').innerHTML = `${tr('ctl.sp')}<small>${uS(A.sim.F[s].t)}</small>`; }); $('fight').classList.toggle('watch', mine < 0); $('fight').hidden = false; pads.forEach(p => p.reset());
  A.onHit = i => { const b = $('fb' + i); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }; A.onTide = () => toast(tr('fight.tide'), 3000);
  audio.setMusic('arena'); audio.intensity(0.2); await veil(false); if (arena !== A) return null; const keyHint = tr(duo ? 'ctl.keysDuo' : 'ctl.keys');
  if (nt) { if (mine >= 0) toast(touch ? tr('ctl.touch') : keyHint, 3500); if (!await net.arenaReady(A)) return null; if (arena !== A) return null; } else if (wantTraining || touch && !store.get('seenTraining') && !Q.has('test')) { wantTraining = false; if (!await training(A, touch, duo)) return null; } else toast(touch ? tr('ctl.touch') : keyHint, 3500);
  const GO = tr('fight.start'); for (const c of ['3', '2', '1', GO]) { $('count').innerHTML = `<span>${c}</span>`; audio.sfx(c === GO ? 'fightStart' : 'click'); await wait(c === GO ? 100 : 560); if (arena !== A) return null; } A.go = true; setTimeout(() => $('count').innerHTML = '', 600);
  const w = await new Promise(r => { A.onEnd = r; A.abort = () => r(null); }); if (!w) return null; const f = A.sim.F[w === 'L' ? 0 : 1], hp = nt ? await net.fightResult(w, f.hp) : f.hp; if (arena !== A) return null; audio.intensity(0); await wait(500); audio.sfx('winFight'); $('count').innerHTML = `<span style="font-size:64px;animation-duration:1.8s">${uN(f.t)}<br>${tr('fight.wins')}</span>`; await wait(1700); if (arena !== A) return null; $('count').innerHTML = '';
  await veil(true); closeArena(); mode = 'play'; $('hud').hidden = $('dock').hidden = $('menuB').hidden = $('sndB').hidden = false; audio.setMusic('board'); await veil(false); return { w, hp }; }
function closeArena() { if (!arena) return; const A = arena; arena = null; A.dispose(); $('fight').hidden = true; $('count').innerHTML = ''; }
function hudFight() { arena.sim.F.forEach((f, i) => { const b = hudFight['b' + i] ||= { i: $('fb' + i).querySelector('.hp i'), b: $('fb' + i).querySelector('.hp b') }; b.i.style.width = Math.max(0, f.hp / f.max * 100) + '%'; const t = Math.ceil(Math.max(0, f.hp)) + (f.shield > 0 ? ' + ' + Math.ceil(f.shield) : ''); if (b.b.textContent !== t) b.b.textContent = t; });
  for (const p of pads) { const f = arena.sim.F[p.i]; p.bS.style.setProperty('--cd', Math.min(1, f.scd / f.D.s.cd)); p.bD.style.setProperty('--cd', Math.min(1, f.dcd / 1.5)); } const m = Math.min(...arena.sim.F.map(f => f.hp / f.max)); audio.intensity(Math.min(1, 0.25 + (1 - m) * 0.6 + (arena.sim.tide < 10 ? 0.2 : 0))); }
class Pad { constructor(el, i) { this.el = el; this.i = i; this.st = el.querySelector('.stick'); this.kn = this.st.firstElementChild; this.bA = el.querySelector('.bA'); this.bS = el.querySelector('.bS'); this.bD = el.querySelector('.bD'); this.reset();
    for (const [b, k] of [[this.bA, 'atk'], [this.bS, 'sp'], [this.bD, 'dodge']]) { b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this[k] = true; if (k !== 'atk') this[k + 'T'] = performance.now(); try { b.setPointerCapture(e.pointerId); } catch { } }); for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, () => this[k] = false); }
    el.addEventListener('pointerdown', e => { if (this.pid !== null || e.target.closest('button')) return; e.preventDefault(); this.pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch { } const r = this.st.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; const n = Math.hypot(e.clientX - cx, e.clientY - cy) < r.width * 0.75; this.ox = n ? cx : e.clientX; this.oy = n ? cy : e.clientY; this.mv(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === this.pid) this.mv(e); }); for (const q of ['pointerup', 'pointercancel']) el.addEventListener(q, e => { if (e.pointerId === this.pid) { this.pid = null; this.x = this.y = 0; this.kn.style.transform = ''; } }); }
  reset() { this.pid = null; this.x = this.y = 0; this.atk = this.sp = this.dodge = false; this.spT = this.dodgeT = -999; this.kn.style.transform = ''; }
  mv(e) { let x = (e.clientX - this.ox) / 48, y = (e.clientY - this.oy) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.x = l < 0.14 ? 0 : x; this.y = l < 0.14 ? 0 : y; const f = this.el.id === 'pad1' && innerHeight > innerWidth ? -1 : 1; this.kn.style.transform = `translate(${x * 40 * f}px,${y * 40 * f}px)`; } }
const pads = [new Pad($('pad0'), 0), new Pad($('pad1'), 1)];
const KM = [[['KeyW', 'KeyS', 'KeyA', 'KeyD'], ['KeyF'], ['KeyG'], ['KeyH']], [['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], ['Comma', 'Numpad1'], ['Period', 'Numpad2'], ['Slash', 'Numpad3']]];
function readInputs() { const c = Math.cos(arena.az), s = Math.sin(arena.az), now = performance.now(), duo = arena.duo; const k = (a) => a.some(q => keys[q]);
  if (S.opts.mode === 'net' && !mySide()) return; for (const p of duo ? pads : [pads[0]]) { let x = p.x, y = p.y; const m = duo ? KM[p.i] : null, D = m ? m[0].map(q => [q]) : [['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'], ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']]; if (k(D[0])) y -= 1; if (k(D[1])) y += 1; if (k(D[2])) x -= 1; if (k(D[3])) x += 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const o = inputs[p.i]; o.mx = x * c + y * s; o.mz = -x * s + y * c; o.atk = p.atk || k(m ? m[1] : ['KeyJ', 'Space']); o.sp = p.sp || now - p.spT < 180 || k(m ? m[2] : ['KeyK', 'KeyE']); o.dodge = p.dodge || now - p.dodgeT < 150 || k(m ? m[3] : ['KeyL', 'ShiftLeft']); if (S.opts.mode === 'net') net?.input(o, p.i); } }
addEventListener('keydown', e => { if (arena && /Arrow|Space/.test(e.code)) e.preventDefault(); keys[e.code] = true; if (e.code === 'Escape' && (mode === 'play' || mode === 'fight') && $('sheet').hidden) menu(); else if (mode === 'play' && !busy && human(S.turn) && e.code === 'Escape') clearSel(); }); addEventListener('keyup', e => keys[e.code] = false); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---------- Antippen und Drehen des Bretts ----------
let drag = null; const ptr = new Map(), ray = new THREE.Raycaster(), v2 = new THREE.Vector2(); const cv = $('gl');
cv.addEventListener('pointerdown', e => { ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = { x: e.clientX, y: e.clientY, a: az.t, m: false, two: ptr.size > 1 }; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; drag.d = Math.hypot(a.x - b.x, a.y - b.y); drag.z = zoomT; } });
addEventListener('pointermove', e => { if (!ptr.has(e.pointerId) || !drag) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (mode !== 'play') return; if (ptr.size === 2 && drag.d) { const [a, b] = [...ptr.values()]; zoomT = Math.max(0.8, Math.min(2.4, drag.z * Math.hypot(a.x - b.x, a.y - b.y) / drag.d)); drag.m = true; if (zoomT > 1.1) focusAt((a.x + b.x) / 2, (a.y + b.y) / 2); else focus = null; } else if (!drag.two) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 12) drag.m = true; if (drag.m) az.t = drag.a - dx * 0.006; } });
const up = e => { if (!ptr.has(e.pointerId)) return; ptr.delete(e.pointerId); const d = drag; if (!ptr.size) drag = null; if (d && !d.m && !d.two && e.type === 'pointerup') tap(e.clientX, e.clientY); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { if (mode === 'play') zoomT = Math.max(0.8, Math.min(2.4, zoomT * Math.exp(-e.deltaY * 0.001))), zoomT > 1.1 ? focusAt(e.clientX, e.clientY) : focus = null; }, { passive: true });
function focusAt(x, y) { const h = tile(x, y); if (h !== null && !focus) focus = { ...hexPos(h) }; }
function setRay(x, y) { v2.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(v2, cam); }
function tile(x, y) { setRay(x, y); const h = ray.intersectObject(board.pickMesh)[0]; return h ? h.instanceId : null; }
function pick(x, y) { const h = tile(x, y); let bu = null, bt = 1e9; const o = ray.ray.origin, d = ray.ray.direction; // Figur unter dem Finger
  for (const u of S.units) { const v = views.get(u.id); if (!v) continue; const top = figures[u.t].height * SC; for (let k = 0; k <= 4; k++) { const y_ = top * k / 4.5, px = v.x - o.x, py = y_ - o.y, pz = v.z - o.z, t = px * d.x + py * d.y + pz * d.z, q = Math.hypot(px - d.x * t, py - d.y * t, pz - d.z * t); const w = q + (t - 20) * 0.004; if (q < 0.42 && w < bt) { bt = w; bu = u; } } }
  if (bu && bu.h !== h) { const T = riteSel ? new Set(R.riteTargets(S, riteSel, riteFirst)) : reachM; if (T && h !== null && T.has(h) && !T.has(bu.h)) return h; return bu.h; } return h; }
async function tap(x, y) {
  if (mode !== 'play' || !S || S.winner) return; const h = pick(x, y); if (busy || !human(S.turn)) { if (!human(S.turn)) toast(tr(S.opts.mode === 'net' ? 'why.net' : 'why.cpu'), 1200); return; } if (h === null) return clearSel(); const u = R.unitAt(S, h);
  if (riteSel) { const T = R.riteTargets(S, riteSel, riteFirst); if (!T.includes(h)) { audio.sfx('error'); return toast(tr('badTile')); } if (riteSel === 'strom' && riteFirst === null) { riteFirst = h; refresh(); audio.sfx('select'); return hint(tr('pickTo', { n: rN('strom') })); } const id = riteSel, a = riteFirst ?? h, b = riteFirst === null ? undefined : h; return act(async () => { const ev = R.rite(S, id, a, b); share({ a: 'rite', id, h: a, h2: b }); await play(ev); }); }
  if (sel && reachM.has(h)) { const r = reachM.get(h), me = sel; if (r.foe) { audio.sfx('select'); const c = await fightCard(me, u, h, true); if (c === 'back') return; return act(async () => { fightChoice = c; R.move(S, me, h); share({ a: 'move', u: me.id, h }); }); } return act(async () => { const ev = R.move(S, me, h); share({ a: 'move', u: me.id, h }); await play(ev); }); }
  if (u) { audio.sfx('select'); if (u.s === S.turn && R.canAct(S, u) && sel !== u) { const m = R.reach(S, u); if (m.size) { sel = u; reachM = m; refresh(); card(u); return; } } sel = null; reachM = null; refresh(); card(u); if (whyNot(u)[0] === 'no' && (S.opts.mode === 'duo' || u.s === S.turn)) audio.sfx('error'); return; } clearSel(); }
$('endB').onclick = () => { if (!busy) { audio.sfx('click'); share({ a: 'end' }); endTurn(); } };
$('riteB').onclick = () => { if (busy) return; audio.sfx('click'); if (riteSel || !$('rites').hidden) return clearSel(); sel = null; reachM = null; card(null); const p = $('rites'); p.innerHTML = ''; for (const r of RITES[S.turn]) { const b = document.createElement('button'); b.innerHTML = `<span>${rN(r.id)}</span><span>${tr('cost', { n: r.cost })}</span><small>${rText(r.id)}</small>`; b.disabled = !R.riteOk(S, r); b.onclick = () => { audio.sfx('select'); riteSel = r.id; riteFirst = null; p.hidden = true; refresh(); hint(tr('pickTile', { n: rN(r.id) })); }; p.append(b); } p.hidden = false; refresh(); if (S.riteUsed) toast(tr('oneRite')); };

// ---------- Ton: zwei getrennte Schalter, überall gleich ----------
const applyAudio = () => audio.setVolumes({ music: opt.mOn ? opt.music : 0, sfx: opt.sOn ? opt.sfx : 0 });
const ICO = { mOn: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', sOn: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>' };
const sndHtml = () => `<div class="row">${['mOn', 'sOn'].map(k => `<button class="snd" data-snd="${k}"></button>`).join('')}</div>`;
function paintSnd() { document.querySelectorAll('[data-snd]').forEach(b => { const k = b.dataset.snd, on = opt[k], t = `${tr(k === 'mOn' ? 'set.music' : 'set.sfx')} ${tr(on ? 'set.on' : 'set.off')}`; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', t); b.innerHTML = `<svg viewBox="0 0 24 24">${ICO[k]}${on ? '' : '<path class="off" d="M3 3l18 18"/>'}</svg>${b.classList.contains('round') ? '' : `<span>${t}</span>`}`; }); }
document.addEventListener('click', e => { const b = e.target.closest?.('[data-snd]'); if (!b) return; const k = b.dataset.snd; opt[k] = !opt[k]; if (opt[k]) { const v = k === 'mOn' ? 'music' : 'sfx'; if (!opt[v]) opt[v] = 0.6; const i = $(k === 'mOn' ? 'sM' : 'sS'); if (i) i.value = opt[v]; } applyAudio(); store.set('opt', opt); paintSnd(); audio.sfx('click'); if (b.classList.contains('round')) toast(b.getAttribute('aria-label'), 1200); });

// ---------- Menüs ----------
const TUT = () => `<h2>${tr('help.t')}</h2>` + tr('help.p').map(([h, x]) => `<p><b>${h}:</b> ${x}</p>`).join('');
const roster = s => `<h3>${sN(s)}</h3>` + Object.entries(UNITS).filter(e => e[1].side === s).map(([t, D]) => `<div class="who"><canvas data-t="${t}"></canvas><strong>${uN(t)}</strong><span>${uText(t)} ${tr('lifeN', { n: D.hp })}. ${tr('moves', { n: D.mv, fly: D.fly })}. ${uA(t)}, ${uS(t)}.</span></div>`).join('');
const help = () => sheet(TUT() + roster('L') + roster('T') + `<button class="pri" data-a="ok">${tr('menu.ok')}</button>`);
// ---------- Sprache ----------
const langHtml = () => `<div class="row langs" role="group" aria-label="${tr('language')}">${Object.entries(LANGS).map(([k, o]) => `<button data-lang="${k}" lang="${k}" aria-pressed="${k === lang}">${o.name}</button>`).join('')}</div>`;
function applyLang() { document.querySelectorAll('[data-t]:not(canvas)').forEach(e => e.textContent = tr(e.dataset.t)); document.querySelectorAll('[data-al]').forEach(e => e.setAttribute('aria-label', tr(e.dataset.al))); paintSnd(); if (S && mode !== 'title') { refresh(); if (mode === 'play') sel ? card(sel) : (card(null), idleHint()); } }
let relang = null; document.addEventListener('click', e => { const b = e.target.closest?.('[data-lang]'); if (!b) return; setLang(b.dataset.lang); audio.sfx('click'); applyLang(); if (!$('sheet').hidden && relang) relang(); else if (mode === 'title') nav(); });
async function settings() { const n = { auto: tr('set.auto'), low: tr('set.low'), high: tr('set.high') }; let next; const again = new Promise(q => next = q); relang = () => next('lang'); const go = sheet(`<h2>${tr('menu.set')}</h2><strong>${tr('language')}</strong>${langHtml()}${sndHtml()}<label for="sM">${tr('set.volM')}<input id="sM" type="range" min="0" max="1" step=".05" value="${opt.music}"></label><label for="sS">${tr('set.volS')}<input id="sS" type="range" min="0" max="1" step=".05" value="${opt.sfx}"></label><strong>${tr('set.gfx')}</strong><div class="row">${Object.keys(n).map(k => `<button data-a="q_${k}" class="${opt.q === k ? 'on' : ''}">${n[k]}</button>`).join('')}</div><button class="pri" data-a="ok">${tr('menu.done')}</button>`, Object.fromEntries(Object.keys(n).map(k => ['q_' + k, b => { opt.q = k; b.parentNode.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); pr = maxPr(); shadows(k !== 'low'); resize(); store.set('opt', opt); }])));
  $('sM').oninput = $('sS').oninput = () => { opt.music = +$('sM').value; opt.sfx = +$('sS').value; opt.mOn = opt.music > 0 && (opt.mOn || document.activeElement === $('sM')); opt.sOn = opt.sfx > 0 && (opt.sOn || document.activeElement === $('sS')); paintSnd(); applyAudio(); store.set('opt', opt); }; $('sS').onchange = () => audio.sfx('signal'); const how = await Promise.race([go, again]); relang = null; if (how === 'lang') return settings(); if (mode === 'title') nav(); }
async function menu() { const nt = S.opts.mode === 'net', my = gen; if (!nt) paused = true; else net.away(true); for (;;) { const a = await sheet(`<h2>${tr('menu.pause')}</h2>${sndHtml()}<button class="pri" data-a="go">${tr('menu.go')}</button>${nt && net.role !== 'spec' ? `<button data-a="inv">${tr('net.room', { c: net.code })}</button>` : ''}<button data-a="help">${tr('menu.help')}</button><button data-a="set">${tr('menu.set')}</button>${mode === 'play' && S.opts.mode === 'duo' ? `<button data-a="cpu">${tr('menu.cpu')}</button>` : ''}<button data-a="quit">${tr(nt ? 'net.leave' : 'end.menu')}</button>${nt ? '' : `<p>${tr(mode === 'play' ? 'menu.saved' : 'menu.refight')}</p>`}`);
  if (my !== gen) return; if (a === 'help') await help(); else if (a === 'set') await settings(); else if (a === 'inv') await invite(true); else if (a === 'cpu') { S.opts = { mode: 'ai', me: 'L', level: store.get('lv') ?? 0 }; save(); paused = false; toast(tr('menu.cpuOk')); if (!busy) { clearSel(); after(); } else refresh(); return; } else { paused = false; net?.away(false); if (a === 'quit') title(); return; } } }
// Zurück-Taste der Android-App: erst das offene Fenster schließen, im Spiel das Menü zeigen. false = App verlassen
window.tideBack = () => { if (!$('sheet').hidden) { ['back', 'go', 'ok', 'menu'].map(a => $('sheet').querySelector(`[data-a="${a}"]`)).find(Boolean)?.click(); return true; } if (mode === 'title') return false; menu(); return true; };
$('menuB').onclick = $('pauseB').onclick = () => { audio.sfx('click'); menu(); };
async function setup() { let me = 'L', lv = store.get('lv') ?? 0; const lvN = tr('setup.lv'); const pick_ = (b, c) => b.parentNode.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)) || c(); const a = await sheet(`<h2>${tr('menu.ai')}</h2><strong>${tr('setup.side')}</strong><div class="row"><button data-a="L" class="on">${sN('L')}</button><button data-a="T">${sN('T')}</button></div><strong>${tr('setup.level')}</strong><div class="row">${lvN.map((n, i) => `<button data-a="l${i}" class="${i === lv ? 'on' : ''}">${n}</button>`).join('')}</div><div class="row"><button data-a="go" class="pri">${tr('setup.go')}</button><button data-a="back">${tr('fight.back')}</button></div>`, { L: b => pick_(b, () => me = 'L'), T: b => pick_(b, () => me = 'T'), l0: b => pick_(b, () => lv = 0), l1: b => pick_(b, () => lv = 1), l2: b => pick_(b, () => lv = 2) }); if (a === 'go') { store.set('lv', lv); start({ mode: 'ai', me, level: lv }); } }
// ---------- Online ----------
const inApp = () => !!window.claude;
async function online(code = '', spec = false, auto = false) {
  if (inApp()) { const u = code ? roomURL(code, spec) : PLAY_URL; await sheet(`<h2>${tr('menu.net')}</h2><p>${tr('net.here')}</p><a class="btn" href="${u}" target="_blank" rel="noopener">${tr('net.open')}</a><p>${esc(u)}</p><button data-a="back">${tr('fight.back')}</button>`); return; }
  let side = 'L'; const last = store.get('name') || ''; const p = sheet(`<h2>${tr('menu.net')}</h2>${code ? `<p>${tr('net.invited', { c: esc(code) })}</p>` : ''}<label for="oN">${tr('net.name')}<input class="tx" id="oN" maxlength="16" autocomplete="nickname" value="${esc(last)}"></label>
   ${code ? `<div class="row"><button class="pri" data-a="join">${tr('net.join')}</button><button data-a="watch">${tr('net.watch')}</button></div>` : `<strong>${tr('setup.side')}</strong><div class="row"><button data-a="L" class="on">${sN('L')}</button><button data-a="T">${sN('T')}</button></div><button class="pri" data-a="host">${tr('net.host')}</button><p>${tr('net.or')}</p><label for="oC">${tr('net.code')}<input class="tx" id="oC" maxlength="8" autocomplete="off" autocapitalize="characters"></label><div class="row"><button data-a="join">${tr('net.join')}</button><button data-a="watch">${tr('net.watch')}</button></div>`}
   <p id="oE" role="status"></p>${code && /Android/.test(navigator.userAgent) && !window.TideApp ? `<a class="btn" href="${appURL(code, spec)}">${tr('net.app')}</a>` : ''}<button data-a="back">${tr('fight.back')}</button>`, { L: b => { side = 'L'; on(b); }, T: b => { side = 'T'; on(b); }, host: () => go('host'), join: () => go('play'), watch: () => go('watch') });
  const on = b => b.parentNode.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)), info = x => { if ($('oE')) $('oE').textContent = x; };
  const go = async how => { const nm = $('oN').value.trim().slice(0, 16) || (how === 'watch' ? tr('net.guest') : ''); if (!nm) return info(tr('net.eName')); const c = code || normCode($('oC')?.value || ''); if (how !== 'host' && !c) return info(tr('net.eCode')); store.set('name', nm); net?.close(); info(tr('net.connecting')); const n = net = new Net(hooks(n0 => n0 === net), nm); try { how === 'host' ? await n.host(side) : await n.join(c, how === 'watch', () => info(tr('net.searching', { c }))); if (net === n && how !== 'host' && S?.opts.mode !== 'net') info(tr('net.waiting')); } catch (e) { if (net === n) { net = null; n.close(); info(tr('net.' + (e.key || 'eNet'), { c })); } return; } if (net === n && how === 'host') { S = null; invite(); } };
  if (auto && last) go(spec ? 'watch' : 'play'); if (await p === 'back') { net?.close(); net = null; if (mode !== 'title') title(); } }
// Einladung zeigen; schließt sich von selbst, sobald das Gegenüber da ist
async function invite(inGame = false) { const n = net, row = (l, w) => `<strong>${tr(l)}</strong><div class="row lk"><input class="tx" readonly value="${esc(roomURL(n.code, w))}" aria-label="${tr(l)}"><button data-c="${w ? 1 : 0}">${tr(navigator.share ? 'net.share' : 'net.copy')}</button></div>`;
  const p = sheet(`<h2>${tr('net.room', { c: n.code })}</h2><p>${tr('net.invite')}</p>${row('net.play', false)}${row('net.spec', true)}${inGame ? '' : `<p><b>${tr('net.waiting')}</b></p>`}<button data-a="back">${tr(inGame ? 'fight.back' : 'net.close')}</button>`);
  $('sheet').querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { const u = roomURL(n.code, b.dataset.c === '1'); try { if (navigator.share) return await navigator.share({ title: 'Tidenlicht', url: u }); await navigator.clipboard.writeText(u); b.textContent = tr('net.copied'); } catch { b.parentNode.querySelector('input').select(); } });
  if (await p === 'back' && !inGame) { net?.close(); net = null; title(); } }
const hooks = live => ({
  start: (st, n) => { if (!live(n)) return; if (n.role === 'host' && !st) st = S?.opts.mode === 'net' && !S.winner ? S : R.newGame({ mode: 'net', host: n.hostSide }); if (n.role === 'host') { n.reset(); n.send({ k: 'start', S: st }); } if (n.role !== 'spec' && n.foe) toast(tr('net.joined', { n: n.foe })); start(null, st); },
  state: () => S, arena: () => arena, frame: (m, n) => { if (live(n)) arena?.apply?.(m); },
  lost: n => { if (!live(n)) return; const c = n.code, sp = n.role === 'spec'; net = null; n.close(); title(); sheet(`<h2>${tr('net.room', { c })}</h2><p>${tr('net.lost')}</p><button class="pri" data-a="re">${tr('net.again')}</button><button data-a="menu">${tr('end.menu')}</button>`).then(a => a === 're' && online(c, sp, true)); },
  gone: n => { if (!live(n)) return; gen++; closeArena(); tweens.clear(); $('veil').classList.remove('on'); mode = 'play'; busy = true; $('hud').hidden = $('dock').hidden = $('menuB').hidden = $('sndB').hidden = false; if (S) { syncViews(); shownPhi = S.phi; focus = null; zoomT = 1; refresh(); } invite().then(() => { }); toast(tr('net.foeGone', { n: n.foe }), 6000); },
  hold: (on, who, n) => { if (!live(n) || !arena) return; arena.hold = on; if (on) toast(tr('net.away', { n: who }), 4000); },
  full: () => toast(tr('net.full'), 4000), wait: who => toast(tr('net.ready', { n: who }), 3000), specs: c => toast(tr('net.watching', { n: c }), 2000) });
function nav() { let sv = store.get('save'); if (sv && sv.opts?.mode !== 'ai' && sv.opts?.mode !== 'duo') { sv = null; store.set('save', null); }
  $('nav').innerHTML = `${sv?.v === 1 ? `<button class="pri" id="nC">${tr('menu.cont')}</button>` : ''}<button ${sv ? '' : 'class="pri"'} id="nA">${tr('menu.ai')}</button>${inApp() && !PLAY_URL ? '' : `<button id="nN">${tr('menu.net')}</button>`}<button id="nD">${tr('menu.duo')}</button><div class="row"><button id="nH">${tr('menu.help')}</button><button id="nS">${tr('menu.set')}</button></div>${sndHtml()}${langHtml()}`; paintSnd();
  const b = (i, f) => $(i) && ($(i).onclick = () => { audio.sfx('click'); f(); }); b('nC', () => start(null, sv)); b('nA', setup); b('nN', () => online()); b('nD', () => start({ mode: 'duo' })); b('nH', help); b('nS', settings); }
function title() {
  net?.close(); net = null; gen++; closeArena(); tweens.clear(); mode = 'title'; busy = true; focus = null; zoomT = 1; $('veil').classList.remove('on'); $('hud').hidden = $('dock').hidden = $('menuB').hidden = $('sndB').hidden = true; $('title').hidden = false; $('sheet').hidden = true; S = R.newGame({ mode: 'demo' }); shownPhi = S.phi; syncViews(); audio.setMusic('title'); nav(); }
async function start(o, saved) {
  const my = ++gen; $('title').hidden = true; $('sheet').hidden = true; S = saved || R.newGame(o); shownPhi = S.phi; mode = 'play'; paused = false; busy = true; focus = null; az.t = az.v = (mySide() === 'T' ? Math.PI : 0) + 0.26; zoomT = 1; zoom = 0.75; syncViews(); $('hud').hidden = $('dock').hidden = $('menuB').hidden = $('sndB').hidden = false; audio.setMusic('board'); refresh();
  closeArena(); tweens.clear(); $('veil').classList.remove('on'); if (S.opts.mode !== 'net' && !store.get('seenHelp') && !Q.has('test')) { store.set('seenHelp', 1); await help(); if (my !== gen) return; } if (S.opts.mode === 'net') { if (!mySide()) toast(tr('begin.spec')); } else toast(tr(saved ? 'begin.back' : S.opts.mode === 'duo' ? 'begin.duo' : 'begin.' + mySide())); await wait(400); if (my === gen) { busy = false; after(); } }
// Sicherheitsnetz: Bricht ein Ablauf unerwartet ab, wird das Brett neu aufgebaut, statt gesperrt zu bleiben.
addEventListener('unhandledrejection', e => { console.error(e.reason); if (mode !== 'play' || !S || arena) return; gen++; tweens.clear(); syncViews(); shownPhi = S.phi; focus = null; zoomT = 1; $('sheet').hidden = true; paused = busy = false; after(); });
addEventListener('pointerdown', () => { audio.init(); applyAudio(); }, { capture: true }); addEventListener('keydown', () => { audio.init(); applyAudio(); }, { once: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.suspend(); save(); if (net) net.away(true); else if (arena?.go && !paused && $('sheet').hidden && !Q.has('test')) menu(); } else { audio.resume(); if (net && $('sheet').hidden) net.away(false); net?.wake(); } }); document.addEventListener('contextmenu', e => e.preventDefault());
window.claude?.hot?.snapshot?.(() => ({ S: S && S.opts.mode !== 'demo' && S.opts.mode !== 'net' && !S.winner ? S : null }));

// ---------- Laden ----------
(async () => {
  applyLang(); const need = { harpunier: 2, funken: 2, qualle: 2, graetling: 2 }, all = Object.keys(UNITS); let n = 0;
  for (const t of all) { for (let k = 0; k < (need[t] || 1); k++) { const g = figures[t].build(); (pool[t] ||= []).push(g); if (!portraits[t]) portrait(t, g); } $('load').textContent = tr('loading', { p: Math.round(++n / all.length * 100) }); await new Promise(r => setTimeout(r)); }
  resize(); title(); $('gl').style.opacity = 1; const h = window.claude?.hot?.data?.S; if (h) start(null, h); { const c = normCode(Q.get('raum') || Q.get('room') || ''); if (c) online(c, Q.get('zuschauen') === '1'); }
  if (Q.has('test')) { SPEED = +(Q.get('speed') ?? 0.05); window.G = { get net() { return net; }, online, brain, autoFight, run(f) { arena.human = f; }, get S() { return S; }, get arena() { return arena; }, get busy() { return busy; }, get mode() { return mode; }, R, start, title, tap, hasTouch, get sel() { return sel; }, draw, tick, cam, views, ren, inputs, refresh, createFight, DT, set speed(v) { SPEED = v; }, render(dt = 0.016) { T += dt; tick(dt); draw(dt); }, screen(h, y = 0) { const p = new THREE.Vector3(hexPos(h).x, y, hexPos(h).z).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; } }; document.title = 'ready'; }
  if (!Q.has('still')) requestAnimationFrame(frame);
})();
