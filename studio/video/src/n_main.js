import * as THREE from 'three';

// ---------- constants ----------
const W = 1080, DUR = 60, SHOT = 6, XF = 0.8;
const C = { bg0: '#060C1A', bg1: '#14305C', cyan: '#38E1FF', coral: '#FF6B6B', amber: '#FFC24B', ink: '#F2F5FA', muted: '#8FA3C7' };
const FONT = '"Space Grotesk", "Noto Sans", sans-serif';

// event times shared by picture and sound
const EV = {
  boundaries: [6, 12, 18, 24, 30, 36, 42, 48, 54],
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

// ===== Lesson 1.3 video: Newton's law in code =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
const hide = (mesh) => { dummy.scale.setScalar(0); dummy.updateMatrix(); return dummy.matrix; };

// shot 1: flying atom with trail (0-6)
element(0, 6, el => {
  const mA = mat(C.cyan, 0.3), mD = mat(C.cyan, 0.3, 0.6); el.mats.push(mA, mD);
  const atom = mkAtom(mA, 0.9), N = 40, dots = new THREE.InstancedMesh(SPH, mD, N);
  el.g.add(atom, dots);
  const P = s => V3(lerp(-11, 11, s), 4.2 * Math.sin(Math.PI * s) - 0.6, 0);
  el.update = t => {
    const s = clamp(t / 6.2); atom.position.copy(P(s));
    for (let i = 0; i < N; i++) { const si = i / N; dummy.position.copy(P(si)); dummy.scale.setScalar(si < s - 0.02 ? 0.16 : 0); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix); }
    dots.instanceMatrix.needsUpdate = true;
  };
});

// shot 2: a = F/m, atom accelerates (6-12)
element(6, 12, el => {
  const mA = mat(C.cyan, 0.3), mF = mat(C.amber, 0.4), mG = mat(C.cyan, 0.2, 0.3); el.mats.push(mA, mF, mG);
  const atom = mkAtom(mA, 1.1), fA = makeArrow(mF), N = 14, ghosts = new THREE.InstancedMesh(SPH, mG, N);
  el.g.add(atom, fA, ghosts);
  const X = u => -6.5 + 0.45 * Math.max(0, u - 0.9) ** 2;
  el.update = t => {
    const u = t - 6, x = X(u);
    atom.position.set(x, 0, 0); fA.setDir(V3(1, 0, 0)); fA.setLen(2.0 * easeOut((u - 0.4) / 0.4)); fA.position.set(x + 1.2, 0, 0);
    for (let i = 0; i < N; i++) { const ui = 0.9 + i * 0.4; dummy.position.set(X(ui), 0, 0); dummy.scale.setScalar(ui < u - 0.05 ? 0.7 : 0); dummy.updateMatrix(); ghosts.setMatrixAt(i, dummy.matrix); }
    ghosts.instanceMatrix.needsUpdate = true;
  };
});

// shot 3: same push, light vs heavy (12-18)
element(12, 18, el => {
  const mL = mat(C.cyan, 0.3), mH = mat(C.coral, 0.25), mF = mat(C.amber, 0.4); el.mats.push(mL, mH, mF);
  const L = mkAtom(mL, 0.75), H = mkAtom(mH, 1.5), fL = makeArrow(mF), fH = makeArrow(mF);
  el.g.add(L, H, fL, fH);
  el.update = t => {
    const u = t - 12, s = Math.max(0, u - 0.8) ** 2;
    const xl = -8 + 0.8 * s, xh = -8 + 0.2 * s;
    L.position.set(xl, 2.3, 0); H.position.set(xh, -2.0, 0);
    const k = easeOut((u - 0.4) / 0.4);
    [[fL, xl + 0.85, 2.3], [fH, xh + 1.6, -2.0]].forEach(([f, x, y]) => { f.setDir(V3(1, 0, 0)); f.setLen(1.8 * k); f.position.set(x, y, 0); });
    el.g.updateMatrixWorld(true);
    proj.L = project(V3(xl, 2.3 + 1.6, 0)); proj.H = project(V3(xh, -2.0 + 2.4, 0));
  };
});

