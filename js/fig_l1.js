// Lampenwacht I: Wärterin, Funken, Harpunier.
import { THREE, G as K, M, joint, add, pair, bake, ease } from './kit.js';
const { sin, cos, PI, max, min, abs, sqrt, floor, acos } = Math, TAU = PI * 2;

// ---------- Farben ----------
const OIL = M(0xa86a14, { c2: 0xdb9a28, r: 0.45 }), OILD = M(0x92560f, { c2: 0xc07c1c, r: 0.45 }), RED = M(0xa82a20, { c2: 0xd2402f, r: 0.75 }), REDL = M(0x8e241c, { r: 0.85 }),
  SAIL = M(0xc4b48e, { c2: 0xf0e6cb, r: 0.9 }), BRASS = M(0xb8812f, { c2: 0xe0ad54, m: 0.8, r: 0.34 }), BRASSD = M(0x8a5f26, { c2: 0xb07f38, m: 0.7, r: 0.42 }), IRON = M(0x46525a, { c2: 0x74858e, m: 0.65, r: 0.42 }),
  LEA = M(0x4a2e1e, { c2: 0x75492e, r: 0.6 }), LEAL = M(0x7a4c2c, { c2: 0xa06a3e, r: 0.6 }), LEAD = M(0x33231a, { c2: 0x54382a, r: 0.55 }), WOOD = M(0x6a4326, { c2: 0x94643a, r: 0.65 }), ROPE = M(0x8a6232, { c2: 0xc2924e, r: 0.95 }),
  NAVY = M(0x25404c, { c2: 0x3c6070, r: 0.9 }), GLOW = M(0xffa23a, { e: 1.7 }), HOT = M(0xffc862, { e: 1.9 }), EMBER = M(0xff6a1c, { e: 1.7 }), LENS = M(0xffbe62, { o: 0.46, r: 0.06, e: 0.55 }),
  EYEW = M(0xf6efdf, { r: 0.25, e: 0.12 }), INK = M(0x1a1414, { r: 0.25 }), GLINT = M(0xffffff, { e: 1.3 }), MOUTH = M(0x4a1d1a, { r: 0.6 }), TOOTH = M(0xf3e8d0, { r: 0.4 }), STITCH = M(0xf3dfae, { r: 0.9 });

const SLV = M(0xc9882a, { r: 0.45 }), RSLV = M(0xc23c2c, { r: 0.7 });

// ---------- Geometrie ----------
// Handy-Budget: Segmentzahlen der Rundungen gemeinsam herunterskalieren
const q_ = (n, k, lo) => Math.max(lo, Math.round(n * k));
const G = { ...K, box: (w, h, d, b) => max(w, h, d) < 0.075 ? new THREE.BoxGeometry(w, h, d) : K.box(w, h, d, b), ball: (r, a = 14, b = 10) => K.ball(r, q_(a, 0.68, 5), q_(b, 0.66, 4)), dome: (r, a = 14, b = 6, g) => K.dome(r, q_(a, 0.72, 6), q_(b, 0.6, 2), g), ring: (R, r, a = 20, b = 6, g) => K.ring(R, r, q_(a, a > 4 ? 0.7 : 1, 4), q_(b, 0.66, 3), g),
  lathe: (p, n = 18) => K.lathe(p, q_(n, 0.68, 6)), cyl: (a, b, h, n = 12) => K.cyl(a, b, h, q_(n, 0.7, 4)), cone: (r, h, n = 8) => K.cone(r, h, q_(n, 0.7, 3)), tube: (p, r, a = 16, b = 8, c) => K.tube(p, r, q_(a, 0.58, 2), q_(b, 0.62, 3), c) };
// Freie Fläche fn(u,v) => [x,y,z]
function sheet(fn, nu, nv) {
  const p = [], ix = [];
  for (let i = 0; i <= nv; i++) for (let k = 0; k <= nu; k++) p.push(...fn(k / nu, i / nv));
  for (let i = 0; i < nv; i++) for (let k = 0; k < nu; k++) { const a = i * (nu + 1) + k, b = a + nu + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const path = (fn, n) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
// Stiche und Nieten: flache Vierseitpyramiden (4 Dreiecke), Spitze nach außen
const stud = r => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([r, 0, 0, 0, r, 0, -r, 0, 0, 0, -r, 0, 0, 0, r], 3)); g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); g.computeVertexNormals(); return g; };
const dots = (J, fn, n, mat, r, scl = [1, 1, 1]) => { for (let i = 0; i < n; i++) { const p = fn(n > 1 ? i / (n - 1) : 0); add(J, stud(r), mat, p.slice(0, 3), [0, Math.atan2(p[0], p[2]), 0], scl); } };
const buckle = (J, pos, ry, s, mat = BRASS) => { const g = G.ring(s, s * 0.2, 4, 6); g.rotateZ(PI / 4); add(J, g, mat, pos, [0, ry, 0], [1.15, 0.9, 1]); add(J, G.cyl(s * 0.12, s * 0.12, s * 1.5, 5), mat, pos, [0, ry, PI / 2]); };
const knob = (J, pos, ry, r, mat = BRASS) => add(J, G.ball(r, 9, 5), mat, pos, [0, ry, 0], [1, 1, 0.55]);
// Greifende Faust um die lokale Z-Achse, Griffmitte bei y
function fist(J, mat, y, s, side) {
  add(J, G.ball(0.062 * s, 10, 8), mat, [side * 0.02 * s, y + 0.045 * s, 0], [0, 0, 0], [0.95, 0.75, 1.15]);
  for (let i = 0; i < 4; i++) { const g = G.ring(0.045 * s, 0.0205 * s, 8, 6, 4.3); if (side > 0) g.scale(-1, 1, 1), g.index.array.reverse(), g.computeVertexNormals(); add(J, g, mat, [0, y, (i - 1.5) * 0.037 * s], [0, 0, side * -0.9]); }
  add(J, G.tube([[side * -0.03 * s, y + 0.055 * s, 0.05 * s], [side * -0.055 * s, y + 0.02 * s, 0.085 * s], [side * -0.02 * s, y - 0.045 * s, 0.075 * s]], u => 0.024 * s * (1 - u * 0.25), 6, 6), mat);
}
// Gesicht mit Augen, Lidern, Nase, Brauen, Mund. R = Kopfradius, Mitte bei y
function face(J, y, R, o) {
  const S = M(o.skin, { c2: o.skin2, r: 0.6 }), BL = M(o.blush, { r: 0.65 }), HR = o.hair, es = o.eye ?? 0.2;
  add(J, G.warp(G.ball(R, 20, 14), v => { const k = v.y / R; if (k < 0) { v.x *= 1 + k * (o.jaw ?? 0.2); v.z *= 1 + k * 0.08; v.y *= 1.08; } v.x *= 0.96; }), S, [0, y, 0]);
  for (const q of [-1, 1]) {
    const ex = q * 0.37 * R, ey = y + 0.06 * R, ez = 0.83 * R;
    add(J, G.ball(es * R, 12, 9), EYEW, [ex, ey, ez], [0, q * 0.25, 0], [1, 1.1, 0.7]);
    add(J, G.ball(es * R * 0.62, 10, 7), M(o.iris, { r: 0.2, e: 0.15 }), [ex - q * 0.012 * R, ey, ez + es * R * 0.42], [0, 0, 0], [1, 1.1, 0.5]);
    add(J, G.ball(es * R * 0.36, 8, 6), INK, [ex - q * 0.014 * R, ey, ez + es * R * 0.63], [0, 0, 0], [1, 1.1, 0.45]);
    add(J, G.gem(es * R * 0.15), GLINT, [ex + 0.05 * R, ey + 0.07 * R, ez + es * R * 0.76]);
    add(J, G.dome(es * R * 1.14, 12, 5, 1.25), S, [ex, ey + 0.005, ez - 0.01 * R], [0.25 + (o.lid ?? 0), q * 0.25, -q * (o.slant ?? 0.1)], [1.04, 1.08, 0.8]);
    if (o.bags) add(J, G.tube([[ex - q * 0.2 * R, ey - 0.16 * R, ez + 0.05 * R], [ex, ey - 0.26 * R, ez + 0.08 * R], [ex + q * 0.2 * R, ey - 0.15 * R, ez - 0.05 * R]], 0.028 * R, 6, 5), S);
    add(J, G.tube([[q * 0.13 * R, ey + (0.29 - (o.frown ?? 0)) * R, 0.99 * R], [q * 0.36 * R, ey + 0.4 * R, 0.94 * R], [q * 0.64 * R, ey + 0.27 * R, 0.76 * R]], u => R * (o.brow ?? 0.07) * (1.1 - u * 0.65), 7, 6), HR);
    add(J, G.ball(0.2 * R, 10, 7), BL, [q * 0.52 * R, y - 0.27 * R, 0.7 * R], [0, q * 0.6, 0], [1.15, 0.9, 0.42]);
    add(J, G.ball(0.2 * R, 10, 8), S, [q * 0.97 * R, y - 0.02 * R, -0.02 * R], [0, q * 0.5, 0], [0.5, 1.2, 0.85]);
    add(J, G.ball(0.1 * R, 7, 5), BL, [q * 1.04 * R, y - 0.02 * R, 0.05 * R], [0, q * 0.5, 0], [0.5, 1.2, 0.8]);
  }
  const n = o.nose ?? 1;
  add(J, G.tube([[0, y + 0.12 * R, 0.93 * R], [0, y - 0.03 * R, (1.0 + 0.09 * n) * R], [0, y - 0.17 * R, (0.98 + 0.18 * n) * R]], u => R * (0.07 + 0.09 * u) * n, 6, 8), S);
  add(J, G.ball(0.145 * R * n, 10, 8), BL, [0, y - 0.16 * R, (0.97 + 0.19 * n) * R]); pair(J, G.ball(0.08 * R * n, 7, 6), S, [0.11 * R * n, y - 0.19 * R, (0.95 + 0.12 * n) * R]);
  return S;
}

