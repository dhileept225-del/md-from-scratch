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

// ===== Lesson 2.1 video: units in MD =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };

// shots 1-2: an atom pair we zoom into (0-12)
element(0, 12, el => {
  const mA = mat(C.cyan, 0.25), mB = mat(C.coral, 0.25); el.mats.push(mA, mB);
  const A = mkAtom(mA, 1.6), B = mkAtom(mB, 1.6); el.g.add(A, B);
  const R = rng(5), cloud = [], mC = mat(C.muted, 0.15, 0.55); el.mats.push(mC);
  const inst = new THREE.InstancedMesh(SPH, mC, 120);
  for (let i = 0; i < 120; i++) { const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize().multiplyScalar(24 + R() * 30); cloud.push(v); }
  el.g.add(inst);
  el.update = t => {
    const d = 3.8 + 0.15 * Math.sin(t * 7);
    A.position.set(-d / 2, 0, 0); B.position.set(d / 2, 0, 0);
    cloud.forEach((v, i) => { dummy.position.copy(v); dummy.scale.setScalar(0.7); dummy.quaternion.identity(); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); });
    inst.instanceMatrix.needsUpdate = true; el.g.rotation.y = t * 0.08;
    el.g.updateMatrixWorld(true);
    proj.bar = [project(V3(-0.5, -2.1, 0)), project(V3(0.5, -2.1, 0))];
  };
});

