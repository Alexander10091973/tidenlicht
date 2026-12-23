// Lampenwacht, zweite Gruppe: Taucher (Ankerschwinger), Sturmmöwe, Uhrwerk-Krebs.
import { THREE, G as K, M, joint, add, pair, bake } from './kit.js';

const { sin, cos, PI, max, min, abs } = Math, H = PI / 2;
// Sparsame Varianten der Helfer: kleine Teile bekommen weniger Dreiecke
const rd = Math.round, G = {
  ...K,
  box: (w, h, d, b) => min(w, h, d) < .12 ? new THREE.BoxGeometry(w, h, d) : K.box(w, h, d, b),
  ball: (r, a = 12, b = 8) => r < .021 ? K.ball(r, 4, 2) : r < .031 ? K.ball(r, 5, 3) : r < .06 ? K.ball(r, 7, 5) : K.ball(r, rd(a * .8), rd(b * .75)),
  ring: (R, r, a = 24, b = 6, arc) => K.ring(R, r, max(8, rd(a * (R > .3 ? .7 : .6))), r < .024 ? 3 : r < .04 ? 4 : 5, arc),
  tube: (p, r, a, b) => K.tube(p, r, max(3, rd(a * .55)), r < .02 ? 3 : max(4, rd(b * .72))),
  lathe: (p, n = 16) => K.lathe(p, max(6, rd(n * (n > 18 ? .74 : .66)))), dome: (r, a = 14, b = 5, q) => K.dome(r, rd(a * .8), max(3, b - 1), q), cyl: (a, b, h, n = 12) => K.cyl(a, b, h, max(5, rd(n * .75))), cone: (r, h, n = 7) => K.cone(r, h, min(n, 6)),
};
// ---------- Farben ----------
const brass = M(0xc8963e, { m: .75, r: .36, c2: 0xe2b45a }), brassD = M(0x8a6129, { m: .7, r: .45 }), copper = M(0xb4643a, { m: .7, r: .4, c2: 0xd08a55 }),
  iron = M(0x5a5f60, { m: .6, r: .42, c2: 0x868a86 }), ironD = M(0x2b3439, { m: .5, r: .55 }), red = M(0xb02c22, { m: .15, r: .42, c2: 0xdd4a36 }), redD = M(0x8c231d, { r: .6 }),
  white = M(0xd9d0ba, { r: .5, c2: 0xf0e8d6 }), sail = M(0xa8966f, { r: .9, c2: 0xd8c8a0 }), sailD = M(0x8d7b58, { r: .95 }), oil = M(0xc58d1f, { r: .4, c2: 0xefbe48 }),
  leather = M(0x5b3a26, { r: .7, c2: 0x7d5336 }), leatherD = M(0x3b2519, { r: .75 }), rope = M(0xb59a66, { r: .95 }), glow = M(0xffc46b, { e: 1.9, r: .3 }), glowSoft = M(0xff9a3c, { e: 1.3 }),
  black = M(0x14181b, { r: .35 }), shell = M(0xb9ad94, { r: .9, c2: 0xe6dcc6 }), weed = M(0x3e6b4a, { r: .8, c2: 0x6fa267 }), wood = M(0x6e4a2c, { r: .8, c2: 0x8d6540 });

// ---------- Helfer ----------
const grp = (p, pos = [0, 0, 0], rot = [0, 0, 0], sx = 1) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); g.scale.x = sx; p.add(g); return g; };
// n Nieten im Kreis um die lokale Y-Achse
const rivets = (p, mat, n, R, y, r = .02, zs = 1, a0 = 0, arc = PI * 2) => { for (let i = 0; i < n; i++) { const a = a0 + i / (arc > 6.2 ? n : n - 1) * arc; add(p, G.ball(r, 6, 4), mat, [sin(a) * R, y, cos(a) * R * zs]); } };
// Ring liegend (Achse Y)
const hoop = (p, mat, R, r, y, zs = 1, seg = 24, rad = 6) => add(p, G.ring(R, r, seg, rad), mat, [0, y, 0], [H, 0, 0], [1, zs, 1]);
const barnacle = (p, x, y, z, r, rx = 0, rz = 0) => { add(p, G.lathe([[r, 0], [r * .8, r * .7], [r * .5, r], [r * .36, r * .95], [r * .3, r * .5]], 7), shell, [x, y, z], [rx, 0, rz]); };
const sst = (a, b, u) => { u = min(1, max(0, (u - a) / (b - a))); return u * u * (3 - 2 * u); };
// Schlüsselbilder: T Zeiten, A Werte; weich überblendet
const kf = (T, A, u) => { if (u < 0) return 0; let i = 0; while (i < T.length - 2 && u > T[i + 1]) i++; return A[i] + (A[i + 1] - A[i]) * sst(T[i], T[i + 1], u); };
const rot = (j, x, y, z) => j.rotation.set(x, y, z);

