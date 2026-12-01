import * as THREE from 'three';

// ---------- constants ----------
const W = 1080, DUR = 60, SHOT = 6, XF = 0.8;
const C = { bg0: '#060C1A', bg1: '#14305C', cyan: '#38E1FF', coral: '#FF6B6B', amber: '#FFC24B', ink: '#F2F5FA', muted: '#8FA3C7' };
const FONT = '"Space Grotesk", system-ui, sans-serif';

// event times shared by picture and sound
const EV = {
  boundaries: [6, 12, 18, 24, 30, 36, 42, 48, 54],
  tok: [12 + 2.142, 12 + 4.998],
  zip: 18.45,
  steps: Array.from({ length: 12 }, (_, i) => 24.5 + i * 0.42),
  pops: [48.4, 48.9, 49.4],
  bell: 54.35,
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeOut = x => 1 - Math.pow(1 - clamp(x), 3);
const easeBack = x => { x = clamp(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- renderer ----------
const glCanvas = document.createElement('canvas');
glCanvas.width = glCanvas.height = W;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, W, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const out = document.getElementById('stage');
out.width = out.height = W;
const ctx = out.getContext('2d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xcdefff, 0x1b2550, 1.6));
const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(6, 9, 12); scene.add(key);
const rim = new THREE.DirectionalLight(0x38e1ff, 1.4); rim.position.set(-9, -3, -8); scene.add(rim);

const SPH = new THREE.SphereGeometry(1, 40, 24);
const CYL = new THREE.CylinderGeometry(0.13, 0.13, 1, 16);
const CYL_THIN = new THREE.CylinderGeometry(0.1, 0.1, 1, 10);
const CONE = new THREE.ConeGeometry(0.36, 0.65, 24);
const Y = new THREE.Vector3(0, 1, 0);
const dummy = new THREE.Object3D();
const col = h => new THREE.Color(h);

function mat(color, glow = 0.15, base = 1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.08, emissive: color, emissiveIntensity: glow, transparent: true });
  m.userData.base = base; return m;
}

// ---------- elements ----------
const elements = [];
function element(a, b, build) {
  const el = { a, b, g: new THREE.Group(), mats: [], update: () => {} };
  scene.add(el.g); build(el); elements.push(el); return el;
}
function winAlpha(a, b, t) {
  const fin = a <= 0 ? 1 : clamp((t - (a - XF / 2)) / XF);
  const fout = b >= DUR ? 1 : clamp(((b + XF / 2) - t) / XF);
  return ease(fin) * ease(fout);
}
function makeArrow(m) {
  const g = new THREE.Group();
  const cyl = new THREE.Mesh(CYL, m), cone = new THREE.Mesh(CONE, m);
  g.add(cyl, cone);
  g.setLen = L => { cyl.scale.set(1, Math.max(L, 0.01), 1); cyl.position.y = L / 2; cone.position.y = L + 0.32; };
  g.setDir = v => g.quaternion.setFromUnitVectors(Y, v.clone().normalize());
  return g;
}
function setBond(mesh, i, p1, p2, s = 1) {
  const d = new THREE.Vector3().subVectors(p2, p1); const L = d.length();
  dummy.position.copy(p1).addScaledVector(d, 0.5);
  dummy.quaternion.setFromUnitVectors(Y, d.normalize());
  dummy.scale.set(s, L, s); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
}
const proj = {};
function project(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * W }; }

// background dust (whole film)
element(0, DUR, el => {
  const R = rng(3), n = 500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 70 + R() * 50, th = R() * Math.PI * 2, ph = Math.acos(2 * R() - 1);
    pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const m = new THREE.PointsMaterial({ size: 1.1, map: new THREE.CanvasTexture(c), color: col(C.cyan), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.userData.base = 0.55; el.mats.push(m);
  const pts = new THREE.Points(geo, m); el.g.add(pts);
  el.update = t => { pts.rotation.y = t * 0.02; pts.rotation.x = t * 0.008; };
});

// ---------- shot 1: atom cluster (0-6) ----------
element(0, 6, el => {
  const R = rng(11), P = [], rad = [], colr = [];
  while (P.length < 72) {
    const v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(6.5);
    if (v.length() > 6.5 || P.some(p => p.distanceTo(v) < 1.7)) continue;
    P.push(v); rad.push(0.55 + R() * 0.3);
    const k = R(); colr.push(k < 0.5 ? C.cyan : k < 0.75 ? C.coral : C.ink);
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, P.length);
  P.forEach((_, i) => atoms.setColorAt(i, col(colr[i])));
  const pairs = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (P[i].distanceTo(P[j]) < 2.25) pairs.push([i, j]);
  const bm = mat(C.muted, 0.1, 0.7); el.mats.push(bm);
  const bonds = new THREE.InstancedMesh(CYL_THIN, bm, pairs.length);
  const ph = P.map(() => [R() * 6, R() * 6, R() * 6, 1.5 + R() * 2]);
  el.g.add(atoms, bonds);
  const cur = P.map(p => p.clone());
  el.update = t => {
    el.g.rotation.set(0.25 + t * 0.05, t * 0.32, 0);
    el.g.position.y = 2.2;
    P.forEach((p, i) => {
      const f = ph[i][3];
      cur[i].set(p.x + 0.14 * Math.sin(f * t * 3 + ph[i][0]), p.y + 0.14 * Math.sin(f * t * 3.3 + ph[i][1]), p.z + 0.14 * Math.sin(f * t * 2.7 + ph[i][2]));
      const s = rad[i] * easeBack((t - i * 0.006) / 0.5 + 0.6);
      dummy.position.copy(cur[i]); dummy.quaternion.identity(); dummy.scale.setScalar(s); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
    });
    pairs.forEach(([i, j], k) => setBond(bonds, k, cur[i], cur[j]));
    atoms.instanceMatrix.needsUpdate = true; bonds.instanceMatrix.needsUpdate = true;
  };
});

// ---------- shot 2: jiggling water (6-12) ----------
element(6, 12, el => {
  const R = rng(21), mO = mat(C.coral, 0.2), mH = mat(C.ink, 0.1); el.mats.push(mO, mH);
  const mols = [];
  for (let i = 0; i < 42; i++) {
    const g = new THREE.Group();
    const o = new THREE.Mesh(SPH, mO); o.scale.setScalar(0.9);
    const h1 = new THREE.Mesh(SPH, mH); h1.scale.setScalar(0.52); h1.position.set(0.99, 0.77, 0);
    const h2 = h1.clone(); h2.position.x = -0.99;
    g.add(o, h1, h2); el.g.add(g);
    mols.push({ g, c: new THREE.Vector3(-16 + R() * 32, -5 + R() * 15, -13 + R() * 16), p: [0, 0, 0, 0, 0, 0].map(() => R() * 6.28), f: [0, 0, 0].map(() => 2 + R() * 3), w: [0, 0, 0].map(() => (R() - 0.5) * 3) });
  }
  el.update = t => {
    mols.forEach(m => {
      m.g.position.set(m.c.x + 0.45 * Math.sin(m.f[0] * t + m.p[0]), m.c.y + 0.45 * Math.sin(m.f[1] * t + m.p[1]), m.c.z + 0.45 * Math.sin(m.f[2] * t + m.p[2]));
      m.g.rotation.set(m.p[3] + m.w[0] * t, m.p[4] + m.w[1] * t, m.p[5] + m.w[2] * t);
    });
  };
});

// ---------- shot 3: push and pull (12-18) ----------
element(12, 18, el => {
  const mA = mat(C.cyan, 0.2), mB = mat(C.coral, 0.2), mS = mat(C.ink, 0.15, 0.85), mF = mat(C.amber, 0.35); el.mats.push(mA, mB, mS, mF);
  const A = new THREE.Mesh(SPH, mA), B = new THREE.Mesh(SPH, mB); A.scale.setScalar(1.5); B.scale.setScalar(1.5);
  const fa = makeArrow(mF), fb = makeArrow(mF);
  const spring = new THREE.Mesh(new THREE.BufferGeometry(), mS);
  el.g.add(A, B, fa, fb, spring);
  class Helix extends THREE.Curve {
    constructor(x1, x2) { super(); this.x1 = x1; this.x2 = x2; }
    getPoint(s, tg = new THREE.Vector3()) { const a = s * 7 * Math.PI * 2; return tg.set(lerp(this.x1, this.x2, s), 0.5 * Math.cos(a), 0.5 * Math.sin(a)); }
  }
  el.update = t => {
    const u = t - 12, y = 1.4;
    const d = 6.5 + 2.0 * Math.sin(2.2 * u);
    el.g.position.y = y;
    A.position.set(-d / 2, 0, 0); B.position.set(d / 2, 0, 0);
    spring.geometry.dispose();
    spring.geometry = new THREE.TubeGeometry(new Helix(-d / 2 + 1.3, d / 2 - 1.3), 220, 0.08, 8, false);
    const s = Math.sign(d - 6.5) || 1, L = 0.3 + 1.7 * Math.abs(d - 6.5) / 2.0;
    const dirA = new THREE.Vector3(s, 0, 0), dirB = new THREE.Vector3(-s, 0, 0);
    // arrows sit on the outside of each atom when pushing, inside-pointing when pulling
    fa.setDir(dirA); fa.setLen(L); fa.position.set(-d / 2 + (s > 0 ? -1.5 - L - 0.65 : -1.6), 0, 0);
    fb.setDir(dirB); fb.setLen(L); fb.position.set(d / 2 + (s > 0 ? 1.5 + L + 0.65 : 1.6), 0, 0);
    fa.position.y = fb.position.y = 0;
    fa.position.z = fb.position.z = 0;
    fa.visible = fb.visible = L > 0.35;
  };
});

// ---------- shot 4: F = ma (18-24) ----------
element(18, 24, el => {
  const mA = mat(C.cyan, 0.25), mF = mat(C.amber, 0.35), mV = mat(C.ink, 0.15), mD = mat(C.cyan, 0.3, 0.6); el.mats.push(mA, mF, mV, mD);
  const atom = new THREE.Mesh(SPH, mA); atom.scale.setScalar(1.3);
  const fArr = makeArrow(mF), vArr = makeArrow(mV);
  const N = 60, dots = new THREE.InstancedMesh(SPH, mD, N);
  el.g.add(atom, fArr, vArr, dots);
  const p0 = new THREE.Vector3(-8, 3, 0), v0 = new THREE.Vector3(16 / 5.2, -2.6, 0), acc = new THREE.Vector3(0, 1.0, 0);
  const posAt = s => p0.clone().addScaledVector(v0, s).addScaledVector(acc, 0.5 * s * s);
  el.update = t => {
    const s = clamp(t - 18 - 0.4, 0, 5.2);
    const p = posAt(s), v = v0.clone().addScaledVector(acc, s);
    atom.position.copy(p);
    fArr.position.copy(p).add(new THREE.Vector3(0, 1.4, 0)); fArr.setDir(acc); fArr.setLen(1.6);
    vArr.position.copy(p).addScaledVector(v.clone().normalize(), 1.4); vArr.setDir(v); vArr.setLen(0.5 + v.length() * 0.45);
    for (let i = 0; i < N; i++) {
      const si = (i / (N - 1)) * 5.2; const on = si < s - 0.35;
      dummy.position.copy(posAt(si)); dummy.scale.setScalar(on ? 0.13 : 0); dummy.quaternion.identity(); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix);
    }
    dots.instanceMatrix.needsUpdate = true;
  };
});

// ---------- shot 5: time steps (24-30) ----------
const STEP_X = i => -7.5 + i * (15 / 12);
const STEP_P = i => new THREE.Vector3(STEP_X(i), 1.2 * Math.sin(STEP_X(i) * 0.55) + 0.6, 0);
function stepCount(t) { return EV.steps.filter(s => s <= t).length; }
element(24, 30, el => {
  const mA = mat(C.cyan, 0.25); el.mats.push(mA);
  const atom = new THREE.Mesh(SPH, mA); atom.scale.setScalar(1.0); el.g.add(atom);
  const ghosts = [];
  for (let i = 0; i < 12; i++) { const m = mat(C.cyan, 0.2, 0); el.mats.push(m); const g = new THREE.Mesh(SPH, m); g.scale.setScalar(0.75); g.position.copy(STEP_P(i)); el.g.add(g); ghosts.push(g); }
  const mL = mat(C.muted, 0.1, 0.5); el.mats.push(mL);
  const links = new THREE.InstancedMesh(CYL_THIN, mL, 12); el.g.add(links);
  el.update = t => {
    const n = stepCount(t);
    const k = n === 0 ? 0 : easeOut((t - EV.steps[n - 1]) / 0.16);
    atom.position.copy(STEP_P(Math.max(n - 1, 0))).lerp(STEP_P(n), n === 0 ? 0 : k);
    ghosts.forEach((g, i) => { g.material.userData.base = i < n ? 0.35 : 0; });
    for (let i = 0; i < 12; i++) {
      if (i < n) setBond(links, i, STEP_P(i), i === n - 1 ? atom.position : STEP_P(i + 1), 0.5);
      else { dummy.scale.setScalar(0); dummy.updateMatrix(); links.setMatrixAt(i, dummy.matrix); }
    }
    links.instanceMatrix.needsUpdate = true;
  };
});

// ---------- shot 6: repeat loop (30-36) ----------
const ringAngle = u => 2 * Math.PI * (0.25 * u + 0.11 * u * u * u);
element(30, 36, el => {
  const mR = mat(C.cyan, 0.3, 0.9), mB = mat(C.amber, 0.5), mN = mat(C.ink, 0.15); el.mats.push(mR, mB, mN);
  const Rr = 4.2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(Rr, 0.14, 16, 160), mR);
  const nL = new THREE.Mesh(SPH, mN), nR = new THREE.Mesh(SPH, mN); nL.scale.setScalar(0.7); nR.scale.setScalar(0.7);
  nL.position.set(-Rr, 0, 0); nR.position.set(Rr, 0, 0);
  const head1 = new THREE.Mesh(CONE, mR), head2 = new THREE.Mesh(CONE, mR);
  head1.position.set(0, Rr, 0); head1.rotation.z = -Math.PI / 2; head2.position.set(0, -Rr, 0); head2.rotation.z = Math.PI / 2;
  const beads = [];
  for (let i = 0; i < 9; i++) { const m = mat(C.amber, 0.5, 1 - i * 0.11); el.mats.push(m); const b = new THREE.Mesh(SPH, i === 0 ? mB : m); b.scale.setScalar(0.5 - i * 0.03); beads.push(b); }
  const holder = new THREE.Group(); holder.add(ring, nL, nR, head1, head2, ...beads); el.g.add(holder);
  el.update = t => {
    const u = t - 30;
    holder.position.y = 0.3; holder.rotation.x = -0.25; holder.rotation.y = 0.15 * Math.sin(u * 0.6);
    const w = 0.04 + 0.02 * u * u;
    beads.forEach((b, i) => { const a = Math.PI - ringAngle(u) + i * w; b.position.set(Rr * Math.cos(a), Rr * Math.sin(a), 0); });
    holder.updateMatrixWorld(true);
    proj.nodeL = project(nL.getWorldPosition(new THREE.Vector3()));
    proj.nodeR = project(nR.getWorldPosition(new THREE.Vector3()));
  };
});

// ---------- shots 7-8: liquid box + Li ion (36-48) ----------
const BOX = 14;
const liPath = (() => {
  const R = rng(44), pts = [new THREE.Vector3(-4, -3.5, 2)];
  for (let i = 0; i < 26; i++) {
    const p = pts[pts.length - 1].clone().add(new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(1.5));
    p.clampScalar(-5.6, 5.6); pts.push(p);
  }
  return new THREE.CatmullRomCurve3(pts);
})();
const liParam = t => clamp((t - 42.3) / 5.3);
element(36, 48, el => {
  const R = rng(37), n = 230;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.08, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, n);
  const P = [], ph = [];
  for (let i = 0; i < n; i++) {
    P.push(new THREE.Vector3((R() - 0.5) * 12, (R() - 0.5) * 12, (R() - 0.5) * 12));
    ph.push([R() * 6.28, R() * 6.28, R() * 6.28, 1.5 + R() * 2.5]);
    atoms.setColorAt(i, col(i % 2 ? C.cyan : C.coral));
  }
  const mE = mat(C.cyan, 0.6, 0.8); el.mats.push(mE);
  const edges = new THREE.InstancedMesh(CYL_THIN, mE, 12);
  const h = BOX / 2, corners = [];
  for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) corners.push(new THREE.Vector3(x, y, z));
  let k = 0;
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (corners[i].distanceTo(corners[j]) === BOX) setBond(edges, k++, corners[i], corners[j], 0.7);
  const mLi = mat(C.amber, 0.45); el.mats.push(mLi);
  const li = new THREE.Mesh(SPH, mLi); li.scale.setScalar(0.75);
  const mT = mat(C.amber, 0.6, 0.9); el.mats.push(mT);
  const NT = 200, trail = new THREE.InstancedMesh(SPH, mT, NT);
  el.g.add(atoms, edges, li, trail);
  el.update = t => {
    const dim = 1 - 0.72 * ease((t - 42.1) / 0.9);
    m.userData.base = dim; mE.userData.base = 0.4 + 0.4 * dim;
    for (let i = 0; i < n; i++) {
      const f = ph[i][3], p = P[i];
      dummy.position.set(p.x + 0.55 * Math.sin(f * t + ph[i][0]), p.y + 0.55 * Math.sin(f * 1.1 * t + ph[i][1]), p.z + 0.55 * Math.sin(f * 0.9 * t + ph[i][2]));
      dummy.scale.setScalar(0.52); dummy.quaternion.identity(); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
    }
    atoms.instanceMatrix.needsUpdate = true;
    const q = liParam(t), jig = 1 - ease((t - 41.8) / 0.6);
    li.position.copy(liPath.getPointAt(q)).add(new THREE.Vector3(Math.sin(t * 5), Math.sin(t * 5.7 + 1), Math.sin(t * 4.3 + 2)).multiplyScalar(0.4 * jig));
    for (let i = 0; i < NT; i++) {
      const s = i / (NT - 1); dummy.position.copy(liPath.getPointAt(s)); dummy.scale.setScalar(s <= q ? 0.12 : 0); dummy.updateMatrix(); trail.setMatrixAt(i, dummy.matrix);
    }
    trail.instanceMatrix.needsUpdate = true;
  };
});