// shot 6: a cluster that blows up when the forces are wrong (30-36)
const BLOW = 32.2;
element(30, 36, el => {
  const R = rng(66), P = [], col3 = [], dir = [];
  while (P.length < 56) {
    const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(5.5);
    if (v.length() > 5.5 || P.some(p => p.distanceTo(v) < 1.7)) continue;
    P.push(v); col3.push(R() < 0.6 ? C.cyan : R() < 0.5 ? C.coral : C.amber); dir.push(v.clone().normalize().multiplyScalar(0.6 + R()));
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, P.length); P.forEach((_, i) => atoms.setColorAt(i, col(col3[i]))); el.g.add(atoms);
  const ph = P.map(() => [R() * 6, R() * 6, R() * 6, 2 + R() * 2]);
  el.update = t => {
    el.g.rotation.set(0.3, (t - 30) * 0.3, 0); el.g.position.y = 1.2;
    const b = Math.max(0, t - BLOW), amp = 0.15 + 1.2 * clamp(b / 0.6);
    P.forEach((p, i) => {
      const f = ph[i][3] * (1 + 2 * clamp(b / 0.4));
      dummy.position.set(p.x + amp * Math.sin(f * t + ph[i][0]), p.y + amp * Math.sin(f * 1.1 * t + ph[i][1]), p.z + amp * Math.sin(f * 0.9 * t + ph[i][2])).addScaledVector(dir[i], 10 * b * b);
      dummy.scale.setScalar(0.6); dummy.quaternion.identity(); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
    });
    atoms.instanceMatrix.needsUpdate = true;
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
  u => ({ pos: V3(0, 0.5, lerp(60, 30, easeOut(u / 5.5))), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 0, lerp(30, 15, ease(u / 5))), look: V3(0, lerp(-2.2, -0.9, ease(u / 5)), 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => { const s = u > BLOW - 30 ? 0.5 * Math.sin(u * 40) * Math.exp(-3 * (u - (BLOW - 30))) : 0; return { pos: V3(s, 0.6 + s, 24), look: V3(s, -1.2, 0) }; },
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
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

// ---------- 2D drawing helpers ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function axes(x0, y0, x1, y1, xl) {
  ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.stroke();
  if (xl) { ctx.fillStyle = C.muted; ctx.font = `500 34px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText(xl, x1, y1 + 44); }
}
function poly(f, x0, x1, p, color, w, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
  for (let s = 0; s <= p + 1e-9; s += 0.004) { const X = x0 + s * (x1 - x0), Yv = f(s); s ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }
  ctx.stroke(); ctx.setLineDash([]);
}
function arrow2(x, y, dx, dy, color, w = 6) {
  const L = Math.hypot(dx, dy); if (L < 4) return; const ux = dx / L, uy = dy / L;
  ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx - ux * 16, y + dy - uy * 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx - ux * 24 - uy * 13, y + dy - uy * 24 + ux * 13); ctx.lineTo(x + dx - ux * 24 + uy * 13, y + dy - uy * 24 - ux * 13); ctx.closePath(); ctx.fill();
}
function tag(txt, x, y, color, size = 40, align = 'center') { ctx.font = `700 ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(txt, x, y); }
const GAS = [['Ne', 2.75, 36, C.cyan], ['Ar', 3.405, 119.8, C.amber], ['Xe', 4.10, 221, C.coral]];
const LJ = (r, s, e) => 4 * e * (Math.pow(s / r, 12) - Math.pow(s / r, 6));
function card(x, y, w, h, big, small, c, k) {
  if (k <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(k); const sc = 0.85 + 0.15 * Math.min(k, 1.1);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(13,24,48,0.85)'; rr(0, 0, w, h, 26); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
  if (small) tag(small, w / 2, 52, C.muted, 32);
  const fs = big.length > 4 ? 56 : big.length > 1 ? 74 : 92; tag(big, w / 2, small ? h / 2 + fs * 0.45 + 14 : h / 2 + fs * 0.36, c, fs);
  ctx.restore();
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  if (i === 1 && proj.bar) {   // scale bar 1 Å
    const k = easeOut((u - 3.2) / 0.5); if (k > 0) {
      ctx.globalAlpha = a * k; const [p1, p2] = proj.bar; ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.moveTo(p1.x, p1.y - 14); ctx.lineTo(p1.x, p1.y + 14); ctx.moveTo(p2.x, p2.y - 14); ctx.lineTo(p2.x, p2.y + 14); ctx.stroke();
      tag('1 Å', (p1.x + p2.x) / 2, p1.y + 64, C.ink, 52);
    }
  }
  if (i === 2) {
    [['Å', 'length', C.cyan], ['fs', 'time', C.amber], ['kcal/mol', 'energy', C.coral]].forEach(([b, s, c], k) => card(90 + k * 310, 300, 280, 300, b, s, c, easeBack((u - 0.4 - k * 0.35) / 0.5)));
  }
  if (i === 3) {
    [['LAMMPS', ['Å', 'fs', 'kcal/mol'], 300], ['GROMACS', ['nm', 'ps', 'kJ/mol'], 520]].forEach(([name, us, y], r) => {
      const kr = easeOut((u - 0.4 - r * 0.9) / 0.5); if (kr <= 0) return; ctx.globalAlpha = a * kr;
      tag(name, 70, y + 74, r ? C.amber : C.cyan, 48, 'left');
      [[340, 140], [500, 140], [660, 290]].forEach(([cxp, w], k) => card(cxp, y, w, 120, us[k], null, r ? C.amber : C.cyan, easeBack((u - 0.6 - r * 0.9 - k * 0.15) / 0.4)));
      ctx.globalAlpha = a;
    });
  }
  if (i === 4) {
    [['kcal', 'kJ', '× 4.184', C.coral], ['Å', 'nm', '÷ 10', C.cyan], ['fs', 'ps', '÷ 1000', C.amber]].forEach(([f, t, op, c], k) => {
      const kk = easeOut((u - 0.4 - k * 0.7) / 0.5); if (kk <= 0) return; const y = 330 + k * 150;
      ctx.globalAlpha = a * kk;
      tag(f, 230, y, C.ink, 64, 'right'); arrow2(270, y - 22, 170 * kk, 0, c, 7); tag(t, 470, y, C.ink, 64, 'left'); tag(op, 960, y, c, 64, 'right');
      ctx.globalAlpha = a;
    });
  }
  if (i === 5) {
    const k = clamp((u - (BLOW - 30) + 0.5) / 0.3) * clamp((BLOW - 30 + 1.6 - u) / 0.4);
    if (k > 0) { ctx.globalAlpha = a * k; ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(300, 70, 480, 150, 34); ctx.fill(); ctx.strokeStyle = C.coral; ctx.lineWidth = 4; ctx.stroke(); tag('× 4.184', 540, 185, C.coral, 104); }
  }
  if (i === 6 || i === 7) {   // LJ curves
    const X0 = 150, X1 = 950, rx = r => X0 + (r - 2.3) / (8.5 - 2.3) * (X1 - X0), vy = v => 540 - v * 1.0;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, 260); ctx.lineTo(X0, 860 - 60); ctx.moveTo(X0, vy(0)); ctx.lineTo(X1 + 10, vy(0)); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(X0 - 4, 250, X1 - X0 + 30, 540); ctx.clip();
    if (i === 6) {
      const s = 3.405, e = 119.8; ctx.strokeStyle = C.amber; ctx.lineWidth = 7; ctx.beginPath();
      for (let r = 2.9; r <= 8.5; r += 0.01) { const X = rx(r), Yv = vy(LJ(r, s, e)); r > 2.9 ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); } ctx.stroke();
      const kl = easeOut((u - 0.8) / 0.5), ke = easeOut((u - 2.4) / 0.5);
      if (kl > 0) {
        ctx.globalAlpha = a * kl; const xm = rx(s * Math.pow(2, 1 / 6));
        ctx.strokeStyle = C.cyan; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(rx(s), vy(0) - 18); ctx.lineTo(rx(s), vy(0) + 18); ctx.stroke();
        tag('σ', rx(s) - 14, vy(0) + 58, C.cyan, 48, 'right');
        ctx.strokeStyle = C.coral; ctx.beginPath(); ctx.moveTo(xm, vy(0) + 6); ctx.lineTo(xm, vy(-e) - 6); ctx.stroke();
        tag('ε', xm + 16, vy(-e / 2) + 14, C.coral, 48, 'left');
        const lines = [['σ', C.cyan], ['ε', C.coral], ['m', C.ink]];
        lines.forEach(([sym, c], q) => { const kq = ke > 0 ? easeOut((u - 2.4 - q * 0.35) / 0.4) : 0; tag(sym + (kq > 0.5 ? ' = 1' : ''), 760, 330 + q * 76, c, 58, 'left'); });
      }
      ctx.globalAlpha = a;
    } else {
      const k = ease((u - 1.4) / 2.0);
      GAS.forEach(([name, s, e, c]) => {
        ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); let first = true;
        for (let r = 0.88 * s; r <= 8.5; r += 0.01) {
          const xr = lerp(r, r / s * 3.405, k), yv = lerp(LJ(r, s, e), LJ(r, s, e) / e * 119.8, k);
          if (xr > 8.5) break; first ? ctx.moveTo(rx(xr), vy(yv)) : ctx.lineTo(rx(xr), vy(yv)); first = false;
        }
        ctx.stroke();
        const kl = 1 - easeOut((u - 1.0) / 0.4); if (kl > 0) { ctx.globalAlpha = a * kl; tag(name, rx(s * 1.12) + 30, vy(-e) + 16, c, 44, 'left'); ctx.globalAlpha = a; }
      });
    }
    ctx.restore();
  }
  if (i === 8) {
    const k1 = easeOut((u - 0.4) / 0.5), k2 = easeOut((u - 1.6) / 0.5);
    if (k1 > 0) { ctx.globalAlpha = a * k1; tag('τ = σ√(m/ε)', 540, 420, C.cyan, 110); }
    if (k2 > 0) { ctx.globalAlpha = a * k2; ctx.fillStyle = 'rgba(13,24,48,0.85)'; rr(190, 520, 700, 130, 30); ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.stroke(); tag('Argon: τ ≈ 2.16 ps', 540, 605, C.amber, 64); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['What units does', [['MD', C.cyan], [' use?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 2.1', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock(['Atoms live at', [['tiny', C.cyan], [' scales', C.ink]]], { y: HY, u }); break;
    case 2: textBlock([[['Length', C.cyan], [', ', C.ink], ['time', C.amber], [', ', C.ink], ['energy', C.coral]]], { y: HY + 40, u }); break;
    case 3: textBlock([[['Every code', C.ink], [' is different', C.ink]]], { y: HY + 40, u, tin: 0.6 }); break;
    case 4: textBlock([[['Easy to ', C.ink], ['mix up', C.coral]]], { y: HY + 40, u, tin: 0.6 }); break;
    case 5: textBlock(['One slip: forces', [['off by ', C.ink], ['4×', C.coral]]], { y: HY, u }); break;
    case 6: textBlock([[['Trick: ', C.cyan], ['reduced units', C.ink]]], { y: HY + 40, u }); break;
    case 7: textBlock([[['One curve', C.amber], [' for every', C.ink]], 'noble gas'], { y: HY, u }); break;
    case 8: textBlock([[['Convert back', C.cyan], [' at the end', C.ink]]], { y: HY + 40, u }); break;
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

  // sfx (lesson 2.1)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sine', 200, t0 + 6.3, { a: 4.5, hold: 0, r: 0.3, peak: 0.05, f2: 900, ft: 4.8, out: sfx });
  tone('sine', 1200, t0 + 9.2, { a: 0.003, r: 0.3, peak: 0.15, out: sfx });
  [12.4, 12.75, 13.1].forEach((s, k) => tone('sine', 500 + k * 150, t0 + s, { a: 0.003, r: 0.18, peak: 0.22, f2: 800 + k * 150, ft: 0.07, out: sfx }));
  [18.4, 19.3].forEach((s, k) => tone('sine', 520 + k * 200, t0 + s, { a: 0.003, r: 0.18, peak: 0.2, f2: 820 + k * 200, ft: 0.07, out: sfx }));
  [24.4, 25.1, 25.8].forEach((s, k) => tone('triangle', 440 + k * 110, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, out: sfx }));
  tone('square', 600, t0 + BLOW - 0.5, { a: 0.005, r: 0.2, peak: 0.05, f2: 300, ft: 0.15, lp: 2500, out: sfx });
  tone('sine', 90, t0 + BLOW, { a: 0.003, r: 0.9, peak: 0.7, f2: 32, ft: 0.6, out: sfx });
  noiseHit(t0 + BLOW, { type: 'lowpass', f: 1500, peak: 0.35, a: 0.003, r: 0.7, out: sfx });
  [38.4, 38.9].forEach((s, k) => tone('sine', 900 + k * 300, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, out: sfx }));
  tone('sine', 300, t0 + 43.4, { a: 0.4, hold: 1.2, r: 0.5, peak: 0.06, f2: 600, ft: 1.8, out: sfx });
  [[660, 45.5], [990, 45.6]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.1, out: sfx }));
  [48.4, 49.6].forEach((s, k) => tone('sine', 700 + k * 200, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 1000 + k * 200, ft: 0.06, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `units.${ext}`;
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
  ready: Promise.all([document.fonts.load(`700 80px ${FONT}`), document.fonts.load(`500 40px ${FONT}`), document.fonts.load('700 80px "Noto Sans"', 'σετΔ'), document.fonts.load('500 40px "Noto Sans"', 'σετΔ')]).then(() => renderFrame(1.6)),
  renderFrame, renderAudioWav, frameJPEG: q => out.toDataURL('image/jpeg', q),
};
