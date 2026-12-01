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

// ===== Lesson 5.4 video: Polarizable models (2D drawn) =====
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
const DATA = {"ind": {"r": [1.6, 1.65, 1.7, 1.75, 1.8, 1.85, 1.9, 1.95, 2.0, 2.05, 2.1, 2.15, 2.2, 2.25, 2.3, 2.35, 2.4, 2.45, 2.5, 2.55, 2.6, 2.65, 2.7, 2.75, 2.8, 2.85, 2.9, 2.95, 3.0, 3.05, 3.1, 3.15, 3.2, 3.25, 3.3, 3.35, 3.4, 3.45, 3.5, 3.55, 3.6, 3.65, 3.7, 3.75, 3.8, 3.85, 3.9, 3.95, 4.0, 4.05, 4.1, 4.15, 4.2, 4.25, 4.3, 4.35, 4.4, 4.45, 4.5, 4.55, 4.6, 4.65, 4.7, 4.75, 4.8, 4.85, 4.9, 4.95, 5.0, 5.05, 5.1, 5.15, 5.2, 5.25, 5.3, 5.35, 5.4, 5.45, 5.5, 5.55, 5.6, 5.65, 5.7, 5.75, 5.8, 5.85, 5.9, 5.95, 6.0, 6.05, 6.1, 6.15, 6.2], "e": [-36.735, -32.48, -28.824, -25.669, -22.933, -20.553, -18.473, -16.65, -15.046, -13.631, -12.379, -11.267, -10.277, -9.393, -8.603, -7.894, -7.256, -6.682, -6.163, -5.694, -5.268, -4.882, -4.53, -4.209, -3.917, -3.649, -3.404, -3.179, -2.972, -2.782, -2.607, -2.445, -2.296, -2.158, -2.03, -1.912, -1.802, -1.699, -1.604, -1.516, -1.433, -1.356, -1.285, -1.217, -1.155, -1.096, -1.041, -0.989, -0.94, -0.895, -0.852, -0.812, -0.774, -0.738, -0.704, -0.672, -0.642, -0.614, -0.587, -0.562, -0.538, -0.515, -0.493, -0.473, -0.454, -0.435, -0.418, -0.401, -0.385, -0.37, -0.356, -0.342, -0.329, -0.317, -0.305, -0.294, -0.283, -0.273, -0.263, -0.254, -0.245, -0.236, -0.228, -0.22, -0.213, -0.206, -0.199, -0.192, -0.186, -0.18, -0.174, -0.168, -0.163]}, "mut": {"r": [1.0, 1.01, 1.02, 1.03, 1.04, 1.05, 1.06, 1.07, 1.08, 1.09, 1.1, 1.11, 1.12, 1.13, 1.14, 1.15, 1.16, 1.17, 1.18, 1.19, 1.2, 1.21, 1.22, 1.23, 1.24, 1.25, 1.26, 1.27, 1.28, 1.29, 1.3, 1.31, 1.32, 1.33, 1.34, 1.35, 1.36, 1.37, 1.38, 1.39, 1.4, 1.41, 1.42, 1.43, 1.44, 1.45, 1.46, 1.47, 1.48, 1.49, 1.5, 1.51, 1.52, 1.53, 1.54, 1.55, 1.56, 1.57, 1.58, 1.59, 1.6, 1.61, 1.62, 1.63, 1.64, 1.65, 1.66, 1.67, 1.68, 1.69, 1.7, 1.71, 1.72, 1.73, 1.74, 1.75, 1.76, 1.77, 1.78, 1.79, 1.8, 1.81, 1.82, 1.83, 1.84, 1.85, 1.86, 1.87, 1.88, 1.89, 1.9, 1.91, 1.92, 1.93, 1.94, 1.95, 1.96, 1.97, 1.98, 1.99, 2.0, 2.01, 2.02, 2.03, 2.04, 2.05, 2.06, 2.07, 2.08, 2.09, 2.1, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 2.17, 2.18, 2.19, 2.2, 2.21, 2.22, 2.23, 2.24, 2.25, 2.26, 2.27, 2.28, 2.29, 2.3, 2.31, 2.32, 2.33, 2.34, 2.35, 2.36, 2.37, 2.38, 2.39, 2.4, 2.41, 2.42, 2.43, 2.44, 2.45, 2.46, 2.47, 2.48, 2.49, 2.5, 2.51, 2.52, 2.53, 2.54, 2.55, 2.56, 2.57, 2.58, 2.59, 2.6, 2.61, 2.62, 2.63, 2.64, 2.65, 2.66, 2.67, 2.68, 2.69, 2.7, 2.71, 2.72, 2.73, 2.74, 2.75, 2.76, 2.77, 2.78, 2.79, 2.8, 2.81, 2.82, 2.83, 2.84, 2.85, 2.86, 2.87, 2.88, 2.89, 2.9, 2.91, 2.92, 2.93, 2.94, 2.95, 2.96, 2.97, 2.98, 2.99, 3.0, 3.01, 3.02, 3.03, 3.04, 3.05, 3.06, 3.07, 3.08, 3.09, 3.1, 3.11, 3.12, 3.13, 3.14, 3.15, 3.16, 3.17, 3.18, 3.19, 3.2], "bare": [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, 3.99, 3.777, 3.59, 3.425, 3.278, 3.146, 3.027, 2.919, 2.821, 2.732, 2.65, 2.575, 2.505, 2.441, 2.381, 2.325, 2.273, 2.225, 2.179, 2.136, 2.096, 2.058, 2.023, 1.989, 1.957, 1.927, 1.898, 1.871, 1.845, 1.82, 1.797, 1.774, 1.753, 1.733, 1.713, 1.694, 1.676, 1.659, 1.642, 1.626, 1.611, 1.596, 1.582, 1.569, 1.555, 1.543, 1.531, 1.519, 1.507, 1.496, 1.486, 1.475, 1.466, 1.456, 1.447, 1.438, 1.429, 1.42, 1.412, 1.404, 1.396, 1.389, 1.381, 1.374, 1.367, 1.361, 1.354, 1.348, 1.342, 1.336, 1.33, 1.324, 1.318, 1.313, 1.308, 1.302, 1.297, 1.293, 1.288, 1.283, 1.279, 1.274, 1.27, 1.265, 1.261, 1.257, 1.253, 1.249, 1.246, 1.242, 1.238, 1.235, 1.231, 1.228, 1.225, 1.221, 1.218, 1.215, 1.212, 1.209, 1.206, 1.203, 1.2, 1.198, 1.195, 1.192, 1.19, 1.187, 1.185, 1.182, 1.18, 1.177, 1.175, 1.173, 1.171, 1.168, 1.166, 1.164, 1.162, 1.16, 1.158, 1.156, 1.154, 1.152, 1.15, 1.149, 1.147, 1.145, 1.143, 1.142, 1.14, 1.138, 1.137, 1.135, 1.133, 1.132, 1.13, 1.129, 1.127, 1.126, 1.124, 1.123, 1.122, 1.12, 1.119, 1.118, 1.116, 1.115, 1.114, 1.113, 1.111, 1.11, 1.109, 1.108, 1.107, 1.106, 1.104, 1.103, 1.102, 1.101, 1.1, 1.099, 1.098, 1.097], "thole": [0.826, 0.829, 0.833, 0.836, 0.839, 0.843, 0.846, 0.85, 0.853, 0.857, 0.86, 0.864, 0.868, 0.872, 0.876, 0.879, 0.883, 0.887, 0.892, 0.896, 0.9, 0.904, 0.908, 0.913, 0.917, 0.922, 0.926, 0.931, 0.935, 0.94, 0.944, 0.949, 0.954, 0.958, 0.963, 0.968, 0.973, 0.978, 0.983, 0.987, 0.992, 0.997, 1.002, 1.007, 1.012, 1.017, 1.022, 1.027, 1.032, 1.037, 1.042, 1.047, 1.052, 1.057, 1.062, 1.067, 1.072, 1.077, 1.082, 1.087, 1.092, 1.096, 1.101, 1.106, 1.11, 1.115, 1.12, 1.124, 1.129, 1.133, 1.137, 1.142, 1.146, 1.15, 1.154, 1.158, 1.162, 1.165, 1.169, 1.173, 1.176, 1.18, 1.183, 1.186, 1.19, 1.193, 1.196, 1.198, 1.201, 1.204, 1.206, 1.209, 1.211, 1.213, 1.215, 1.217, 1.219, 1.221, 1.223, 1.224, 1.226, 1.227, 1.229, 1.23, 1.231, 1.232, 1.233, 1.233, 1.234, 1.235, 1.235, 1.235, 1.236, 1.236, 1.236, 1.236, 1.236, 1.236, 1.235, 1.235, 1.235, 1.234, 1.234, 1.233, 1.232, 1.232, 1.231, 1.23, 1.229, 1.228, 1.227, 1.226, 1.225, 1.223, 1.222, 1.221, 1.22, 1.218, 1.217, 1.215, 1.214, 1.213, 1.211, 1.209, 1.208, 1.206, 1.205, 1.203, 1.201, 1.2, 1.198, 1.196, 1.195, 1.193, 1.191, 1.19, 1.188, 1.186, 1.184, 1.183, 1.181, 1.179, 1.177, 1.176, 1.174, 1.172, 1.171, 1.169, 1.167, 1.165, 1.164, 1.162, 1.16, 1.159, 1.157, 1.155, 1.154, 1.152, 1.151, 1.149, 1.148, 1.146, 1.144, 1.143, 1.141, 1.14, 1.138, 1.137, 1.135, 1.134, 1.133, 1.131, 1.13, 1.128, 1.127, 1.126, 1.124, 1.123, 1.122, 1.12, 1.119, 1.118, 1.117, 1.115, 1.114, 1.113, 1.112, 1.111, 1.11, 1.108, 1.107, 1.106, 1.105, 1.104, 1.103, 1.102, 1.101, 1.1, 1.099, 1.098, 1.097]}};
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
function site(x, y, R, dx, dy, k = 1) {   // polarizable atom: electron cloud shifted by (dx,dy)
  const g = ctx.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, R);
  g.addColorStop(0, `rgba(56,225,255,${0.55 * k})`); g.addColorStop(0.7, `rgba(56,225,255,${0.18 * k})`); g.addColorStop(1, 'rgba(56,225,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + dx, y + dy, R, 0, 7); ctx.fill();
  dot(x, y, 12, C.amber);
}
function spring(x0, y0, x1, y1, n = 9, amp = 14) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  ctx.strokeStyle = C.muted; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y0);
  for (let j = 1; j < 2 * n; j++) { const s = j / (2 * n), o = (j % 2 ? 1 : -1) * amp; ctx.lineTo(x0 + ux * L * s - uy * o, y0 + uy * L * s + ux * o); }
  ctx.lineTo(x1, y1); ctx.stroke();
}
function plotXY(xs, ys, X, Y, p, color, w = 5) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); const n = Math.max(2, Math.floor(p * xs.length)); let on = false;
  for (let q = 0; q < n; q++) { if (ys[q] == null) { on = false; continue; } const px = X(xs[q]), py = Y(ys[q]); on ? ctx.lineTo(px, py) : ctx.moveTo(px, py); on = true; }
  ctx.stroke();
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) {   // a site whose cloud follows an orbiting ion
    const cx = 540, cy = 420, ang = T * 1.1, R = 230, ix = cx + R * Math.cos(ang), iy = cy + R * 0.55 * Math.sin(ang), d = 34;
    site(cx, cy, 120, d * Math.cos(ang), d * 0.55 * Math.sin(ang)); ion(ix, iy, 30, true);
  }
  if (i === 1) {   // fixed charges ignore an approaching ion
    const ox = 380, oy = 430, k = ease((u - 0.4) / 2.2), ix = lerp(980, 700, k);
    ctx.strokeStyle = 'rgba(242,245,250,0.6)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ox - 70, oy + 80); ctx.lineTo(ox, oy); ctx.lineTo(ox + 70, oy + 80); ctx.stroke();
    dot(ox, oy, 46, C.cyan); dot(ox - 70, oy + 80, 28, C.coral); dot(ox + 70, oy + 80, 28, C.coral);
    tag('−0.83', ox, oy - 66, C.cyan, 36); tag('+0.42', ox - 90, oy + 150, C.coral, 32); tag('+0.42', ox + 90, oy + 150, C.coral, 32);
    ion(ix, oy + 30, 34, true);
    if (u > 3.0) label('charges never change', 540, 700, C.amber, 38, 'center');
  }
  if (i === 2) {   // induced dipole grows as the ion approaches
    const sx = 360, sy = 420, k = ease((u - 0.3) / 3.2), ix = lerp(960, 640, k), r = (ix - sx) / 140, E = 1 / (r * r), d = 70 * E;
    site(sx, sy, 125, d, 0); ion(ix, sy, 32, true);
    for (let j = -1; j <= 1; j++) arrow2(ix - 50, sy + j * 70, -(ix - sx - 230) * 0.5, 0, 'rgba(255,107,107,0.6)', 4);
    arrow2(sx + 10, sy + 170, -Math.min(260, 600 * E), 0, C.amber, 7); label('μ', sx - 30, sy + 230, C.amber, 40, 'center');
    formula([['μ = α E', C.ink]], 540, 150, 64);
  }
  if (i === 3) {   // E_pol vs r for Li+
    const d = DATA.ind, x0 = 170, x1 = 940, yt = 190, yb = 690, X = r => x0 + (r - 1.6) / 4.6 * (x1 - x0);
    const YY = e => yb - (e + 30) / 30 * (yb - yt);   // e in [-30, 0] -> bottom..top
    axes(x0, yt, x1, yb); label('distance r (Å)', (x0 + x1) / 2, yb + 86, C.muted, 30, 'center'); label('induction energy (kcal/mol)', x0 + 14, yt - 14, C.muted, 30);
    ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, YY(0)); ctx.lineTo(x1, YY(0)); ctx.stroke(); ctx.setLineDash([]);
    [2, 3, 4, 5, 6].forEach(r => label(String(r), X(r), yb + 40, C.muted, 28, 'center'));
    [0, -10, -20, -30].forEach(e => label(String(e), x0 - 12, YY(e) + 10, C.muted, 26, 'right'));
    const p = clamp((u - 0.3) / 2.2); plotXY(d.r.slice(2), d.e.slice(2), X, YY, p, C.cyan);
    if (u > 2.8) { dot(X(2), YY(-15.05), 10, C.coral); label('−15 at 2 Å', X(2) + 22, YY(-15.05) + 12, C.coral, 32); }
    if (u > 3.6) { dot(X(6), YY(-0.19), 10, C.amber); label('−0.2 at 6 Å', X(6), YY(-0.19) - 26, C.amber, 32, 'right'); }
    if (u > 4.2) formula([['∝ r', C.ink], ['−4', C.ink, 'sup']], 700, 470, 56);
  }
  if (i === 4) {   // many-body: same pairs, different total
    const conf = [[300, [0, 60, 120].map(t => t - 60), -41, 30], [780, [0, 120, 240], 0, 0]];
    conf.forEach(([cx, angs, E, sh], j) => {
      const k = easeOut((u - 0.3 - j * 0.7) / 0.7), cy = 400; if (k <= 0) return; ctx.globalAlpha = a * k;
      site(cx, cy, 100, sh * ease((u - 1.6 - j * 0.7) / 1.0), 0);
      angs.forEach(t => { const r = t * Math.PI / 180; ion(cx + 150 * Math.cos(r), cy - 150 * Math.sin(r), 24, true); });
      if (u > 2.6 + j * 0.5) tag(E ? '−41' : '0', cx, cy + 250, E ? C.coral : C.cyan, 64);
      ctx.globalAlpha = a;
    });
    if (u > 1.0) label('sum of pairs: −31 in both', 540, 170, C.amber, 38, 'center');
    if (u > 3.2) label('true energy (kcal/mol)', 540, 720, C.muted, 30, 'center');
  }
  if (i === 5) {   // mutual polarization: catastrophe vs Thole damping
    const d = DATA.mut, x0 = 170, x1 = 940, yt = 190, yb = 690, X = r => x0 + (r - 1.0) / 2.2 * (x1 - x0), Y = v => yb - v / 4 * (yb - yt);
    axes(x0, yt, x1, yb); label('distance between sites (Å)', (x0 + x1) / 2, yb + 86, C.muted, 30, 'center'); label('dipole / isolated dipole', x0 + 14, yt - 14, C.muted, 30);
    [1, 2, 3].forEach(v => label(String(v), x0 - 12, Y(v) + 10, C.muted, 26, 'right')); [1.0, 1.5, 2.0, 2.5, 3.0].forEach(r => label(r.toFixed(1), X(r), yb + 40, C.muted, 28, 'center'));
    ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, Y(1)); ctx.lineTo(x1, Y(1)); ctx.stroke(); ctx.setLineDash([]);
    const p = clamp((u - 0.3) / 1.8);
    const rev = (arr) => arr.slice().reverse();   // draw from large r toward small r
    plotXY(rev(d.r), rev(d.bare), X, Y, p, C.coral);
    if (u > 2.0) { ctx.setLineDash([12, 9]); ctx.strokeStyle = C.coral; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(1.43), yt); ctx.lineTo(X(1.43), yb); ctx.stroke(); ctx.setLineDash([]); label('blow-up', X(1.43) - 14, yt + 40, C.coral, 32, 'right'); }
    if (u > 2.6) { plotXY(rev(d.r), rev(d.thole), X, Y, clamp((u - 2.6) / 1.4), C.cyan); }
    if (u > 4.0) label('Thole damped', X(2.2), Y(1.25) - 20, C.cyan, 34, 'center');
  }
  if (i === 6) {   // Drude oscillator
    const cx = 380, cy = 430, k = ease((u - 0.6) / 2.6), ix = lerp(990, 700, k), r = (ix - cx) / 140, dd = 200 / (r * r);
    const dx = cx + 120 + dd;
    spring(cx + 30, cy, dx - 14, cy, 8, 14);
    dot(cx, cy, 34, C.coral); tag('core', cx, cy - 56, C.coral, 30);
    dot(dx, cy, 18, C.cyan); tag('q', dx, cy + 60, C.cyan, 34); tag('D', dx + 18, cy + 72, C.cyan, 22);
    ion(ix, cy, 32, true);
    formula([['α = q', C.ink], ['D', C.ink, 'sub'], ['²', C.ink], [' / k', C.ink], ['D', C.ink, 'sub']], 540, 150, 64);
    if (u > 3.4) label('spring stretches with the field', 540, 690, C.amber, 34, 'center');
  }
  if (i === 7) {   // three recipes
    [['Induced dipoles', 'AMOEBA · iterate to self-consistency', C.cyan], ['Drude oscillators', 'CHARMM Drude · SWM4-NDP water', C.amber], ['Fluctuating charges', 'charge flows within each molecule', C.coral]].forEach(([t1, t2, c], k) =>
      card(70, 130 + k * 200, 940, 175, c, t1, t2, easeBack((u - 0.3 - k * 0.45) / 0.5)));
  }
  if (i === 8) {   // when to use
    [['Ions', 'binding, selectivity', C.coral], ['Interfaces', 'air–water, electrodes', C.cyan], ['Ionic liquids', 'realistic dynamics', C.amber], ['q × 0.8', 'cheap mean-field shortcut', C.ink]].forEach(([t1, t2, c], k) =>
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
      textBlock([[['Polarizable', C.cyan]], [['models', C.amber]]], { y: 870, size: 80, u, tin: -0.45 });
      textBlock([[['Lesson 5.4', C.muted]]], { y: 1045, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Fixed charges', C.ink]], [['can\'t ', C.ink], ['respond', C.coral]]], { y: HY, u }); break;
    case 2: textBlock([[['A field ', C.ink], ['induces', C.amber]], [['a dipole: ', C.ink], ['μ = αE', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock([[['Strong', C.coral], [' up close,', C.ink]], [['gone by ', C.ink], ['6 Å', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['Induction is ', C.ink], ['not', C.coral]], [['pairwise additive', C.amber]]], { y: HY, u }); break;
    case 5: textBlock([[['Dipoles feed back', C.coral], [':', C.ink]], [['damping', C.cyan], [' prevents blow-up', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['Drude', C.amber], [': a charge', C.ink]], [['on a ', C.ink], ['spring', C.cyan]]], { y: HY, u }); break;
    case 7: textBlock([[['Three recipes', C.cyan], [',', C.ink]], [['2–4×', C.coral], [' the cost', C.ink]]], { y: HY, u }); break;
    case 8: textBlock([[['Worth it for ', C.ink], ['ions', C.coral]], [['and ', C.ink], ['interfaces', C.cyan]]], { y: HY, u }); break;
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

  // sfx (lesson 5.4)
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
    dl.href = URL.createObjectURL(blob); dl.download = `polarizable.${ext}`;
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
