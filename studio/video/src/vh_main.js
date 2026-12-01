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

// ===== Lesson 6.4 video: Van Hove (2D drawn) =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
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
const cams = Array.from({ length: 10 }, (_, i) => i === 9 ? (u => ({ pos: V3(0, 0, lerp(27, 24, easeOut(u / 4))), look: V3(0, 0, 0) })) : (u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) })));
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
// ---------- 2D world ----------
const DATA = {"rc": [0.012, 0.038, 0.062, 0.088, 0.112, 0.138, 0.163, 0.188, 0.213, 0.238, 0.262, 0.288, 0.312, 0.338, 0.363, 0.388, 0.413, 0.438, 0.462, 0.488, 0.512, 0.538, 0.562, 0.588, 0.612, 0.638, 0.663, 0.688, 0.713, 0.738, 0.762, 0.788, 0.812, 0.838, 0.862, 0.888, 0.913, 0.938, 0.963, 0.988, 1.013, 1.038, 1.062, 1.088, 1.112, 1.138, 1.162, 1.188, 1.213, 1.238, 1.263, 1.288, 1.312, 1.338, 1.362, 1.388, 1.412, 1.438, 1.463, 1.488, 1.513, 1.538, 1.562, 1.588, 1.612, 1.638, 1.662, 1.688, 1.713, 1.738, 1.763, 1.788, 1.812, 1.838, 1.862, 1.888, 1.912, 1.938, 1.963, 1.988, 2.013, 2.038, 2.062, 2.088, 2.112, 2.138, 2.162, 2.188, 2.213, 2.238, 2.262, 2.288, 2.312, 2.338, 2.362, 2.388, 2.413, 2.438, 2.463, 2.488, 2.512, 2.538, 2.562, 2.588, 2.612, 2.638, 2.663, 2.688, 2.713, 2.738, 2.762, 2.788, 2.812, 2.838, 2.862, 2.888, 2.913, 2.938, 2.963, 2.988, 3.012, 3.038, 3.062, 3.088, 3.112, 3.138, 3.163, 3.188, 3.213, 3.238, 3.262, 3.288, 3.312, 3.338, 3.362, 3.388, 3.413, 3.438, 3.463, 3.488, 3.512, 3.538, 3.562, 3.588, 3.612, 3.638, 3.663, 3.688, 3.713, 3.738, 3.762, 3.788, 3.812, 3.838, 3.862, 3.888, 3.913, 3.938, 3.963, 3.988], "gs": {"0.1": [0.3661, 2.2301, 4.9676, 6.9813, 7.6019, 6.6098, 4.9104, 3.1522, 1.7501, 0.8476, 0.3608, 0.1448, 0.0517, 0.0188, 0.0031, 0.0018, 0.0005, 0.001, 0.0003, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "0.5": [0.0217, 0.1721, 0.4719, 0.8792, 1.3406, 1.7905, 2.188, 2.5516, 2.7958, 2.9176, 2.9216, 2.8618, 2.7055, 2.4823, 2.2871, 2.009, 1.7182, 1.4963, 1.2704, 1.0845, 0.8652, 0.7145, 0.5577, 0.4473, 0.3538, 0.2685, 0.2068, 0.1528, 0.1263, 0.094, 0.0638, 0.0535, 0.0368, 0.0249, 0.018, 0.0156, 0.0085, 0.0087, 0.0053, 0.004, 0.0024, 0.0024, 0.0008, 0.0005, 0.0003, 0.0003, 0.0005, 0.0, 0.0003, 0.0, 0.0003, 0.0003, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "2.0": [0.005, 0.0435, 0.0999, 0.1881, 0.2779, 0.4104, 0.5243, 0.6833, 0.8251, 0.9648, 1.0795, 1.2533, 1.284, 1.3873, 1.4453, 1.4782, 1.5575, 1.5926, 1.5837, 1.5497, 1.5818, 1.4841, 1.4431, 1.4233, 1.3083, 1.2539, 1.1945, 1.0859, 1.0254, 0.9771, 0.8753, 0.8446, 0.7506, 0.7104, 0.6362, 0.5898, 0.5393, 0.4841, 0.428, 0.3742, 0.3557, 0.3217, 0.2801, 0.2433, 0.2115, 0.1696, 0.1479, 0.1487, 0.132, 0.106, 0.0907, 0.0859, 0.0753, 0.0767, 0.0555, 0.0363, 0.043, 0.0299, 0.0246, 0.0184, 0.0184, 0.014, 0.0142, 0.0095, 0.0081, 0.0061, 0.0056, 0.0047, 0.0047, 0.0042, 0.0031, 0.0042, 0.0017, 0.0017, 0.0017, 0.0011, 0.0006, 0.0, 0.0003, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "5.0": [0.0019, 0.0112, 0.0169, 0.0419, 0.0694, 0.1056, 0.14, 0.1731, 0.2288, 0.2878, 0.3206, 0.3819, 0.4472, 0.5103, 0.5544, 0.6081, 0.6853, 0.7097, 0.7775, 0.8006, 0.8419, 0.9072, 0.9262, 0.9662, 0.9844, 1.0019, 1.0025, 0.9841, 1.0119, 1.0713, 1.0647, 1.0369, 1.0628, 1.055, 1.01, 0.9787, 0.9737, 0.9347, 0.9244, 0.8913, 0.8812, 0.8366, 0.7847, 0.7603, 0.6847, 0.6647, 0.6497, 0.6025, 0.5566, 0.5713, 0.5181, 0.485, 0.4719, 0.4141, 0.3891, 0.3637, 0.3438, 0.3212, 0.2941, 0.26, 0.2525, 0.2163, 0.2019, 0.2059, 0.1747, 0.1522, 0.1516, 0.13, 0.1238, 0.1097, 0.1012, 0.0934, 0.0903, 0.0738, 0.0678, 0.0581, 0.0522, 0.0494, 0.04, 0.0366, 0.0328, 0.0316, 0.0238, 0.0272, 0.0184, 0.0222, 0.0122, 0.0097, 0.0103, 0.0081, 0.0088, 0.0075, 0.0078, 0.0072, 0.0047, 0.0044, 0.0044, 0.0047, 0.0028, 0.0009, 0.0028, 0.0022, 0.0016, 0.0019, 0.0038, 0.0012, 0.0003, 0.0006, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]}, "gsr2": {"0.1": 0.0177, "0.5": 0.1161, "2.0": 0.3894, "5.0": 0.9072}, "rd": [0.014, 0.042, 0.07, 0.098, 0.126, 0.154, 0.182, 0.21, 0.238, 0.266, 0.294, 0.322, 0.35, 0.378, 0.406, 0.434, 0.462, 0.49, 0.518, 0.546, 0.574, 0.602, 0.63, 0.658, 0.686, 0.714, 0.742, 0.77, 0.798, 0.826, 0.854, 0.882, 0.91, 0.938, 0.966, 0.994, 1.022, 1.05, 1.078, 1.106, 1.134, 1.162, 1.19, 1.218, 1.246, 1.274, 1.302, 1.33, 1.358, 1.386, 1.414, 1.442, 1.47, 1.498, 1.526, 1.554, 1.582, 1.61, 1.638, 1.666, 1.694, 1.722, 1.75, 1.778, 1.806, 1.834, 1.862, 1.89, 1.918, 1.946, 1.974, 2.002, 2.03, 2.058, 2.085, 2.113, 2.141, 2.169, 2.197, 2.225, 2.253, 2.281, 2.309, 2.337, 2.365, 2.393, 2.421, 2.449, 2.477, 2.505, 2.533, 2.561, 2.589, 2.617, 2.645, 2.673, 2.701, 2.729, 2.757, 2.785, 2.813, 2.841, 2.869, 2.897, 2.925, 2.953, 2.981, 3.009, 3.037, 3.065, 3.093, 3.121, 3.149, 3.177, 3.205, 3.233, 3.261, 3.289, 3.317, 3.345], "gd": {"0.0": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.002, 0.032, 0.319, 1.083, 1.947, 2.702, 2.941, 3.006, 2.666, 2.247, 1.949, 1.653, 1.377, 1.174, 1.025, 0.925, 0.832, 0.697, 0.688, 0.62, 0.606, 0.551, 0.589, 0.569, 0.597, 0.582, 0.621, 0.634, 0.694, 0.733, 0.776, 0.874, 0.935, 1.0, 1.073, 1.11, 1.142, 1.191, 1.225, 1.266, 1.263, 1.269, 1.293, 1.262, 1.265, 1.216, 1.168, 1.135, 1.072, 1.021, 0.988, 0.945, 0.903, 0.888, 0.861, 0.821, 0.829, 0.81, 0.828, 0.835, 0.845, 0.857, 0.88, 0.902, 0.95, 0.956, 0.982, 1.033, 1.06, 1.065, 1.091, 1.107, 1.096, 1.109, 1.094, 1.115, 1.1, 1.095, 1.073, 1.041, 1.045, 1.051, 1.026, 0.998, 0.999, 0.982, 0.955, 0.947], "0.5": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.003, 0.002, 0.008, 0.003, 0.005, 0.012, 0.021, 0.02, 0.035, 0.049, 0.054, 0.068, 0.106, 0.157, 0.186, 0.243, 0.328, 0.432, 0.553, 0.637, 0.833, 0.944, 1.096, 1.307, 1.379, 1.47, 1.602, 1.684, 1.668, 1.683, 1.619, 1.562, 1.444, 1.354, 1.242, 1.111, 1.045, 0.919, 0.853, 0.794, 0.739, 0.688, 0.661, 0.653, 0.656, 0.671, 0.687, 0.705, 0.744, 0.785, 0.828, 0.891, 0.935, 0.992, 1.065, 1.069, 1.131, 1.17, 1.175, 1.195, 1.208, 1.205, 1.189, 1.193, 1.182, 1.173, 1.146, 1.095, 1.076, 1.043, 1.004, 0.977, 0.946, 0.909, 0.885, 0.873, 0.866, 0.852, 0.842, 0.841, 0.865, 0.879, 0.894, 0.923, 0.934, 0.957, 0.994, 1.013, 1.043, 1.058, 1.073, 1.091, 1.104, 1.105, 1.09, 1.088, 1.087, 1.077, 1.07, 1.053, 1.052, 1.026, 1.013, 1.005, 0.992, 0.976, 0.965, 0.957], "1.0": [0.0, 0.0, 0.0, 0.0, 0.0, 0.014, 0.01, 0.022, 0.023, 0.037, 0.03, 0.032, 0.04, 0.048, 0.064, 0.098, 0.108, 0.119, 0.109, 0.125, 0.168, 0.184, 0.224, 0.265, 0.335, 0.352, 0.436, 0.495, 0.577, 0.658, 0.75, 0.802, 0.899, 0.98, 1.076, 1.157, 1.209, 1.257, 1.324, 1.343, 1.378, 1.343, 1.362, 1.293, 1.283, 1.218, 1.153, 1.105, 1.082, 0.989, 0.949, 0.874, 0.858, 0.808, 0.794, 0.769, 0.806, 0.788, 0.774, 0.821, 0.846, 0.867, 0.899, 0.908, 0.957, 0.983, 1.011, 1.045, 1.061, 1.116, 1.113, 1.122, 1.137, 1.138, 1.141, 1.119, 1.13, 1.108, 1.086, 1.082, 1.034, 1.031, 1.014, 0.989, 0.97, 0.936, 0.933, 0.909, 0.904, 0.898, 0.918, 0.896, 0.906, 0.912, 0.927, 0.938, 0.955, 0.963, 0.992, 1.004, 1.024, 1.042, 1.053, 1.066, 1.061, 1.069, 1.072, 1.063, 1.063, 1.055, 1.051, 1.048, 1.036, 1.026, 1.011, 0.997, 0.991, 0.976, 0.979, 0.967], "3.0": [0.0, 0.54, 0.066, 0.306, 0.289, 0.387, 0.278, 0.238, 0.348, 0.334, 0.285, 0.396, 0.352, 0.428, 0.397, 0.444, 0.428, 0.49, 0.526, 0.559, 0.522, 0.544, 0.62, 0.62, 0.661, 0.658, 0.713, 0.755, 0.775, 0.81, 0.885, 0.848, 0.877, 0.919, 0.966, 0.978, 0.991, 1.012, 0.993, 1.017, 1.019, 1.046, 1.057, 1.039, 1.043, 1.006, 1.024, 0.999, 0.999, 1.005, 0.979, 0.964, 0.984, 0.971, 0.954, 0.959, 0.966, 0.96, 0.961, 0.95, 0.992, 0.973, 0.957, 1.0, 0.984, 0.986, 0.998, 1.004, 1.011, 1.019, 1.018, 1.023, 1.022, 1.041, 1.018, 1.036, 1.033, 1.017, 1.031, 1.015, 1.023, 1.004, 0.996, 0.999, 0.996, 0.983, 0.985, 0.98, 0.982, 0.973, 0.972, 0.989, 0.985, 0.976, 0.973, 0.977, 0.983, 0.997, 0.992, 1.009, 1.006, 1.013, 1.011, 1.023, 1.008, 1.012, 1.025, 1.015, 1.012, 1.013, 1.016, 1.011, 1.005, 1.01, 1.009, 1.001, 1.001, 0.995, 0.995, 0.987]}, "rh": [0.012, 0.038, 0.062, 0.088, 0.112, 0.138, 0.163, 0.188, 0.213, 0.238, 0.262, 0.288, 0.312, 0.338, 0.363, 0.388, 0.413, 0.438, 0.462, 0.488, 0.512, 0.538, 0.562, 0.588, 0.612, 0.638, 0.663, 0.688, 0.713, 0.738, 0.762, 0.788, 0.812, 0.838, 0.862, 0.888, 0.913, 0.938, 0.963, 0.988, 1.013, 1.038, 1.062, 1.088, 1.112, 1.138, 1.162, 1.188, 1.213, 1.238, 1.263, 1.288, 1.312, 1.338, 1.362, 1.388, 1.412, 1.438, 1.463, 1.488, 1.513, 1.538, 1.562, 1.588, 1.612, 1.638, 1.662, 1.688, 1.713, 1.738, 1.763, 1.788, 1.812, 1.838, 1.862, 1.888, 1.912, 1.938, 1.963, 1.988, 2.013, 2.038, 2.062, 2.088, 2.112, 2.138, 2.162, 2.188, 2.213, 2.238, 2.262, 2.288, 2.312, 2.338, 2.362, 2.388, 2.413, 2.438, 2.463, 2.488, 2.512, 2.538, 2.562, 2.588, 2.612, 2.638, 2.663, 2.688, 2.713, 2.738, 2.762, 2.788, 2.812, 2.838, 2.862, 2.888, 2.913, 2.938, 2.963, 2.988], "hop": {"0.5": [0.035, 0.238, 0.603, 1.088, 1.571, 1.996, 2.328, 2.479, 2.475, 2.343, 2.094, 1.784, 1.464, 1.15, 0.847, 0.603, 0.43, 0.29, 0.192, 0.128, 0.084, 0.059, 0.046, 0.043, 0.042, 0.05, 0.063, 0.082, 0.107, 0.143, 0.193, 0.26, 0.329, 0.411, 0.505, 0.597, 0.69, 0.783, 0.845, 0.896, 0.915, 0.914, 0.881, 0.831, 0.759, 0.666, 0.572, 0.482, 0.399, 0.32, 0.251, 0.198, 0.155, 0.128, 0.104, 0.088, 0.078, 0.075, 0.069, 0.068, 0.065, 0.066, 0.067, 0.069, 0.067, 0.07, 0.069, 0.071, 0.072, 0.069, 0.069, 0.07, 0.071, 0.068, 0.066, 0.064, 0.06, 0.058, 0.056, 0.049, 0.044, 0.039, 0.033, 0.029, 0.024, 0.02, 0.018, 0.014, 0.012, 0.01, 0.009, 0.009, 0.008, 0.007, 0.006, 0.005, 0.006, 0.005, 0.006, 0.005, 0.005, 0.005, 0.004, 0.004, 0.004, 0.003, 0.004, 0.003, 0.004, 0.003, 0.002, 0.002, 0.002, 0.002, 0.002, 0.002, 0.001, 0.001, 0.001, 0.001], "1.0": [0.022, 0.145, 0.373, 0.653, 0.955, 1.217, 1.403, 1.509, 1.517, 1.434, 1.293, 1.099, 0.897, 0.707, 0.541, 0.404, 0.295, 0.211, 0.154, 0.118, 0.097, 0.083, 0.08, 0.082, 0.09, 0.1, 0.119, 0.145, 0.181, 0.227, 0.289, 0.362, 0.455, 0.545, 0.665, 0.79, 0.906, 1.021, 1.09, 1.163, 1.192, 1.186, 1.15, 1.083, 0.987, 0.884, 0.774, 0.664, 0.562, 0.476, 0.4, 0.336, 0.286, 0.255, 0.223, 0.212, 0.199, 0.191, 0.185, 0.186, 0.183, 0.186, 0.183, 0.189, 0.19, 0.189, 0.186, 0.196, 0.191, 0.196, 0.192, 0.194, 0.192, 0.191, 0.186, 0.182, 0.175, 0.162, 0.146, 0.137, 0.126, 0.116, 0.102, 0.093, 0.082, 0.074, 0.06, 0.057, 0.05, 0.046, 0.042, 0.039, 0.037, 0.034, 0.033, 0.031, 0.031, 0.029, 0.027, 0.028, 0.029, 0.024, 0.025, 0.025, 0.024, 0.023, 0.021, 0.02, 0.02, 0.019, 0.017, 0.016, 0.015, 0.013, 0.013, 0.011, 0.01, 0.009, 0.009, 0.007], "3.0": [0.004, 0.024, 0.054, 0.101, 0.152, 0.188, 0.225, 0.25, 0.255, 0.244, 0.23, 0.216, 0.185, 0.172, 0.151, 0.139, 0.133, 0.126, 0.132, 0.134, 0.137, 0.144, 0.151, 0.162, 0.172, 0.191, 0.199, 0.218, 0.244, 0.265, 0.305, 0.343, 0.365, 0.436, 0.497, 0.533, 0.606, 0.64, 0.7, 0.724, 0.739, 0.733, 0.74, 0.727, 0.708, 0.653, 0.62, 0.603, 0.568, 0.534, 0.496, 0.472, 0.475, 0.455, 0.446, 0.446, 0.441, 0.447, 0.456, 0.45, 0.461, 0.455, 0.477, 0.482, 0.479, 0.489, 0.493, 0.499, 0.502, 0.52, 0.517, 0.513, 0.505, 0.51, 0.491, 0.498, 0.47, 0.458, 0.447, 0.44, 0.412, 0.396, 0.385, 0.37, 0.348, 0.327, 0.306, 0.306, 0.289, 0.273, 0.266, 0.274, 0.26, 0.248, 0.234, 0.249, 0.24, 0.218, 0.224, 0.215, 0.211, 0.208, 0.205, 0.2, 0.196, 0.186, 0.173, 0.176, 0.168, 0.16, 0.145, 0.145, 0.134, 0.128, 0.125, 0.121, 0.116, 0.101, 0.099, 0.098]}, "ta": [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.0, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 4.0, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 5.0, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 6.0], "Fs": [1.0, 0.862, 0.675, 0.5512, 0.4622, 0.3959, 0.3445, 0.3023, 0.2664, 0.2358, 0.2095, 0.1872, 0.1681, 0.1513, 0.1365, 0.1231, 0.111, 0.1001, 0.0902, 0.0815, 0.0734, 0.0658, 0.059, 0.053, 0.0474, 0.0421, 0.0371, 0.0328, 0.0294, 0.0269, 0.0245, 0.0218, 0.0193, 0.0171, 0.0154, 0.0139, 0.0121, 0.0106, 0.0095, 0.0087, 0.0076, 0.0063, 0.0051, 0.0041, 0.0036, 0.0035, 0.0036, 0.0038, 0.004, 0.0038, 0.0034, 0.0031, 0.0029, 0.0025, 0.0023, 0.0021, 0.0019, 0.0014, 0.0008, 0.0003, 0.0001], "taua": 0.555, "a2": [[0.05, 0.0011], [0.2, 0.0456], [0.35, 0.0841], [0.5, 0.1099], [0.65, 0.1321], [0.8, 0.1439], [0.95, 0.1517], [1.1, 0.1563], [1.25, 0.1582], [1.4, 0.1568], [1.55, 0.1516], [1.7, 0.145], [1.85, 0.1393], [2.0, 0.1342], [2.15, 0.1288], [2.3, 0.1234], [2.45, 0.1174], [2.6, 0.1099], [2.75, 0.1023], [2.9, 0.0959], [3.05, 0.0898], [3.2, 0.0844], [3.35, 0.0797], [3.5, 0.0755], [3.65, 0.071], [3.8, 0.0666], [3.95, 0.063], [4.1, 0.0608], [4.25, 0.0592], [4.4, 0.058], [4.55, 0.0566], [4.7, 0.0552], [4.85, 0.0536], [5.0, 0.0518], [5.15, 0.0504], [5.3, 0.049], [5.45, 0.0479], [5.6, 0.047], [5.75, 0.0469], [5.9, 0.0476]]};
const BX0 = 150, BY0 = 140, BW = 780, BH = 600;
const NAT = 64;
const PTS = (() => { const R = rng(17), p = []; let g = 0; while (p.length < NAT && g++ < 50000) { const q = [BX0 + 30 + R() * (BW - 60), BY0 + 30 + R() * (BH - 60)]; if (p.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > 62)) p.push(q); } return p; })();
const PH = PTS.map((_, i) => { const R = rng(500 + i); return [R() * 6.28, R() * 6.28, 0.6 + R() * 1.4, R() * 6.28]; });
// position and velocity of atom k at time T with "temperature" amp
function mov(k, T, amp, w = 1) { const [p0, p1, f] = PH[k], om = f * w * 2.2; return { p: [PTS[k][0] + amp * Math.sin(om * T + p0), PTS[k][1] + amp * Math.sin(om * 1.3 * T + p1)], v: [amp * om * Math.cos(om * T + p0), amp * om * 1.3 * Math.cos(om * 1.3 * T + p1)] }; }
function heat(x) { x = clamp(x); const S = [[56, 225, 255], [255, 194, 75], [255, 107, 107]], k = x < 0.5 ? 0 : 1, f = x < 0.5 ? x * 2 : x * 2 - 1, a = S[k], b = S[k + 1]; return `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * f)).join(',')})`; }
function box(x = BX0, y = BY0, w = BW, h = BH) { ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h); }
function dot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
// formula with sub/superscripts: segs = [[text, color, 'sub'|'sup'|undefined], ...]
function formula(segs, x, y, size, k = 1) {
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const wOf = s => { ctx.font = `700 ${s[2] ? Math.round(size * 0.58) : size}px ${FONT}`; return ctx.measureText(s[0]).width; };
  let xx = x - segs.reduce((a, s) => a + wOf(s), 0) / 2;
  ctx.globalAlpha *= k;
  for (const s of segs) { const w = wOf(s); ctx.fillStyle = s[1]; ctx.fillText(s[0], xx, y + (s[2] === 'sub' ? size * 0.22 : s[2] === 'sup' ? -size * 0.42 : 0)); xx += w; }
}
function trace(arr, x0, x1, yb, yt, lo, hi, p, color, w = 4) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath();
  const n = Math.max(2, Math.floor(p * arr.length));
  for (let i = 0; i < n; i++) { const X = x0 + (x1 - x0) * i / (arr.length - 1), Y = yb - (arr[i] - lo) / (hi - lo) * (yb - yt); i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
  ctx.stroke();
}
function label(txt, x, y, c, size = 34, align = 'left') { ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(txt, x, y); }