// ---------- shot 9: applications (48-54) ----------
element(48, 54, el => {
  const mC = mat(C.cyan, 0.2), mI = mat(C.ink, 0.15), mA = mat(C.amber, 0.35), mR = mat(C.coral, 0.2), mBd = mat(C.muted, 0.1, 0.6);
  el.mats.push(mC, mI, mA, mR, mBd);
  // battery
  const bat = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.8, 48), mC);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.33, 1.33, 1.0, 48), mA); band.position.y = 1.0;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 32), mI); cap.position.y = 2.1;
  bat.add(body, band, cap); bat.rotation.z = 0.25;
  // capsule
  const pill = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, 1.4, 12, 32), mR); top.scale.y = 1;
  const clip = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.03, 1.9, 48, 1), mI); clip.position.y = -0.95;
  const bot = new THREE.Mesh(new THREE.SphereGeometry(1.03, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mI); bot.position.y = -1.9;
  pill.add(top, clip, bot); pill.rotation.z = -0.6;
  // crystal
  const cry = new THREE.Group(); const sp = 1.15, lat = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const a = new THREE.Mesh(SPH, (i + j + k + 3) % 2 ? mC : mR); a.scale.setScalar(0.36); a.position.set(i * sp, j * sp, k * sp); cry.add(a); lat.push(a.position);
  }
  const pairs = []; lat.forEach((p, i) => lat.forEach((q, j) => { if (j > i && Math.abs(p.distanceTo(q) - sp) < 1e-3) pairs.push([p, q]); }));
  const bonds = new THREE.InstancedMesh(CYL_THIN, mBd, pairs.length); pairs.forEach(([p, q], i) => setBond(bonds, i, p, q, 0.8)); cry.add(bonds);
  const icons = [bat, pill, cry]; icons.forEach((g, i) => { g.position.set((i - 1) * 6, 1.6, 0); el.g.add(g); });
  el.update = t => {
    icons.forEach((g, i) => {
      g.scale.setScalar(Math.max(0.001, easeBack((t - EV.pops[i] + 0.05) / 0.45)));
      g.rotation.y = (t - 48) * 0.8 + i;
      if (i === 2) g.rotation.x = 0.5 + (t - 48) * 0.3;
    });
  };
});