// ======================================================================= TAUCHER
function limbArm(g) { // Oberarm: Panzerschulter, Stofffalten
  add(g, G.lathe([[.15, .04], [.19, -.06], [.165, -.12], [.19, -.17], [.16, -.23], [.185, -.29], [.15, -.36], [.16, -.42], [0, -.44]].reverse(), 16), sail);
  add(g, G.dome(.275, 18, 7, 1.75), red, [.015, -.01, 0], [0, 0, -.38], [1, .95, 1.05]);
  const s = grp(g, [.015, -.01, 0], [0, 0, -.38]);
  hoop(s, brass, .272, .024, -.045, 1.05); rivets(s, brass, 10, .285, -.045, .021, 1.05);
  add(s, G.lathe([[.1, .222], [.085, .268], [.03, .285], [0, .285]], 12), brass);
  add(s, G.lathe([[.243, .115], [.256, .118], [.228, .165], [.196, .197], [.18, .195]], 20), white, [0, 0, 0], [0, 0, 0], [1, 1, 1.05]);
}
function limbFore(g) { // Unterarm: Messingstulpe, Lederhandschuh
  hoop(g, brass, .165, .03, 0, 1, 18); add(g, G.ball(.15, 12, 8), sailD);
  add(g, G.lathe([[.125, -.4], [.16, -.38], [.165, -.34], [.135, -.31], [.15, -.2], [.175, -.08], [.18, -.03], [.15, -.02]], 16), brass);
  add(g, G.lathe([[.172, -.225], [.178, -.2], [.176, -.13], [.182, -.1]], 16), red); rivets(g, brassD, 8, .16, -.36, .018);
  add(g, G.box(.05, .2, .03, .3), brassD, [.165, -.16, 0], [0, 0, -.05]);
}
function fist(g, y) { // geschlossene Pranke
  add(g, G.ball(.135, 14, 10), leather, [0, y, 0], [0, 0, 0], [1, 1.05, .95]);
  for (let i = 0; i < 4; i++) { const yy = y + .085 - i * .056; add(g, G.tube([[.12, yy, -.02], [.1, yy, .11], [0, yy - .005, .16], [-.09, yy - .01, .1]], .036, 8, 6), leather); add(g, G.box(.045, .035, .02, .3), brass, [.085, yy, .148], [0, .55, 0]); }
  add(g, G.tube([[-.1, y + .06, -.03], [-.13, y + .02, .08], [-.05, y + .04, .17]], .042, 7, 6), leather);
}
function limbLeg(g, sx) {
  add(g, G.lathe([[.16, -.62], [.2, -.56], [.175, -.5], [.215, -.44], [.185, -.36], [.23, -.28], [.2, -.2], [.24, -.1], [.21, .04], [0, .08]], 16), sail);
  const k = grp(g, [0, -.33, .155], [.12, 0, 0]); add(k, G.dome(.125, 12, 5), brass, [0, 0, 0], [H, 0, 0], [1, .6, 1]); add(k, G.ring(.12, .02, 16, 6), brassD); add(k, G.gem(.035), red, [0, 0, .08]);
  add(g, G.ring(.21, .022, 18, 6), leatherD, [0, -.33, 0], [H, 0, 0]);
  // Bleischuh
  add(g, G.lathe([[.2, -.66], [.21, -.62], [.19, -.57], [.17, -.56]], 16), brassD, [0, .0, 0]);
  add(g, G.warp(G.box(.32, .2, .5, .3), v => { if (v.z > .05) { v.y *= 1 - (v.z - .05) * 2.6 * (v.y > 0 ? 1 : 0); v.x *= .84; } }), leatherD, [0, -.71, .07]);
  add(g, G.dome(.185, 14, 5, 1.6), brass, [0, -.79, .215], [0, 0, 0], [1.06, 1.12, .84]); add(g, G.box(.38, .07, .6, .3), iron, [0, -.825, .07]);
  rivets(g, brass, 7, .19, -.785, .018, 1.35, -1.6, 3.2);
  for (const z of [.0, .09]) { add(g, G.box(.345, .035, .045, .3), leather, [0, -.625 - z * .35, z + .03], [.35, 0, 0]); add(g, G.box(.03, .06, .06, .3), brass, [.17 * sx, -.64 - z * .3, z + .03]); }
}
function buildTaucher() {
  const r = new THREE.Group(), rig = joint(r, 'rig'), b = joint(rig, 'body', 0, .9, 0);
  // Rumpf
  add(b, G.lathe([[0, -.24], [.24, -.23], [.38, -.12], [.43, 0], [.41, .1], [.46, .17], [.43, .25], [.5, .33], [.47, .5], [.3, .75]], 22), sail, [0, 0, 0], [0, 0, 0], [1, 1, .86]);
  add(b, G.lathe([[.485, .3], [.525, .3], [.545, .35], [.535, .47], [.47, .64], [.37, .74], [.345, .8], [.345, .86], [0, .86]], 26), brass, [0, 0, 0], [0, 0, 0], [1.03, 1, .9]);
  { const z = grp(b); z.scale.set(1.03, 1, .9); hoop(z, brassD, .535, .026, .325, 1, 30); rivets(z, brass, 18, .553, .375, .022); hoop(z, brass, .355, .05, .82, 1, 26, 8); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; const w = grp(z, [sin(a) * .4, .85, cos(a) * .4], [0, a, 0]); add(w, G.cyl(.022, .022, .08, 6), brassD); add(w, G.box(.09, .035, .022, .3), brassD, [0, .045, 0]); } }
  // Brustplatte: Manometer, Leuchtfeuer-Prägung, Ventile
  { const d = grp(b, [.17, .5, .455], [-.32, .33, 0]); add(d, G.cyl(.1, .115, .06, 18), brassD, [0, 0, 0], [H, 0, 0]); add(d, G.ring(.095, .02, 18, 6), brass, [0, 0, .035]); add(d, G.cyl(.083, .083, .01, 16), M(0xfff0c8, { e: .8 }), [0, 0, .034], [H, 0, 0]); add(d, G.box(.014, .075, .012), red, [.018, .018, .044], [0, 0, -.7]); }
  { const d = grp(b, [-.17, .5, .455], [-.32, -.33, 0]); add(d, G.cyl(.05, .06, .09, 10), brassD, [0, 0, 0], [H, 0, 0]); add(d, G.ring(.075, .016, 14, 5), red, [0, 0, .06]); for (const a of [0, H]) add(d, G.box(.14, .018, .016), red, [0, 0, .06], [0, 0, a]); }
  // Bleigürtel
  add(b, G.lathe([[.43, -.055], [.455, -.05], [.455, .055], [.43, .06]], 24), leather, [0, .03, 0], [0, 0, 0], [1, 1, .88]);
  for (const a of [-2.5, -1.9, -1.25, -.72, .72, 1.25, 1.9, 2.5]) add(b, G.box(.15, .17, .09, .25), iron, [sin(a) * .475, .02, cos(a) * .42], [0, a, 0]);
  add(b, G.box(.2, .16, .05, .25), brass, [0, .03, .415]); add(b, G.box(.1, .07, .03, .25), leatherD, [0, .03, .44]); add(b, G.box(.016, .1, .03), brass, [.02, .03, .455]);
  // Ölzeug-Schurz vorn und hinten
  const flap = (w, L, a, e, o) => G.warp(new THREE.BoxGeometry(w, (e - a) * L, .03 + o, 9, a ? 1 : 5, 1), v => { const k = (a + e) / 2 - v.y / L; v.x *= .8 + k * .32; v.y = -k * L; v.z += -v.x * v.x * .8 + k * .045 + sin(v.x * 19) * .02 * k; });
  for (const [w, L, z, q] of [[.52, .47, .425, 0], [.6, .44, -.4, PI]]) { add(b, flap(w, L, 0, 1, 0), oil, [0, .01, z], [0, q, 0]); add(b, flap(w * 1.01, L, .86, 1.01, .016), redD, [0, .01, z], [0, q, 0]); }
  // Seil und Haken
  for (let i = 0; i < 3; i++) add(b, G.ring(.12 + i * .018, .022, 16, 5), rope, [.47, -.13, .1 + i * .035], [0, 1.25, .2 * i]);
  add(b, G.tube([[-.4, .02, .2], [-.44, -.16, .24], [-.4, -.24, .27], [-.35, -.2, .29], [-.36, -.15, .29]], .018, 10, 5), brassD);
  // Pressluftflaschen
  for (const s of [-1, 1]) {
    const t = grp(b, [.23 * s, .28, -.55], [-.05, 0, .06 * s]);
    add(t, G.lathe([[0, -.36], [.12, -.35], [.155, -.29], [.155, .27], [.13, .36], [.06, .41], [.06, .46], [0, .46]], 16), red);
    for (const y of [-.2, .16]) hoop(t, brass, .157, .02, y, 1, 18); add(t, G.lathe([[.16, -.08], [.162, -.06], [.162, .03], [.16, .05]], 16), white);
    add(t, G.ring(.05, .013, 10, 5), brassD, [0, .49, 0], [H, 0, 0]); add(t, G.cyl(.02, .02, .1, 6), brassD, [0, .46, 0]);
    add(b, G.tube([[.22 * s, .7, -.56], [.32 * s, 1.0, -.56], [.44 * s, 1.16, -.36], [.4 * s, 1.17, -.12], [.3 * s, 1.17, -.03]], u => .045 + .007 * sin(u * 100), 24, 7), ironD);
  }
  add(b, G.box(.5, .1, .16, .2), leather, [0, .3, -.44]);
  barnacle(b, -.33, .56, -.6, .05, -.6, .4); barnacle(b, -.37, .47, -.58, .035, -.4, .9); barnacle(b, .4, .38, -.3, .05, -.7, -.9); barnacle(b, .36, .62, .22, .04, .7, -.5); barnacle(b, .42, .56, .19, .03, .6, -.8);
  // Balg (pumpt)
  const bl = joint(b, 'bellow', 0, .12, -.6); add(bl, G.lathe([[0, 0], [.1, 0], [.12, .04], [.075, .08], [.12, .12], [.075, .16], [.12, .2], [.075, .24], [.12, .28], [.1, .32], [0, .32]], 14), leather); add(bl, G.cyl(.11, .11, .03, 14), brass, [0, .33, 0]); add(bl, G.cyl(.11, .11, .03, 14), brass);
  // Helm: gestrichen wie eine Leuchtturmkappe
  const h = joint(b, 'helm', 0, .84, 0), C = grp(h, [0, .31, 0]);
  add(C, G.warp(G.ball(.375, 26, 18), v => { if (v.z > .25) v.z = .25 + (v.z - .25) * .08; }), brass, [0, 0, 0], [0, 0, 0], [1, .98, 1]); add(h, G.cyl(.31, .335, .1, 24), brassD, [0, .03, 0]);
  add(C, G.dome(.392, 26, 7, .82), red); add(C, G.lathe([[.352, .19], [.325, .225], [.285, .27]], 26), white); hoop(C, brass, .357, .018, .172, 1, 28); hoop(C, brass, .287, .016, .268, 1, 24); rivets(C, brass, 14, .378, .13, .016);
  add(C, G.lathe([[.12, .36], [.13, .4], [.085, .42], [.085, .47], [.14, .48], [.12, .52], [.045, .57], [.03, .61], [0, .62]], 14), brass); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; add(C, G.box(.02, .05, .02), glow, [sin(a) * .088, .445, cos(a) * .088], [0, a, 0]); }
  // Bullauge mit Gesicht dahinter
  const w = grp(C, [0, -.015, .285], [-.2, 0, 0]);
  add(w, G.lathe([[.27, -.1], [.265, .04], [.235, .075], [.205, .06], [.2, 0]], 26), brass, [0, 0, 0], [H, 0, 0]); add(w, G.ring(.252, .026, 28, 7), brassD, [0, 0, .05]);
  { const q = grp(w, [0, 0, .06], [H, 0, 0]); rivets(q, brass, 12, .252, .02, .02); }
  add(w, G.ball(.215, 22, 9), glow, [0, 0, .008], [0, 0, 0], [1, 1, .36]);
  const f = M(0x5a2a10, { r: .9 });
  for (const s of [-1, 1]) { add(w, G.ball(.028, 8, 6), f, [.07 * s, .035, .082], [0, 0, 0], [1, 1.25, .5]); add(w, G.box(.085, .024, .02, .3), f, [.075 * s, .095, .078], [0, 0, -.22 * s]); add(w, G.tube([[0, -.045, .09], [.06 * s, -.045, .09], [.12 * s, -.085, .075], [.155 * s, -.06, .06]], u => .036 * (1 - u * .8), 8, 6), f); }
  add(w, G.ball(.026, 8, 6), M(0xe08a40, { e: .7 }), [0, -.005, .092]);
  for (const x of [-.115, .115]) { const y = Math.sqrt(.23 * .23 - x * x); add(w, G.tube([[x, -y, .06], [x * 1.02, -y * .5, .125], [x * 1.02, y * .5, .125], [x, y, .06]], .012, 10, 5), iron); }
  add(w, G.tube([[-.2, -.12, .05], [-.09, -.125, .125], [.09, -.125, .125], [.2, -.12, .05]], .012, 10, 5), iron);
  add(w, new THREE.LatheGeometry([[.262, .02], [.262, .15], [.285, .15], [.292, -.04]].map(p => new THREE.Vector2(...p)), 12, PI - 1.05, 2.1), brass, [0, 0, 0], [H, 0, 0]);
  for (const s of [-1, 1]) { const e = grp(C, [.335 * s, .02, .12], [0, 1.2 * s, 0]); add(e, G.cyl(.1, .12, .08, 14), brassD, [0, 0, 0], [H, 0, 0]); add(e, G.ring(.09, .022, 16, 6), brass, [0, 0, .045]); add(e, G.ball(.078, 12, 8), glow, [0, 0, .03], [0, 0, 0], [1, 1, .4]); add(e, G.box(.018, .17, .018), iron, [0, 0, .068]); add(C, G.cyl(.065, .075, .1, 12), brassD, [.32 * s, .02, -.1], [0, 0, H]); }
  // Arme
  for (const [n, s] of [['R', -1], ['L', 1]]) {
    const a = joint(b, 'arm' + n, .56 * s, .58, 0); limbArm(grp(a, [0, 0, 0], [0, 0, 0], s));
    const e = joint(a, 'fore' + n, .02 * s, -.42, 0), g = grp(e, [0, 0, 0], [0, 0, 0], s); limbFore(g); fist(g, -.49);
    const l = joint(rig, 'leg' + n, .235 * s, .86, 0); limbLeg(l, s);
  }
  // Anker: Ursprung = Griff, Schaft nach -Y
  const k = joint(r.getObjectByName('foreR'), 'anchor', 0, -.49, .04);
  add(k, G.lathe([[.05, -.86], [.062, -.8], [.05, -.6], [.043, .16], [.055, .2], [0, .22]], 10), iron); add(k, G.box(.13, .1, .1, .25), ironD, [0, .12, 0]);
  add(k, G.tube([[0, .12, -.36], [0, .12, .36]], u => .04 - .018 * abs(u - .5) * 2, 6, 8), wood); for (const z of [-.36, .36]) add(k, G.ball(.045, 10, 7), brass, [0, .12, z]); for (const z of [-.2, .2]) add(k, G.ring(.036, .012, 12, 5), brass, [0, .12, z]);
  add(k, G.ring(.095, .02, 18, 6), ironD, [0, .29, 0], [0, .5, 0]);
  for (let i = 0; i < 7; i++) add(k, G.ring(.052, .014, 12, 5), rope, [0, -.17 - i * .026, 0], [H, .1, 0]);
  add(k, G.tube([[-.4, -.5, 0], [-.33, -.73, 0], [-.17, -.87, 0], [0, -.92, 0], [.17, -.87, 0], [.33, -.73, 0], [.4, -.5, 0]], u => .035 + .04 * sin(PI * u), 20, 8), iron);
  for (const s of [-1, 1]) add(k, G.tube([[.29 * s, -.785, 0], [.335 * s, -.72, 0], [.37 * s, -.62, 0]], .066, 6, 8), red), add(k, G.tube([[.25 * s, -.82, 0], [.29 * s, -.785, 0]], .073, 3, 8), white);
  add(k, G.gem(.085), ironD, [0, -.93, 0], [0, 0, 0], [1.2, .8, 1]); add(k, G.box(.15, .13, .13, .25), ironD, [0, -.86, 0]);
  for (const s of [-1, 1]) add(k, G.plate([[0, .19], [.1, -.03], [.05, -.09], [-.05, -.09], [-.1, -.03]], .045, .014), iron, [.375 * s, -.55, 0], [0, H, 0]), add(k, G.cone(.045, .14, 6), iron, [.42 * s, -.4, 0], [0, 0, .28 * -s]);
  add(k, G.tube([[.05, -.3, 0], [-.02, -.38, .06], [-.06, -.46, 0], [0, -.54, -.06], [.06, -.62, 0], [0, -.7, .06]], u => .02 * (1.2 - u), 16, 5), weed); for (const [x, y, z] of [[.055, -.44, .02], [-.055, -.56, .02], [.02, -.68, -.05]]) add(k, G.plate([[0, 0], [.035, .06], [.02, .14], [-.015, .15], [-.03, .06]], .008, 0), weed, [x, y - .1, z], [.2, 0, x * 5]);
  barnacle(k, .2, -.8, .05, .035, 1.4); barnacle(k, .25, -.75, .05, .025, 1.4); barnacle(k, -.03, -.75, .045, .03, 1.5);
  return bake(r);
}
// Schwung (seitlich, 0.4) und Niederschlag (0.5)
const A1 = { t: [0, .26, .4, .56, .72, 1], by: [0, -.95, .35, .95, .8, 0], bx: [0, -.08, .2, .16, .1, 0], bz: [0, .12, -.1, -.12, -.06, 0], ax: [0, -.55, -1.0, -.95, -.6, 0], az: [0, -.95, -.55, .35, .3, 0], fx: [0, .5, .65, .4, .2, 0], kx: [0, -.3, .0, .1, .1, 0], lx: [0, -.5, .3, .7, .5, 0], z: [0, -.1, .12, .14, .08, 0], hy: [0, .6, -.15, -.45, -.3, 0], ll: [0, .1, -.35, -.35, -.2, 0], lr: [0, .1, .3, .3, .15, 0] },
  S1 = { t: [0, .16, .36, .5, .58, .78, 1], by: [0, -.15, -.1, .06, .04, .02, 0], bx: [0, .12, -.34, .55, .5, .42, 0], y: [0, -.08, .1, -.14, -.12, -.1, 0], ax: [0, .1, -2.35, -.75, -.8, -.7, 0], fx: [0, 0, -.1, .55, .5, .4, 0], kw: [0, .0, -3.5, -1.35, -1.35, -1.2, 0], lx: [0, 0, -2.4, -.8, -.8, -.7, 0], lf: [0, 0, -.5, -.35, -.3, -.3, 0], z: [0, -.03, -.1, .08, .06, .04, 0], leg: [0, 0, .1, .42, .4, .35, 0] };
