// Baukasten: gemeinsame Materialien, Geometrie-Helfer und das Zusammenfassen der Figurenteile.
import * as THREE from 'three';
export { THREE };

// Gemeinsame Licht-Uniforms: zwei gegenüberliegende Leuchtkegel, die um uC kreisen.
export const beam = {
  uPhi: { value: 0 },        // Drehwinkel des Kegels (atan2(z, x))
  uTh: { value: 0.5 },       // cos(2*(winkel-phi)) > uTh  => im Licht
  uBeam: { value: 1 },       // Stärke
  uC: { value: new THREE.Vector2(0, 0) },
  uTime: { value: 0 },
};
export const isLit = (x, z, phi = beam.uPhi.value, th = beam.uTh.value) => Math.cos(2 * (Math.atan2(z, x) - phi)) > th;

const PARS = `
uniform float uPhi,uTh,uBeam,uTime; uniform vec2 uC; varying vec3 vW; varying vec3 vP;
float beamLit(vec3 w){ vec2 d=w.xz-uC; float l=max(length(d),.001); float k=dot(d/l,vec2(cos(uPhi),sin(uPhi))); return smoothstep(uTh-.09,uTh+.09,2.*k*k-1.)*uBeam; }
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// Erweitert ein MeshStandardMaterial um Leuchtkegel, Randlicht und Pro-Vertex-Materialwerte (aP = Metall, Rauheit, Leuchten).
export function patch(mat, { vertexPBR = false, grain = 0.12, rim = 0.35 } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, beam, { uFlash: mat.userData.uFlash || { value: 0 } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vP; ${vertexPBR ? 'attribute vec3 aP;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          w_=instanceMatrix*w_;
          #endif
          vW=(modelMatrix*w_).xyz; vP=${vertexPBR ? 'aP' : 'vec3(0.)'}; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\nuniform float uFlash;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n float gr_=n3(vW*9.)*.6+n3(vW*31.)*.4; diffuseColor.rgb*=1.+(gr_-.5)*${(grain * 2).toFixed(3)};
        ${vertexPBR ? 'roughnessFactor=clamp(vP.y+(gr_-.5)*.25,.05,1.);' : ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n ${vertexPBR ? 'metalnessFactor=vP.x;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n ${vertexPBR ? 'totalEmissiveRadiance+=diffuseColor.rgb*vP.z*1.6;' : ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float L_=beamLit(vW); vec3 toL=normalize((viewMatrix*vec4(normalize(vec3(uC.x-vW.x,3.5,uC.y-vW.z)),0.)).xyz);
          float nl_=max(dot(normal,toL),0.)*.75+.35; vec3 bc_=diffuseColor.rgb*(1.-.55*metalnessFactor);
          reflectedLight.directDiffuse+=bc_*L_*vec3(1.,.74,.42)*nl_*.95;
          reflectedLight.directDiffuse+=bc_*(1.-L_)*vec3(.05,.17,.24)*.5;
          float fr_=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
          totalEmissiveRadiance+=fr_*${rim.toFixed(2)}*mix(vec3(.12,.5,.62),vec3(1.,.72,.4),L_);
          totalEmissiveRadiance+=vec3(1.,.9,.8)*uFlash; }`);
  };
  mat.customProgramCacheKey = () => `tl${vertexPBR}${grain}${rim}`;
  return mat;
}

// ---------- Materialbeschreibung für Figurenteile ----------
// c: Farbe, c2: zweite Farbe (Verlauf von unten nach oben im Teil), m: Metall 0..1, r: Rauheit 0..1, e: Eigenleuchten 0..3, o: Deckkraft (<1 = durchscheinend)
export const M = (c, o = {}) => ({ c, c2: o.c2 ?? null, m: o.m ?? 0, r: o.r ?? 0.7, e: o.e ?? 0, o: o.o ?? 1 });

