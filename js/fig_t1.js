// Tiefenvolk, Gruppe 1: Anglerin (Anführerin), Grätling, Quallenpriesterin.
import { THREE, M, G, joint, add, pair, bake, ease } from './kit.js';

// ---------- Kleine Mathe-Helfer ----------
const TAU = Math.PI * 2, { sin, cos, abs, max, min, PI, sqrt } = Math;
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const sm = (p, a, b) => { const k = sat((p - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const rnd = i => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const UP = new THREE.Vector3(0, 1, 0);

// ---------- Geometrie-Helfer ----------
// Sparsame Unterteilung: Q staffelt die Auflösung je Figur, kleine Teile bekommen automatisch weniger Dreiecke.
let Q = 1;
const lod = (n, lo) => max(lo, Math.round(n * Q));
const tube = (p, r, s = 10, d = 6) => G.tube(p, r, lod(s, min(s, 3)), lod(d, d > 5 ? 4 : 3));
const ring = (R, r, s = 12, d = 5, arc) => G.ring(R, r, lod(s, 7), lod(d, 3), arc);
const ball = (r, s = 8, t = 6) => r < 0.013 ? G.gem(r * 1.1, 0) : G.ball(r, lod(s, 5), lod(t, 4));
// Parametrische Fläche; closed verschweißt die Naht (weiche Normalen), poles glättet die Pole.
function sheet(nu, nv, fn, closed = false, poles = false) {
  const pos = [], idx = [], p = new THREE.Vector3(), w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { fn(i / nu, j / nv, p); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = a + w;
    if (!(poles && j === 0)) idx.push(a, b, a + 1);
    if (!(poles && j === nv - 1)) idx.push(b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, avg = ids => { let x = 0, y = 0, z = 0; for (const i of ids) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of ids) n.setXYZ(i, x / l, y / l, z / l); };
  if (closed) for (let j = 0; j <= nv; j++) avg([j * w, j * w + nu]);
  if (poles) for (const j of [0, nv]) avg(Array.from({ length: w }, (_, i) => j * w + i));
  return g;
}
// Organischer Körper: Ellipsoid mit freier Verformung, Naht hinten.
const blob = (rx, ry, rz, nu = 20, nv = 14, fn) => sheet(lod(nu, 5), lod(nv, 4), (u, v, p) => {
  const a = PI + u * TAU, t = v * PI; p.set(sin(a) * sin(t) * rx, cos(t) * ry, cos(a) * sin(t) * rz); fn && fn(p);
}, true, true);
// Gebogener Zahn / Kralle / Stachel, Basis bei y = 0, biegt sich nach +z.
const fang = (len, r, bend = 0.2, seg = 5) => G.warp(new THREE.ConeGeometry(r, len, len < 0.06 ? 3 : min(seg, 4), len > 0.1 ? 2 : 1, true).translate(0, len / 2, 0), v => { const k = v.y / len; v.z += bend * len * k * k; });
const aimed = (parent, geo, mat, pos, dir, scl = 1) => { const m = add(parent, geo, mat, pos, [0, 0, 0], scl); m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(...dir).normalize()); return m; };
const grp = (parent, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); g.scale.set(...scl); parent.add(g); return g; };
const taper = (a, b, k = 1) => u => mix(a, b, u ** k);
// Fächerflosse in der XY-Ebene: Haut zwischen Strahlen, eingezogener Rand, Strahlen ragen heraus.
function fan(parent, o, mm, mr, pos, rot = [0, 0, 0], scl = [1, 1, 1]) {
  const { n, a0, a1, r0 = 0.03, R, sc = 0.18, cup = 0.15, over = 1.1, rr = 0.01 } = o, g = grp(parent, pos, rot, scl);
  const at = (u, k, p) => { const a = mix(a0, a1, u), r = mix(r0, R(u), k); p.set(cos(a) * r, sin(a) * r, cup * r * r / max(R(u), 0.01)); return p; };
  add(g, sheet((n - 1) * 2, 3, (u, v, p) => at(u, v * (1 - sc * abs(sin(PI * (n - 1) * u)) ** 0.8), p)), mm);
  const q = new THREE.Vector3();
  if (mr) for (let i = 0; i < n; i++) { const u = i / (n - 1), P = [0, 0.5, over].map(k => { at(u, k, q); return [q.x, q.y, q.z]; }); add(g, tube(P, taper(rr, rr * 0.25), 3, 4), mr); }
  return g;
}
// Greifende Hand um eine Stange entlang Y.
function gripHand(parent, skin, claw, R = 0.026, s = 1, side = -1, n = 4) {
  const g = grp(parent, [0, 0, 0], [0, 0, 0], [side * s, s, s]);
  add(g, blob(0.032, 0.066, 0.05, 10, 8), skin, [R + 0.02, 0, -0.012]);
  for (let i = 0; i < n; i++) {
    const y = 0.05 - i * 0.1 / (n - 1);
    add(g, ring(R + 0.014, 0.0165, 9, 5, 4.1), skin, [0, y, 0], [PI / 2, 0, 0.1]);
    add(g, ball(0.021, 6, 5), skin, [R + 0.012, y, 0.024]);
    aimed(g, fang(0.05, 0.011, 0.2), claw, [-R - 0.012, y, -0.022], [0.5, 0, -1]);
  }
  add(g, tube([[R + 0.02, 0.04, -0.03], [R * 0.2, 0.072, -R - 0.022], [-R - 0.01, 0.068, -0.004]], taper(0.02, 0.012), 6, 5), skin);
  return g;
}
// Offene Hand, zeigt entlang -Y, Handfläche nach +z.
function openHand(parent, skin, claw, pos, rot, s = 1, side = 1, n = 4, spread = 0.75, curl = 0.05, web) {
  const g = grp(parent, pos, rot, [side * s, s, s]), len = 0.13, tips = [];
  add(g, blob(0.05, 0.062, 0.03, 10, 8), skin, [0, -0.03, 0]);
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * spread, L = len * (1 - 0.25 * abs(i / (n - 1) - 0.42)), d = [sin(a), -cos(a)], b = [d[0] * 0.05, -0.03 + d[1] * 0.04, 0];
    const P = k => [b[0] + d[0] * L * k, b[1] + d[1] * L * k, curl * k * k + 0.012 * sin(PI * k)];
    add(g, tube([b, P(0.4), P(0.7), P(1)], u => mix(0.0175, 0.01, u) * (1 + 0.25 * sin(u * 13) ** 2), 7, 5), skin);
    aimed(g, fang(0.055, 0.0105, 0.25), claw, P(0.97), [d[0], d[1], curl * 5]); tips.push(b, P(0.6));
  }
  if (web) add(g, sheet((n - 1) * 3, 2, (u, v, p) => { const k = min(n - 2, Math.floor(u * (n - 1))), f = u * (n - 1) - k, A = tips[k * 2], B = tips[k * 2 + 1], C = tips[k * 2 + 2], D = tips[k * 2 + 3], q = v * (1 - 0.45 * sin(PI * f)); p.set(mix(mix(A[0], B[0], q), mix(C[0], D[0], q), f), mix(mix(A[1], B[1], q), mix(C[1], D[1], q), f), mix(mix(A[2], B[2], q), mix(C[2], D[2], q), f)); }), web);
  add(g, tube([[0.03, -0.02, 0.005], [0.075, -0.045, 0.03], [0.085, -0.085, 0.055]], taper(0.018, 0.011), 5, 5), skin);
  aimed(g, fang(0.045, 0.0105, 0.2), claw, [0.085, -0.083, 0.054], [0.1, -1, 0.5]);
  return g;
}

// ---------- Posen-Helfer (ohne Speicherzuweisung) ----------
const vd = new THREE.Vector3(), vp = new THREE.Vector3(), ve = new THREE.Vector3(), vz = new THREE.Vector3(), vx = new THREE.Vector3(), mB = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
// Zwei-Knochen-IK: a/b zeigen in Ruhe nach -Y. Ziel und Polrichtung im Raum des Elternteils von a. s = 1: Ellbogen, -1: Knie.
function reach(a, b, L1, L2, x, y, z, px, py, pz, s = 1) {
  vd.set(x, y, z).sub(a.position); let l = vd.length() || 1e-4; vd.multiplyScalar(1 / l); l = min(max(l, abs(L1 - L2) + 0.02), (L1 + L2) * 0.998);
  vp.set(px, py, pz).addScaledVector(vd, -(px * vd.x + py * vd.y + pz * vd.z)).normalize();
  const ca = sat(((L1 * L1 + l * l - L2 * L2) / (2 * L1 * l) + 1) / 2) * 2 - 1, sa = sqrt(1 - ca * ca), be = PI - Math.acos(min(1, max(-1, (L1 * L1 + L2 * L2 - l * l) / (2 * L1 * L2))));
  ve.copy(vd).multiplyScalar(ca).addScaledVector(vp, sa); vz.copy(vd).multiplyScalar(sa * s).addScaledVector(vp, -ca * s); ve.negate(); vx.crossVectors(ve, vz);
  a.quaternion.setFromRotationMatrix(mB.makeBasis(vx, ve, vz)); b.rotation.set(-be * s, 0, 0);
}
// Richtet ein gehaltenes Teil unabhängig von der Armkette aus.
function level(part, x, y, z, a, b, c, d) { qa.copy(a.quaternion); b && qa.multiply(b.quaternion); c && qa.multiply(c.quaternion); d && qa.multiply(d.quaternion); part.quaternion.copy(qa.invert()).multiply(qb.setFromEuler(eu.set(x, y, z))); }

// ---------- Farben ----------
const GLOWC = 0x5dfbe0, GLOWM = 0xff4fc0;
const bone = M(0xc2b283, { c2: 0xf0e6c4, r: 0.55 }), tooth = M(0xe9dfb8, { c2: 0xfffbe6, r: 0.3, e: 0.12 }), dark = M(0x120c1c, { r: 0.25 });
const cy = M(0x12d6be, { e: 0.75, r: 0.3 }), cyHot = M(0x22ecd2, { e: 1.0, r: 0.2 }), cySoft = M(0x1fbfae, { e: 0.6, r: 0.4 }), mg = M(0xff1c98, { e: 0.8, r: 0.3 }), mgSoft = M(0xd82a90, { e: 0.6, r: 0.4 });
const coral = M(0xe03c68, { c2: 0xff6f91, r: 0.5 });
const glint = M(0xffffff, { e: 1.6, r: 0.1 });

// =====================================================================
// ANGLERIN
// =====================================================================
const AL = 0.29;
function buildAnglerin() {
  Q = 0.45;
  const root = new THREE.Group(), body = joint(root, 'body');
  const skirt = joint(body, 'skirt', 0, 0.94, 0), torso = joint(body, 'torso', 0, 0.94, 0);
  const head = joint(torso, 'head', 0, 0.4, 0.05), jaw = joint(head, 'jaw', 0, 0.06, 0.02), lure = joint(head, 'lure', 0, 0.42, 0.2), lureTip = joint(lure, 'lureTip', 0, 0.36, -0.02);
  const armL = joint(torso, 'armL', 0.2, 0.31, 0), foreL = joint(armL, 'foreL', 0, -AL, 0), armR = joint(torso, 'armR', -0.2, 0.31, 0), foreR = joint(armR, 'foreR', 0, -AL, 0), staff = joint(foreR, 'staff', 0, -AL, 0);
  const capeL = joint(torso, 'capeL', 0.13, 0.34, -0.13), capeR = joint(torso, 'capeR', -0.13, 0.34, -0.13);
  const skin = M(0x5f8fc0, { c2: 0x2e2468, r: 0.36 }), skinD = M(0x241a50, { c2: 0x3f3a88, r: 0.4 }), claw = M(0xff8aa4, { r: 0.35 });
  const violet = M(0x5f2b96, { c2: 0x35185e, r: 0.5 }), plum = M(0x9c2a78, { c2: 0x541c5c, r: 0.5 }), under = M(0x1a6a70, { c2: 0x102a3c, r: 0.6 }), ray = M(0xd07ad0, { c2: 0x8d57b8, r: 0.4, e: 0.12 }), gold = M(0xd9b46a, { m: 0.7, r: 0.35 });

  // --- Robe: vier Lagen aus Flossenhaut mit Strahlen ---
  const rad = v => 0.135 + 0.4 * v ** 1.45 + 0.05 * v ** 8;
  const layer = (o) => sheet(o.nu, o.nv, (u, v, p) => {
    const a = PI + (u - 0.5) * (TAU - 2 * o.gap) + PI * (o.gap ? 1 : 0), s = 1 - o.sc * abs(sin(o.k * a / 2)) ** 1.2 * v ** 5, y = v * o.len * s, vv = y / 0.94;
    const r = rad(vv) + o.off + 0.028 * vv * cos(o.k * a) + (o.flare || 0) * v ** 3; p.set(sin(a) * r, -y, cos(a) * r * 0.96);
  }, !o.gap);
  add(skirt, layer({ nu: 24, nv: 4, gap: 0, len: 0.935, sc: 0.02, k: 12, off: -0.02 }), under);
  add(skirt, layer({ nu: 56, nv: 5, gap: 0.42, len: 0.87, sc: 0.16, k: 14, off: 0.02 }), violet);
  add(skirt, layer({ nu: 44, nv: 4, gap: 0.62, len: 0.52, sc: 0.3, k: 11, off: 0.045, flare: 0.05 }), plum);
  add(skirt, layer({ nu: 48, nv: 3, gap: 0, len: 0.92, sc: 0.13, k: 12, off: 0.03, flare: 0.07 }), M(GLOWC, { c2: 0x5a3fb0, o: 0.26, e: 0.4, r: 0.25 }));
  const rib = (a, len, off, r, mat, k, n = 7) => add(skirt, tube(Array.from({ length: n }, (_, i) => { const v = i / (n - 1), vv = v * len / 0.94, q = rad(vv) + off + 0.028 * vv * cos(k * a) + 0.02 * v ** 6; return [sin(a) * q, -v * len, cos(a) * q * 0.96]; }), taper(r, r * 0.35), 7, 4), mat);
  for (let i = 1; i < 14; i++) rib(i * TAU / 14, 0.9, 0.027, 0.012, ray, 14);
  for (let i = 1; i < 11; i++) { rib(i * TAU / 11, 0.56, 0.055, 0.011, coral, 11, 5); }
  for (const s of [-1, 1]) { rib(s * 0.42, 0.84, 0.028, 0.017, coral, 14); rib(s * 0.62, 0.5, 0.052, 0.014, cySoft, 11, 5); }
  // Leuchtpunkte in der vorderen Bahn und am Saum
  for (let i = 0; i < 5; i++) { const v = 0.3 + i * 0.14; add(skirt, ball(0.012 + 0.005 * i, 7, 6), cy, [0, -v * 0.94, (rad(v) - 0.015) * 0.96 + 0.026 * v]); }
  for (let i = 1; i < 14; i++) { const a = i * TAU / 14, r = rad(0.74) + 0.05; add(skirt, ball(0.016, 6, 5), cy, [sin(a) * r, -0.7, cos(a) * r * 0.96]); }
  add(skirt, blob(0.15, 0.05, 0.145, 14, 6), M(0x35185e, { r: 0.5 }), [0, -0.01, 0]);
  // Gürtel aus Tang mit Muschelschnalle und Knochenanhängern
  for (const k of [0, 1]) add(skirt, G.warp(ring(0.165 + 0.012 * k, 0.018, 28, 6), v => { v.z += 0.006 * sin(Math.atan2(v.y, v.x) * 14); }), k ? gold : M(0x2f7d5a, { r: 0.5 }), [0, -0.035 - 0.035 * k, 0], [PI / 2, 0, 0]);
  fan(skirt, { n: 7, a0: -PI * 0.92, a1: -PI * 0.08, r0: 0.01, R: () => 0.085, sc: 0.1, cup: -0.4, over: 1.04, rr: 0.007 }, M(0xffa9b8, { c2: 0xfff0dc, r: 0.3 }), gold, [0, -0.02, 0.2], [-0.2, 0, 0]);
  add(skirt, ball(0.022, 8, 7), cyHot, [0, -0.03, 0.215]);
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) add(skirt, blob(0.02 - i * 0.002, 0.024, 0.017, 6, 5), bone, [x * (0.12 + i * 0.012), -0.1 - i * 0.045, 0.15 + i * 0.018]);

  // --- Rumpf: Schuppenmieder, Rippenspangen, hoher Fächerkragen ---
  add(torso, sheet(16, 6, (u, v, p) => { const a = PI + u * TAU, y = mix(-0.03, 0.4, v), r = 0.13 + 0.055 * sin(PI * sat((v - 0.12) / 0.85)) - 0.085 * v ** 5; p.set(sin(a) * r * 1.12, y, cos(a) * r * 0.88); }, true), M(0x3f2468, { c2: 0x6a3a94, r: 0.45 }));
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const a = (i - 3 + (r % 2) * 0.5) * 0.36, y = 0.05 + r * 0.07, q = 0.135 + 0.055 * sin(PI * sat((y / 0.43 - 0.05) / 0.85)); add(torso, blob(0.034, 0.045, 0.012, 7, 5), r % 2 ? M(0x2a8f92, { c2: 0x1c4f66, r: 0.3 }) : M(0x7d4bb0, { c2: 0x43246a, r: 0.3 }), [sin(a) * q * 1.12, y, cos(a) * q * 0.88], [-0.25, a, 0]); }
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) add(torso, tube([[s * 0.02, 0.05 + i * 0.085, 0.172 + i * 0.008], [s * 0.1, 0.075 + i * 0.09, 0.15 + i * 0.006], [s * 0.175, 0.12 + i * 0.09, 0.05]], taper(0.015, 0.007), 6, 5), bone);
  add(torso, G.gem(0.042, 1), mg, [0, 0.27, 0.185], [0, 0, 0], [1, 1.3, 0.6]); add(torso, ring(0.043, 0.01, 12, 5), gold, [0, 0.27, 0.183], [0, 0, 0], [1, 1.3, 1]);
  fan(torso, { n: 11, a0: -0.32, a1: PI + 0.32, r0: 0.1, R: u => 0.44 + 0.13 * sin(PI * u) + 0.03 * cos(u * 20 * PI), sc: 0.17, cup: 0.3, over: 1.13, rr: 0.016 }, M(0x6a2c84, { c2: 0xf0609c, r: 0.45, e: 0.12 }), M(0xf2b8c8, { r: 0.4 }), [0, 0.33, -0.12], [-0.42, 0, 0]);
  fan(torso, { n: 11, a0: -0.3, a1: PI + 0.3, r0: 0.1, R: u => 0.26 + 0.07 * sin(PI * u), sc: 0.12, cup: 0.3, over: 1, rr: 0.006 }, M(0x1c7f86, { c2: 0x5dfbe0, r: 0.35, e: 0.4 }), null, [0, 0.33, -0.1], [-0.42, 0, 0]);
  for (let i = 0; i < 11; i++) { const u = i / 10, a = mix(-0.32, PI + 0.32, u), R = (0.47 + 0.13 * sin(PI * u)) * 1.1; const m = new THREE.Vector3(cos(a) * R, sin(a) * R, 0.3 * R * 1.05).applyEuler(new THREE.Euler(-0.42, 0, 0)); add(torso, ball(0.02, 7, 6), cy, [m.x, m.y + 0.33, m.z - 0.12]); }
  // Schulterstücke: Schneckenhäuser mit Dornen
  for (const s of [-1, 1]) { const g = grp(torso, [s * 0.2, 0.33, 0], [0, 0, -s * 0.5], [s, 1, 1]); for (let i = 0; i < 3; i++) add(g, blob(0.115 - i * 0.022, 0.06, 0.12 - i * 0.02, 12, 7), i % 2 ? coral : M(0x8a5fb8, { c2: 0xcfa8dc, r: 0.4 }), [0.02 - i * 0.008, i * 0.034, 0]); for (let i = 0; i < 4; i++) aimed(g, fang(0.12, 0.02, 0.15), bone, [0.07, 0.02 + (i % 2) * 0.03, -0.075 + i * 0.05], [1, 0.7, (i - 1.5) * 0.4]); }

  // --- Kopf ---
  const H = grp(head, [0, 0.19, 0.08]);
  const lip = z => mix(-0.13, 0.03, sm(z, -0.12, 0.3));
  add(H, blob(0.33, 0.29, 0.35, 38, 26, p => {
    const w = 1 - 0.2 * sm(p.y, 0.02, 0.3); p.x *= w; if (p.z < 0) p.z *= 0.85;
    p.y += 0.035 * sm(p.z, -0.1, 0.12) * sm(p.y, 0, 0.2); // Stirnwulst
    const l = lip(p.z); if (p.z > -0.12 && p.y < l) p.y = l + (p.y - l) * 0.1;
    const n = 0.007 * (sin(p.x * 31) * cos(p.z * 27) + sin(p.y * 37 + p.x * 11)); p.x += n; p.y += n;
  }), skin);
  add(H, blob(0.27, 0.12, 0.29, 14, 8), M(0xa82a78, { e: 0.55, r: 0.4 }), [0, -0.09, 0.0]); // glühender Schlund
  const lipP = (a, k = 1) => { const z = cos(a) * 0.345 * k, x = sin(a) * 0.335 * k; return [x, lip(z), z]; };
  add(H, tube(Array.from({ length: 11 }, (_, i) => lipP(mix(-1.85, 1.85, i / 10))), u => 0.02 + 0.016 * sin(PI * u), 24, 7), M(0x2c6f78, { c2: 0x63b3a8, r: 0.3 }));
  for (let i = 0; i < 13; i++) { const a = mix(-1.5, 1.5, i / 12), L = 0.07 + 0.075 * rnd(i + 3) + (i === 4 || i === 8 ? 0.05 : 0), P = lipP(a, 0.97); aimed(H, fang(L, 0.0165, 0.12, 5), tooth, P, [sin(a) * 0.12, -1, cos(a) * 0.22]); }
  // Augen: wulstige Fassungen, böse Brauen
  for (const s of [-1, 1]) {
    const E = grp(H, [s * 0.195, 0.135, 0.215], [-0.38, s * 0.55, 0]);
    add(E, blob(0.098, 0.092, 0.07, 14, 9), skinD); add(E, ring(0.073, 0.021, 16, 6), M(0x7fc4b4, { r: 0.35 }), [0, 0, 0.042]);
    add(E, ball(0.069, 14, 10), M(0xffb52e, { c2: 0xffdc5a, e: 0.6, r: 0.12 }), [0, 0, 0.034]); add(E, blob(0.017, 0.046, 0.012, 8, 7), dark, [-s * 0.006, 0, 0.1]); add(E, ball(0.011, 6, 5), glint, [s * 0.026, 0.03, 0.093]);
    add(E, sheet(8, 3, (u, v, p) => { const a = mix(0.05, PI - 0.05, u), t = mix(-0.1, 0.62, v); p.set(cos(a) * 0.088 * cos(t * 0.7), sin(a) * 0.084 * cos(t), 0.03 + 0.085 * sin(t)); }), skinD, [0, 0.004, 0], [0, 0, s * 0.42]);
    add(E, tube([[-s * 0.1, 0.02, 0.07], [0, 0.082, 0.085], [s * 0.1, 0.1, 0.03]], u => 0.012 + 0.018 * sin(PI * (0.15 + 0.7 * u)), 8, 6), M(0x2a1f5c, { c2: 0x5a4aa0, r: 0.35 }));
    for (let i = 0; i < 3; i++) aimed(E, fang(0.06 + i * 0.022, 0.014, -0.2), bone, [s * (-0.02 + i * 0.048), 0.088 + i * 0.006, 0.06 - i * 0.02], [s * i * 0.25, 1, -0.3]);
    // Kiemen und Ohrflossen
    for (let i = 0; i < 3; i++) add(H, tube([[s * (0.305 - i * 0.015), 0.06, -0.03 - i * 0.05], [s * (0.335 - i * 0.02), -0.01, -0.05 - i * 0.05], [s * (0.3 - i * 0.02), -0.09, -0.04 - i * 0.05]], u => 0.004 + 0.012 * sin(PI * u), 7, 5), i === 1 ? mgSoft : coral);
    fan(H, { n: 6, a0: -0.55, a1: 0.95, r0: 0.03, R: u => 0.17 + 0.13 * sin(PI * (0.25 + 0.6 * u)), sc: 0.25, cup: -0.25, over: 1.12, rr: 0.012 }, M(0x1f7d84, { c2: 0xf26d9c, r: 0.4, e: 0.2 }), M(0xff9fb4, { r: 0.4 }), [s * 0.28, 0.05, -0.1], [0, s * 0.45, 0], [s, 1, 1]);
    // Bartfäden und Warzen
    for (let i = 0; i < 7; i++) { const a = 0.5 + rnd(i * 3 + 1) * 1.5, y = 0.02 + rnd(i + 20) * 0.17, r = sqrt(max(0, 1 - (y / 0.31) ** 2)); add(H, ball(0.011 + 0.012 * rnd(i + 9), 6, 5), i % 3 ? M(0x7fc4b4, { r: 0.35 }) : cySoft, [s * sin(a) * 0.32 * r * (1 - 0.2 * sm(y, 0.02, 0.3)), y + 0.01, cos(a) * 0.33 * r]); }
  }
  // helle Tüpfelzeichnung auf der Stirn
  for (let i = 0; i < 9; i++) { const x = (rnd(i + 31) - 0.5) * 0.3, z = -0.08 + 0.3 * rnd(i + 77), y = 0.3 * sqrt(max(0, 1 - (x / 0.27) ** 2 - (z / 0.36) ** 2)), k = 0.016 + 0.016 * rnd(i + 5); aimed(H, blob(k, 0.006, k * 1.3, 8, 4), i % 3 ? M(0x6f86d0, { r: 0.35 }) : cySoft, [x, y + 0.031 * sm(z, -0.1, 0.12), z], [x / 0.07, y / 0.09, z / 0.13]); }
  for (const s of [-1, 1]) add(H, blob(0.016, 0.009, 0.012, 6, 5), dark, [s * 0.045, 0.1, 0.335], [0, 0, s * 0.5]);
  // Flossenkrone entlang des Schädels
  { const n = 6, base = i => { const a = mix(0.25, 1.75, i / (n - 1)); return [0, sin(PI / 2 - a + 0.55) * 0.0 + cos(a - 0.55) * 0.3, -sin(a - 0.55) * 0.29]; };
    const top = i => { const b = base(i), l = [0.17, 0.26, 0.3, 0.27, 0.21, 0.14][i], a = mix(0.25, 1.75, i / (n - 1)) - 0.35; return [0, b[1] + cos(a) * l, b[2] - sin(a) * l]; };
    const L = (f, u) => { const k = min(n - 2, Math.floor(u * (n - 1))), q = u * (n - 1) - k, A = f(k), B = f(k + 1); return [q, mix(A[1], B[1], q), mix(A[2], B[2], q)]; };
    add(H, sheet(15, 3, (u, v, p) => { const A = L(base, u), B = L(top, u), k = v * (0.86 - 0.3 * sin(PI * A[0])); p.set(0.012 * sin(u * 30) * v, mix(A[1] - 0.02, B[1], k), mix(A[2], B[2], k)); }), M(0x8a3fa0, { c2: 0xff7fae, r: 0.4, e: 0.2 }));
    for (let i = 0; i < n; i++) add(H, tube([base(i), base(i).map((x, k) => mix(x, top(i)[k], 0.5)), top(i)], taper(0.02, 0.004), 5, 5), bone); }
  // --- Unterkiefer: vorgeschobener Kahn mit langen Nadelzähnen ---
  const jr = a => { const c = cos(a); return [sin(a) * 0.345, 0.055 * sm(c, 0.2, 1), c * (c > 0 ? 0.43 : 0.3)]; };
  const bowl = (k, d) => sheet(16, 5, (u, v, p) => { const a = mix(-1.95, 1.95, u), P = jr(a), q = cos(v * PI / 2) ** 0.55; p.set(P[0] * q * k, P[1] * (1 - v) - d * sin(v * PI / 2), P[2] * q * k); });
  add(jaw, bowl(1, 0.2), M(0x86c4b0, { c2: 0x357884, r: 0.36 })); add(jaw, bowl(0.92, 0.15), M(0x7a1f5e, { c2: 0xd04a94, e: 0.45, r: 0.35 }));
  add(jaw, tube(Array.from({ length: 13 }, (_, i) => jr(mix(-1.95, 1.95, i / 12))), u => 0.018 + 0.016 * sin(PI * u), 26, 7), M(0x3b8a8a, { c2: 0x77bfae, r: 0.3 }));
  for (let i = 0; i < 15; i++) { const a = mix(-1.55, 1.55, i / 14), P = jr(a), L = 0.09 + 0.09 * rnd(i + 40) + (i === 4 || i === 10 ? 0.08 : 0); aimed(jaw, fang(L, 0.0185, -0.1, 5), tooth, [P[0] * 0.97, P[1] + 0.005, P[2] * 0.97], [sin(a) * 0.2, 1, cos(a) * 0.1 + (rnd(i) - 0.5) * 0.2]); }
  add(jaw, G.warp(blob(0.1, 0.03, 0.16, 10, 6), v => { v.y += v.z * v.z * 1.5; }), M(0xff6f91, { e: 0.35, r: 0.3 }), [0, -0.05, 0.17]);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.075, z = 0.33 - abs(x) * 0.5, l = 0.13 + 0.05 * (i % 2); add(jaw, tube([[x, -0.1, z], [x * 1.15, -0.1 - l * 0.5, z + 0.05], [x * 1.3, -0.1 - l, z + 0.02]], taper(0.014, 0.005), 5, 5), skinD); add(jaw, ball(0.015, 6, 5), cy, [x * 1.3, -0.1 - l, z + 0.02]); }

  // --- Leuchtangel ---
  add(lure, ring(0.035, 0.018, 12, 6), coral, [0, 0.005, 0], [PI / 2, 0, 0]);
  add(lure, tube([[0, -0.05, 0.0], [0, 0.1, -0.06], [0, 0.25, -0.07], [0, 0.36, -0.02]], u => mix(0.027, 0.018, u) * (1 + 0.14 * sin(u * 40)), 16, 7), M(0x8a4aa8, { c2: 0xd97ab8, r: 0.35 }));
  for (let i = 0; i < 4; i++) aimed(lure, fang(0.05, 0.009, -0.2), coral, [0, 0.07 + i * 0.075, -0.075 + (i > 2 ? 0.02 : 0)], [0, 0.5, -1]);
  add(lureTip, ball(0.023, 8, 6), coral);
  add(lureTip, tube([[0, 0, 0], [0, 0.07, 0.08], [0, 0.06, 0.2], [0, -0.02, 0.27]], taper(0.018, 0.01), 12, 6), M(0xd97ab8, { r: 0.35 }));
  const O = [0, -0.1, 0.285];
  add(lureTip, ball(0.072, 14, 10), M(0x16e6ca, { e: 0.85, r: 0.1 }), O); add(lureTip, ball(0.108, 16, 11), M(0x14d8c2, { o: 0.36, e: 0.6, r: 0.1 }), O);
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5; add(lureTip, tube([[0, -0.03, 0.27], [sin(a) * 0.075, -0.05, 0.285 + cos(a) * 0.075], [sin(a) * 0.112, -0.11, 0.285 + cos(a) * 0.112], [sin(a) * 0.07, -0.18, 0.285 + cos(a) * 0.07]], taper(0.012, 0.005), 7, 4), coral); add(lureTip, tube([[sin(a + 0.6) * 0.03, -0.19, 0.285 + cos(a + 0.6) * 0.03], [sin(a + 0.6) * 0.06, -0.25, 0.285 + cos(a + 0.6) * 0.06], [sin(a + 0.6) * 0.04, -0.31, 0.285 + cos(a + 0.6) * 0.04]], taper(0.009, 0.003), 4, 4), cy); }

  // --- Arme mit Flossenärmeln ---
  for (const [a, f, s] of [[armL, foreL, 1], [armR, foreR, -1]]) {
    add(a, tube([[0, 0.02, 0], [0, -AL * 0.5, 0], [0, -AL, 0]], u => 0.058 - 0.014 * u + 0.01 * sin(PI * u), 7, 9), violet);
    for (let i = 0; i < 3; i++) add(a, ring(0.054 - i * 0.003, 0.009, 12, 5), i === 1 ? cySoft : ray, [0, -0.12 - i * 0.055, 0], [PI / 2, 0, 0]);
    add(f, ball(0.05, 9, 7), violet);
    add(f, tube([[0, 0, 0], [0, -AL * 0.5, 0.004], [0, -AL, 0]], u => 0.036 - 0.01 * u + 0.008 * sin(PI * u), 7, 8), skin);
    const sl = (k, L) => sheet(18, 2, (u, v, p) => { const t = PI + u * TAU, b = -cos(t), r = 0.045 + 0.085 * k * v ** 1.3 + 0.012 * v * cos(t * 9), y = 0.02 - v * L * (1 - 0.12 * abs(sin(t * 4.5))); p.set(sin(t) * r, y - 0.0 * b, cos(t) * r * 0.95 - v * v * 0.05); }, true);
    add(f, sl(1, 0.24), M(0xc2559a, { c2: 0x5a2f86, r: 0.45 })); add(f, sl(0.72, 0.22), M(0x3fd8c4, { c2: 0x1c6a78, e: 0.45, r: 0.4 }));
    for (let i = 0; i < 9; i++) { const t = PI + i * TAU / 9, r = 0.045 + 0.09 + 0.012; add(f, tube([[sin(t) * 0.052, 0.01, cos(t) * 0.05], [sin(t) * 0.09, -0.12, cos(t) * 0.085 - 0.013], [sin(t) * r * 1.04, -0.245, cos(t) * r - 0.055]], taper(0.009, 0.005), 5, 4), M(0xf2a0c0, { r: 0.4 })); }
    add(f, ring(0.032, 0.011, 12, 6), gold, [0, -AL + 0.035, 0], [PI / 2, 0, 0]);
  }
  openHand(foreL, skin, claw, [0, -AL, 0], [0, -PI / 2, 0], 1.12, 1, 4, 1.0, 0.055, M(0x2f8f92, { c2: 0x63d8c4, e: 0.25, r: 0.4 }));
  gripHand(staff, skin, claw, 0.026, 1.12, -1);

  // --- Knochenzepter: Wirbelsäule mit Rippensichel und Magentastein ---
  add(staff, tube([[0, -0.95, 0], [0.012, -0.5, 0], [-0.008, 0, 0], [0.006, 0.4, 0], [0, 0.62, 0]], u => 0.021 + 0.004 * sin(u * 50), 26, 6), M(0xa8935f, { c2: 0xe8dcb4, r: 0.55 }));
  for (let i = 0; i < 13; i++) { const y = -0.88 + i * 0.118; if (abs(y) < 0.09) continue; const s = 0.75 + 0.35 * sat((y + 0.9) / 1.5); add(staff, G.cyl(0.03 * s, 0.038 * s, 0.035, 8), bone, [0, y, 0]); for (const k of [0, 1, 2]) { const a = k * TAU / 3 + i * 0.35; aimed(staff, fang(0.055 * s, 0.012, 0.3, 4), bone, [sin(a) * 0.026, y, cos(a) * 0.026], [sin(a), 0.7, cos(a)]); } }
  aimed(staff, fang(0.09, 0.024, 0), bone, [0, -0.88, 0], [0, -1, 0]);
  for (const s of [-1, 1]) {
    add(staff, tube([[0, 0.55, 0], [s * 0.12, 0.6, 0], [s * 0.185, 0.74, 0], [s * 0.14, 0.89, 0.01], [s * 0.045, 0.98, 0.02]], u => 0.03 * (1 - u) ** 0.7 + 0.005, 16, 6), bone);
    for (let i = 0; i < 4; i++) { const a = -0.5 + i * 0.5; aimed(staff, fang(0.085, 0.014, 0.2, 4), tooth, [s * cos(a) * 0.17, 0.745 + sin(a) * 0.16, 0], [s, 0.3 + i * 0.28, 0]); }
  }
  for (const z of [-1, 1]) add(staff, tube([[0, 0.56, z * 0.01], [0, 0.63, z * 0.1], [0, 0.72, z * 0.105]], taper(0.02, 0.005), 7, 5), bone);
  add(staff, G.gem(0.088, 1), M(0xff2ea6, { c2: 0xf0148c, e: 0.95, r: 0.12 }), [0, 0.755, 0], [0, 0.4, 0], [1, 1.3, 1]);
  for (let i = 0; i < 3; i++) add(staff, ring(0.03, 0.009, 10, 5), i % 2 ? gold : coral, [0, 0.5 + i * 0.017, 0], [PI / 2 + 0.15, 0, 0]);
  for (const [x, l] of [[-0.09, 0.13], [0.1, 0.18], [0.02, 0.2]]) { add(staff, tube([[x * 0.3, 0.55, 0.02], [x * 0.9, 0.5, 0.04], [x, 0.5 - l, 0.04]], 0.005, 5, 4), M(0x2f7d5a)); fan(staff, { n: 5, a0: -2.5, a1: -0.64, r0: 0.004, R: () => 0.05, sc: 0.1, cup: -0.4, over: 1, rr: 0.004 }, coral, null, [x, 0.51 - l, 0.04]); }

  // --- Zwei lange Schleppenflossen ---
  for (const [c, s] of [[capeL, 1], [capeR, -1]]) {
    const g = grp(c, [0, 0, 0], [0, 0, 0], [s, 1, 1]), N = 5, at = (u, v, p) => { const w = 0.07 + 0.3 * v ** 0.9, x = -0.08 + (u - 0.12) * w * 1.3; p.set(x, -v * 1.13, -0.03 - 0.33 * v ** 1.4 + 0.12 * u * u * v - 0.02 * v * cos(u * TAU * (N - 1) / 1)); return p; }, q = new THREE.Vector3();
    add(g, sheet(16, 5, (u, v, p) => at(u, v * (1 - 0.13 * abs(sin(PI * (N - 1) * u)) * v ** 3), p)), M(0x9a4aa8, { c2: 0x45266e, r: 0.45 }));
    add(g, sheet(16, 1, (u, v, p) => at(u, mix(0.8, 1, v) * (1 - 0.13 * abs(sin(PI * (N - 1) * u)) * mix(0.8, 1, v) ** 3) + 0.006, p).z -= 0.012), M(GLOWC, { c2: 0x3a2a9a, e: 0.25, r: 0.4 }));
    for (let i = 0; i < N; i++) { add(g, tube([0, 0.25, 0.5, 0.75, 1.02].map(v => { at(i / (N - 1), v, q); return [q.x, q.y, q.z - 0.012]; }), taper(0.016, 0.006), 8, 5), ray); for (const v of [0.42, 0.62]) { at((i + 0.5) / N, v, q); add(g, blob(0.022, 0.032, 0.01, 6, 5), cy, [q.x, q.y, q.z - 0.012], [0.3, 0, 0]); } }
  }
  return bake(root);
}
function animAnglerin(f, s) {
  const { body, skirt, torso, head, jaw, lure, lureTip, armL, foreL, armR, foreR, staff, capeL, capeR } = f.j, t = s.t, m = s.move, h = s.hurt, a = s.attack, q = s.special, d = s.death;
  const W = a < 0 ? 0 : sm(a, 0, 0.27) * (1 - sm(a, 0.29, 0.4)), F = a < 0 ? 0 : ease.out(sat((a - 0.29) / 0.12)) * (1 - sm(a, 0.55, 1)), Fo = a < 0 ? 0 : sin(sat((a - 0.4) / 0.6) * PI * 3) * (1 - sat((a - 0.4) / 0.6)) * 0.5;
  const C = q < 0 ? 0 : sm(q, 0, 0.3) * (1 - sm(q, 0.34, 0.48)), S = q < 0 ? 0 : ease.out(sat((q - 0.34) / 0.16)) * (1 - sm(q, 0.76, 1)), wh = q < 0 ? 0 : sm(q, 0.32, 0.92) * TAU;
  const D = d < 0 ? 0 : sm(d, 0.12, 0.75), D0 = d < 0 ? 0 : sm(d, 0, 0.2) * (1 - sm(d, 0.25, 0.5)), D2 = d < 0 ? 0 : ease.in(sat(d / 0.85)), L = 1 - D;
  const b = sin(t * 1.7), b2 = sin(t * 1.7 - 0.7), sh = h * sin(t * 46) * 0.05, gl = sin(t * 5.2) * m;
  body.position.set(sh, L * (0.015 + 0.012 * b + 0.03 * m * abs(gl) + 0.1 * S - 0.03 * C - 0.02 * W), 0.05 * F - 0.05 * W - 0.05 * h);
  body.rotation.set(0.13 * m - 0.1 * W + 0.1 * F - 0.12 * h - 0.08 * D0, 0.04 * sin(t * 0.8) + 0.05 * gl, 0.025 * sin(t * 1.1) + 0.05 * gl);
  skirt.position.set(0, 0.94 - 0.8 * D - 0.03 * C, 0); skirt.scale.set(1 + 0.02 * b + 0.13 * S + 0.03 * C + 0.32 * D, 1 - 0.09 * S - 0.86 * D, 1 + 0.02 * b2 + 0.13 * S + 0.03 * C + 0.32 * D);
  skirt.rotation.set((0.1 * m + 0.05 * sin(t * 5.2 * 2 - 1) * m - 0.08 * F + 0.06 * W + 0.02 * b2) * L, (0.07 * sin(t * 0.9 - 0.5) + 0.12 * sin(t * 5.2 - 0.8) * m) * L + wh, (0.02 * sin(t * 1.1 - 0.9) - 0.05 * sin(t * 5.2 - 0.9) * m) * L);
  torso.position.set(0, 0.94 - 0.76 * D - 0.05 * C, -0.12 * D); torso.scale.set(1, 1 + 0.012 * b, 1 + 0.025 * b);
  torso.rotation.set(0.07 + 0.02 * b - 0.24 * W + 0.26 * F + 0.3 * C - 0.26 * S - 0.25 * h - 0.3 * D0 - 1.42 * D, 0.05 * sin(t * 0.8 - 0.5) - 0.2 * W + 0.18 * F - 0.09 * gl, 0.02 * sin(t * 1.1 + 1) + 0.16 * D);
  head.rotation.set(-0.03 + 0.03 * sin(t * 1.7 - 1) - 0.3 * W + 0.12 * F + 0.05 * Fo - 0.2 * C + 0.05 * S - 0.12 * m + 0.25 * h + 0.18 * D, 0.13 * sin(t * 0.63) * (1 - m) + 0.12 * W - 0.1 * F + 0.5 * D, 0.05 * sin(t * 0.9 + 0.6) + sh * 2 + 0.25 * D);
  jaw.rotation.x = 0.1 + 0.045 * sin(t * 1.7 + 0.5) + 0.1 * W + 0.5 * F + 0.55 * S - 0.07 * C + 0.35 * h + 0.42 * D;
  const ls = sin(t * 2.1), lc = cos(t * 1.4);
  lure.rotation.set(0.1 * ls + 0.14 * sin(t * 10.4) * m - 0.2 * m - 0.95 * W + 0.62 * F + 0.4 * Fo + 0.35 * C - 0.25 * S - 0.5 * h - 1.05 * D, 0, 0.13 * lc + 0.4 * S * sin(wh * 3) + 0.7 * D);
  lureTip.rotation.set(0.12 * sin(t * 2.1 - 1) + 0.12 * sin(t * 10.4 - 1.2) * m - 0.75 * W + 0.35 * F + 0.8 * Fo + 0.3 * C - 0.35 * h - 0.5 * D, 0, 0.12 * cos(t * 1.4 - 0.9) + 0.4 * S * cos(wh * 3) + 0.4 * D);
  lureTip.scale.setScalar((1 + 0.05 * sin(t * 3.1) + 0.35 * W + 0.3 * S - 0.25 * F * (1 - F)) * (1 - 0.45 * D2));
  // Hände
  let x = -0.42 + 0.06 * W - 0.05 * F + 0.1 * C - 0.24 * S, y = 0.07 + 0.012 * b2 + 0.06 * W - 0.02 * F + 0.05 * C + 0.32 * S, z = 0.27 - 0.1 * W + 0.02 * F + 0.06 * C - 0.16 * S + 0.03 * gl;
  reach(armR, foreR, AL, AL, mix(x, -0.46, D), mix(y, 0.1, D), mix(z, 0.05, D), -0.7, -0.4, -0.6);
  x = 0.37 - 0.02 * W - 0.2 * F - 0.17 * C + 0.24 * S + 0.02 * sin(t * 1.3); y = 0.13 + 0.03 * sin(t * 1.7 - 1) + 0.12 * W + 0.1 * F - 0.02 * C + 0.42 * S; z = 0.3 - 0.24 * W + 0.24 * F + 0.05 * C - 0.2 * S - 0.03 * gl - 0.14 * m + 0.1 * h;
  reach(armL, foreL, AL, AL, mix(x, 0.5, D), mix(y, 0.3, D), mix(z, -0.02, D), 0.7, -0.55, -0.5);
  level(staff, 0.05 + 0.1 * gl - 0.1 * W + 0.12 * F - 0.1 * S - 1.5 * D + 0.05 * m, 0, 0.13 + 0.02 * sin(t * 1.1) - 0.1 * C + 0.42 * S + 0.32 * D, body, torso, armR, foreR);
  // Schleppen
  const cw = sin(t * 1.5), cx = 0.05 + 0.05 * cw + 0.14 * m + 0.08 * sin(t * 10.4 - 1) * m + 0.12 * W - 0.1 * F + 0.4 * S - 0.22 * C - 0.2 * h, cz = 0.05 + 0.04 * sin(t * 1.5 - 1.2) + 0.1 * m + 0.62 * S + 0.12 * F;
  capeL.rotation.set(mix(cx, -0.4, D), 0, mix(cz, 0.35, D)); capeR.rotation.set(mix(cx + 0.03 * cos(t * 1.5), -0.4, D), 0, mix(-cz, -0.35, D));
}

