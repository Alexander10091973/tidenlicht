// Partikel, Bodenringe und Geschosse. Alles vorab angelegt und wiederverwendet.
import { THREE, G, M, add, bake, figureMaterials } from './kit.js';
export const COL = { light: 0xffd27a, spark: 0xffa43a, harpoon: 0xdfe8ea, harpoonBig: 0xffd27a, feather: 0xe8f4ff, orb: 0x6dffe2, pearl: 0xff7ad0, venom: 0xa6ff4d, rock: 0x9fb4b0, ground: 0xe8d6a8, wind: 0xd6f1ff, water: 0x7fe9ff, zap: 0xff8ae0, mine: 0xfff0d8, ink: 0x3a1a5c };
class Cloud {
  constructor(scene, n, additive) {
    this.n = n; this.k = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n); this.d = Array.from({ length: n }, () => ({ l: 0 }));
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.u = { px: { value: 600 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 col;attribute float size;uniform float px;varying vec4 v;void main(){v=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*px/-p.z;}',
      fragmentShader: `varying vec4 v;void main(){float d=length(gl_PointCoord-.5)*2.;float a=${additive ? 'pow(max(1.-d,0.),1.8)*1.5' : 'smoothstep(1.,.25,d)'};if(a<.01)discard;gl_FragColor=vec4(v.rgb,v.a*a);}` });
    this.m = new THREE.Points(g, m); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); this.t = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, col, size, life, o = {}) { const i = this.k = (this.k + 1) % this.n, d = this.d[i]; this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.t.set(col); this.c.set([this.t.r, this.t.g, this.t.b, 1], i * 4); d.vx = vx; d.vy = vy; d.vz = vz; d.l = d.L = life; d.s = size; d.g = o.g ?? 0; d.dr = o.drag ?? 1.5; d.gr = o.grow ?? -0.6; d.a = o.a ?? 1; }
  update(dt) { for (let i = 0; i < this.n; i++) { const d = this.d[i]; if (d.l <= 0) { if (this.s[i]) this.s[i] = 0; continue; } d.l -= dt; const u = Math.max(0, d.l / d.L), k = Math.exp(-d.dr * dt); d.vx *= k; d.vz *= k; d.vy = d.vy * k - d.g * dt; const j = i * 3; this.p[j] += d.vx * dt; this.p[j + 1] = Math.max(0.04, this.p[j + 1] + d.vy * dt); this.p[j + 2] += d.vz * dt; this.s[i] = d.l <= 0 ? 0 : d.s * (1 + d.gr * (1 - u)); this.c[i * 4 + 3] = d.a * Math.min(1, u * 1.8); }
    this.g.attributes.position.needsUpdate = this.g.attributes.col.needsUpdate = this.g.attributes.size.needsUpdate = true; }
}
const RINGF = 'varying vec2 v;uniform vec3 c;uniform float a,w,f;void main(){float d=length(v);if(d>1.)discard;float r=smoothstep(1.-w,1.-w*.3,d)*smoothstep(1.,.97,d);gl_FragColor=vec4(c,(r+f*(.35+.65*d))*a);}';
export class Fx {
  constructor(scene) {
    this.scene = scene; this.glow = new Cloud(scene, 520, true); this.smoke = new Cloud(scene, 180, false); this.shake = 0;
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, a: { value: 0 }, w: { value: 0.2 }, f: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: RINGF })); m.visible = false; m.renderOrder = 4; m.userData.l = 0; scene.add(m); return m; }); this.rk = 0;
  }
  ring(x, z, r0, r1, col, life = 0.5, o = {}) { const m = this.rings[this.rk = (this.rk + 1) % this.rings.length], d = m.userData; d.l = d.L = life; d.r0 = r0; d.r1 = r1; d.a = o.a ?? 0.9; m.material.uniforms.c.value.set(col); m.material.uniforms.w.value = o.w ?? 0.25; m.material.uniforms.f.value = o.f ?? 0; m.position.set(x, 0.07, z); m.visible = true; }
  burst(x, y, z, col, n = 14, sp = 5, size = 0.5, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(), s = sp * (0.35 + Math.random() * 0.65), h = (o.up ?? 0.6) * s * u; (o.smoke ? this.smoke : this.glow).emit(x, y, z, Math.cos(a) * s, h, Math.sin(a) * s, col, size * (0.6 + Math.random() * 0.7), (o.life ?? 0.5) * (0.6 + Math.random() * 0.6), { g: o.g ?? 6, drag: o.drag ?? 2.5, grow: o.grow ?? -0.5, a: o.a ?? 1 }); } }
  puff(x, y, z, col = 0xbfd0cc, n = 8, sp = 2, size = 1, o = {}) { this.burst(x, y, z, col, n, sp, size, { smoke: true, g: -0.4, life: 0.9, grow: 1.2, a: 0.4, ...o }); }
  cone(x, y, z, f, arc, len, col, n, size = 0.7) { for (let i = 0; i < n; i++) { const a = f + (Math.random() * 2 - 1) * arc, s = len * (2 + Math.random() * 1.4); this.glow.emit(x, y, z, Math.sin(a) * s, Math.random() * 1.2, Math.cos(a) * s, col, size * (0.7 + Math.random()), 0.42, { drag: 3.2, g: -1, grow: 1.1 }); } }
  update(dt, px) { this.glow.u.px.value = this.smoke.u.px.value = px; this.glow.update(dt); this.smoke.update(dt); this.shake = Math.max(0, this.shake - dt * 2.4); for (const m of this.rings) { const d = m.userData; if (d.l <= 0) { m.visible = false; continue; } d.l -= dt; const u = 1 - Math.max(0, d.l / d.L), e = 1 - (1 - u) ** 3; m.scale.setScalar(d.r0 + (d.r1 - d.r0) * e); m.material.uniforms.a.value = d.a * (1 - u); } }
}
// ---------- Geschosse ----------
let lib; const mats = () => lib.mats;
function make(kind) {
  const g = new THREE.Group(), gl = (c, e = 1.4, o = {}) => M(c, { e, r: 0.4, ...o });
  if (kind === 'light') { add(g, G.ball(0.17, 10, 8), gl(0xfff0c0, 2), [0, 0, 0], [0, 0, 0], [1, 1, 2.6]); add(g, G.ring(0.27, 0.035, 14, 6), gl(0xffc46b, 1.4)); }
  else if (kind === 'spark') { add(g, G.gem(0.17), gl(0xffd890, 2)); for (let i = 0; i < 6; i++) add(g, G.cone(0.035, 0.45, 4), gl(0xffa43a, 1.6), [0, 0, 0], [i * 1.05, i * 2.1, i]); }
  else if (kind === 'harpoon' || kind === 'harpoonBig') { const b = kind !== 'harpoon', k = b ? 1.35 : 1, st = M(0xcfd9dc, { m: 0.8, r: 0.3 }); add(g, G.cyl(0.04 * k, 0.04 * k, 1.5 * k, 8), M(0x7a5234), [0, 0, -0.3], [Math.PI / 2, 0, 0]); add(g, G.cone(0.13 * k, 0.45 * k, 4), b ? gl(0xffc46b, 1.2) : st, [0, 0, 0.6 * k], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) add(g, G.cone(0.05 * k, 0.32 * k, 4), st, [0.12 * s * k, 0, 0.36 * k], [-Math.PI / 2, 0, 0.5 * s]); add(g, G.ring(0.08, 0.025, 10, 5), M(0xc8963e, { m: 0.8, r: 0.3 }), [0, 0, -0.9]); }
  else if (kind === 'feather') { add(g, G.plate([[0, -0.45], [0.1, -0.25], [0.12, 0.15], [0, 0.5], [-0.12, 0.15], [-0.1, -0.25]], 0.02, 0.008), M(0xf2f6f8, { c2: 0x6f8ea3, e: 0.25 }), [0, 0, 0], [Math.PI / 2, 0, 0]); add(g, G.cyl(0.015, 0.02, 1, 5), M(0xd9cfae), [0, 0.02, 0], [Math.PI / 2, 0, 0]); }
  else if (kind === 'orb') { add(g, G.ball(0.2, 12, 9), gl(0xb8fff0, 1.6)); add(g, G.ball(0.33, 12, 9), gl(0x3fe0c8, 0.8, { o: 0.35 })); for (let i = 0; i < 3; i++) add(g, G.tube([[0, 0, -0.15], [Math.sin(i * 2.1) * 0.2, Math.cos(i * 2.1) * 0.2, -0.5], [0, 0, -0.9]], u => 0.05 * (1 - u * 0.9), 8, 5), gl(0x5dfbe0, 1)); }
  else if (kind === 'pearl') { add(g, G.ball(0.15, 10, 8), gl(0xffc6ee, 1.4)); add(g, G.ball(0.25, 10, 8), gl(0xff4fc0, 0.7, { o: 0.35 })); }
  else if (kind === 'venom') { add(g, G.ball(0.2, 10, 8), gl(0xb8ff5a, 1.1), [0, 0, 0], [0, 0, 0], [1, 1, 1.7]); add(g, G.ball(0.1, 8, 6), gl(0xd8ff9a, 1.2), [0.1, 0.05, -0.4]); add(g, G.ball(0.07, 8, 6), gl(0xd8ff9a, 1.2), [-0.08, 0.02, -0.6]); }
  else if (kind === 'rock') { add(g, G.rock(0.45, 1, 0.3, 3), M(0x4f6a70, { c2: 0x2b4048, r: 0.9 })); for (let i = 0; i < 4; i++) add(g, G.tube([[0, 0, 0], [0.05, 0.2, 0], [0.12, 0.34, 0.05]], u => 0.06 * (1 - u * 0.5), 5, 5), M(0xff6f91, { e: 0.4 }), [Math.sin(i * 1.7) * 0.32, Math.cos(i * 1.7) * 0.3, 0.1], [0, 0, -i * 1.7]); }
  else if (kind === 'mine') { const br = M(0xc8963e, { m: 0.8, r: 0.35 }); add(g, G.lathe([[0, 0], [0.42, 0.04], [0.48, 0.16], [0.34, 0.32], [0.12, 0.4], [0, 0.42]], 16), br); add(g, G.ball(0.11, 10, 8), gl(0xff5a3a, 1.8), [0, 0.42, 0]); for (let i = 0; i < 8; i++) add(g, G.cone(0.06, 0.18, 6), M(0x3b4449, { m: 0.7, r: 0.4 }), [Math.cos(i * 0.785) * 0.48, 0.16, Math.sin(i * 0.785) * 0.48], [0, -i * 0.785, -Math.PI / 2]); }
  return bake(g, mats()).root;
}
export class Shots {
  constructor(scene) { lib ||= { mats: figureMaterials(), proto: {} }; this.scene = scene; this.live = new Map(); this.free = {}; }
  get(id, kind) { let m = this.live.get(id); if (!m) { m = (this.free[kind] ||= []).pop() || (lib.proto[kind] ||= make(kind)).clone(); m.userData.kind = kind; m.visible = true; this.scene.add(m); this.live.set(id, m); } m.userData.seen = true; return m; }
  sweep() { for (const [id, m] of this.live) { if (!m.userData.seen) { m.visible = false; this.live.delete(id); this.free[m.userData.kind].push(m); } m.userData.seen = false; } }
}