// ---------- Bewegung ----------
const kf = (p, K) => { if (!(p >= 0)) return K[1]; if (p <= K[0]) return K[1]; for (let i = 2; i < K.length; i += 2) if (p <= K[i]) { const u = (p - K[i - 2]) / (K[i] - K[i - 2]); return K[i - 1] + (K[i + 1] - K[i - 1]) * u * u * (3 - 2 * u); } return K[K.length - 1]; };
const mix = (a, b, u) => a + (b - a) * u, sat = x => max(0, min(1, x));
const vT = new THREE.Vector3(), vP = new THREE.Vector3(), vU = new THREE.Vector3(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3(), mR = new THREE.Matrix4(), qI = new THREE.Quaternion();
// Zweiknochen-IK: up/lo sind Gelenke entlang -Y (Längen a, b). Ziel und Polrichtung im Raum des Elterngelenks. flex=1 Ellbogen, -1 Knie.
function reach(up, lo, a, b, tx, ty, tz, px, py, pz, flex = 1) {
  vT.set(tx, ty, tz).sub(up.position); const d = min(max(vT.length(), 0.05), (a + b) * 0.999); vT.normalize();
  vP.set(px, py, pz); vP.addScaledVector(vT, -vP.dot(vT)).normalize();
  const ca = min(1, max(-1, (a * a + d * d - b * b) / (2 * a * d))), sa = sqrt(1 - ca * ca);
  vU.copy(vT).multiplyScalar(ca).addScaledVector(vP, sa);
  vZ.copy(vT).multiplyScalar(d).addScaledVector(vU, -a).normalize(); const phi = acos(min(1, max(-1, vZ.dot(vU))));
  vZ.copy(vP).addScaledVector(vU, -vP.dot(vU)).normalize().multiplyScalar(-flex);
  vY.copy(vU).negate(); vX.crossVectors(vY, vZ); mR.makeBasis(vX, vY, vZ); up.quaternion.setFromRotationMatrix(mR);
  lo.rotation.set(-flex * phi, 0, 0);
}
// Punkt (Figurenraum) in den Raum eines direkten Kindes der Wurzel
// Richtet die lokale Z-Achse eines Handgegenstands im Raum des Oberkörpers aus
const vD = new THREE.Vector3(), Z1 = new THREE.Vector3(0, 0, 1), qA = new THREE.Quaternion();
const aim = (J, up, lo, x, y, z) => J.quaternion.copy(qA.copy(up.quaternion).multiply(lo.quaternion).invert()).multiply(qA.setFromUnitVectors(Z1, vD.set(x, y, z).normalize()));
const vL = new THREE.Vector3(), toLocal = (J, x, y, z) => vL.set(x, y, z).sub(J.position).applyQuaternion(qI.copy(J.quaternion).invert());
const vG = new THREE.Vector3(), onJoint = (J, x, y, z) => vG.set(x, y, z).applyQuaternion(J.quaternion).add(J.position);
function legs(j, hip, a, b, d, lx, ly, lz, rx, ry, rz, out = 0.25) {
  const B = j.body, L = a + b;
  toLocal(B, lx, ly, lz); reach(j.thighL, j.shinL, a, b, mix(vL.x, hip + 0.1, d), mix(vL.y, -L * 0.93, d), mix(vL.z, 0.1, d), out, 0, 1, -1);
  toLocal(B, rx, ry, rz); reach(j.thighR, j.shinR, a, b, mix(vL.x, -hip - 0.06, d), mix(vL.y, -L * 0.97, d), mix(vL.z, 0, d), -out, 0, 1, -1);
}

// =====================================================================  WÄRTERIN
const W = { a: 0.27, b: 0.27 };
function buildW() {
  const root = new THREE.Group(), body = joint(root, 'body', 0, 0.93, 0), skirt = joint(body, 'skirt'), torso = joint(body, 'torso', 0, 0.02, 0), head = joint(torso, 'head', 0, 0.47, 0.02);
  // Mantel, vorn offen, rot gefüttert
  const coat = (off) => (u, v) => { const a = 0.2 + v * 0.1 + u * (TAU - 0.4 - v * 0.2), f = v * (0.03 * cos(a * 8) + 0.014 * cos(a * 13 + 1)), r = 0.235 + 0.215 * v ** 1.25 + 0.02 * sin(v * PI) + f + off; return [sin(a) * r, 0.03 - 0.79 * v + 0.012 * cos(a * 8) * v, cos(a) * r * 0.9 - 0.05 * v * v * (1 - cos(a)) * 0.5]; };
  const c0 = coat(0), c1 = coat(-0.018);
  add(skirt, sheet(c0, 48, 6), OIL); add(skirt, sheet(c1, 32, 3), REDL);
  add(skirt, G.tube(path(u => c0(u, 0.995), 60), 0.017, 78, 6), RED);
  for (const e of [0, 1]) add(skirt, G.tube(path(v => c0(e, v), 8), 0.015, 14, 6), RED);
  for (const e of [0.028, 0.972]) dots(skirt, u => c0(e, 0.08 + u * 0.86), 13, STITCH, 0.0105, [0.6, 1.5, 0.55]);
  dots(skirt, u => coat(0.004)(0.02 + u * 0.96, 0.94), 40, STITCH, 0.0105, [1.5, 0.6, 0.55]);
  // Rückenfalte und Taschen
  for (const q of [-1, 1]) { const uc = 0.5 + q * 0.3, pk = o => (u, v) => coat(o)(uc + (u - 0.5) * 0.125, 0.2 + v * 0.24); add(skirt, sheet((u, v) => { const e = min(u, 1 - u, v, 1 - v) > 0.01 ? 0.026 : 0.007; return pk(e)(u, v); }, 6, 5), OILD); add(skirt, sheet((u, v) => coat(v > 0.97 ? 0.024 : 0.038)(uc + (u - 0.5) * 0.145, 0.18 + v * 0.085), 8, 3), OIL); const b = coat(0.04)(uc, 0.24); knob(skirt, b, 0, 0.02); }
  // Wollrock darunter
  add(skirt, sheet((u, v) => { const a = u * TAU, r = 0.2 + 0.14 * v + 0.016 * v * cos(a * 12); return [sin(a) * r, -0.7 * v, cos(a) * r * 0.86]; }, 32, 2), NAVY);
  add(skirt, G.tube(path(u => [sin(u * TAU) * 0.347, -0.66, cos(u * TAU) * 0.3], 20), 0.012, 36, 5), SAIL);
  // Gürtel mit Schnalle, Schlüsselbund, Beutel
  add(skirt, G.lathe([[0.235, -0.045], [0.262, -0.04], [0.266, 0], [0.262, 0.04], [0.235, 0.045]], 32), LEA, [0, 0.02, 0], [0, 0, 0], [1, 1, 0.9]); buckle(skirt, [0, 0.02, 0.247], 0, 0.052);
  dots(skirt, u => { const a = 0.5 + u * 5.3; return [sin(a) * 0.268, 0.02, cos(a) * 0.241]; }, 14, BRASS, 0.011);
  add(skirt, G.ring(0.05, 0.009, 16, 6), BRASS, [0.2, -0.07, 0.23], [0, 0.6, 0]);
  for (let i = 0; i < 3; i++) { const x = 0.17 + i * 0.035, z = 0.25 - i * 0.022, r = -0.3 + i * 0.25; add(skirt, G.cyl(0.008, 0.008, 0.13, 6), i === 1 ? IRON : BRASS, [x + r * 0.05, -0.18, z + 0.012], [0, 0, r]); add(skirt, G.ring(0.022, 0.007, 10, 5), i === 1 ? IRON : BRASS, [x, -0.115, z + 0.012], [0, 0.5, 0]); add(skirt, G.box(0.034, 0.028, 0.01), i === 1 ? IRON : BRASS, [x + r * 0.11 + 0.014, -0.23, z + 0.012], [0, 0, r]); }

  // Oberkörper
  const TS = [[0.2, -0.04], [0.235, 0], [0.245, 0.12], [0.262, 0.24], [0.25, 0.34], [0.18, 0.42], [0.11, 0.46], [0.09, 0.5]];
  add(torso, G.warp(G.lathe(TS, 28), v => { v.z *= 0.86; }), OIL);
  add(torso, G.plate([[-0.02, -0.02], [0.045, -0.02], [0.055, 0.28], [-0.03, 0.28]], 0.02, 0.008), OILD, [-0.01, 0, 0.218], [-0.02, 0, 0]);
  for (let i = 0; i < 3; i++) { knob(torso, [-0.025, 0.05 + i * 0.075, 0.232 + i * 0.004], 0, 0.02); knob(torso, [0.07, 0.05 + i * 0.075, 0.222 + i * 0.004], 0.3, 0.02); add(torso, G.tube([[-0.02, 0.05 + i * 0.075, 0.236 + i * 0.004], [0.025, 0.052 + i * 0.075, 0.248 + i * 0.004], [0.068, 0.05 + i * 0.075, 0.23 + i * 0.004]], 0.008, 5, 5), ROPE); }
  // Sturmkragen (Schulterumhang)
  const cape = off => (u, v) => { const a = 0.24 + u * (TAU - 0.48), r = 0.1 + 0.25 * sqrt(v) + v * v * 0.022 * cos(a * 9) + off, wide = 1 + 0.27 * sin(a) ** 2; return [sin(a) * r * wide, 0.475 - 0.05 * v - 0.23 * v ** 2.6 - (1 - cos(a)) * 0.03 * v, cos(a) * r * 0.9]; };
  add(torso, sheet(cape(0), 36, 5), OILD); add(torso, sheet(cape(-0.014), 24, 2), REDL); add(torso, G.tube(path(u => cape(0)(u, 0.995), 50), 0.015, 62, 6), RED); for (const e of [0, 1]) add(torso, G.tube(path(v => cape(0)(e, v), 6), 0.013, 10, 6), RED);
  dots(torso, u => cape(0.005)(0.02 + u * 0.96, 0.87), 28, STITCH, 0.0105, [1.5, 0.6, 0.55]);
  // Schal
  for (let i = 0; i < 2; i++) add(torso, G.tube(path(u => { const a = u * TAU; return [sin(a) * (0.128 - i * 0.012), 0.452 + i * 0.036 + 0.014 * sin(a * 2 + i), cos(a) * (0.122 - i * 0.012) + 0.01]; }, 14).slice(0, 14), u => 0.034 + 0.005 * sin(u * 88), 30, 7, true), NAVY);
  add(torso, sheet((u, v) => { const x = (u - 0.5) * 0.085; return [x + 0.04 + v * 0.03, 0.47 - v * 0.24, 0.165 + 0.075 * sin(v * 2.1) + 0.012 * cos(u * PI * 4)]; }, 8, 6), NAVY); for (let i = 0; i < 5; i++) add(torso, G.cone(0.011, 0.05, 5), NAVY, [0.04 + i * 0.018, 0.215, 0.232], [PI, 0, 0]);
  add(torso, G.ball(0.045, 10, 8), RED, [0.035, 0.455, 0.165], [0, 0, 0.4], [1.2, 1, 0.8]);
  // Brosche: kleine Sonne
  add(torso, G.cyl(0.036, 0.036, 0.014, 12), BRASS, [-0.075, 0.4, 0.232], [PI / 2 - 0.5, 0, 0]); add(torso, G.ball(0.02, 8, 6), GLOW, [-0.075, 0.405, 0.24]);

  // Kopf
  const HY = 0.17, R = 0.175, GREY = M(0x9aa3a4, { c2: 0xdcdfd8, r: 0.8 });
  add(head, G.cyl(0.07, 0.085, 0.16, 12), M(0xc98d6c), [0, 0.03, 0]);
  const S = face(head, HY, R, { skin: 0xd59877, skin2: 0xeebb98, blush: 0xe09478, iris: 0x3f8f9c, hair: GREY, brow: 0.065, nose: 0.95, eye: 0.2, jaw: 0.24, bags: true, slant: 0.14, lid: 0.04, frown: -0.05 });
  add(head, G.tube([[-0.058, HY - 0.082, 0.146], [-0.02, HY - 0.098, 0.168], [0.03, HY - 0.096, 0.167], [0.066, HY - 0.072, 0.142]], 0.0125, 10, 7), M(0xa03c34, { r: 0.5 })); add(head, G.ball(0.045, 9, 7), S, [0, HY - 0.15, 0.115], [0, 0, 0], [1, 0.8, 0.9]);
  for (const q of [-1, 1]) { add(head, G.ring(0.02, 0.006, 10, 5), BRASS, [q * 0.182, HY - 0.055, 0.0], [0, 0.6, 0]); add(head, G.tube([[q * 0.032, HY + 0.034, 0.17], [q * 0.068, HY + 0.049, 0.169], [q * 0.112, HY + 0.03, 0.138]], 0.006, 6, 5), INK); }
  // Haar seitlich, Ansatz
  add(head, G.warp(G.dome(R * 1.07, 20, 8, 1.75), v => { v.x += 0.004 * sin(v.z * 90); }), GREY, [0, HY, -0.012], [-0.5, 0, 0]);
  for (const q of [-1, 1]) for (let i = 0; i < 3; i++) add(head, G.tube([[q * (0.1 + i * 0.022), HY + 0.12, 0.125 - i * 0.03], [q * (0.165 + i * 0.008), HY + 0.05, 0.085 - i * 0.035], [q * (0.16 + i * 0.01), HY - 0.05 - i * 0.012, 0.05 - i * 0.045]], u => 0.02 * (1 - u * 0.75), 7, 5), GREY);
  // Südwester: Sechsteilige Krone, hinten lange Krempe
  const HT = 0.235;
  add(head, sheet((u, v) => { const a = u * TAU, t = v * PI / 2, pn = abs(sin(a * 3)), r = 0.198 * cos(t) ** 0.75 * (1 + 0.035 * pn); return [sin(a) * r, HT + 0.165 * sin(t), cos(a) * r - 0.01]; }, 28, 5), OIL);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; add(head, G.tube(path(v => { const t = v * PI / 2 * 0.96, r = 0.2 * cos(t) ** 0.75; return [sin(a) * r, HT + 0.168 * sin(t), cos(a) * r - 0.01]; }, 6), 0.007, 8, 5), OILD); }
  knob(head, [0, HT + 0.168, -0.01], 0, 0.025);
  const brim = d => (u, v) => { const a = u * TAU, back = (1 - cos(a)) / 2, w = 0.07 + 0.2 * back ** 1.7, up = 1.25 - 2.05 * back ** 0.55, r = 0.19 + w * v; return [sin(a) * r, HT + 0.008 + d + up * w * v ** 1.3 + 0.006 * sin(a * 5) * v, cos(a) * r - 0.01]; };
  add(head, sheet(brim(0.006), 32, 3), OIL); add(head, sheet(brim(-0.008), 32, 2), REDL); add(head, G.tube(path(u => brim(-0.001)(u, 1), 40).slice(0, 40), 0.0135, 48, 6, true), OILD);
  dots(head, u => brim(0.012)(u * 0.98, 0.8), 26, STITCH, 0.01, [1.4, 0.5, 0.8]);
  add(head, G.tube(path(u => { const a = u * TAU; return [sin(a) * 0.205, HT + 0.03, cos(a) * 0.205 - 0.01]; }, 20).slice(0, 20), 0.017, 36, 6, true), RED);
  add(head, G.cyl(0.042, 0.047, 0.02, 14), BRASS, [0, HT + 0.07, 0.19], [PI / 2 - 0.35, 0, 0]); add(head, G.dome(0.03, 12, 5), GLOW, [0, HT + 0.074, 0.197], [PI / 2 - 0.35, 0, 0], [1, 0.7, 1]);
  // Zopf in zwei Gelenken
  const plait = (J, n, r0, r1) => { for (let i = 0; i < n; i++) { const r = mix(r0, r1, i / (n - 1)), y = -i * 0.062; for (const q of [-1, 1]) add(J, G.gem(r, 1), GREY, [q * r * 0.42, y - (q > 0 ? 0.031 : 0), 0], [0, 0, q * 0.65], [0.72, 1.2, 0.8]); } };
  const b1 = joint(head, 'braid1', 0.15, 0.06, 0.03), b2 = joint(b1, 'braid2', 0, -0.36, 0); add(b1, G.ball(0.062, 10, 8), GREY, [0, 0.03, 0.03]); plait(b1, 6, 0.064, 0.064); plait(b2, 5, 0.064, 0.048);
  add(b2, G.cyl(0.034, 0.038, 0.045, 10), RED, [0, -0.315, 0]); for (const q of [-1, 1]) add(b2, G.plate([[0, 0], [0.075, 0.03], [0.07, -0.04]], 0.012, 0.005), RED, [0, -0.315, -0.034], [0, 0, q > 0 ? 0 : PI]); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; add(b2, G.cone(0.02, 0.12, 6), GREY, [sin(a) * 0.014, -0.39, cos(a) * 0.014], [PI + cos(a) * -0.12, 0, sin(a) * 0.12]); }

  // Arme
  for (const [q, n] of [[-1, 'R'], [1, 'L']]) {
    const A = joint(torso, 'arm' + n, q * 0.235, 0.32, 0), F = joint(A, 'fore' + n, 0, -W.a, 0);
    add(A, G.warp(G.lathe([[0.001, -0.31], [0.05, -0.3], [0.077, -0.26], [0.084, -0.17], [0.09, -0.09], [0.08, 0], [0.05, 0.04], [0.001, 0.05]], 16), v => { v.x += 0.006 * sin(v.y * 60 + v.z * 20); }), SLV);
    add(F, G.warp(G.lathe([[0.001, 0.088], [0.058, 0.07], [0.09, 0.015], [0.084, -0.05], [0.094, -0.11], [0.112, -0.165], [0.098, -0.17], [0.06, -0.14]], 18), v => { v.z += 0.006 * sin(v.y * 70); }), SLV);
    add(F, G.ring(0.108, 0.017, 20, 6), RED, [0, -0.155, 0], [PI / 2, 0, 0]); knob(F, [q * 0.103, -0.115, 0], PI / 2, 0.016);
    add(F, G.cyl(0.052, 0.046, 0.08, 12), LEA, [0, -0.18, 0]); fist(F, LEAL, -W.b, 1.12, q);
  }
  // Stiefel
  for (const [q, n] of [[-1, 'R'], [1, 'L']]) { const B = joint(body, 'boot' + n, q * 0.13, -0.93, 0.03); boot(B, 0, 1, LEAD, LEAL); add(B, G.lathe([[0.075, 0.12], [0.082, 0.22], [0.08, 0.3]], 14), LEAD); }

  // Stab: Ursprung = Griff der rechten Hand
  const st = joint(torso, 'staff', -0.42, 0.1, 0.22);
  add(st, G.warp(G.cyl(0.024, 0.03, 1.72, 10), v => { v.x += 0.006 * sin(v.y * 9); }), WOOD, [0, -0.19, 0]); add(st, G.lathe([[0.001, -1.07], [0.02, -1.05], [0.036, -1.0], [0.036, -0.9], [0.03, -0.88]], 12), BRASS);
  add(st, G.tube(path(u => { const a = u * TAU * 9; return [sin(a) * 0.031, -0.13 + u * 0.24, cos(a) * 0.031]; }, 72), 0.0095, 72, 5), ROPE); for (const y of [-0.16, 0.14, -0.55]) add(st, G.ring(0.03, 0.01, 14, 6), BRASS, [0, y, 0], [PI / 2, 0, 0]);
  add(st, G.lathe([[0.026, 0.5], [0.04, 0.53], [0.034, 0.57], [0.07, 0.62], [0.15, 0.66], [0.17, 0.665], [0.17, 0.69], [0.13, 0.7], [0.001, 0.7]], 20), BRASS);
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + 0.5; add(st, G.tube([[sin(a) * 0.03, 0.47, cos(a) * 0.03], [sin(a) * 0.11, 0.51, cos(a) * 0.11], [sin(a) * 0.135, 0.6, cos(a) * 0.135], [sin(a) * 0.1, 0.645, cos(a) * 0.1]], 0.01, 10, 5), BRASSD); }
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; add(st, G.cyl(0.008, 0.009, 0.31, 6), BRASS, [sin(a) * 0.15, 0.84, cos(a) * 0.15]); add(st, G.gem(0.013), BRASS, [sin(a) * 0.17, 0.7, cos(a) * 0.17]); }
  for (const y of [0.735, 0.985]) add(st, G.ring(0.151, 0.008, 24, 5), BRASS, [0, y, 0], [PI / 2, 0, 0]);
  add(st, G.lathe([[0.14, 0.985], [0.185, 0.985], [0.18, 1.01], [0.12, 1.06], [0.065, 1.095], [0.05, 1.12], [0.052, 1.14], [0.03, 1.15], [0.022, 1.165], [0.03, 1.185], [0.001, 1.205]], 20), RED); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; add(st, G.tube([[sin(a) * 0.183, 1.0, cos(a) * 0.183], [sin(a) * 0.122, 1.063, cos(a) * 0.122], [sin(a) * 0.066, 1.1, cos(a) * 0.066]], 0.009, 6, 5), BRASS); }
  add(st, G.ball(0.026, 10, 8), BRASS, [0, 1.19, 0]); add(st, G.cone(0.01, 0.07, 6), BRASS, [0, 1.24, 0]);
  // Fresnel-Linse
  const ln = joint(st, 'lens', 0, 0.84, 0), pr = [[0.05, -0.125]]; for (let i = 0; i < 7; i++) { const y = -0.12 + i * 0.034, r = 0.075 + 0.045 * cos((i - 3) * 0.42); pr.push([r, y], [r + 0.017, y + 0.017], [r, y + 0.032]); } pr.push([0.05, 0.123]);
  add(ln, G.lathe(pr, 12), LENS); for (const q of [0, PI]) { add(ln, G.ring(0.052, 0.009, 18, 5), BRASS, [sin(q) * 0.128, 0, cos(q) * 0.128]); add(ln, G.ball(0.045, 10, 7), HOT, [0, 0, cos(q) * 0.118], [0, 0, 0], [1, 1, 0.45]); }
  add(ln, G.lathe([[0.001, -0.1], [0.032, -0.08], [0.05, -0.03], [0.042, 0.03], [0.018, 0.08], [0.001, 0.11]], 12), HOT);
  // Blitzstern, nur bei Angriff sichtbar
  const fl = joint(st, 'flash', 0, 0.84, 0); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, L = i % 2 ? 0.4 : 0.68; const g = G.cone(0.028, L, 5); g.translate(0, L / 2 + 0.1, 0); add(fl, g, M(0xffdc92, { e: 2.6, o: 0.75 }), [0, 0, 0], [i % 3 ? 0.35 : -0.35, 0, a]); } add(fl, G.ball(0.21, 16, 10), M(0xffd88a, { e: 1.8, o: 0.4 }));
  return bake(root);
}
// Stiefel mit Absatz, Sohle, Kappe, Schnürung; y0 = Sohle
function boot(P, y0, s, mat, trim, tilt = 0) {
  const J = new THREE.Group(); J.position.y = y0; J.rotation.x = -tilt; P.add(J); y0 = 0;
  add(J, G.warp(G.ball(0.1 * s, 16, 10), v => { v.x *= 0.86 + max(0, v.z) * 1.2; v.z *= 1.65; v.y *= v.y > 0 ? 0.95 - max(0, v.z) * 1.6 : 0.62; }), mat, [0, y0 + 0.075 * s, 0.045 * s]);
  add(J, G.lathe([[0.068 * s, 0.05 * s], [0.072 * s, 0.12 * s], [0.075 * s, 0.17 * s]], 14), mat, [0, y0, -0.01 * s]);
  add(J, G.warp(G.cyl(0.1 * s, 0.103 * s, 0.03 * s, 18), v => { v.z = v.z * 1.38 + 0.022 * s; v.x *= 0.84 + max(0, v.z) * 0.9 / s; }), M(0x241a14, { r: 0.8 }), [0, y0 + 0.016 * s, 0.045 * s]); add(J, new THREE.BoxGeometry(0.12 * s, 0.034 * s, 0.07 * s), M(0x241a14, { r: 0.8 }), [0, y0 + 0.018 * s, -0.052 * s]);
  add(J, G.dome(0.078 * s, 12, 5), trim, [0, y0 + 0.032 * s, 0.158 * s], [0.12, 0, 0], [1.1, 0.88, 0.85]);
  for (let i = 0; i < 3; i++) add(J, G.tube([[-0.045 * s, y0 + (0.11 + i * 0.03) * s, (0.09 - i * 0.022) * s], [0, y0 + (0.127 + i * 0.03) * s, (0.108 - i * 0.022) * s], [0.045 * s, y0 + (0.11 + i * 0.03) * s, (0.09 - i * 0.022) * s]], 0.009 * s, 5, 5), trim);
}
const WA = { sl: [0, 0, 0.24, 0, 0.4, 0.32, 0.66, 0.3, 0.95, 0], // Angriff: Ausholen, Stoß bei 0.4, Nachfedern
  tw: [0, 0, 0.26, -0.62, 0.4, 0.55, 0.55, 0.42, 1, 0], ln: [0, 0, 0.26, -0.2, 0.4, 0.34, 0.6, 0.24, 1, 0], bz: [0, 0, 0.26, -0.12, 0.4, 0.17, 0.62, 0.12, 1, 0], bob: [0, 0, 0.26, 0.02, 0.4, -0.08, 0.65, -0.05, 1, 0],
  rx: [0, 0, 0.26, 0.05, 0.4, 0.9, 0.52, 0.82, 0.66, 0.74, 1, 0], px: [0, 0, 0.26, 0.1, 0.4, 0.24, 0.65, 0.2, 1, 0], py: [0, 0, 0.26, 0.1, 0.4, 0.12, 0.65, 0.1, 1, 0], pz: [0, 0, 0.26, -0.17, 0.4, 0.24, 0.65, 0.14, 1, 0], two: [0, 0, 0.16, 1, 0.72, 1, 0.95, 0], fl: [0.34, 0, 0.41, 1, 0.6, 0], st: [0, 0, 0.26, 0, 0.38, 1, 0.68, 1, 1, 0],
};
const WS = { bob: [0, 0, 0.3, -0.13, 0.5, 0.035, 0.75, 0.02, 1, 0], ln: [0, 0, 0.3, 0.3, 0.5, -0.24, 0.75, -0.18, 1, 0], up: [0, 0, 0.3, -0.12, 0.48, 1, 0.78, 0.95, 1, 0], tw: [0, 0, 0.3, -0.25, 0.5, 0.25, 0.78, 0.2, 1, 0], arm: [0, 0, 0.28, 0.2, 0.5, 1, 0.78, 0.95, 1, 0], fl: [0.44, 0, 0.52, 1.75, 0.62, 1.25, 0.86, 0], hd: [0, 0, 0.3, 0.3, 0.5, -0.3, 0.8, -0.2, 1, 0] };
function animW(f, s) {
  const j = f.j, t = s.t, A = s.attack, X = s.special, mv = s.move, h = s.hurt || 0, d = s.death >= 0 ? ease.io(sat(s.death * 1.25)) : 0, k = 1 - d, br = sin(t * 1.9), ph = t * 8.2, w = sin(ph), up = kf(X, WS.up);
  const tw = kf(A, WA.tw) + kf(X, WS.tw), ln = kf(A, WA.ln) + kf(X, WS.ln);
  j.body.position.set(0.02 * sin(t * 0.9) * k * (1 - mv), mix(0.93 + kf(A, WA.bob) + kf(X, WS.bob) + mv * 0.028 * abs(cos(ph)) - h * 0.05, 0.3, d) + 0.28 * ease.bump(d) * (d < 1 ? 0.3 : 0), kf(A, WA.bz) - h * 0.1 + d * 0.12);
  j.body.rotation.set(ln * 0.35 + mv * 0.09 - h * 0.18 - d * 1.52, tw * 0.3 + mv * 0.09 * w, mv * 0.035 * w + d * 0.12 + sin(d * PI) * 0.2);
  j.skirt.rotation.set(-ln * 0.3 + mv * 0.05 + 0.012 * sin(t * 1.3) + kf(A, WA.st) * 0.05, -tw * 0.25 + mv * 0.1 * sin(ph - 0.9), 0.018 * sin(t * 1.1) + mv * 0.05 * sin(ph - 0.7));
  j.skirt.scale.set(1 + mv * 0.02 * cos(ph * 2) + up * 0.05, 1, 1 + mv * 0.05 + up * 0.05);
  j.torso.rotation.set(0.05 + ln * 0.65 + mv * 0.06 - h * 0.25, tw * 0.7 - mv * 0.14 * w, 0.02 * sin(t * 0.9)); j.torso.scale.set(1 + br * 0.008, 1 + br * 0.008, 1 + br * 0.016);
  j.head.rotation.set(-0.16 - ln * 0.75 + kf(X, WS.hd) * 0.6 + 0.03 * sin(t * 1.9 - 0.6) + h * 0.35 + d * 0.1, -tw * 0.5 + 0.16 * sin(t * 0.55) * (1 - mv) * k + d * 0.7, 0.05 * sin(t * 0.8) + h * 0.2);
  const swing = ln * 0.8 - up * 0.35;
  j.braid1.rotation.set(-0.72 - max(0, swing) * 0.3 - 0.3 * abs(tw) - mv * 0.06 * sin(ph * 2) + 0.03 * sin(t * 1.7) + d * 0.1, 0, 0.05 * sin(t * 1.25) + mv * 0.09 * sin(ph - 1.1) - tw * 0.1 + d * 0.5);
  j.braid2.rotation.set(0.72 - max(0, swing) * 0.5 - mv * 0.12 * (1 + sin(ph * 2 - 1)) + 0.05 * sin(t * 1.7 - 1) + d * 0.05, 0, 0.08 * sin(t * 1.25 - 0.9) + mv * 0.25 * sin(ph - 2) - tw * 0.35 + d * 0.4);
  // Stab
  j.staff.position.set(-0.42 + kf(A, WA.px) + up * 0.12 - d * 0.1, 0.1 + kf(A, WA.py) + up * 0.62 + mv * 0.05 * max(0, w) - br * 0.004, 0.22 + kf(A, WA.pz) - up * 0.06 + mv * 0.05 * cos(ph) - h * 0.05 - d * 0.32);
  j.staff.rotation.set(kf(A, WA.rx) + mv * 0.16 * cos(ph) - ln * 0.4 + 0.02 * sin(t * 0.9) - h * 0.2 - d * 0.1, -tw * 0.85, 0.06 - up * 0.12 + d * 0.5);
  const sl = kf(A, WA.sl); onJoint(j.staff, 0, sl, 0); j.staff.position.copy(vG); // Stab gleitet beim Stoß durch die Hände
  onJoint(j.staff, 0, -sl, 0); reach(j.armR, j.foreR, W.a, W.b, vG.x, vG.y, vG.z, -0.8, -0.35, -0.7);
  const two = max(kf(A, WA.two), 0), ar = kf(X, WS.arm); onJoint(j.staff, 0, -0.22 - sl, 0);
  let lx = mix(0.36, 0.36 + 0.22, ar), ly = mix(-0.06 + br * 0.01, 0.5, ar), lz = mix(0.17, 0.12, ar) - mv * 0.16 * w; lx += h * 0.12 + d * 0.2; ly += h * 0.2 + d * 0.2;
  reach(j.armL, j.foreL, W.a, W.b, mix(lx, vG.x, two), mix(ly, vG.y, two), mix(lz, vG.z, two), 0.7, -0.5, -0.7);
  // Stiefel bleiben am Boden
  const sR = kf(A, WA.st), stepL = max(0, cos(ph)) * mv, stepR = max(0, -cos(ph)) * mv;
  toLocal(j.body, 0.13, stepL * 0.1, 0.04 + mv * 0.2 * w + sR * 0.24); j.bootL.position.lerpVectors(vL, vT.set(0.14, -0.86, 0.02), d); toLocal(j.body, -0.14, stepR * 0.1, 0.0 - mv * 0.2 * w - sR * 0.02); j.bootR.position.lerpVectors(vL, vT.set(-0.13, -0.88, 0), d);
  j.bootL.rotation.set(mv * (0.35 * -w * (1 - stepL)) * 0.6 - j.body.rotation.x * k, 0.22, 0); j.bootR.rotation.set(mv * 0.2 * w - j.body.rotation.x * k, -0.25, 0);
  // Licht
  const fl = kf(A, WA.fl) + kf(X, WS.fl), dim = 1 - d * 0.75; j.lens.rotation.y = t * 1.1 + kf(A, WA.fl) * 0.6; j.lens.scale.setScalar((1 + 0.03 * sin(t * 11) + min(fl, 1) * 0.1) * dim);
  j.flash.visible = fl > 0.02; j.flash.scale.setScalar(max(0.01, fl * (0.92 + 0.12 * sin(t * 47)))); j.flash.rotation.set(-j.staff.rotation.x * 0.5, t * 2.5, t * 1.5);
}

