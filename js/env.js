// Umgebungen: Sechseck-Brett mit Leuchtturm im Nachtmeer und runde Kampfarena. Alles prozedural, keine echten Lichter.
import { THREE, G, M, joint, add, bake, patch, beam } from './kit.js';

const TAU = Math.PI * 2, S3 = Math.sqrt(3);
const rngOf = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Billige Grundkörper für Massenteile
const cbox = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rope = (pts, r = 0.025, seg = 8) => G.tube(pts, r, seg, 4);

// ---------- gemeinsame Texturen (einmal erzeugt, kachelbar) ----------
function lattice(rng, n) { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rng(); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const g = (p, q) => a[((p % n) + n) % n + (((q % n) + n) % n) * n]; return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy; }; }
function voronoi(rng, n) { const px = new Float32Array(n * n), py = new Float32Array(n * n); for (let i = 0; i < px.length; i++) { px[i] = rng(); py[i] = rng(); } return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = (((i + p) % n) + n) % n + (((j + q) % n) + n) % n * n, d = Math.hypot(i + p + px[k] - x, j + q + py[k] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b - a]; }; }
function dataTex(N, height, extra, amp) {
  const H = new Float32Array(N * N), E = new Float32Array(N * N), D = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = extra(x / N, y / N); E[x + y * N] = e; H[x + y * N] = height(x / N, y / N, e); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = x + y * N, dx = H[(x + 1) % N + y * N] - H[(x + N - 1) % N + y * N], dy = H[x + ((y + 1) % N) * N] - H[x + ((y + N - 1) % N) * N];
    D[i * 4] = clamp(H[i], 0, 1) * 255; D[i * 4 + 1] = clamp(E[i], 0, 1) * 255; D[i * 4 + 2] = clamp(0.5 - dx * amp, 0, 1) * 255; D[i * 4 + 3] = clamp(0.5 - dy * amp, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
let TEX = null;
function textures() { // R = Höhe/Ton, G = Rissabstand bzw. Schaumzellen, BA = Normale xz
  if (TEX) return TEX;
  const r = rngOf(77), n1 = lattice(r, 6), n2 = lattice(r, 17), n3 = lattice(r, 53), v1 = voronoi(r, 6), w1 = lattice(r, 9), w2 = lattice(r, 9);
  const stone = dataTex(512, (u, v, e) => 0.18 + 0.36 * n1(u, v) + 0.26 * n2(u, v) + 0.2 * n3(u, v) - 0.3 * (1 - Math.min(1, e * 7)), (u, v) => v1(u + (w1(u, v) - 0.5) * 0.12 + (n3(u, v) - 0.5) * 0.012, v + (w2(u, v) - 0.5) * 0.12)[1], 5);
  const waves = []; for (let i = 0; i < 22; i++) { const f = 1 + Math.floor(r() * 3) + Math.floor(i / 3), a = r() * TAU; waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * TAU, 1 / (1 + f * 0.8)]); }
  const v2 = voronoi(r, 9), sum = waves.reduce((s, w) => s + w[3], 0);
  const water = dataTex(256, (u, v) => { let h = 0; for (const w of waves) h += Math.exp(Math.sin((u * w[0] + v * w[1]) * TAU + w[2]) - 1) * w[3]; return h / sum * 1.5 - 0.15; }, (u, v) => 1 - Math.min(1, v2(u + (w1(u, v) - 0.5) * 0.1, v + (w2(u, v) - 0.5) * 0.1)[1] * 1.9), 7);
  return TEX = { stone, water };
}
const U_BEAM = () => ({ uPhi: beam.uPhi, uTh: beam.uTh, uBeam: beam.uBeam, uC: beam.uC, uTime: beam.uTime });
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Stein-Shader auf Basis von patch(): code setzt diffuseColor, bump (vec2), glow (vec3), st_ (0..1 Lichtanteil fürs warme Licht)
function stoneMaterial(key, { uniforms = {}, vPars = '', vMain = '', fPars = '', fMain, lit, rough = 0.82 }) {
  const m = patch(new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0 }), { grain: 0.05, rim: 0.12 }), base = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    base(s); Object.assign(s.uniforms, uniforms, { tStone: { value: textures().stone }, tWater: { value: textures().water } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vPars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vMain}`);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform sampler2D tStone,tWater; ${fPars}\nvoid main() { vec2 bump=vec2(0.); vec3 glow=vec3(0.); float st_=0.;`)
      .replace('#include <color_fragment>', fMain)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(bump.x,0.,bump.y,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=glow;')
      .replace('float L_=beamLit(vW);', `float L_=${lit};`);
  };
  m.customProgramCacheKey = () => 'tlenv_' + key; return m;
}