function animTaucher(f, s) {
  const j = f.j, t = s.t, m = s.move, a = s.attack, p = s.special, d = s.death < 0 ? 0 : s.death, live = 1 - sst(0, .3, d), br = sin(t * 1.7) * live, w = t * 5.2, st = sin(w) * m, up = abs(cos(w)) * m, hu = s.hurt;
  const act = a >= 0 || p >= 0 ? 1 : 0, A = A1, S = S1, dr = m * (1 - act); // dr: Anker nachschleifen
  j.body.position.set(sin(w) * .05 * m, .9 + br * .014 + up * .045 - m * .03 + kf(S.t, S.y, p) - hu * .04, kf(A.t, A.z, a) + kf(S.t, S.z, p) - hu * .08);
  const bx = .03 + br * .012 + m * .14 + kf(A.t, A.bx, a) + kf(S.t, S.bx, p) - hu * .28;
  rot(j.body, bx, sin(w) * .1 * m + kf(A.t, A.by, a) + kf(S.t, S.by, p) + hu * .15, -st * .07 + kf(A.t, A.bz, a) + sin(t * .8) * .015 * live);
  rot(j.helm, -.02 + sin(t * 1.7 + .6) * .02 - m * .06 - kf(S.t, S.bx, p) * .35 - hu * .2 + d * .25, sin(t * .55) * .16 * (1 - act) * live + kf(A.t, A.hy, a), sin(t * .9) * .03 + st * .04 + hu * .15);
  // Ankerarm: Schaft in Ruhe senkrecht auf dem Boden
  const ax = -.5 + dr * .95 + br * .012 + kf(A.t, A.ax, a) + kf(S.t, S.ax, p), fx = -.76 + dr * .35 - br * .012 + kf(A.t, A.fx, a) + kf(S.t, S.fx, p);
  rot(j.armR, ax + st * .08, 0, -.2 + kf(A.t, A.az, a) - hu * .25); rot(j.foreR, fx, 0, .1);
  const vert = -(bx + ax + fx), slam = p >= 0 ? sst(0, .1, p) * (1 - sst(.85, 1, p)) : 0, sw = a >= 0 ? sst(.05, .25, a) * (1 - sst(.8, 1, a)) : 0;
  const base = vert + dr * .95 + kf(S.t, S.kw, p); rot(j.anchor, base * (1 - sw) + kf(A.t, A.kx, a) * sw, (1 - m) * .25 * (1 - act) + slam * 0, (.12 - dr * .02) * (1 - sw) + st * .05);
  // freier Arm
  rot(j.armL, -.12 - st * .4 + br * .02 + kf(A.t, A.lx, a) + kf(S.t, S.lx, p) - hu * .5, 0, .24 + br * .015 + hu * .4 + kf(S.t, S.leg, p) * -.5); rot(j.foreL, -.42 - m * .25 + kf(S.t, S.lf, p) - br * .02, 0, -.12);
  const lf = kf(S.t, S.leg, p);
  rot(j.legL, st * .5 + kf(A.t, A.ll, a) - lf, .12, .07); rot(j.legR, -st * .5 + kf(A.t, A.lr, a) + lf, -.12, -.07);
  j.legL.position.y = .86 + max(0, cos(w)) * .1 * m + .02 * m; j.legR.position.y = .86 + max(0, -cos(w)) * .1 * m + .02 * m;
  j.bellow.scale.y = 1 + sin(t * 1.7 + .5) * .16 * live + act * .12 - .25 * (1 - live);
  // Tod: taumelt, kippt rücklings um
  const q = sst(.12, .62, d) ** 2, bo = d > .62 ? sin((d - .62) * 26) * .05 * max(0, 1 - (d - .62) * 4) : 0;
  j.rig.position.set(0, q * .6, q * 1.05); rot(j.rig, .1 * sst(0, .12, d) * (1 - q) - q * 1.5 - bo, 0, sin(d * 9) * .06 * (1 - q) * (d > 0 ? 1 : 0));
  if (d > 0) { j.armL.rotation.z += q * .8; j.armR.rotation.z -= q * .55; j.armR.rotation.x += q * .55; j.foreR.rotation.x += q * .5; j.anchor.rotation.x = j.anchor.rotation.x * (1 - q) - q * .05; j.legL.rotation.z += q * .15; j.legR.rotation.z -= q * .2; j.legL.rotation.x -= q * .12; }
}