function trace2(arr, x0, x1, yb, yt, lo, hi, p, color, w = 4) { trace(arr, x0, x1, yb, yt, lo, hi, p, color, w); }
function panel(title, arr, col, x0, x1, yt, yb, lo, hi, p, avg) {
  axes(x0, yt, x1, yb); label(title, x0 + 14, yt - 8, col, 34);
  trace(arr, x0 + 8, x1, yb, yt, lo, hi, p, col, 4);
  if (avg != null && p > 0.6) { const Y = yb - (avg - lo) / (hi - lo) * (yb - yt); ctx.setLineDash([12, 9]); ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, Y); ctx.lineTo(x1, Y); ctx.stroke(); ctx.setLineDash([]); }
}
function card(x, y, w, h, c, t1, t2, k, t3) {
  if (k <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(k);
  ctx.fillStyle = 'rgba(13,24,48,0.92)'; rr(x, y, w, h, 24); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
  tag(t1, x + w / 2, y + (t3 ? 70 : 90), c, 52); tag(t2, x + w / 2, y + (t3 ? 120 : 145), C.ink, 30); if (t3) tag(t3, x + w / 2, y + 160, C.muted, 28);
  ctx.restore();
}
function miniBox(cx0, cy0, w, h, T, amp) {
  box(cx0 - w / 2, cy0 - h / 2, w, h); const R = rng(77);
  for (let k = 0; k < 25; k++) { const x = cx0 - w / 2 + (k % 5 + 0.5 + (R() - 0.5) * 0.6) * w / 5, y = cy0 - h / 2 + (Math.floor(k / 5) + 0.5 + (R() - 0.5) * 0.6) * h / 5, om = 1 + R() * 2, p0 = R() * 6.28;
    dot(x + amp * Math.sin(om * T + p0), y + amp * Math.cos(om * 1.3 * T + p0), 11, k % 3 ? C.cyan : C.coral); }
}
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;


function hist(h, x0, x1, yb, H, color, k, fill = true) {
  const n = h.length, w = (x1 - x0) / n;
  h.forEach((y, j) => { const hh = H * y * k; if (fill) { ctx.fillStyle = color; ctx.fillRect(x0 + j * w + 2, yb - hh, w - 4, hh); } else { ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.strokeRect(x0 + j * w + 2, yb - hh, w - 4, hh); } });
}
function gaussCurve(x0, x1, yb, H, color, k) {
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.beginPath();
  for (let s = 0; s <= 1.0001; s += 0.01) { const T = 1.1 + 0.8 * s, y = Math.exp(-((T - 1.5) ** 2) / (2 * 0.118 ** 2)); const X = x0 + s * (x1 - x0), Y = yb - H * y * k; s ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
  ctx.stroke(); ctx.setLineDash([]);
}












function ion(x, y, r, pos) { dot(x, y, r, pos ? C.coral : C.cyan); if (r > 10) tag(pos ? '+' : '−', x, y + r * 0.38, '#060C1A', r * 1.1); }
function grid(x0, y0, n, sp, c = 'rgba(143,163,199,0.35)') { ctx.strokeStyle = c; ctx.lineWidth = 2; for (let k = 0; k <= n; k++) { ctx.beginPath(); ctx.moveTo(x0 + k * sp, y0); ctx.lineTo(x0 + k * sp, y0 + n * sp); ctx.moveTo(x0, y0 + k * sp); ctx.lineTo(x0 + n * sp, y0 + k * sp); ctx.stroke(); } }
function plotXY(xs, ys, X, Y, p, color, w = 5) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); const n = Math.max(2, Math.floor(p * xs.length)); let on = false;
  for (let q = 0; q < n; q++) { if (ys[q] == null) { on = false; continue; } const px = X(xs[q]), py = Y(ys[q]); on ? ctx.lineTo(px, py) : ctx.moveTo(px, py); on = true; }
  ctx.stroke();
}
const PX0 = 170, PX1 = 940, PYT = 190, PYB = 690;
function frameAxes(xl, yl, xt, yt) { axes(PX0, PYT, PX1, PYB); label(xl, (PX0 + PX1) / 2, PYB + 86, C.muted, 30, 'center'); label(yl, PX0 + 14, PYT - 14, C.muted, 30); xt.forEach(([v, s]) => label(s, v, PYB + 40, C.muted, 28, 'center')); yt.forEach(([v, s]) => label(s, PX0 - 12, v + 10, C.muted, 26, 'right')); }
function hline(Y, c = 'rgba(143,163,199,0.45)') { ctx.setLineDash([10, 8]); ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PX0, Y); ctx.lineTo(PX1, Y); ctx.stroke(); ctx.setLineDash([]); }
const TCOL = [C.cyan, C.amber, C.coral, C.ink];
const CLOUD = (() => { const R = rng(21), a = []; for (let k = 0; k < 120; k++) { const g = () => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.283 * R()); a.push([g(), g()]); } return a; })();
const NB = Array.from({ length: 6 }, (_, k) => [Math.cos(k * Math.PI / 3 + 0.3), Math.sin(k * Math.PI / 3 + 0.3)]);
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u, d = DATA;
  if (i === 0 || i === 1) {
    const cx0 = 540, cy0 = 430, s = i === 0 ? 0.5 + 0.5 * Math.sin(T * 0.9) : clamp((u - 0.3) / 3.5);
    ctx.strokeStyle = 'rgba(242,245,250,0.5)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx0, cy0, 34, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    CLOUD.forEach(([gx, gy], k) => { const kk = i === 1 ? clamp(s * 120 - k) : 1; if (kk <= 0) return; ctx.globalAlpha = a * (i === 1 ? 0.8 : 0.5) * kk; dot(cx0 + gx * 120 * Math.sqrt(s + 0.02), cy0 + gy * 120 * Math.sqrt(s + 0.02), 9, C.cyan); });
    ctx.globalAlpha = a;
    if (i === 1) { [0, 1, 2].forEach(k => { const [gx, gy] = CLOUD[k * 7]; if (s * 120 > k * 7) arrow2(cx0, cy0, gx * 120 * Math.sqrt(s + 0.02), gy * 120 * Math.sqrt(s + 0.02), C.amber, 4); }); if (u > 2.6) label('each dot: where one atom is at time t, if all start at the centre', 540, 120, C.cyan, 30, 'center'); }
  }
  if (i === 2) {
    const X = r => PX0 + r / 2 * (PX1 - PX0), Y = v => PYB - v / 4.6 * (PYB - PYT);
    frameAxes('distance moved r (σ)', '4πr² G_s(r, t)', [[X(0.5), '0.5'], [X(1), '1'], [X(1.5), '1.5']], []);
    ctx.save(); ctx.beginPath(); ctx.rect(PX0, PYT - 30, PX1 - PX0, PYB - PYT + 30); ctx.clip();
    ['0.1', '0.5', '2.0', '5.0'].forEach((t, k) => { const p = clamp((u - 0.3 - k * 0.9) / 0.9); if (p <= 0) return; plotXY(d.rc, d.gs[t], X, Y, p, TCOL[k], 4); const j = d.gs[t].indexOf(Math.max(...d.gs[t])); if (p > 0.9) label(`t = ${t}`, X(d.rc[j]) + 12, Math.max(PYT + 45, Y(d.gs[t][j]) - 14), TCOL[k], 30); });
    ctx.restore();
  }
  if (i === 3) {
    const X = t => PX0 + t / 6 * (PX1 - PX0), Y = v => PYB - v / 0.2 * (PYB - PYT);
    frameAxes('time (τ)', 'non-Gaussian parameter α₂(t)', [[X(2), '2'], [X(4), '4'], [X(6), '6']], [[Y(0.1), '0.1'], [Y(0.2), '0.2']]);
    plotXY(d.a2.map(q => q[0]), d.a2.map(q => q[1]), X, Y, clamp((u - 0.3) / 2.2), C.amber);
    if (u > 2.2) formula([['α', C.ink], ['2', C.ink, 'sub'], [' = 3⟨r', C.ink], ['4', C.ink, 'sup'], ['⟩ / 5⟨r', C.ink], ['2', C.ink, 'sup'], ['⟩', C.ink], ['2', C.ink, 'sup'], [' − 1', C.ink]], X(3.8), Y(0.17), 46);
    if (u > 3.2) label('0 for a Gaussian (smooth diffusion)', X(3.8), Y(0.04), C.muted, 30, 'center');
  }
  if (i === 4) {
    const X = r => PX0 + r / 2 * (PX1 - PX0), Y = v => PYB - v / 2.6 * (PYB - PYT);
    frameAxes('distance moved r (site spacing a = 1)', '4πr² G_s(r, t), hopping model', [[X(0.5), '0.5'], [X(1), '1'], [X(1.5), '1.5']], []);
    ctx.save(); ctx.beginPath(); ctx.rect(PX0, PYT - 30, PX1 - PX0, PYB - PYT + 30); ctx.clip();
    ['0.5', '1.0'].forEach((t, k) => { const p = clamp((u - 0.3 - k * 1.2) / 1.2); if (p <= 0) return; plotXY(d.rh, d.hop[t], X, Y, p, TCOL[k], 4); });
    ctx.restore();
    if (u > 2.8) { label('stayed (rattling)', X(0.32), Y(1.9), C.cyan, 30); label('hopped once', X(1.12), Y(1.0), C.amber, 30); }
  }
  if (i === 5) {
    const cx0 = 540, cy0 = 430, k = ease((u - 0.8) / 3.2);
    ctx.strokeStyle = 'rgba(242,245,250,0.5)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx0, cy0, 40, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(56,225,255,0.35)'; ctx.beginPath(); ctx.arc(cx0, cy0, 170, 0, 7); ctx.stroke();
    NB.forEach(([nx, ny], q) => { const wob = k * 90, ang = q * 1.7; dot(cx0 + nx * 170 + wob * Math.cos(ang + q), cy0 + ny * 170 + wob * Math.sin(ang * 1.3), 38, C.cyan); });
    if (k > 0.5) { ctx.globalAlpha = a * (k - 0.5) * 2; dot(cx0 + 25, cy0 - 15, 38, C.amber); ctx.globalAlpha = a; label('a neighbour takes the empty spot', 540, 760, C.amber, 30, 'center'); }
    label('where atom i was at t = 0', 540, 150, C.muted, 32, 'center');
  }
  if (i === 6) {
    const X = r => PX0 + r / 3.3 * (PX1 - PX0), Y = v => PYB - v / 3.4 * (PYB - PYT);
    frameAxes('distance r (σ)', 'G_d(r, t) / ρ', [[X(1), '1'], [X(2), '2'], [X(3), '3']], [[Y(1), '1'], [Y(2), '2'], [Y(3), '3']]); hline(Y(1));
    ['0.0', '0.5', '1.0', '3.0'].forEach((t, k) => { const p = clamp((u - 0.3 - k * 0.9) / 0.9); if (p <= 0) return; plotXY(d.rd, d.gd[t], X, Y, p, TCOL[k], 4); if (p > 0.9) { const j = d.gd[t].indexOf(Math.max(...d.gd[t])); label(`t = ${t}`, X(d.rd[j]) + 16 + k * 8, Y(d.gd[t][j]) - 8, TCOL[k], 30); } });
  }
  if (i === 7) {
    const X = t => PX0 + t / 3 * (PX1 - PX0), Y = v => PYB - v / 1.05 * (PYB - PYT);
    frameAxes('time (τ)', 'F_s(k, t) at k = 7.1/σ', [[X(1), '1'], [X(2), '2'], [X(3), '3']], [[Y(0.5), '0.5'], [Y(1), '1']]);
    plotXY(d.ta, d.Fs, X, Y, clamp((u - 0.3) / 2.0), C.cyan);
    if (u > 2.5) { hline(Y(1 / Math.E), C.amber); dot(X(d.taua), Y(1 / Math.E), 10, C.amber); label(`1/e at t = ${d.taua.toFixed(2)} τ (relaxation time)`, X(d.taua) + 24, Y(1 / Math.E) - 20, C.amber, 32); }
    if (u > 3.4) label('Fourier transform of G_s: quasi-elastic neutrons', X(1.6), Y(0.85), C.muted, 28, 'center');
  }
  if (i === 8) {
    [['Hopping?', 'look for a second G_s peak', C.cyan], ['α₂ > 0', 'heterogeneous dynamics', C.amber], ['G_d(r, t)', 'how long shells survive', C.coral], ['F_s(k, t)', 'compare with neutrons', C.ink]].forEach(([t1, t2, c], k) =>
      card(60 + (k % 2) * 500, 250 + Math.floor(k / 2) * 230, 460, 190, c, t1, t2, easeBack((u - 0.3 - k * 0.35) / 0.5)));
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['Van Hove', C.cyan]], [['functions', C.amber]]], { y: 870, size: 80, u, tin: -0.45 });
      textBlock([[['Lesson 6.4', C.muted]]], { y: 1045, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Where did ', C.ink], ['each atom', C.cyan]], 'go?'], { y: HY, u }); break;
    case 2: textBlock([[['Self part', C.cyan], [':', C.ink]], [['a ', C.ink], ['spreading', C.amber], [' cloud', C.ink]]], { y: HY, u }); break;
    case 3: textBlock([[['Gaussian', C.ink], ['?', C.ink]], [['Check ', C.ink], ['α₂', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['Hoppers', C.amber], [' show', C.ink]], [['two peaks', C.cyan]]], { y: HY, u }); break;
    case 5: textBlock([[['Distinct part', C.coral], [':', C.ink]], [['where ', C.ink], ['neighbours', C.cyan], [' go', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['The neighbour ', C.ink], ['shell', C.cyan]], [['melts', C.coral], [' away', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['Neutrons', C.amber], [' see it', C.ink]], [['as ', C.ink], ['F_s(k, t)', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Four uses', C.amber]], 'in real research'], { y: HY, u }); break;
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

  // sfx (lesson 6.4)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sawtooth', 200, t0 + 6.4, { a: 2.0, hold: 0, r: 0.3, peak: 0.04, f2: 500, ft: 2.2, lp: 1500, out: sfx });
  for (let k = 0; k < 6; k++) tone('sine', 600 + 50 * k, t0 + 12.8 + k * 0.2, { a: 0.003, r: 0.15, peak: 0.1, out: sfx });
  noiseHit(t0 + 18.6, { type: 'bandpass', f: 2000, q: 1, peak: 0.08, a: 0.8, hold: 0.6, r: 0.5, out: sfx });
  tone('sine', 300, t0 + 24.8, { a: 1.0, hold: 0.4, r: 0.6, peak: 0.06, f2: 200, ft: 1.4, out: sfx });
  noiseHit(t0 + 30.6, { type: 'bandpass', f: 1500, q: 1, peak: 0.06, a: 0.6, hold: 0.4, r: 0.5, out: sfx }); tone('sine', 640, t0 + 31.6, { a: 0.003, r: 0.4, peak: 0.12, out: sfx });
  [36.4, 36.9, 37.4].forEach((s, k) => tone('sine', 440 + k * 120, t0 + s, { a: 0.003, r: 0.3, peak: 0.14, out: sfx }));
  [42.4, 42.8, 43.2, 43.6].forEach((s, k) => tone('sine', 400 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.13, out: sfx }));
  [48.3, 48.65, 49.0, 49.35].forEach((s, k) => tone('sine', 500 + k * 110, t0 + s, { a: 0.003, r: 0.25, peak: 0.13, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `van-hove.${ext}`;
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
  ready: Promise.all([document.fonts.load(`700 80px ${FONT}`), document.fonts.load(`500 40px ${FONT}`), document.fonts.load('700 80px "Noto Sans"', 'σερΔ'), document.fonts.load('500 40px "Noto Sans"', 'σερΔ')]).then(() => renderFrame(1.6)),
  renderFrame, renderAudioWav, frameJPEG: q => out.toDataURL('image/jpeg', q),
};