// ---------- Spielfeldplatten ----------
function hexSlab() { // Außenmaß 0.965, Fase, umlaufende Rille; Ecke zeigt nach +Z
  const sub = 2, loops = [[0.0, 0], [0.74, 0], [0.765, -0.022], [0.79, -0.022], [0.812, 0.004], [0.915, 0.0], [0.968, -0.055], [0.94, -0.52]], P = [], n = 6 * sub, pos = [];
  loops.forEach(([r, y], q) => { const L = []; for (let i = 0; i < n; i++) { const c = Math.floor(i / sub), f = (i % sub) / sub, a = c * Math.PI / 3, b = a + Math.PI / 3; let x = (Math.sin(a) * (1 - f) + Math.sin(b) * f) * r, z = (Math.cos(a) * (1 - f) + Math.cos(b) * f) * r; let yy = y; if (q >= 5) { const w = Math.sin(i * 12.9 + q) * 0.5 + 0.5, k = i % sub ? 1 - w * 0.022 : 1 - 0.035 - w * 0.02; x *= k; z *= k; if (q === 6) yy -= w * 0.03; } L.push([x, yy, z]); } P.push(L); });
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let q = 0; q < loops.length - 1; q++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[q][i], b = P[q][j], c = P[q + 1][i], d = P[q + 1][j]; if (q === 0) tri(a, c, d); else { tri(a, c, d); tri(a, d, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const HEXD = 'float hexd(vec2 p){p=abs(p);return max(p.x,p.x*.5+p.y*.8660254)/.8660254;}\n';
// Farbwelt der drei Lichtzustände, auch vom Arenaboden genutzt
const LIGHTCOL = `
vec3 tileCol(float l,vec4 tx,vec2 p,float r01,out vec3 gl){ float wl=max(l,0.),wd=max(-l,0.),w0=1.-wl-wd; float crack=smoothstep(.015,.11,tx.g);
  float tone=.62+.76*tx.r;
  vec3 c=(w0*vec3(.100,.160,.140)+wl*vec3(.46,.255,.085)+wd*vec3(.040,.020,.120))*tone*mix(mix(.38,.60,wl),1.,crack);
  float vein=(1.-smoothstep(.0,.085,tx.g)); float wave=.55+.45*sin(uTime*1.1+p.x*1.3+p.y*1.7);
  gl=wl*vec3(.20,.085,.012)*(1.05-.75*r01)*tone+wd*(vec3(.010,.004,.034)*tone+vein*vein*vec3(.02,.55,.55)*wave*smoothstep(.25,.50,texture2D(tStone,p*.11+.37).r)); return c; }`;

function buildTiles(tiles, rng) {
  const n = tiles.length, g = hexSlab(), iA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iM = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iK = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iO = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  for (const a of [iA, iM, iK, iO]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', iA); g.setAttribute('iM', iM); g.setAttribute('iK', iK); g.setAttribute('iO', iO);
  const mat = stoneMaterial('tile', {
    vPars: 'attribute vec4 iA,iM,iK,iO; varying vec4 vA,vM,vK,vO; varying vec2 vL;',
    vMain: 'vA=iA; vM=iM; vK=iK; vO=iO; vL=(mat3(instanceMatrix)*position).xz; transformed.y-=iA.y*1.3; transformed.xz*=1.-iA.y*.12;',
    fPars: 'varying vec4 vA,vM,vK,vO; varying vec2 vL;' + HEXD + LIGHTCOL,
    lit: 'mix(smoothstep(0.,1.,vA.x),beamLit(vW),.22)',
    fMain: `
      float hd=hexd(vL), top=smoothstep(-.2,-.06,vW.y); vec4 tx=texture2D(tStone,vW.xz*.31+vA.z*vec2(3.7,5.3));
      vec3 gl; vec3 c=tileCol(vA.x,tx,vW.xz,hd,gl); c*=.86+.28*fract(vA.z*7.13);
      bump=(tx.ba-.5)*1.1*top;
      float groove=smoothstep(.735,.765,hd)*(1.-smoothstep(.79,.815,hd));
      // Heimatfelder: eingelassene Planken (L) bzw. Schuppenmuster (T)
      float inner=1.-smoothstep(.72,.735,hd);
      if(vA.w>.5){ float pl=vL.y*4.6+.5, id=floor(pl), f=abs(fract(pl)-.5); float seam=smoothstep(.5,.43,f); vec4 wd=texture2D(tStone,vec2(vL.x*.16+id*.37,vL.y*1.5)); c=mix(c,c*vec3(1.18,.92,.70)*(.70+.6*wd.r),inner*.85); c*=mix(1.,.42+.58*seam,inner); gl*=mix(1.,seam,inner*.6); }
      else if(vA.w<-.5){ vec2 q=vL*vec2(3.4,5.2); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-vec2(.5,1.); float sc=smoothstep(.62,.50,abs(length(f*vec2(1.,.9))-.02)); float ln=smoothstep(.40,.52,length(f*vec2(1.,.9)))*sc; c*=mix(1.,1.18-.5*ln,inner); }
      c*=1.-.55*groove; gl*=1.-.4*groove; gl+=groove*(max(vA.x,0.)*vec3(.42,.19,.03)+max(-vA.x,0.)*vec3(.03,.12,.22));
      // Signalfelder: eingravierter Strahlenkranz in der Farbe des Besitzers
      if(vO.w>.5){ float d=length(vL), a=atan(vL.x,vL.y); float rg=smoothstep(.030,.012,abs(d-.60))+smoothstep(.022,.008,abs(d-.50)); float ry=smoothstep(.10,.03,abs(fract(a*12./6.2831853)-.5)*d)*step(.50,d)*step(d,.60); float k=min(1.,rg+ry)*.95; c=mix(c,c*.35,k); gl+=k*vO.rgb*(.85+.15*sin(uTime*2.)); }
      c*=mix(.5,1.,top); c=mix(c*.75,c,smoothstep(1.02,.93,hd)); gl*=top;
      // Markierung: vK = (Strichelung, Füllung, Puls, Breite)
      if(vM.a>.002){ float a=atan(vL.x,vL.y)/6.2831853*6., cr=abs(fract(a+.5)-.5)*2.; float pul=1.-vK.z*(.5+.5*sin(uTime*5.));
        float w=vK.w, ring=smoothstep(.90,.875,hd)*smoothstep(.875-w,.90-w,hd), out2=smoothstep(.965,.94,hd)*smoothstep(.82-w,.865-w,hd);
        float br=vK.x<.5?1.:vK.x<1.5?smoothstep(.62,.54,cr):vK.x<2.5?smoothstep(.55,.42,abs(fract(a*2.+uTime*.7)-.5)*2.):1.;
        if(vK.x>2.5){ float tri=smoothstep(.02,-.02,(.875-hd)*1.5-(.30-(1.-cr)*.62)); ring=max(ring,tri*smoothstep(.90,.875,hd)*step(.5,hd)); }
        float f=vK.y*(.35+.65*smoothstep(.1,.9,hd))*smoothstep(.93,.90,hd); float A=vM.a*top;
        c=mix(c,c*.18,out2*A*.9); gl*=1.-out2*A*.9; c=mix(c,vM.rgb*.30,A*f*.75); gl=mix(gl,vM.rgb*.45,A*f*.75*pul);
        c=mix(c,vM.rgb*.35,ring*br*A); gl=mix(gl,vM.rgb*1.25,ring*br*A*pul); }
      diffuseColor.rgb=c; glow=gl; st_=vA.x;`,
  });
  const mesh = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(); mesh.receiveShadow = true;
  tiles.forEach((t, i) => { o.position.set(t.x, (rng() - 0.5) * 0.03 - 0.008, t.z); o.rotation.set((rng() - 0.5) * 0.014, Math.floor(rng() * 6) * Math.PI / 3, (rng() - 0.5) * 0.014); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); iA.setXYZW(i, 0, 0, rng(), t.home === 'L' ? 1 : t.home === 'T' ? -1 : 0); iO.setXYZW(i, 0.10, 0.13, 0.13, t.signal ? 1 : 0); });
  mesh.computeBoundingSphere(); mesh.name = 'tiles'; return { mesh, iA, iM, iK, iO };
}

// ---------- Leucht-/Nebel-/Flammen-Sprites: ein Draw-Call für alles ----------
// Typen: 0 Flamme, 1 Schein, 2 Nebel, 3 Lichtpfütze am Boden, 4 Lichtkern mit Strahlen, 5 aufsteigender Funke, 6 Gischt
function makeSprites(cap) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; }, A = mk(), B = mk(), C = mk(), D = mk();
  g.setAttribute('sA', A); g.setAttribute('sB', B); g.setAttribute('sC', C); g.setAttribute('sD', D); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: beam.uTime, tWater: { value: textures().water }, tStone: { value: textures().stone } },
    vertexShader: `attribute vec4 sA,sB,sC,sD; varying vec2 v; varying vec4 vC; varying vec3 vD; varying float vS; varying float vT; uniform float uTime;
      void main(){ v=position.xy; vC=vec4(sC.rgb,sB.w); vD=sD.rgb; vS=sB.z; vT=sA.w; vec3 p=sA.xyz; vec2 q=position.xy*sB.xy;
        if(sA.w>2.5&&sA.w<3.5){ gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(q.x,0.,-q.y),1.); return; }
        if(sA.w<.5) q.y+=sB.y*.82;
        if(sA.w>1.5&&sA.w<2.5){ p.x+=sin(uTime*.22+vS*37.)*sB.x*.22; p.y+=sin(uTime*.5+vS*11.)*.04; }
        if(sA.w>4.5){ float k=fract(uTime*(sA.w>5.5?.8:.45)*(0.8+.4*fract(vS*9.))+vS*13.); p.y+=sA.w>5.5?sD.w*sin(k*3.1416):k*sD.w; p.x+=sin(k*7.+vS*60.)*.12; vC.a*=sin(k*3.1416); }
        vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=q; gl_Position=projectionMatrix*mv; vec4 b=projectionMatrix*(mv+vec4(0.,0.,sD.w>0.&&sA.w<4.5?sD.w:.12,0.)); gl_Position.z=b.z/b.w*gl_Position.w; }`,
    fragmentShader: `varying vec2 v; varying vec4 vC; varying vec3 vD; varying float vS; varying float vT; uniform float uTime; uniform sampler2D tWater,tStone;
      void main(){ float d=length(v),a=0.,ad=1.; vec3 c=vC.rgb;
        if(vT<.5){ float y=v.y*.5+.5; vec2 u=vec2(v.x*.22+vS*5.,y*.34-uTime*.62+vS*3.); float n=texture2D(tWater,u).r, n2=texture2D(tWater,u*1.9+.3).r; float x=v.x+(n-.45)*1.5*y+.12*sin(uTime*7.+vS*40.+y*4.)*y;
          float w=.66*sqrt(clamp(y*3.5,0.,1.))*(1.-y*.86); float f=smoothstep(w,w*.35,abs(x))*smoothstep(1.02,.45,y+(n2-.45)*.95)*smoothstep(0.,.30,y); float hot=smoothstep(.25,.95,f*(1.25-y)); c=mix(vD,vC.rgb,smoothstep(.1,.6,f)); c=mix(c,vC.rgb*.5+vec3(.45)*max(vC.r,max(vC.g,vC.b)),hot*.28)*f*1.05; a=f; ad=.55; }
        else if(vT<1.5){ float g=max(0.,1.-d); a=g*g*g; c*=a; ad=0.; }
        else if(vT<2.5){ float n=texture2D(tWater,v*.13+vec2(uTime*.012+vS*7.,vS*3.)).r+texture2D(tWater,v*.29-vec2(uTime*.02,vS*5.)).r; a=smoothstep(1.,.15,d)*smoothstep(.45,1.05,n); c*=a*(.7+.6*n); ad=1.; }
        else if(vT<3.5){ float g=max(0.,1.-d); a=g*g*(.9+.1*sin(uTime*9.+vS*30.)); c*=a; ad=0.; }
        else if(vT<4.5){ float g=max(0.,1.-d); float an=atan(v.y,v.x)+uTime*.15; float r=pow(abs(sin(an*3.)),24.)*g*g*.5; c=c*(g*g*.55+r)+vec3(1.,.95,.85)*smoothstep(.20,.11,d)*max(c.r,max(c.g,c.b)); a=smoothstep(.2,.11,d); ad=.8; }
        else { a=smoothstep(1.,.1,d); a*=a; c*=a; ad=vT>5.5?.7:0.; }
        gl_FragColor=vec4(c,1.); ${OUT} gl_FragColor=vec4(gl_FragColor.rgb*vC.a,a*ad*vC.a); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'sprites'; let k = 0;
  return { mesh, begin() { k = 0; }, push(type, x, y, z, w, h, seed, al, r, gg, b, r2 = 0, g2 = 0, b2 = 0, bias = 0) { if (k >= cap || al < 0.004) return; const q = k++ * 4; let a = A.array; a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = type; a = B.array; a[q] = w; a[q + 1] = h; a[q + 2] = seed; a[q + 3] = al; a = C.array; a[q] = r; a[q + 1] = gg; a[q + 2] = b; a = D.array; a[q] = r2; a[q + 1] = g2; a[q + 2] = b2; a[q + 3] = bias; }, end() { g.instanceCount = k; for (const t of [A, B, C, D]) { t.clearUpdateRanges(); t.addUpdateRange(0, k * 4); t.needsUpdate = true; } } };
}

// ---------- Leuchtkegel: je Richtung ein heller Kern und ein weicher Fächer bis zum Boden ----------
function makeBeams({ y0, yCore, len, core = 0.1, spread = 0.075, start = 0.2, power = 1 }) {
  const P = [], K = [], I = [];
  for (const side of [0, 1]) {
    let b = P.length / 3; const na = 10, nr = 14; // Fächer
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { P.push(i / na * 2 - 1, j / nr, side); K.push(0); }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = b + j * (na + 1) + i, c = a + na + 1; I.push(a, c, a + 1, c, c + 1, a + 1); }
    b = P.length / 3; const ns = 14, nl = 8; // Kern
    for (let j = 0; j <= nl; j++) for (let i = 0; i <= ns; i++) { P.push(i / ns, j / nl, side); K.push(1); }
    for (let j = 0; j < nl; j++) for (let i = 0; i < ns; i++) { const a = b + j * (ns + 1) + i, c = a + ns + 1; I.push(a, c, a + 1, c, c + 1, a + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const f = v => v.toFixed(3), mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U_BEAM(), tWater: { value: textures().water } },
    vertexShader: `attribute float aK; uniform float uPhi,uTh; uniform vec2 uC; varying vec3 v; varying float k; varying vec3 n,w;
      void main(){ k=aK; v=position; float half_=acos(clamp(uTh,-1.,1.))*.5, s=position.y; vec3 p; n=vec3(0.,1.,0.);
        if(aK<.5){ float a=uPhi+position.z*3.14159265+position.x*half_, r=${f(start)}+s*${f(len)}; p=vec3(cos(a)*r,mix(${f(y0)},.12,pow(s,.62)),sin(a)*r); }
        else { float a=uPhi+position.z*3.14159265, t=position.x*6.2831853; vec3 d=vec3(cos(a),0.,sin(a)), q=vec3(-d.z,0.,d.x); n=q*cos(t)+vec3(0.,1.,0.)*sin(t); p=vec3(0.,mix(${f(y0)},${f(yCore)},s),0.)+d*(${f(start)}+s*${f(len)})+n*(${f(core)}+s*${f(len * spread)}); }
        p.xz+=uC; vec4 W=modelMatrix*vec4(p,1.); w=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }`,
    fragmentShader: `uniform float uTime,uBeam; uniform sampler2D tWater; varying vec3 v; varying float k; varying vec3 n,w;
      void main(){ float s=v.y,a; float dust=texture2D(tWater,w.xz*.07+vec2(uTime*.02,-uTime*.013)).r;
        if(k<.5){ float st=texture2D(tWater,vec2(v.x*.33+v.z*.5+uTime*.004,.3+uTime*.01)).r; float e=smoothstep(1.,.80,abs(v.x)); a=e*(.016+.036*st)*(.7+.6*dust)*pow(1.-s,1.3)*smoothstep(0.,.05,s); a+=e*.05*exp(-s*9.); }
        else { float f=abs(dot(normalize(n),normalize(cameraPosition-w))); a=f*f*f*(.014+.034*dust)*pow(1.-s,1.3)+f*f*.05*exp(-s*9.); }
        gl_FragColor=vec4(mix(vec3(1.,.70,.34),vec3(1.,.90,.68),exp(-s*4.))*a*uBeam*${f(power * 1.55)},1.); ${OUT} }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; m.name = 'beams'; return m;
}

// ---------- Nachtmeer ----------
function makeSea({ hole, y, dist, rocks, reach, warm = 1 }) {
  // Ring mit Loch unter dem Riff; außen weit über den Bildrand hinaus
  const g = new THREE.RingGeometry(hole, 95, 48, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i), r = Math.hypot(x, yy), k = r <= hole + 0.01 ? 1 : (hole + (r - hole) ** 2 / (95 - hole)) / r; p.setXYZ(i, x * k, 0, -yy * k); }
  const R = Array.from({ length: 8 }, (_, i) => new THREE.Vector3(...(rocks[i] || [999, 999, 1])));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U_BEAM(), tWater: { value: textures().water }, uRk: { value: R } },
    vertexShader: 'varying vec3 w; void main(){ vec4 W=modelMatrix*vec4(position,1.); w=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }',
    fragmentShader: `uniform float uPhi,uTh,uBeam,uTime; uniform vec2 uC; uniform vec3 uRk[8]; uniform sampler2D tWater; varying vec3 w;
      float edge(vec2 p){ ${dist} }
      void main(){ vec2 p=w.xz; float t=uTime; vec4 a=texture2D(tWater,p*.052+t*vec2(.008,.005)), b=texture2D(tWater,p.yx*.131+t*vec2(-.013,.010)+.4), c=texture2D(tWater,p*.31+t*vec2(.02,-.026));
        vec2 n=(a.ba-.5)*1.1+(b.ba-.5)*1.0+(c.ba-.5)*.7; float h=a.r*.6+b.r*.4, R=length(p);
        vec3 N=normalize(vec3(n.x,1.15,n.y)), V=normalize(cameraPosition-w);
        vec3 col=mix(vec3(.0008,.0060,.0115),vec3(.0030,.0245,.034),smoothstep(.20,.80,h));
        float fr=pow(1.-max(dot(N,V),0.),3.); col+=fr*vec3(.02,.06,.085);
        // Mondbahn: breite weiche Bahn mit scharfem Glitzern
        float path=smoothstep(9.,.5,abs(p.x+7.+p.y*.32+(a.r-.45)*6.))*smoothstep(9.,-10.,p.y)+.05; vec3 Hm=normalize(V+normalize(vec3(-.42,.62,-.78))); float sp=max(dot(N,Hm),0.); col+=vec3(.55,.78,.88)*(pow(sp,60.)*.05+pow(sp,700.)*.9)*path;
        // Riffnähe: türkiser Schimmer, wandernde Schaumkämme
        float d=edge(p); for(int i=0;i<8;i++) d=min(d,length(p-uRk[i].xy)-uRk[i].z);
        col+=vec3(.006,.060,.066)*exp(-max(d,0.)*.62)*(.55+.9*h);
        float q=d+(a.r-.45)*.9+(b.g-.4)*.25; float fo=smoothstep(.42,.0,q)*.95; fo+=smoothstep(.80,1.,sin(q*4.2-t*1.15))*exp(-max(q,0.)*.95)*.75; fo*=.35+.95*smoothstep(.25,.85,max(c.g,b.g*.9)); 
        fo+=smoothstep(.70,.86,h)*smoothstep(.45,.9,c.g)*.20;
        // Lichtkegel streicht über das Wasser
        vec2 dd=p-uC; float l=max(length(dd),.001),k=dot(dd/l,vec2(cos(uPhi),sin(uPhi))); float L=smoothstep(uTh-.16,uTh+.12,2.*k*k-1.)*uBeam*exp(-max(l-6.,0.)*.115)*${warm.toFixed(2)};
        col+=L*vec3(.085,.036,.004)*(h*h*h*1.6+pow(max(dot(N,normalize(V+normalize(vec3(-dd.x,3.5,-dd.y)))),0.),40.)*1.4);
        col=mix(col,mix(vec3(.17,.32,.36),vec3(.62,.44,.24),L),clamp(fo,0.,.92));
        gl_FragColor=vec4(col,1.); ${OUT} gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.0235,.149,.1686),smoothstep(${(reach * 0.45).toFixed(1)},${reach.toFixed(1)},R)); }`,
  });
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.renderOrder = 1; m.frustumCulled = false; m.name = 'sea'; return m;
}