// ======================================================================= STURMMÖWE
const gW = M(0xcfd2cc, { r: .75, c2: 0xf4f1e6 }), gW2 = M(0xb4bdbd, { r: .8, c2: 0xe6e6dc }), gB = M(0x465763, { r: .7, c2: 0x6f8490 }), gB2 = M(0x3a4853, { r: .75, c2: 0x5b6f7b }), gP = M(0x5f737f, { r: .7, c2: 0x181d22 }), gS = M(0x556975, { r: .7, c2: 0xdedfd6 }), gTip = M(0xf0ede2, { r: .7 }), beakY = M(0xd9921c, { r: .4, c2: 0xf4b93a }), legC = M(0xd98348, { r: .6, c2: 0xeba060 });
// Feder: Kiel entlang +Y, Breite w, Länge l, leicht gewölbt
const feather = (w, l, d = .012) => G.warp(new THREE.ExtrudeGeometry(new THREE.Shape([[-.18, 0], [-.42, .25], [-.5, .6], [-.36, .87], [-.02, 1], [.3, .88], [.46, .6], [.36, .25], [.16, 0]].map(p => new THREE.Vector2(p[0] * w, p[1] * l))), { depth: d, bevelEnabled: false }), v => { v.z += abs(v.x) * -.28 + (v.y / l) ** 2 * -.05 * l; });
const tip = (w, l) => { const z = new THREE.ExtrudeGeometry(new THREE.Shape([[-.48, .78], [-.42, .89], [-.02, 1.03], [.34, .9], [.47, .76], [0, .8]].map(p => new THREE.Vector2(p[0] * w, p[1] * l))), { depth: .034, bevelEnabled: false }); return G.warp(z, v => { v.z += abs(v.x) * -.28 + (v.y / l) ** 2 * -.05 * l - .011; }); };
function innerWing(g) {
  add(g, G.tube([[-.06, 0, .02], [.14, .035, .09], [.34, .035, .1], [.5, .0, .06]], u => .085 - u * .03, 12, 8), gB);
  for (let i = 0; i < 6; i++) add(g, feather(.15, .5 - i * .008), gS, [.02 + i * .085, -.012 - i * .001, .03], [-H, 0, .06 - i * .035]);
  for (let i = 0; i < 6; i++) add(g, feather(.13, .3), gB2, [.01 + i * .088, .02, .06], [-H + .05, 0, .04 - i * .03]);
  for (let i = 0; i < 6; i++) add(g, feather(.11, .17), gB, [.02 + i * .088, .055, .085], [-H + .1, 0, 0]);
  for (let i = 0; i < 5; i++) add(g, feather(.13, .25), gW2, [.05 + i * .095, -.035, .06], [-H - .04, 0, 0]);
  add(g, G.ring(.075, .02, 14, 6), leather, [.2, .03, .085], [0, H, 0]); add(g, G.box(.045, .03, .05, .3), brass, [.2, .115, .09]);
}
function outerWing(g) {
  add(g, G.tube([[-.03, 0, .06], [.12, .015, .07], [.3, 0, .03], [.42, 0, -.05]], u => .058 - u * .035, 10, 7), gB);
  for (let i = 0; i < 8; i++) { const u = i / 7, a = -.02 - u * 1.12, x = .0 + u * .4, z = .03 - u * .06, L = .47 + sin(u * 2.4) * .1; add(g, feather(.115 - u * .02, L), gP, [x, -.008 + u * .012, z], [-H, 0, a]); if (i > 2) add(g, tip(.115 - u * .02, L), gTip, [x, -.008 + u * .012, z], [-H, 0, a]); }
  for (let i = 0; i < 6; i++) { const u = i / 5; add(g, feather(.105, .27 - u * .05), gB2, [.01 + u * .35, .02, .05 - u * .05], [-H + .05, 0, -.02 - u * .95]); }
  for (let i = 0; i < 5; i++) { const u = i / 4; add(g, feather(.09, .15), gB, [.02 + u * .31, .045, .07 - u * .05], [-H + .1, 0, -u * .8]); }
  for (let i = 0; i < 5; i++) { const u = i / 4; add(g, feather(.11, .22), gW2, [.03 + u * .3, -.03, .04 - u * .04], [-H - .04, 0, -.02 - u * .9]); }
  add(g, G.lathe([[.052, -.05], [.064, -.04], [.064, .04], [.052, .05]], 10), brass, [.02, .004, .064], [0, 0, H]);
}
function buildMoewe() {
  const r = new THREE.Group(), rig = joint(r, 'rig', 0, 1.1, 0), b = joint(rig, 'body');
  const P = [[0, -.55], [.1, -.5], [.2, -.34], [.29, -.12], [.33, .08], [.315, .24], [.24, .38], [.12, .46], [0, .48]];
  add(b, G.lathe(P, 24), gW, [0, 0, 0], [H, 0, 0], [1, 1, .95]);
  add(b, new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0] + .012, p[1] * .98 - .02)), 14, H + .35, PI - .7), gB, [0, 0, 0], [H, 0, 0], [1, 1, .95]);
  // Deckfedern: Brustkrause und Rücken in Reihen
  const surf = (z) => { for (let i = 1; i < P.length; i++) if (z <= P[i][1]) { const u = (z - P[i - 1][1]) / (P[i][1] - P[i - 1][1]); return P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u; } return 0; };
  for (let k = 0; k < 5; k++) { const z = .3 - k * .14, R = surf(z), n = 5; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2 + (k % 2) * .3) * .4; add(b, feather(.14, .22), k % 2 ? gB2 : gB, [sin(a) * (R + .012), cos(a) * (R + .012) * .95, z], [-H + .1, 0, 0].map((v, q) => q === 1 ? a : v)); } }
  for (let k = 0; k < 4; k++) { const z = .36 - k * .13, R = surf(z), n = 6; for (let i = 0; i < n; i++) { const a = PI + (i - (n - 1) / 2 + (k % 2) * .4) * .38, g = grp(b, [sin(a) * (R - .004), cos(a) * (R - .004) * .95, z], [0, 0, -a]); add(g, feather(.13, .17), gW, [0, 0, 0], [-H + .16, 0, 0]); } }
  // Geschirr
  for (const [z, w] of [[.14, .045], [-.14, .04]]) { const R = surf(z) + .02; add(b, G.lathe([[R - .02, -w], [R, -w * .9], [R, w * .9], [R - .02, w]], 26), leather, [0, 0, z], [H, 0, 0], [1, 1, .96]); for (const s of [-1, 1]) { add(b, G.ring(R + .002, .006, 26, 4), rope, [0, 0, z + s * w * .7], [0, 0, 0], [1, .97, 1]); } add(b, G.box(.11, .03, .1, .3), brass, [0, R * .97 + .01, z]); add(b, G.box(.06, .03, .05, .3), leatherD, [0, R * .97 + .02, z]); }
  for (const s of [-1, 1]) { add(b, G.tube([[.12 * s, .345, .14], [.11 * s, .34, 0], [.1 * s, .32, -.14]], .024, 8, 5), leather); add(b, G.tube([[.2 * s, -.3, .15], [.15 * s, -.29, .28], [.06 * s, -.17, .43]], .022, 8, 5), leather); add(b, G.ball(.028, 8, 6), brass, [.2 * s, -.29, .16]); }
  // Gepäck: Signalpatronen-Tasche auf dem Rücken
  add(b, G.box(.2, .1, .17, .25), leather, [0, .375, 0]); add(b, G.box(.22, .03, .19, .3), leatherD, [0, .43, 0]); add(b, G.box(.04, .06, .02), brass, [0, .4, .1]); for (const x of [-.13, .13]) add(b, G.cyl(.03, .03, .19, 9), red, [x, .4, 0], [H, 0, 0]), add(b, G.cyl(.033, .033, .035, 9), brass, [x, .4, .08], [H, 0, 0]);
  // Schwanz
  const tl = joint(b, 'tail', 0, .03, -.46); for (let i = 0; i < 7; i++) { const a = (i - 3) * .19; add(tl, feather(.13, .42 - abs(i - 3) * .02), M(0xe6e4da, { r: .75, c2: abs(i - 3) < 3 ? 0x2a3238 : 0xd8d8d0 }), [a * .15, -.004 * abs(i - 3), .02], [-H - .05, 0, -a]); } for (let i = 0; i < 4; i++) add(tl, feather(.12, .2), gW2, [(i - 1.5) * .06, .03, .06], [-H + .06, 0, -(i - 1.5) * .22]);
  // Kopf
  const h = joint(b, 'head', 0, .12, .36);
  add(h, G.tube([[0, -.16, -.12], [0, .0, -.02], [0, .16, .05], [0, .3, .08]], u => .27 - u * .09, 12, 14), gW);
  const hd = grp(h, [0, -.07, .01]); add(hd, G.ball(.215, 20, 14), gW, [0, .4, .1], [0, 0, 0], [.95, .95, 1.12]);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 7; i++) { const a = (i / 7 + k * .07) * PI * 2, R = .165 + k * .032; const g = grp(hd, [sin(a) * R, .13 - k * .085, .035 - k * .03 + cos(a) * R], [0, a, 0]); add(g, feather(.13, .16), k == 2 ? gW2 : gW, [0, 0, 0], [PI - .3, 0, 0]); }
  // Schopf und dunkle Sturmmaske
  for (let i = 0; i < 5; i++) add(hd, feather(.085, .34 - abs(i - 2) * .025), gP, [(i - 2) * .045, .53 - abs(i - 2) * .018, -.0], [-.85 - (i % 2) * .15, 0, -(i - 2) * .2]);
  add(hd, G.dome(.224, 18, 6, .75), gB, [0, .405, .085], [-.25, 0, 0], [.95, .97, 1.12]);
  for (const s of [-1, 1]) {
    const e = grp(hd, [.135 * s, .43, .235], [-.08, .72 * s, 0]); add(e, G.ball(.066, 12, 9), black, [0, 0, -.008], [0, 0, 0], [1.15, 1, .6]); add(e, G.ball(.054, 12, 9), M(0xffb82e, { e: .75, r: .2 }), [0, -.004, .012], [0, 0, 0], [1, 1, .6]); add(e, G.ball(.026, 8, 7), black, [-.008 * s, 0, .038], [0, 0, 0], [1, 1.1, .5]); add(e, G.ball(.01, 6, 5), M(0xffffff, { e: 1 }), [.012, .018, .05]);
    add(hd, G.box(.135, .042, .08, .35), gB2, [.1 * s, .5, .262], [.15, .72 * s, .42 * s]); // zornige Braue
    add(hd, G.box(.012, .05, .15, .2), brassD, [.112 * s, .36, .33], [0, .28 * s, 0]);
  }
  // Schnabel mit Messingbeschlag
  add(hd, G.warp(new THREE.CylinderGeometry(.03, .1, .36, 14, 8), v => { const u = v.y / .36 + .5; v.z += u * u * .07; v.x *= .82 * (1 - u * .3); }), beakY, [0, .385, .44], [H, 0, 0]);
  add(hd, G.tube([[0, .35, .54], [0, .335, .625], [0, .27, .66], [0, .2, .64]], u => .05 * (1 - u * .8), 8, 8), brass);
  for (const [z, R] of [[.31, .108], [.43, .087]]) add(hd, G.ring(R, .017, 18, 6), brass, [0, .385 - (z - .31) * .1, z], [0, 0, 0], [.84, 1, 1]);
  add(hd, G.box(.035, .025, .3, .3), brass, [0, .447, .45], [.27, 0, 0]); for (let i = 0; i < 4; i++) add(hd, G.ball(.015, 6, 5), brassD, [0, .483 - i * .019, .36 + i * .07]);
  add(hd, G.tube([[0, .488, .33], [0, .55, .3], [0, .585, .22]], u => .02 * (1 - u * .6), 6, 6), brass);
  const jw = joint(h, 'jaw', 0, .33, .27); add(jw, G.tube([[0, 0, 0], [0, -.022, .14], [0, -.02, .31]], u => .062 * (1 - u * .72), 8, 10), beakY); add(jw, G.ball(.03, 8, 6), red, [0, -.05, .2], [0, 0, 0], [1.2, .7, 1.4]); add(jw, G.ring(.057, .012, 14, 5), brass, [0, -.012, .08]); add(jw, G.box(.03, .012, .2, .3), redD, [0, .028, .1]);
  // Rotes Halstuch
  { const g = grp(h, [0, .05, .0], [.35, 0, 0]); add(g, G.ring(.25, .045, 24, 8), red, [0, 0, 0], [H, 0, 0], [1, 1, 1.15]); add(g, G.ring(.246, .024, 24, 6), redD, [0, .045, 0], [H, .08, 0]); add(g, G.ball(.05, 10, 7), red, [.17, 0, -.18]); for (const [x, q] of [[.17, .5], [.24, .15]]) add(g, G.warp(new THREE.BoxGeometry(.1, .34, .014, 4, 8, 1), v => { v.z += sin(v.y * 16) * .025; v.x *= 1.1 - v.y; }), red, [x + .02, .03, -.34], [-H - .1, 0, -q]); }
  // Lampe an der Brust
  const lp = joint(b, 'lamp', 0, -.2, .47);
  add(lp, G.ring(.035, .01, 12, 5), brassD, [0, .0, 0]); add(lp, G.lathe([[.025, -.03], [.09, -.075], [.085, -.09], [0, -.09]].reverse(), 12), brass); add(lp, G.lathe([[0, -.27], [.06, -.265], [.09, -.245], [.09, -.225], [.0, -.22]], 12), brass);
  add(lp, G.ball(.066, 12, 9), glow, [0, -.158, 0], [0, 0, 0], [1, 1.1, 1]); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; add(lp, G.tube([[sin(a) * .08, -.085, cos(a) * .08], [sin(a) * .1, -.157, cos(a) * .1], [sin(a) * .08, -.23, cos(a) * .08]], .009, 6, 4), brassD); }
  // Flügel und Beine
  for (const [n, s] of [['R', -1], ['L', 1]]) {
    const w = joint(b, 'wing' + n, .22 * s, .2, .1); w.scale.setScalar(.84); innerWing(grp(w, [0, 0, 0], [0, 0, 0], s)); const o = joint(w, 'tip' + n, .5 * s, 0, 0); outerWing(grp(o, [0, 0, 0], [0, 0, 0], s));
    const l = joint(b, 'leg' + n, .13 * s, -.26, -.1); add(l, G.lathe([[0, -.16], [.05, -.13], [.09, -.03], [.1, .06], [0, .1]], 12), gW); add(l, G.tube([[0, -.1, 0], [0, -.24, -.02], [0, -.36, .01]], .028, 8, 7), legC);
    add(l, G.ball(.037, 8, 6), legC, [0, -.24, -.02]); add(l, G.cyl(.042, .042, .06, 10), leather, [0, -.3, -.005]); add(l, G.ring(.042, .01, 12, 5), brass, [0, -.3, -.005], [H, 0, 0]);
    for (const a of [-.5, 0, .5]) { add(l, G.tube([[0, -.36, .01], [sin(a) * .1, -.375, .02 + cos(a) * .1], [sin(a) * .19, -.41, .02 + cos(a) * .18]], u => .024 * (1 - u * .4), 6, 6), legC); add(l, G.cone(.018, .055, 6), brass, [sin(a) * .2, -.425, .02 + cos(a) * .2], [2.1, a, 0]); }
    add(l, G.plate([[0, 0], [-.09, .165], [-.045, .15], [0, .185], [.045, .15], [.09, .165]], .008, .003), M(0xc06a3a, { r: .6 }), [0, -.366, .02], [H + .17, 0, 0]); add(l, G.tube([[0, -.36, .0], [0, -.38, -.06]], u => .02 * (1 - u * .6), 3, 5), legC);
  }
  return bake(r);
}
const A2 = { t: [0, .24, .4, .52, .7, 1], w: [0, .75, -1.15, -.75, .15, 0], fo: [0, .25, -.35, -.2, .1, 0], yw: [0, -.35, .75, .5, 0, 0], bx: [0, -.38, .4, .25, .05, 0], y: [0, .1, .06, .02, .0, 0], z: [0, -.14, .06, .02, 0, 0], h: [0, .3, -.35, -.2, 0, 0], jw: [0, .15, .6, .5, .1, 0] },
  S2 = { t: [0, .2, .34, .5, .62, .8, 1], w: [0, .85, .5, -.05, .95, .5, 0], fo: [0, .2, -.7, -1.25, .15, .2, 0], sw: [0, 0, .5, 1.0, 0, 0, 0], bx: [0, -.45, .55, 1.0, -.55, -.2, 0], y: [0, .34, .28, -.3, -.12, .08, 0], z: [0, -.28, -.1, .38, .22, .05, 0], h: [0, .35, -.45, -.85, .3, .1, 0], jw: [0, .1, .2, .55, .6, .1, 0], lg: [0, .5, .2, -1.1, -.9, -.2, 0] };