// shot 4: velocity update as vector addition (18-24)
element(18, 24, el => {
  const mA = mat(C.cyan, 0.3), mV = mat(C.cyan, 0.4, 1), mAc = mat(C.amber, 0.45), mN = mat(C.ink, 0.25); el.mats.push(mA, mV, mAc, mN);
  const atom = mkAtom(mA, 0.9), vOld = makeArrow(mV), aDt = makeArrow(mAc), vNew = makeArrow(mN);
  el.g.add(atom, vOld, aDt, vNew);
  const O = V3(-5.5, -0.6, 0), v = V3(6.0, 2.2, 0), ad = V3(1.2, -3.0, 0), nv = v.clone().add(ad);
  el.update = t => {
    const u = t - 18;
    atom.position.copy(O);
    const k1 = easeOut((u - 0.4) / 0.5), k2 = easeOut((u - 1.5) / 0.5), k3 = easeOut((u - 2.6) / 0.6);
    vOld.position.copy(O); vOld.setDir(v); vOld.setLen(Math.max(0.01, (v.length() - 0.65) * k1)); vOld.visible = k1 > 0.01;
    aDt.position.copy(O).add(v); aDt.setDir(ad); aDt.setLen(Math.max(0.01, (ad.length() - 0.65) * k2)); aDt.visible = k2 > 0.01;
    vNew.position.copy(O); vNew.setDir(nv); vNew.setLen(Math.max(0.01, (nv.length() - 0.65) * k3)); vNew.visible = k3 > 0.01;
    mV.userData.base = 1 - 0.6 * easeOut((u - 3.6) / 0.6); mAc.userData.base = 1 - 0.6 * easeOut((u - 3.6) / 0.6);
  };
});

// shot 5: position update (24-30)
element(24, 30, el => {
  const mA = mat(C.cyan, 0.3), mG1 = mat(C.cyan, 0.2, 0.3), mG2 = mat(C.cyan, 0.2, 0.3), mN = mat(C.ink, 0.25), mD = mat(C.muted, 0.2, 0.7);
  el.mats.push(mA, mG1, mG2, mN, mD);
  const atom = mkAtom(mA, 0.9), g1 = mkAtom(mG1, 0.9), g2 = mkAtom(mG2, 0.9), vA = makeArrow(mN);
  const NDASH = 24, dash = new THREE.InstancedMesh(SPH, mD, NDASH);
  el.g.add(atom, g1, g2, vA, dash);
  const P0 = V3(-6.5, 1.0, 0), V1 = V3(5.6, -0.8, 0), V2 = V3(5.0, -2.2, 0), P1 = P0.clone().add(V1), P2 = P1.clone().add(V2);
  el.update = t => {
    const u = t - 24, k1 = ease((u - 1.4) / 0.8), k2 = ease((u - 3.4) / 0.8);
    const p = P0.clone().lerp(P1, k1).lerp(P2, k2);
    atom.position.copy(p);
    const v = V1.clone().lerp(V2, ease((u - 2.6) / 0.6));
    vA.position.copy(p); vA.setDir(v); vA.setLen(Math.max(0.2, (v.length() - 0.65) * easeOut((u - 0.3) / 0.5)));
    g1.position.copy(P0); mG1.userData.base = k1 > 0.05 ? 0.3 : 0;
    g2.position.copy(P1); mG2.userData.base = k2 > 0.05 ? 0.3 : 0;
    for (let i = 0; i < NDASH; i++) {
      const s = (i % 12) / 11, seg = i < 12 ? 0 : 1, kk = seg ? k2 : k1;
      const a = seg ? P1 : P0, b = seg ? P2 : P1;
      dummy.position.copy(a).lerp(b, s); dummy.scale.setScalar(s <= kk ? 0.09 : 0); dummy.updateMatrix(); dash.setMatrixAt(i, dummy.matrix);
    }
    dash.instanceMatrix.needsUpdate = true;
  };
});