// ---------- Bauteile ----------
const C = { rock: 0x3d5257, rock2: 0x5f7878, rockD: 0x1d3036, moss: 0x2f6a55, wood: 0x7a5232, wood2: 0xa87c4c, woodD: 0x46301f, brass: 0xc8963e, iron: 0x3b4449, red: 0xc8382a, cloth: 0xe8dcc0, stone: 0xe9e0cc, coral: 0xff6f91, plum: 0x7a2f6e, violet: 0x4a2a6b, teal: 0x135e63, cyan: 0x5dfbe0, mag: 0xff4fc0, bone: 0xd9cfae, warm: 0xffc46b, rope: 0xb79a68 };
const m = { rock: M(C.rockD, { c2: C.rock2, r: 0.9 }), rockWet: M(0x14262c, { c2: C.rock, r: 0.45 }), wood: M(C.woodD, { c2: C.wood2, r: 0.8 }), wood2: M(C.wood, { c2: C.wood2, r: 0.75 }), woodD: M(0x2c2119, { c2: C.wood, r: 0.7 }), brass: M(C.brass, { m: 0.8, r: 0.35 }), iron: M(C.iron, { m: 0.65, r: 0.42 }), ironL: M(0x5b686d, { m: 0.65, r: 0.4 }), red: M(C.red, { r: 0.55 }), white: M(C.stone, { r: 0.7 }), rope: M(C.rope, { r: 0.9 }), warm: M(C.warm, { e: 2.2 }), cloth: M(0x9d917a, { c2: C.cloth, r: 0.9 }), moss: M(0x1c4a40, { c2: 0x4f9a72, r: 0.95 }), coral: M(0x8c2f55, { c2: C.coral, r: 0.6 }), plum: M(0x3b1a4a, { c2: 0xb04a96, r: 0.55 }), tealC: M(0x0c4046, { c2: 0x2fae9e, r: 0.55 }), bone: M(0x8f8566, { c2: C.bone, r: 0.7 }), cy: M(C.cyan, { e: 1.7 }), mg: M(C.mag, { e: 1.6 }) };
const rockAt = (p, x, y, z, r, rng, mat = m.rock, sy = 0.75, d = 1) => add(p, G.rock(r, d, 0.28, rng() * 50), mat, [x, y, z], [rng() * 6, rng() * 6, rng() * 6], [1, sy, 1]);
// Fresnel-Linse: gestufte Ringe um zwei Bullaugen, blickt nach ±X
function fresnel(p, r, h) {
  add(p, G.lathe([[r * 0.35, -h], [r * 0.8, -h * 0.82], [r * 0.7, -h * 0.6], [r * 0.95, -h * 0.55], [r * 0.85, -h * 0.25], [r, -h * 0.2], [r, h * 0.2], [r * 0.85, h * 0.25], [r * 0.95, h * 0.55], [r * 0.7, h * 0.6], [r * 0.8, h * 0.82], [r * 0.35, h]], 12), M(0xffd890, { e: 1.5, r: 0.1 }));
  for (const s of [1, -1]) { for (let i = 0; i < 3; i++) add(p, G.ring(r * (0.35 + i * 0.27), r * 0.07, 12, 4), M(0xfff0c8, { e: 1.9 }), [s * r * (1.12 - i * 0.12), 0, 0], [0, Math.PI / 2, 0]); add(p, G.ball(r * 0.25, 8, 6), M(0xfff6dd, { e: 2.6 }), [s * r * 1.05, 0, 0]); }
  for (const s of [1, -1]) { add(p, cbox(r * 0.12, h * 2, r * 0.16), m.brass, [0, 0, s * r * 1.02]); add(p, G.cyl(r * 0.75, r * 0.75, h * 0.14, 12), m.brass, [0, s * h, 0]); }
}

function lighthouse(root, rng) {
  // Fels und Sockel
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + rng() * 0.3, r = 0.60 + rng() * 0.06; rockAt(root, Math.cos(a) * r, -0.02 + rng() * 0.06, Math.sin(a) * r, 0.15 + rng() * 0.07, rng, i % 4 === 2 ? m.moss : m.rock, 0.85); }
  add(root, G.cyl(0.72, 0.86, 0.6, 6), m.rock, [0, -0.32, 0], [0, 0, 0]);
  add(root, G.lathe([[0.60, 0], [0.62, 0.05], [0.62, 0.15], [0.57, 0.19], [0.57, 0.27], [0.53, 0.30]], 20), M(0x6d8083, { c2: 0xa3b3b0, r: 0.85 }));
  const y0 = 0.28, y1 = 3.12, rad = y => { const u = Math.min(1, (y - y0) / (y1 - y0)); return 0.325 + 0.19 * (1 - u) ** 1.7; }, bands = 5, cN = 3;
  for (let b = 0; b < bands; b++) { // Farbbänder aus je drei Steinlagen mit Fugen
    const pts = []; for (let q = 0; q < cN; q++) { const a = y0 + (b + q / cN) * (y1 - y0) / bands, e = a + (y1 - y0) / bands / cN; pts.push([rad(a) - 0.014, a], [rad(a + 0.02), a + 0.018], [rad(e - 0.02), e - 0.018], [rad(e) - 0.014, e]); }
    add(root, G.lathe(pts, 22), b % 2 ? M(0xd6ccb4, { c2: 0xf6eedb, r: 0.68 }) : M(0xa32a20, { c2: 0xdb4532, r: 0.6 }));
    for (let i = 0; i < 9; i++) { const q = Math.floor(rng() * cN), a = rng() * TAU, y = y0 + (b + (q + 0.5) / cN) * (y1 - y0) / bands, r = rad(y); add(root, cbox(0.10 + rng() * 0.06, 0.135, 0.03), b % 2 ? M(rng() < 0.5 ? 0xbdb39b : 0xfdf6e6) : M(rng() < 0.5 ? 0x8c2219 : 0xe25a42), [Math.sin(a) * (r - 0.004), y, Math.cos(a) * (r - 0.004)], [0, a, 0]); }
  }
  // Tür zur Kamera, mit Bogen, Stufen, Lampe
  const door = (a, f) => { const s = new THREE.Group(); s.rotation.y = a; root.add(s); f(s); };
  door(0.25, s => {
    add(s, G.plate([[-0.15, 0], [0.15, 0], [0.15, 0.3], [0.1, 0.4], [0, 0.45], [-0.1, 0.4], [-0.15, 0.3]], 0.1, 0.02), M(0x7f8f8e, { c2: 0xc3cdc4 }), [0, 0.27, 0.49]);
    add(s, G.plate([[-0.1, 0], [0.1, 0], [0.1, 0.28], [0.06, 0.35], [0, 0.375], [-0.06, 0.35], [-0.1, 0.28]], 0.1, 0.01), M(0x155055, { c2: 0x2b8a86 }), [0, 0.28, 0.51]);
    for (const x of [-0.05, 0, 0.05]) add(s, cbox(0.008, 0.33, 0.01), m.iron, [x, 0.45, 0.572]); add(s, G.ball(0.018, 6, 5), m.brass, [0.07, 0.43, 0.58]);
    for (let i = 0; i < 3; i++) add(s, G.box(0.36 + i * 0.06, 0.09, 0.14, 0.2), M(0x6d8083, { c2: 0xa3b3b0 }), [0, 0.225 - i * 0.085, 0.62 + i * 0.075]);
    add(s, rope([[0, 0.80, 0.42], [0, 0.86, 0.56], [0, 0.8, 0.6]], 0.012, 5), m.iron); add(s, G.ball(0.045, 8, 6), m.warm, [0, 0.77, 0.6]); add(s, G.cone(0.065, 0.05, 8), m.brass, [0, 0.825, 0.6]);
  });
  // Fenster: spiralig aufsteigend, warm erleuchtet
  [[0.55, 1.22], [-0.45, 1.62], [0.4, 2.12], [-0.25, 2.66], [1.75, 1.75], [-1.7, 2.3]].forEach(([a, y]) => door(a, s => { const r = rad(y); add(s, G.plate([[-0.075, -0.1], [0.075, -0.1], [0.075, 0.07], [0, 0.13], [-0.075, 0.07]], 0.05, 0.012), M(0x54666a, { c2: 0x9aa8a4 }), [0, y, r]); add(s, G.plate([[-0.045, -0.07], [0.045, -0.07], [0.045, 0.05], [0, 0.09], [-0.045, 0.05]], 0.05, 0.004), M(0xffb347, { e: 2 }), [0, y, r + 0.02]); add(s, cbox(0.012, 0.16, 0.012), m.iron, [0, y, r + 0.052]); add(s, cbox(0.2, 0.035, 0.1), M(0xaab5ae), [0, y - 0.13, r + 0.02]); }));
  // Galerie
  add(root, G.lathe([[0.32, 3.02], [0.36, 3.06], [0.38, 3.12], [0.50, 3.18], [0.545, 3.19], [0.545, 3.235], [0.3, 3.24]], 22), M(0x2c3a40, { c2: 0x6b7a7d, m: 0.4, r: 0.45 }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add(root, cbox(0.035, 0.12, 0.13), m.iron, [Math.sin(a) * 0.42, 3.10, Math.cos(a) * 0.42], [0.5, a, 0, 'YXZ']); add(root, G.cyl(0.011, 0.011, 0.24, 5, true), m.ironL, [Math.sin(a) * 0.52, 3.35, Math.cos(a) * 0.52]); add(root, G.ball(0.02, 5, 4), m.brass, [Math.sin(a) * 0.52, 3.475, Math.cos(a) * 0.52]); }
  for (const [y, r] of [[3.46, 0.013], [3.36, 0.008]]) add(root, G.ring(0.52, r, 28, 4), m.ironL, [0, y, 0], [Math.PI / 2, 0, 0]);
  // Laternenhaus
  add(root, G.lathe([[0.30, 3.22], [0.30, 3.33], [0.325, 3.34], [0.325, 3.37], [0.22, 3.375]], 16), m.red);
  add(root, G.cyl(0.275, 0.275, 0.5, 12, true), M(0xffe2a8, { o: 0.16, r: 0.05, e: 0.35 }), [0, 3.61, 0]);
  for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU; add(root, cbox(0.02, 0.5, 0.02), m.iron, [Math.sin(a) * 0.28, 3.61, Math.cos(a) * 0.28], [0, a, 0]); }
  add(root, G.lathe([[0.27, 3.85], [0.38, 3.845], [0.385, 3.87], [0.33, 3.91], [0.25, 4.02], [0.14, 4.13], [0.075, 4.17], [0.07, 4.22], [0.095, 4.25], [0.02, 4.3]], 18), M(0x9c261d, { c2: 0xe04a36, r: 0.42, m: 0.15 }));
  add(root, G.ring(0.383, 0.014, 24, 5), m.brass, [0, 3.858, 0], [Math.PI / 2, 0, 0]); add(root, G.ball(0.055, 10, 8), m.brass, [0, 4.32, 0]); add(root, G.cyl(0.008, 0.012, 0.24, 5), m.iron, [0, 4.46, 0]);
  add(root, G.plate([[-0.16, -0.02], [0.05, -0.012], [0.05, -0.04], [0.15, 0], [0.05, 0.04], [0.05, 0.012], [-0.16, 0.05], [-0.12, 0.015]], 0.012, 0), m.brass, [0, 4.5, 0], [0, 0.7, 0]);
  const L = joint(root, 'lens', 0, 3.61, 0); fresnel(L, 0.155, 0.19); add(L, G.cyl(0.05, 0.08, 0.06, 8), m.iron, [0, -0.22, 0]);
}