function animMoewe(f, s) {
  const j = f.j, t = s.t, m = s.move, a = s.attack, p = s.special, d = s.death < 0 ? 0 : s.death, act = a >= 0 || p >= 0, live = 1 - sst(0, .3, d), hu = s.hurt;
  const ph = t * 8.2 + sin(t * .9) * .6, amp = act ? 0 : 1, fl = sin(ph), fl2 = sin(ph - .95), q = sst(.1, .55, d), A = A2, S = S2;
  j.rig.position.set(sin(t * .7) * .03 * live, (1.1 - fl * .045 * amp * live + sin(t * 1.3) * .035 * live + kf(A.t, A.y, a) + kf(S.t, S.y, p) - hu * .1) * (1 - q * q) + .33 * q * q, kf(A.t, A.z, a) + kf(S.t, S.z, p) - hu * .12);
  rot(j.rig, 0, sin(d * 5) * .5 * (d > 0 ? 1 : 0), sin(t * .7) * .05 * live + hu * .25);
  const bx = -.52 + m * .34 + fl * .035 * amp * live + kf(A.t, A.bx, a) + kf(S.t, S.bx, p) - hu * .3; rot(j.body, bx * (1 - q) + .05 * q, 0, q * .22);
  rot(j.head, .42 - m * .3 - fl * .05 * amp + sin(t * 1.1) * .05 + kf(A.t, A.h, a) + kf(S.t, S.h, p) + hu * .4 + q * .55, sin(t * .8) * .28 * (act ? 0 : 1) * live + q * .5, sin(t * .8 + 1) * .07 * live - q * .3);
  j.jaw.rotation.x = .06 + max(0, sin(t * .8 - 1)) ** 8 * .3 * live + kf(A.t, A.jw, a) + kf(S.t, S.jw, p) + hu * .5 + q * .3;
  const w = (.24 + fl * .62 * amp) * live + kf(A.t, A.w, a) + kf(S.t, S.w, p) + (act ? .12 : 0), fo = (-.14 + fl2 * .48 * amp) * live + kf(A.t, A.fo, a) + kf(S.t, S.fo, p) * .35, yw = (.12 + cos(ph) * .16 * amp - m * .08) * live + kf(A.t, A.yw, a), sw = kf(S.t, S.sw, p), tw = cos(ph) * .28 * amp * live - kf(A.t, A.yw, a) * .5;
  const wd = w * (1 - q) - q * .22, fd = fo * (1 - q) + q * .16;
  rot(j.wingL, tw - bx * .55 * (1 - q), -yw + sw * .75, wd + q * .02); rot(j.wingR, tw - bx * .55 * (1 - q), yw - sw * .75, -wd - q * .45); rot(j.tipL, 0, sw * .9 + q * .3, fd); rot(j.tipR, 0, -sw * .9 - q * .15, -fd + q * .1);
  rot(j.tail, -.12 + m * .1 - fl * .1 * amp * live - kf(A.t, A.bx, a) * .7 - kf(S.t, S.bx, p) * .35 + q * .1, 0, sin(t * 1.4) * .12 * live);
  const lg = .5 + m * .75 + kf(S.t, S.lg, p) + kf(A.t, A.bx, a) * -.6; rot(j.legL, lg + sin(t * 2.1) * .1 * live + q * 1.3, 0, .1 + q * .3); rot(j.legR, lg + sin(t * 2.1 + 1) * .1 * live + q * 1.35, 0, -.1 - q * .2);
  rot(j.lamp, -bx * (1 - q) + sin(t * 3.1) * .12 * live - m * .15 + kf(S.t, S.bx, p) * -.2 + q * 1.2, 0, sin(t * 2.3) * .14 * live);
}