// shot 6: steps build an orbit (30-36)
const ORBIT = (() => { let x = V3(4.6, 0, 0), v = V3(0, 2.7, 0); const out = [x.clone()]; for (let i = 0; i < 48; i++) { v.addScaledVector(x, -0.25); x.addScaledVector(v, 0.25); out.push(x.clone()); } return out; })();
const ORBIT_T = i => 30.3 + i * 0.115;
element(30, 36, el => {
  const mA = mat(C.cyan, 0.3), mC = mat(C.amber, 0.5), mS = mat(C.muted, 0.15, 0.6), mD = mat(C.cyan, 0.4, 0.8); el.mats.push(mA, mC, mS, mD);
  const atom = mkAtom(mA, 0.7), anchor = mkAtom(mC, 0.38), spring = new THREE.Mesh(CYL_THIN, mS);
  const dots = new THREE.InstancedMesh(SPH, mD, ORBIT.length);
  const hold = new THREE.Group(); hold.position.y = -0.4; hold.add(atom, anchor, spring, dots); el.g.add(hold);
  el.update = t => {
    let n = 0; while (n < ORBIT.length - 1 && ORBIT_T(n + 1) <= t) n++;
    const k = n < ORBIT.length - 1 ? easeOut((t - ORBIT_T(n)) / 0.08) * (t >= ORBIT_T(0) ? 1 : 0) : 0;
    const p = ORBIT[n].clone(); if (n < ORBIT.length - 1 && t > ORBIT_T(n)) p.lerp(ORBIT[n + 1], 0);
    atom.position.copy(ORBIT[n]);
    const d = atom.position.clone(), L = d.length();
    spring.position.copy(d).multiplyScalar(0.5); spring.quaternion.setFromUnitVectors(Y, d.clone().normalize()); spring.scale.set(0.6, L, 0.6);
    for (let i = 0; i < ORBIT.length; i++) { dummy.position.copy(ORBIT[i]); dummy.scale.setScalar(i <= n ? 0.15 : 0); dummy.quaternion.identity(); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix); }
    dots.instanceMatrix.needsUpdate = true; void k;
  };
});

// shot 7: 3D position vector (36-42)
element(36, 42, el => {
  const mX = mat(C.coral, 0.35), mY = mat(C.cyan, 0.35), mZ = mat(C.amber, 0.4), mA = mat(C.ink, 0.25), mP = mat(C.muted, 0.2, 0.55), mR = mat(C.ink, 0.2, 0.9);
  el.mats.push(mX, mY, mZ, mA, mP, mR);
  const ax = [[V3(1, 0, 0), mX], [V3(0, 1, 0), mY], [V3(0, 0, 1), mZ]].map(([d, m]) => { const a = makeArrow(m); a.setDir(d); a.setLen(5.6); el.g.add(a); return a; });
  const P = V3(4.0, 3.2, -2.6), atom = mkAtom(mA, 0.75); atom.position.copy(P);
  const rv = makeArrow(mR); rv.setDir(P); rv.setLen(P.length() - 1.4);
  const proj3 = new THREE.InstancedMesh(CYL_THIN, mP, 3);
  const foot = V3(P.x, 0, P.z);
  setBond(proj3, 0, P, foot, 0.5); setBond(proj3, 1, foot, V3(P.x, 0, 0), 0.5); setBond(proj3, 2, foot, V3(0, 0, P.z), 0.5);
  el.g.add(atom, rv, proj3);
  el.update = t => {
    const u = t - 36, k = easeBack((u - 0.4) / 0.5);
    el.g.scale.setScalar(Math.max(0.001, k)); el.g.position.set(-0.6, -1.4, 0);
    el.g.updateMatrixWorld(true);
    proj.ax = [V3(6.6, 0, 0), V3(0, 6.6, 0), V3(0, 0, 6.6)].map(v => project(v.clone().applyMatrix4(el.g.matrixWorld)));
  };
});