function obelisk(root, x, z, rng) { // kleine steinerne Feuerschale an der Rückkante
  const s = new THREE.Group(); s.position.set(x, 0, z); root.add(s); const g = M(0x3a4c50, { c2: 0x93a5a0, r: 0.85 });
  add(s, G.cyl(0.17, 0.2, 0.1, 6), g, [0, 0.03, 0]); add(s, G.cyl(0.085, 0.15, 0.46, 4), g, [0, 0.3, 0], [0, Math.PI / 4, 0]); add(s, cbox(0.06, 0.2, 0.02), M(0x1d2a2e), [0, 0.3, 0.092], [-0.09, 0, 0]);
  add(s, G.lathe([[0.05, 0.5], [0.13, 0.55], [0.175, 0.63], [0.165, 0.655], [0.12, 0.63], [0.0, 0.6]], 10), M(0x6f5128, { c2: 0xd8a64a, m: 0.7, r: 0.4 })); for (let i = 0; i < 4; i++) rockAt(s, (rng() - 0.5) * 0.14, 0.63, (rng() - 0.5) * 0.14, 0.045, rng, M(0x20262a), 0.8, 0);
}
function branchCoral(p, x, y, z, h, rng, mat, tip, n = 5) {
  for (let i = 0; i < n; i++) { const a = i / n * TAU + rng(), l = h * (0.6 + rng() * 0.5), s = h * (0.25 + rng() * 0.25), ex = x + Math.cos(a) * s, ez = z + Math.sin(a) * s; add(p, G.tube([[x, y, z], [x + Math.cos(a) * s * 0.6, y + l * 0.4, z + Math.sin(a) * s * 0.6], [ex, y + l, ez]], u => h * 0.10 * (1 - u * 0.5), 4, 5), mat); if (tip) add(p, G.ball(h * 0.075, 5, 3), tip, [ex, y + l, ez]); const b = a + 1; if (h > 0.4) add(p, G.tube([[x + Math.cos(a) * s * 0.6, y + l * 0.4, z + Math.sin(a) * s * 0.6], [x + Math.cos(b) * s, y + l * 0.8, z + Math.sin(b) * s]], u => h * 0.06 * (1 - u * 0.4), 3, 5), mat); }
}
function tubeSponge(p, x, y, z, h, rng, mat, n = 4) { for (let i = 0; i < n; i++) { const a = i / n * TAU + rng(), r = h * 0.16, d = i ? h * 0.24 : 0, l = h * (i ? 0.45 + rng() * 0.4 : 1); add(p, G.lathe([[r * 0.7, 0], [r * 0.85, l * 0.5], [r * 1.1, l * 0.92], [r * 1.05, l], [r * 0.7, l * 0.98], [r * 0.45, l * 0.7]], 8), mat, [x + Math.cos(a) * d, y, z + Math.sin(a) * d], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]); add(p, G.cyl(r * 0.6, r * 0.6, 0.02, 7), i % 2 ? m.cy : m.mg, [x + Math.cos(a) * d + Math.cos(a) * l * 0.17, y + l * 0.88, z + Math.sin(a) * d + Math.sin(a) * l * 0.17]); } }
const brainCoral = (p, x, y, z, r, rng, mat) => add(p, G.noise(G.dome(r, r > 0.25 ? 14 : 8, r > 0.25 ? 7 : 4, 1.9), r * 0.13, 9 / r * 0.5, rng() * 9), mat, [x, y, z], [0, rng() * 6, 0], [1, 0.75, 1]);
function barrel(p, x, y, z, s, rot = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(...rot); g.scale.setScalar(s); p.add(g); add(g, G.lathe([[0.0, -0.4], [0.24, -0.4], [0.3, -0.15], [0.31, 0], [0.3, 0.15], [0.24, 0.4], [0.2, 0.4], [0.2, 0.36], [0, 0.36]], 12), m.wood2); for (const y2 of [-0.27, 0.27]) add(g, G.cyl(0.283, 0.283, 0.06, 12, true), m.iron, [0, y2, 0]); }
function crate(p, x, y, z, s, ry, rx = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0); g.scale.setScalar(s); p.add(g); add(g, cbox(0.9, 0.9, 0.9), m.woodD); for (const a of [-1, 1]) for (const b of [-1, 1]) { add(g, cbox(1, 0.14, 0.14), m.wood2, [0, a * 0.43, b * 0.43]); add(g, cbox(0.14, 1, 0.14), m.wood2, [a * 0.43, 0, b * 0.43]); add(g, cbox(0.14, 0.14, 1), m.wood2, [a * 0.43, b * 0.43, 0]); add(g, cbox(0.17, 0.17, 0.17), m.brass, [a * 0.44, 0.44, b * 0.44]); } for (const t of [0, 1, 2, 3]) add(g, cbox(0.13, 0.95, 0.05), m.wood2, [Math.sin(t * Math.PI / 2) * 0.46, 0, Math.cos(t * Math.PI / 2) * 0.46], [0, t * Math.PI / 2, 0.78, 'YXZ']); for (const q of [-0.22, 0, 0.22]) add(g, cbox(0.19, 0.05, 0.76), m.wood2, [q, 0.455, 0]); }
function lampPost(p, x, y, z, h) { add(p, G.cyl(0.035, 0.05, h, 6), m.woodD, [x, y + h / 2, z]); add(p, rope([[x, y + h * 0.92, z], [x + 0.1, y + h, z], [x + 0.2, y + h * 0.95, z]], 0.02, 5), m.iron); add(p, G.cyl(0.055, 0.055, 0.12, 6), m.warm, [x + 0.2, y + h * 0.8, z]); add(p, G.cone(0.085, 0.07, 6), m.brass, [x + 0.2, y + h * 0.9, z]); add(p, G.cyl(0.07, 0.07, 0.025, 6), m.brass, [x + 0.2, y + h * 0.73, z]); return [x + 0.2, y + h * 0.8, z]; }
function buoy(root, name, x, z, col, s = 1) { const j = joint(root, name, x, -0.45, z), g = new THREE.Group(); g.scale.setScalar(s); j.add(g); add(g, G.lathe([[0.0, -0.25], [0.45, -0.1], [0.52, 0.08], [0.45, 0.2], [0.2, 0.26]], 14), M(0x7c221a, { c2: col, r: 0.5 })); add(g, G.ring(0.5, 0.045, 16, 5), m.cloth, [0, 0.07, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; add(g, G.tube([[Math.cos(a) * 0.32, 0.2, Math.sin(a) * 0.32], [Math.cos(a) * 0.1, 0.95, Math.sin(a) * 0.1]], 0.026, 2, 4), m.ironL); } add(g, G.ring(0.2, 0.02, 10, 4), m.ironL, [0, 0.6, 0], [Math.PI / 2, 0, 0]); add(g, G.cyl(0.13, 0.13, 0.04, 8), m.brass, [0, 0.95, 0]); add(g, G.ball(0.09, 8, 6), m.warm, [0, 1.05, 0]); add(g, G.cone(0.13, 0.1, 8), m.brass, [0, 1.18, 0]); return j; }
function skerry(p, x, z, r, rng, n = 5) { for (let i = 0; i < n; i++) { const a = rng() * TAU, d = i ? r * (0.45 + rng() * 0.4) : 0, k = i ? 0.35 + rng() * 0.3 : 0.75; rockAt(p, x + Math.cos(a) * d, -0.5, z + Math.sin(a) * d, r * k, rng, i % 3 === 1 ? m.rockWet : m.rock, 0.75 + rng() * 0.35); } add(p, G.noise(G.dome(r * 0.45, 9, 4), 0.05, 6, 3), m.moss, [x, -0.5 + r * 0.36, z], [0.1, 0, 0.1], [1, 0.5, 1]); }

function wreck(root, x, z, rng) { // halb versunkener Zweimaster: Spanten, Plankenreste, schiefer Mast mit Segelfetzen
  const g = new THREE.Group(); g.position.set(x, -0.75, z); g.rotation.set(0.1, 0.5, 0.2, 'YXZ'); root.add(g); const L = 7.4, W = u => 1.45 * Math.sin(Math.PI * clamp(0.14 + u * 0.8, 0, 1)) ** 0.7, N = 9;
  for (let i = 0; i <= N; i++) { const u = i / N, w = W(u), xx = (u - 0.5) * L; for (const s of [1, -1]) { const h = (1.15 + 0.5 * Math.abs(u - 0.45) * 2) * (s < 0 ? 1 : 0.72 + rng() * 0.3); add(g, G.tube([[xx, -0.4, 0], [xx, -0.2, s * w * 0.75], [xx, h * 0.5, s * w * 1.02], [xx, h, s * w * 0.95]], v => 0.085 * (1 - v * 0.35), 6, 5), m.wood); } }
  for (const s of [1, -1]) for (let r = 0; r < 5; r++) for (let i = 0; i < N; i++) { if (rng() < (s > 0 ? 0.42 : 0.16) + r * 0.05) continue; const a = i / N, b = (i + 1) / N, y = 0.08 + r * 0.22, za = s * W(a) * (0.93 + r * 0.025), zb = s * W(b) * (0.93 + r * 0.025), xa = (a - 0.5) * L, xb = (b - 0.5) * L; add(g, cbox(Math.hypot(xb - xa, zb - za) + 0.05, 0.19, 0.055), rng() < 0.4 ? m.wood2 : m.woodD, [(xa + xb) / 2, y, (za + zb) / 2], [0, -Math.atan2(zb - za, xb - xa), (rng() - 0.5) * 0.06]); }
  for (let i = 1; i < N; i++) if (rng() < 0.7) add(g, cbox(0.42, 0.06, W(i / N) * 1.7), m.woodD, [(i / N - 0.5) * L, 0.5, 0], [0, (rng() - 0.5) * 0.12, 0]);
  add(g, G.tube([[L * 0.45, 0.2, 0], [L * 0.56, 1.2, 0], [L * 0.76, 1.75, 0]], v => 0.12 * (1 - v * 0.5), 6, 6), m.wood);
  const k = new THREE.Group(); k.position.set(0.6, 0.4, 0); k.rotation.set(-0.3, 0, 0.18); g.add(k);
  add(k, G.tube([[0, 0, 0], [0.05, 2, 0], [0, 4.2, 0]], v => 0.13 * (1 - v * 0.5), 8, 7), m.wood); add(k, G.cyl(0.055, 0.055, 2.9, 6), m.woodD, [0, 2.9, 0.1], [Math.PI / 2, 0, 0.0]); add(k, G.lathe([[0.14, 0], [0.32, 0.05], [0.36, 0.28], [0.32, 0.28], [0.28, 0.08]], 9), m.wood2, [0, 3.35, 0]);
  const sail = new THREE.PlaneGeometry(2.6, 1.9, 9, 6); G.warp(sail, v => { const u = v.x / 2.6 + 0.5, t = 0.5 - v.y / 1.9; v.z = Math.sin(t * 2.6) * 0.42 + Math.sin(u * 9) * 0.06 * t; v.y += t * (0.38 * Math.sin(u * 17) + 0.55 * u - 0.2); v.x *= 1 - t * 0.18; }); add(k, sail, m.cloth, [0.1, 1.92, 0.05], [0, Math.PI / 2, 0]);
  for (const [a, b] of [[[0, 4, 0], [3.6, 0.6, 0]], [[0, 3.4, 0], [-1.6, 0.4, 1.2]], [[0, 3.4, 0], [-1.6, 0.4, -1.2]], [[0, 4, 0], [-3.4, 0.5, 0]]]) add(k, rope([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.25, (a[2] + b[2]) / 2], b], 0.02, 5), m.rope);
  barrel(root, x + 2.6, -0.5, z + 2.3, 0.9, [1.2, 0.4, 0.2]); crate(root, x - 2.7, -0.52, z + 2.2, 0.6, 0.4, 0.3);
}
function rowboat(root, x, z, ry) { const g = new THREE.Group(); g.position.set(x, -0.42, z); g.rotation.y = ry; root.add(g); const hull = new THREE.SphereGeometry(1, 14, 6, 0, TAU, Math.PI / 2, Math.PI / 2); G.warp(hull, v => { const u = Math.abs(v.x); v.z *= 0.42 * (1 - u * u * 0.25); v.y = v.y * 0.32 + 0.12 + u * u * 0.12; v.x *= 1.05; }); add(g, hull, M(0x14484c, { c2: 0x2f8f86, r: 0.6 })); const rim = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = Math.cos(a), u = Math.abs(c); rim.push([c * 1.05, 0.12 + u * u * 0.12, Math.sin(a) * 0.42 * (1 - u * u * 0.25)]); } add(g, G.tube(rim, 0.04, 20, 5, true), m.cloth); add(g, cbox(1.5, 0.03, 0.5), m.wood, [0, -0.06, 0]); for (const q of [-0.4, 0.25]) add(g, cbox(0.18, 0.04, 0.72), m.wood2, [q, 0.1, 0]); for (const s of [1, -1]) { add(g, G.cyl(0.02, 0.02, 1.5, 5), m.wood2, [0.1, 0.2, s * 0.22], [0, s * 0.12, Math.PI / 2 - 0.05]); add(g, cbox(0.3, 0.02, 0.1), m.wood2, [-0.72, 0.17, s * 0.31], [0, s * 0.12, 0]); } add(g, G.ring(0.12, 0.035, 10, 5), m.rope, [0.6, 0, 0.0], [Math.PI / 2, 0, 0]); }

