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

// ===== Lesson 1.4 video: the time step =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
// semi-implicit Euler on a unit oscillator (omega = 1), starting x = 0, v = 1
function integ(h, n) { let x = 0, v = 1; const o = [[0, 0]]; for (let i = 1; i <= n; i++) { v -= h * x; x += h * v; o.push([i * h, x]); } return o; }
const RUNS = { 2: integ(0.3, 60), 3: integ(1.5, 11), 4: integ(2.05, 8) };   // shot index -> points
const TAU_MAX = 5 * Math.PI;                                               // 2.5 periods across the plot
const tauNow = u => clamp((u - 0.6) / 4.6) * TAU_MAX;
function runValue(i, u) { const pts = RUNS[i], tn = tauNow(u); let v = 0; for (const [tau, x] of pts) if (tau <= tn + 1e-9) v = x; return v; }
const BOOM = 24 + 0.6 + (RUNS[4][3][0] / TAU_MAX) * 4.6;    // when the unstable run leaves the chart

// vibrating diatomic (6-36)
element(6, 36, el => {
  const mA = mat(C.coral, 0.25), mB = mat(C.ink, 0.15), mBd = mat(C.muted, 0.15, 0.7); el.mats.push(mA, mB, mBd);
  const A = mkAtom(mA, 1.25), B = mkAtom(mB, 0.75), bond = new THREE.Mesh(CYL, mBd);
  el.g.add(A, B, bond);
  el.update = t => {
    const i = Math.floor(t / 6), u = t - i * 6;
    let s;
    if (i <= 1) s = Math.sin(tauNow(u) * (i === 1 ? 1 : 1));
    else if (i <= 4) s = runValue(i, u);
    else s = Math.sin((u / 6) * 2 * Math.PI * 3);
    if (i === 1 && u < 0.6) s = Math.sin(u * 3);
    let d = Math.max(1.3, 3.2 + 0.7 * s);
    if (i === 4 && t > BOOM) d = 3.2 + 0.7 * 7.89 + 14 * (t - BOOM) ** 2;
    d = Math.min(60, d);
    A.position.set(-d * 0.3, 0, 0); B.position.set(d * 0.7, 0, 0);
    bond.position.set((A.position.x + B.position.x) / 2, 0, 0); bond.rotation.z = Math.PI / 2; bond.scale.set(0.8, Math.max(0.01, d - 1.6), 0.8);
    bond.visible = d < 8;
  };
});

// title: a cloud of vibrating molecules (0-6)
element(0, 6, el => {
  const R = rng(14), mols = [], mA = mat(C.coral, 0.25), mB = mat(C.ink, 0.15); el.mats.push(mA, mB);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), a = mkAtom(mA, 0.8), b = mkAtom(mB, 0.5); g.add(a, b); el.g.add(g);
    mols.push({ g, a, b, c: V3(-13 + R() * 26, -2 + R() * 9, -10 + R() * 8), r: [R() * 6, R() * 6], w: 8 + R() * 6, p: R() * 6 });
  }
  el.update = t => mols.forEach(m => {
    const d = 1.6 + 0.3 * Math.sin(m.w * t + m.p);
    m.a.position.set(-d * 0.35, 0, 0); m.b.position.set(d * 0.65, 0, 0);
    m.g.position.copy(m.c); m.g.rotation.set(m.r[0] + t * 0.4, m.r[1] + t * 0.3, 0);
  });
});

// methane-like molecule: fast H vibrations (36-42)
element(36, 42, el => {
  const mC = mat(C.cyan, 0.25), mH = mat(C.ink, 0.15), mBd = mat(C.muted, 0.15, 0.7); el.mats.push(mC, mH, mBd);
  const c = mkAtom(mC, 1.15), dirs = [V3(1, 1, 1), V3(1, -1, -1), V3(-1, 1, -1), V3(-1, -1, 1)].map(v => v.normalize());
  const hs = dirs.map(() => mkAtom(mH, 0.6)), bonds = new THREE.InstancedMesh(CYL_THIN, mBd, 4);
  const hold = new THREE.Group(); hold.add(c, ...hs, bonds); el.g.add(hold);
  el.update = t => {
    const u = t - 36; hold.rotation.set(0.4 + u * 0.15, u * 0.5, 0); hold.position.y = 0.4;
    hold.scale.setScalar(Math.max(0.001, easeBack((u - 0.2) / 0.5)) * 1.6);
    dirs.forEach((d, i) => { const L = 1.9 + 0.32 * Math.sin(u * 26 + i * 1.7); hs[i].position.copy(d).multiplyScalar(L); setBond(bonds, i, V3(0, 0, 0), hs[i].position, 0.7); });
    bonds.instanceMatrix.needsUpdate = true;
  };
});