// ---------- Geometrie-Helfer (alle geben BufferGeometry zurück) ----------
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
export const G = {
  box: (w, h, d, b = 0.12) => { // Quader mit gefasten Kanten; b = Anteil der kleinsten Kante
    const r = Math.min(w, h, d) * Math.min(b, 0.49), g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position;
    const f = (v, H) => { const s = Math.sign(v), a = Math.abs(v); return a < 1e-6 ? 0 : a > H - 1e-5 ? s * H : s * (H - r); };
    for (let i = 0; i < p.count; i++) {
      let x = f(p.getX(i), w / 2), y = f(p.getY(i), h / 2), z = f(p.getZ(i), d / 2);
      const ex = Math.abs(x) > w / 2 - 1e-5, ey = Math.abs(y) > h / 2 - 1e-5, ez = Math.abs(z) > d / 2 - 1e-5, n = ex + ey + ez;
      if (n > 1) { const k = n === 2 ? 0.293 : 0.423; if (ex) x -= Math.sign(x) * r * k; if (ey) y -= Math.sign(y) * r * k; if (ez) z -= Math.sign(z) * r * k; }
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  },
  ball: (r = 1, seg = 16, seg2 = 12) => new THREE.SphereGeometry(r, seg, seg2),
  dome: (r = 1, seg = 16, seg2 = 8, ang = Math.PI / 2) => new THREE.SphereGeometry(r, seg, seg2, 0, Math.PI * 2, 0, ang),
  cyl: (rt, rb, h, seg = 14, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open),
  cone: (r, h, seg = 12) => new THREE.ConeGeometry(r, h, seg),
  ring: (R, r, seg = 24, seg2 = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, seg2, seg, arc),
  gem: (r, d = 0) => new THREE.OctahedronGeometry(r, d),
  rock: (r, d = 1, amp = 0.25, seed = 1) => G.noise(new THREE.IcosahedronGeometry(r, d), amp * r, 1.7 / r, seed),
  // Drehkörper: pts = [[radius, y], ...] von unten nach oben
  lathe: (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1])), seg),
  // Schlauch durch 3D-Punkte; r = Zahl oder Funktion (0..1) => Radius (verjüngte Tentakel, Arme, Seile, Schwänze). Enden geschlossen.
  tube: (pts, r = 0.1, seg = 20, rad = 8, closed = false) => {
    const cv = new THREE.CatmullRomCurve3(pts.map(V), closed), fr = cv.computeFrenetFrames(seg, closed), pos = [], idx = [], P = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, R = typeof r === 'function' ? r(u) : r; cv.getPointAt(u, P);
      for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2, s = Math.sin(a) * R, c = -Math.cos(a) * R, N = fr.normals[i], B = fr.binormals[i]; pos.push(P.x + c * N.x + s * B.x, P.y + c * N.y + s * B.y, P.z + c * N.z + s * B.z); }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    if (!closed) for (const e of [0, seg]) { cv.getPointAt(e / seg, P); const c = pos.length / 3; pos.push(P.x, P.y, P.z); for (let j = 0; j < rad; j++) { const a = e * (rad + 1) + j; e ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  },
  // Flache Form (Flosse, Feder, Klinge, Umhang): pts = [[x,y],...], Dicke d, Fase b
  plate: (pts, d = 0.05, b = 0.015) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -d / 2); return g;
  },
  // Verformt jeden Punkt: fn(v: Vector3) ändert v direkt
  warp: (g, fn) => { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; },
  noise: (g, amp = 0.05, freq = 4, seed = 1) => G.warp(g, v => { const s = Math.sin(v.x * freq + seed * 1.7) * Math.cos(v.y * freq * 1.3 + seed) + Math.sin(v.z * freq * 0.9 + seed * 2.3) * 0.7 + Math.sin((v.x + v.y + v.z) * freq * 2.1 + seed) * 0.35; v.addScaledVector(v.clone().normalize(), s * amp * 0.6); }),
};