// ======================================================================= UHRWERK-KREBS
const enamel = M(0xa32a20, { m: .3, r: .36, c2: 0xe04c34 }), hull = M(0x9a6c2c, { m: .7, r: .4, c2: 0xe0b158 });
const gearGeo = (R, n, th) => { const p = [], st = PI * 2 / n; for (let i = 0; i < n; i++) for (const [o, q] of [[-.3, .82], [-.16, 1], [.16, 1], [.3, .82]]) p.push(new THREE.Vector2(cos((i + o) * st) * R * q, sin((i + o) * st) * R * q)); const s = new THREE.Shape(p), h = new THREE.Path(); h.absarc(0, 0, R * .62, 0, PI * 2, true); s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 7 }); g.translate(0, 0, -th / 2); return g; };
function crabLeg(g) { // zeigt nach +X, Fuß bei (.36,-.6)
  add(g, G.ball(.085, 12, 8), brassD); add(g, G.cyl(.05, .05, .2, 10), brass, [0, 0, 0], [H, 0, 0]); for (const z of [-.1, .1]) add(g, G.ball(.028, 6, 5), iron, [0, 0, z]);
  add(g, G.warp(G.box(.36, .13, .13, .3), v => { const u = v.x / .36 + .5; v.y *= 1.1 - .35 * u; v.z *= 1.1 - .3 * u; v.y += sin(u * PI) * .03; }), enamel, [.15, .09, 0], [0, 0, .6]);
  add(g, G.tube([[.02, .1, 0], [.14, .2, 0], [.28, .25, 0]], .018, 8, 5), brass); add(g, G.tube([[.04, -.03, .05], [.27, .13, .045]], .016, 4, 6), iron); add(g, G.tube([[.04, -.03, -.05], [.27, .13, -.045]], .016, 4, 6), iron);
  add(g, G.cyl(.078, .078, .13, 14), brass, [.285, .185, 0], [H, 0, 0]); for (const z of [-.072, .072]) { add(g, G.cyl(.05, .05, .02, 10), brassD, [.285, .185, z], [H, 0, 0]); add(g, G.ball(.02, 6, 5), iron, [.285, .185, z * 1.15]); }
  add(g, G.lathe([[0, -.62], [.018, -.6], [.045, -.44], [.075, -.18], [.07, -.03], [0, 0]], 10), hull, [.29, .17, 0], [0, 0, .11], [1, 1.24, .85]); add(g, G.lathe([[.062, -.3], [.07, -.29], [.074, -.24], [.066, -.23]], 10), enamel, [.29, .16, 0], [0, 0, .11], [1.05, 1.1, .9]);
  add(g, G.cone(.036, .17, 8), iron, [.372, -.535, 0], [PI, 0, 0]); add(g, G.ring(.04, .013, 12, 5), brass, [.362, -.44, 0], [H, 0, 0]);
}
const LEGS = [['1L', 1, .34, -.55], ['2L', 1, .02, 0], ['3L', 1, -.3, .5], ['1R', -1, .34, .55], ['2R', -1, .02, 0], ['3R', -1, -.3, -.5]].map(([n, s, z, y], i) => ({ n: 'leg' + n, s, z, y, ph: ((i % 3) + (s > 0 ? 0 : 1)) % 2 * PI + i * .15 }));
function buildKrebs() {
  const r = new THREE.Group(), rig = joint(r, 'rig'), b = joint(rig, 'body', 0, .62, 0), Z = grp(b); Z.scale.z = .84;
  // Rumpf: eiserner Bauch, Messingpanzer mit Emailfeldern
  add(Z, G.lathe([[0, -.27], [.26, -.26], [.46, -.17], [.58, -.04], [.6, .0]], 28), iron); hoop(Z, brass, .605, .045, .0, 1, 36, 8); rivets(Z, brassD, 26, .645, .005, .02);
  const dome = [[.6, .02], [.585, .1], [.52, .2], [.4, .285], [.24, .335], [0, .35]]; add(Z, G.lathe(dome, 32), hull);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .42, w = .17; add(Z, new THREE.LatheGeometry([[.605, .045], [.597, .1], [.533, .207], [.41, .295], [.33, .322]].map(p => new THREE.Vector2(...p)), 4, a - w, w * 2), i % 2 ? white : enamel); if (i < 6) add(Z, G.tube([[.605, .04], [.6, .11], [.535, .215], [.41, .303], [.3, .335]].map(p => [sin(a + .21) * p[0], p[1], cos(a + .21) * p[0]]), .014, 8, 5), brass); }
  for (let i = 0; i < 8; i++) { const a = 1.72 + i * .405; add(Z, G.cone(.05, .13, 7), brass, [sin(a) * .6, .1, cos(a) * .6], [cos(a) * 1.15, 0, -sin(a) * 1.15]); }
  hoop(Z, brassD, .3, .025, .33, 1, 24);
  // Gesicht: glühender Rost als Maul, Kieferplatten
  { const g = grp(b, [0, -.03, .52], [-.05, 0, 0]); add(g, G.box(.36, .17, .1, .3), brassD, [0, -.01, -.02]); add(g, G.box(.29, .105, .06, .2), glowSoft, [0, -.01, .015]); for (let i = 0; i < 6; i++) add(g, G.box(.02, .13, .03, .3), ironD, [-.125 + i * .05, -.01, .042]); add(g, G.box(.4, .035, .13, .3), brass, [0, .085, 0]); for (const s of [-1, 1]) { add(g, G.tube([[.2 * s, .03, .02], [.23 * s, -.09, .08], [.13 * s, -.17, .13], [.04 * s, -.15, .15]], u => .042 * (1 - u * .65), 9, 7), brass); add(g, G.ball(.045, 10, 7), brassD, [.2 * s, .04, .02]); } }
  // Kessel mit Schornstein
  const k = grp(b, [0, .3, -.26]);
  add(k, G.lathe([[.27, -.06], [.27, .3], [.25, .38], [.17, .45], [.06, .485], [0, .49]], 22), enamel); for (const y of [0, .15, .3]) { hoop(k, brass, .273, .02, y, 1, 24); } rivets(k, brass, 14, .277, .075, .016); rivets(k, brass, 14, .277, .225, .016);
  add(k, G.lathe([[.08, .46], [.09, .5], [.05, .53], [.05, .57], [.03, .6], [0, .6]], 12), brass, [.0, 0, -.02]); add(k, G.tube([[0, .57, -.02], [.09, .59, -.02], [.12, .56, -.02]], .016, 6, 5), red);
  { const g = grp(k, [0, .16, .262]); add(g, G.cyl(.125, .13, .05, 18), brassD, [0, 0, 0], [H, 0, 0]); add(g, G.ring(.115, .024, 20, 7), brass, [0, 0, .03]); add(g, G.ball(.1, 14, 8), glow, [0, 0, .015], [0, 0, 0], [1, 1, .35]); for (const a of [0, H, H / 2, -H / 2]) add(g, G.box(.21, .018, .018), ironD, [0, 0, .05], [0, 0, a]); }
  const c = grp(k, [.17, .3, -.13], [-.13, 0, -.1]); add(c, G.lathe([[.085, 0], [.085, .07], [.068, .1], [.063, .42], [.09, .47], [.115, .53], [.115, .56], [.085, .56], [.07, .48], [0, .46]], 14), iron); hoop(c, brass, .115, .018, .55, 1, 18); hoop(c, brass, .07, .016, .2, 1, 14); add(c, G.lathe([[.0665, .27], [.069, .28], [.067, .36], [.066, .37]], 14), red); add(c, G.cyl(.075, .075, .01, 12), glowSoft, [0, .49, 0]);
  add(k, G.tube([[-.24, .1, .05], [-.34, .2, .08], [-.33, .36, .0], [-.2, .42, -.02], [-.1, .42, -.02]], .032, 14, 7), copper); add(k, G.ring(.04, .012, 12, 5), brass, [-.33, .3, .03], [H, 0, 0]);
  { const g = grp(k, [-.19, .33, .19], [-.5, -.75, 0]); add(g, G.cyl(.06, .065, .04, 14), brass, [0, 0, 0], [H, 0, 0]); add(g, G.cyl(.05, .05, .01, 12), M(0xfff0c8, { e: .8 }), [0, 0, .022], [H, 0, 0]); add(g, G.box(.01, .045, .01), red, [.008, .01, .03], [0, 0, -.6]); }
  // Brennstoffschlauch zur Düse, Minenschacht hinten
  add(b, G.tube([[-.22, .32, -.2], [-.4, .42, .0], [-.5, .36, .22], [-.46, .16, .36]], u => .036 + .005 * sin(u * 110), 34, 7), ironD);
  { const g = grp(b, [0, .06, -.54]); add(g, G.box(.34, .06, .3, .25), iron, [0, -.13, -.02], [.18, 0, 0]); for (const s of [-1, 1]) { add(g, G.box(.045, .26, .3, .3), brass, [.17 * s, -.02, 0]); add(g, G.ball(.03, 8, 6), iron, [.195 * s, .05, -.1]); add(g, G.ball(.03, 8, 6), iron, [.195 * s, -.08, -.1]); } add(g, G.box(.4, .045, .1, .3), brassD, [0, .115, .06]); }
  // Zahnräder: eine Achse, beidseits des Kessels
  const gr = joint(b, 'gear', 0, .24, -.06);
  for (const s of [-1, 1]) { const g = grp(gr, [.39 * s, 0, 0], [0, H, 0]); add(g, gearGeo(.3, 14, .05), brass); for (let i = 0; i < 3; i++) add(g, G.box(.44, .045, .035, .25), brassD, [0, 0, 0], [0, 0, i * PI / 3]); add(g, gearGeo(.15, 9, .045), copper, [0, 0, .055 * s]); add(g, G.cyl(.06, .07, .18, 12), iron, [0, 0, 0], [H, 0, 0]); add(g, G.ball(.05, 10, 7), brass, [0, 0, .1 * s]); }
  add(gr, G.cyl(.035, .035, .8, 10), iron, [0, 0, 0], [0, 0, H]);
  // Augenlaternen
  const ey = joint(b, 'eyes', 0, .2, .36);
  for (const s of [-1, 1]) { add(ey, G.tube([[.13 * s, -.06, 0], [.15 * s, .1, .03], [.17 * s, .2, .05]], u => .035 + .006 * sin(u * 50), 18, 7), brassD); const g = grp(ey, [.175 * s, .29, .06], [0, .15 * s, 0]); add(g, G.ball(.105, 14, 10), brass, [0, 0, -.02], [0, 0, 0], [1, 1, .9]); add(g, G.ring(.088, .024, 18, 7), brassD, [0, 0, .045]); add(g, G.ball(.084, 14, 9), glow, [0, 0, .035], [0, 0, 0], [1, 1, .55]); add(g, G.ball(.032, 8, 7), black, [-.012 * s, -.005, .078], [0, 0, 0], [1, 1.35, .4]); add(g, G.dome(.12, 14, 5, 1.12), enamel, [0, .012, -.012], [.14, 0, .5 * s]); add(g, G.ball(.022, 6, 5), brass, [0, .125, 0]); }
  // Große Schere (+X)
  const cl = joint(b, 'claw', .45, .06, .32); cl.scale.setScalar(.84);
  add(cl, G.ball(.12, 14, 9), brassD); add(cl, G.warp(G.box(.17, .19, .34, .3), v => { v.y += (v.z + .17) * .3; }), hull, [.08, .02, .15], [0, .35, 0]); add(cl, G.tube([[.0, .11, .02], [.12, .19, .16], [.17, .2, .28]], .024, 8, 6), iron);
  const cp = grp(cl, [.16, .1, .36], [0, -.28, 0]); add(cp, G.cyl(.11, .11, .24, 16), brass, [0, 0, -.02], [0, 0, H]); for (const s of [-1, 1]) add(cp, G.ball(.05, 8, 6), iron, [.12 * s, 0, -.02]);
  add(cp, G.warp(G.ball(1, 20, 14), v => { const u = v.z; v.x *= .175 * (1 - .15 * u); v.y *= .2 - .05 * u; v.z *= .25; }), enamel, [0, .0, .2]);
  add(cp, G.tube([[0, -.03, .3], [0, -.09, .45], [0, -.06, .62], [0, .02, .72]], u => .115 * (1 - u * .85), 14, 10), enamel, [0, 0, 0], [0, 0, 0], [1.2, 1, 1]); add(cp, G.tube([[0, -.135, .22], [0, -.185, .4], [0, -.165, .52]], .02, 10, 5), brass);
  add(cp, G.ring(.175, .026, 22, 7), brass, [0, -.0, .16], [0, 0, 0], [1, 1.12, 1]); add(cp, G.cone(.04, .15, 8), iron, [0, .035, .745], [.8, 0, 0]); for (let i = 0; i < 4; i++) add(cp, G.cone(.03, .07, 6), shell, [0, .018 - i * .004, .4 + i * .075]);
  { const g = grp(cp, [0, 0, .16]); for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; add(g, G.ball(.018, 6, 5), brassD, [sin(a) * .2, cos(a) * .222, 0]); } } barnacle(cp, .15, .07, .26, .04, 0, -1.2); barnacle(cp, .165, .0, .3, .028, 0, -1.4);
  const jw = joint(cl, 'jaw', .1, .22, .56); { const g = grp(jw, [0, 0, 0], [0, -.28, 0]); add(g, G.cyl(.075, .075, .25, 14), brass, [0, 0, 0], [0, 0, H]); add(g, G.tube([[0, 0, -.05], [0, .1, .1], [0, .11, .28], [0, .0, .42], [0, -.1, .45]], u => .09 * (1 - u * .82) + .025 * sin(PI * u), 16, 10), enamel, [0, 0, 0], [0, 0, 0], [1.15, 1, 1]); add(g, G.tube([[0, .06, -.05], [0, .205, .1], [0, .2, .26], [0, .1, .4]], .02, 10, 5), brass); add(g, G.cone(.032, .13, 8), iron, [0, -.13, .45], [PI - .1, 0, 0]); for (let i = 0; i < 3; i++) add(g, G.cone(.028, .07, 6), shell, [0, .01 - i * .012, .15 + i * .08], [PI, 0, 0]); }
  // Flammendüse (-X)
  const nz = joint(b, 'nozzle', -.47, .08, .34); nz.scale.setScalar(.9);
  add(nz, G.ball(.12, 14, 9), brassD); add(nz, G.tube([[0, 0, 0], [-.06, .04, .14], [-.05, .05, .26]], .08, 8, 10), hull); const n = grp(nz, [-.05, .05, .28]);
  add(n, G.lathe([[.0, -.06], [.11, -.05], [.125, 0], [.125, .1], [.09, .15], [.075, .17], [.07, .34], [.09, .37], [.13, .5], [.145, .52], [.145, .545], [.115, .545], [.07, .4], [0, .38]], 20), brass, [0, 0, 0], [H, 0, 0]);
  { const g = grp(n, [0, 0, 0], [H, 0, 0]); hoop(g, enamel, .127, .02, .02, 1, 20); hoop(g, enamel, .127, .02, .085, 1, 20); for (let i = 0; i < 4; i++) hoop(g, copper, .08, .017, .2 + i * .042, 1, 16); hoop(g, brassD, .145, .02, .53, 1, 22); rivets(g, iron, 8, .15, .53, .015); add(g, G.cyl(.07, .07, .01, 14), glow, [0, .4, 0]); }
  add(n, G.lathe([[0, -.1], [.05, -.09], [.06, -.05], [.06, .1], [.045, .14], [0, .16]], 12), red, [0, .17, .06], [H, 0, 0]); add(n, G.box(.04, .07, .03, .3), brassD, [0, .115, .02]); add(n, G.box(.04, .07, .03, .3), brassD, [0, .115, .12]); add(n, G.tube([[0, .17, .2], [0, .19, .3], [.02, .16, .42], [.02, .13, .5]], .014, 10, 5), copper);
  const fl = joint(nz, 'flame', -.05, .05, .72), fo = M(0xff4a08, { e: .5, o: .6 }), fm = M(0xff6a0c, { e: .55 });
  add(fl, G.lathe([[0, 0], [.055, .02], [.095, .1], [.075, .19], [.03, .27], [0, .32]], 12), fo, [0, 0, 0], [H, 0, 0]);
  for (let i = 0; i < 4; i++) { const q = i * H + .4; add(fl, G.tube([[0, 0, .02], [cos(q) * .055, sin(q) * .055, .09], [cos(q + .5) * .075, sin(q + .5) * .075, .17], [cos(q + 1.1) * .05, sin(q + 1.1) * .05, .25 + (i % 2) * .05]], u => .034 * (1 - u * .95) + .012 * sin(PI * u), 11, 7), fm); }
  add(fl, G.lathe([[0, 0], [.04, .03], [.045, .08], [.02, .16], [0, .21]], 9), M(0xffc848, { e: 1 }), [0, 0, 0], [H, 0, 0]);
  // Dampfmine
  const mi = joint(b, 'mine', 0, .06, -.58); add(mi, G.ball(.125, 16, 11), iron); add(mi, G.ring(.127, .018, 20, 6), brass, [0, 0, 0], [H, 0, 0]); add(mi, G.lathe([[.05, .1], [.055, .135], [.0, .145]], 10), red); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; add(mi, G.cyl(.016, .024, .06, 7), brass, [sin(a) * .115, .075, cos(a) * .115], [cos(a) * .95, 0, -sin(a) * .95]); add(mi, G.ball(.016, 6, 5), glowSoft, [sin(a) * .14, .095, cos(a) * .14]); }
  for (const L of LEGS) { const l = joint(rig, L.n, .5 * L.s, .6, L.z * .95); crabLeg(grp(l, [0, 0, 0], [0, L.y * .9, 0], L.s)); }
  return bake(r);
}
const A3 = { t: [0, .24, .4, .5, .75, 1], bx: [0, .1, -.14, -.1, -.06, 0], z: [0, -.1, -.02, -.1, -.06, 0], y: [0, -.12, .04, .03, .02, 0], by: [0, -.22, .14, .05, -.12, 0], nx: [0, -.45, .1, .04, .05, 0], nz: [0, -.16, .12, .06, .04, 0], cx: [0, -.2, -.5, -.45, -.25, 0], fl: [0, -.35, 4.0, 3.6, 2.4, 0], ey: [0, .25, -.3, -.2, -.1, 0] },
  S3 = { t: [0, .2, .4, .5, .62, .8, 1], bx: [0, -.12, .19, .24, .1, -.05, 0], y: [0, -.17, .1, .13, .02, -.03, 0], z: [0, -.08, .05, .12, .08, 0, 0], cx: [0, .15, -.35, -.5, -.2, 0, 0], ey: [0, .4, -.25, -.35, .2, 0, 0], mz: [0, .03, -.05, -.42, -.42, 0, 0], my: [0, -.03, .05, -.3, -.3, -.2, 0], ms: [0, 0, 0, 0, -1, -.9, 0] };