// ---------- shot 10: end card ring (54-60) ----------
element(54, DUR, el => {
  const R = rng(55), n = 26, mats = [mat(C.cyan, 0.25), mat(C.coral, 0.25), mat(C.amber, 0.35)];
  el.mats.push(...mats);
  const atoms = [];
  for (let i = 0; i < n; i++) {
    const a = new THREE.Mesh(SPH, mats[i % 3]); a.scale.setScalar(0.5);
    atoms.push({ a, from: new THREE.Vector3((R() - 0.5) * 34, (R() - 0.5) * 26, -10 + R() * 14) }); el.g.add(a);
  }
  const mol = new THREE.Group(), mO = mats[1], mH = mat(C.ink, 0.15); el.mats.push(mH);
  const o = new THREE.Mesh(SPH, mO); o.scale.setScalar(1.0);
  const h1 = new THREE.Mesh(SPH, mH); h1.scale.setScalar(0.58); h1.position.set(1.1, 0.85, 0); const h2 = h1.clone(); h2.position.x = -1.1;
  mol.add(o, h1, h2); el.g.add(mol);
  el.update = t => {
    const u = t - 54, k = ease(u / 1.8);
    el.g.position.y = 2.3;
    atoms.forEach((o, i) => {
      const a = i / n * Math.PI * 2 + u * 0.35;
      const to = new THREE.Vector3(4.1 * Math.cos(a), 4.1 * Math.sin(a), 0);
      o.a.position.copy(o.from).lerp(to, k);
    });
    mol.rotation.set(0.3 * Math.sin(u), u * 0.9, 0);
    mol.scale.setScalar(Math.max(0.001, easeBack((u - 1.2) / 0.6)));
  };
});