function boardStatics(tiles, rng) {
  const root = new THREE.Group(), lamps = [], cells = [{ x: 0, z: 0 }, ...tiles], has = new Set(cells.map(t => Math.round(t.x * 10) + '_' + Math.round(t.z * 10)));
  const near = (x, z) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (has.has((Math.round(x * 10) + a) + '_' + (Math.round(z * 10) + b))) return true; return false; };
  lighthouse(root, rng);
  add(root, G.cyl(7.6, 7.6, 0.1, 6), M(0x07181d), [0, -1.35, 0], [0, Math.PI / 6 * 1, 0]);
  // Riffkante
  for (const t of cells) for (let e = 0; e < 6; e++) { const a = e * Math.PI / 3, nx = Math.cos(a), nz = Math.sin(a); if (near(t.x + nx * S3, t.z + nz * S3)) continue; const ex = t.x + nx * 0.866, ez = t.z + nz * 0.866, tx = -nz, tz = nx, top = t.z < -4;
    add(root, cbox(0.45, 1.0, 1.1), M(0x0f2026, { c2: 0x24393d, r: 0.95 }), [ex + nx * 0.18, -0.68, ez + nz * 0.18], [0, -a, 0.12]);
    for (let i = 0; i < 2; i++) { const k = (i - 0.5) * 0.55 + (rng() - 0.5) * 0.2, o = 0.2 + rng() * 0.18; rockAt(root, ex + nx * o + tx * k, -0.37, ez + nz * o + tz * k, 0.22 + rng() * 0.10, rng, rng() < 0.22 ? m.moss : m.rock, 0.8, i); }
    const k2 = (rng() - 0.5) * 0.8; rockAt(root, ex + nx * 0.62 + tx * k2, -0.55, ez + nz * 0.62 + tz * k2, 0.2 + rng() * 0.16, rng, m.rockWet, 0.7, 0);
    if (rng() < 0.3 && !(t.z > 5)) (rng() < 0.5 ? branchCoral(root, ex + nx * 0.45, -0.35, ez + nz * 0.45, 0.3, rng, top || rng() < 0.4 ? m.coral : m.tealC, null, 3) : brainCoral(root, ex + nx * 0.5, -0.3, ez + nz * 0.5, 0.18, rng, m.plum));
  }
  for (const t of tiles) {
    if (t.signal) obelisk(root, t.x, t.z - 0.70, rng);
    if (t.home === 'L') for (let i = 0; i < 6; i++) { const a = (i + 0.5) * Math.PI / 3 + Math.PI / 6; add(root, G.dome(0.055, 6, 2), m.brass, [t.x + Math.sin(a) * 0.865, 0, t.z + Math.cos(a) * 0.865]); }
    if (t.home === 'T') for (const i of [2, 3, 4]) { if (t.signal && i === 3) continue; if (rng() < 0.2) continue; const a = i * Math.PI / 3, x = t.x + Math.sin(a) * 0.85, z = t.z + Math.cos(a) * 0.85; rng() < 0.62 ? branchCoral(root, x, -0.03, z, 0.2 + rng() * 0.08, rng, rng() < 0.6 ? m.coral : m.plum, i === 3 ? m.cy : null, 3) : brainCoral(root, x, -0.02, z, 0.1, rng, m.tealC); }
  }
  // Südseite (Lampenwacht): Steg mit Laternen, Boot, Fässer
  for (let i = 0; i < 13; i++) if (i !== 9) add(root, cbox(0.36, 0.07, 1.25 + rng() * 0.2), rng() < 0.4 ? m.wood2 : m.wood, [-2.45 + i * 0.4, -0.2, 8.0 + (rng() - 0.5) * 0.1], [0, (rng() - 0.5) * 0.06, 0]);
  for (const z of [7.55, 8.45]) add(root, cbox(5.2, 0.09, 0.12), m.woodD, [-0.05, -0.27, z]);
  for (const x of [-2.5, -0.85, 0.85, 2.4]) { add(root, G.cyl(0.085, 0.1, 1.15, 7), m.woodD, [x, -0.45, 8.68]); add(root, G.cyl(0.1, 0.1, 0.07, 7), m.rope, [x, -0.06, 8.68]); }
  lamps.push(lampPost(root, -2.5, 0, 8.68, 0.85), lampPost(root, 2.4, 0, 8.68, 0.85)); add(root, rope([[-2.5, 0.05, 8.68], [-1.7, -0.12, 8.72], [-0.85, 0.05, 8.68], [0, -0.12, 8.72], [0.85, 0.05, 8.68], [1.6, -0.12, 8.72], [2.4, 0.05, 8.68]], 0.025, 24), m.rope);
  barrel(root, -1.9, 0.12, 7.95, 0.62); barrel(root, -1.5, 0.05, 8.2, 0.55, [0, 0.3, Math.PI / 2]); crate(root, 1.7, 0.07, 7.95, 0.42, 0.3); crate(root, 1.25, 0.02, 8.2, 0.32, -0.2); add(root, G.ring(0.13, 0.045, 12, 5), m.rope, [0.3, -0.13, 8.1], [Math.PI / 2, 0, 0]);
  rowboat(root, 3.9, 9.3, 0.35); add(root, rope([[2.4, 0, 8.68], [2.7, -0.3, 8.9], [2.95, -0.25, 9.0]], 0.02, 6), m.rope);
  // Nordseite (Tiefenvolk): Korallengarten
  for (let i = 0; i < 15; i++) { const x = -4.4 + i * 0.63 + (rng() - 0.5) * 0.3, z = -7.75 - rng() * 0.9, k = i % 4; rockAt(root, x, -0.5, z, 0.38 + rng() * 0.2, rng, m.rockWet, 0.7); k === 0 ? tubeSponge(root, x, -0.35, z, 0.75 + rng() * 0.35, rng, m.plum) : k === 1 ? branchCoral(root, x, -0.35, z, 0.7 + rng() * 0.4, rng, m.coral, m.cy, 5) : k === 2 ? brainCoral(root, x, -0.35, z, 0.42, rng, m.tealC) : branchCoral(root, x, -0.35, z, 0.65, rng, m.plum, m.mg, 5); }
  // Umgebung
  const rocks = [[-7.6, 11.2, 1.3], [7.2, 12.6, 1.0], [10.6, -5.4, 1.2], [-11.2, 2.2, 1.3], [6.4, -12.6, 1.7], [12.6, 5.6, 1.1], [-3.6, 15.6, 1.5]]; for (const [x, z, r] of rocks) skerry(root, x, z, r * 0.85, rng, 5);
  skerry(root, 2.2, -18.5, 1.3, rng, 4); skerry(root, -15, -6, 1.6, rng, 4); skerry(root, 17, -1.5, 1.5, rng, 4); tubeSponge(root, 6.2, 0.35, -12.4, 1.0, rng, m.plum, 4); branchCoral(root, 7.1, -0.1, -12.0, 0.8, rng, m.coral, m.cy, 5);
  wreck(root, -4.6, -13.4, rng);
  buoy(root, 'b0', 6.6, 9.6, 0xe25a42, 0.8); buoy(root, 'b1', -8.6, -8.2, 0xe25a42, 0.9); buoy(root, 'b2', 2.6, 14.2, 0xe0a92e, 0.85);
  return { fig: bake(root), lamps, rocks: [...rocks, [-4.6, -13.4, 2.6]] };
}

// ---------- Strudel ----------
function makeWhirls(cap) {
  const na = 30, nr = 9, P = [], Q = [], I = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = i / na * TAU, s = j / nr, sx = Math.sin(a), sz = Math.cos(a), h = 0.8660254 / Math.max(Math.abs(sx), Math.abs(sx) * 0.5 + Math.abs(sz) * 0.8660254), r = j === 0 ? h * 1.0 : (1 - s) ** 1.15 * 0.9 + 0.03; P.push(sx * r, j === 0 ? -0.17 : -0.1 - 0.85 * s ** 1.7, sz * r); Q.push(j === 0 ? 1 : r); }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(Q, 1)); g.setIndex(I);
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: beam.uTime, tWater: { value: textures().water } }, vertexShader: 'attribute float aR; varying float r; varying vec2 p; void main(){ r=aR; p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying float r; varying vec2 p; uniform float uTime; uniform sampler2D tWater; void main(){ float a=atan(p.y,p.x), l=log(max(length(p),.03)); float sw=a+l*2.6-uTime*3.2; float n=texture2D(tWater,vec2(sw*.4775,l*.45+uTime*.25)).r; float arm=smoothstep(.35,.95,.5+.5*sin(sw*3.)+(n-.45)*.9); vec3 c=mix(vec3(.004,.022,.05),vec3(.012,.10,.13),smoothstep(.05,.95,r)); c+=arm*vec3(.09,.24,.27)*smoothstep(.06,.55,r)*.8; c+=smoothstep(.80,.96,r+(n-.45)*.25)*vec3(.16,.30,.32)*.7; c+=vec3(.01,.20,.20)*smoothstep(.45,.2,r)*smoothstep(.04,.2,r)*arm; gl_FragColor=vec4(c,1.); ${OUT} }` });
  const q = new THREE.InstancedMesh(g, mat, cap); q.count = 0; q.visible = false; q.frustumCulled = false; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.name = 'whirls'; return q;
}