// shot 8: lattice, all atoms updated together (42-48)
element(42, 48, el => {
  const R = rng(81), nx = 6, nz = 4, n = nx * nz, sp = 2.4;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const mV = mat(C.ink, 0.3, 0.9); el.mats.push(mV);
  const atoms = new THREE.InstancedMesh(SPH, m, n), shafts = new THREE.InstancedMesh(CYL_THIN, mV, n), heads = new THREE.InstancedMesh(CONE, mV, n);
  const P0 = [], ph = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { P0.push(V3((i - (nx - 1) / 2) * sp, 0, (k - (nz - 1) / 2) * sp)); ph.push([R() * 6, R() * 6, R() * 6, 1.5 + R()]); atoms.setColorAt(P0.length - 1, col([C.cyan, C.coral, C.amber][(i + k) % 3])); }
  el.g.add(atoms, shafts, heads);
  el.update = t => {
    const u = t - 42, step = Math.floor(Math.max(0, u - 0.5) / 0.5), pulse = 1 + 0.25 * Math.exp(-12 * ((Math.max(0, u - 0.5)) % 0.5));
    el.g.rotation.set(0.42, 0.25 * Math.sin(u * 0.3), 0); el.g.position.y = 0.4;
    for (let i = 0; i < n; i++) {
      const f = ph[i][3], q = ph[i], ts = 0.5 + step * 0.5;   // positions/velocities change only at step times
      const p = V3(0.45 * Math.sin(f * ts + q[0]), 0.45 * Math.sin(f * ts + q[1]), 0.45 * Math.sin(f * ts + q[2])).add(P0[i]);
      const v = V3(Math.cos(f * ts + q[0]), Math.cos(f * ts + q[1]), Math.cos(f * ts + q[2])).normalize();
      dummy.position.copy(p); dummy.quaternion.identity(); dummy.scale.setScalar(0.6); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
      const L = 1.0 * pulse, base = p.clone().addScaledVector(v, 0.6);
      setBond(shafts, i, base, base.clone().addScaledVector(v, L), 0.7);
      dummy.position.copy(base).addScaledVector(v, L + 0.3); dummy.quaternion.setFromUnitVectors(Y, v); dummy.scale.setScalar(0.7); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
    }
    atoms.instanceMatrix.needsUpdate = shafts.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  };
});

// shot 9: small steps vs big steps on a circular orbit (48-54)
const stepsOrbit = (dt, n) => { let x = V3(4, 0, 0), v = V3(0, 4, 0); const o = [x.clone()]; for (let i = 0; i < n; i++) { v.addScaledVector(x, -dt); x.addScaledVector(v, dt); o.push(x.clone()); } return o; };
const BIG = stepsOrbit(1.15, 11), FINE = stepsOrbit(0.1, 126);
element(48, 54, el => {
  const mT = mat(C.amber, 0.6, 0.9), mB = mat(C.coral, 0.35), mBl = mat(C.coral, 0.3, 0.8), mF = mat(C.cyan, 0.45);
  el.mats.push(mT, mB, mBl, mF);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.07, 12, 160), mT);
  const bd = new THREE.InstancedMesh(SPH, mB, BIG.length), bl = new THREE.InstancedMesh(CYL_THIN, mBl, BIG.length - 1), fd = new THREE.InstancedMesh(SPH, mF, FINE.length);
  const hold = new THREE.Group(); hold.add(ring, bd, bl, fd); hold.position.y = -0.3; el.g.add(hold);
  el.update = t => {
    const u = t - 48, pb = clamp((u - 0.6) / 3.6), pf = clamp((u - 0.6) / 3.6);
    const nb = pb * (BIG.length - 1), nf = pf * (FINE.length - 1);
    BIG.forEach((p, i) => { dummy.position.copy(p); dummy.quaternion.identity(); dummy.scale.setScalar(i <= nb ? 0.3 : 0); dummy.updateMatrix(); bd.setMatrixAt(i, dummy.matrix); });
    for (let i = 0; i < BIG.length - 1; i++) { if (i + 1 <= nb) setBond(bl, i, BIG[i], BIG[i + 1], 0.6); else { dummy.scale.setScalar(0); dummy.updateMatrix(); bl.setMatrixAt(i, dummy.matrix); } }
    FINE.forEach((p, i) => { dummy.position.copy(p); dummy.quaternion.identity(); dummy.scale.setScalar(i <= nf ? 0.13 : 0); dummy.updateMatrix(); fd.setMatrixAt(i, dummy.matrix); });
    bd.instanceMatrix.needsUpdate = bl.instanceMatrix.needsUpdate = fd.instanceMatrix.needsUpdate = true;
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
const cams = [
  u => ({ pos: V3(0, 0.5, lerp(44, 28, easeOut(u / 5.5))), look: V3(0, -2.5, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.2, 0) }),
  u => ({ pos: V3(0, 0, 25), look: V3(0, -1.4, 0) }),
  u => ({ pos: V3(0, 0, 25), look: V3(0, -1.4, 0) }),
  u => ({ pos: V3(0, 0, 24), look: V3(0, -2.2, 0) }),
  u => { const f = 0.62 + 0.09 * u; return { pos: V3(20 * Math.sin(f), 8, 20 * Math.cos(f)), look: V3(0.6, -1.6, 0.6) }; },
  u => ({ pos: V3(0, 8, lerp(23, 21, u / 6)), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 0, 24), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 0, lerp(27, 24, easeOut(u / 4))), look: V3(0, 0, 0) }),
];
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