// ---------- camera ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const orbit = (phi, R, h, look) => ({ pos: V(R * Math.sin(phi), h, R * Math.cos(phi)), look });
const cams = [
  u => ({ pos: V(0, 0, lerp(50, 30, easeOut(u / 5.5))), look: V(0, -1.2, 0) }),
  u => ({ pos: V(lerp(-2.5, 2.5, u / 6), 1.5, lerp(31, 27, u / 6)), look: V(0, -0.5, 0) }),
  u => ({ pos: V(4 * Math.sin(u * 0.18), 3, 21), look: V(0, -0.8, 0) }),
  u => ({ pos: V(0, 0, 26), look: V(0, 0, 0) }),
  u => ({ pos: V(0, 0.4, lerp(25, 23.5, u / 6)), look: V(0, 0.2, 0) }),
  u => ({ pos: V(0, 0, lerp(25, 23, u / 6)), look: V(0, 0.2, 0) }),
  u => liquidCam(36 + u),
  u => liquidCam(42 + u),
  u => ({ pos: V(0, 1.2, lerp(25, 23, u / 6)), look: V(0, -0.4, 0) }),
  u => ({ pos: V(0, 0, lerp(27, 24, easeOut(u / 4))), look: V(0, 0, 0) }),
];
function liquidCam(t) {
  const phi = 0.55 + 0.07 * (t - 36);
  const k = ease((t - 42) / 1.6);
  const R = lerp(45, 48, k);
  const right = V(Math.cos(phi), 0, -Math.sin(phi));
  const look = V(0, lerp(-3.6, -1.6, k), 0).addScaledVector(right, lerp(0, 4.6, k));
  return orbit(phi, R, lerp(7, 9, k), look);
}
function setCamera(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9);
  let pose = cams[i](t - i * SHOT);
  for (const B of EV.boundaries) {
    if (Math.abs(t - B) < XF / 2) {
      const j = B / SHOT, k = ease((t - B + XF / 2) / XF);
      const a = cams[j - 1](t - (B - SHOT)), b = cams[j](t - B);
      pose = { pos: a.pos.clone().lerp(b.pos, k), look: a.look.clone().lerp(b.look, k) };
    }
  }
  camera.position.copy(pose.pos); camera.lookAt(pose.look); camera.updateMatrixWorld();
}

