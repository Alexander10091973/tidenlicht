// Tiefenvolk II: Muräne, Riffkoloss, Tintenhexer. Eigene Entwürfe für "Tidenlicht".
import { THREE, G, M, joint, add, pair, bake } from './kit.js';

// ---------- Hilfen ----------
const { sin, cos, PI, min, max, abs, sqrt, floor } = Math, TAU = PI * 2;
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const rng = (s) => () => { s = (s * 16807) % 2147483647; return (s & 0xffffff) / 0x1000000; };
// Stützstellen [t0,v0,t1,v1,...] weich verbunden; x<0 (nicht aktiv) => erster Wert
const kf = (k, x) => {
  if (x <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (x <= k[i]) { const u = (x - k[i - 2]) / (k[i] - k[i - 2]); return k[i - 1] + (k[i + 1] - k[i - 1]) * u * u * (3 - 2 * u); }
  return k[k.length - 1];
};
const rot = (o, x, y, z) => o.rotation.set(x, y, z);

// Fläche aus Ringfunktion pos(u,a): nahtloses Netz + Punkt/Normale zum Anheften von Details
function surf(pos, mid, seg, rad) {
  const P = [], I = [], p = new V3();
  for (let i = 0; i <= seg; i++) for (let j = 0; j < rad; j++) { pos(i / seg, j / rad * TAU, p); P.push(p.x, p.y, p.z); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad; I.push(a, c, b, b, c, d); }
  for (const e of [0, 1]) { mid(e, p); const c = P.length / 3, o = e * seg * rad; P.push(p.x, p.y, p.z); for (let j = 0; j < rad; j++) { const a = o + j, b = o + (j + 1) % rad; e ? I.push(c, b, a) : I.push(c, a, b); } }
  const S = {
    nor(u, a) { u = clamp(u, .004, .996); const o = pos(u, a, new V3()), x = pos(u + .003, a, new V3()).sub(o), y = pos(u, a + .02, new V3()).sub(o), n = x.cross(y).normalize(); return n.dot(o.sub(mid(u, new V3()))) < 0 ? n.negate() : n; },
    at(u, a, off = 0) { const q = pos(clamp(u), a, new V3()); return off ? q.addScaledVector(S.nor(u, a), off) : q; },
  };
  // Drehsinn prüfen
  const A = new V3().fromArray(P, I[0] * 3 + (seg >> 1) * rad * 3), B = new V3().fromArray(P, I[1] * 3 + (seg >> 1) * rad * 3), C = new V3().fromArray(P, I[2] * 3 + (seg >> 1) * rad * 3);
  if (B.sub(A).cross(C.sub(A)).dot(S.nor((seg >> 1) / seg, .1)) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  S.geo = mesh(P, I); return S;
}
const flat = (S) => { const g = S.geo.toNonIndexed(); g.computeVertexNormals(); g.userData.ell = S.geo.userData.ell; return g; };
function mesh(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
// Körper entlang einer Kurve; r(u,a); a=0 zeigt nach "up" (mitgeführt)
function sweep(pts, r, seg, rad, up = [0, 1, 0]) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), n = 160, F = []; let N = new V3(...up);
  for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n), t = cv.getTangentAt(i / n); N = N.clone().addScaledVector(t, -N.dot(t)).normalize(); F.push([p, N, t.clone().cross(N)]); }
  const R = typeof r === 'function' ? r : () => r;
  const mid = (u, o) => { const k = u * n, i = min(n - 1, floor(k)); return o.copy(F[i][0]).lerp(F[i + 1][0], k - i); };
  return surf((u, a, o) => { const k = u * n, i = min(n - 1, floor(k)), f = k - i, q = R(u, a), A = F[i], B = F[i + 1]; mid(u, o); for (const [X, w] of [[A, 1 - f], [B, f]]) o.addScaledVector(X[1], w * q * cos(a)).addScaledVector(X[2], w * q * sin(a)); return o; }, mid, seg, rad);
}
// Körper aus Querschnitten [z, y, breite, oben, unten] längs +Z; a=0 oben, a=PI/2 nach +X; sq<1 kantiger
function loft(rg, seg, rad, sq = 1, fn) {
  const c = (k, u) => { const x = u * (rg.length - 1), i = min(rg.length - 2, floor(x)), f = x - i, g = j => rg[clamp(j, 0, rg.length - 1)][k], a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2); return b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); };
  const pw = v => Math.sign(v) * abs(v) ** sq;
  return surf((u, a, o) => { const y = cos(a); o.set(pw(sin(a)) * max(.002, c(2, u)), c(1, u) + pw(y) * max(.002, c(y > 0 ? 3 : 4, u)), c(0, u)); fn && fn(o, u, a); return o; }, (u, o) => o.set(0, c(1, u), c(0, u)), seg, rad);
}
// Knolle: fn(d: Richtung) => Radiusfaktor; a=0 zeigt nach +Z
const blob = (c, r, seg, rad, fn = () => 1) => { const S = surf((u, a, o) => { const t = PI * clamp(u, .02, .98), q = sin(t); o.set(q * sin(a), -cos(t), q * cos(a)); const k = fn(o); return o.set(c[0] + o.x * r[0] * k, c[1] + o.y * r[1] * k, c[2] + o.z * r[2] * k); }, (u, o) => o.set(c[0], c[1] + (u * 2 - 1) * r[1] * .98, c[2]), seg, rad); S.geo.userData.ell = [c, r]; return S; };
const lump = (f, amp, s) => d => 1 + amp * (sin(d.x * f + s) * cos(d.y * f * 1.2 + s * 2) + .6 * sin(d.z * f * 1.1 + s * 3) + .5 * sin((d.x - d.y + d.z) * f * 1.9 + s));
// Kapsel längs Y von 0 bis L (Gelenkkugeln an beiden Enden); a=0 zeigt nach hinten (-Z)
const capsule = (L, r0, r1, wx, seg, rad) => surf((u, a, o) => {
  let y, r; if (u < .22) { const t = u / .22 * PI / 2; y = -cos(t) * r0; r = sin(t) * r0; } else if (u > .78) { const t = (1 - u) / .22 * PI / 2; y = L + cos(t) * r1; r = sin(t) * r1; } else { const k = (u - .22) / .56; y = L * k; r = r0 + (r1 - r0) * k; }
  r = max(r, .004); return o.set(sin(a) * r * wx, y, -cos(a) * r);
}, (u, o) => o.set(0, u < .5 ? -r0 * .99 : L + r1 * .99, 0).setY(u <= .22 ? -r0 * (1 - u / .22) : u >= .78 ? L + r1 * (u - .78) / .22 : L * (u - .22) / .56), seg, rad);