// Markierungen: Farbe, [Form 0 Ring | 1 Eckwinkel | 2 laufende Striche | 3 Ring mit Zacken, Füllung, Puls, Breite], Stärke
const MARK = {
  move: [0.36, 1.0, 0.50, 0, 0.26, 0.22, 0.075, 1], attack: [1.0, 0.055, 0.03, 3, 0.62, 0.35, 0.11, 1], select: [1.0, 0.50, 0.03, 0, 0.22, 0.12, 0.15, 1],
  target: [0.04, 0.85, 1.0, 1, 0.34, 0.25, 0.15, 1], own: [0.85, 0.92, 0.95, 0, 0.0, 0.0, 0.05, 0.42], hint: [1.0, 0.47, 0.03, 2, 0.10, 0.55, 0.12, 1],
};
const FX = ['flare', 'fog', 'oil', 'whirl'];

export function buildBoard({ tiles }) {
  const rng = rngOf(4711), n = tiles.length, group = new THREE.Group(); group.name = 'board';
  const T = buildTiles(tiles, rng), st = boardStatics(tiles, rng), J = st.fig.j;
  const sea = makeSea({ hole: 6.7, y: -0.5, rocks: st.rocks, reach: 46, dist: 'vec2 q=abs(p); return max(q.y,q.x*.8660254+q.y*.5)-7.05-.18*sin(p.x*3.6)*sin(p.y*3.1);' });
  const beams = makeBeams({ y0: 3.61, yCore: 2.5, len: 11, core: 0.12, spread: 0.055 }), whirls = makeWhirls(n), spr = makeSprites(720);
  group.add(T.mesh, st.fig.root, sea, whirls, beams, spr.mesh);
  const light = new Float32Array(n), mark = new Array(n).fill(null), style = new Array(n).fill(null), fx = new Array(n).fill(null), fa = new Float32Array(n * 4), seed = Float32Array.from(tiles, () => rng()), owner = new Float32Array(n), ownT = new Float32Array(n), sig = []; tiles.forEach((t, i) => t.signal && sig.push(i));
  const mist = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + rng() * 0.3, r = 12 + rng() * 9; mist.push([Math.cos(a) * r, 0.1, Math.sin(a) * r * 1.05, 3.6 + rng() * 2.4, 0.9 + rng() * 0.5, rng()]); }
  const ob = new THREE.Object3D(); let first = true;
  const api = {
    group, tileTop: 0, pickMesh: T.mesh,
    setTile(i, s) { if (s.light !== undefined) light[i] = s.light; if (s.mark !== undefined) mark[i] = s.mark; if (s.fx !== undefined) fx[i] = s.fx; },
    setSignalOwner(i, o) { ownT[i] = o === 'L' ? 1 : o === 'T' ? -1 : 0; },
    update(t, dt) {
      beam.uTime.value = t; const k = first ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 10); first = false; let dirty = false; const A = T.iA.array, Mk = T.iM.array, K = T.iK.array, O = T.iO.array;
      for (let i = 0; i < n; i++) {
        const q = i * 4, d = light[i] - A[q]; if (Math.abs(d) > 0.0005) { A[q] = Math.abs(d) < 0.004 ? light[i] : A[q] + d * k; dirty = true; }
        const w = MARK[mark[i]], ta = w ? w[7] : 0;
        if (w && style[i] !== mark[i]) { if (Mk[q + 3] < 0.12) { for (let c = 0; c < 3; c++) Mk[q + c] = w[c]; for (let c = 0; c < 4; c++) K[q + c] = w[3 + c]; style[i] = mark[i]; } else Mk[q + 3] -= Mk[q + 3] * Math.min(1, k * 2.2); dirty = true; }
        else if (Math.abs(ta - Mk[q + 3]) > 0.0005) { Mk[q + 3] = Math.abs(ta - Mk[q + 3]) < 0.004 ? ta : Mk[q + 3] + (ta - Mk[q + 3]) * k; dirty = true; }
        for (let f = 0; f < 4; f++) { const g = fx[i] === FX[f] ? 1 : 0, v = fa[q + f]; if (v !== g) { const nv = Math.abs(g - v) < 0.004 ? g : v + (g - v) * k * 0.8; fa[q + f] = nv; if (f === 3) { A[q + 1] = nv; dirty = true; } } }
        if (owner[i] !== ownT[i]) { owner[i] = Math.abs(ownT[i] - owner[i]) < 0.004 ? ownT[i] : owner[i] + (ownT[i] - owner[i]) * k * 0.6; const l = Math.max(owner[i], 0), s = Math.max(-owner[i], 0), z = 1 - l - s; O[q] = 0.10 * z + l * 1.25 + s * 0.62; O[q + 1] = 0.13 * z + l * 0.62 + s * 0.05; O[q + 2] = 0.13 * z + l * 0.10 + s * 0.72; dirty = true; }
      }
      if (dirty) { T.iA.needsUpdate = T.iM.needsUpdate = T.iK.needsUpdate = T.iO.needsUpdate = true; }
      J.lens.rotation.y = -beam.uPhi.value; for (let i = 0; i < 3; i++) { const b = J['b' + i]; b.position.y = -0.45 + Math.sin(t * 1.1 + i * 2) * 0.07; b.rotation.x = Math.sin(t * 0.9 + i) * 0.13; b.rotation.z = Math.cos(t * 0.75 + i * 1.7) * 0.13; }
      // Strudel
      let wc = 0; for (let i = 0; i < n; i++) { const a = fa[i * 4 + 3]; if (a < 0.02) continue; ob.position.set(tiles[i].x, -0.6 * (1 - a), tiles[i].z); ob.scale.set(0.965, a, 0.965); ob.updateMatrix(); whirls.setMatrixAt(wc++, ob.matrix); } if (wc || whirls.visible) { whirls.count = wc; whirls.visible = wc > 0; whirls.instanceMatrix.needsUpdate = true; }
      // Sprites
      spr.begin(); for (const c of mist) spr.push(2, c[0], c[1], c[2], c[3], c[4], c[5], 0.20, 0.14, 0.27, 0.30);
      for (const l of st.lamps) { spr.push(1, l[0], l[1], l[2], 0.75, 0.75, 0, 0.5, 1.0, 0.50, 0.12, 0, 0, 0, 0.4); spr.push(3, l[0], -0.12, l[2] - 0.2, 1.2, 1.0, 0.3, 0.5, 0.7, 0.35, 0.09); }
      for (let i = 0; i < 3; i++) { const b = J['b' + i], p = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.6 + i * 2.1)) ** 2; spr.push(1, b.position.x - b.rotation.z * 0.9, b.position.y + 0.88, b.position.z + b.rotation.x * 0.9, 0.9, 0.9, 0, p, 1.1, 0.5, 0.14, 0, 0, 0, 0.4); }
      const B = beam.uBeam.value; spr.push(1, 0, 3.61, 0, 1.15, 1.15, 0, 0.5 * B, 1.0, 0.52, 0.16, 0, 0, 0, 0.6); spr.push(1, 0, 3.61, 0, 0.4, 0.4, 0, 0.6 * B, 1.2, 0.85, 0.42, 0, 0, 0, 0.6); spr.push(1, 0.16, 0.78, 0.6, 0.4, 0.4, 0, 0.7, 1.0, 0.5, 0.14, 0, 0, 0, 0.3);
      for (const i of sig) { const o = owner[i], l = Math.max(o, 0), s = Math.max(-o, 0), z = 1 - l - s, x = tiles[i].x, zz = tiles[i].z - 0.7, sd = seed[i];
        if (z > 0.01) spr.push(0, x, 0.6, zz, 0.13, 0.17, sd, z * 0.55, 0.30, 0.37, 0.38, 0.12, 0.16, 0.17); if (l > 0.01) { spr.push(0, x, 0.58, zz, 0.27, 0.42 * l, sd, l, 1.5, 0.72, 0.13, 1.0, 0.22, 0.02); spr.push(1, x, 0.85, zz, 0.85, 0.85, 0, l * 0.38, 1.0, 0.42, 0.07, 0, 0, 0, 0.3); } if (s > 0.01) { spr.push(0, x, 0.58, zz, 0.27, 0.44 * s, sd, s, 0.08, 0.80, 0.85, 0.95, 0.04, 0.62); spr.push(1, x, 0.85, zz, 0.85, 0.85, 0, s * 0.40, 0.80, 0.08, 0.75, 0, 0, 0, 0.3); } }
      for (let i = 0; i < n; i++) { const q = i * 4, x = tiles[i].x, z = tiles[i].z, sd = seed[i]; let a = fa[q];
        if (a > 0.01) { const y = 2.15 + Math.sin(t * 1.7 + sd * 9) * 0.07 - (1 - a) * 1.4; spr.push(3, x, 0.03, z, 1.15, 1.15, sd, a * 0.5, 0.75, 0.34, 0.06); spr.push(4, x, y, z - 0.35, 0.60 * a, 0.60 * a, sd, a, 1.1, 0.55, 0.13, 0, 0, 0, 0.1); for (let e = 0; e < 3; e++) spr.push(5, x + Math.cos(e * 2.1 + sd * 6) * 0.45, 0.3, z + Math.sin(e * 2.1 + sd * 6) * 0.45, 0.045, 0.045, sd + e * 0.31, a, 1.6, 0.9, 0.3, 0, 0, 0, 1.6); }
        a = fa[q + 1]; if (a > 0.01) { for (let e = 0; e < 6; e++) { const an = e * 1.047 + sd * 6 + t * 0.12, r = e % 2 ? 0.62 : 0.48; spr.push(2, x + Math.cos(an) * r, 0.24, z + Math.sin(an) * r * 0.8, 0.70 * (0.6 + 0.4 * a), 0.36, sd + e * 0.17, a * 0.62, 0.105, 0.070, 0.215, 0, 0, 0, 0.25); } spr.push(3, x, 0.03, z, 0.95, 0.95, sd, a * 0.3, 0.10, 0.04, 0.26); }
        a = fa[q + 2]; if (a > 0.01) { spr.push(3, x, 0.03, z, 1.05, 1.05, sd, a * 0.65, 0.8, 0.15, 0.01); for (let e = 0; e < 9; e++) { const an = e * 0.698 + sd * 6, rr = e % 3 ? 0.62 : 0.42; spr.push(0, x + Math.cos(an) * rr, -0.04, z + Math.sin(an) * rr * 0.95, 0.30, (0.24 + 0.14 * ((e * 0.37 + sd) % 1)) * a, sd + e * 0.23, a * 0.9, 1.2, 0.40, 0.04, 0.85, 0.09, 0.005); } }
        a = fa[q + 3]; if (a > 0.01) for (let e = 0; e < 5; e++) { const an = e * 1.257 - t * 2.4; spr.push(6, x + Math.cos(an) * 0.78, -0.05, z + Math.sin(an) * 0.78, 0.07, 0.07, sd + e * 0.2, a * 0.6, 0.25, 0.42, 0.45, 0, 0, 0, 0.35); } }
      spr.end();
    },
  };
  return api;
}