// =====================================================================  FUNKEN
const F_ = { a: 0.27, b: 0.26, ua: 0.19, ub: 0.19, hy: 0.607 };
function buildF() {
  const root = new THREE.Group(), body = joint(root, 'body', 0, F_.hy, 0), torso = joint(body, 'torso', 0, 0.05, 0), head = joint(torso, 'head', 0, 0.33, 0.01);
  const TROU = M(0x4a5348, { c2: 0x76806c, r: 0.9 }), HAIR = M(0x3a2018, { c2: 0x7a4024, r: 0.7 }), COAT = M(0xa62c20, { c2: 0xdc4a34, r: 0.7 });
  // Becken, Hosenbund, Flicken
  add(body, G.warp(G.lathe([[0.001, -0.11], [0.09, -0.1], [0.145, -0.04], [0.15, 0.03], [0.135, 0.09]], 22), v => { v.z *= 0.84; }), TROU); add(body, G.lathe([[0.135, 0.03], [0.156, 0.035], [0.156, 0.075], [0.135, 0.08]], 24), LEA, [0, 0, 0], [0, 0, 0], [1, 1, 0.86]); buckle(body, [0, 0.055, 0.137], 0, 0.034);
  // Hemd
  add(torso, G.warp(G.lathe([[0.12, 0], [0.13, 0.05], [0.142, 0.15], [0.14, 0.24], [0.09, 0.3], [0.055, 0.34]], 20), v => { v.z *= 0.82; }), SAIL); for (let i = 0; i < 4; i++) add(torso, G.ball(0.009, 6, 5), BRASSD, [0, 0.05 + i * 0.05, 0.112 + i * 0.003]);
  // Kurze Jacke mit Schoß, vorn offen
  const jk = o => (u, v) => { const g = 0.36 - 0.14 * sin(v * PI), a = g + u * (TAU - 2 * g), r = (v < 0.25 ? mix(0.085, 0.165, sin(v / 0.25 * PI / 2)) : 0.165 + 0.012 * sin((v - 0.25) * 5) + max(0, v - 0.68) * 0.17) + max(0, v - 0.5) * 0.03 * cos(a * 7) + o; return [sin(a) * r * 1.02, 0.305 - v * 0.31 - (1 - cos(a)) * 0.012 * v, cos(a) * r * 0.86]; };
  add(torso, sheet(jk(0), 44, 10), COAT); add(torso, sheet(jk(-0.012), 28, 6), M(0xd09a3a, { r: 0.8 })); add(torso, G.tube(path(u => jk(0)(u, 1), 34), 0.011, 52, 6), OIL); for (const e of [0, 1]) { add(torso, G.tube(path(v => jk(0)(e, v), 8), 0.011, 14, 6), OIL); for (let i = 0; i < 4; i++) { const p = jk(0.008)(e ? 0.955 : 0.045, 0.3 + i * 0.19); knob(torso, p, e ? -0.5 : 0.5, 0.0155); } }
  dots(torso, u => jk(0.004)(0.03 + u * 0.94, 0.91), 30, STITCH, 0.008, [1.5, 0.6, 0.6]);
  add(torso, G.tube([jk(0.006)(0.5, 0.2), jk(0.007)(0.5, 0.5), jk(0.007)(0.5, 0.8), jk(0.006)(0.5, 0.97)], 0.006, 10, 5), REDL); // Rückennaht
  const pt = jk(0.004)(0.62, 0.55); add(torso, G.plate([[-0.04, -0.035], [0.035, -0.04], [0.04, 0.03], [-0.035, 0.04]], 0.008, 0.004), M(0x6b7d5c, { r: 0.9 }), pt, [0, PI + 0.7, 0.2]); dots(torso, u => { const a = u * TAU; return [pt[0] + cos(a) * 0.028, pt[1] + sin(a) * 0.036, pt[2] - 0.01]; }, 9, STITCH, 0.006);
  // Halstuch + wehender Zipfel
  add(torso, G.tube(path(u => { const a = u * TAU; return [sin(a) * 0.088, 0.31 + 0.012 * cos(a * 2), cos(a) * 0.085 + 0.004]; }, 12).slice(0, 12), u => 0.031 + 0.005 * sin(u * 60), 32, 8, true), OIL); add(torso, G.ball(0.034, 9, 7), OILD, [-0.03, 0.305, -0.1]);
  const sc = torso, sx = -0.03; for (const q of [0, 1]) for (const st of [0, 1, 2, 3]) add(sc, sheet((u, v0) => { const v = (st + v0) / 4, x = (u - 0.5) * (0.055 + 0.045 * v); return [sx + x + (q ? 0.055 : -0.03) * v * 1.4 + 0.012 * sin(v * 9), 0.305 - v * (q ? 0.2 : 0.27), -0.125 - 0.13 * v + 0.018 * sin(v * 8 + q * 2) + 0.007 * cos(u * 6)]; }, 5, 3), st % 2 ? SAIL : OIL);
  // Umhängetasche mit Wunderkerzen
  add(torso, G.tube(path(u => { const a = u * TAU, n = sin(a); return [n * (n > 0 ? 0.19 : 0.125), 0.15 - (n > 0 ? 0.14 : 0.155) * n, cos(a) * 0.17 * (1 - 0.3 * max(0, -n))]; }, 18).slice(0, 18), 0.0145, 40, 5, true), LEA);
  const bag = new THREE.Group(); bag.position.set(0.165, -0.02, -0.03); bag.rotation.z = 0.1; torso.add(bag); add(bag, G.warp(G.box(0.1, 0.15, 0.17, 0.25), v => { v.x *= 1 - v.y * 1.2; }), LEAL, [0.05, -0.05, 0]); add(bag, G.plate([[-0.092, 0.06], [0.092, 0.06], [0.092, -0.02], [0.05, -0.05], [-0.05, -0.05], [-0.092, -0.02]], 0.014, 0.006), LEA, [0.106, -0.03, 0], [0, PI / 2, 0]); knob(bag, [0.12, -0.065, 0], PI / 2, 0.016);
  for (let i = 0; i < 7; i++) { const x = 0.025 + (i % 3) * 0.024, z = -0.065 + i * 0.021, l = 0.16 + (i * 37 % 5) * 0.016, r = (i - 3) * 0.07; add(bag, G.cyl(0.0055, 0.0055, l, 5), IRON, [x, 0.04 + l / 2 - 0.03, z + r * 0.05], [r, 0, -0.12]); add(bag, G.cyl(0.013, 0.012, l * 0.5, 6), i % 2 ? M(0xb9b2a4) : RED, [x + 0.008, 0.04 + l * 0.85, z + r * 0.12], [r, 0, -0.12]); }
  // Kopf
  const HY = 0.2, R = 0.185; add(head, G.cyl(0.048, 0.055, 0.12, 10), M(0xb87552), [0, 0.02, 0]);
  const S = face(head, HY, R, { skin: 0xd8956a, skin2: 0xf0b184, blush: 0xe8946a, iris: 0xc07a1c, hair: HAIR, brow: 0.075, nose: 0.8, eye: 0.255, jaw: 0.26, slant: 0.12, lid: -0.3, frown: -0.1 });
  add(head, sheet((u, v) => { const x = (u - 0.5) * 0.12, c = 1 - 4 * (u - 0.5) ** 2; return [x + 0.01, HY - 0.075 - 0.038 * c * v - (1 - (abs(u - 0.5) * 2) ** 2) * 0.008, 0.166 - x * x * 3.5 - v * 0.01 * c + 0.002]; }, 10, 3), MOUTH); add(head, sheet((u, v) => { const x = (u - 0.5) * 0.085; return [x + 0.01, HY - 0.082 - v * 0.013, 0.1705 - x * x * 3.5]; }, 6, 1), TOOTH); add(head, G.box(0.006, 0.014, 0.004), MOUTH, [0.012, HY - 0.0885, 0.172]);
  for (let i = 0; i < 8; i++) { const q = i < 4 ? -1 : 1, k = i % 4; add(head, G.gem(0.0062), M(0xa85a34), [q * (0.075 + (k % 2) * 0.026), HY - 0.038 - floor(k / 2) * 0.018, 0.166 - (k % 2) * 0.014]); }
  add(head, G.ball(0.02, 7, 5), M(0x3a2c26), [0.115, HY - 0.06, 0.13], [0, 0.7, 0.4], [1.3, 0.6, 0.35]); // Rußfleck
  // Haar: Schopf aus Strähnen, Spitzen angesengt und glimmend
  add(head, G.dome(R * 1.06, 20, 9, 1.65), HAIR, [0, HY, -0.014], [-0.42, 0, 0]);
  // kurz geschorene Seiten, oben ein mit Messing gebundener Docht-Schopf, dessen Spitze glimmt
  for (let i = 0; i < 11; i++) { const a = 0.75 + i / 10 * (TAU - 1.5), e = 0.02 * sin(i * 5); add(head, G.tube([[sin(a) * 0.19, HY - 0.0 + e, cos(a) * 0.185 - 0.012], [sin(a) * 0.17, HY + 0.12, cos(a) * 0.155 - 0.02], [sin(a) * 0.05, HY + 0.205, cos(a) * 0.045 - 0.035]], u => 0.036 * (0.65 + 0.35 * sin(u * PI)), 8, 6), HAIR); }
  for (let i = 0; i < 4; i++) { const x = -0.075 + i * 0.05; add(head, G.tube([[x * 0.5, HY + 0.2, -0.01], [x, HY + 0.19, 0.1], [x + 0.025, HY + 0.135, 0.165]], u => 0.036 * (1 - u * 0.6), 7, 6), HAIR); }
  add(head, G.tube([[0.115, HY + 0.12, 0.13], [0.165, HY + 0.05, 0.15], [0.16, HY - 0.03, 0.135], [0.185, HY - 0.085, 0.14]], u => 0.024 * (1 - u * 0.8), 9, 6), HAIR); add(head, G.ball(0.015, 7, 5), EMBER, [0.185, HY - 0.088, 0.14]);
  add(head, G.lathe([[0.05, -0.028], [0.062, -0.02], [0.058, 0], [0.062, 0.02], [0.05, 0.028]], 16), BRASS, [0, HY + 0.225, -0.04], [-0.2, 0, 0]);
  const tuft = joint(head, 'tuft', 0, HY + 0.235, -0.043); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, w = i === 6 ? 0 : 1; add(tuft, G.tube(path(u => { const r = (0.028 + 0.034 * sin(min(1, u * 1.35) * PI)) * w * (1 - u * 0.85), b = a + u * 2.6; return [sin(b) * r + 0.02 * sin(u * 4), u * (0.23 + (i % 3) * 0.02), cos(b) * r - 0.05 * u * u]; }, 6), u => 0.034 * (1 - u) ** 0.7 + 0.004, 14, 7), i % 2 ? HAIR : M(0x5a2f1c, { c2: 0xb0541c, r: 0.7 })); }
  add(tuft, G.ball(0.021, 9, 7), EMBER, [-0.014, 0.245, -0.05], [0, 0, 0], [0.9, 1.7, 0.9]); add(tuft, G.ball(0.011, 7, 5), HOT, [-0.014, 0.28, -0.052], [0, 0, 0], [0.8, 1.8, 0.8]);
  // Schutzbrille auf der Stirn
  for (const q of [-1, 1]) { const p = [q * 0.07, HY + 0.108, 0.158], rt = [PI / 2 - 0.55, 0, -q * 0.32]; add(head, G.lathe([[0.05, -0.03], [0.058, -0.02], [0.06, 0.02], [0.052, 0.032], [0.044, 0.026]], 16), BRASS, p, rt); add(head, G.dome(0.046, 14, 5), M(0xd97a18, { e: 0.55, r: 0.08 }), [p[0] + q * 0.003, p[1] + 0.008, p[2] + 0.013], rt, [1, 0.5, 1]); add(head, G.gem(0.011), GLINT, [p[0] + 0.012, p[1] + 0.034, p[2] + 0.032]); }
  add(head, G.tube([[-0.025, HY + 0.11, 0.18], [0, HY + 0.118, 0.186], [0.025, HY + 0.11, 0.18]], 0.012, 5, 6), LEA); add(head, G.tube(path(u => { const a = 0.62 + u * (TAU - 1.24); return [sin(a) * 0.202, HY + 0.095 - 0.05 * (1 - cos(a)) * 0.5, cos(a) * 0.2 - 0.004]; }, 16), 0.016, 34, 6), LEA);
  // Arme mit Wunderkerzen
  for (const [q, n] of [[-1, 'R'], [1, 'L']]) {
    const A = joint(torso, 'arm' + n, q * 0.155, 0.235, 0), E = joint(A, 'fore' + n, 0, -F_.ua, 0);
    add(A, G.warp(G.lathe([[0.001, -0.235], [0.05, -0.215], [0.058, -0.17], [0.054, -0.11], [0.066, -0.05], [0.07, 0], [0.045, 0.05], [0.001, 0.062]], 14), v => { v.x += 0.004 * sin(v.y * 90 + v.z * 30); }), RSLV); add(A, G.plate([[-0.035, -0.03], [0.035, -0.03], [0.03, 0.03], [-0.03, 0.03]], 0.012, 0.006), LEAL, [0, -0.185, -0.05], [0.1, 0, 0]);
    add(E, G.lathe([[0.001, 0.055], [0.045, 0.04], [0.056, 0], [0.052, -0.05], [0.058, -0.085], [0.05, -0.09]], 14), RSLV); add(E, G.ring(0.054, 0.0125, 16, 6), OIL, [0, -0.085, 0], [PI / 2, 0, 0]); add(E, G.cyl(0.032, 0.03, 0.07, 9), S, [0, -0.115, 0]);
    add(E, G.lathe([[0.034, -0.105], [0.04, -0.125], [0.036, -0.15]], 10), LEA); fist(E, LEAL, -F_.ub, 0.82, q);
    const K = joint(E, 'spark' + n, 0, -F_.ub, 0); add(K, G.cyl(0.009, 0.009, 0.34, 6), IRON, [0, 0, 0.1], [PI / 2, 0, 0]); add(K, G.cyl(0.018, 0.016, 0.14, 7), M(0x8d8578, { r: 0.9 }), [0, 0, 0.22], [PI / 2, 0, 0]); add(K, G.ring(0.012, 0.007, 8, 4), RED, [0, 0, -0.065], [0, 0, 0]);
    const L = new THREE.Group(); L.position.z = 0.31; K.add(L); add(L, G.ball(0.036, 10, 8), HOT);
    for (let i = 0; i < 18; i++) { const y = 1 - (i + 0.5) / 9, a = i * 2.4, r = sqrt(max(0, 1 - y * y)), l = 0.095 + (i * 7 % 5) * 0.03; vX.set(cos(a) * r, y, sin(a) * r); const g = G.cone(0.012, l, 4); g.translate(0, l / 2 + 0.02, 0); const m = add(L, g, i % 3 ? GLOW : HOT); m.quaternion.setFromUnitVectors(vY.set(0, 1, 0), vX); if (i % 2) add(L, G.gem(0.012), i % 4 === 1 ? HOT : EMBER, [vX.x * (l + 0.05), vX.y * (l + 0.05), vX.z * (l + 0.05)]); }
  }
  // Beine: Pluderhose, Ringelstrümpfe, klobige Stiefel
  for (const [q, n] of [[-1, 'R'], [1, 'L']]) {
    const A = joint(body, 'thigh' + n, q * 0.082, -0.03, 0), E = joint(A, 'shin' + n, 0, -F_.a, 0);
    add(A, G.warp(G.lathe([[0.001, -0.33], [0.05, -0.325], [0.078, -0.28], [0.088, -0.2], [0.084, -0.1], [0.08, 0], [0.05, 0.05], [0.001, 0.07]], 16), v => { v.x += 0.005 * sin(v.y * 60 + v.z * 25); }), TROU); add(A, G.ring(0.058, 0.012, 16, 5), LEA, [0, -0.315, 0], [PI / 2, 0, 0]); if (q > 0) { add(A, G.plate([[-0.035, -0.035], [0.04, -0.03], [0.035, 0.04], [-0.04, 0.03]], 0.01, 0.005), OILD, [0, -0.235, 0.083], [0, 0, 0.15]); dots(A, u => [0.03 * cos(u * TAU), -0.235 + 0.03 * sin(u * TAU), 0.093], 9, STITCH, 0.006); }
    for (let i = 0; i < 5; i++) add(E, G.lathe([[0.045, 0], [0.054, 0.012], [0.046, 0.026]], 12), i % 2 ? RED : SAIL, [0, -0.03 - i * 0.026, 0]); add(E, G.cyl(0.046, 0.042, 0.2, 12), SAIL, [0, -0.06, 0]);
    boot(E, -F_.b - 0.05, 0.88, LEA, LEAL, q > 0 ? 0.2 : 0.25); add(E, G.ring(0.066, 0.016, 16, 6), LEAL, [0, -0.158, -0.006], [PI / 2, 0, 0]);
  }
  return bake(root);
}
const FA = { tw: [0, 0, 0.24, -0.8, 0.4, 0.75, 0.58, 0.6, 1, 0], ln: [0, 0, 0.24, -0.25, 0.4, 0.45, 0.6, 0.32, 1, 0], x: [0, 0, 0.24, -0.06, 0.4, 0.12, 0.6, 0.26, 1, 0], y: [0, 0, 0.24, 0.3, 0.34, 0.4, 0.4, 0.2, 0.6, -0.12, 1, 0], z: [0, 0, 0.24, -0.34, 0.34, -0.02, 0.4, 0.22, 0.6, 0.06, 1, 0], bob: [0, 0, 0.24, 0.025, 0.4, -0.06, 0.65, -0.04, 1, 0], bz: [0, 0, 0.24, -0.08, 0.4, 0.13, 0.65, 0.09, 1, 0], step: [0, 0, 0.2, 0, 0.38, 1, 0.7, 1, 1, 0], lift: [0.08, 0, 0.24, 1, 0.38, 0], vis: [0.38, 1, 0.41, 0, 0.78, 0, 0.9, 1.25, 1, 1], ly: [0, 0, 0.24, 1, 0.4, -0.3, 1, 0] };
const FS = { cr: [0, 0, 0.28, 1, 0.45, 0, 1, 0], go: [0.26, 0, 0.46, 1, 0.72, 0.9, 0.95, 0], tw: [0, 0, 0.28, -0.5, 0.5, 0.35, 0.75, 0.1, 1, 0], fl: [0, 1, 0.25, 0.7, 0.46, 2.1, 0.75, 1.7, 1, 1] };
function animF(f, s) {
  const j = f.j, t = s.t, A = s.attack, X = s.special, h = s.hurt || 0, d = s.death >= 0 ? ease.io(sat(s.death * 1.3)) : 0, k = 1 - d, go = kf(X, FS.go), cr = kf(X, FS.cr), mv = s.move * (1 - go), ph = t * 13, w = sin(ph), c = cos(ph), idle = (1 - mv) * k * (1 - go) * (1 - cr), hop = abs(sin(t * 3.1)) * idle;
  const tw = kf(A, FA.tw) + kf(X, FS.tw), ln = kf(A, FA.ln) + go * 0.75 + cr * 0.45;
  j.body.position.set(0.012 * sin(t * 3.1) * idle, mix(F_.hy - 0.025 + hop * 0.018 + kf(A, FA.bob) - cr * 0.16 + go * 0.03 + mv * (0.045 * abs(c) - 0.02) - h * 0.06, 0.13, d) + ease.bump(d) * 0.12, kf(A, FA.bz) + go * 0.1 - cr * 0.08 - h * 0.1 + d * 0.05);
  j.body.rotation.set(ln * 0.45 + mv * 0.2 - h * 0.2 - d * 1.5, tw * 0.35 + mv * 0.16 * w, 0.03 * sin(t * 3.1) * idle + d * 0.2);
  j.torso.rotation.set(ln * 0.5 + mv * 0.12 - h * 0.25 + 0.02 * sin(t * 6.2) * idle, tw * 0.65 - mv * 0.34 * w, -0.04 * sin(t * 3.1) * idle); j.torso.scale.setScalar(1 + 0.012 * sin(t * 3.4));
  j.head.rotation.set(-0.14 - ln * 0.85 - mv * 0.24 + h * 0.4 + 0.05 * hop, -tw * 0.85 + mv * 0.16 * w + 0.28 * sin(t * 0.9) * sin(t * 0.37 + 1) * idle + d * 0.5, 0.09 * sin(t * 1.55) * idle + h * 0.25);
  // Hände
  const bx = 0.31, rx = -bx + kf(A, FA.x) - go * 0.08 - h * 0.08, ry = 0.13 + 0.02 * sin(t * 3.1) + kf(A, FA.y) + mv * 0.05 * c - go * 0.04 - cr * 0.02 + h * 0.15, rz = 0.17 + kf(A, FA.z) - mv * 0.2 * w - go * 0.42 - cr * 0.12;
  reach(j.armR, j.foreR, F_.ua, F_.ub, mix(rx, -0.42, d), mix(ry, 0.36, d), mix(rz, -0.02, d), -0.55, -0.5 + kf(A, FA.ly) * 0.4, -0.7);
  const lyA = kf(A, FA.ly); reach(j.armL, j.foreL, F_.ua, F_.ub, mix(bx + go * 0.08 + h * 0.1, 0.45, d), mix(0.17 + 0.025 * sin(t * 3.1 + 1) + lyA * 0.12 - mv * 0.05 * c + h * 0.15 - go * 0.06, 0.12, d), mix(0.16 + mv * 0.2 * w + lyA * 0.1 - go * 0.4 - cr * 0.1, -0.02, d), 0.55, -0.6, -0.7);
  // Füße
  const stp = kf(A, FA.step), lf = kf(A, FA.lift), sl = max(0, c), sr = max(0, -c);
  legs(j, 0.082, F_.a, F_.b, d, 0.115, 0.05 + mv * sl * 0.15 + lf * 0.1 + go * 0.16 + hop * 0.008, 0.02 + mv * 0.23 * w + stp * 0.2 + go * 0.34, -0.115, 0.05 + mv * sr * 0.15 + go * 0.14, -0.01 - mv * 0.23 * w - stp * 0.1 - go * 0.42);
  // Funkenflug
  const fs = (A >= 0 ? 1 + 0.35 * ease.bump(A / 0.4) : 1) * kf(X, FS.fl) * (1 - d * 0.85), fk = 0.94 + 0.11 * sin(t * 41) + 0.08 * sin(t * 67);
  aim(j.sparkR, j.armR, j.foreR, -0.45 + kf(A, FA.x) - go * 0.3, 0.85 - go * 0.6 - mv * 0.2, 0.4 + kf(A, FA.z) * 2.2 - go * 1.3); aim(j.sparkL, j.armL, j.foreL, 0.45 + go * 0.3, 0.85 - go * 0.6 - mv * 0.2, 0.4 - go * 1.3);
  j.tuft.rotation.set(-0.1 - mv * (0.35 + 0.1 * sin(ph * 2)) - go * 0.7 + 0.06 * sin(t * 2.7) - kf(A, FA.ln) * 0.6 + cr * 0.4, 0, 0.09 * sin(t * 1.9) + mv * 0.12 * sin(ph - 1) - tw * 0.2);
  const vR = max(0.001, kf(A, FA.vis)), gR = fs * fk, gL = fs * (1.9 - fk); j.sparkR.scale.set(gR * vR, gR * vR, vR * (0.8 + 0.2 * fs)); j.sparkL.scale.set(gL, gL, 0.8 + 0.2 * fs); j.sparkR.rotateZ(floor(t * 24) * 1.7); j.sparkL.rotateZ(floor(t * 24 + 0.5) * 1.3);
}