// Anliegender Fleck auf einer Fläche (Musterung)
function spot(S, u, a, su, sa, sd = 1, dome = .012, n = 9) {
  const P = [], I = [], c = S.at(u, a, dome); P.push(c.x, c.y, c.z);
  for (let i = 0; i < n; i++) { const t = i / n * TAU, k = 1 + .22 * sin(t * 2 + sd * 5) + .14 * sin(t * 3 + sd * 9), q = S.at(u + cos(t) * su * k, a + sin(t) * sa * k, .003); P.push(q.x, q.y, q.z); I.push(0, 1 + i, 1 + (i + 1) % n); }
  const A = new V3(P[3], P[4], P[5]).sub(c), B = new V3(P[6], P[7], P[8]).sub(c); if (A.cross(B).dot(S.nor(u, a)) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  return mesh(P, I);
}
// Streifen auf der Fläche (Bauchschilde, Falten): Abstand off0 -> off1 längs u
function belt(S, u0, u1, a0, a1, off0, off1, na = 6, nu = 1) {
  const P = [], I = [], w = na + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= na; j++) { const k = i / nu, e = j === 0 || j === na ? .15 : 1, q = S.at(u0 + (u1 - u0) * k, a0 + (a1 - a0) * j / na, (off0 + (off1 - off0) * k) * e + .001); P.push(q.x, q.y, q.z); }
  for (let j = 0; j <= na; j++) { const q = S.at(u1, a0 + (a1 - a0) * j / na, -.01); P.push(q.x, q.y, q.z); } // Abschlusskante
  for (let i = 0; i <= nu; i++) for (let j = 0; j < na; j++) { const a = i * w + j; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const A = new V3(P[3] - P[0], P[4] - P[1], P[5] - P[2]), B = new V3(P[w * 3] - P[0], P[w * 3 + 1] - P[1], P[w * 3 + 2] - P[2]); if (B.cross(A).dot(S.nor(u0, a0)) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  return mesh(P, I);
}
// Flossensaum mit gefalteten Strahlen entlang Winkel a; h(u) Höhe, lean = Neigung längs
function hem(S, u0, u1, a, h, n, lean = 0, fold = .02) {
  const P = [], I = [];
  for (let i = 0; i <= n; i++) { const k = i / n, u = u0 + (u1 - u0) * k, b = S.at(u, a, -.012), N = S.nor(u, a), T = S.at(min(1, u + .01), a).sub(S.at(max(0, u - .01), a)).normalize(), X = T.clone().cross(N), H = h(k) * (i % 2 ? .74 : 1), z = (i % 2 ? 1 : -1) * fold;
    for (const [f, w] of [[0, 0], [.55, z], [1, z * .5]]) { const q = b.clone().addScaledVector(N, H * f).addScaledVector(T, lean * H * f * f).addScaledVector(X, w); P.push(q.x, q.y, q.z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const q = i * 3 + j; I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
  return mesh(P, I);
}
// Fächerflosse in XY um den Ursprung: rays=[[winkel,länge],...], cup = Wölbung nach +Z
function fan(rays, cup, sag = .72, r = .014) {
  const P = [], I = [], pt = (a, l) => [cos(a) * l, sin(a) * l, cup * l * l], bones = rays.map(([a, l]) => G.tube([pt(a, .01), pt(a, l * .5), pt(a, l * 1.06)], u => r * (1 - u * .8), 5, 5)), rows = 3, cols = [];
  rays.forEach(([a, l], i) => { cols.push([a, l, 0]); const nx = rays[i + 1]; if (nx) cols.push([(a + nx[0]) / 2, (l + nx[1]) / 2 * sag, 1]); });
  cols.forEach(([a, l, m]) => { for (let k = 0; k <= rows; k++) { const q = pt(a, .02 + (l - .02) * k / rows); P.push(q[0], q[1], q[2] - m * .035 * k / rows); } });
  for (let i = 0; i < cols.length - 1; i++) for (let k = 0; k < rows; k++) { const q = i * (rows + 1) + k, w = q + rows + 1; I.push(q, w, q + 1, q + 1, w, w + 1); }
  return { web: mesh(P, I), bones };
}
// Teil mit +Y in Richtung n setzen
const Q = new THREE.Quaternion();
function put(par, geo, mat, p, n, scl = 1, spin = 0) { const m = add(par, geo, mat, [p.x, p.y, p.z], [0, 0, 0], scl); m.quaternion.setFromUnitVectors(UP, n).multiply(Q.setFromAxisAngle(UP, spin)); return m; }
const stick = (par, geo, mat, S, u, a, off = 0, scl = 1, spin = 0) => put(par, geo, mat, S.at(u, a, off), S.nor(u, a), scl, spin);
const vec = (a) => new V3(a[0], a[1], a[2]);
// Strahl von außen auf mehrere Trägerteile (alle direkt im selben Gelenk)
const RC = new THREE.Raycaster();
function hit(hosts, c, d) { const D = vec(d).normalize(), O = vec(c).addScaledVector(D, 3); for (const m of hosts) { m.updateMatrix(); m.matrixWorld.copy(m.matrix); } RC.set(O, D.clone().negate()); const h = RC.intersectObjects(hosts, false)[0]; return h ? { p: h.point, n: h.face.normal.clone().transformDirection(h.object.matrixWorld) } : { p: vec(c), n: D }; }
// Leuchtender Riss über Trägerteile; dirs = Knickpunkte (Richtungen ab c)
function crack(par, hosts, c, dirs, r, mat, sd = 1) {
  const R = rng(sd * 7919 + 3), pts = [], n = 3;
  for (let i = 0; i < dirs.length - 1; i++) for (let k = 0; k < n; k++) { const f = k / n, j = k ? .07 : 0, d = dirs[i].map((v, q) => v + (dirs[i + 1][q] - v) * f + (R() - .5) * j * 2), h = hit(hosts, c, d); pts.push(h.p.addScaledVector(h.n, r * .15).toArray()); }
  const h = hit(hosts, c, dirs[dirs.length - 1]); pts.push(h.p.toArray());
  add(par, G.tube(pts, u => r * (.35 + .65 * sin(PI * (.12 + u * .85))), pts.length, 3), mat);
}

// Bewuchs
const barnacle = G.lathe([[.052, -.005], [.027, .052], [0, .022]], 5);
const bead = (r) => G.ball(r * 1.08, 5, 3), bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sucker = G.lathe([[.5, -.1], [.42, .2], [0, .02]], 5);
const sponge = (h, r) => G.lathe([[r * .75, -.03], [r * .82, h * .4], [r * 1.05, h * .88], [r * .92, h], [r * .62, h * .95], [r * .5, h * .6]], 8);
const conch = (s = 1) => { const p = []; for (let i = 0; i <= 26; i++) { const k = i / 26, a = k * TAU * 2.6, r = .075 * k * s; p.push([cos(a) * r, (.17 - .17 * k ** .8) * s, sin(a) * r]); } return G.tube(p, u => (.008 + .05 * u) * s, 18, 5); };
const scallop = (R = .1) => { const P = [], I = [], n = 14; P.push(0, 0, 0); for (const [f, y] of [[.5, .035], [1, .012]]) for (let i = 0; i <= n; i++) { const a = -1.25 + 2.5 * i / n, k = f * R * (i % 2 ? .93 : 1.04); P.push(sin(a) * k, (y + (i % 2 ? -.007 : .007)) * R * 10, cos(a) * k); } for (let i = 0; i < n; i++) { I.push(0, 1 + i, 2 + i); const a = 1 + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } return mesh(P, I); };
function anemone(par, p, n, s, body, tip, cnt = 10, sd = 1) {
  const g = new THREE.Group(), R = rng(sd * 991 + 7); par.add(g); g.position.copy(p); g.quaternion.setFromUnitVectors(UP, n); g.scale.setScalar(s);
  add(g, G.lathe([[.09, -.03], [.075, .05], [.095, .1], [.05, .115], [0, .09]], 10), body);
  for (let i = 0; i < cnt; i++) { const a = i / cnt * TAU + R() * .3, q = i % 2 ? .055 : .085, h = .13 + R() * .06, o = i % 2 ? .05 : .1; const e = [cos(a) * (q + o), .1 + h, sin(a) * (q + o)]; add(g, G.tube([[cos(a) * q, .09, sin(a) * q], [cos(a) * (q + o * .8), .1 + h * .5, sin(a) * (q + o * .8)], e], u => .02 - .006 * u, 2, 4), body); add(g, bead(.023), tip, e); }
}
// Verzweigte Koralle: wächst längs +Y
function branch(par, p, n, L, r, mat, tip, depth, R, spread = .75) {
  const d = n.clone().normalize(), e = p.clone().addScaledVector(d, L), m = p.clone().lerp(e, .5).add(new V3((R() - .5) * L * .25, 0, (R() - .5) * L * .25));
  add(par, G.tube([p.toArray(), m.toArray(), e.toArray()], u => r * (1 - .3 * u), 2, 4), mat);
  if (!depth) { add(par, G.gem(r * 1.25), tip, e.toArray()); return; }
  const k = depth > 1 && R() > .62 ? 3 : 2, a0 = R() * TAU, X = new V3(0, 1, .3).cross(d).normalize(), Y = d.clone().cross(X);
  for (let i = 0; i < k; i++) { const a = a0 + i / k * TAU; branch(par, e, d.clone().addScaledVector(X, cos(a) * spread).addScaledVector(Y, sin(a) * spread).add(new V3(0, .25, 0)), L * (.62 + R() * .25), r * .7, mat, tip, depth - 1, R, spread); }
}

// Entfernt Dreiecke, die vollständig in einer Knolle desselben Gelenks stecken (unsichtbar, spart rund ein Fünftel)
function cull(root, k = .9) {
  root.updateMatrixWorld(true); const by = new Map(), v = new V3();
  root.traverse(o => { if (!o.isMesh) return; let q = o; while (!q.userData.joint) q = q.parent; by.has(q) || by.set(q, []); by.get(q).push(o); });
  for (const [J, list] of by) {
    const inv = J.matrixWorld.clone().invert(), hs = list.filter(m => m.geometry.userData.ell);
    for (const m of list) {
      const g = m.geometry, p = g.attributes.position, mx = inv.clone().multiply(m.matrixWorld), ins = [], keep = [], ix = g.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx); let b = 0; hs.forEach((h, q) => { if (h === m) return; const [c, r] = h.geometry.userData.ell, x = (v.x - c[0]) / r[0], y = (v.y - c[1]) / r[1], z = (v.z - c[2]) / r[2]; if (x * x + y * y + z * z < k * k) b |= 1 << q; }); ins.push(b); }
      for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; if (!(ins[a] & ins[b] & ins[c])) keep.push(a, b, c); }
      if (keep.length < n) { const e = g.clone(); e.setIndex(keep); m.geometry = e; }
    }
  }
  return root;
}

// ---------- Farben ----------
const GLOW = M(0x10dcc0, { e: .7, r: .3 }), MAG = M(0xff2496, { e: .5, r: .3 }), BONE = M(0xb9a878, { c2: 0xf0e6c6, r: .45 }), DARK = M(0x0a1418, { r: .5 });

// ==================== MURÄNE ====================
const NL = [.27, .27, .25, .22], NR = [.205, .2, .195, .185, .175];
function buildMuraene() {
  const root = new THREE.Group(), coil = joint(root, 'coil'), R = rng(41);
  const SKIN = M(0x0a3440, { c2: 0x1f8a86, r: .36 }), SK2 = M(0x0f4c56, { c2: 0x2a9a90, r: .34 }), PAT = M(0xd8c67a, { c2: 0xf2e6a6, r: .45 }), PAT2 = M(0x082a33, { r: .4 }), BEL = M(0xb59f73, { c2: 0xe9dcb4, r: .5 });
  const FIN = M(0x9c2f74, { c2: 0xff6f91, r: .45, e: .12 }), FLESH = M(0x9c2450, { c2: 0xff6f91, r: .3, e: .3 }), WEB = M(0xff6f91, { c2: 0xff9ab0, r: .3, e: .45, o: .78 }), RAY = M(0x6b1f56, { c2: 0xd9508a, r: .4 });
  const skinSpots = (par, S, u0, u1, n, rows, du, da, a0 = 0) => { for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const a = a0 + ((j + .5) / rows - .5) * 3.7 + (i % 2 ? .22 : -.22) + (R() - .5) * .2, k = .75 + R() * .5; if (abs(a - a0) < .1) continue; add(par, spot(S, u0 + (u1 - u0) * (i + .5) / n + (R() - .5) * du * .5, a, du * k, da * k, R(), .013), R() > .86 ? PAT2 : PAT); } };
  // Windungen am Boden
  const pts = [], th = (k, rr, y) => pts.push([sin(k) * rr, y, cos(k) * rr]);
  for (let i = 0; i <= 9; i++) th(.9 + i / 9 * 6.6, .6 - .02 * i / 9, .15 + .055 * min(1, i / 4));
  for (let i = 1; i <= 9; i++) { const k = i / 9; th(7.5 + k * 7.6, .56 - .24 * k, .24 + .31 * sqrt(k)); }
  pts.push([.02, .66, -.17], [0, .72, -.1]);
  const B = sweep(pts, (u, a) => (u < .3 ? .135 + .07 * sin(u / .3 * PI / 2) : .205) * (1 + .018 * cos(u * 190)), 74, 11);
  add(coil, B.geo, SKIN); add(coil, G.ball(.4, 12, 8), PAT2, [0, .16, 0], [0, 0, 0], [1, .8, 1]);
  add(coil, G.ball(.2, 14, 10), SKIN, [0, .72, -.1]);
  skinSpots(coil, B, .02, .93, 40, 3, .0085, .27, -.35);
  add(coil, hem(B, .0, .5, -.1, k => .07 + .05 * sin(k * PI), 44, -.4), FIN); add(coil, hem(B, .5, .93, -.35, k => .1 * (1 - k * .5), 34, -.4), FIN);
  for (let i = 0; i < 17; i++) stick(coil, bead(.019), GLOW, B, .03 + i * .031, -1.62, .004); // Seitenlinie leuchtet
  // Schwanz
  const tail = joint(coil, 'tail', ...pts[0]);
  const T = sweep([[0, 0, 0], [-.13, -.03, .22], [-.36, -.05, .43], [-.68, -.04, .5], [-.95, .04, .4], [-1.06, .22, .3], [-1.03, .4, .26]], u => .137 * (1 - u) ** .7 + .012, 20, 10);
  add(tail, T.geo, SKIN); add(tail, G.ball(.135, 10, 8), SKIN); skinSpots(tail, T, .04, .8, 8, 2, .035, .36);
  add(tail, hem(T, .1, 1, 0, k => .08 + .2 * k * k, 16, .5), FIN); add(tail, hem(T, .5, 1, PI, k => .03 + .19 * k * k, 9, .5), FIN);
  for (let i = 0; i < 5; i++) stick(tail, G.ball(.017 - i * .001, 6, 4), GLOW, T, .15 + i * .15, -1.6, .003);
  // Hals aus vier Gliedern
  let par = coil; const N = []; let y = 0;
  for (let i = 0; i < 4; i++) {
    const n = joint(par, 'n' + (i + 1), 0, i ? NL[i - 1] : .72, i ? 0 : -.1), S = capsule(NL[i], NR[i], NR[i + 1], 1 + i * .06, 11, 12); N.push(n); par = n;
    add(n, S.geo, i % 2 ? SKIN : SKIN);
    for (let k = 0; k < 5; k++) { const u = .16 + k * .135; add(n, belt(S, u + .15, u, PI - .85, PI + .85, .004, .026, 8), BEL); }
    skinSpots(n, S, .2, .86, 3, 4, .075, .27);
    add(n, hem(S, .12, .84, 0, k => .13 + .02 * i, 8, -.35), FIN);
    for (const s of [1, -1]) for (let k = 0; k < 2; k++) stick(n, bead(.022), GLOW, S, .34 + k * .3, s * 1.98, .004);
  }
  // Kiemen + Kragenflossen
  for (const s of [1, -1]) for (let k = 0; k < 3; k++) add(N[3], G.tube([[s * .19, .02 + k * .055, .05], [s * .218, .05 + k * .055, -.0], [s * .2, .04 + k * .055, -.07]], u => .012 * sin(PI * (.1 + u * .8)), 6, 5), k === 1 ? MAG : FLESH);
  for (const s of [1, -1]) {
    const f = joint(N[3], s > 0 ? 'finL' : 'finR', s * .15, .06, -.04), F = fan([[-.95, .25], [-.45, .36], [.05, .44], [.55, .47], [1.0, .4], [1.4, .27]], .35), g = new THREE.Group(); g.scale.x = s; f.add(g);
    add(g, F.web, WEB); F.bones.forEach(b => add(g, b, RAY)); add(g, G.ball(.06, 8, 6), SKIN);
    for (const [a, l] of [[-.45, .36], [.05, .44], [.55, .47], [1.0, .4]]) add(g, bead(.018), GLOW, [cos(a) * l * 1.05, sin(a) * l * 1.05, .35 * l * l]);
  }
  // Kopf
  const h = joint(N[3], 'head', 0, NL[3], 0);
  const H = loft([[-.23, .0, .07, .07, .07], [-.18, .01, .17, .19, .15], [-.06, .03, .225, .25, .19], [.08, .05, .225, .22, .13], [.21, .055, .195, .165, .06], [.34, .045, .15, .115, .045], [.46, .035, .12, .095, .04], [.55, .03, .085, .08, .035], [.59, .03, .03, .03, .02]], 17, 16, .88);
  add(h, H.geo, SK2);
  for (const [u, a, su, sa] of [[.2, .75, .05, .28], [.3, .3, .045, .22], [.33, 1.35, .05, .25], [.45, .42, .04, .22], [.62, .3, .035, .22], [.72, .85, .03, .22], [.8, .3, .028, .25], [.12, .2, .035, .3]]) for (const s of [1, -1]) add(h, spot(H, u + (s > 0 ? .012 : 0), a * s, su, sa, u * 9 + s, .011), PAT);
  add(h, hem(H, .08, .5, 0, k => .15 * (1 - k) + .03, 8, -.5), FIN);
  // Gaumen und Zähne
  add(h, G.warp(G.box(.27, .03, .5, .3), v => { v.x *= 1 - max(0, v.z + .1) * 1.05; }), FLESH, [0, .002, .27]);
  const tooth = (p, l, r, s, dir, fw) => add(p, G.tube([[0, 0, 0], [0, dir * l * .5, fw * .35], [0, dir * l, fw * -.2]], u => r * (1 - u * .93), 3, 4), BONE, s);
  for (const s of [1, -1]) for (let i = 0; i < 7; i++) { const k = i / 6, z = .17 + k * .37; tooth(h, [.085, .06, .1, .07, .12, .085, .13][i], .014, [s * (.178 - k * .098 - k * k * .012), .012, z], -1, .06); }
  tooth(h, .1, .014, [0, .01, .5], -1, -.04);
  // Augen, Brauen, Nasenröhren
  for (const s of [1, -1]) {
    const e = [s * .158, .15, .2]; add(h, G.ball(.078, 12, 8), SKIN, e); add(h, G.ball(.066, 14, 10), M(0xff9a1e, { c2: 0xf2e02a, e: .42, r: .15 }), [s * .185, .162, .222]);
    add(h, G.ball(.03, 8, 8), DARK, [s * .226, .176, .249], [0, s * .85, s * .1], [.42, 1.5, .6]);
    add(h, G.tube([[s * .1, .2, .33], [s * .19, .235, .24], [s * .23, .225, .13], [s * .2, .22, .02]], u => .034 * sin(PI * (.12 + .8 * u)), 9, 7), SK2); // Braue
    add(h, G.cone(.026, .13, 7), BONE, [s * .215, .28, .1], [-.75, 0, -s * .5]); add(h, G.cone(.02, .09, 7), BONE, [s * .195, .255, .01], [-.95, 0, -s * .5]);
    add(h, G.tube([[s * .05, .09, .52], [s * .062, .125, .57], [s * .08, .145, .63]], u => .017 + .01 * u, 5, 7), FIN); add(h, G.ball(.02, 6, 4), DARK, [s * .082, .147, .634], [0, 0, 0], [1, 1, .4]);
  }
  // Unterkiefer
  const j = joint(h, 'jaw', 0, -.05, .02);
  const J = loft([[-.1, -.03, .1, .05, .07], [.0, -.03, .185, .05, .1], [.14, -.03, .17, .035, .1], [.28, -.03, .135, .03, .085], [.4, -.025, .11, .03, .075], [.49, -.02, .075, .035, .06], [.53, -.015, .03, .02, .02]], 11, 12, .85);
  add(j, J.geo, SK2); add(j, G.warp(G.box(.25, .03, .42, .3), v => { v.x *= 1 - max(0, v.z + .1) * 1.1; }), FLESH, [0, .006, .24]);
  for (let k = 0; k < 5; k++) add(j, belt(J, .22 + k * .13, .37 + k * .13, PI - .8, PI + .8, .003, .014, 6), BEL);
  for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const k = i / 5, z = .13 + k * .35; tooth(j, [.06, .085, .06, .1, .075, .12][i], .013, [s * (.15 - k * .085), .0, z], 1, .05); } add(j, spot(J, .35, s * 1.75, .06, .3, 2 + s, .01), PAT); add(j, spot(J, .62, s * 1.7, .05, .3, 4 + s, .01), PAT); add(j, G.tube([[s * .04, -.09, .42], [s * .06, -.17, .45], [s * .045, -.25, .41]], u => .015 * (1 - u * .7), 5, 5), FIN); add(j, bead(.018), GLOW, [s * .045, -.255, .408]); }
  // Zweiter Kiefer aus dem Schlund
  const q = joint(h, 'inner', 0, -.03, .1);
  add(q, G.tube([[0, 0, -.2], [0, 0, 0], [0, 0, .1]], u => .06 + .012 * cos(u * 40), 12, 9), FLESH);
  add(q, G.warp(G.box(.1, .035, .15, .35), v => { v.x *= 1 - max(0, v.z) * 5; }), MAG, [0, .038, .15], [-.3, 0, 0]); add(q, G.warp(G.box(.1, .035, .15, .35), v => { v.x *= 1 - max(0, v.z) * 5; }), MAG, [0, -.038, .15], [.3, 0, 0]);
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { tooth(q, .045, .008, [s * (.042 - i * .012), .042 + i * .008, .12 + i * .045], -1, .02); tooth(q, .045, .008, [s * (.042 - i * .012), -.042 - i * .008, .12 + i * .045], 1, .02); }
  return bake(root);
}
const mA = { back: [0, 0, .27, 1, .4, 0, 1, 0], hit: [0, 0, .28, 0, .4, 1, .54, .92, .8, .1, 1, 0], jaw: [0, 0, .25, .5, .38, 1, .46, .15, .56, .3, 1, 0], inn: [0, 0, .33, 0, .42, 1, .55, .6, .7, 0, 1, 0], fin: [0, 0, .25, 1, .4, -.5, .6, .4, 1, 0] };
const mS = { coil: [0, 0, .36, 1, .42, 1, .5, 0, 1, 0], leap: [0, 0, .41, 0, .52, 1, .62, .8, .76, 0, 1, 0], hit: [0, 0, .4, 0, .51, 1, .64, .9, .85, 0, 1, 0], jaw: [0, 0, .36, .55, .5, 1.15, .56, 0, .7, .2, 1, 0], inn: [0, 0, .45, 0, .52, 1, .62, .5, .72, 0, 1, 0], land: [0, 0, .7, 0, .79, 1, .9, 0, 1, 0] };
const mD = { up: [0, 0, .18, 1, .4, 0, 1, 0], fall: [0, 0, .15, 0, .6, 1, .68, .94, .76, 1, 1, 1], flat: [0, 0, .3, 0, .85, 1, 1, 1] };
function animMuraene(f, s) {
  const { coil, tail, n1, n2, n3, n4, head, jaw, inner, finL, finR } = f.j, t = s.t, mv = s.move, a = s.attack, p = s.special, d = s.death;
  const live = 1 - kf(mD.fall, d), w = t * (1.5 + mv * 0), g = t * 7.5;
  const bk = kf(mA.back, a) + kf(mD.up, d) * .6 + s.hurt * .75, ht = kf(mA.hit, a), cp = kf(mS.coil, p), lp = kf(mS.leap, p), sh = kf(mS.hit, p), ld = kf(mS.land, p), fa = kf(mD.fall, d), fl = kf(mD.flat, d), hh = max(ht, sh);
  const tremble = cp * sin(t * 55) * .012, br = sin(w * 1.3) * .012 * live;
  coil.position.set(tremble, lp * .55 - fl * .1, hh * .12 + lp * .38 - cp * .1); // Sprung
  coil.scale.set(1 + br + cp * .06 + ld * .07 - lp * .06 + fl * .06, 1 + br * 1.5 - cp * .17 - ld * .14 + lp * .12 - fl * .5, 1 + br + cp * .06 + ld * .07 - lp * .06 + fl * .06);
  rot(coil, lp * .3 - mv * .02, live * (sin(w * .6) * .04 + mv * sin(g) * .2) + bk * .12 - ht * .16 - cp * .45 + lp * .3, mv * sin(g + 1) * .035);
  const S = (k) => live * (sin(w - k * .8) * .07 + mv * sin(g - k * 1.1) * .16), X = (k) => live * sin(w * .8 - k * .7) * .035, str = 1 + .13 * hh;
  rot(n1, -.38 + X(0) - bk * .3 + hh * .75 - cp * .55 + mv * .22 + fa * .45, S(0) * .6, S(0) + fa * .95);
  rot(n2, .06 + X(1) - bk * .22 + hh * .5 - cp * .35 + mv * .1 + fa * .1, S(1) * .5, S(1) + fa * .75);
  rot(n3, .34 + X(2) - bk * .05 + hh * .1 + cp * .75 - fa * .3, S(2) * .4, S(2) + fa * .45);
  rot(n4, .34 + X(3) + bk * .2 - hh * .12 + cp * .7 - fa * .35, S(3) * .4, S(3) * .8 + fa * .15);
  rot(head, -.3 - X(1) * 1.5 + bk * .3 - hh * 1.2 - cp * .55 - mv * .3 + s.hurt * -.3 + fa * .25, -S(1) * 1.2 + live * sin(w * .43) * .16 * (1 - hh), -(S(0) + S(1) + S(2) + S(3)) * .75 + s.hurt * .3 - fa * .75);
  n1.scale.y = n2.scale.y = str; n3.scale.y = n4.scale.y = 1 / str * str;
  const jw = kf(mA.jaw, a) + kf(mS.jaw, p);
  rot(jaw, .3 + live * (sin(w * 1.3) * .06 + mv * .05) + jw * .62 + s.hurt * .35 + fa * .2, 0, fa * .1);
  const inn = max(kf(mA.inn, a), kf(mS.inn, p)); inner.position.z = .07 + inn * .33 + live * sin(w * 1.3) * .012; inner.position.y = -.035 - inn * .03; inner.rotation.x = .08 + inn * .12;
  const fn = kf(mA.fin, a) + cp * 1.1 - lp * .7 + s.hurt * .8 - fa * 1.0, fz = sin(t * 3.1) * .07 * live + sin(t * 9) * .03 * mv;
  rot(finL, 0, .45 - fn * .5 + fz + mv * .3, -.05 + fn * .22 + fz); rot(finR, 0, -.45 + fn * .5 - fz - mv * .3, .05 - fn * .22 - fz);
  rot(tail, live * (sin(w * 1.7) * .04) - cp * .12, live * (sin(w * 1.2) * .09 + mv * sin(g - 2) * .22) + cp * sin(t * 40) * .07 - ht * .2, -live * (max(0, sin(w * 1.7)) * .1) - hh * .15);
}