// ---------- 2D text ----------
function seg(line) { return typeof line === 'string' ? [[line, C.ink]] : line; }
function textBlock(lines, { y, size = 76, lh = 1.16, weight = 700, u, tin = 0.35, tout = 5.6, stagger = 0.09, x = 540, align = 'center' }) {
  lines = lines.map(seg);
  ctx.font = `${weight} ${size}px ${FONT}`;
  const widths = lines.map(l => l.reduce((s, [tx]) => s + ctx.measureText(tx).width, 0));
  const maxw = Math.max(...widths);
  if (maxw > 940) { size = Math.floor(size * 940 / maxw); ctx.font = `${weight} ${size}px ${FONT}`; }
  const ko = tout == null ? 1 : clamp((tout + 0.3 - u) / 0.3);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => {
    const k = easeOut((u - tin - i * stagger) / 0.5), a = k * ko;
    if (a <= 0) return;
    const total = l.reduce((s, [tx]) => s + ctx.measureText(tx).width, 0);
    let xx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const yy = y + i * size * lh + (1 - k) * 36 - (1 - ko) * 18;
    ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22;
    for (const [tx, c] of l) { ctx.fillStyle = c; ctx.fillText(tx, xx, yy); xx += ctx.measureText(tx).width; }
  });
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}
const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['What is molecular', [['dynamics?', C.cyan]]], { y: 770, size: 100, u, tin: -0.45 });
      textBlock([[['in 60 seconds', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock(['Everything is atoms,', [['always ', C.ink], ['jiggling', C.cyan]]], { y: HY, u }); break;
    case 2: textBlock([[['Atoms ', C.ink], ['push', C.coral], [' and ', C.ink], ['pull', C.cyan]], 'on each other'], { y: HY, u }); break;
    case 3:
      textBlock([[['F', C.amber], [' = m', C.ink], ['a', C.cyan]]], { y: 225, size: 150, u, tin: 0.45 });
      textBlock([[['Force', C.amber], [' decides how', C.ink]], 'atoms move'], { y: HY, u, tin: 0.9 });
      break;
    case 4: {
      const n = stepCount(t);
      textBlock([[['t = ', C.ink], [`${n} fs`, C.amber]]], { y: 205, size: 96, u, tin: 0.2, stagger: 0 });
      textBlock(['Step time forward,', [['one ', C.ink], ['femtosecond', C.cyan]]], { y: HY, u, tin: 0.5 });
      break;
    }
    case 5: {
      const N = Math.round(Math.pow(10, 6 * ease((u - 0.4) / 4.6)));
      textBlock([[[N.toLocaleString('en-US'), C.amber], [' steps', C.ink]]], { y: 180, size: 84, u, tin: 0.2 });
      if (proj.nodeL) {
        textBlock([[['Forces', C.ink]]], { y: proj.nodeL.y + 15, size: 44, weight: 500, x: proj.nodeL.x - 48, align: 'right', u, tin: 0.6 });
        textBlock([[['Move', C.ink]]], { y: proj.nodeR.y + 15, size: 44, weight: 500, x: proj.nodeR.x + 48, align: 'left', u, tin: 0.8 });
      }
      textBlock([[['Repeat ', C.cyan], ['millions', C.ink]], 'of times'], { y: HY, u, tin: 0.5 });
      break;
    }
    case 6: textBlock(['Thousands of atoms,', [['one ', C.ink], ['virtual box', C.cyan]]], { y: HY, u }); break;
    case 7: plot(u); textBlock(['Then measure how', [['fast ', C.ink], ['ions', C.amber], [' move', C.ink]]], { y: HY, u }); break;
    case 8: textBlock(['Batteries, medicines,', [['new ', C.ink], ['materials', C.cyan]]], { y: HY, u, tin: 0.6 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function plot(u) {
  const a = easeOut((u - 0.8) / 0.5) * clamp((5.9 - u) / 0.3);
  if (a <= 0) return;
  const x0 = 672, y0 = 250, w = 330, h = 250;
  ctx.globalAlpha = a;
  rr(x0, y0, w, h, 22); ctx.fillStyle = 'rgba(8,16,34,0.78)'; ctx.fill(); ctx.strokeStyle = 'rgba(56,225,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const ax = x0 + 46, ay = y0 + h - 52, aw = w - 76, ah = h - 92;
  ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax, ay - ah); ctx.lineTo(ax, ay); ctx.lineTo(ax + aw, ay); ctx.stroke();
  const q = liParam(42 + u);
  ctx.strokeStyle = C.amber; ctx.lineWidth = 5; ctx.beginPath();
  let px = ax, py = ay;
  for (let s = 0; s <= q; s += 0.01) {
    const v = s * (1 + 0.1 * Math.sin(17 * s) + 0.05 * Math.sin(41 * s));
    px = ax + s * aw; py = ay - clamp(v / 1.1) * ah;
    s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
  ctx.font = `500 30px ${FONT}`; ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.fillText('time', ax + aw / 2, ay + 38);
  ctx.save(); ctx.translate(ax - 20, ay - ah / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('distance', 0, 0); ctx.restore();
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

// ---------- frame ----------
function renderFrame(t) {
  setCamera(t);
  for (const el of elements) {
    const a = winAlpha(el.a, el.b, t);
    el.g.visible = a > 0.002;
    if (!el.g.visible) continue;
    el.update(t, a);
    for (const m of el.mats) { m.opacity = a * (m.userData.base ?? 1); m.depthWrite = m.opacity > 0.6; }
  }
  renderer.render(scene, camera);
  const g = ctx.createRadialGradient(540, 430, 30, 540, 480, 860);
  g.addColorStop(0, C.bg1); g.addColorStop(1, C.bg0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  ctx.drawImage(glCanvas, 0, 0);
  const s = ctx.createLinearGradient(0, 680, 0, W);
  s.addColorStop(0, 'rgba(6,12,26,0)'); s.addColorStop(1, 'rgba(6,12,26,0.9)');
  ctx.fillStyle = s; ctx.fillRect(0, 680, W, W - 680);
  shotText(t);
  ctx.fillStyle = 'rgba(56,225,255,0.9)'; ctx.fillRect(0, W - 6, W * clamp(t / DUR), 6);
}

// ---------- sound (Web Audio) ----------
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function buildScore(ac, dest, t0) {
  const R = rng(7);
  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }
  const imp = ac.createBuffer(2, ac.sampleRate * 2.4, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = imp.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / d.length, 3); }

  const master = ac.createGain(); master.gain.value = 0.85;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.005; comp.release.value = 0.2;
  master.connect(comp); comp.connect(dest);
  master.gain.setValueAtTime(0.85, t0 + 58.2); master.gain.linearRampToValueAtTime(0.0001, t0 + 60);
  const rev = ac.createConvolver(); rev.buffer = imp; const revOut = ac.createGain(); revOut.gain.value = 0.3; rev.connect(revOut); revOut.connect(master);
  const music = ac.createGain(); music.gain.value = 0.8; music.connect(master);
  const mSend = ac.createGain(); mSend.gain.value = 0.5; music.connect(mSend); mSend.connect(rev);
  const sfx = ac.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
  const sSend = ac.createGain(); sSend.gain.value = 0.25; sfx.connect(sSend); sSend.connect(rev);

  function env(g, st, a, peak, hold, r) {
    g.gain.setValueAtTime(0.0001, st); g.gain.linearRampToValueAtTime(peak, st + a);
    g.gain.setValueAtTime(peak, st + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, st + a + hold + r);
    return st + a + hold + r + 0.05;
  }
  function tone(type, f, st, { a = 0.01, hold = 0, r = 0.3, peak = 0.1, out = music, lp = null, detune = 0, f2 = null, ft = 0.1 } = {}) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, st); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, st + ft);
    const g = ac.createGain(); let n = o;
    if (lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
    n.connect(g); g.connect(out);
    const end = env(g, st, a, peak, hold, r); o.start(st); o.stop(end);
  }
  function noiseHit(st, { type = 'highpass', f = 7000, q = 0.7, peak = 0.05, a = 0.002, hold = 0, r = 0.05, out = music, pan = 0 } = {}) {
    const s = ac.createBufferSource(); s.buffer = noise;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ac.createGain(); const p = ac.createStereoPanner(); p.pan.value = pan;
    s.connect(fl); fl.connect(g); g.connect(p); p.connect(out);
    const end = env(g, st, a, peak, hold, r); s.start(st, R() * 1.5); s.stop(end);
    return fl;
  }

  // music: 120 bpm, 2 s bars, Am F C G
  const chords = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
  const roots = [45, 41, 48, 43];
  for (let bar = 0; bar < 27; bar++) {
    const bt = t0 + bar * 2; if (bar * 2 >= 54) break;
    const ch = chords[bar % 4];
    ch.forEach(m => { tone('sawtooth', mtof(m), bt, { a: 0.6, hold: 1.2, r: 1.0, peak: 0.022, lp: 1100, detune: -7 }); tone('sawtooth', mtof(m), bt, { a: 0.6, hold: 1.2, r: 1.0, peak: 0.022, lp: 1100, detune: 7 }); });
    if (bar * 2 >= 6) {
      const pat = [0, 1, 2, 3, 2, 1, 3, 2];
      for (let k = 0; k < 8; k++) { const idx = pat[k]; const m = (idx === 3 ? ch[0] + 12 : ch[idx]) + 12; tone('triangle', mtof(m), bt + k * 0.25, { a: 0.004, hold: 0.04, r: 0.22, peak: bar * 2 < 12 ? 0.035 : 0.05, lp: 3500 }); }
    }
    if (bar * 2 >= 12) {
      const r = roots[bar % 4];
      tone('sine', mtof(r - 12), bt, { a: 0.01, hold: 0.5, r: 0.3, peak: 0.28 });
      tone('sine', mtof(r - 12), bt + 1.25, { a: 0.01, hold: 0.3, r: 0.25, peak: 0.22 });
      tone('triangle', mtof(r), bt, { a: 0.01, hold: 0.4, r: 0.3, peak: 0.05, lp: 600 });
      for (let b = 0; b < 4; b++) tone('sine', 150, bt + b * 0.5, { a: 0.002, hold: 0, r: 0.28, peak: 0.55, f2: 42, ft: 0.12 });
    }
    if (bar * 2 >= 24) for (let b = 0; b < 4; b++) noiseHit(bt + b * 0.5 + 0.25, { peak: 0.05, r: 0.04, pan: b % 2 ? 0.3 : -0.3 });
    if (bar * 2 >= 30) for (const b of [1, 3]) noiseHit(bt + b * 0.5, { type: 'bandpass', f: 1800, q: 0.8, peak: 0.13, r: 0.14 });
  }
  // outro chord + bell
  [57, 60, 64, 71].forEach(m => { tone('sawtooth', mtof(m), t0 + 54, { a: 0.4, hold: 3.6, r: 2.0, peak: 0.02, lp: 1300, detune: -6 }); tone('triangle', mtof(m), t0 + 54, { a: 0.4, hold: 3.6, r: 2.0, peak: 0.03 }); });
  tone('sine', mtof(33), t0 + 54, { a: 0.01, hold: 1.5, r: 2.0, peak: 0.25 });
  [[1, 0.16], [2.76, 0.06], [5.4, 0.03]].forEach(([h, p]) => tone('sine', 880 * h, t0 + EV.bell, { a: 0.003, hold: 0, r: 2.6, peak: p, out: sfx }));

  // sfx
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  EV.tok.forEach(s => tone('sine', 900, t0 + s, { a: 0.002, r: 0.12, peak: 0.22, f2: 520, ft: 0.08, out: sfx }));
  tone('square', 400, t0 + EV.zip, { a: 0.005, r: 0.15, peak: 0.05, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  EV.steps.forEach(s => tone('sine', 1650, t0 + s, { a: 0.001, hold: 0.01, r: 0.05, peak: 0.16, out: sfx }));
  tone('sawtooth', 110, t0 + 30.4, { a: 5.2, hold: 0, r: 0.25, peak: 0.05, f2: 880, ft: 5.4, lp: 2500, out: sfx });
  EV.pops.forEach((s, i) => tone('sine', 480 + i * 120, t0 + s, { a: 0.003, r: 0.16, peak: 0.28, f2: 1000 + i * 200, ft: 0.07, out: sfx }));
}

// ---------- player ----------
const btnPlay = document.getElementById('play'), btnRec = document.getElementById('rec'), status = document.getElementById('status'), dl = document.getElementById('dl');
let busy = false;
function pickMime() {
  const opts = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opts.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
async function run(record) {
  if (busy) return; busy = true; btnPlay.disabled = btnRec.disabled = true; dl.hidden = true;
  await window.MD.ready;
  const ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 });
  await ac.resume();
  const mix = ac.createGain(); mix.connect(ac.destination);
  let rec = null, chunks = [], mime = '';
  if (record) {
    const ad = ac.createMediaStreamDestination(); mix.connect(ad);
    mime = pickMime();
    const stream = new MediaStream([...out.captureStream(30).getVideoTracks(), ...ad.stream.getAudioTracks()]);
    rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 });
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    renderFrame(0); rec.start(250);
  }
  const t0 = ac.currentTime + 0.2;
  buildScore(ac, mix, t0);
  await new Promise(done => {
    const tick = () => {
      const t = ac.currentTime - t0;
      renderFrame(clamp(t, 0, DUR));
      status.textContent = record ? `● Recording… ${Math.max(0, Math.ceil(DUR - t))} s left (keep this tab open)` : `Playing ${Math.floor(clamp(t, 0, DUR))} / 60 s`;
      if (t < DUR + 0.25) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
  if (rec) {
    await new Promise(r => { rec.onstop = r; rec.stop(); });
    const type = rec.mimeType || mime || 'video/webm';
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type });
    dl.href = URL.createObjectURL(blob); dl.download = `what-is-molecular-dynamics.${ext}`;
    dl.textContent = `⬇ Save video (.${ext}, ${(blob.size / 1e6).toFixed(1)} MB)`; dl.hidden = false; dl.click();
    status.textContent = ext === 'mp4' ? 'Done. MP4 ready to upload to X and LinkedIn.' : 'Done. Saved as WebM: X needs MP4, so convert it or record in Chrome/Safari for MP4.';
  } else status.textContent = 'Finished. Press Play to watch again.';
  ac.close(); busy = false; btnPlay.disabled = btnRec.disabled = false;
}
btnPlay.onclick = () => run(false);
btnRec.onclick = () => run(true);

// ---------- headless hooks ----------
async function renderAudioWav() {
  const sr = 48000, off = new OfflineAudioContext(2, sr * DUR, sr);
  buildScore(off, off.destination, 0);
  const buf = await off.startRendering();
  const n = buf.length, data = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
  data.setUint32(24, sr, true); data.setUint32(28, sr * 4, true); data.setUint16(32, 4, true); data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * 4, true);
  const L = buf.getChannelData(0), Rc = buf.getChannelData(1);
  for (let i = 0; i < n; i++) { data.setInt16(44 + i * 4, clamp(L[i], -1, 1) * 32767, true); data.setInt16(46 + i * 4, clamp(Rc[i], -1, 1) * 32767, true); }
  const bytes = new Uint8Array(data.buffer); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
window.MD = {
  ready: Promise.all([document.fonts.load(`700 80px ${FONT}`), document.fonts.load(`500 40px ${FONT}`)]).then(() => renderFrame(1.6)),
  renderFrame, renderAudioWav, frameJPEG: q => out.toDataURL('image/jpeg', q),
};