// ---------- 2D text (supports superscript segments) ----------
function seg(line) { return typeof line === 'string' ? [[line, C.ink]] : line; }
function segW(sg, size, weight) {
  const [tx, , sup] = sg; ctx.font = `${weight} ${sup ? Math.round(size * 0.6) : size}px ${FONT}`; return ctx.measureText(tx).width;
}
function textBlock(lines, { y, size = 76, lh = 1.16, weight = 700, u, tin = 0.35, tout = 5.6, stagger = 0.09, x = 540, align = 'center' }) {
  lines = lines.map(seg);
  const lw = s => lines.map(l => l.reduce((a, sg) => a + segW(sg, s, weight), 0));
  const maxw = Math.max(...lw(size));
  if (maxw > 940) size = Math.floor(size * 940 / maxw);
  const ko = tout == null ? 1 : clamp((tout + 0.3 - u) / 0.3);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const widths = lw(size);
  lines.forEach((l, i) => {
    const k = easeOut((u - tin - i * stagger) / 0.5), a = k * ko;
    if (a <= 0) return;
    let xx = align === 'center' ? x - widths[i] / 2 : align === 'right' ? x - widths[i] : x;
    const yy = y + i * size * lh + (1 - k) * 36 - (1 - ko) * 18;
    ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 22;
    for (const sg of l) {
      const [tx, c, sup] = sg; const w = segW(sg, size, weight);
      ctx.fillStyle = c; ctx.fillText(tx, xx, sup ? yy - size * 0.42 : yy); xx += w;
    }
  });
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
}