// ---------- Figurenaufbau ----------
// Gelenk = bewegliche Gruppe. Alles, was darin hängt (außer weiteren Gelenken), wird zu EINEM Netz verschmolzen.
export function joint(parent, name, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.name = name; g.userData.joint = true; g.position.set(x, y, z); parent.add(g); return g; }
// Teil hinzufügen: pos, rot (Radiant), scale (Zahl oder [x,y,z]) optional
export function add(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scl = 1) {
  const m = new THREE.Mesh(geo); m.userData.mat = mat; m.position.set(...pos); m.rotation.set(...rot);
  Array.isArray(scl) ? m.scale.set(...scl) : m.scale.setScalar(scl); parent.add(m); return m;
}
// Gleiches Teil links und rechts (x gespiegelt)
export function pair(parent, geo, mat, pos, rot = [0, 0, 0], scl = 1) {
  add(parent, geo, mat, pos, rot, scl); return add(parent, geo, mat, [-pos[0], pos[1], pos[2]], [rot[0], -rot[1], -rot[2]], scl);
}
const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color();
function mergeInto(list, inv) {
  let nV = 0, nI = 0; const gs = list.map(m => { const g = m.geometry; nV += g.attributes.position.count; nI += g.index ? g.index.count : g.attributes.position.count; return g; });
  const P = new Float32Array(nV * 3), N = new Float32Array(nV * 3), C = new Float32Array(nV * 4), A = new Float32Array(nV * 3), I = new Uint32Array(nI);
  let o = 0, k = 0; const v = new THREE.Vector3(), mx = new THREE.Matrix4(), nm = new THREE.Matrix3();
  list.forEach((m, q) => {
    const g = gs[q], p = g.attributes.position, n = g.attributes.normal, d = m.userData.mat; mx.multiplyMatrices(inv, m.matrixWorld); nm.getNormalMatrix(mx); const flip = mx.determinant() < 0;
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = Math.max(g.boundingBox.max.y - y0, 1e-4); cA.set(d.c); cB.set(d.c2 ?? d.c);
    for (let i = 0; i < p.count; i++) {
      const u = (p.getY(i) - y0) / yh; v.fromBufferAttribute(p, i).applyMatrix4(mx); P.set([v.x, v.y, v.z], (o + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (o + i) * 3);
      cT.lerpColors(cA, cB, u); const ao = d.e > 0 ? 1 : 0.8 + 0.2 * Math.min(1, u * 1.6) - Math.max(0, -v.y) * 0.18; C.set([cT.r * ao, cT.g * ao, cT.b * ao, d.o], (o + i) * 4); A.set([d.m, d.r, d.e], (o + i) * 3);
    }
    const ix = g.index, c = ix ? ix.count : p.count; for (let i = 0; i < c; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, e = ix ? ix.getX(i + 2) : i + 2; I[k++] = o + a; I[k++] = o + (flip ? e : b); I[k++] = o + (flip ? b : e); }
    o += p.count;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setAttribute('aP', new THREE.BufferAttribute(A, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export function figureMaterials() {
  const uFlash = { value: 0 }, mk = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.userData.uFlash = uFlash; return patch(m, { vertexPBR: true }); };
  return { uFlash, solid: mk({ side: THREE.DoubleSide }), glass: mk({ transparent: true, depthWrite: false, side: THREE.DoubleSide }) };
}
// Verschmilzt alle Teile je Gelenk. Gibt { root, j: {name: Gelenk}, uFlash, tris } zurück.
export function bake(root, mats = figureMaterials()) {
  root.updateMatrixWorld(true); const j = {}, joints = [root]; let tris = 0;
  root.traverse(o => { if (o.userData.joint) { j[o.name] = o; joints.push(o); } });
  const jobs = joints.map(J => { const s = [], t = [], rec = o => { for (const c of o.children) { if (c.userData.joint) continue; if (c.isMesh && c.userData.mat) (c.userData.mat.o < 1 ? t : s).push(c); rec(c); } }; rec(J); return [J, s, t]; });
  for (const [J, s, t] of jobs) {
    const inv = J.matrixWorld.clone().invert();
    const made = [[s, mats.solid], [t, mats.glass]].filter(a => a[0].length).map(([l, m]) => { const x = new THREE.Mesh(mergeInto(l, inv), m); x.castShadow = m === mats.solid; x.receiveShadow = true; tris += x.geometry.index.count / 3; return x; });
    for (const c of [...J.children]) if (!c.userData.joint) J.remove(c);
    made.forEach(x => J.add(x));
  }
  return { root, j, uFlash: mats.uFlash, tris };
}

// Umgebungslicht für Metallspiegelungen: Nachthimmel mit warmem Schein und kühlem Meer.
export function makeEnv(renderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.03,.10,.12),vec3(.13,.27,.34),smoothstep(-.3,.9,n.y));
    c+=vec3(2.6,1.7,.85)*pow(max(dot(n,normalize(vec3(-.6,.45,.5))),0.),14.); c+=vec3(.8,1.5,1.9)*pow(max(dot(n,normalize(vec3(.7,.6,-.3))),0.),10.); c+=vec3(.5,.35,.2)*smoothstep(.12,.0,abs(n.y-.05)); gl_FragColor=vec4(c,1.);}` });
  s.add(new THREE.Mesh(g, m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); g.dispose(); m.dispose(); return t;
}
export function standardLights(scene, size = 14) {
  scene.add(new THREE.HemisphereLight(0x9fd6e6, 0x14343a, 0.75));
  const d = new THREE.DirectionalLight(0xcfe9ff, 1.7); d.position.set(9, 18, 7); d.castShadow = true; d.shadow.mapSize.set(1024, 1024); const c = d.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 50; d.shadow.bias = -0.0008; d.shadow.normalBias = 0.03; scene.add(d); return d;
}
export const ease = { out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, bump: t => Math.sin(Math.PI * Math.min(1, Math.max(0, t))) };