// end of shots for 1.4 (bars and energy plot are drawn in 2D)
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
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => { const s = u > BOOM - 24 ? 0.5 * Math.sin(u * 40) * Math.exp(-3 * (u - (BOOM - 24))) : 0; return { pos: V3(s, s * 0.6, 26), look: V3(s, -5.1, 0) }; },
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 22), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.5, 0) }),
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

// ---------- 2D plots ----------
const PL = { x0: 120, x1: 960, yc: 600, amp: 100, top: 430, bot: 770 };
const TX = tau => PL.x0 + tau / TAU_MAX * (PL.x1 - PL.x0);
const TY = x => PL.yc - x * PL.amp;
function axes(a) {
  ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(PL.x0, PL.top); ctx.lineTo(PL.x0, PL.bot); ctx.moveTo(PL.x0, PL.yc); ctx.lineTo(PL.x1 + 10, PL.yc); ctx.stroke();
  ctx.fillStyle = C.muted; ctx.font = `500 34px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText('time', PL.x1 + 10, PL.yc + 44);
}
function clipPlot() { ctx.beginPath(); ctx.rect(PL.x0 - 10, PL.top - 10, PL.x1 - PL.x0 + 40, PL.bot - PL.top + 20); ctx.clip(); }
function trueCurve(tauEnd, alpha, width = 4) {
  ctx.save(); clipPlot(); ctx.globalAlpha *= alpha; ctx.strokeStyle = C.amber; ctx.lineWidth = width; ctx.beginPath();
  for (let tau = 0; tau <= tauEnd; tau += 0.03) { const x = TX(tau), y = TY(Math.sin(tau)); tau ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function runDots(pts, tn, color, r) {
  ctx.save(); clipPlot(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 4; ctx.beginPath();
  const vis = pts.filter(([tau]) => tau <= tn + 1e-9);
  vis.forEach(([tau, x], i) => { const X = TX(tau), Yv = TY(x); i ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }); ctx.stroke();
  vis.forEach(([tau, x]) => { ctx.beginPath(); ctx.arc(TX(tau), TY(x), r, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
}
function drawPlots(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3);
  const aPlot = winAlpha(6, 36, t);
  ctx.save();
  if (i >= 1 && i <= 5 && aPlot > 0) {
    axes(aPlot); ctx.globalAlpha = aPlot;
    if (i === 1) {
      trueCurve(tauNow(u), 1, 6);
      const kb = easeOut((u - 3.0) / 0.5) * clamp((5.9 - u) / 0.3);
      if (kb > 0) {   // period bracket between two peaks
        ctx.globalAlpha = aPlot * kb; const x1 = TX(Math.PI / 2), x2 = TX(Math.PI / 2 + 2 * Math.PI), y = TY(1) - 30;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y + 12); ctx.lineTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2, y + 12); ctx.stroke();
        ctx.fillStyle = C.ink; ctx.font = `700 44px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('10 fs', (x1 + x2) / 2, y - 16);
      }
    } else if (i <= 4) {
      trueCurve(TAU_MAX, 0.45, 4);
      runDots(RUNS[i], tauNow(u), i === 2 ? C.cyan : C.coral, i === 2 ? 6 : 11);
    } else {   // shot 6: 15 steps across one vibration
      const per = 2 * Math.PI, sc = TAU_MAX / per;   // stretch one period across the plot
      ctx.save(); clipPlot(); ctx.strokeStyle = C.amber; ctx.lineWidth = 5; ctx.beginPath();
      for (let s = 0; s <= per; s += 0.02) { const X = TX(s * sc), Yv = TY(Math.sin(s)); s ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); } ctx.stroke(); ctx.restore();
      const n = Math.floor(clamp((u - 0.5) / 3.2) * 15.999);
      ctx.fillStyle = C.cyan; for (let k = 0; k <= Math.min(n, 15); k++) { const s = k / 15 * per; ctx.beginPath(); ctx.arc(TX(s * sc), TY(Math.sin(s)), 10, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (i === 7) {   // cost bars
    ctx.globalAlpha = a;
    [[C.cyan, '1 fs', 1, 380], [C.amber, '2 fs', 2, 560]].forEach(([c, lab, f, y]) => {
      const p = clamp((u - 0.6) * f / 4.4);
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(260, y, 560, 56, 28); ctx.fill();
      ctx.fillStyle = c; rr(260, y, Math.max(56, 560 * p), 56, 28); ctx.fill();
      ctx.font = `700 46px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = c; ctx.fillText(lab, 235, y + 44);
      ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = `700 42px ${FONT}`;
      ctx.fillText(Math.round(p * 1e6 / f).toLocaleString('en-US'), 540, y + 110);
    });
    ctx.font = `500 34px ${FONT}`; ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.fillText('steps for 1 ns', 540, 300);
  }
  if (i === 8) {   // energy check
    ctx.globalAlpha = a; const X0 = 140, X1 = 940, Yc = 560;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, 330); ctx.lineTo(X0, 760); ctx.lineTo(X1 + 10, 760); ctx.stroke();
    const p = clamp((u - 0.5) / 3.8);
    [[C.cyan, s => 0.6 * Math.sin(s * 90) * 0.6, 'small Δt'], [C.coral, s => -s * 260 + 8 * Math.sin(s * 70), 'big Δt']].forEach(([c, f, lab]) => {
      ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath();
      for (let s = 0; s <= p; s += 0.004) { const X = X0 + 10 + s * (X1 - X0 - 20), Yv = Yc + f(s); s ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }
      ctx.stroke();
      if (p > 0.95) { ctx.fillStyle = c; ctx.font = `700 40px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText(lab, X1, Yc + f(1) + (c === C.cyan ? 60 : -24)); }
    });
  }
  ctx.restore();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

const HY = 872;
function shotText(t) {
  drawPlots(t);
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['How big should', [['each ', C.ink], ['step', C.cyan], [' be?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.4', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock(['Atoms vibrate', [['very ', C.ink], ['fast', C.amber]]], { y: HY, u }); break;
    case 2: textBlock([[['Small', C.cyan], [' steps follow', C.ink]], 'every wiggle'], { y: HY, u }); break;
    case 3: textBlock([[['Big', C.coral], [' steps miss', C.ink]], 'the wiggles'], { y: HY, u }); break;
    case 4: textBlock([[['Too big: the', C.ink]], [['simulation ', C.ink], ['explodes', C.coral]]], { y: HY, u, tin: 0.6 }); break;
    case 5: textBlock([[['Use ', C.ink], ['10–20 steps', C.cyan]], 'per vibration'], { y: HY, u }); break;
    case 6: textBlock(['Hydrogen vibrations', [['set ', C.ink], ['Δt ≈ 1 fs', C.amber]]], { y: HY, u }); break;
    case 7: textBlock([[['Smaller', C.cyan], [' steps cost more', C.ink]]], { y: HY + 40, u }); break;
    case 8: textBlock([[['Check: ', C.ink], ['energy', C.cyan]], 'stays flat'], { y: HY, u }); break;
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

  // sfx (lesson 1.4)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  const stepTime = (shot, tau) => t0 + shot * 6 + 0.6 + tau / TAU_MAX * 4.6;
  RUNS[2].forEach(([tau]) => tone('sine', 1650, stepTime(2, tau), { a: 0.001, hold: 0.006, r: 0.03, peak: 0.05, out: sfx }));
  RUNS[3].forEach(([tau]) => tone('triangle', 420, stepTime(3, tau), { a: 0.002, r: 0.12, peak: 0.16, out: sfx }));
  RUNS[4].slice(0, 4).forEach(([tau], k) => tone('triangle', 420 + k * 120, stepTime(4, tau), { a: 0.002, r: 0.12, peak: 0.16, out: sfx }));
  tone('sine', 90, t0 + BOOM, { a: 0.003, r: 0.9, peak: 0.7, f2: 32, ft: 0.6, out: sfx });
  noiseHit(t0 + BOOM, { type: 'lowpass', f: 1500, peak: 0.35, a: 0.003, r: 0.7, out: sfx });
  for (let k = 0; k < 16; k++) tone('sine', 900 + k * 40, t0 + 30.5 + k * 3.2 / 15, { a: 0.002, hold: 0.01, r: 0.08, peak: 0.12, out: sfx });
  tone('sawtooth', 120, t0 + 42.6, { a: 2.0, hold: 0, r: 0.2, peak: 0.04, f2: 700, ft: 2.2, lp: 2500, out: sfx });
  tone('sawtooth', 120, t0 + 42.6, { a: 4.2, hold: 0, r: 0.25, peak: 0.035, f2: 700, ft: 4.4, lp: 2500, out: sfx });
  [[880, 49.0], [1320, 49.1]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.08, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `time-step.${ext}`;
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