const HY = 872;
function label(txt, p, color, size = 44, dy = 0) {
  if (!p) return; ctx.save(); ctx.font = `700 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14; ctx.fillText(txt, p.x, p.y + dy); ctx.restore();
}
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  const la = easeOut((u - 0.8) / 0.4) * clamp((5.9 - u) / 0.3);
  switch (i) {
    case 0:
      textBlock(['How does force', [['become ', C.ink], ['motion?', C.cyan]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.3', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1:
      textBlock([[['a', C.cyan], [' = ', C.ink], ['F', C.amber], [' / m', C.ink]]], { y: 225, size: 150, u, tin: 0.3 });
      textBlock([[['Force', C.amber], [' changes', C.ink]], [['velocity', C.cyan]]], { y: HY, u, tin: 0.8 });
      break;
    case 2:
      ctx.globalAlpha = la; label('m', proj.L, C.cyan); label('4m', proj.H, C.coral); ctx.globalAlpha = 1;
      textBlock([[['Same push: ', C.ink], ['light', C.cyan]], 'atoms speed up more'], { y: HY, u });
      break;
    case 3:
      textBlock([[['new v', C.ink], [' = ', C.ink], ['v', C.cyan], [' + ', C.ink], ['a·Δt', C.amber]]], { y: 225, size: 100, u, tin: 0.3 });
      textBlock(['Update the velocity'], { y: HY + 40, u, tin: 0.8 });
      break;
    case 4:
      textBlock([[['new x', C.ink], [' = x + ', C.ink], ['v·Δt', C.cyan]]], { y: 225, size: 100, u, tin: 0.3 });
      textBlock([[['Then ', C.ink], ['move', C.cyan], [' it', C.ink]]], { y: HY + 40, u, tin: 0.8 });
      break;
    case 5: textBlock(['Repeat: steps make', [['a ', C.ink], ['trajectory', C.cyan]]], { y: HY, u, tin: 0.6 }); break;
    case 6:
      if (proj.ax) { ctx.globalAlpha = la; label('x', proj.ax[0], C.coral, 52, 16); label('y', proj.ax[1], C.cyan, 52, 16); label('z', proj.ax[2], C.amber, 52, 16); ctx.globalAlpha = 1; }
      textBlock(['Every atom stores', [['x', C.coral], [', ', C.ink], ['y', C.cyan], [', ', C.ink], ['z', C.amber]]], { y: HY, u });
      break;
    case 7: textBlock(['Update all atoms', [['at once', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Small', C.cyan], [' steps stay on', C.ink]], [['the ', C.ink], ['true path', C.amber]]], { y: HY, u, tin: 0.6 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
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

  // sfx (lesson 1.3)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('square', 400, t0 + 6.3, { a: 0.005, r: 0.15, peak: 0.05, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  tone('sine', 200, t0 + 6.9, { a: 0.2, hold: 4.2, r: 0.4, peak: 0.05, f2: 800, ft: 4.5, out: sfx });
  [12.5, 12.6].forEach((s, i) => tone('sine', i ? 380 : 760, t0 + s, { a: 0.003, r: 0.18, peak: 0.25, f2: i ? 560 : 1100, ft: 0.07, out: sfx }));
  [18.4, 19.5, 20.6].forEach((s, i) => tone('sine', 660 + i * 160, t0 + s, { a: 0.003, r: 0.2, peak: 0.22, f2: 990 + i * 160, ft: 0.06, out: sfx }));
  tone('square', 400, t0 + 18.3, { a: 0.005, r: 0.15, peak: 0.04, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  tone('square', 400, t0 + 24.3, { a: 0.005, r: 0.15, peak: 0.04, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  [25.4, 27.4].forEach(s => noiseHit(t0 + s, { type: 'bandpass', f: 1200, q: 2, peak: 0.12, a: 0.25, r: 0.4, out: sfx }));
  for (let k = 1; k < 49; k++) tone('sine', 1650, t0 + 30.3 + k * 0.115, { a: 0.001, hold: 0.008, r: 0.04, peak: 0.07, out: sfx });
  for (let k = 0; k < 11; k++) tone('sine', 1300, t0 + 42.5 + k * 0.5, { a: 0.001, hold: 0.01, r: 0.06, peak: 0.12, out: sfx });
  for (let k = 0; k < 11; k++) tone('triangle', 520, t0 + 48.6 + k * 3.6 / 11, { a: 0.002, r: 0.12, peak: 0.12, out: sfx });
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
    dl.href = URL.createObjectURL(blob); dl.download = `newton-in-code.${ext}`;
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
  ready: Promise.all([document.fonts.load(`700 80px ${FONT}`), document.fonts.load(`500 40px ${FONT}`), document.fonts.load('700 80px "Noto Sans"', 'σεΔ'), document.fonts.load('500 40px "Noto Sans"', 'σεΔ')]).then(() => renderFrame(1.6)),
  renderFrame, renderAudioWav, frameJPEG: q => out.toDataURL('image/jpeg', q),
};