// =====================================================================  HARPUNIER
const H_ = { a: 0.37, b: 0.36, ua: 0.3, ub: 0.3, hy: 0.845 };
function buildH() {
  const root = new THREE.Group(), body = joint(root, 'body', 0, H_.hy, 0), torso = joint(body, 'torso', 0, 0.08, 0), head = joint(torso, 'head', 0, 0.56, 0.05);
  const WOOL = M(0xb28c5c, { c2: 0xf0cf9c, r: 0.95 }), WOOLD = M(0x9c7444, { c2: 0xd6ae76, r: 0.95 }), BEARD = M(0x7c3216, { c2: 0xc9622a, r: 0.75 }), TR = M(0x2c444f, { c2: 0x46646f, r: 0.85 });
  add(body, G.warp(G.lathe([[0.001, -0.17], [0.15, -0.15], [0.27, -0.06], [0.3, 0.04], [0.29, 0.12]], 26), v => { v.z *= 0.86; }), TR);
  add(body, G.lathe([[0.29, 0.02], [0.325, 0.03], [0.33, 0.065], [0.325, 0.1], [0.29, 0.11]], 32), LEA, [0, 0, 0], [0, 0, 0], [1, 1, 0.9]); buckle(body, [0, 0.065, 0.305], 0, 0.062); dots(body, u => { const a = 0.4 + u * (TAU - 0.8); return [sin(a) * 0.333, 0.065, cos(a) * 0.3]; }, 18, BRASS, 0.013);
  // Köcher mit Ersatzspitzen, Messer
  add(body, G.warp(G.box(0.11, 0.17, 0.15, 0.2), v => { v.x *= 1 + v.y * 0.8; }), LEAL, [0.35, -0.02, 0.04]); add(body, G.box(0.125, 0.05, 0.165, 0.2), LEA, [0.355, 0.065, 0.04]); knob(body, [0.42, 0.045, 0.04], PI / 2, 0.018);
  add(body, G.lathe([[0.001, -0.17], [0.022, -0.14], [0.03, 0], [0.032, 0.02]], 8), LEAD, [0.2, 0.0, 0.27], [0.1, 0, 0.25], [1, 1, 0.6]); add(body, G.cyl(0.016, 0.019, 0.1, 8), WOOD, [0.185, 0.07, 0.29], [0.1, 0, 0.25]); add(body, G.ball(0.022, 8, 6), BRASS, [0.172, 0.12, 0.293]);
  // Strickpullover: Rippenbündchen, Zopfmuster
  const TP = [[0.29, -0.02], [0.35, 0.02], [0.372, 0.1], [0.37, 0.2], [0.355, 0.32], [0.33, 0.42], [0.25, 0.5], [0.15, 0.545], [0.12, 0.57]];
  const prof = y => { for (let i = 1; i < TP.length; i++) if (y <= TP[i][1]) { const a = TP[i - 1], b = TP[i], u = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * u; } return 0.12; };
  const skin = (a, y, o = 0) => { const r = prof(y) + o; return [sin(a) * r, y, cos(a) * r * (0.86 + 0.05 * max(0, cos(a)) * (1 - abs(y - 0.12) * 3))]; };
  add(torso, sheet((u, v) => { const y = -0.02 + v * 0.59, a = u * TAU; return skin(a, y, 0.0045 * cos(a * 36) + 0.003 * sin(v * 130)); }, 32, 8), WOOL);
  const ribs = (n, f) => sheet((u, v) => f(u * TAU, v, 0.011 * cos(u * TAU * n)), n * 2, 3);
  add(torso, ribs(26, (a, v, o) => skin(a, -0.045 + v * 0.105, o + 0.012 * sin(v * PI))), WOOLD);
  for (const a0 of [-0.62, 0.62, PI - 0.6, PI, PI + 0.6]) for (const q of [0, PI]) add(torso, G.tube(path(v => { const y = 0.07 + v * 0.4; return skin(a0 + 0.055 * sin(v * PI * 6 + q), y, 0.01 + 0.012 * cos(v * PI * 6 + q)); }, 26), 0.0195, 21, 5), WOOL);
  for (let i = 0; i < 2; i++) add(torso, G.tube(path(u => { const a = u * TAU; return [sin(a) * (0.145 - i * 0.012), 0.55 + i * 0.04, cos(a) * (0.135 - i * 0.012) + 0.02]; }, 14).slice(0, 14), u => 0.034 + 0.004 * sin(u * 170), 34, 7, true), WOOLD);
  // Tauwerk über linker Schulter, quer
  for (let i = 0; i < 3; i++) { const o = i * 0.055 - 0.05; add(torso, G.tube(path(u => { const a = u * TAU, cx = sin(a), y = 0.24 + o * 0.7 + 0.25 * cx, z = cos(a), r = 0.4 + (i % 2) * 0.018; return [cx * 0.31 + 0.02 - o * 0.7 + (cx > 0 ? 0.0 : -0.05 * -cx), y + (cx > 0.8 ? 0.02 : 0), z * r * 0.93]; }, 20).slice(0, 20), u => 0.031, 42, 7, true), ROPE); }
  for (const a of [0.5, 2.7]) { const cx = sin(a); add(torso, G.ring(0.085, 0.017, 14, 6), LEA, [cx * 0.31 + 0.02, 0.24 + 0.25 * cx, cos(a) * 0.38], [0, a, 0.9 * (cos(a) > 0 ? 1 : -1)], [1.1, 1, 1.4]); }
  // Kopf
  const HY = 0.15, R = 0.185; add(head, G.cyl(0.1, 0.115, 0.14, 12), M(0xb06a48), [0, 0.0, -0.02]);
  const S = face(head, HY, R, { skin: 0xc07c58, skin2: 0xe0a07a, blush: 0xcf6e50, iris: 0x4a86a0, hair: BEARD, brow: 0.125, nose: 1.45, eye: 0.185, jaw: 0.0, slant: -0.16, lid: 0.12, frown: 0.11 });
  add(head, G.tube([[-0.12, HY + 0.085, 0.125], [-0.1, HY + 0.0, 0.158], [-0.09, HY - 0.05, 0.155]], 0.0075, 7, 5), M(0xe8b59a)); // Narbe
  // Bart: Lagen aus Strähnen, zwei geflochtene Enden mit Messingringen
  add(head, G.warp(G.ball(0.165, 18, 12), v => { v.y *= v.y < 0 ? 1.35 : 0.65; v.z *= 0.8; v.x *= 1.08; v.x += 0.006 * sin(v.x * 80); }), BEARD, [0, HY - 0.125, 0.085]);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7 - r; i++) { const u = (i / (6 - r) - 0.5) * 2, x = u * (0.185 - r * 0.03), y = HY - 0.05 - r * 0.075 + abs(u) * 0.075, z = 0.185 - u * u * 0.115 + r * 0.035; add(head, G.tube([[x * 0.9, y, z - 0.035], [x * 1.05, y - 0.07, z + 0.012], [x * 0.92 + 0.01 * sin(i * 3 + r), y - 0.15, z - 0.012]], w => 0.036 * (1 - w * 0.8), 5, 6), BEARD); }
  for (const q of [-1, 1]) {
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) add(head, G.ball(0.038 - i * 0.002, 8, 6), BEARD, [q * (0.065 + i * 0.008) + e * 0.014, HY - 0.255 - i * 0.04 - (e > 0 ? 0.02 : 0), 0.245 + i * 0.045], [0, 0, e * 0.6], [0.75, 1.15, 0.85]);
    add(head, G.cyl(0.035, 0.035, 0.035, 10), BRASS, [q * 0.097, HY - 0.43, 0.41]); add(head, G.cone(0.024, 0.075, 7), BEARD, [q * 0.099, HY - 0.48, 0.415], [PI, 0, 0]);
    add(head, G.tube([[q * 0.008, HY - 0.055, 0.215], [q * 0.06, HY - 0.075, 0.222], [q * 0.12, HY - 0.095, 0.185], [q * 0.175, HY - 0.05, 0.155]], u => 0.036 * (1 - u * 0.8), 10, 7), BEARD); add(head, G.tube([[q * 0.165, HY + 0.08, 0.05], [q * 0.182, HY + 0.0, 0.055], [q * 0.165, HY - 0.1, 0.09]], 0.032, 6, 6), BEARD);
  }
  add(head, G.ball(0.028, 8, 6), MOUTH, [0, HY - 0.105, 0.215], [0, 0, 0], [1.5, 0.55, 0.6]);
  add(head, G.dome(R * 1.05, 18, 9, 1.95), BEARD, [0, HY, -0.012], [-0.95, 0, 0]); for (let i = 0; i < 7; i++) { const a = PI + (i - 3) * 0.36; add(head, G.tube([[sin(a) * 0.19, HY + 0.02, cos(a) * 0.19], [sin(a) * 0.205, HY - 0.06, cos(a) * 0.2], [sin(a) * 0.185, HY - 0.135, cos(a) * 0.2]], u => 0.042 * (1 - u * 0.75), 5, 6), BEARD); }
  // Wollmütze mit Umschlag und Harpunenabzeichen
  add(head, sheet((u, v) => { const a = u * TAU, t = v * PI / 2, r = 0.2 * cos(t) ** 0.8 * (1 + 0.022 * cos(a * 20)); return [sin(a) * r, HY + 0.09 + 0.165 * sin(t), cos(a) * r - 0.012 - 0.035 * v]; }, 32, 5), NAVY); add(head, ribs(22, (a, v, o) => { const r = 0.2 + 0.024 * sin(v * PI) + o * 0.8 * sin(v * PI); return [sin(a) * r, HY + 0.05 + v * 0.09, cos(a) * r - 0.012]; }), M(0x9c2c20, { c2: 0xcc4632, r: 0.95 }));
  add(head, G.ball(0.045, 10, 8), NAVY, [0, HY + 0.26, -0.047], [0, 0, 0], [1, 0.7, 1]); add(head, G.plate([[0, 0.045], [0.026, 0.0], [0.009, 0.008], [0.007, -0.04], [-0.007, -0.04], [-0.009, 0.008], [-0.026, 0]], 0.012, 0.004), BRASS, [0, HY + 0.095, 0.226], [-0.05, 0, 0]);
  // Arme
  for (const [q, n] of [[-1, 'R'], [1, 'L']]) {
    const A = joint(torso, 'arm' + n, q * 0.335, 0.4, 0), E = joint(A, 'fore' + n, 0, -H_.ua, 0);
    add(A, G.lathe([[0.001, 0.13], [0.07, 0.115], [0.12, 0.065], [0.14, 0], [0.134, -0.1], [0.12, -0.22], [0.106, -0.3], [0.07, -0.35], [0.001, -0.37]], 20), WOOL); for (let i = 0; i < 3; i++) add(A, G.ring(0.137 - i * 0.007, 0.015, 14, 5), WOOLD, [0, -0.06 - i * 0.07, 0], [PI / 2, 0, 0]);
    for (const p of [0, PI]) add(A, G.tube(path(v => [q * (0.128 - v * 0.03 + 0.01 * cos(v * PI * 5 + p)), 0.02 - v * 0.27, 0.026 * sin(v * PI * 5 + p)], 16), 0.0155, 18, 5), WOOL);
    add(E, G.lathe([[0.001, 0.1], [0.08, 0.075], [0.106, 0], [0.1, -0.06], [0.094, -0.1]], 18), WOOL); add(E, ribs(12, (a, v, o) => { const r = 0.092 + 0.018 * sin(v * PI) + o * 0.7; return [sin(a) * r, -0.05 - v * 0.08, cos(a) * r]; }), WOOLD);
    const g = [[0.065, -0.1], [0.078, -0.12], [0.074, -0.19], [0.06, -0.23]]; add(E, q < 0 ? G.lathe(g, 14) : G.lathe(g, 14), LEA); for (const y of [-0.145, -0.19]) add(E, G.ring(0.076, 0.01, 14, 5), LEAL, [0, y, 0], [PI / 2, 0, 0]); knob(E, [q * 0.082, -0.167, 0], PI / 2, 0.018); fist(E, LEAL, -H_.ub, 1.42, q);
  }
  // Beine: Seestiefel mit Stulpe
  for (const [q, n] of [[-1, 'R'], [1, 'L']]) {
    const A = joint(body, 'thigh' + n, q * 0.165, -0.04, 0), E = joint(A, 'shin' + n, 0, -H_.a, 0);
    add(A, G.warp(G.lathe([[0.001, -0.45], [0.09, -0.43], [0.118, -0.34], [0.135, -0.2], [0.15, -0.05], [0.12, 0.06], [0.001, 0.1]], 18), v => { v.x += 0.007 * sin(v.y * 42 + v.z * 18); }), TR);
    add(E, G.warp(G.lathe([[0.1, -0.25], [0.105, -0.18], [0.12, -0.1], [0.128, 0.0], [0.13, 0.03]], 18), v => { v.z += 0.006 * sin(v.y * 55); }), LEAD); add(E, G.lathe([[0.128, 0.04], [0.15, 0.05], [0.165, -0.01], [0.158, -0.06], [0.135, -0.055]], 20), LEAL); dots(E, u => { const a = u * TAU; return [sin(a) * 0.166, -0.035, cos(a) * 0.166]; }, 16, STITCH, 0.009, [1, 1, 1]);
    add(E, G.ring(0.115, 0.016, 15, 5), LEAL, [0, -0.17, 0], [PI / 2, 0, 0]); buckle(E, [q * 0.128, -0.17, 0], PI / 2, 0.03); boot(E, -H_.b - 0.08, 1.42, LEAD, LEAL, q > 0 ? 0.2 : 0.3);
  }
  // Harpunengeschütz: Ursprung über dem Pistolengriff, Lauf nach +Z
  const gun = joint(torso, 'gun', -0.22, 0.1, 0.36);
  add(gun, G.lathe([[0.055, -0.16], [0.085, -0.15], [0.09, -0.1], [0.08, -0.08], [0.078, 0.12], [0.092, 0.14], [0.092, 0.19], [0.066, 0.21], [0.06, 0.5], [0.072, 0.52], [0.076, 0.58], [0.09, 0.62], [0.09, 0.64], [0.05, 0.64], [0.045, 0.45]], 17), BRASS, [0, 0, 0], [PI / 2, 0, 0]);
  for (const z of [0.29, 0.38, 0.47]) add(gun, G.ring(0.065, 0.013, 13, 5), IRON, [0, 0, z]); for (const z of [-0.115, 0.165]) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; add(gun, G.gem(0.013), IRON, [sin(a) * 0.092, cos(a) * 0.092, z]); }
  add(gun, G.warp(G.box(0.075, 0.13, 0.36, 0.25), v => { const k = (0.18 - v.z) / 0.36; v.y = v.y * (0.75 + k * 0.6) - k * 0.05; }), WOOD, [0, -0.015, -0.31]); add(gun, G.warp(G.box(0.085, 0.2, 0.035, 0.3), v => { v.z += v.y * v.y * 2; }), BRASS, [0, -0.065, -0.5]);
  add(gun, G.tube([[0, -0.05, -0.1], [0, -0.13, -0.125], [0, -0.21, -0.16]], u => 0.034 + 0.006 * sin(u * PI), 8, 8), WOOD); add(gun, G.ring(0.045, 0.009, 14, 5, PI), BRASS, [0, -0.085, -0.03], [0, PI / 2, PI]); add(gun, G.tube([[0, -0.07, -0.04], [0, -0.105, -0.03], [0, -0.12, -0.015]], 0.008, 5, 5), IRON);
  // Seitengriff links, Seiltrommel rechts, Visier
  add(gun, G.cyl(0.018, 0.018, 0.1, 8), IRON, [0.1, 0.02, 0.21], [0, 0, PI / 2]); add(gun, G.cyl(0.027, 0.024, 0.19, 10), WOOD, [0.15, 0.05, 0.21]); for (const y of [-0.05, 0.15]) add(gun, G.ball(0.03, 9, 6), BRASS, [0.15, y, 0.21], [0, 0, 0], [1, 0.7, 1]);
  add(gun, G.cyl(0.068, 0.068, 0.12, 16), WOOD, [-0.145, 0.0, 0.03], [0, 0, PI / 2]); for (let i = 0; i < 5; i++) add(gun, G.ring(0.072, 0.013, 13, 5), ROPE, [-0.105 - i * 0.02, 0, 0.03], [0, PI / 2, 0]); for (const x of [-0.085, -0.205]) { add(gun, G.cyl(0.105, 0.105, 0.014, 18), BRASS, [x, 0, 0.03], [0, 0, PI / 2]); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(gun, G.gem(0.015), IRON, [-0.214, sin(a) * 0.075, 0.03 + cos(a) * 0.075]); } add(gun, G.cyl(0.012, 0.012, 0.09, 6), IRON, [-0.235, 0.03, 0.03]); add(gun, G.cyl(0.02, 0.02, 0.06, 8), WOOD, [-0.265, 0.075, 0.03], [0, 0, PI / 2]);
  add(gun, G.tube([[-0.13, 0.07, 0.04], [-0.1, 0.12, 0.2], [-0.05, 0.1, 0.42], [-0.01, 0.075, 0.6]], 0.0115, 18, 6), ROPE); add(gun, G.ring(0.03, 0.007, 14, 5), BRASS, [0, 0.12, -0.05]); add(gun, G.box(0.02, 0.05, 0.03), BRASS, [0, 0.09, -0.05]); add(gun, G.cone(0.012, 0.05, 6), BRASS, [0, 0.11, 0.6]);
  add(gun, G.ball(0.036, 10, 8), GLOW, [0, 0.082, 0.05], [0, 0, 0], [1, 0.7, 1.4]); add(gun, G.ring(0.038, 0.01, 14, 5), BRASS, [0, 0.082, 0.05], [PI / 2, 0, 0], [1, 1.4, 1]); // Druckanzeige
  // Harpune
  const hp = joint(gun, 'harpoon', 0, 0, 0.6); add(hp, G.cyl(0.021, 0.021, 0.62, 9), IRON, [0, 0, -0.12], [PI / 2, 0, 0]); add(hp, G.ring(0.026, 0.01, 12, 5), ROPE, [0, 0, 0.12]); add(hp, G.ring(0.026, 0.01, 12, 5), ROPE, [0, 0, 0.14]);
  const STEEL = M(0x8b9aa0, { c2: 0xd0dadc, m: 0.6, r: 0.3 }); for (const rz of [0, PI / 2]) { const g = G.plate([[0, 0.24], [0.028, 0.12], [0.078, 0.02], [0.07, -0.015], [0.022, 0.04], [0, 0.03], [-0.022, 0.04], [-0.07, -0.015], [-0.078, 0.02], [-0.028, 0.12]], 0.014, 0.006); g.rotateX(PI / 2); add(hp, g, STEEL, [0, 0, 0.19], [0, 0, rz]); }
  // Stützbein
  const sp = joint(gun, 'strut', 0, -0.085, 0.08); add(sp, G.ball(0.032, 10, 7), BRASS); for (const q of [-1, 1]) add(sp, G.tube([[q * 0.022, 0, 0], [q * 0.03, -0.25, 0], [q * 0.012, -0.5, 0]], 0.014, 8, 6), IRON); for (const y of [-0.17, -0.36]) add(sp, G.cyl(0.009, 0.009, 0.06, 6), IRON, [0, y, 0], [0, 0, PI / 2]); add(sp, G.lathe([[0.001, -0.6], [0.018, -0.57], [0.03, -0.51], [0.026, -0.47], [0.001, -0.46]], 10), BRASS);
  gun.scale.setScalar(1.14);
  return bake(root);
}
const HB = -0.5; // Grunddrehung des Oberkörpers: linke Schulter vorn
const HA = { rec: [0, 0, 0.3, 0.05, 0.4, -0.04, 0.46, -0.24, 0.62, -0.12, 1, 0], ln: [0, 0, 0.3, 0.2, 0.39, 0.22, 0.47, -0.3, 0.65, -0.12, 1, 0], pit: [0, 0, 0.3, 0.04, 0.4, 0, 0.47, -0.42, 0.66, -0.14, 1, 0], bob: [0, 0, 0.3, -0.09, 0.4, -0.09, 0.48, -0.03, 0.7, -0.05, 1, 0], bz: [0, 0, 0.3, 0.05, 0.4, 0.05, 0.48, -0.16, 0.7, -0.09, 1, 0], tw: [0, 0, 0.3, 0.12, 0.4, 0.12, 0.48, -0.28, 0.7, -0.1, 1, 0], hs: [0.38, 0, 0.44, 1], hv: [0.42, 1, 0.45, 0, 0.7, 0, 0.72, 1], load: [0.7, 1, 0.94, 0], st: [0, 0, 0.3, 1, 0.75, 1, 1, 0] };
const HS = { br: [0, 0, 0.24, 1, 0.48, 1, 0.56, 0.75, 0.75, 0.85, 1, 0], rec: [0, 0, 0.42, 0.06, 0.5, -0.05, 0.56, -0.3, 0.72, -0.14, 1, 0], ln: [0, 0, 0.3, 0.3, 0.49, 0.34, 0.57, -0.26, 0.75, 0, 1, 0], pit: [0, 0, 0.3, 0.04, 0.5, 0.02, 0.56, -0.3, 0.74, -0.06, 1, 0], bz: [0, 0, 0.3, 0.06, 0.5, 0.06, 0.58, -0.2, 0.75, -0.1, 1, 0], hs: [0.49, 0, 0.55, 1], hv: [0.53, 1, 0.56, 0, 0.76, 0, 0.78, 1], load: [0.76, 1, 0.96, 0], leg: [0.02, 0, 0.24, 1, 0.74, 1, 0.94, 0], shake: [0.26, 0, 0.46, 1, 0.5, 0] };
function animH(f, s) {
  const j = f.j, t = s.t, A = s.attack, X = s.special, mv = s.move, h = s.hurt || 0, d = s.death >= 0 ? ease.io(sat(s.death * 1.2)) : 0, k = 1 - d, br = sin(t * 1.6), ph = t * 7.6, w = sin(ph), c = cos(ph), b = kf(X, HS.br), leg = kf(X, HS.leg), stn = max(kf(A, HA.st), leg);
  const ln = kf(A, HA.ln) + kf(X, HS.ln), rec = kf(A, HA.rec) + kf(X, HS.rec), tw = kf(A, HA.tw), pit = kf(A, HA.pit) + kf(X, HS.pit), sh = kf(X, HS.shake) * 0.012 * sin(t * 71);
  j.body.position.set(mv * 0.035 * w + 0.012 * sin(t * 0.8) * (1 - mv) * k, mix(H_.hy - 0.03 - (br * 0.5 + 0.5) * 0.008 + kf(A, HA.bob) - b * 0.2 + mv * (0.04 * abs(c) - 0.02) - h * 0.05, 0.3, d) + ease.bump(d) * 0.08, kf(A, HA.bz) + kf(X, HS.bz) - h * 0.09 + d * 0.1);
  j.body.rotation.set(ln * 0.3 + mv * 0.05 - h * 0.15 - d * 1.5, -0.16 * k + tw * 0.3 + mv * 0.1 * w, mv * 0.06 * w - d * 0.1);
  const ty = (HB + 0.16) * k + tw * 0.7 - mv * 0.1 * w - d * 0.1; j.torso.rotation.set(0.04 + ln * 0.6 + mv * 0.07 - h * 0.22, ty, 0.015 * sin(t * 0.8) - mv * 0.05 * w); j.torso.scale.set(1 + br * 0.008, 1 + br * 0.006, 1 + br * 0.018);
  const all = j.body.rotation.y + ty;
  j.head.rotation.set(-0.1 - ln * 0.65 + b * 0.02 + h * 0.35 + 0.025 * sin(t * 1.6 - 0.7), -all * 0.85 * k + 0.15 * sin(t * 0.5) * (1 - mv) * (1 - stn) * k - stn * 0.05 + d * 0.5, stn * 0.1 + 0.03 * sin(t * 0.7) + h * 0.2);
  // Geschütz: zeigt immer nach vorn, federt zurück
  const fz = cos(all), fx = -sin(all);
  j.gun.position.set(-0.22 + fx * rec + sh - d * 0.4, 0.1 + stn * 0.05 + 0.012 * sin(t * 1.6 - 0.5) + mv * 0.022 * sin(ph * 2) - d * 0.02, 0.36 + fz * rec + sh * 0.5 - d * 0.5);
  j.gun.rotation.set(-ln * 0.9 + pit + 0.1 * (1 - stn) * k + mv * 0.05 * sin(ph * 2 + 1) + 0.02 * sin(t * 1.6) + h * 0.3 - d * 1.5, -all * k, h * 0.15 + d * 0.35, 'YXZ');
  onJoint(j.gun, 0, -0.148, -0.142); reach(j.armR, j.foreR, H_.ua, H_.ub, vG.x, vG.y, vG.z, -0.9, -0.15, -0.7);
  onJoint(j.gun, 0.17, 0.057, 0.24); reach(j.armL, j.foreL, H_.ua, H_.ub, mix(vG.x, 0.7, d), mix(vG.y, 0.3, d), mix(vG.z, -0.02, d), 0.9, -0.65, 0.1);
  const hs = kf(A, HA.hs) + kf(X, HS.hs), hv = min(A >= 0 ? kf(A, HA.hv) : 1, X >= 0 ? kf(X, HS.hv) : 1), ld = max(A >= 0.7 ? kf(A, HA.load) : 0, X >= 0.76 ? kf(X, HS.load) : 0), late = A > 0.7 || X > 0.76;
  j.harpoon.visible = hv > 0.02; j.harpoon.position.z = late ? 0.6 - ld * 0.42 : 0.6 + hs * 0.6 - kf(X, HS.shake) * 0.05; j.harpoon.rotation.z = 0.4 + ld * 5;
  // Teleskopbein: senkrecht ausklappen und bis zum Boden verlängern
  onJoint(j.gun, 0, -0.097, 0.091); onJoint(j.torso, vG.x, vG.y, vG.z); const gy = onJoint(j.body, vG.x, vG.y, vG.z).y; j.strut.rotation.set(mix(-1.52, -0.12 - j.gun.rotation.x - ln, leg), 0, 0); j.strut.scale.y = 1 + leg * (min(1.6, max(0.7, gy / 0.675)) - 1);
  const sl = max(0, c) * mv, sr = max(0, -c) * mv;
  legs(j, 0.165, H_.a, H_.b, d, 0.225 + stn * 0.03, 0.08 + sl * 0.13, 0.1 + mv * 0.22 * w * 1 - mv * 0.08 + stn * 0.14, -0.235 - stn * 0.04, 0.08 + sr * 0.13, -0.06 - mv * 0.22 * w + mv * 0.05 - stn * 0.2, 0.45);
}

export const figures = {
  waerterin: { height: 2.0, build: buildW, animate: animW },
  funken: { height: 1.5, build: buildF, animate: animF },
  harpunier: { height: 2.0, build: buildH, animate: animH },
};