// ==================== KOLOSS ====================
function buildKoloss() {
  const root = new THREE.Group(), R = rng(77), H = [];
  const ROCK = M(0x2a2440, { c2: 0x4d6a78, r: .85 }), ROCK2 = M(0x201c34, { c2: 0x3b5364, r: .9 }), SLAB = M(0x343c54, { c2: 0x7d9690, r: .8 }), SAND = M(0x8c8264, { c2: 0xc9bd92, r: .9 });
  const COR = M(0xc23a5e, { c2: 0xff6f91, r: .6 }), CTIP = M(0xffc2c4, { r: .5, e: .25 }), VIO = M(0x4a2a6b, { c2: 0x9458b8, r: .65 }), VTIP = M(0xe9b6ff, { r: .5, e: .3 }), ORA = M(0xb8562a, { c2: 0xe8803a, r: .7 }), BARN = M(0x9b9580, { c2: 0xefe7d0, r: .7 }), SHELL = M(0xd98f6a, { c2: 0xf7dfc0, r: .35 }), KELP = M(0x274a1e, { c2: 0x6d8f35, r: .5 }), CR = M(0x04ccb4, { e: .85, r: .4 });
  const rk = (par, r, det, amp, sd, mat, p, ro = [0, 0, 0], sc = 1) => add(par, G.rock(r, det, amp, sd), mat, p, ro, sc);
  const deco = (par, hosts, c, d, geo, mat, scl = 1, off = 0, spin = 0) => { const h = hit(hosts, c, d); return put(par, geo, mat, h.p.addScaledVector(h.n, off), h.n, scl, spin); };
  const cluster = (par, hosts, c, d, n, sp) => { for (let i = 0; i < n * .8; i++) deco(par, hosts, c, [d[0] + (R() - .5) * sp, d[1] + (R() - .5) * sp, d[2] + (R() - .5) * sp], barnacle, BARN, .7 + R() * .8, -.004, R() * 6); };
  const starfish = (s) => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? .042 : .115; p.push([cos(a) * r * s, sin(a) * r * s]); } const g = G.plate(p, .02, .012); g.rotateX(-PI / 2); return g; };
  const kelp = (par, p, L, sd, w = .05) => { p = hit(H, [0, p[1], 0], [p[0], .05, p[2]]).p.toArray(); p[2] += Math.sign(p[2]) * .012; const P = [], I = []; for (let i = 0; i <= 7; i++) { const k = i / 7, q = w * (1 - k * .55) * (i % 2 ? 1 : .72), x = p[0] + sin(k * 5 + sd) * .03, z = p[2] + sin(k * 4 + sd * 2) * .025 + k * .02; P.push(x - q, p[1] - k * L, z, x, p[1] - k * L, z + .018, x + q, p[1] - k * L, z); } for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } add(par, mesh(P, I), KELP); };

  // Krustenkoralle: flacher, gewölbter Belag, der sich an den Stein schmiegt
  const crust = (par, hosts, c, d, r, mat, sd = 1) => {
    r *= 1.4; const D = vec(d).normalize(), X = new V3(.2, 1, .1).cross(D).normalize(), Y = D.clone().cross(X), P = [], I = [], n = 9, pt = (a, k, o) => { const e = D.clone().addScaledVector(X, cos(a) * k).addScaledVector(Y, sin(a) * k), h = hit(hosts, c, e.toArray()), q = h.p.addScaledVector(h.n, o); P.push(q.x, q.y, q.z); };
    pt(0, 0, .035); for (const [f, o] of [[.55, .034], [1, .003]]) for (let i = 0; i < n; i++) { const a = i / n * TAU; pt(a, r * f * (1 + .25 * sin(a * 2 + sd) + .16 * sin(a * 3 + sd * 2)), o); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + j, 1 + j, 1 + n + i, 1 + n + j); } add(par, mesh(P, I), mat);
    for (let i = 0; i < 4; i++) { const a = i * 2.4 + sd, k = r * .3 * sqrt(i + .3), h = hit(hosts, c, D.clone().addScaledVector(X, cos(a) * k).addScaledVector(Y, sin(a) * k).toArray()); add(par, G.gem(.038), mat, h.p.addScaledVector(h.n, .03).toArray()); }
  };
  const table = (par, p, r, ro) => add(par, G.warp(G.lathe([[.04, -.12], [r * .6, -.015], [r, .012], [r * .95, .036], [0, .006]], 18), v => { const a = Math.atan2(v.z, v.x), k = Math.hypot(v.x, v.z) / r, f = 1 + k * (.05 * cos(a * 9) + .07 * sin(a * 2 + 1)); v.x *= f; v.z *= f; v.y += .025 * k * cos(a * 9) + .02 * k * sin(a * 3); }), M(0x6a1f3e, { c2: 0xd2543e, r: .75 }), p, ro);
  // Beine: gestapelte Riffsäulen mit Zehenblöcken
  for (const s of [1, -1]) {
    const l = joint(root, s > 0 ? 'legL' : 'legR', s * .33, .84, 0), S = blob([s * .02, -.3, 0], [.25, .4, .26], 7, 10, lump(5, .05, s * 2 + 4)), F = blob([s * .06, -.7, .06], [.3, .2, .34], 6, 11, lump(6, .05, s + 7));
    const h = [add(l, flat(S), ROCK), add(l, flat(F), ROCK2)];
    h.push(rk(l, .17, 1, .16, 3 + s, SLAB, [s * .04, -.33, .2], [.2, .4, 0], [1.1, 1, .6])); // Knieplatte
    h.push(rk(l, .15, 1, .18, 8 + s, SLAB, [s * .2, -.14, .06], [.4, 1, 0], [.7, 1.2, 1]));
    for (let i = -1; i < 2; i++) rk(l, .115, 1, .14, 11 + i + s, SLAB, [s * .06 + i * .16, -.745, .34 - abs(i) * .05], [0, i, 0], [.95, .8, 1.15]);
    add(l, G.lathe([[.36, -.84], [.35, -.8], [.24, -.74]], 12), SAND, [s * .06, 0, .05], [0, 0, 0], [1, 1, 1.12]);
    crack(l, h, [0, -.32, 0], [[s * .3, .75, .9], [s * .15, .3, 1], [s * .7, 0, 1], [s * .5, -.5, 1]], .017, CR, 5 + s);
    cluster(l, h, [s * .02, -.4, 0], [s, -.3, .5], 4, .7);
    crust(l, h, [0, -.35, 0], [s, .35, .1], .32, s > 0 ? COR : VIO, s + 2); crust(l, h, [0, -.4, 0], [s * .3, 0, -1], .3, ORA, s + 5);
    if (s > 0) deco(l, h, [0, -.4, 0], [.8, .25, .45], starfish(1), ORA, 1, .008); else { deco(l, h, [0, -.65, 0], [-.9, .15, .5], conch(.9), SHELL, 1, .0); }
  }
  // Becken und Rumpf
  const b = joint(root, 'body', 0, .84, 0);
  H.push(add(b, flat(blob([0, .06, 0], [.42, .3, .34], 8, 12, lump(5, .05, 2))), ROCK2));
  H.push(add(b, flat(blob([0, .36, .06], [.47, .38, .41], 9, 14, lump(5, .045, 5))), ROCK));
  H.push(add(b, flat(blob([0, .72, -.04], [.66, .44, .47], 11, 17, lump(5, .05, 9))), ROCK));
  H.push(add(b, flat(blob([0, .92, -.24], [.5, .36, .36], 8, 13, lump(6, .05, 12))), ROCK2)); // Buckel
  // Brust- und Bauchplatten
  for (const [x, y, z, r, sx, sy, a] of [[-.24, .72, .37, .23, 1.15, .95, 0], [.25, .7, .37, .22, 1.15, 1, 2], [-.16, .42, .42, .16, 1.1, .9, 4], [.17, .4, .42, .16, 1.1, .9, 6], [-.1, .19, .37, .13, 1.2, .8, 8], [.12, .17, .36, .12, 1.2, .8, 9], [-.44, .45, .22, .17, .8, 1.2, 11], [.45, .44, .2, .17, .8, 1.2, 13]]) H.push(rk(b, r, 1, .13, a + 1, SLAB, [x, y, z], [.1, x * 1.6, a], [sx, sy, .5]));
  const c0 = [0, .5, 0];
  crack(b, H, c0, [[.05, 1.0, 1], [-.03, .55, 1], [.06, .2, 1], [-.02, -.15, 1], [.05, -.6, 1]], .026, CR, 1);
  crack(b, H, c0, [[-.03, .55, 1], [-.35, .3, 1], [-.7, .32, 1], [-1.1, .1, .7]], .021, CR, 2); crack(b, H, c0, [[.05, .2, 1], [.4, .05, 1], [.75, .12, .9], [1.1, -.1, .6]], .021, CR, 3); crack(b, H, c0, [[-.02, -.15, 1], [-.4, -.3, 1], [-.7, -.2, .8]], .016, CR, 4);
  crack(b, H, [0, .7, -.1], [[-.5, .4, -1], [-.1, .1, -1], [.2, -.1, -1], [.1, -.6, -1]], .022, CR, 6); crack(b, H, [0, .7, -.1], [[-.1, .1, -1], [-.5, -.2, -1], [-.9, -.4, -.7]], .018, CR, 7);
  // Glühender Kern hinter Muschelkranz auf der Brust
  { const h = hit(H, [0, .5, 0], [.02, .16, 1]); add(b, G.ball(.062, 10, 8), CR, h.p.toArray()); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; add(b, G.cone(.03, .1, 5), BARN, [h.p.x + cos(a) * .085, h.p.y + sin(a) * .085, h.p.z + .01], [PI / 2 - sin(a) * .7, 0, -cos(a) * .7]); } }
  cluster(b, H, c0, [-.75, -.1, .8], 5, .5); cluster(b, H, c0, [.6, .75, .8], 5, .45); cluster(b, H, c0, [.7, .2, -.8], 5, .6);
  deco(b, H, c0, [.55, -.35, .9], scallop(.12), SHELL, 1, .015, 2.6); deco(b, H, c0, [-.5, -.45, .9], starfish(.9), COR, 1, .008);
  kelp(b, [-.24, .1, .36], .42, 1); kelp(b, [.3, .08, .33], .34, 3); kelp(b, [-.42, .12, .1], .4, 5); kelp(b, [.12, .1, -.36], .42, 2); kelp(b, [-.15, .12, -.36], .36, 7);
  // Hirnkoralle auf der linken Schulter
  const brain = G.dome(.27, 22, 9, 1.75); G.warp(brain, v => { const q = Math.atan2(v.z, v.x), e = 1 + .06 * cos(q * 11) * min(1, Math.hypot(v.x, v.z) / .12), w = 2.2 * v.y / .27 + .5 * sin(v.y * 22), c = cos(w), z = sin(w), x = v.x * e; v.set(x * c - v.z * e * z, v.y, x * z + v.z * e * c); }); add(b, brain, M(0x7a2f6e, { c2: 0xd873b0, r: .6 }), [.46, .96, -.1], [.0, .4, -.35]);
  // Schwämme (Schlote) am Rücken
  for (const [x, y, z, hh, r, tx, tz] of [[-.12, 1.12, -.36, .5, .085, -.3, .1], [-.3, 1.05, -.34, .36, .075, -.35, .32], [.05, 1.08, -.46, .34, .07, -.55, -.05], [-.22, .98, -.5, .24, .06, -.8, .2]]) { add(b, sponge(hh, r), ORA, [x, y, z], [tx, 0, tz]); const o = new V3(0, hh * .66, 0).applyEuler(new THREE.Euler(tx, 0, tz)); add(b, G.ball(r * .55, 8, 5), CR, [x + o.x, y + o.y, z + o.z], [tx, 0, tz], [1, .5, 1]); }
  { const h = hit(H, [0, .8, -.1], [.25, .75, -.75]); anemone(b, h.p, h.n, 1.15, M(0x2c8f8a, { c2: 0x7fe8cf, r: .5 }), MAG, 12, 3); }
  // Geweihkoralle (eigenes Gelenk, wippt nach)
  const cr = joint(b, 'crown', -.36, .98, -.16); branch(cr, new V3(.02, -.1, 0), new V3(-.3, 1, -.05), .27, .075, COR, CTIP, 3, rng(23), .68);
  for (const [x, y, z, r, m, q] of [[-.75, .55, .75, .2, VIO, 1], [.85, .15, .7, .2, COR, 2], [-1, 0, -.1, .26, ORA, 3], [.5, .3, -1, .3, VIO, 4], [-.5, .0, -1, .26, COR, 5], [.05, -.35, -1, .24, ORA, 6], [.3, 1.0, .5, .2, VIO, 7], [.35, -.6, .9, .17, VIO, 8]]) crust(b, H, c0, [x, y, z], r, m, q);
  table(b, [.27, 1.23, -.26], .24, [.12, 0, -.22]); table(b, [.12, 1.36, -.3], .17, [.15, 1, .1]);
  // Kopf: tief zwischen den Schultern
  const h = joint(b, 'head', 0, .9, .38), hs = []; h.scale.setScalar(1.18);
  hs.push(add(h, flat(blob([0, .05, .05], [.23, .24, .23], 9, 12, lump(6, .04, 3))), ROCK));
  hs.push(rk(h, .15, 1, .12, 5, SLAB, [0, .21, .1], [.3, .5, 0], [1.35, .55, 1.1]));
  for (const s of [1, -1]) {
    add(h, G.warp(G.box(.19, .085, .13, .4), v => { v.y += abs(v.x) * .12; }), SLAB, [s * .1, .135, .235], [.35, s * .3, s * .3]); // Brauenblock
    add(h, G.ball(.056, 7, 5), DARK, [s * .098, .068, .232], [0, 0, 0], [1.15, .85, .6]); add(h, G.ball(.037, 8, 6), CR, [s * .097, .066, .257]);
    rk(h, .085, 1, .1, 9 + s, SLAB, [s * .155, -.02, .2], [0, s, 0], [.9, .8, .8]);
    add(h, G.tube([[s * .14, -.1, .26], [s * .185, -.06, .33], [s * .18, .04, .35]], u => .036 * (1 - u * .85), 5, 6), BONE); // Hauer
  }
  add(h, G.warp(G.box(.085, .13, .09, .4), v => { v.x *= 1 - v.y * 3; }), SLAB, [0, .045, .285], [-.25, 0, 0]);
  add(h, bx(.26, .035, .05), CR, [0, -.065, .225]); // glühender Mundspalt
  for (let i = -2; i <= 2; i++) add(h, G.cone(.021, .055, 5), BONE, [i * .046, -.078, .268], [.1, 0, 0]);
  hs.push(add(h, G.warp(G.noise(G.box(.35, .16, .24, .4), .02, 9, 2), v => { v.x *= 1 + v.y * 1.2; }), ROCK2, [0, -.165, .19], [.15, 0, 0])); // Kiefer
  for (let i = 0; i < 6; i++) { const k = i - 2.5; add(h, G.tube([[k * .055, -.2, .27], [k * .06, -.3, .3 + (i % 2) * .02], [k * .052, -.38 - (i % 3) * .035, .27]], u => .025 * (1 - u * .6), 4, 4), i % 2 ? VIO : COR); } // Korallenbart
  cluster(h, hs, [0, .05, .05], [.7, .5, .1], 3, .4); branch(h, new V3(.1, .2, -.02), new V3(.4, 1, 0), .1, .032, VIO, VTIP, 1, rng(4), .6); branch(h, new V3(-.09, .22, -.02), new V3(-.3, 1, .1), .08, .028, VIO, VTIP, 1, rng(9), .6);

  // Arme
  for (const s of [1, -1]) {
    const big = s < 0, a = joint(b, big ? 'armR' : 'armL', s * .64, .8, .02), k = big ? 1.12 : 1, ah = [];
    ah.push(add(a, flat(blob([s * .06, .02, 0], [.25 * k, .25 * k, .25 * k], 9, 11, lump(5, .06, s + 3))), ROCK));
    ah.push(add(a, flat(blob([s * .1, -.26, 0], [.165 * k, .27, .17 * k], 7, 9, lump(6, .05, s + 6))), ROCK2));
    ah.push(rk(a, .19, 1, .13, 15 + s, SLAB, [s * .16, .1, .06], [0, 0, -s * .6], [1.25, .6, 1.2])); ah.push(rk(a, .13, 1, .13, 19 + s, SLAB, [s * .2, -.18, .06], [0, 0, 0], [.7, 1.3, 1]));
    crack(a, ah, [s * .08, -.1, 0], [[s * .3, .9, 1], [s * .1, .3, 1], [s * .5, -.3, 1], [s * .2, -1.1, .8]], .018, CR, 20 + s);
    cluster(a, ah, [s * .06, 0, 0], [s, .4, -.4], 4, .8);
    crust(a, ah, [s * .08, -.05, 0], [s, .3, .35], .3, big ? ORA : VIO, s + 3); crust(a, ah, [s * .08, -.1, 0], [s * .6, -.3, -1], .3, big ? VIO : COR, s + 6);
    if (big) { const q = hit(ah, [-.06, 0, 0], [-.4, .9, .5]); anemone(a, q.p, q.n, .85, COR, GLOW, 9, 5); }
    const f = joint(a, big ? 'foreR' : 'foreL', s * .12, -.47, .02), fh = [];
    if (big) {
      fh.push(add(f, flat(blob([-.02, -.12, .03], [.21, .24, .21], 7, 10, lump(5, .05, 4))), ROCK));
      fh.push(rk(f, .36, 2, .13, 31, ROCK, [-.04, -.46, .08], [.3, .5, .2], [1.02, .92, 1.05])); // Findlingsfaust
      for (let i = 0; i < 4; i++) fh.push(rk(f, .125, 1, .12, 40 + i, SLAB, [-.25 + i * .15, -.52 - (i % 3 ? .03 : 0), .4], [.2, i, 0], [.98, 1.25, .85])); // Knöchel
      fh.push(rk(f, .13, 1, .12, 47, SLAB, [.24, -.4, .26], [.5, .3, .4], [.8, .9, 1.35])); fh.push(rk(f, .19, 1, .13, 50, SLAB, [-.26, -.33, .02], [0, 0, .3], [.7, 1, 1.2]));
      crust(f, fh, [-.04, -.46, .08], [-1, .35, .75], .34, COR, 5); crust(f, fh, [-.04, -.46, .08], [.5, .1, -1], .34, VIO, 7); crust(f, fh, [-.04, -.46, .08], [-.9, -.2, -.5], .28, ORA, 9);
      for (let i = 0; i < 9; i++) { const q = i / 9 * TAU; add(f, G.cone(.045, .13 + (i % 2) * .05, 6), i % 2 ? COR : VIO, [-.02 + cos(q) * .23, -.21, .04 + sin(q) * .23], [sin(q) * .9, 0, -cos(q) * .9]); } // Stachelkranz
      crack(f, fh, [-.04, -.46, .08], [[-.7, .8, .6], [-.4, .4, 1], [.1, .5, 1], [.5, .8, .8]], .024, CR, 30); crack(f, fh, [-.04, -.46, .08], [[-.4, .4, 1], [-1, .1, .6], [-1, -.4, .1]], .022, CR, 31); crack(f, fh, [-.04, -.46, .08], [[-.8, .5, -.4], [-.3, .1, -1], [.3, -.2, -1]], .022, CR, 32);
      cluster(f, fh, [-.04, -.46, .08], [-.9, .5, .3], 5, .6); cluster(f, fh, [-.04, -.46, .08], [.4, .3, -.9], 4, .6); deco(f, fh, [-.04, -.46, .08], [-.6, .2, -.9], conch(1.1), SHELL, 1, 0);
    } else {
      fh.push(add(f, flat(blob([.01, -.17, .03], [.165, .27, .17], 8, 10, lump(6, .06, 8))), ROCK)); fh.push(rk(f, .13, 1, .13, 60, SLAB, [.1, -.12, .08], [0, 0, 0], [.8, 1.4, .9]));
      fh.push(add(f, flat(blob([0, -.46, .07], [.17, .13, .15], 7, 10, lump(6, .05, 9))), ROCK2));
      for (let i = 0; i < 4; i++) { const x = -.12 + i * .08, c = i === 3 ? .8 : 1; add(f, G.tube([[x, -.48, .13], [x * 1.25, -.58, .19], [x * 1.25, -.69 * c - (1 - c) * .55, .17], [x * 1.1, -.74 * c - (1 - c) * .55, .1]], u => .05 * (1 - .45 * u), 5, 6), i % 2 ? COR : ROCK); add(f, G.gem(.062), SLAB, [x * 1.25, -.585, .195]); }
      add(f, G.tube([[-.13, -.44, .06], [-.22, -.52, .13], [-.19, -.63, .19]], u => .052 * (1 - .4 * u), 6, 7), ROCK); // Daumen
      add(f, sponge(.17, .05), ORA, [.15, -.05, -.05], [-.3, 0, -1.0]); add(f, sponge(.12, .04), ORA, [.14, -.17, -.05], [-.2, 0, -1.2]);
      crack(f, fh, [0, -.2, .03], [[.5, .8, .8], [0, .3, 1], [.4, -.3, 1], [0, -1, 1]], .018, CR, 33); cluster(f, fh, [0, -.2, .03], [.6, -.4, -.8], 4, .7);
      const c = joint(f, 'chunk', .0, -.78, .12); rk(c, .24, 2, .2, 70, ROCK, [0, 0, 0]); rk(c, .13, 1, .2, 72, SLAB, [.14, .03, .1]); add(c, G.ring(.2, .016, 14, 5), CR, [0, 0, 0], [.7, .5, 0]); branch(c, new V3(-.05, -.16, .05), new V3(-.2, -1, .4), .12, .04, COR, CTIP, 1, rng(3), .7); for (let i = 0; i < 3; i++) add(c, barnacle, BARN, [.05 * i - .08, -.05, .235], [PI / 2, 0, 0], 1.1);
    }
  }
  return bake(cull(root));
}
// Wurf: bückt sich, reißt einen Brocken aus dem Riff, schleudert ihn über Kopf
const kA = { bend: [0, 0, .11, 1, .25, -.45, .4, .85, .55, .7, 1, 0], yaw: [0, 0, .11, -.2, .27, .75, .4, -.6, .6, -.45, 1, 0], arm: [0, 0, .11, -.75, .27, -2.85, .33, -3.0, .41, -1.25, .55, -.7, 1, 0], fore: [0, 0, .11, -.1, .27, -1.1, .4, -.05, .6, -.3, 1, 0], chunk: [0, .001, .08, .001, .15, 1, .39, 1, .405, .001, 1, .001], off: [0, 0, .28, -.9, .42, .75, .65, .3, 1, 0], step: [0, 0, .25, 0, .32, 1, .4, 0, 1, 0] };
const kS = { arms: [0, 0, .12, .25, .36, -2.95, .43, -3.05, .505, -1.42, .7, -1.42, 1, 0], fore: [0, 0, .12, -.4, .36, -.6, .43, -.75, .505, -.05, .7, -.1, 1, 0], bend: [0, 0, .12, .25, .38, -.5, .43, -.55, .505, 1.6, .56, 1.53, .7, 1.57, 1, 0], down: [0, 0, .12, .5, .36, -.35, .505, 1, .57, .93, .7, .97, 1, 0], shake: [0, 0, .5, 0, .51, 1, .72, 0, 1, 0], spread: [0, 0, .36, .3, .505, -.22, .7, -.22, 1, 0] };
const kD = { knee: [0, 0, .3, 1, 1, 1], fall: [0, 0, .28, .05, .62, 1, .68, .95, .74, 1, 1, 1], sink: [0, 0, .7, 0, 1, 1], reel: [0, 0, .14, 1, .36, 0, 1, 0] };
function animKoloss(f, s) {
  const { body, head, crown, armL, armR, foreL, foreR, legL, legR, chunk } = f.j, t = s.t, mv = s.move, a = s.attack, p = s.special, d = s.death;
  const kn = kf(kD.knee, d), fa = kf(kD.fall, d), sk = kf(kD.sink, d), rl = kf(kD.reel, d) + s.hurt * .8, live = 1 - kn, g = t * 4.6, sg = sin(g), br = sin(t * 1.25) * live;
  const bA = kf(kA.bend, a), yA = kf(kA.yaw, a), bS = kf(kS.bend, p), dn = kf(kS.down, p) * 2.1 + max(0, bA) * .55, sh = kf(kS.shake, p) * sin(t * 70) * .016;
  const crouch = dn * .16 + kn * .3 + br * .012 + mv * abs(cos(g)) * .035;
  body.position.set(mv * sg * .07 + sh, .84 - crouch - fa * .2 - sk * .1, -fa * .6 + bS * -.12 + (bA > 0 ? bA * -.05 : 0));
  rot(body, .06 + br * .018 + mv * .1 + bA * .5 + bS * .55 - rl * .28 + fa * 1.32, yA * .75 + mv * sg * .17 + br * .01, -mv * sg * .075 + rl * .06 + fa * .06);
  body.scale.set(1 + br * .007, 1 + br * .012, 1 + br * .012);
  rot(head, .05 - bA * .3 - bS * .45 - rl * .3 - fa * .95 + sin(t * .7) * .03 * live, -yA * .5 + sin(t * .53) * .16 * live - mv * sg * .1, rl * .22 + fa * .2);
  rot(crown, sin(t * 1.25 - .8) * .035 - (bA + bS) * .1 + mv * sin(g * 2 - 1) * .05 - rl * .2, 0, sin(t * .9) * .04 + sh * 3 - yA * .08 + mv * cos(g) * .06);
  const sp = kf(kS.spread, p), aS = kf(kS.arms, p), fS = kf(kS.fore, p);
  rot(armL, -.12 + br * .03 + mv * sg * .42 + kf(kA.arm, a) + aS + max(0, bS) * .12 + rl * .5 - fa * 2.65, 0, .2 + br * .02 + sp * .8 + rl * .5 + fa * .45);
  rot(foreL, -.32 + br * .04 - mv * .15 + kf(kA.fore, a) + fS - rl * .4 + fa * .4, 0, -.12);
  rot(armR, -.05 + br * .025 - mv * sg * .34 + kf(kA.off, a) * .8 + aS - max(0, bS) * .05 + rl * .4 - fa * 2.7, 0, -.14 - br * .02 - sp * .8 - abs(kf(kA.off, a)) * .22 - rl * .45 - fa * .4);
  rot(foreR, -.22 + br * .03 - mv * .1 + fS * .9 - rl * .3 + fa * .35, 0, .1);
  const c = kf(kA.chunk, a); chunk.scale.set(c, c, c); rot(chunk, a * 2, a * 3, 0);
  // Beine stampfen; beim Einknicken werden sie gestaucht, Füße bleiben am Boden
  const st = kf(kA.step, a), lk = 1 - crouch / .84, lift = mv * .15;
  legL.position.set(.33, .84 - crouch + max(0, cos(g)) * lift + st * .1, -fa * .3); rot(legL, -mv * sg * .42 - st * .25 + fa * .55, 0, dn * .05 + fa * .25); legL.scale.set(1 + kn * .08, lk - fa * .15, 1 + kn * .08);
  legR.position.set(-.33, .84 - crouch + max(0, -cos(g)) * lift, -fa * .3); rot(legR, mv * sg * .42 + fa * .55, 0, -dn * .05 - fa * .25); legR.scale.copy(legL.scale);
}

