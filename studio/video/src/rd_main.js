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

// ===== Lesson 6.1 video: RDF (2D drawn) =====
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
const DATA = {"liq": {"r": [0.011, 0.034, 0.056, 0.078, 0.101, 0.123, 0.146, 0.168, 0.19, 0.213, 0.235, 0.258, 0.28, 0.302, 0.325, 0.347, 0.37, 0.392, 0.414, 0.437, 0.459, 0.481, 0.504, 0.526, 0.549, 0.571, 0.593, 0.616, 0.638, 0.661, 0.683, 0.705, 0.728, 0.75, 0.773, 0.795, 0.817, 0.84, 0.862, 0.885, 0.907, 0.929, 0.952, 0.974, 0.997, 1.019, 1.041, 1.064, 1.086, 1.109, 1.131, 1.153, 1.176, 1.198, 1.221, 1.243, 1.265, 1.288, 1.31, 1.332, 1.355, 1.377, 1.4, 1.422, 1.444, 1.467, 1.489, 1.512, 1.534, 1.556, 1.579, 1.601, 1.624, 1.646, 1.668, 1.691, 1.713, 1.736, 1.758, 1.78, 1.803, 1.825, 1.848, 1.87, 1.892, 1.915, 1.937, 1.96, 1.982, 2.004, 2.027, 2.049, 2.072, 2.094, 2.116, 2.139, 2.161, 2.183, 2.206, 2.228, 2.251, 2.273, 2.295, 2.318, 2.34, 2.363, 2.385, 2.407, 2.43, 2.452, 2.475, 2.497, 2.519, 2.542, 2.564, 2.587, 2.609, 2.631, 2.654, 2.676, 2.699, 2.721, 2.743, 2.766, 2.788, 2.811, 2.833, 2.855, 2.878, 2.9, 2.922, 2.945, 2.967, 2.99, 3.012, 3.034, 3.057, 3.079, 3.102, 3.124, 3.146, 3.169, 3.191, 3.214, 3.236, 3.258, 3.281, 3.303, 3.326, 3.348], "g": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.001, 0.014, 0.109, 0.438, 1.061, 1.811, 2.54, 2.922, 3.064, 2.914, 2.751, 2.461, 2.14, 1.863, 1.624, 1.434, 1.234, 1.093, 0.993, 0.899, 0.805, 0.751, 0.677, 0.647, 0.619, 0.6, 0.591, 0.578, 0.571, 0.565, 0.578, 0.583, 0.601, 0.62, 0.644, 0.673, 0.724, 0.757, 0.812, 0.864, 0.921, 0.965, 1.013, 1.071, 1.107, 1.142, 1.174, 1.204, 1.245, 1.259, 1.266, 1.286, 1.293, 1.305, 1.289, 1.261, 1.236, 1.202, 1.171, 1.127, 1.096, 1.056, 1.002, 0.978, 0.934, 0.909, 0.885, 0.854, 0.841, 0.836, 0.814, 0.809, 0.815, 0.817, 0.821, 0.832, 0.861, 0.867, 0.886, 0.906, 0.928, 0.952, 0.975, 0.997, 1.021, 1.042, 1.065, 1.078, 1.093, 1.111, 1.112, 1.114, 1.11, 1.117, 1.106, 1.098, 1.101, 1.089, 1.075, 1.07, 1.058, 1.042, 1.031, 1.018, 1.003, 0.984, 0.98, 0.964, 0.953, 0.942], "L": 6.718384765530029, "n": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.003, 0.026, 0.125, 0.375, 0.822, 1.477, 2.262, 3.121, 3.972, 4.807, 5.585, 6.288, 6.923, 7.498, 8.025, 8.494, 8.925, 9.329, 9.708, 10.059, 10.398, 10.713, 11.024, 11.331, 11.637, 11.949, 12.263, 12.582, 12.907, 13.25, 13.605, 13.981, 14.38, 14.806, 15.264, 15.768, 16.31, 16.906, 17.556, 18.267, 19.031, 19.853, 20.743, 21.685, 22.68, 23.726, 24.824, 25.986, 27.187, 28.423, 29.705, 31.024, 32.383, 33.755, 35.125, 36.496, 37.858, 39.211, 40.541, 41.859, 43.156, 44.411, 45.659, 46.873, 48.079, 49.275, 50.451, 51.631, 52.826, 54.01, 55.208, 56.438, 57.692, 58.975, 60.297, 61.69, 63.117, 64.6, 66.142, 67.747, 69.422, 71.165, 72.976, 74.862, 76.818, 78.848, 80.936, 83.087, 85.306, 87.562, 89.858, 92.181, 94.553, 96.938, 99.34, 101.784, 104.239, 106.694, 109.176, 111.663, 114.149, 116.644, 119.142, 121.637, 124.119, 126.625, 129.123, 131.626, 134.134]}, "slab": [[0.618, 5.423], [0.381, 1.951], [0.681, 2.886], [1.777, 3.255], [6.269, 3.932], [1.188, 4.407], [0.841, 4.068], [6.432, 2.679], [6.27, 5.141], [4.002, 3.437], [0.711, 1.769], [1.011, 0.827], [0.826, 3.374], [2.909, 1.239], [1.314, 2.45], [5.603, 1.932], [2.829, 3.271], [2.105, 4.305], [0.209, 4.168], [2.764, 4.973], [0.281, 6.711], [1.439, 5.014], [2.55, 0.101], [4.188, 5.664], [3.639, 0.477], [1.499, 6.124], [1.944, 0.96], [4.13, 1.52], [3.503, 2.468], [2.342, 2.389], [4.58, 2.452], [5.674, 0.993], [2.526, 5.74], [3.364, 5.936], [5.357, 6.507], [6.463, 0.603], [6.457, 6.109], [4.856, 0.96], [5.688, 2.766], [3.091, 4.067], [5.08, 3.719], [4.22, 4.543], [5.463, 4.77]], "gas": {"r": [0.054, 0.162, 0.269, 0.377, 0.485, 0.592, 0.7, 0.808, 0.916, 1.023, 1.131, 1.239, 1.347, 1.454, 1.562, 1.67, 1.777, 1.885, 1.993, 2.101, 2.208, 2.316, 2.424, 2.531, 2.639, 2.747, 2.855, 2.962, 3.07, 3.178, 3.286, 3.393], "g": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.002, 0.182, 1.196, 1.725, 1.494, 1.279, 1.152, 1.09, 1.077, 1.048, 1.029, 1.029, 1.02, 1.017, 1.035, 1.033, 1.001, 1.01, 1.009, 0.991, 0.995, 1.01, 0.982, 0.977, 0.995]}, "sol": {"r": [0.01, 0.031, 0.051, 0.072, 0.092, 0.113, 0.133, 0.154, 0.174, 0.195, 0.215, 0.236, 0.256, 0.277, 0.297, 0.318, 0.338, 0.359, 0.379, 0.4, 0.42, 0.441, 0.461, 0.482, 0.502, 0.523, 0.543, 0.564, 0.584, 0.605, 0.625, 0.646, 0.666, 0.687, 0.707, 0.728, 0.748, 0.769, 0.789, 0.81, 0.83, 0.851, 0.871, 0.892, 0.912, 0.933, 0.953, 0.974, 0.994, 1.015, 1.035, 1.056, 1.076, 1.097, 1.117, 1.138, 1.158, 1.179, 1.199, 1.22, 1.24, 1.261, 1.281, 1.302, 1.322, 1.343, 1.363, 1.384, 1.404, 1.425, 1.445, 1.466, 1.487, 1.507, 1.528, 1.548, 1.569, 1.589, 1.61, 1.63, 1.651, 1.671, 1.692, 1.712, 1.733, 1.753, 1.774, 1.794, 1.815, 1.835, 1.856, 1.876, 1.897, 1.917, 1.938, 1.958, 1.979, 1.999, 2.02, 2.04, 2.061, 2.081, 2.102, 2.122, 2.143, 2.163, 2.184, 2.204, 2.225, 2.245, 2.266, 2.286, 2.307, 2.327, 2.348, 2.368, 2.389, 2.409, 2.43, 2.45, 2.471, 2.491, 2.512, 2.532, 2.553, 2.573, 2.594, 2.614, 2.635, 2.655, 2.676, 2.696, 2.717, 2.737, 2.758, 2.778, 2.799, 2.819, 2.84, 2.86, 2.881, 2.901, 2.922, 2.942, 2.963, 2.983, 3.004, 3.024, 3.045, 3.065], "g": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.001, 0.028, 0.255, 1.247, 3.462, 6.16, 7.61, 7.006, 4.994, 2.883, 1.382, 0.548, 0.183, 0.049, 0.014, 0.003, 0.0, 0.0, 0.001, 0.001, 0.002, 0.011, 0.033, 0.091, 0.244, 0.497, 0.885, 1.272, 1.543, 1.521, 1.247, 0.833, 0.451, 0.213, 0.084, 0.023, 0.007, 0.004, 0.015, 0.065, 0.228, 0.635, 1.443, 2.534, 3.666, 4.271, 4.064, 3.153, 2.023, 1.077, 0.468, 0.169, 0.057, 0.029, 0.059, 0.181, 0.453, 0.863, 1.321, 1.602, 1.561, 1.275, 0.843, 0.461, 0.216, 0.107, 0.113, 0.245, 0.542, 1.044, 1.673, 2.223, 2.456, 2.242, 1.729, 1.099, 0.58, 0.269, 0.141, 0.143, 0.252, 0.414, 0.579, 0.676, 0.653, 0.535, 0.365, 0.247, 0.252, 0.45, 0.951, 1.743, 2.642, 3.327, 3.51, 3.061, 2.205, 1.336, 0.692, 0.345, 0.233, 0.248, 0.323, 0.373]}};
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
const SL = DATA.slab, LB = DATA.liq.L, SX = 113, SX0 = 540 - LB / 2 * SX, SY0 = 450 - LB / 2 * SX;
const sp = q => [SX0 + q[0] * SX, SY0 + q[1] * SX];
const CEN = SL.reduce((b, q, k) => Math.hypot(q[0] - LB / 2, q[1] - LB / 2) < Math.hypot(SL[b][0] - LB / 2, SL[b][1] - LB / 2) ? k : b, 0);
function slab(T, hl) {   // liquid slab with a highlighted centre atom; hl(k, r) -> colour override
  SL.forEach((q, k) => { const [x, y] = sp(q), j = 3 * Math.sin(T * 2.3 + k) , r = Math.hypot(q[0] - SL[CEN][0], q[1] - SL[CEN][1]);
    if (x < 130 || x > 950 || y < 90 || y > 790) return;
    dot(x + j, y + 3 * Math.cos(T * 2 + k * 1.7), 40, k === CEN ? C.amber : (hl && hl(k, r)) || 'rgba(143,163,199,0.55)'); });
}
function ring(r1, r2, k = 1) {
  const [x, y] = sp(SL[CEN]); ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(56,225,255,0.16)'; ctx.beginPath(); ctx.arc(x, y, r2 * SX, 0, 7); ctx.arc(x, y, r1 * SX, 0, 7, true); ctx.fill();
  ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; [r1, r2].forEach(r => { ctx.beginPath(); ctx.arc(x, y, r * SX, 0, 7); ctx.stroke(); }); ctx.restore();
}
const PX0 = 170, PX1 = 940, PYT = 190, PYB = 690, RX = r => PX0 + r / 3.3 * (PX1 - PX0);
function gAxes(gmax, ticks) {
  const Y = v => PYB - v / gmax * (PYB - PYT);
  axes(PX0, PYT, PX1, PYB); label('distance r (σ)', (PX0 + PX1) / 2, PYB + 86, C.muted, 30, 'center'); label('g(r)', PX0 + 14, PYT - 14, C.muted, 32);
  [1, 2, 3].forEach(r => label(String(r), RX(r), PYB + 40, C.muted, 28, 'center')); ticks.forEach(v => label(String(v), PX0 - 12, Y(v) + 10, C.muted, 26, 'right'));
  ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PX0, Y(1)); ctx.lineTo(PX1, Y(1)); ctx.stroke(); ctx.setLineDash([]);
  return Y;
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u, d = DATA.liq;
  if (i === 0) { slab(T); const R = 0.6 + 2.2 * ((u * 0.45) % 1); ring(R, R + 0.12, 1 - ((u * 0.45) % 1)); }
  if (i === 1) {
    const k = ease((u - 0.6) / 1.0); ring(0.9, 1.45, k);
    let n = 0; slab(T, (kk, r) => { if (k > 0.9 && r > 0.9 && r < 1.45) { n++; return C.cyan; } });
    if (k > 0.9) { ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(250, 70, 580, 66, 18); ctx.fill(); label(`${n} in this slice · about 12 in 3D`, 540, 116, C.cyan, 36, 'center'); }
  }
  if (i === 2) {
    const cx = 540, cy = 400, k = easeOut((u - 0.3) / 0.8);
    ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = 'rgba(56,225,255,0.18)'; ctx.beginPath(); ctx.arc(cx, cy, 230, 0, 7); ctx.arc(cx, cy, 170, 0, 7, true); ctx.fill();
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; [170, 230].forEach(r => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }); dot(cx, cy, 30, C.amber);
    arrow2(cx, cy, 168, 0, C.muted, 4); label('r', cx + 80, cy - 14, C.muted, 34, 'center'); label('dr', cx + 200, cy - 14, C.cyan, 30, 'center'); ctx.restore();
    if (u > 1.4) formula([['g(r) = ', C.ink], ['n(r)', C.cyan], [' / ', C.ink], ['ρ 4πr', C.amber], ['2', C.amber, 'sup'], [' dr', C.amber]], 540, 730, 58, easeOut((u - 1.4) / 0.6));
    if (u > 2.6) { label('neighbours counted', 380, 140, C.cyan, 30, 'center'); label('expected if random', 720, 140, C.amber, 30, 'center'); }
  }
  if (i === 3 || i === 4) {
    const Y = gAxes(4, [1, 2, 3]), p = i === 3 ? clamp((u - 0.3) / 2.8) : 1;
    if (i === 4) { const k = easeOut((u - 0.5) / 0.8); ctx.fillStyle = `rgba(255,107,107,${0.22 * k})`; ctx.fillRect(PX0 + 2, PYT, RX(0.9) - PX0, PYB - PYT); if (k > 0.9) { label('g = 0', RX(0.45), Y(2.2), C.coral, 38, 'center'); label('overlap', RX(0.45), Y(1.8), C.coral, 30, 'center'); } }
    plotXY(d.r, d.g, RX, Y, p, C.cyan);
    if (i === 3 && u > 3.2) { [[1.09, 3.04, '1st shell'], [2.07, 1.3, '2nd'], [2.97, 1.12, '3rd']].forEach(([r, g, t], k) => { if (u > 3.2 + k * 0.4) label(t, RX(r), Y(g) - 22, C.amber, 30, 'center'); }); }
  }
  if (i === 5) {
    const Y = gAxes(8, [1, 4, 8]);
    [['gas', DATA.gas, C.amber], ['liquid', d, C.cyan], ['solid', DATA.sol, C.coral]].forEach(([nm, s, c], k) => { const p = clamp((u - 0.3 - k * 0.9) / 1.4); if (p <= 0) return; plotXY(s.r, s.g, RX, Y, p, c, 4); label(nm, 760, 300 + k * 50, c, 36); });
  }
  if (i === 6) {
    const Y = gAxes(4, [1, 2, 3]), k = clamp((u - 0.8) / 2.2), rEnd = 0.85 + k * (1.53 - 0.85);
    ctx.fillStyle = 'rgba(255,194,75,0.35)'; ctx.beginPath(); ctx.moveTo(RX(0.85), Y(0));
    d.r.forEach((r, q) => { if (r >= 0.85 && r <= rEnd) ctx.lineTo(RX(r), Y(d.g[q])); }); ctx.lineTo(RX(rEnd), Y(0)); ctx.closePath(); ctx.fill();
    plotXY(d.r, d.g, RX, Y, 1, C.cyan);
    const q = d.r.findIndex(r => r >= rEnd); label(`n = ${d.n[Math.max(0, q)].toFixed(1)}`, RX(2.3), Y(2.6), C.amber, 54, 'center');
    if (u > 3.2) formula([['n', C.ink], ['1', C.ink, 'sub'], [' = 4πρ ∫ r', C.ink], ['2', C.ink, 'sup'], [' g(r) dr', C.ink]], RX(2.3), Y(3.4), 44);
  }
  if (i === 7) {
    const lo = -1.6, hi = 2.0, Y = v => PYB - (v - lo) / (hi - lo) * (PYB - PYT);
    axes(PX0, PYT, PX1, PYB); label('distance r (σ)', (PX0 + PX1) / 2, PYB + 86, C.muted, 30, 'center'); label('energy (ε)', PX0 + 14, PYT - 14, C.muted, 30);
    [1, 2, 3].forEach(r => label(String(r), RX(r), PYB + 40, C.muted, 28, 'center')); [-1, 0, 1].forEach(v => label(String(v), PX0 - 12, Y(v) + 10, C.muted, 26, 'right'));
    ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PX0, Y(0)); ctx.lineTo(PX1, Y(0)); ctx.stroke();
    const rs = [], us = []; for (let r = 0.97; r < 3.3; r += 0.01) { rs.push(r); us.push(4 * (r ** -12 - r ** -6)); }
    ctx.setLineDash([14, 10]); plotXY(rs, us.map(v => v > hi ? null : v), RX, Y, clamp((u - 0.3) / 1.2), C.amber, 4); ctx.setLineDash([]);
    const w = d.g.map((g, q) => d.r[q] > 0.93 && g > 0.01 ? Math.min(hi, -0.722 * Math.log(g)) : null);
    plotXY(d.r, w, RX, Y, clamp((u - 1.6) / 1.6), C.cyan, 5);
    if (u > 1.4) label('pair potential u(r)', RX(2.1), Y(-0.8), C.amber, 30, 'center');
    if (u > 3.0) { label('w(r) = −kT ln g(r)', RX(2.2), Y(1.3), C.cyan, 36, 'center'); label('includes the other atoms', RX(2.2), Y(1.0), C.muted, 28, 'center'); }
  }
  if (i === 8) {
    [['S(k)', 'Fourier transform of g(r)', C.cyan], ['r < L/2', 'the box limits the range', C.amber], ['n₁', 'coordination numbers', C.coral], ['w(r)', 'potential of mean force', C.ink]].forEach(([t1, t2, c], k) =>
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
      textBlock([[['Radial distribution', C.cyan]], [['function ', C.amber], ['g(r)', C.ink]]], { y: 870, size: 80, u, tin: -0.45 });
      textBlock([[['Lesson 6.1', C.muted]]], { y: 1045, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Pick an atom', C.amber], [',', C.ink]], [['count its ', C.ink], ['neighbours', C.cyan]]], { y: HY, u }); break;
    case 2: textBlock([[['Divide by an', C.ink]], [['ideal gas', C.amber]]], { y: HY, u }); break;
    case 3: textBlock([[['Peaks', C.cyan], [' are shells,', C.ink]], [['decaying to ', C.ink], ['one', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['Zero', C.coral], [' up close:', C.ink]], 'atoms can\'t overlap'], { y: HY, u }); break;
    case 5: textBlock([[['Gas', C.amber], [', ', C.ink], ['liquid', C.cyan], [', ', C.ink], ['solid', C.coral], [':', C.ink]], 'distinct fingerprints'], { y: HY, u }); break;
    case 6: textBlock([[['Area under the peak', C.amber], [':', C.ink]], [['twelve', C.cyan], [' neighbours', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['Its log gives', C.ink]], [['the ', C.ink], ['mean force', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Measured by ', C.ink], ['X-rays', C.cyan]], [['and ', C.ink], ['neutrons', C.amber]]], { y: HY, u }); break;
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

  // sfx (lesson 6.1)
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
    dl.href = URL.createObjectURL(blob); dl.download = `rdf.${ext}`;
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