// =====================================================================
// GRÄTLING
// =====================================================================
const GL1 = 0.25, GL2 = 0.25, GA1 = 0.21, GA2 = 0.21;
function buildGraetling() {
  Q = 0.72;
  const root = new THREE.Group(), hips = joint(root, 'hips', 0, 0.48, 0), torso = joint(hips, 'torso', 0, 0.05, 0), head = joint(torso, 'head', 0, 0.4, 0.08), jaw = joint(head, 'jaw', 0, 0.045, 0.0), tail = joint(hips, 'tail', 0, 0.03, -0.09);
  const legL = joint(hips, 'legL', 0.105, 0, 0), shinL = joint(legL, 'shinL', 0, -GL1, 0), legR = joint(hips, 'legR', -0.105, 0, 0), shinR = joint(legR, 'shinR', 0, -GL1, 0);
  const armL = joint(torso, 'armL', 0.175, 0.33, 0), foreL = joint(armL, 'foreL', 0, -GA1, 0), armR = joint(torso, 'armR', -0.175, 0.33, 0), foreR = joint(armR, 'foreR', 0, -GA1, 0), spear = joint(foreR, 'spear', 0, -GA2, 0);
  const skin = M(0x2aa088, { c2: 0x10505e, r: 0.4 }), skinL = M(0xc4e0a8, { c2: 0x62c49c, r: 0.42 }), skinD = M(0x174a5a, { c2: 0x226a74, r: 0.45 }), claw = M(0xffd9a8, { r: 0.4 }), mem = M(0x7a1c6c, { c2: 0xf2447c, r: 0.42, e: 0.18 }), kelp = M(0x2f6e48, { c2: 0x59a35e, r: 0.6 }), rope = M(0xb08a55, { r: 0.85 });

  // --- Becken mit Tangschurz ---
  add(hips, blob(0.135, 0.1, 0.115, 16, 10), skin, [0, 0, 0]);
  for (let i = 0; i < 3; i++) add(hips, ring(0.128 - 0.003 * i, 0.014, 20, 5), i === 1 ? coral : rope, [0, 0.055 - i * 0.022, 0], [PI / 2 + 0.05 * (i - 1), 0, 0], [1, 0.9, 1]);
  for (let i = 0; i < 11; i++) { const a = i * TAU / 11, l = 0.17 + 0.09 * rnd(i + 5); add(hips, sheet(2, 5, (u, v, p) => { const w = 0.034 * sin(PI * (0.25 + 0.72 * v)), r = 0.128 + 0.07 * v + 0.012 * sin(v * 9 + i); p.set((u - 0.5) * 2 * w + 0.012 * sin(v * 6 + i * 2), -v * l, r + (u === 0.5 ? 0.012 : 0)); }), i % 3 === 0 ? M(0x4f8f5e, { c2: 0x2f5e3e, r: 0.5 }) : kelp, [0, 0.03, 0], [0, a, 0]); }
  fan(hips, { n: 5, a0: -2.6, a1: -0.55, r0: 0.005, R: () => 0.062, sc: 0.1, cup: -0.4, over: 1.05, rr: 0.006 }, M(0xffb9a0, { c2: 0xfff0dc, r: 0.35 }), bone, [0.03, 0.055, 0.135]);

  // --- Brustkorb: freiliegende Gräten um glühenden Kern ---
  add(torso, blob(0.088, 0.145, 0.082, 14, 10), M(0x08c8b0, { c2: 0x12dcc2, e: 0.65, r: 0.2 }), [0, 0.185, 0.0]);
  add(torso, blob(0.04, 0.05, 0.035, 9, 7), M(0xff1c98, { e: 1.0, r: 0.2 }), [0.025, 0.22, 0.068]);
  const spine = u => [0, -0.02 + u * 0.42, -0.105 - 0.045 * sin(PI * u) + 0.05 * u];
  add(torso, tube([0, 0.25, 0.5, 0.75, 1].map(spine), 0.03, 12, 7), skinD);
  for (let i = 0; i < 6; i++) {
    const y = 0.05 + i * 0.054, w = 0.108 + 0.045 * sin(PI * (0.12 + i * 0.16)), S = spine((y + 0.03) / 0.42), dp = 0.105 + 0.02 * sin(PI * i / 5);
    for (const s of [-1, 1]) add(torso, tube([[s * 0.015, y + 0.03, S[2]], [s * w * 0.8, y + 0.034, S[2] + 0.03], [s * w * 1.04, y + 0.008, 0.0], [s * w * 0.72, y - 0.018, dp * 0.85], [s * 0.022, y - 0.012 + 0.01 * i / 5, dp + 0.012]], u => 0.0145 * (1 - 0.45 * abs(u - 0.4)), 11, 5), bone);
    add(torso, blob(0.034, 0.02, 0.03, 8, 6), bone, S);
  }
  add(torso, tube([[0, 0.03, 0.112], [0, 0.18, 0.135], [0, 0.33, 0.118]], u => 0.012 + 0.008 * sin(PI * u), 7, 6), bone);
  // Schultern, Hals, Bauchansatz
  add(torso, G.warp(blob(0.2, 0.062, 0.095, 18, 9), v => { v.y -= v.x * v.x * 0.9; }), skin, [0, 0.365, -0.015]);
  add(torso, tube([[0, 0.34, -0.03], [0, 0.4, 0.02], [0, 0.44, 0.07]], 0.066, 6, 10), skin); add(torso, blob(0.115, 0.05, 0.095, 14, 7), skin, [0, 0.0, 0]);
  for (let i = 0; i < 3; i++) add(torso, ring(0.072 + i * 0.006, 0.01, 16, 5), i % 2 ? coral : rope, [0, 0.4 - i * 0.012, 0.02], [PI / 2 + 0.5, 0, 0]);
  for (let i = 0; i < 5; i++) aimed(torso, fang(0.07 - 0.008 * abs(i - 2), 0.012, 0.2), tooth, [(i - 2) * 0.034, 0.375 - 0.012 * (2 - abs(i - 2)), 0.085 + 0.012 * (2 - abs(i - 2))], [(i - 2) * 0.2, -1, 0.45]);
  // Rückenstacheln mit Segelhaut
  { const n = 6, L = [0.15, 0.24, 0.31, 0.32, 0.26, 0.17], B = i => { const p = spine(i / (n - 1) * 0.95); p[2] -= 0.02; return p; }, T = i => { const p = B(i), a = mix(-0.35, 0.85, i / (n - 1)); return [0, p[1] + sin(a) * L[i], p[2] - cos(a) * L[i]]; };
    add(torso, sheet(15, 3, (u, v, p) => { const k = min(n - 2, Math.floor(u * (n - 1))), q = u * (n - 1) - k, b0 = B(k), b1 = B(k + 1), t0 = T(k), t1 = T(k + 1), w = v * (0.82 - 0.34 * sin(PI * q)); p.set(0.014 * v * sin(u * 26), mix(mix(b0[1], b1[1], q), mix(t0[1], t1[1], q), w), mix(mix(b0[2], b1[2], q), mix(t0[2], t1[2], q), w)); }), mem);
    for (let i = 0; i < n; i++) { const b = B(i), T1 = T(i); add(torso, tube([b, [0, mix(b[1], T1[1], 0.5) - 0.012, mix(b[2], T1[2], 0.5)], T1], taper(0.02, 0.003), 6, 5), bone); } }

  // --- Kopf: keilförmiger Fischschädel mit Glubschaugen ---
  const H = grp(head, [0, 0.1, 0.05]);
  add(H, blob(0.2, 0.165, 0.27, 24, 16, p => {
    const f = sm(p.z, -0.05, 0.27); p.x *= 1 - 0.34 * f; p.y *= 1 - 0.26 * f; p.y += 0.02 * f; if (p.z < -0.1) { const k = sm(-p.z, 0.1, 0.27); p.x *= 1 - 0.25 * k; }
    const l = mix(-0.09, -0.035, sm(p.z, -0.08, 0.2)); if (p.z > -0.08 && p.y < l) p.y = l + (p.y - l) * 0.12;
  }), M(0x74cca0, { c2: 0x0e4c60, r: 0.34 }));
  add(H, blob(0.13, 0.05, 0.19, 10, 6), M(0x9a2a6e, { e: 0.35, r: 0.4 }), [0, -0.075, 0.03]);
  const ul = a => { const z = cos(a) * 0.262, f = sm(z, -0.05, 0.27); return [sin(a) * 0.196 * (1 - 0.34 * f) * 0.98, mix(-0.09, -0.035, sm(z, -0.08, 0.2)), z]; };
  add(H, tube([-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8].map(ul), 0.016, 18, 6), skinL);
  for (let i = 0; i < 9; i++) { const a = mix(-1.25, 1.25, i / 8), P = ul(a); aimed(H, fang(0.045 + 0.03 * rnd(i + 60), 0.012, 0), tooth, P, [sin(a) * 0.2, -1, cos(a) * 0.2]); }
  for (const s of [-1, 1]) {
    const E = grp(H, [s * 0.132, 0.085, 0.085], [-0.28, s * 0.72, 0], [1.12, 1.12, 1.12]);
    add(E, blob(0.093, 0.093, 0.075, 14, 9), skinD, [0, 0, -0.014]); add(E, ring(0.088, 0.017, 18, 6), skinL, [0, 0, 0.018]);
    add(E, ball(0.088, 16, 12), M(0xffcf4a, { c2: 0xffea9a, e: 0.4, r: 0.1 }), [0, 0, 0.02]); add(E, ring(0.04, 0.007, 14, 4), M(0xff8a3c, { e: 0.8 }), [-s * 0.008, 0, 0.099]); add(E, blob(0.036, 0.042, 0.014, 12, 8), dark, [-s * 0.008, 0, 0.1]); add(E, ball(0.014, 7, 6), glint, [s * 0.012, 0.022, 0.11]); add(E, ball(0.007, 5, 4), glint, [-s * 0.02, -0.016, 0.112]);
    add(E, sheet(8, 3, (u, v, p) => { const a = mix(0, PI, u), t = mix(-0.15, 0.75, v); p.set(cos(a) * 0.1 * cos(t * 0.75), sin(a) * 0.098 * cos(t), 0.012 + 0.102 * sin(t)); }), skin, [0, 0.006, 0], [0, 0, s * 0.3]);
    // Wangenstacheln, Kiemendeckel, Ohrflosse
    fan(H, { n: 5, a0: -0.5, a1: 0.85, r0: 0.02, R: u => 0.15 + 0.08 * sin(PI * (0.3 + 0.6 * u)), sc: 0.28, cup: -0.3, over: 1.15, rr: 0.01 }, mem, bone, [s * 0.15, 0.0, -0.09], [0, s * 0.6, 0], [s, 1, 1]);
    add(H, tube([[s * 0.16, 0.05, -0.09], [s * 0.19, -0.02, -0.05], [s * 0.15, -0.09, -0.04]], u => 0.008 + 0.012 * sin(PI * u), 7, 5), skinL);
    for (let i = 0; i < 5; i++) add(H, ball(0.008 + 0.006 * rnd(i), 5, 4), i % 2 ? skinL : cySoft, [s * (0.055 + 0.018 * i), 0.05 - 0.02 * i, 0.235 - 0.036 * i]);
    add(H, blob(0.011, 0.007, 0.008, 5, 4), dark, [s * 0.034, 0.028, 0.262]);
  }
  { const n = 5, B = i => { const a = mix(-0.35, 1.25, i / (n - 1)); return [0, cos(a) * 0.155, -sin(a) * 0.2 - 0.01]; }, T = i => { const p = B(i), a = mix(0.05, 1.35, i / (n - 1)), l = [0.13, 0.21, 0.23, 0.18, 0.12][i]; return [0, p[1] + cos(a) * l, p[2] - sin(a) * l]; };
    add(H, sheet(16, 3, (u, v, p) => { const k = min(n - 2, Math.floor(u * (n - 1))), q = u * (n - 1) - k, b0 = B(k), b1 = B(k + 1), t0 = T(k), t1 = T(k + 1), w = v * (0.84 - 0.34 * sin(PI * q)); p.set(0.01 * v * sin(u * 22), mix(mix(b0[1], b1[1], q), mix(t0[1], t1[1], q), w), mix(mix(b0[2], b1[2], q), mix(t0[2], t1[2], q), w)); }), mem);
    for (let i = 0; i < n; i++) add(H, tube([B(i), B(i).map((x, k) => mix(x, T(i)[k], 0.5)), T(i)], taper(0.016, 0.003), 5, 5), bone); }
  const jr = a => [sin(a) * (0.185 - 0.045 * max(0, cos(a))), 0.02 * max(0, cos(a)), cos(a) * (cos(a) > 0 ? 0.335 : 0.2)], bowl = (k, d) => sheet(12, 5, (u, v, p) => { const P = jr(mix(-1.8, 1.8, u)), q = cos(v * PI / 2) ** 0.6; p.set(P[0] * q * k, P[1] * (1 - v) - d * sin(v * PI / 2), P[2] * q * k); });
  add(jaw, bowl(1, 0.095), skinL); add(jaw, bowl(0.9, 0.06), M(0xc23a80, { e: 0.35, r: 0.4 }));
  add(jaw, tube([-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8].map(jr), 0.016, 18, 6), M(0x6cc4a4, { r: 0.35 }));
  for (let i = 0; i < 9; i++) { const a = mix(-1.2, 1.2, i / 8), P = jr(a), big = i === 2 || i === 6; aimed(jaw, fang(big ? 0.115 : 0.05 + 0.03 * rnd(i + 70), big ? 0.018 : 0.013, -0.1), tooth, P, [sin(a) * 0.25, 1, 0.15 * cos(a)]); }
  add(jaw, blob(0.05, 0.014, 0.12, 8, 5), coral, [0.01, -0.01, 0.17], [-0.12, 0.1, 0]);

  // --- Beine: Schenkel, Wadenflosse, Schwimmhautfüße ---
  for (const [l, k] of [[legL, shinL], [legR, shinR]]) {
    add(l, tube([[0, 0.02, 0], [0, -0.1, 0.012], [0, -GL1, 0]], u => 0.062 - 0.026 * u + 0.012 * sin(PI * min(1, u * 1.6)), 9, 9), skin);
    for (let i = 0; i < 3; i++) add(l, blob(0.034, 0.03, 0.012, 6, 5), skinL, [0, -0.06 - i * 0.05, 0.063 - i * 0.008], [0.2, 0, 0]);
    add(k, blob(0.043, 0.046, 0.046, 9, 7), bone, [0, 0, 0.008]);
    add(k, tube([[0, 0, 0], [0, -0.1, -0.008], [0, -GL2, 0]], u => 0.036 - 0.012 * u + 0.008 * sin(PI * u), 8, 8), skin);
    for (let i = 0; i < 3; i++) aimed(k, fang(0.08 - i * 0.015, 0.012, -0.2), bone, [0, -0.04 - i * 0.055, -0.03], [0, 0.25, -1]);
    for (let i = 0; i < 2; i++) add(k, ring(0.031, 0.009, 12, 5), rope, [0, -GL2 + 0.07 - i * 0.017, 0], [PI / 2, 0, 0]);
    const ft = grp(k, [0, -GL2, 0], [-0.62, 0, 0]); // gleicht die Schienbeinneigung in Ruhe aus
    add(ft, blob(0.045, 0.034, 0.06, 10, 7), skin, [0, -0.012, 0.02]);
    fan(ft, { n: 4, a0: PI / 2 - 0.62, a1: PI / 2 + 0.62, r0: 0.02, R: () => 0.165, sc: 0.25, cup: -0.12, over: 1.02, rr: 0.02 }, M(0x3fa894, { c2: 0xff8aa4, r: 0.4 }), skin, [0, -0.012, 0.015], [PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) { const a = (i / 3 - 0.5) * 1.24; aimed(ft, fang(0.05, 0.014, -0.35), claw, [sin(a) * 0.15, 0.004, 0.015 + cos(a) * 0.15], [sin(a), 0.02, cos(a)]); }
    aimed(ft, fang(0.05, 0.014, -0.2), claw, [0, -0.012, -0.03], [0, -0.1, -1]);
  }
  // --- Arme ---
  for (const [a, f, s] of [[armL, foreL, 1], [armR, foreR, -1]]) {
    add(a, blob(0.056, 0.056, 0.056, 10, 8), skin); add(a, tube([[0, 0, 0], [0, -0.1, 0], [0, -GA1, 0]], u => 0.04 - 0.012 * u, 7, 8), skin);
    for (let i = 0; i < 3; i++) aimed(a, fang(0.09 - i * 0.015, 0.014, 0.2), bone, [s * 0.03, 0.03 - i * 0.045, -0.015], [s, 0.8 - i * 0.3, -0.4]);
    add(f, blob(0.034, 0.034, 0.034, 8, 6), bone); add(f, tube([[0, 0, 0], [0, -0.1, 0.004], [0, -GA2, 0]], u => 0.029 - 0.007 * u + 0.008 * sin(PI * u), 7, 8), skin);
    for (let i = 0; i < 4; i++) add(f, ring(0.032 - 0.0015 * i, 0.008, 11, 5), i === 3 ? coral : rope, [0, -0.1 - i * 0.015, 0.002], [PI / 2 + 0.12 * (i % 2 - 0.5), 0, 0]);
    fan(f, { n: 4, a0: -PI * 0.52, a1: -PI * 0.02, r0: 0.02, R: u => 0.13 - 0.05 * u, sc: 0.25, cup: 0, over: 1.1, rr: 0.007 }, mem, bone, [0, -0.01, -0.02], [0, PI / 2, 0]);
  }
  openHand(foreL, skin, claw, [0, -GA2, 0], [0, -PI / 2, 0], 1.0, 1, 3, 1.1, 0.06, mem);
  gripHand(spear, skin, claw, 0.02, 1.02, -1, 3);
  // --- Grätenspeer: Fischgerippe als Spitze ---
  add(spear, tube([[0, -0.52, 0], [0.012, -0.2, 0], [-0.008, 0.15, 0], [0, 0.5, 0]], u => 0.0185 + 0.003 * sin(u * 34), 20, 6), M(0x6e4d38, { c2: 0xa07a55, r: 0.8 }));
  for (const y of [-0.42, -0.1, 0.12]) for (let i = 0; i < 3; i++) add(spear, ring(0.022, 0.008, 9, 4), rope, [0, y + i * 0.013, 0], [PI / 2 + 0.15, 0, 0]);
  aimed(spear, fang(0.09, 0.022, 0), bone, [0, -0.5, 0], [0, -1, 0]);
  add(spear, blob(0.062, 0.07, 0.034, 12, 8), bone, [0, 0.45, 0]); for (const s of [-1, 1]) { add(spear, ball(0.017, 7, 6), cy, [0.02, 0.462, s * 0.027]); aimed(spear, fang(0.075, 0.014, 0.3), bone, [s * 0.05, 0.43, 0], [s, -0.6, 0]); }
  add(spear, tube([[0, 0.5, 0], [0, 0.62, 0], [0, 0.72, 0]], 0.014, 6, 6), bone);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(spear, tube([[0, 0.53 + i * 0.045, 0], [s * (0.05 - i * 0.004), 0.555 + i * 0.045, 0], [s * (0.092 - i * 0.012), 0.52 + i * 0.045, 0]], taper(0.011, 0.004), 5, 4), bone);
  add(spear, sheet(8, 8, (u, v, p) => { const a = u * TAU, w = 0.05 * sin(PI * min(1, 0.12 + 0.88 * v)) ** 0.9 * (v > 0.98 ? 0 : 1); p.set(cos(a) * w, 0.7 + v * 0.24, sin(a) * w * 0.3); }, true), M(0xe8dcb0, { c2: 0xfffdf0, r: 0.25, e: 0.15 }));
  add(spear, sheet(3, 6, (u, v, p) => p.set((u - 0.5) * 0.05 + 0.03 * sin(v * 5), 0.41 - v * 0.24, 0.03 + 0.03 * v + 0.01 * sin(v * 8))), coral); add(spear, sheet(3, 6, (u, v, p) => p.set((u - 0.5) * 0.04 - 0.03 * sin(v * 4), 0.41 - v * 0.17, -0.03 - 0.03 * v)), kelp);
  // --- Schwanz: Wirbel, Gräten, Schwanzflosse ---
  const tp = u => [0, 0.0 + 0.16 * u * u - 0.08 * sin(PI * u), -0.42 * u];
  add(tail, tube([0, 0.25, 0.5, 0.75, 1].map(tp), taper(0.05, 0.014), 14, 8), skin);
  for (let i = 1; i < 7; i++) { const u = i / 7, p = tp(u); add(tail, blob(0.034 - 0.018 * u, 0.034 - 0.016 * u, 0.02, 7, 5), bone, p); aimed(tail, fang(0.1 - 0.05 * u, 0.012, -0.3), bone, [0, p[1] + 0.02, p[2]], [0, 1, -0.7]); for (const s of [-1, 1]) aimed(tail, fang(0.075 - 0.035 * u, 0.01, 0.2), bone, [s * 0.02, p[1], p[2]], [s, 0, -0.8]); }
  fan(tail, { n: 7, a0: PI - 1.05, a1: PI + 1.05, r0: 0.02, R: u => 0.13 + 0.12 * abs(2 * u - 1) ** 1.2, sc: 0.2, cup: 0, over: 1.1, rr: 0.011 }, mem, bone, [0, 0.15, -0.4], [-0.35, -PI / 2, 0]);
  return bake(root);
}
function animGraetling(f, s) {
  const { hips, torso, head, jaw, tail, legL, shinL, legR, shinR, armL, foreL, armR, foreR, spear } = f.j, t = s.t, m = s.move, h = s.hurt, a = s.attack, q = s.special, d = s.death;
  const W = a < 0 ? 0 : sm(a, 0, 0.26) * (1 - sm(a, 0.29, 0.39)), F = a < 0 ? 0 : ease.out(sat((a - 0.29) / 0.11)) * (1 - sm(a, 0.52, 0.95));
  const C = q < 0 ? 0 : sm(q, 0, 0.24) * (1 - sm(q, 0.27, 0.36)) + 0.75 * sm(q, 0.62, 0.7) * (1 - sm(q, 0.74, 0.98)), J = q < 0 ? 0 : sm(q, 0.27, 0.42) * (1 - sm(q, 0.58, 0.7)), Fl = q < 0 ? 0 : sm(q, 0.28, 0.5) * (1 - sm(q, 0.8, 1));
  const D = d < 0 ? 0 : sm(d, 0.1, 0.6), DJ = d < 0 ? 0 : sin(PI * sat(d / 0.5)), DB = d < 0 ? 0 : sin(PI * sat((d - 0.6) / 0.2)) * 0.06, L = 1 - D;
  const ph = t * 11.5, id = 1 - m, tw = sin(t * 2.6), b = sin(t * 3.4), hop = m * abs(sin(ph)), jit = sin(t * 23) * 0.012 * sm(sin(t * 0.9), 0.75, 0.95) * id;
  const hy = mix(0.45 + 0.013 * b * id + 0.07 * hop - 0.1 * W - 0.05 * F - 0.17 * C + 0.42 * J - 0.05 * h, 0.12 + DB, D) + 0.16 * DJ, hz = mix(-0.07 * W + 0.14 * F - 0.1 * C * (1 - Fl) + 0.4 * Fl - 0.07 * h, -0.02, D), hx = 0.02 * sin(t * 1.3) * id * L + h * 0.03 * sin(t * 50);
  hips.position.set(hx, hy, hz); hips.rotation.set(0.12 * m + 0.75 * J - 1.5 * D - 0.15 * h, (0.1 * sin(ph) * m + 0.35 * W - 0.35 * F) * L + 0.3 * D, 0);
  torso.rotation.set(0.34 + 0.025 * b + 0.16 * m - 0.12 * W + 0.3 * F + 0.4 * C - 0.15 * J - 0.3 * h - 0.2 * D, -0.12 * sin(ph) * m + 0.25 * W - 0.3 * F, 0.05 * sin(t * 1.3 + 1) * id);
  head.rotation.set(-0.38 - 0.03 * b - 0.2 * m - 0.12 * F - 0.45 * C - 0.65 * J + 0.3 * h - 0.02 * W + 0.12 * D, 0.32 * sin(t * 0.8) * sm(abs(sin(t * 0.37)), 0.2, 0.7) * id * (1 - F) * L - 0.5 * W + 0.55 * F + 0.45 * D, 0.13 * sin(t * 0.6 + 1) * id + jit * 4 + 0.15 * D);
  jaw.rotation.x = 0.12 + 0.05 * sin(t * 3.4 + 1) + jit * 8 + 0.12 * W + 0.5 * F + 0.55 * Fl * (1 - C) + 0.4 * h + 0.45 * D;
  tail.rotation.set(-0.12 * b * id - 0.25 * W + 0.3 * F - 0.35 * J + 0.5 * C + 0.15 * D, 0.35 * tw * id * L + 0.4 * sin(ph - 0.8) * m - 0.4 * W + 0.4 * F, 0);
  // Füße: Schrittzyklus im Weltbezug, sonst breitbeinig stehend
  for (let i = 0; i < 2; i++) {
    const S = i ? -1 : 1, p = ph + (i ? PI : 0), sz = i ? -0.05 : 0.07; // rechter Fuß leicht hinten
    let x = S * (0.15 + 0.03 * C), y = 0.055 + 0.11 * m * max(0, sin(p)), z = sz * id + 0.17 * cos(p) * m + (i ? -0.07 : 0.12) * F - 0.02;
    if (J || Fl) { const k = J; y = mix(y, hy - 0.12 - 0.05 * (i ? 0 : 1), k); z = mix(z + 0.4 * Fl, hz - 0.33 + (i ? 0 : 0.14), k); x = mix(x, S * 0.12, k); }
    x -= hx; y -= hy; z -= hz;
    if (D) { x = mix(x, S * 0.2, D); y = mix(y, -0.36 + (i ? 0.02 : 0.08), D); z = mix(z, 0.12 + 0.12 * DJ + (i ? 0 : 0.03), D); }
    reach(i ? legR : legL, i ? shinR : shinL, GL1, GL2, x, y, z, S * 0.35, 0.1, 1, -1);
  }
  // Hände
  let x = -0.31 + 0.02 * tw * id - 0.02 * W + 0.13 * F + 0.08 * J, y = 0.14 + 0.015 * b + 0.12 * W + 0.12 * F + 0.12 * J + 0.04 * C + 0.05 * h, z = 0.17 - 0.36 * W + 0.2 * F + 0.2 * J - 0.1 * C + 0.06 * sin(ph) * m;
  reach(armR, foreR, GA1, GA2, mix(x, -0.4, D), mix(y, 0.3, D), mix(z, -0.03, D), -0.6, -0.3, -0.8);
  x = 0.31 - 0.03 * tw * id + 0.03 * W + 0.06 * F - 0.05 * J; y = 0.17 + 0.03 * sin(t * 2.6 - 1) * id + 0.1 * W + 0.05 * F - 0.06 * C + 0.1 * J + 0.13 * h; z = 0.21 + 0.1 * W - 0.36 * F - 0.12 * sin(ph) * m + 0.05 * J - 0.08 * C;
  reach(armL, foreL, GA1, GA2, mix(x, 0.36, D), mix(y, 0.5, D), mix(z, -0.02, D), 0.7, -0.3, -0.7);
  const pt = sat(W * 1.1 + F + J + C * 0.75);
  level(spear, mix(mix(0.26 + 0.05 * tw * id + 0.3 * m, 1.5 - 0.12 * W + 0.22 * J, pt), -1.52, D), 0.1 * W, mix(mix(0.2, 0.02, pt), 0.35, D), hips, torso, armR, foreR);
}

// =====================================================================
// QUALLE
// =====================================================================
const QA = 0.25, TS = 0.56, BR = 0.56;
const CLU = [['tL', 1.75], ['tR', -1.75], ['tB', PI]];
function buildQualle() {
  Q = 0.62;
  const root = new THREE.Group(), body = joint(root, 'body'), torso = joint(body, 'torso', 0, 0.98, 0), oral = joint(body, 'oral', 0, 0.98, 0), bell = joint(torso, 'bell', 0, 0.5, -0.05);
  const armL = joint(torso, 'armL', 0.125, 0.27, 0), foreL = joint(armL, 'foreL', 0, -QA, 0), armR = joint(torso, 'armR', -0.125, 0.27, 0), foreR = joint(armR, 'foreR', 0, -QA, 0);
  const pearl = M(0xe0b0dc, { c2: 0xffe6ea, r: 0.3, e: 0.12 }), skinV = M(0xa56ac8, { c2: 0xe0a8e0, r: 0.35, e: 0.1 }), dress = M(0x4a2a8a, { c2: 0x8a4ac0, r: 0.4 }), pink = M(0xd8346c, { c2: 0xff6f91, r: 0.35, e: 0.12 });

  // --- Glocke: Außenhaut, Innenhaut, Kanäle, Organe, Saum ---
  const LAP = 16, prof = (a, v, k, p, lap = 1) => { const w = v * 1.78, r = BR * k * sin(min(w, PI / 2)) ** 0.88 * (1 - 0.1 * sm(w, PI / 2, 1.78)) * (1 + 0.022 * cos(LAP * a) * v ** 2), y = 0.44 * k * (w < PI / 2 ? cos(w) : (PI / 2 - w) * 0.55), ed = lap * 0.055 * v ** 9 * (0.5 + 0.5 * cos(LAP * a)); p.set(sin(a) * r, y - ed + 0.17 * cos(a) * v * v * v, cos(a) * r); return p; };
  add(bell, sheet(28, 5, (u, v, p) => { prof(PI + u * TAU, v, 0.8, p, 0); }, true, false), M(0x18b8c8, { c2: 0x5a3ae0, o: 0.3, e: 0.35, r: 0.15 }));
  add(bell, sheet(64, 8, (u, v, p) => { prof(PI + u * TAU, v, 1, p); }, true, false), M(0xb0289c, { c2: 0x4c2cc0, o: 0.42, e: 0.2, r: 0.12 }));
  const q = new THREE.Vector3(), line = (a, v0, v1, k, n = 5) => Array.from({ length: n }, (_, i) => { prof(a, mix(v0, v1, i / (n - 1)), k, q); return [q.x, q.y, q.z]; });
  for (let i = 0; i < LAP; i++) {
    const a = i * TAU / LAP, front = cos(a) > 0.75; add(bell, tube(line(a, front ? 0.12 : 0.16, 0.99, 0.985, 6), u => mix(0.007, 0.012, u), 9, 4), i % 2 ? mgSoft : cySoft);
    prof(a, 1, 1, q); add(bell, ball(i % 2 ? 0.019 : 0.024, 8, 6), i % 2 ? mg : cy, [q.x, q.y - 0.006, q.z]);
    if (!front) for (const v of [0.45, 0.66]) { prof(a + PI / LAP, v + 0.03 * (i % 2), 1.0, q); add(bell, blob(0.026, 0.012, 0.026, 7, 5), M(0x8f5cf0, { e: 0.5, r: 0.3 }), [q.x, q.y, q.z], [cos(a) * v * 1.4, 0, -sin(a) * v * 1.4]); }
  }
  add(bell, tube(Array.from({ length: 33 }, (_, i) => { prof(PI + i * TAU / 32, 0.985, 1.0, q, 0.6); return [q.x, q.y, q.z]; }), 0.014, 80, 5), M(0xe83aa0, { e: 0.6, r: 0.3 }));
  // vier hufeisenförmige Leuchtorgane, zur Seite und nach hinten verschoben
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, g = grp(bell, [sin(a) * 0.17, 0.315, cos(a) * 0.17 - 0.04], [0, a, 0]); g.rotateX(0.5); add(g, tube([[-0.055, 0, -0.07], [-0.085, 0.01, 0.02], [0, 0.015, 0.075], [0.085, 0.01, 0.02], [0.055, 0, -0.07]], u => 0.026 + 0.007 * sin(u * 30), 18, 6), M(0xff1488, { c2: 0xff2c9c, e: 1.0, r: 0.25 })); add(g, blob(0.03, 0.02, 0.04, 7, 5), M(0xff90c8, { e: 1.2 }), [0, 0, 0]); }
  add(bell, blob(0.07, 0.05, 0.07, 12, 7), mg, [0, 0.36, -0.03]); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.4; add(bell, ball(0.017, 6, 5), cyHot, [sin(a) * 0.1, 0.39, cos(a) * 0.1 - 0.03]); }
  // gekräuselter Unterrand, vorne offen
  add(bell, sheet(78, 2, (u, v, p) => { const a = 0.62 + u * (TAU - 1.24), r = BR * (0.93 - 0.16 * v) + 0.03 * v * sin(a * 26), y = -0.05 - 0.13 * v * (1 - 0.3 * abs(sin(a * 6.5))); p.set(sin(a) * r, y + 0.17 * cos(a), cos(a) * r); }), M(0xe8409c, { c2: 0x6a30b8, o: 0.62, e: 0.3, r: 0.3 }));

  // --- Büste ---
  add(torso, sheet(16, 8, (u, v, p) => { const a = PI + u * TAU, y = mix(-0.08, 0.31, v), r = 0.074 + 0.036 * sm(v, 0.25, 0.7) - 0.07 * sm(v, 0.82, 1) + 0.03 * (1 - sm(v, 0, 0.22)); p.set(sin(a) * r * 1.18, y, cos(a) * r * 0.86 + 0.018 * sin(PI * sat((v - 0.45) / 0.4)) * max(0, cos(a))); }, true), dress);
  add(torso, G.warp(blob(0.145, 0.045, 0.07, 16, 8), v => { v.y -= v.x * v.x * 1.4; }), skinV, [0, 0.285, 0]); add(torso, tube([[0, 0.28, 0], [0, 0.36, 0.005], [0, 0.42, 0.012]], u => 0.038 - 0.006 * sin(PI * u), 6, 9), skinV);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(torso, tube([[s * 0.012, 0.0 + i * 0.05, 0.088 + i * 0.006], [s * 0.07, 0.03 + i * 0.055, 0.075 + i * 0.006], [s * 0.112, 0.08 + i * 0.055, 0.0]], taper(0.011, 0.005), 6, 5), i === 1 ? cySoft : pink);
  add(torso, G.gem(0.034, 1), cyHot, [0, 0.2, 0.128], [0, 0, 0], [1, 1.4, 0.6]); fan(torso, { n: 7, a0: -PI, a1: 0, r0: 0.02, R: () => 0.09, sc: 0.14, cup: -0.5, over: 1.05, rr: 0.007 }, M(0xffa9b8, { c2: 0xffeedd, r: 0.3 }), bone, [0, 0.19, 0.11], [-0.2, 0, 0]);
  // Rüschenkragen in zwei Lagen
  for (const k of [0, 1]) add(torso, sheet(48, 2, (u, v, p) => { const a = PI + u * TAU, r = mix(0.055, 0.2 - k * 0.055, v); p.set(sin(a) * r * 1.1, 0.315 + k * 0.025 + 0.01 * v - v * v * 0.05 + 0.026 * v * sin(a * (12 - k * 2)), cos(a) * r); }, true), k ? M(0x18b0a4, { c2: 0x3ce8d4, e: 0.35, r: 0.3 }) : M(0xa82878, { c2: 0xff6f9c, e: 0.1, r: 0.35 }));
  // --- Gesicht ---
  const H = grp(torso, [0, 0.505, 0.055], [-0.1, 0, 0], [1.18, 1.18, 1.18]);
  add(H, blob(0.092, 0.122, 0.1, 22, 16, p => { const c = sm(-p.y, 0, 0.12); p.x *= 1 - 0.38 * c; p.z *= 1 - 0.12 * c; p.z += 0.012 * Math.exp(-((p.y + 0.012) ** 2) / 0.0008 - p.x * p.x / 0.0003) * (p.z > 0 ? 1 : 0); }), pearl);
  for (const s of [-1, 1]) {
    add(H, blob(0.03, 0.0165, 0.012, 10, 7), dark, [s * 0.038, 0.016, 0.086], [0, s * 0.42, s * 0.2]); add(H, blob(0.025, 0.012, 0.01, 10, 7), M(0x10d0bc, { c2: 0x5cf5e4, e: 0.45, r: 0.15 }), [s * 0.038, 0.016, 0.0925], [0, s * 0.42, s * 0.2]);
    add(H, tube([[s * 0.014, 0.05, 0.099], [s * 0.042, 0.058, 0.09], [s * 0.078, 0.046, 0.062]], u => 0.003 + 0.005 * sin(PI * u), 7, 5), M(0x6a2f8a, { r: 0.4 }));
    for (let i = 0; i < 3; i++) add(H, ball(0.006, 5, 4), cy, [s * (0.05 + i * 0.012), -0.012 - i * 0.013, 0.081 - i * 0.012]);
    fan(H, { n: 5, a0: -0.4, a1: 0.9, r0: 0.01, R: u => 0.07 + 0.05 * sin(PI * u), sc: 0.22, cup: -0.3, over: 1.08, rr: 0.006 }, pink, pearl, [s * 0.082, 0.0, 0.0], [0, s * 0.6, 0], [s, 1, 1]);
  }
  add(H, blob(0.017, 0.0065, 0.008, 9, 5), M(0xd03a80, { r: 0.3 }), [0, -0.058, 0.083]); add(H, blob(0.013, 0.006, 0.008, 8, 5), M(0xff7fae, { r: 0.3 }), [0, -0.065, 0.082]);
  add(H, G.gem(0.016, 0), cyHot, [0, 0.068, 0.094], [0, 0, 0], [0.8, 1.5, 0.6]);
  add(H, tube([[-0.092, 0.03, 0.03], [-0.055, 0.075, 0.075], [0, 0.055, 0.103], [0.055, 0.075, 0.075], [0.092, 0.03, 0.03]], 0.007, 16, 5), M(0xffd9a0, { m: 0.5, r: 0.3 }));
  // Tentakelhaar
  for (let i = 0; i < 13; i++) { const a = mix(1.05, TAU - 1.05, i / 12), l = 0.2 + 0.09 * rnd(i + 2), c = sin(a), k = cos(a); add(H, tube([[c * 0.05, 0.09, k * 0.05 - 0.005], [c * 0.108, 0.04, k * 0.105 - 0.01], [c * 0.118, -0.05, k * 0.12 - 0.015], [c * 0.15, -l + 0.03, k * 0.14 - 0.02], [c * 0.185, -l - 0.01, k * 0.17 - 0.02]], u => 0.024 - 0.017 * u, 10, 6), i % 2 ? pink : M(0x7a3fc0, { c2: 0xc070e0, r: 0.35, e: 0.12 })); }
  add(H, blob(0.1, 0.075, 0.1, 16, 9), M(0x9a50d0, { c2: 0xe080d8, r: 0.35, e: 0.12 }), [0, 0.066, -0.022]);

  // --- Arme mit Schleierbändern ---
  for (const [a, f, s] of [[armL, foreL, 1], [armR, foreR, -1]]) {
    add(a, blob(0.04, 0.04, 0.04, 9, 7), skinV); add(a, tube([[0, 0, 0], [0, -QA / 2, 0], [0, -QA, 0]], u => 0.031 - 0.007 * u, 7, 8), skinV);
    add(a, sheet(21, 2, (u, v, p) => { const t = PI + u * TAU, r = 0.036 + 0.045 * v; p.set(sin(t) * r, 0.03 - v * 0.07 + 0.012 * v * sin(t * 7), cos(t) * r); }, true), pink);
    add(a, ring(0.03, 0.008, 12, 5), cySoft, [0, -0.15, 0], [PI / 2, 0, 0]);
    add(f, blob(0.026, 0.026, 0.026, 8, 6), skinV); add(f, tube([[0, 0, 0], [0, -QA / 2, 0.003], [0, -QA, 0]], u => 0.024 - 0.006 * u + 0.004 * sin(PI * u), 7, 8), skinV);
    for (let i = 0; i < 2; i++) add(f, ring(0.022, 0.0065, 11, 5), i ? pink : cy, [0, -QA + 0.03 + i * 0.016, 0], [PI / 2, 0, 0]);
    add(f, sheet(20, 2, (u, v, p) => { const w = 0.03 + 0.15 * sin(PI * (0.08 + u * 0.75)) * v; p.set(0.03 * v * sin(u * 34), 0.0 - u * (QA - 0.02) - 0.08 * v * u, -0.015 - w); }), M(0xd83a90, { c2: 0x5c2ea8, r: 0.35, e: 0.2 }));
    openHand(f, skinV, M(0x9dffec, { e: 1.0, r: 0.3 }), [0, -QA, 0], [0, -s * PI / 2, 0], 0.88, s, 4, 0.85, 0.03, null);
  }

  // --- Mundarme und Blütenrock ---
  for (const [k, n, L, w, mt] of [[0, 8, 0.3, 0.1, M(0xd83478, { c2: 0x4a2490, r: 0.35, e: 0.15 })], [1, 8, 0.19, 0.085, M(0x12b8a8, { c2: 0x1c2f80, r: 0.3, e: 0.12 })]]) for (let i = 0; i < n; i++) { const a = (i + k * 0.5) * TAU / n; add(oral, sheet(2, 5, (u, v, p) => { const x = (u - 0.5) * 2, W = w * sin(PI * (0.2 + 0.75 * v)) ** 0.8, r = 0.09 + 0.02 * k + 0.17 * v ** 0.8 - 0.05 * v * v - 0.03 * x * x; p.set(x * W, -0.03 - v * L + 0.012 * x * x, r); }), mt, [0, 0, 0], [0, a, 0]); }
  add(oral, tube([[0, 0.02, 0], [0, -0.15, 0], [0, -0.36, 0]], taper(0.085, 0.03), 7, 10), dress);
  for (let i = 0; i < 6; i++) { // gekräuselte Bänder
    const a = i * TAU / 6 + 0.26, l = 0.74 + 0.1 * (i % 2), c = v => [0.05 + 0.1 * sin(v * 2.6) + 0.018 * sin(v * 9 + i), -0.12 - v * l], g = grp(oral, [0, 0, 0], [0, a, 0]);
    add(g, sheet(2, 20, (u, v, p) => { const x = (u - 0.5) * 2, W = 0.072 * (1 - 0.62 * v) * (0.4 + 0.6 * sm(v, 0, 0.12)), P = c(v); p.set(x * W, P[1] + 0.01 * abs(x) * sin(v * 60), P[0] + 0.042 * abs(x) * sin(v * 46 + (x > 0 ? 0 : 1.6)) * (1 - 0.4 * v)); }), i % 2 ? M(0xe8407c, { c2: 0x6a2c9c, r: 0.35, e: 0.18 }) : M(0xb06ad8, { c2: 0x43208c, r: 0.35, e: 0.15 }));
    add(g, tube([0, 0.25, 0.5, 0.75, 1].map(v => { const P = c(v); return [0, P[1], P[0]]; }), taper(0.02, 0.006), 14, 5), mgSoft); for (const v of [0.35, 0.6, 0.85]) { const P = c(v); add(g, ball(0.017 - 0.005 * v, 6, 5), cy, [0, P[1], P[0] + 0.016]); }
  }
  // --- Randtentakel: drei Bündel mit je zwei Gliedern; Nahtpunkte liegen auf der Drehachse ---
  for (const [name, th] of CLU) {
    const c = joint(bell, name, sin(th) * BR * 0.9, -0.03 + 0.17 * cos(th) , cos(th) * BR * 0.9), lo = joint(c, name + '2', 0, -TS, 0); c.rotation.set(0, th, 0, 'YXZ'); lo.rotation.order = 'YXZ';
    for (let i = 0; i < 5; i++) {
      const u = (i - 2) / 2, b = u * 0.62, x0 = sin(b) * BR * 0.92, z0 = (cos(b) - 1) * BR * 0.92, x1 = u * 0.27, thick = i % 2 ? 0.015 : 0.022, mt = i % 2 ? M(0x18d0bc, { c2: 0x4a2cb0, e: 0.55, r: 0.3 }) : M(0xe03088, { c2: 0x5a2490, e: 0.25, r: 0.3 }), wv = i * 1.7;
      add(c, tube([[x0, 0.01, z0], [mix(x0, x1, 0.35) + 0.02 * sin(wv), -TS * 0.33, z0 * 0.6 + 0.045], [mix(x0, x1, 0.75) - 0.02 * sin(wv), -TS * 0.7, z0 * 0.2 - 0.02], [x1, -TS, 0]], taper(thick * 1.15, thick), 11, 5), mt);
      const l = 0.62 - 0.1 * abs(u) + 0.07 * (i % 2) - (0.03);
      add(lo, tube([[x1, 0, 0], [x1 + 0.025 * cos(wv), -l * 0.3, -0.035], [x1 - 0.03 * cos(wv), -l * 0.65, 0.03], [x1 + 0.03 * sin(wv), -l * 0.9, 0.065], [x1 + 0.05 * sin(wv), -l, 0.13]], taper(thick, 0.004), 14, 5), mt);
      add(lo, ball(thick * 1.3, 7, 5), i % 2 ? mg : cy, [x1, 0, 0]);
      for (const k of [0.36, 0.7]) add(c, ball(thick * 1.25, 6, 5), i % 2 ? mg : cy, [mix(x0, x1, k) + 0.02 * sin(wv) * (k < 0.5 ? 1 : -1), -TS * (k < 0.5 ? 0.33 : 0.7), k < 0.5 ? z0 * 0.6 + 0.045 : z0 * 0.2 - 0.02]);
    }
  }
  return bake(root);
}
function animQualle(f, s) {
  const { body, torso, oral, bell, armL, foreL, armR, foreR } = f.j, t = s.t, m = s.move, h = s.hurt, a = s.attack, q = s.special, d = s.death;
  const W = a < 0 ? 0 : sm(a, 0, 0.28) * (1 - sm(a, 0.3, 0.38)), F = a < 0 ? 0 : ease.out(sat((a - 0.3) / 0.1)) * (1 - sm(a, 0.5, 0.95)), R = a < 0.4 ? 0 : sin((a - 0.4) / 0.6 * PI * 4) * (1 - (a - 0.4) / 0.6) * 0.5;
  const C = q < 0 ? 0 : sm(q, 0, 0.34) * (1 - sm(q, 0.38, 0.5)), S = q < 0 ? 0 : ease.out(sat((q - 0.38) / 0.13)) * (1 - sm(q, 0.74, 1)), z = (S + 0.5 * C) * sin(t * 55) * 0.02;
  const D = d < 0 ? 0 : sm(d, 0.05, 0.8), DB = d < 0 ? 0 : ease.io(sat((d - 0.25) / 0.6)), L = 1 - D;
  // Schwimmstoß: schnelles Zusammenziehen, langes Öffnen (beim Schweben schneller)
  const w = t * 2.3, w2 = t * 4.6, pul = mix(sin(w + 0.55 * sin(w)), sin(w2 + 0.55 * sin(w2)), m), lag = mix(sin(w - 1.1), sin(w2 - 1.1), m), am = (0.045 + 0.035 * m) * L;
  const k = am * pul + 0.17 * W - 0.2 * F - 0.12 * R + 0.2 * C - 0.17 * S + 0.08 * h;
  body.position.set(z + h * 0.03 * sin(t * 48), L * (0.03 + 0.035 * lag + 0.02 * m - 0.07 * W + 0.06 * F - 0.09 * C + 0.17 * S) - 0.78 * DB, -0.04 * W + 0.06 * F - 0.05 * h + 0.12 * DB); body.rotation.set((0.11 * m - 0.08 * W + 0.06 * F - 0.2 * h) * L, 0.08 * sin(t * 0.7) * L, 0.035 * sin(t * 0.9) * L + z);
  torso.position.y = 0.98 - 0.12 * DB; torso.rotation.set(0.02 * sin(w - 0.6) - 0.1 * W + 0.12 * F + 0.18 * C - 0.2 * S - 0.12 * h - 1.38 * DB, 0.06 * sin(t * 0.8) * L, 0.03 * sin(t * 1.1) + 0.14 * DB);
  bell.position.set(0, 0.5 + 0.02 * pul * L + 0.05 * C - 0.02 * F + 0.05 * S + 0.18 * DB, -0.05); bell.scale.set(1 - k + 0.1 * DB, 1 + 1.15 * k - 0.62 * DB, 1 - k + 0.1 * DB);
  bell.rotation.set(-0.36 + 0.03 * sin(w - 0.4) - 0.04 * m + 0.12 * W - 0.2 * F + 0.1 * C + 0.02 * S - 0.1 * h + 1.72 * DB, 0.05 * sin(t * 0.5) * L, 0.04 * sin(t * 0.8 - 0.5) * L);
  oral.scale.set(1 + 0.03 * lag - 0.15 * C + 0.4 * S + 0.12 * F + 0.15 * DB, 1 - 0.04 * lag - 0.12 * S - 0.1 * DB, 1 + 0.03 * lag - 0.15 * C + 0.4 * S + 0.12 * F - 0.5 * DB); oral.position.y = 0.98 - 0.02 * DB;
  oral.rotation.set((0.06 * sin(t * 1.6) + 0.26 * m + 0.06 * sin(w2 - 1.5) * m + 0.12 * W - 0.18 * F - 0.12 * h) * L - 1.42 * DB, 0.16 * sin(t * 0.8) * L + 0.7 * C - 0.9 * S, 0.06 * sin(t * 1.3) * L);
  // Arme: betend offen, im Angriff nach vorn stoßend, bei der Entladung hochgerissen
  const ax = 0.3 - 0.17 * W - 0.1 * F - 0.23 * C + 0.12 * S, ay = 0.12 + 0.025 * sin(t * 1.5) + 0.05 * W + 0.14 * F + 0.05 * C + 0.42 * S, az = 0.22 - 0.06 * W + 0.22 * F - 0.02 * C - 0.2 * S - 0.12 * m + 0.06 * h, o = 0.03 * sin(t * 1.5 - 1.4);
  reach(armL, foreL, QA, QA, mix(ax, 0.42, DB), mix(ay, 0.05, DB), mix(az, 0.18, DB), 0.8, -0.6, -0.3); reach(armR, foreR, QA, QA, mix(-ax, -0.42, DB), mix(ay + o, 0.0, DB), mix(az, 0.15, DB), -0.8, -0.6, -0.3);
  // Tentakel: Welle läuft von oben nach unten, bei der Entladung strahlenförmig hinaus
  for (let i = 0; i < 3; i++) {
    const c = f.j[CLU[i][0]], lo = f.j[CLU[i][0] + '2'], p = t * 1.55 + i * 2.1, back = i === 2 ? 1 : 0.25;
    const fl = 0.02 + 0.075 * sin(p) - 0.12 * lag * am * 8 * 0.3 + 0.34 * m * back - 0.16 * W + 0.5 * F + 0.25 * R - 0.24 * C + 1.12 * S + 0.1 * h, fo = 0.05 + 0.13 * sin(p - 1.2) + 0.25 * m * back + 0.1 * W - 0.1 * F + 0.55 * R - 0.32 * C + 0.42 * S + z * 4 + 0.15 * h;
    const sw = (0.07 * cos(p * 0.8) + (i === 2 ? 0 : (i ? -1 : 1) * 0.22 * m)) * L;
    c.rotation.set(-mix(fl, 1.47, DB), CLU[i][1], sw); lo.rotation.set(-mix(fo, 0.12, DB), 0, 0.09 * cos(p * 0.8 - 1.1) * L + 0.4 * DB); c.scale.y = 1 - 0.35 * DB;
  }
}

export const figures = {
  anglerin: { height: 2.05, build: buildAnglerin, animate: animAnglerin },
  graetling: { height: 1.5, build: buildGraetling, animate: animGraetling },
  qualle: { height: 2.0, build: buildQualle, animate: animQualle },
};