// ==================== TINTE ====================
const LEG = [.42, 1.32, 2.42, -.42, -1.32, -2.42];
function buildTinte() {
  const root = new THREE.Group(), R = rng(5);
  const SK = M(0x43235f, { c2: 0x9a4fa8, r: .42 }), SK2 = M(0x5a2c74, { c2: 0xb765b4, r: .4 }), PALE = M(0xe79ab0, { c2: 0xffd2c8, r: .5 }), SPOT = M(0x2a1442, { r: .5 }), WOOD = M(0x4a2414, { c2: 0x84492a, r: .75 }), WOOD2 = M(0x54291a, { c2: 0x945632, r: .7 }), BRASS = M(0xb08838, { c2: 0xf2c45e, m: .6, r: .36 }), VERD = M(0x3d9a86, { c2: 0x7fd0b4, r: .7 }), ROPE = M(0x9a8558, { c2: 0xd6c493, r: .9 }), CORAL = M(0xd8375f, { c2: 0xff8f96, r: .38 }), EDGE = M(0xffd9d0, { e: .9, r: .25 }), EYE = M(0xff8a1a, { c2: 0xffdc30, e: .5, r: .15 });
  const suckers = (par, S, u0, u1, n, k0, k1, a = .42) => { for (let i = 0; i < n; i++) for (const s of [1, -1]) { const k = i / (n - 1), q = k0 + (k1 - k0) * k; stick(par, sucker, PALE, S, u0 + (u1 - u0) * k + (s > 0 ? .012 : 0), PI + s * a, -.002, q); } };
  // Laufarme (Gelenk an der Wurzel, Arm wächst nach +Z und rollt sich an der Spitze ein)
  LEG.forEach((az, i) => {
    const l = joint(root, 'leg' + i, sin(az) * .1, .5, cos(az) * .1), v = i % 3, e = v === 1 ? .04 : 0; l.rotation.order = 'YXZ'; l.rotation.y = az;
    const S = sweep([[0, .1, .0], [.0, .07, .17], [.02, -.12, .33], [.03, -.33, .42], [.02, -.43, .54 + e], [-.0, -.4, .67 + e], [-.03, -.28, .735 + e], [-.06, -.185, .69 + e], [-.075, -.2, .62 + e], [-.07, -.255, .625 + e]], (u, a) => (.15 * (1 - u) ** .95 + .02) * (1 + .03 * cos(u * 100)), 18, 8);
    add(l, S.geo, SK); suckers(l, S, .32, .93, 7, .062, .02);
    for (let k = 0; k < 4; k++) add(l, spot(S, .2 + k * .13, (k % 2 ? .45 : -.4), .028, .35, k + i, .01), k === 1 ? MAG : SPOT);
  });
  // Rumpf mit Hautsegel zwischen den Armen
  const b = joint(root, 'body', 0, .5, 0);
  add(b, surf((u, a, o) => { const q = 1 + .13 * u * cos(a * 6), r = .15 + .2 * sin(min(1, u * 1.15) * PI / 2) + .06 * u * u; return o.set(sin(a) * r * q, .38 - u * .5 + .05 * u * cos(a * 6), cos(a) * r * q); }, (u, o) => o.set(0, .38 - u * .42, 0), 4, 24).geo, SK);
  add(b, blob([0, .27, 0], [.27, .23, .25], 7, 14).geo, SK2);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .35; add(b, bead(.024), i % 2 ? MAG : GLOW, [sin(a) * .335, .08, cos(a) * .325]); }
  // Steuerrad als Kragen (gebrochene Speichen, Beschläge, Tau)
  const w = joint(b, 'wheel', 0, .42, .0), RW = .4;
  add(w, G.lathe([[RW - .055, -.032], [RW + .05, -.036], [RW + .06, 0], [RW + .05, .036], [RW - .055, .032], [RW - .062, 0], [RW - .055, -.032]], 28), WOOD2);
  add(w, G.ring(RW + .0, .015, 28, 3), BRASS, [0, .04, 0], [PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + PI / 8, x = sin(a), z = cos(a), g = new THREE.Group(); g.position.set(x * RW, 0, z * RW); g.rotation.y = a; w.add(g);
    if (i !== 6) add(g, G.lathe([[.022, .05], [.027, .08], [.018, .1], [.034, .15], [.032, .2], [.018, .235], [.0, .24]], 7), i % 3 ? WOOD : WOOD2, [0, 0, 0], [PI / 2, 0, 0]); else add(g, G.lathe([[.022, .05], [.027, .08], [.02, .1], [.024, .12], [0, .135]], 7), WOOD, [0, 0, 0], [PI / 2, 0, 0]); // ein Griff fehlt
    add(g, bx(.09, .1, .135), i % 3 === 1 ? VERD : BRASS); for (const s of [1, -1]) add(g, G.gem(.017), BRASS, [s * .024, .05, .035 * s]);
    add(g, G.lathe([[.026, 0], [.018, .05], [.027, .09], [.0, .19]], 6), WOOD, [0, 0, -.04], [-PI / 2 - .12, 0, 0]);
  }
  for (let i = 0; i < 5; i++) { const a = -.1 + i * .05 + 1.12; add(w, G.ring(.062, .014, 10, 5), ROPE, [sin(a) * RW, 0, cos(a) * RW], [0, a + PI / 2, 0]); }
  add(w, G.tube([[.37, -.05, .19], [.4, -.17, .23], [.36, -.29, .24]], .015, 7, 5), ROPE); add(w, G.ball(.032, 7, 5), ROPE, [.36, -.29, .24]); add(w, G.cone(.03, .07, 6), ROPE, [.358, -.34, .24]);
  for (const [a, k] of [[2.2, 1], [2.36, .75], [4.35, .9], [-.62, .8]]) add(w, barnacle, M(0xa8a28c, { c2: 0xf0e8d2 }), [sin(a) * RW, .03, cos(a) * RW], [0, 0, 0], k);
  // Kopf mit Gesicht
  const h = joint(b, 'head', 0, .5, .02);
  const F = blob([0, .15, .02], [.265, .235, .245], 10, 16, d => 1 + .05 * max(0, d.z) * cos(d.x * 9)); add(h, F.geo, SK2); add(h, G.cyl(.2, .25, .2, 16), SK, [0, 0, 0]);
  for (const s of [1, -1]) {
    add(h, blob([s * .17, .2, .15], [.115, .115, .11], 8, 10).geo, SK2); add(h, G.ball(.085, 12, 9), EYE, [s * .195, .2, .185]);
    add(h, bx(.125, .026, .05), DARK, [s * .222, .2, .258], [0, s * .62, -s * .16]); // Schlitzpupille
    add(h, G.tube([[s * .06, .23, .265], [s * .15, .285, .285], [s * .26, .3, .215], [s * .3, .25, .11]], u => .043 * sin(PI * (.14 + .76 * u)), 10, 8), SK); // schweres Lid
    add(h, G.tube([[s * .1, .125, .265], [s * .19, .1, .28], [s * .27, .125, .2]], u => .024 * sin(PI * (.1 + .8 * u)), 8, 6), SK);
    add(h, G.tube([[s * .2, .3, .13], [s * .26, .39, .1], [s * .33, .45, .02], [s * .35, .5, -.05]], u => .042 * (1 - u) ** .8 + .006, 9, 7), SK2); add(h, G.ball(.022, 7, 5), MAG, [s * .35, .505, -.052]); // Hörnchen
    // Siphon rechts und links nur einmal: siehe unten; Bartarme
    for (let i = 0; i < 3; i++) { const x = .035 + i * .065; add(h, G.tube([[s * x, .06, .235 - i * .015], [s * (x + .01), -.02, .32 - i * .02], [s * (x + .035), -.1, .345 - i * .02], [s * (x + .05), -.17 + i * .02, .31], [s * (x + .02), -.19 + i * .02, .285]], u => .033 * (1 - u * .8), 6, 5), i % 2 ? SK2 : SK); }
    add(h, G.tube([[s * .03, .2, .272], [s * .035, .15, .285], [s * .07, .1, .28]], u => .012, 5, 5), SPOT);
  }
  // Trichter (Siphon) für die Tinte
  add(h, G.tube([[0, .03, .2], [0, .05, .3], [0, .085, .38]], u => .062 - .018 * u, 7, 10), SK2); add(h, G.ring(.044, .014, 12, 6), PALE, [0, .088, .386], [-.33, 0, 0]); add(h, G.ball(.036, 8, 6), DARK, [0, .087, .378]);
  // Mantel: großer, nach hinten geneigter Beutel
  const m = joint(h, 'mantle', 0, .26, -.06);
  const U = surf((u, a, o) => { const y = u * .74 - .1, r = .335 * Math.pow(sin(PI * clamp(.13 + u * .85, 0, .985)), .62) * (1 - .22 * u) * (1 + .028 * cos(a * 7) * sin(u * PI)); return o.set(sin(a) * r, y, cos(a) * r * .98 - .5 * u * u * .7 - .04 * u); }, (u, o) => o.set(0, u * .74 - .1, -.35 * u * u - .04 * u), 14, 20);
  add(m, U.geo, SK2); { const e = U.at(1, 0); add(m, G.tube([[e.x, e.y - .06, e.z + .05], [e.x, e.y + .02, e.z - .03], [e.x, e.y + .05, e.z - .12], [e.x, e.y + .0, e.z - .19], [e.x, e.y - .05, e.z - .16]], u => .064 * (1 - u) ** .7 + .012, 9, 8), SK2); }
  for (let i = 0; i < 16; i++) { const u = .2 + .68 * ((i * .618) % 1), a = ((i * .755) % 1) * TAU; add(m, spot(U, u, a, .035 + R() * .025, .14 + R() * .1, i, .012), i % 6 === 0 ? MAG : SPOT); }
  for (let i = 0; i < 14; i++) stick(m, G.lathe([[.026, -.01], [.02, .02], [0, .05]], 5), SK2, U, .25 + .62 * ((i * .37) % 1), ((i * .569) % 1) * TAU, 0, .8 + R() * .7);
  for (const s of [1, -1]) { add(m, hem(U, .28, .86, s * 1.75, k => .16 * sin(PI * (.12 + k * .8)), 14, .2, .022), M(0x9b2f86, { c2: 0xff78b8, r: .4, e: .15 })); for (let k = 0; k < 3; k++) stick(m, G.ball(.02, 6, 4), GLOW, U, .34 + k * .17, s * .55, .003); }
  // Klingenarme
  for (const s of [1, -1]) {
    const big = s < 0, a = joint(b, big ? 'armR' : 'armL', s * .2, .24, .1), A = sweep([[0, 0, 0], [s * .16, -.06, .08], [s * .32, -.06, .16], [s * .44, .02, .2]], u => .098 - .026 * u, 8, 9); add(a, A.geo, SK2); suckers(a, A, .35, .95, 4, .055, .048);
    const f = joint(a, big ? 'foreR' : 'foreL', s * .44, .02, .2); add(f, G.ball(.073, 10, 8), SK2);
    // Hand: Armspitze wickelt sich um den Griff
    const c = [s * .1, .2, .1], pts = [[0, 0, 0], [s * .1, .02, .02], [s * .17, .08, .06]]; for (let i = 0; i <= 9; i++) { const q = i / 9 * TAU * 1.45; pts.push([c[0] + s * cos(q) * .052, c[1] - .07 + i * .017, c[2] + sin(q) * .052]); } pts.push([c[0] - s * .1, c[1] + .1, c[2] + .03], [c[0] - s * .13, c[1] + .16, c[2] + .02]);
    const W = sweep(pts, u => .07 * (1 - u) ** .8 + .011, 27, 6); add(f, W.geo, SK2); for (let i = 0; i < 3; i++) stick(f, sucker, PALE, W, .1 + i * .09, PI, -.002, .05 - i * .006);
    const g = new THREE.Group(), L = big ? 1 : .8; g.position.set(...c); g.scale.set(s * L, L, L); g.rotation.set(.35, 0, -s * .25); f.add(g);
    add(g, G.lathe([[0, -.17], [.035, -.16], [.04, -.13], [.022, -.11], [.026, 0], [.024, .1], [.06, .115], [.055, .15], [0, .155]], 9), BONE);
    // Gebogene Korallenklinge
    const O = [[-.035, .12], [-.06, .22], [-.055, .34], [-.01, .48], [.08, .6], [.2, .69], [.33, .73], [.26, .65], [.19, .56], [.13, .45], [.09, .33], [.07, .22], [.05, .12]]; const bl = G.plate(O, .02, .014); add(g, bl, CORAL);
    add(g, G.tube([[-.05, .15, 0], [-.075, .24, 0], [-.068, .35, 0], [-.02, .49, 0], [.075, .615, 0], [.2, .705, 0], [.34, .742, 0]], u => .013, 12, 4), EDGE); // Schneide
    for (const [x, y, q, l] of [[.085, .24, -.9, .09], [.105, .36, -1.0, .1], [.16, .49, -.95, .085], [.225, .59, -.9, .06]]) { add(g, G.tube([[0, -.02, 0], [0, l * .5, .0], [.015, l, 0]], u => .02 * (1 - u * .4), 2, 5), CORAL, [x, y, 0], [0, 0, q]); add(g, bead(.017), EDGE, [x - sin(q) * l + .008, y + cos(q) * l, 0]); }
    add(g, G.tube([[.01, .16, 0], [.005, .3, 0], [.05, .44, 0], [.14, .56, 0]], u => .02 * (1 - u * .6), 8, 6), M(0x9c1f48, { r: .4 }), [0, 0, 0], [0, 0, 0], [1, 1, 1.5]); // Mittelrippe
  }
  return bake(cull(root));
}
// Doppelhieb: rechts holt weit aus und schneidet quer, links setzt nach
const tA = { r: [0, 0, .26, 1, .31, 1, .42, -1, .6, -.8, 1, 0], l: [0, 0, .34, .7, .42, .8, .55, -1, .7, -.8, 1, 0], yaw: [0, 0, .27, 1, .42, -1, .56, .35, .75, .2, 1, 0], lunge: [0, 0, .27, -.6, .42, 1, .6, .7, 1, 0] };
const tS = { puff: [0, 0, .2, .5, .4, 1, .46, 1.05, .52, -.8, .66, -.3, .8, .12, 1, 0], rise: [0, 0, .4, 1, .46, 1, .53, -.45, .7, -.1, 1, 0], back: [0, 0, .46, .2, .56, 1, .75, .6, 1, 0], flare: [0, 0, .42, 1, .5, -.6, .7, -.2, 1, 0], tilt: [0, 0, .4, -1, .5, 1, .68, .6, 1, 0] };
const tD = { up: [0, 0, .16, 1, .4, 0, 1, 0], fall: [0, 0, .14, 0, .55, 1, 1, 1], flop: [0, 0, .3, 0, .72, 1, .8, .93, .88, 1, 1, 1] };
function animTinte(f, s) {
  const { body, wheel, head, mantle, armL, armR, foreL, foreR } = f.j, t = s.t, mv = s.move, a = s.attack, p = s.special, d = s.death;
  const fa = kf(tD.fall, d), fp = kf(tD.flop, d), jolt = s.hurt + kf(tD.up, d) * .8, live = 1 - fa, w = t * 1.7, g = t * 7;
  const r = kf(tA.r, a), l = kf(tA.l, a), yw = kf(tA.yaw, a), lu = kf(tA.lunge, a), pf = kf(tS.puff, p), ri = kf(tS.rise, p), bk = kf(tS.back, p), fr = kf(tS.flare, p), ti = kf(tS.tilt, p);
  const by = live * (sin(w) * .018 + mv * sin(g * 2) * .025) + ri * .13 - jolt * .04 - fa * .4 - lu * .04;
  body.position.set(mv * sin(g) * .025, .5 + by, lu * .14 - bk * .22 - jolt * .08);
  rot(body, lu * .2 + ti * .18 + mv * .1 - jolt * .22 + fa * .05, yw * -.42 + live * sin(w * .5) * .05, live * (sin(w * .5 + 1) * .025 + mv * sin(g) * .06) + fa * .12);
  body.scale.set(1 + fa * .2, 1 - fa * .45, 1 + fa * .2);
  rot(wheel, .2 + sin(w - .9) * .03 * live - jolt * .12 - ti * .08 - fa * .12, sin(w * .5 - .6) * .07 * live + yw * .35 + mv * sin(g - .8) * .08 + jolt * .3 + fa * .5, sin(w * .7) * .025 * live + mv * sin(g - 1) * .06 + fa * .08);
  wheel.position.y = .42 - ri * .04 + mv * sin(g * 2 - 1.2) * .018 - fa * .16;
  rot(head, -.02 + sin(w - .4) * .03 * live - lu * .12 + ti * .12 - jolt * .2 + fp * .12, yw * .32 + sin(w * .37) * .18 * live * (1 - abs(lu)), sin(w * .6) * .035 * live + jolt * .2 + fp * .12);
  head.position.y = .5 - fa * .12;
  const pl = sin(w * 1.5) * .022 * live, q = 1 + pl + pf * .17;
  mantle.scale.set(q + fp * .16, 1 - pl * .8 + pf * .09 + mv * sin(g * 2 - .9) * .03 - fp * .38, q + fp * .16);
  rot(mantle, -.02 + sin(w - 1) * .035 * live + mv * (-.12 + sin(g * 2 - 1.5) * .04) - lu * .22 + ti * .2 + jolt * .3 - fp * .75, 0, -yw * .1 + sin(w * .5 - 1.2) * .04 * live + fp * .55);
  // Klingenarme: + = ausgeholt, - = durchgezogen. rotation.y zieht quer, z hebt
  const r1 = max(0, r), r2 = max(0, -r), l1 = max(0, l), l2 = max(0, -l);
  rot(armR, sin(w + .5) * .05 * live - r1 * .35 + r2 * .12 + fr * -.2, r1 * -.75 + r2 * 1.15 + mv * sin(g) * .1 + bk * .5, -(.05 + sin(w) * .05 * live) - r1 * .75 - r2 * .15 - fr * .55 - jolt * .4 + fa * .05);
  rot(foreR, .05 + sin(w - .7) * .07 * live - r1 * .7 + r2 * .8 + mv * .1 + fa * .55, -r1 * .3 + r2 * .5, .12 + sin(w * .8) * .05 * live + r1 * .25 + r2 * .55 - fr * .4 + fa * .55);
  rot(armL, sin(w + 1.4) * .05 * live - l1 * .35 + l2 * .12 + fr * -.2, l1 * .75 - l2 * 1.15 + mv * sin(g) * .1 - bk * .5, .05 + sin(w + .9) * .05 * live + l1 * .75 + l2 * .15 + fr * .55 + jolt * .4 - fa * .05);
  rot(foreL, .05 + sin(w + .2) * .07 * live - l1 * .7 + l2 * .8 + mv * .1 + fa * .5, l1 * .3 - l2 * .5, -.12 - sin(w * .8 + 1) * .05 * live - l1 * .25 - l2 * .55 + fr * .4 - fa * .55);
  // Laufarme: zwei Dreiergruppen im Wechsel
  const ly = 1 + by / .5;
  for (let i = 0; i < 6; i++) {
    const k = f.j[LN[i]], az = LEG[i], ph = g + (i === 0 || i === 2 || i === 4 ? 0 : PI), sd = i < 3 ? 1 : -1, li = max(0, cos(ph)) * mv;
    k.rotation.y = az + live * sin(w * .6 + i * 1.3) * .035 + mv * sin(ph) * -.3 * sin(az) + sd * (fa * .1 - fr * .06) + yw * -.08;
    k.rotation.x = -li * .3 - live * max(0, sin(w * .8 + i * 2.1)) * .03 - mv * sin(ph) * .16 * cos(az) - fr * .12 - jolt * .12 + bk * (abs(az) < 1 ? -.5 : .0);
    k.rotation.z = live * sin(w * .7 + i) * .03 + fa * sd * .2;
    k.position.y = .5 + by + li * .03; k.position.z = cos(az) * .1 + lu * .1 - bk * .18; k.position.x = sin(az) * .1;
    k.scale.set(1 + fa * .15, max(.18, ly), 1 + fa * .16 - ri * .08);
  }
}
const LN = LEG.map((_, i) => 'leg' + i);

export const figures = {
  muraene: { height: 1.95, build: buildMuraene, animate: animMuraene },
  koloss: { height: 2.5, build: buildKoloss, animate: animKoloss },
  tinte: { height: 1.95, build: buildTinte, animate: animTinte },
};
