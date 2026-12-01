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

// ===== Lesson 7.2 video: ML potentials (2D drawn) =====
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
const DATA = {"Fr": [-8.376, -15.102, -12.92, -4.274, 6.316, 3.423, 3.838, -3.948, -0.785, 15.483, -3.385, 19.308, 0.787, 6.78, 4.774, 4.405, 8.064, -0.336, 2.705, -1.883, 1.302, -1.182, -0.825, 1.861, -1.688, 0.739, -11.837, -3.877, -0.029, -2.892, 0.72, 4.691, 1.969, -8.189, 3.384, 11.668, 11.869, -14.899, -1.01, -0.142, -3.964, -5.956, -1.166, -6.852, 0.104, -1.596, -5.959, 3.597, 1.503, -4.317, 7.248, 0.868, 12.844, -14.708, 7.751, -1.525, -10.623, 0.236, -11.359, 0.517, -0.782, -0.023, 1.438, -1.264, -4.777, 1.056, -4.494, -5.333, 3.015, 3.141, 0.719, 2.112, -8.104, 1.376, 5.987, 5.661, -2.937, 3.801, -1.346, 4.866, -4.846, -5.823, -2.936, 0.358, -6.13, -3.12, -2.958, -5.545, 0.892, 1.036, 4.296, -8.665, -6.687, -0.318, 1.025, -6.381, -1.822, -8.647, 5.509, -8.726, 7.594, -0.335, -9.219, -14.219, -4.178, 3.717, -0.692, -1.379, 2.929, 8.108, -2.32, 3.662, 2.336, 1.68, -5.549, -5.562, 2.942, -2.028, 0.64, -0.842, 1.282, -3.928, -10.906, -2.25, 2.71, -1.467, 4.584, 4.494, 6.183, 12.259, 2.217, -12.102, -2.174, 2.026, -1.251, -8.172, 3.678, 0.119, -6.275, 3.4, 2.605, -3.998, -1.114, 0.586, 0.98, 5.148, 4.318, 3.933, 3.752, -6.855, -3.116, 0.75, -3.186, 2.611, -0.942, 4.263, 2.206, 2.569, -0.393, -2.694, -8.442, 3.061, -5.151, -3.274, 4.582, 6.201, -2.773, 1.973, -0.464, 8.256, -11.588, 9.488, -5.8, 1.606, 7.361, -5.391, -2.498, -2.566, 6.294, -1.295], "Fm": [-8.354, -15.106, -12.837, -4.253, 6.394, 3.506, 3.908, -3.906, -0.864, 15.482, -3.317, 19.208, 0.755, 6.728, 4.745, 4.538, 8.048, -0.392, 2.737, -1.8, 1.212, -1.256, -0.841, 1.801, -1.588, 0.774, -11.999, -3.85, -0.022, -2.825, 0.719, 4.909, 2.053, -8.239, 3.311, 11.643, 11.901, -14.76, -0.954, -0.173, -3.951, -6.093, -1.119, -6.746, 0.138, -1.458, -5.963, 3.573, 1.368, -4.396, 7.252, 0.791, 12.707, -14.66, 7.631, -1.509, -10.577, 0.231, -11.379, 0.519, -0.774, -0.02, 1.278, -1.282, -4.875, 1.201, -4.434, -5.4, 3.025, 3.168, 0.762, 2.271, -8.153, 1.373, 5.989, 5.724, -2.913, 3.813, -1.319, 4.879, -4.785, -5.916, -2.991, 0.288, -6.235, -3.193, -2.883, -5.673, 0.821, 1.001, 4.249, -8.671, -6.74, -0.225, 1.043, -6.505, -1.885, -8.577, 5.362, -8.742, 7.644, -0.213, -9.114, -14.205, -4.151, 3.828, -0.663, -1.349, 2.8, 7.953, -2.309, 3.591, 2.333, 1.663, -5.451, -5.538, 2.978, -2.122, 0.727, -0.76, 1.357, -3.932, -10.916, -2.299, 2.797, -1.48, 4.642, 4.402, 6.141, 12.254, 2.176, -12.078, -2.172, 2.167, -1.168, -8.222, 3.699, 0.114, -6.385, 3.31, 2.703, -4.012, -1.192, 0.574, 0.936, 5.079, 4.293, 4.111, 3.752, -6.928, -3.184, 0.782, -3.114, 2.612, -1.08, 4.363, 2.223, 2.55, -0.407, -2.64, -8.462, 3.117, -5.368, -3.212, 4.661, 6.365, -2.813, 1.907, -0.486, 8.304, -11.665, 9.646, -5.926, 1.574, 7.373, -5.362, -2.632, -2.655, 6.336, -1.336], "Fp": [-8.235, -14.942, -12.862, -3.774, 6.166, 3.098, 3.542, -3.79, 0.165, 15.438, -2.803, 19.389, 1.014, 6.697, 4.765, 4.318, 7.914, -0.337, 1.852, -1.35, 1.581, -1.152, -0.811, 1.538, -1.652, 0.73, -12.053, -3.146, 0.572, -2.898, 0.757, 4.895, 2.428, -8.641, 3.607, 11.764, 12.218, -15.106, -0.996, 0.082, -4.052, -5.529, -0.923, -6.712, 0.137, -1.469, -6.223, 3.9, 1.5, -4.804, 7.359, 0.893, 13.066, -14.526, 7.454, -1.783, -10.893, 0.219, -10.934, 0.263, -0.58, -0.342, 1.216, -1.482, -4.806, 0.833, -4.385, -5.633, 3.036, 3.12, 0.53, 2.386, -8.075, 1.358, 6.098, 5.781, -3.071, 3.803, -1.532, 5.301, -4.887, -6.065, -3.076, 0.704, -6.003, -3.107, -2.658, -5.282, 0.924, 0.881, 4.752, -8.836, -6.958, 0.127, 1.012, -6.947, -2.059, -8.441, 5.119, -8.388, 7.896, 0.137, -8.848, -13.86, -4.22, 3.671, -0.94, -0.884, 3.565, 7.98, -2.471, 3.557, 2.085, 1.799, -5.17, -5.629, 3.382, -2.571, 0.685, -0.712, 0.932, -4.048, -10.478, -2.211, 2.493, -1.679, 4.354, 3.797, 5.677, 11.909, 2.092, -11.744, -2.347, 1.753, -0.692, -7.883, 4.222, 0.641, -6.52, 3.388, 2.481, -3.513, -1.116, 0.708, 1.338, 4.882, 4.712, 4.049, 3.774, -6.302, -2.803, 0.715, -3.201, 2.361, -0.941, 3.97, 2.185, 2.516, -1.044, -3.111, -8.119, 2.88, -5.914, -3.538, 5.034, 6.117, -2.443, 2.428, -0.643, 8.298, -11.639, 8.982, -5.904, 1.143, 7.659, -5.369, -2.184, -2.588, 6.131, -1.112]};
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
const PX0 = 170, PX1 = 940, PYT = 190, PYB = 690;
const ATOMS = (() => { const R = rng(17), a = []; for (let k = 0; k < 26; k++) a.push([200 + R() * 680, 170 + R() * 560, R() * 6.28]); return a; })();
function nnGlyph(x, y, s, k = 1) {
  const L = [[-1, [-0.6, 0, 0.6]], [0, [-0.9, -0.3, 0.3, 0.9]], [1, [0]]];
  ctx.save(); ctx.globalAlpha *= k; ctx.strokeStyle = 'rgba(143,163,199,0.5)'; ctx.lineWidth = 2;
  for (let a = 0; a < 2; a++) for (const p of L[a][1]) for (const q of L[a + 1][1]) { ctx.beginPath(); ctx.moveTo(x + L[a][0] * s, y + p * s); ctx.lineTo(x + L[a + 1][0] * s, y + q * s); ctx.stroke(); }
  L.forEach(([c, ys], a) => ys.forEach(yy => dot(x + c * s, y + yy * s, s * 0.14, [C.cyan, C.amber, C.coral][a]))); ctx.restore();
}
function hbars(items, u, vmax, unit) {
  items.forEach(([name, v, c], k) => { const kk = easeOut((u - 0.3 - k * 0.5) / 0.7); if (kk <= 0) return; const y = 260 + k * 150, w = Math.min(1, v / vmax) * 560 * kk;
    label(name, 330, y + 50, C.ink, 32, 'right'); ctx.fillStyle = c; rr(350, y + 14, Math.max(4, w), 56, 10); ctx.fill(); if (kk > 0.95) label(v.toFixed(v < 0.1 ? 3 : 2) + unit, 360 + w + 10, y + 52, c, 32); });
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u, d = DATA;
  if (i === 0) { ATOMS.forEach(([x, y, p]) => dot(x + 10 * Math.sin(T + p), y + 10 * Math.cos(T * 1.3 + p), 26, 'rgba(143,163,199,0.5)')); nnGlyph(540, 440, 150, easeOut((u + 0.4) / 0.8)); }
  if (i === 1) {
    const X = n => PX0 + n / 10 * (PX1 - PX0), Y = c => PYB - Math.min(c, 1) * (PYB - PYT), p = clamp((u - 0.3) / 2.2);
    axes(PX0, PYT, PX1, PYB); label('number of atoms →', (PX0 + PX1) / 2, PYB + 60, C.muted, 30, 'center'); label('cost per MD step', PX0 + 14, PYT - 14, C.muted, 30);
    [[n => (n / 10) ** 3 * 1.0, C.coral, 'DFT ∝ N³'], [n => n / 10 * 0.25, C.amber, 'ML potential ∝ N'], [n => n / 10 * 0.03, C.cyan, 'classical FF ∝ N']].forEach(([fn, c, t], k) => {
      ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); const nmax = 10 * p; for (let n = 0; n <= nmax; n += 0.05) { const px = X(n), py = Y(fn(n)); n ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); if (p > 0.9) label(t, X(k === 0 ? 7.2 : 8.2), Y(fn(k === 0 ? 9.2 : 9.6)) - 20, c, 32, 'center'); });
    if (u > 3) label('(schematic)', PX1 - 10, PYT + 20, C.muted, 26, 'right');
  }
  if (i === 2) {
    const cx0 = 540, cy0 = 430;
    ATOMS.forEach(([x, y, p]) => { const r = Math.hypot(x - cx0, y - cy0); dot(x, y, 26, r < 200 ? C.cyan : 'rgba(143,163,199,0.4)'); });
    ctx.strokeStyle = C.amber; ctx.setLineDash([12, 10]); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx0, cy0, 200 * easeOut((u - 0.3) / 0.8), 0, 7); ctx.stroke(); ctx.setLineDash([]); dot(cx0, cy0, 30, C.amber);
    if (u > 1.5) { ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(170, 90, 740, 90, 20); ctx.fill(); formula([['E = Σ', C.ink], ['i', C.ink, 'sub'], [' ε( environment of atom i )', C.ink]], 540, 150, 46); }
    if (u > 2.6) label('cutoff ≈ 5–6 Å', cx0 + 140, cy0 + 230, C.amber, 30);
  }
  if (i === 3) {
    const k = easeOut((u - 0.3) / 0.8); dot(300, 400, 30, C.amber); ATOMS.slice(0, 7).forEach(([x, y], q) => { const ang = q * 0.9, r = 110 + 30 * (q % 3); const X = 300 + r * Math.cos(ang), Y = 400 + r * Math.sin(ang); ctx.strokeStyle = 'rgba(242,245,250,0.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(300, 400); ctx.lineTo(X, Y); ctx.stroke(); dot(X, Y, 20, C.cyan); });
    const vals = [0.2, 0.7, 1.0, 0.5, 0.3, 0.6, 0.9, 0.4, 0.8, 0.35];
    vals.forEach((v, q) => { const kk = clamp(k * 10 - q); ctx.fillStyle = q < 5 ? C.cyan : C.coral; ctx.fillRect(560 + q * 44, 560 - v * 260 * kk, 34, v * 260 * kk); });
    if (u > 1.4) { label('radial', 650, 610, C.cyan, 30, 'center'); label('angular', 870, 610, C.coral, 30, 'center'); }
    if (u > 2.6) label('same numbers after rotating, moving or relabelling atoms', 540, 720, C.amber, 30, 'center');
  }
  if (i === 4) {
    const S = 20, X = v => PX0 + (v + S) / (2 * S) * (PX1 - PX0), Y = v => PYB - (v + S) / (2 * S) * (PYB - PYT);
    axes(PX0, PYT, PX1, PYB); label('reference force (ε/σ)', (PX0 + PX1) / 2, PYB + 60, C.muted, 30, 'center'); label('model force', PX0 + 14, PYT - 14, C.muted, 30);
    ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(-S), Y(-S)); ctx.lineTo(X(S), Y(S)); ctx.stroke(); ctx.setLineDash([]);
    const n = Math.floor(clamp((u - 0.3) / 2) * d.Fr.length); for (let q = 0; q < n; q++) dot(X(d.Fr[q]), Y(d.Fm[q]), 6, C.cyan);
    if (u > 2.6) label('unseen test data: on the diagonal', X(-17), Y(15), C.cyan, 30);
  }
  if (i === 5) { hbars([['pair potential', 0.307, C.coral], ['+ angular terms', 0.077, C.cyan]], u, 0.35, ' ε/σ'); label('force error on test data', 540, 200, C.muted, 30, 'center'); }
  if (i === 6) { hbars([['like training', 0.077, C.cyan], ['compressed', 0.171, C.amber], ['much hotter', 0.858, C.coral]], u, 0.9, ''); label('force error (ε/σ)', 540, 200, C.muted, 30, 'center'); }
  if (i === 7) {
    const steps = [['run MD', C.cyan], ['committee disagrees?', C.amber], ['compute DFT there', C.coral], ['retrain', C.ink]], cx0 = 540, cy0 = 450, R = 250;
    if (u > 1.2) { ctx.strokeStyle = C.muted; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx0, cy0, R, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * clamp((u - 1.2) / 2.0)); ctx.stroke(); }
    steps.forEach(([t, c], k) => { const ang = -Math.PI / 2 + k * Math.PI / 2, x = cx0 + R * Math.cos(ang), y = cy0 + R * Math.sin(ang), kk = easeBack((u - 0.3 - k * 0.5) / 0.5); if (kk <= 0) return;
      ctx.save(); ctx.globalAlpha *= clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.95)'; rr(x - 195, y - 46, 390, 92, 20); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke(); label(t, x, y + 11, c, 30, 'center'); ctx.restore(); });
  }
  if (i === 8) {
    [['Equivariant', 'MACE, NequIP, Allegro', C.cyan], ['Linear models', 'ACE, SNAP', C.amber], ['Foundation', 'pretrained models, fine-tuned', C.coral], ['Run them in', 'LAMMPS, ASE, OpenMM', C.ink]].forEach(([t1, t2, c], k) =>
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
      textBlock([[['Machine-learning', C.cyan]], [['potentials', C.amber]]], { y: 870, size: 80, u, tin: -0.45 });
      textBlock([[['Lesson 7.2', C.muted]]], { y: 1045, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['DFT accuracy', C.coral], [' is', C.ink]], 'too slow for MD'], { y: HY, u }); break;
    case 2: textBlock([[['Energy', C.amber], [' = sum of', C.ink]], [['atomic', C.cyan], [' energies', C.ink]]], { y: HY, u }); break;
    case 3: textBlock([[['Describe each atom\'s', C.ink]], [['neighbourhood', C.cyan]]], { y: HY, u }); break;
    case 4: textBlock([[['Fit to ', C.ink], ['energies', C.amber]], [['and ', C.ink], ['forces', C.cyan]]], { y: HY, u }); break;
    case 5: textBlock([[['Angles', C.cyan], [' beat', C.ink]], [['pair potentials', C.coral]]], { y: HY, u }); break;
    case 6: textBlock([[['Outside training data', C.coral], [':', C.ink]], 'beware'], { y: HY, u }); break;
    case 7: textBlock([[['Committees', C.amber], [' choose', C.ink]], 'what to learn next'], { y: HY, u }); break;
    case 8: textBlock([[['Today\'s ', C.ink], ['toolbox', C.cyan]]], { y: HY + 30, u }); break;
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

  // sfx (lesson 7.2)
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
    dl.href = URL.createObjectURL(blob); dl.download = `ml-potentials.${ext}`;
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
