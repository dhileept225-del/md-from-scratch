import * as THREE from 'three';

// ---------- constants ----------
const W = 1080, DUR = 60, SHOT = 6, XF = 0.8;
const C = { bg0: '#060C1A', bg1: '#14305C', cyan: '#38E1FF', coral: '#FF6B6B', amber: '#FFC24B', ink: '#F2F5FA', muted: '#8FA3C7' };
const FONT = '"Space Grotesk", "Noto Sans", sans-serif';

// event times shared by picture and sound
const EV = {
  boundaries: [6, 12, 18, 24, 30, 36, 42, 48, 54],
  pull: 12.5, balance: 20.3, push: 25.45, draw: 30.3, blips: [36.5, 36.9], formula: 42.35, bell: 54.35,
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

// ===== Lesson 1.2 video: the Lennard-Jones potential =====
const S = 3, AR = 1.5;                       // world units per sigma, atom radius (sigma/2)
const RMIN = Math.pow(2, 1 / 6);
const LJV = r => 4 * (Math.pow(r, -12) - Math.pow(r, -6));
const LJF = r => 24 * (2 * Math.pow(r, -13) - Math.pow(r, -7));   // + = push
function rAt(t) {
  if (t < 6) return 3.2 + 0.03 * Math.sin(t * 2);
  if (t < 12) return lerp(3.2, 3.0, ease((t - 6) / 1.5)) + 0.03 * Math.sin(t * 2);
  if (t < 18) return lerp(3.0, 1.6, ease((t - 12.4) / 5));
  if (t < 24) return lerp(1.6, RMIN, ease((t - 18.2) / 2.2));
  if (t < 30) { const u = t - 24; return u < 1.5 ? lerp(RMIN, 0.93, ease(u / 1.5)) : RMIN + (0.93 - RMIN) * Math.cos(4.2 * (u - 1.5)) * Math.exp(-0.5 * (u - 1.5)); }
  const u = t - 30; return RMIN - 0.02 * (1 - ease(u / 0.5)) + ease(u / 1.5) * (0.09 + 0.2 * Math.sin(2.6 * u));
}

// two atoms + arrows + ruler (0-42)
element(0, 42, el => {
  const mA = mat(C.cyan, 0.22), mB = mat(C.coral, 0.22), mF = mat(C.amber, 0.4); el.mats.push(mA, mB, mF);
  const A = new THREE.Mesh(SPH, mA), B = new THREE.Mesh(SPH, mB); A.scale.setScalar(AR); B.scale.setScalar(AR);
  const fa = makeArrow(mF), fb = makeArrow(mF);
  el.g.add(A, B, fa, fb);
  el.update = t => {
    const r = rAt(t), x = r * S / 2;
    A.position.set(-x, 0, 0); B.position.set(x, 0, 0);
    const F = t < 6 || t > 30 ? 0 : LJF(r) * (t < 12 ? 0 : 1);
    const L = F > 0 ? Math.min(3.6, 1.0 + 1.2 * Math.log1p(F)) : Math.min(1.7, 2.4 * Math.sqrt(-F)), s = Math.sign(F);
    fa.visible = fb.visible = Math.abs(F) > 0.02;
    fa.setDir(new THREE.Vector3(-s, 0, 0)); fa.setLen(L); fa.position.set(-x, 2.4, 0);
    fb.setDir(new THREE.Vector3(s, 0, 0)); fb.setLen(L); fb.position.set(x, 2.4, 0);
    el.g.updateMatrixWorld(true);
    proj.A = project(new THREE.Vector3(-x, -2.3, 0)); proj.B = project(new THREE.Vector3(x, -2.3, 0));
  };
});

// many atoms (48-54)
element(48, 54, el => {
  const R = rng(91), P = [], col3 = [];
  while (P.length < 64) {
    const v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(6);
    if (v.length() > 6 || P.some(p => p.distanceTo(v) < 1.75)) continue;
    P.push(v); const k = R(); col3.push(k < 0.6 ? C.cyan : k < 0.85 ? C.coral : C.amber);
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, P.length); P.forEach((_, i) => atoms.setColorAt(i, col(col3[i])));
  const ph = P.map(() => [R() * 6, R() * 6, R() * 6, 2 + R() * 2]);
  el.g.add(atoms);
  el.update = t => {
    el.g.rotation.set(0.3, (t - 48) * 0.35, 0); el.g.position.y = 1.0;
    P.forEach((p, i) => {
      const f = ph[i][3], sc = 0.62 * easeBack((t - 48.15 - i * 0.012) / 0.45);
      dummy.position.set(p.x + 0.16 * Math.sin(f * t + ph[i][0]), p.y + 0.16 * Math.sin(f * 1.1 * t + ph[i][1]), p.z + 0.16 * Math.sin(f * 0.9 * t + ph[i][2]));
      dummy.scale.setScalar(Math.max(sc, 0.001)); dummy.quaternion.identity(); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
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
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cams = [
  u => ({ pos: V3(2 * Math.sin(u * 0.2), 1, lerp(48, 27, easeOut(u / 5.5))), look: V3(0, -1.6, 0) }),
  u => ({ pos: V3(0, 0.6, 27), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0.6, lerp(27, 25, u / 6)), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0.6, 25), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0.6 * Math.sin(u * 9) * Math.exp(-2 * Math.max(0, u - 1.5)) * (u > 1.4 ? 1 : 0), 0.6, 24), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 1.0, lerp(31, 28, u / 6)), look: V3(0, -0.6, 0) }),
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

// ---------- energy curve (shots 6-8) ----------
const PX = r => 150 + (r - 0.88) / (2.6 - 0.88) * 800;
const PY = v => 640 - v * 110;
function curvePath(fn, r1, r2) {
  ctx.beginPath(); let first = true;
  for (let r = 0.88; r <= r2 + 1e-9; r += 0.003) { const y = PY(fn(r)); if (r < r1) continue; first ? ctx.moveTo(PX(r), y) : ctx.lineTo(PX(r), y); first = false; }
}
function drawCurve(t) {
  const a = winAlpha(30, 48, t); if (a <= 0.002) return;
  ctx.save(); ctx.globalAlpha = a;
  // axes
  ctx.strokeStyle = 'rgba(143,163,199,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(150, 430); ctx.lineTo(150, 790); ctx.moveTo(150, PY(0)); ctx.lineTo(965, PY(0)); ctx.stroke();
  ctx.fillStyle = C.muted; ctx.font = `500 40px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('r', 975, PY(0) + 13);
  ctx.beginPath(); ctx.rect(140, 425, 840, 375); ctx.clip();
  // components (shot 8)
  const kc = easeOut((t - 42.5) / 0.9) * clamp((48.4 - t) / 0.4);
  if (kc > 0) {
    ctx.globalAlpha = a * kc; ctx.lineWidth = 5; ctx.setLineDash([14, 12]);
    ctx.strokeStyle = C.coral; curvePath(r => 4 * Math.pow(r, -12), 0.85, 3); ctx.stroke();
    ctx.strokeStyle = C.cyan; curvePath(r => -4 * Math.pow(r, -6), 0.85, 3); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = a;
  }
  // main curve, drawn left to right
  const p = easeOut((t - 30.3) / 2.0);
  ctx.strokeStyle = C.amber; ctx.lineWidth = 7; ctx.shadowColor = 'rgba(255,194,75,0.55)'; ctx.shadowBlur = 18;
  curvePath(LJV, 0.88, lerp(0.88, 2.6, p)); ctx.stroke(); ctx.shadowBlur = 0;
  // annotations (shot 7)
  const ka = easeOut((t - 36.5) / 0.6) * clamp((42.3 - t) / 0.4);
  if (ka > 0) {
    ctx.globalAlpha = a * ka;
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(PX(1), PY(0) - 14); ctx.lineTo(PX(1), PY(0) + 14); ctx.stroke();
    ctx.fillStyle = C.cyan; ctx.font = `700 46px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('σ', PX(1) + 18, PY(0) - 20);
    const xe = PX(RMIN);
    ctx.strokeStyle = C.ink; ctx.setLineDash([8, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xe - 40, PY(-1)); ctx.lineTo(xe + 40, PY(-1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.amber; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(xe, PY(0) + 6); ctx.lineTo(xe, PY(-1) - 6); ctx.stroke();
    ctx.fillStyle = C.amber;
    [[PY(0) + 4, 1], [PY(-1) - 4, -1]].forEach(([yy, d]) => { ctx.beginPath(); ctx.moveTo(xe, yy); ctx.lineTo(xe - 10, yy + 18 * d); ctx.lineTo(xe + 10, yy + 18 * d); ctx.fill(); });
    ctx.font = `700 46px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('ε', xe + 20, PY(-0.45) + 16);
    ctx.globalAlpha = a;
  }
  // marker following the atoms
  const km = clamp((t - 32.2) / 0.4) * clamp((42.2 - t) / 0.4);
  if (km > 0) {
    const r = rAt(t);
    ctx.globalAlpha = a * km; ctx.fillStyle = C.ink; ctx.shadowColor = 'rgba(255,255,255,0.8)'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(PX(r), PY(LJV(r)), 13, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
}
function drawRuler(t) {
  const a = clamp((t - 6.6) / 0.6) * clamp((41.6 - t) / 0.5);
  if (a <= 0 || !proj.A) return;
  ctx.save(); ctx.globalAlpha = a * 0.9; ctx.strokeStyle = C.muted; ctx.lineWidth = 3;
  const y = proj.A.y, x1 = proj.A.x, x2 = proj.B.x;
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.moveTo(x1, y - 12); ctx.lineTo(x1, y + 12); ctx.moveTo(x2, y - 12); ctx.lineTo(x2, y + 12); ctx.stroke();
  ctx.fillStyle = C.ink; ctx.font = `500 40px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('r', (x1 + x2) / 2, y + 46);
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  drawRuler(t); drawCurve(t);
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['How do atoms', [['feel each other?', C.cyan]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.2', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Far apart', C.cyan], [', they', C.ink]], 'barely notice'], { y: HY, u }); break;
    case 2: textBlock(['A bit closer:', [['a gentle ', C.ink], ['pull', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock(['At just the right', [['distance: ', C.ink], ['balance', C.amber]]], { y: HY, u }); break;
    case 4: textBlock(['Too close: a', [['huge ', C.ink], ['push', C.coral], [' back', C.ink]]], { y: HY, u, tin: 0.9 }); break;
    case 5: textBlock(['All of this is', [['one ', C.ink], ['curve', C.amber]]], { y: HY, u, tin: 0.6 }); break;
    case 6: textBlock([[['σ', C.cyan], [' sets size,', C.ink]], [['ε', C.amber], [' sets stickiness', C.ink]]], { y: HY, u }); break;
    case 7:
      textBlock([[['V = 4ε[(σ/r)', C.ink], ['12', C.coral, 'sup'], [' − (σ/r)', C.ink], ['6', C.cyan, 'sup'], [']', C.ink]]], { y: 250, size: 78, u, tin: 0.3 });
      textBlock([[['push', C.coral], [' + ', C.ink], ['pull', C.cyan], [' = one curve', C.ink]]], { y: HY + 40, u, tin: 0.9 });
      break;
    case 8: textBlock(['Same rule for', [['every pair', C.cyan], [' of atoms', C.ink]]], { y: HY, u, tin: 0.5 }); break;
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

  // sfx (lesson 1.2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('triangle', 520, t0 + EV.pull, { a: 0.01, r: 0.5, peak: 0.12, f2: 390, ft: 0.4, out: sfx });
  [660, 990].forEach((f, i) => tone('sine', f, t0 + EV.balance + i * 0.08, { a: 0.005, r: 1.4, peak: 0.13, out: sfx }));
  tone('sine', 95, t0 + EV.push, { a: 0.003, r: 0.5, peak: 0.6, f2: 40, ft: 0.25, out: sfx });
  noiseHit(t0 + EV.push, { type: 'lowpass', f: 1200, peak: 0.25, a: 0.003, r: 0.25, out: sfx });
  tone('sine', 300, t0 + EV.draw, { a: 0.1, hold: 1.6, r: 0.3, peak: 0.06, f2: 900, ft: 1.9, out: sfx });
  EV.blips.forEach((s, i) => tone('sine', 700 + i * 200, t0 + s, { a: 0.003, r: 0.15, peak: 0.2, f2: 1100 + i * 200, ft: 0.06, out: sfx }));
  tone('square', 400, t0 + EV.formula, { a: 0.005, r: 0.15, peak: 0.05, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  for (let k = 0; k < 6; k++) tone('sine', 500 + k * 90, t0 + 48.2 + k * 0.09, { a: 0.003, r: 0.12, peak: 0.12, f2: 900 + k * 90, ft: 0.05, out: sfx });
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
    dl.href = URL.createObjectURL(blob); dl.download = `lj-potential.${ext}`;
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
  ready: Promise.all([document.fonts.load(`700 80px ${FONT}`), document.fonts.load(`500 40px ${FONT}`), document.fonts.load('700 80px "Noto Sans"', 'σε'), document.fonts.load('500 40px "Noto Sans"', 'σε')]).then(() => renderFrame(1.6)),
  renderFrame, renderAudioWav, frameJPEG: q => out.toDataURL('image/jpeg', q),
};