// ---------- Arena ----------
function arenaFloor(kind) {
  const g = new THREE.CircleGeometry(11.75, 64); g.rotateX(-Math.PI / 2); const uTide = { value: 11 };
  const mat = stoneMaterial('floor_' + kind, {
    uniforms: { uTide }, fPars: 'uniform float uTide;' + HEXD + LIGHTCOL, lit: 'st_',
    fMain: `
      vec2 p=vW.xz, s=vec2(1.7320508,3.)*1.15, a=mod(p+s*.5,s)-s*.5, b=mod(p,s)-s*.5, h=dot(a,a)<dot(b,b)?a:b, id=p-h; h/=1.15; float R=length(p), hd=hexd(h), hs=fract(sin(dot(floor(id*3.+.5),vec2(12.99,78.23)))*4375.5);
      float B=beamLit(vW), L=smoothstep(.30,.70,B); st_=L; vec4 tx=texture2D(tStone,p*.23+hs*vec2(3.1,5.7)); tx.g=min(1.,tx.g+.032);
      vec3 gl; float inr=clamp(R/11.,0.,1.); vec3 c=tileCol(mix(-.94,.92,L),tx,p,.25+inr*.7,gl); c*=.58+.80*hs; gl*=.75+.5*hs; c=mix(c,c*mix(vec3(1.25,.8,1.),vec3(1.08,.95,.8),L),step(.6,fract(hs*7.3))); bump=(tx.ba-.5)*1.1;
      vec2 q=abs(h); vec2 e=q.x>q.x*.5+q.y*.8660254?vec2(sign(h.x),0.):vec2(.5*sign(h.x),.8660254*sign(h.y)); float bev=smoothstep(.86,.97,hd); bump+=e*bev*.75*step(hd,.975);
      float gap=smoothstep(.945,.975,hd); c*=1.-.85*gap; gl*=1.-.6*gap; gl+=gap*mix(vec3(.0,.035,.06),vec3(.20,.075,.008),L);
      float wR=max(fwidth(R),.012);
      #define LINE(x,w) (1.-smoothstep(w,w+wR,abs(x)))
      float ang=atan(p.y,p.x), orn=0.;
      ${kind === 'signal' ? 'orn=max(LINE(R-2.05,.035),LINE(R-2.45,.02)); float ro=cos(ang*8.); orn=max(orn,LINE(R-(3.35+.85*pow(abs(cos(ang*4.)),6.)*sign(1.)),.03)*step(2.4,R)); orn=max(orn,step(2.05,R)*step(R,2.45)*smoothstep(.80,.9,ro)); orn=max(orn,LINE(R-6.2,.025)); orn=max(orn,step(5.95,R)*step(R,6.2)*smoothstep(.90,.96,cos(ang*36.)));'
      : kind === 'home' ? 'float rg=step(2.1,R)*step(R,3.6), seg=fract(ang*18./6.2831853); vec4 wt=texture2D(tStone,vec2(seg*.35+floor(ang*18./6.2831853)*.31,R*.09)); c=mix(c,c*vec3(1.12,.86,.62)*(.6+.75*wt.r)*mix(.4,1.,smoothstep(.5,.44,abs(seg-.5))),rg); orn=max(LINE(R-2.1,.05),LINE(R-3.6,.05)); orn=max(orn,1.-smoothstep(.05,.075,length(vec2((seg-.5)*R*.349,R-3.4)))); orn=max(orn,LINE(R-6.4,.02));'
      : 'orn=LINE(R-2.05,.03); float sp=fract((ang+R*.42)*7./6.2831853); orn=max(orn,step(2.05,R)*step(R,4.1-.7*sp)*(1.-smoothstep(.02,.02+.12/R,abs(sp-.5)))); float pud=smoothstep(.40,.30,texture2D(tStone,p*.045+.2).r); c*=1.-.45*pud; bump*=1.-.8*pud; gl+=pud*mix(vec3(.0,.05,.06),vec3(.10,.06,.02),L)*(.5+texture2D(tWater,p*.2+uTime*.02).r);'}
      orn=max(orn,max(LINE(R-10.6,.05),LINE(R-10.9,.02))); c=mix(c,c*.35,orn); gl+=orn*mix(vec3(.02,.20,.30),vec3(.80,.34,.05),L)*.8;
      // scharfe, leuchtende Kante des Lichtkegels
      float ed=1.-abs(B-.5)*2.; ed=smoothstep(.35,1.,ed)*step(.7,R); gl+=ed*vec3(.95,.52,.16)*.75*uBeam;
      // nasser Saum vor der Flut
      float wet=smoothstep(uTide-1.6,uTide-.1,R); c*=1.-.45*wet; gl+=wet*.35*texture2D(tWater,p*.25+uTime*vec2(.03,.02)).g*mix(vec3(.02,.12,.14),vec3(.16,.11,.05),L);
      c*=mix(1.,.55,smoothstep(1.25,.65,R)); diffuseColor.rgb=c; glow=gl;`,
  });
  const f = new THREE.Mesh(g, mat); f.receiveShadow = true; f.name = 'floor'; return { mesh: f, uTide };
}
function makeTide() {
  const na = 96, nr = 9, P = [], I = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) P.push(i / na * TAU, j / nr, 0); for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const u = { uTide: { value: 11 }, uSurge: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U_BEAM(), ...u, tWater: { value: textures().water } },
    vertexShader: `uniform float uTide,uTime,uSurge; varying vec3 w; varying float d; void main(){ float a=position.x; float fr=uTide+.12+(.17+.22*uSurge)*(sin(uTime*1.35+sin(a*3.)*1.3)+.45*sin(a*7.+uTime*.9)+.3*sin(a*13.-uTime*1.7)); float r=mix(fr,13.,position.y*position.y*.55+position.y*.45); d=r-fr; float dp=smoothstep(0.,2.2,d); float y=.035+dp*(.13+.05*sin(r*2.6+uTime*1.8+a*2.)+.04*sin(a*9.-uTime*1.3))+uSurge*.22*exp(-pow((d-.55)/.35,2.)); y=mix(y,-.62,smoothstep(11.9,12.9,r)); vec4 W=modelMatrix*vec4(cos(a)*r,y,sin(a)*r,1.); w=W.xyz; gl_Position=projectionMatrix*viewMatrix*W; }`,
    fragmentShader: `uniform float uPhi,uTh,uBeam,uTime,uSurge; uniform vec2 uC; uniform sampler2D tWater; varying vec3 w; varying float d;
      void main(){ vec2 p=w.xz; float t=uTime,R=length(p); vec4 a=texture2D(tWater,p*.09+t*vec2(.012,.009)), b=texture2D(tWater,p*.27-t*vec2(.022,.016)); vec2 dr=p/max(R,.01); vec4 s=texture2D(tWater,p*.16-dr*t*-.05);
        vec3 N=normalize(vec3((a.b+b.b-1.)*1.1,1.,(a.a+b.a-1.)*1.1)),V=normalize(cameraPosition-w); float h=a.r*.5+b.r*.5;
        float k=dot(dr,vec2(cos(uPhi),sin(uPhi))),L=smoothstep(uTh-.09,uTh+.09,2.*k*k-1.)*uBeam;
        vec3 c=mix(vec3(.0015,.016,.026),vec3(.006,.070,.085),smoothstep(.2,.8,h)); c+=L*vec3(.17,.080,.010)*(.03+h*h*h*2.4); c+=pow(max(dot(N,normalize(V+normalize(vec3(.4,.8,.35)))),0.),220.)*vec3(.5,.7,.8)*.7;
        float q=d+(s.r-.45)*.55; float fo=smoothstep(.55,.02,q)*(.45+.75*smoothstep(.2,.75,b.g)); fo=max(fo,smoothstep(.14,.03,d)*.9); fo+=smoothstep(.72,1.,sin(q*3.4+t*1.7))*exp(-q*.42)*(.25+.75*smoothstep(.3,.8,b.g))*(.6+.6*uSurge); fo+=smoothstep(.72,1.,b.g)*.07*smoothstep(.3,.6,a.r)+smoothstep(11.5,12.0,R)*.16*b.g; fo=clamp(fo,0.,.95);
        c=mix(c,mix(vec3(.36,.60,.64),vec3(.95,.66,.33),L*.8),fo); float al=max(smoothstep(-.02,1.1,d)*.90,fo); gl_FragColor=vec4(c,1.); ${OUT} gl_FragColor.a=al*smoothstep(12.95,12.4,R); }` });
  const q = new THREE.Mesh(g, mat); q.frustumCulled = false; q.renderOrder = 3; q.name = 'tide'; return { mesh: q, u };
}
function beaconTower(root) {
  const st = M(0x46585b, { c2: 0xa9b8b2, r: 0.8 }); add(root, G.cyl(0.62, 0.7, 0.16, 8), st, [0, 0.06, 0]); add(root, G.cyl(0.5, 0.58, 0.16, 8), st, [0, 0.21, 0]);
  add(root, G.lathe([[0.42, 0.28], [0.40, 0.36], [0.30, 0.44], [0.24, 0.8], [0.235, 0.82]], 12), M(0xa32a20, { c2: 0xdb4532, r: 0.6 })); add(root, G.lathe([[0.235, 0.82], [0.215, 1.18]], 12), m.white); add(root, G.lathe([[0.215, 1.18], [0.205, 1.42], [0.34, 1.52], [0.36, 1.58], [0.2, 1.585]], 12), M(0xa32a20, { c2: 0xdb4532, r: 0.6 }));
  for (const y of [0.82, 1.18]) add(root, G.ring(0.235 - (y - 0.82) * 0.05, 0.025, 14, 5), m.brass, [0, y, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; add(root, G.ball(0.04, 6, 4), m.brass, [Math.sin(a) * 0.55, 0.3, Math.cos(a) * 0.55]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(root, G.cyl(0.018, 0.018, 0.52, 5), m.brass, [Math.sin(a) * 0.3, 1.84, Math.cos(a) * 0.3]); } add(root, G.ring(0.3, 0.018, 18, 4), m.brass, [0, 1.84, 0], [Math.PI / 2, 0, 0]);
  add(root, G.cyl(0.27, 0.27, 0.5, 12, true), M(0xffe2a8, { o: 0.16, r: 0.05, e: 0.3 }), [0, 1.84, 0]); add(root, G.lathe([[0.3, 2.08], [0.39, 2.08], [0.36, 2.13], [0.2, 2.24], [0.07, 2.30], [0.05, 2.34], [0.07, 2.37], [0, 2.42]], 14), M(0x7a5522, { c2: 0xd8a64a, m: 0.75, r: 0.35 }));
  const L = joint(root, 'lens', 0, 1.84, 0); fresnel(L, 0.165, 0.18);
}
const OBST = { // jeder Bauer bleibt innerhalb r und unter 1.6 Höhe
  pillar(p, r, rng) { const n = 6; for (let i = 0; i < n; i++) { const a = i / n * TAU + rng() * 0.4, d = i ? r * 0.55 : 0, h = i ? 0.45 + rng() * 0.75 : 1.5; add(p, G.cyl(r * 0.34, r * 0.38, h, 6), M(0x1f3338, { c2: i % 2 ? 0x6d8583 : 0x86a09a, r: 0.85 }), [Math.cos(a) * d, h / 2 - 0.03, Math.sin(a) * d], [(rng() - 0.5) * 0.1, rng(), (rng() - 0.5) * 0.1]); } for (let i = 0; i < 4; i++) { const a = rng() * TAU; rockAt(p, Math.cos(a) * r * 0.78, 0.04, Math.sin(a) * r * 0.78, r * 0.2, rng, i % 2 ? m.moss : m.rock); } },
  arch(p, r, rng) { rockAt(p, 0, 0.35, 0, r * 0.72, rng, m.rock, 1.05, 2); rockAt(p, r * 0.3, 0.9, -r * 0.1, r * 0.42, rng, m.rock, 0.95); rockAt(p, -r * 0.5, 0.15, r * 0.35, r * 0.4, rng, m.rockWet); add(p, G.noise(G.dome(r * 0.4, 10, 4), 0.04, 7, 2), m.moss, [-r * 0.12, 0.82, 0.02], [0.1, 0, 0.35], [1, 0.45, 1]); for (let i = 0; i < 7; i++) { const a = rng() * TAU; add(p, G.cone(0.07, 0.08, 6), m.bone, [Math.cos(a) * r * 0.68, 0.18 + rng() * 0.25, Math.sin(a) * r * 0.68], [Math.sin(a), 0, -Math.cos(a)]); } },
  coral(p, r, rng) { rockAt(p, 0, 0.02, 0, r * 0.8, rng, m.rockWet, 0.5); branchCoral(p, 0, 0.2, -r * 0.1, 1.15, rng, m.coral, m.cy, 6); tubeSponge(p, -r * 0.45, 0.12, r * 0.25, 0.8, rng, m.plum, 4); brainCoral(p, r * 0.45, 0.12, r * 0.3, r * 0.36, rng, m.tealC); branchCoral(p, r * 0.4, 0.12, -r * 0.4, 0.55, rng, m.plum, m.mg, 4); },
  mast(p, r, rng) { const g = new THREE.Group(); g.rotation.set(0.12, 0, 0.16); p.add(g); add(g, G.lathe([[r * 0.42, -0.1], [r * 0.40, 0.7], [r * 0.38, 1.15]], 10), m.wood); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, h = 0.12 + rng() * 0.28; add(g, G.cone(r * 0.15, h, 4), m.wood2, [Math.cos(a) * r * 0.27, 1.13 + h / 2, Math.sin(a) * r * 0.27]); } for (const y of [0.25, 0.85]) add(g, G.cyl(r * 0.43, r * 0.43, 0.09, 12, true), m.iron, [0, y, 0]); for (let i = 0; i < 4; i++) add(g, G.ring(r * 0.43, 0.035, 14, 5), m.rope, [0, 0.46 + i * 0.065, 0], [Math.PI / 2 + 0.05 * (i % 2 ? 1 : -1), 0, 0]); add(p, G.cyl(0.08, 0.09, r * 1.5, 7), m.woodD, [r * 0.1, 0.1, r * 0.62], [0, 0.2, Math.PI / 2]); barrel(p, -r * 0.55, 0.26, -r * 0.45, 0.62, [0, 0, 0.05]); const c = new THREE.PlaneGeometry(1.0, 0.8, 6, 4); G.warp(c, v => { v.z = Math.sin(v.x * 7) * 0.06 - v.y * 0.35; }); add(p, c, m.cloth, [r * 0.35, 0.22, r * 0.32], [-0.9, 0.4, 0]); },
  crates(p, r, rng) { const s = r * 0.8; crate(p, -s * 0.42, s * 0.42, -s * 0.15, s * 0.84, 0.2); crate(p, s * 0.5, s * 0.33, s * 0.12, s * 0.66, -0.35); crate(p, -s * 0.3, s * 1.14, -s * 0.12, s * 0.58, 0.7); barrel(p, s * 0.05, 0.25, s * 0.78, 0.62); add(p, G.ring(0.15, 0.05, 12, 5), m.rope, [s * 0.55, s * 0.70, s * 0.1], [Math.PI / 2, 0, 0]); },
  anchor(p, r, rng) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; rockAt(p, Math.cos(a) * r * 0.42, 0.06, Math.sin(a) * r * 0.42, r * 0.38, rng, i % 2 ? m.rock : m.rockWet, 0.8); } const g = new THREE.Group(); g.position.set(0, 1.2, 0); g.rotation.set(-0.12, rng() * 0.8 - 0.4, Math.PI - 0.22); p.add(g); const k = m.ironL, R = r * 0.62; add(g, G.cyl(0.07, 0.095, 1.35, 8), k, [0, 0.5, 0]); const arc = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.08 + 0.84 * i / 8); arc.push([Math.cos(a) * R, 0.12 - Math.sin(a) * 0.42 + 0.12, 0]); } add(g, G.tube(arc, u => 0.09 - 0.05 * Math.abs(u - 0.5), 12, 7), k); for (const s of [1, -1]) add(g, G.plate([[-0.13, -0.04], [0.13, -0.04], [0, 0.2]], 0.05, 0.015), k, [s * R * 0.95, 0.12, 0], [0, 0, s * -0.35]); add(g, G.cyl(0.045, 0.045, r * 0.95, 7), m.wood2, [0, 0.95, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) { const a = -0.6 + i * 0.42; add(p, G.ring(0.09, 0.028, 8, 4), k, [Math.cos(a) * r * 0.8, 0.10, Math.sin(a) * r * 0.8], [Math.PI / 2 * (i % 2 ? 0.9 : 0.35), a, 0], [1, 1.35, 1]); } },
};
function placeObstacles(rng, kind) {
  const want = 6 + Math.floor(rng() * 3), P = [{ x: 0, z: 0, r: 0.7 }], pool = kind === 'home' ? ['crates', 'mast', 'anchor', 'pillar', 'arch', 'coral'] : kind === 'signal' ? ['pillar', 'arch', 'anchor', 'coral', 'crates', 'mast'] : ['coral', 'arch', 'pillar', 'mast', 'anchor', 'coral'];
  for (let tries = 0; tries < 6000 && P.length <= want; tries++) { // Abstand Kante-Kante mindestens 1.85; Einstiege bleiben frei
    const r = 0.62 + rng() * 0.26, a = rng() * TAU, d = Math.sqrt(9 + rng() * 60), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x, z - 8) < 2.3 + r || Math.hypot(x, z + 8) < 2.3 + r) continue; if (P.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 1.85)) continue;
    P.push({ x, z, r, type: pool[(P.length - 1) % pool.length] });
  }
  return P;
}