function animKrebs(f, s) {
  const j = f.j, t = s.t, m = s.move, a = s.attack, p = s.special, d = s.death < 0 ? 0 : s.death, live = 1 - sst(.1, .4, d), hu = s.hurt, act = a >= 0 || p >= 0 ? 1 : 0, A = A3, S = S3;
  const chug = sin(t * 9) * .007 * live, br = sin(t * 2.1) * live, w = t * 10, q = sst(.15, .5, d), sh = (a > .36 && a < .8 ? sin(t * 90) * .012 : 0) + (p > .2 && p < .5 ? sin(t * 80) * .012 : 0) + (d > 0 && d < .3 ? sin(d * 190) * .025 : 0);
  const by = .62 + chug + br * .018 + abs(sin(w)) * .03 * m + kf(A.t, A.y, a) + kf(S.t, S.y, p) - hu * .09;
  j.body.position.set(sh, by * (1 - q) + .29 * q, kf(A.t, A.z, a) + kf(S.t, S.z, p) - hu * .12);
  rot(j.body, br * .012 + kf(A.t, A.bx, a) + kf(S.t, S.bx, p) - hu * .2 + q * .1, kf(A.t, A.by, a) + sin(w * .5) * .05 * m, sin(w) * .05 * m + hu * .14 - q * .16 + sin(t * 1.3) * .012 * live);
  j.gear.rotation.x = t * (1.6 + m * 0) + (a >= 0 ? sst(0, .6, a) * PI * 2 / 14 * 9 : 0) + (p >= 0 ? sst(0, .7, p) * -PI * 2 / 14 * 9 : 0) + (d > 0 ? sst(0, .5, d) * 1.5 : 0) + sin(t * 6.4) * .05 * live;
  rot(j.eyes, sin(t * 1.9) * .05 + kf(A.t, A.ey, a) + kf(S.t, S.ey, p) - hu * .5 + q * .75, sin(t * .7) * .3 * (1 - act) * live, sin(t * 1.15) * .06 * live + q * .2);
  const snap = (1 - act) * live * max(0, sin(t * 1.25)) ** 14 * abs(sin(t * 11));
  rot(j.claw, -.2 + br * .05 - sin(w * .5) * .08 * m + kf(A.t, A.cx, a) + kf(S.t, S.cx, p) - hu * .3 + q * .32, .08 + sin(t * .9) * .06 * live, q * .1); j.jaw.rotation.x = -.16 - br * .06 - snap * .35 + kf(A.t, A.cx, a) * .8 + kf(S.t, S.cx, p) * .6 - hu * .4 + q * .1;
  rot(j.nozzle, -.06 - br * .04 + kf(A.t, A.nx, a) - hu * .3 + q * .5 + kf(S.t, S.cx, p) * .4, -.04 + sin(t * 1.1) * .07 * (1 - act) * live + (a > .36 ? sin((a - .36) * 9) * .14 * (1 - sst(.8, 1, a)) : 0), 0); j.nozzle.position.z = .34 + kf(A.t, A.nz, a);
  const k = max(.001, (.55 + sin(t * 23) * .1 + sin(t * 37) * .08 + kf(A.t, A.fl, a) * .55) * live), kk = .7 + min(1.5, k) * .4; j.flame.scale.set(kk * min(1, k * 2), kk * min(1, k * 2), k * (1 + sin(t * 51) * .1)); j.flame.rotation.z = t * 6;
  j.mine.position.set(0, .06 + kf(S.t, S.my, p), -.58 + kf(S.t, S.mz, p)); j.mine.scale.setScalar(max(.001, 1 + kf(S.t, S.ms, p))); j.mine.rotation.x = p >= 0 ? -sst(.4, .55, p) * 2 * (1 - sst(.6, .62, p)) : 0;
  const lift = by - .62;
  for (let i = 0; i < 6; i++) { const L = LEGS[i], l = j[L.n], c = w + L.ph, up = max(0, cos(c)) * m, tap = (1 - act) * (1 - m) * live * max(0, sin(t * .8 + i * 2.1)) ** 30;
    l.position.set(.5 * L.s + sh, (.6 + lift * .75) * (1 - q) + .33 * q, L.z * .95 + kf(A.t, A.z, a) * .7 + kf(S.t, S.z, p) * .7 - hu * .06);
    rot(l, 0, (sin(c) * -.34 * m + (d > 0 ? sin(i * 7) * .3 * q : 0)) * L.s * (L.s > 0 ? 1 : -1) * -1, L.s * (up * .32 + tap * .16 - lift * 1.1 + q * (.62 + sin(i * 3.7) * .16))); }
}

export const figures = {
  taucher: { height: 2.5, build: buildTaucher, animate: animTaucher },
  moewe: { height: 1.9, build: buildMoewe, animate: animMoewe },
  krebs: { height: 1.75, build: buildKrebs, animate: animKrebs },
};