export function buildArena({ seed = 1, kind = 'reef' } = {}) {
  const rng = rngOf((seed * 2654435761) | 0), group = new THREE.Group(), root = new THREE.Group(); group.name = 'arena';
  const obs = placeObstacles(rng, kind); beaconTower(root); const lamps = [];
  for (const o of obs) if (o.type) { const g = new THREE.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = o.type === 'anchor' ? 0 : rng() * TAU; root.add(g); OBST[o.type](g, o.r, rng); }
  // Randsteine, Felsflanke, Pfosten mit Ketten
  add(root, G.cyl(11.8, 12.5, 1.2, 40, true), m.rockWet, [0, -0.66, 0]);
  const N = 44; for (let i = 0; i < N; i++) { const a = i / N * TAU, h = 0.16 + rng() * 0.09; add(root, cbox(0.5, h + 0.3, 1.52 + rng() * 0.1), M(0x24383c, { c2: rng() < 0.5 ? 0x73898a : 0x5c7476, r: 0.85 }), [Math.cos(a) * 11.75, h / 2 - 0.17, Math.sin(a) * 11.75], [0, -a, (rng() - 0.5) * 0.06]); }
  for (let i = 0; i < 46; i++) { const a = i / 46 * TAU + rng() * 0.1; rockAt(root, Math.cos(a) * 12.35, -0.5, Math.sin(a) * 12.35, 0.35 + rng() * 0.28, rng, rng() < 0.2 ? m.moss : m.rock, 0.75); }
  const posts = []; for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, x = Math.cos(a) * 11.95, z = Math.sin(a) * 11.95, tribe = kind === 'home' ? 0 : kind === 'reef' ? 1 : i % 2; posts.push([x, z]);
    if (tribe) { rockAt(root, x, 0, z, 0.34, rng, m.rockWet); i % 3 ? branchCoral(root, x, 0.1, z, 0.75, rng, i % 2 ? m.coral : m.plum, i % 2 ? m.cy : m.mg, 4) : tubeSponge(root, x, 0.1, z, 0.8, rng, m.plum, 4); lamps.push([x, 0.75, z, 1]); }
    else { add(root, G.cyl(0.11, 0.14, 0.95, 8), m.woodD, [x, 0.35, z]); add(root, G.cyl(0.15, 0.15, 0.06, 8), m.brass, [x, 0.8, z]); add(root, G.cyl(0.085, 0.085, 0.16, 8), m.warm, [x, 0.92, z]); add(root, G.cone(0.15, 0.13, 8), m.brass, [x, 1.06, z]); lamps.push([x, 0.92, z, 0]); } }
  for (let i = 0; i < 12; i++) { const a = posts[i], b = posts[(i + 1) % 12]; add(root, rope([[a[0], 0.55, a[1]], [(a[0] + b[0]) / 2 * 1.02, 0.12, (a[1] + b[1]) / 2 * 1.02], [b[0], 0.55, b[1]]], 0.035, 8), m.rope); }
  const rocks = []; for (let i = 0; i < 8; i++) { const a = (i + rng() * 0.6) / 8 * TAU, d = 15.5 + rng() * 4; const r = 0.9 + rng() * 0.7, x = Math.cos(a) * d, z = Math.sin(a) * d; skerry(root, x, z, r * 0.85, rng, 4); rocks.push([x, z, r]); }
  const fig = bake(root), floor = arenaFloor(kind), tide = makeTide(), beams = makeBeams({ y0: 1.84, yCore: 1.35, len: 11.2, core: 0.1, spread: 0.03, start: 0.25, power: 0.75 }), spr = makeSprites(160);
  const sea = makeSea({ hole: 11.6, y: -0.55, rocks, reach: 52, dist: 'return length(p)-12.45;' }); group.add(floor.mesh, fig.root, sea, tide.mesh, beams, spr.mesh);
  const mist = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rng() * 0.3, r = 16 + rng() * 5; mist.push([Math.cos(a) * r, 0.2, Math.sin(a) * r, 3.6 + rng() * 2, 1 + rng() * 0.4, rng()]); }
  let cur = 11, surge = 0;
  return {
    group, obstacles: obs.map(({ x, z, r }) => ({ x, z, r })),
    update(t, dt, { tide: td = 11 } = {}) {
      beam.uTime.value = t; dt = Math.min(dt, 0.1); const d = td - cur; cur += d * (1 - Math.exp(-dt * 4)); const want = clamp(-d * 1.6 + (td < 10.95 ? 0.22 : 0), 0, 1); surge += (want - surge) * (1 - Math.exp(-dt * (want > surge ? 7 : 1.2)));
      tide.u.uTide.value = cur; tide.u.uSurge.value = surge; floor.uTide.value = cur; fig.j.lens.rotation.y = -beam.uPhi.value;
      spr.begin(); for (const c of mist) spr.push(2, c[0], c[1], c[2], c[3], c[4], c[5], 0.2, 0.14, 0.27, 0.30);
      const B = beam.uBeam.value; spr.push(1, 0, 1.84, 0, 1.0, 1.0, 0, 0.7 * B, 1.15, 0.7, 0.28, 0, 0, 0, 0.5); spr.push(1, 0, 1.84, 0, 0.38, 0.38, 0, 0.85 * B, 1.6, 1.25, 0.8, 0, 0, 0, 0.5);
      for (const l of lamps) l[3] ? spr.push(1, l[0], l[1], l[2], 0.75, 0.75, 0, 0.42, 0.08, 0.62, 0.60, 0, 0, 0, 0.4) : spr.push(1, l[0], l[1], l[2], 0.8, 0.8, 0, 0.75, 1.0, 0.52, 0.14, 0, 0, 0, 0.4);
      if (cur < 10.9) for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = cur + 0.35 + (i % 5) * 0.12; spr.push(6, Math.cos(a) * r, 0.08, Math.sin(a) * r, 0.07 + (i % 3) * 0.03, 0.07 + (i % 3) * 0.03, i * 0.137, 0.35 + 0.6 * surge, 0.6, 0.85, 0.88, 0, 0, 0, 0.25 + 0.7 * surge); }
      spr.end();
    },
    dispose() { const seen = new Set(); group.traverse(o => { if (!o.isMesh) return; for (const q of [o.geometry, o.material]) if (!seen.has(q)) { seen.add(q); q.dispose(); } }); group.removeFromParent(); },
  };
}
