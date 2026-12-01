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

// ===== Lesson 3.2 video: ensembles (2D drawn) =====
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
const DATA = {"NVE": {"E": [-2.5035, -2.4971, -2.498, -2.4942, -2.496, -2.501, -2.5014, -2.4996, -2.5011, -2.4986, -2.5043, -2.5025, -2.5053, -2.5025, -2.4992, -2.5007, -2.498, -2.5019, -2.5029, -2.5033, -2.5037, -2.5047, -2.5045, -2.5015, -2.5009, -2.5004, -2.503, -2.5025, -2.5052, -2.505, -2.5019, -2.5013, -2.5029, -2.5013, -2.503, -2.5052, -2.5056, -2.5071, -2.5078, -2.5042, -2.5047, -2.5032, -2.5037, -2.5051, -2.5041, -2.5007, -2.4988, -2.4993, -2.5007, -2.5038, -2.5054, -2.5043, -2.5021, -2.5018, -2.5012, -2.5015, -2.5023, -2.5001, -2.499, -2.4957, -2.4965, -2.4982, -2.5002, -2.4989, -2.4985, -2.5021, -2.5008, -2.5072, -2.5055, -2.5038, -2.5026, -2.5025, -2.4992, -2.4984, -2.5009, -2.4978, -2.5002, -2.5002, -2.5019, -2.5015, -2.5013, -2.5045, -2.501, -2.5027, -2.5024, -2.5035, -2.5029, -2.5004, -2.5017, -2.5025, -2.5024, -2.5014, -2.5043, -2.5008, -2.5021, -2.4998, -2.4983, -2.5017, -2.501, -2.5018, -2.5043, -2.5033, -2.5027, -2.5017, -2.5026, -2.5019, -2.5042, -2.5051, -2.5066, -2.5058, -2.503, -2.5011, -2.5024, -2.5021, -2.4992, -2.5012, -2.5021, -2.5026, -2.5029, -2.5038, -2.5026, -2.5009, -2.5046, -2.5037, -2.5051, -2.5024, -2.4993, -2.4993, -2.4999, -2.5003, -2.5033, -2.5017, -2.5013, -2.5028, -2.5036, -2.5041, -2.5051, -2.5042, -2.4989, -2.4995, -2.502, -2.4989, -2.4972, -2.5023, -2.501, -2.5037, -2.5025, -2.5026, -2.5033, -2.5072, -2.5056, -2.5053, -2.5041, -2.5031, -2.5039, -2.504, -2.503, -2.5034, -2.5034, -2.5042, -2.5044, -2.5062, -2.5059, -2.5038, -2.5087, -2.5036, -2.5039, -2.5039, -2.5046, -2.503, -2.5008, -2.5033, -2.5035, -2.5023, -2.4996, -2.5005, -2.503, -2.5035, -2.4964, -2.5002, -2.5021, -2.5027, -2.5011, -2.4992, -2.4995, -2.4982, -2.5032, -2.504, -2.507, -2.5025, -2.5025, -2.5045, -2.5054, -2.5032, -2.4991, -2.4981, -2.4992, -2.5025, -2.5042, -2.5043], "T": [1.461, 1.412, 1.533, 1.553, 1.488, 1.501, 1.508, 1.483, 1.52, 1.514, 1.512, 1.441, 1.545, 1.432, 1.381, 1.62, 1.521, 1.581, 1.556, 1.529, 1.508, 1.534, 1.525, 1.512, 1.469, 1.4, 1.346, 1.449, 1.534, 1.542, 1.569, 1.432, 1.532, 1.492, 1.519, 1.504, 1.611, 1.488, 1.509, 1.541, 1.572, 1.577, 1.526, 1.457, 1.529, 1.553, 1.445, 1.542, 1.524, 1.575, 1.468, 1.581, 1.572, 1.485, 1.622, 1.499, 1.355, 1.482, 1.49, 1.378, 1.506, 1.509, 1.457, 1.546, 1.476, 1.511, 1.503, 1.449, 1.428, 1.492, 1.473, 1.433, 1.389, 1.468, 1.597, 1.384, 1.513, 1.593, 1.31, 1.498, 1.458, 1.468, 1.435, 1.458, 1.503, 1.537, 1.496, 1.506, 1.44, 1.58, 1.583, 1.518, 1.619, 1.445, 1.453, 1.547, 1.369, 1.401, 1.474, 1.476, 1.477, 1.39, 1.454, 1.545, 1.509, 1.418, 1.57, 1.562, 1.474, 1.53, 1.556, 1.573, 1.44, 1.498, 1.508, 1.456, 1.383, 1.347, 1.581, 1.476, 1.443, 1.566, 1.485, 1.535, 1.527, 1.479, 1.381, 1.435, 1.429, 1.448, 1.433, 1.454, 1.513, 1.45, 1.45, 1.626, 1.478, 1.441, 1.442, 1.505, 1.567, 1.486, 1.483, 1.477, 1.411, 1.404, 1.427, 1.511, 1.382, 1.51, 1.453, 1.437, 1.495, 1.465, 1.384, 1.439, 1.563, 1.543, 1.569, 1.494, 1.534, 1.61, 1.49, 1.463, 1.628, 1.463, 1.466, 1.453, 1.429, 1.61, 1.473, 1.418, 1.512, 1.516, 1.447, 1.531, 1.422, 1.553, 1.414, 1.52, 1.45, 1.467, 1.529, 1.472, 1.474, 1.526, 1.526, 1.425, 1.546, 1.504, 1.504, 1.559, 1.543, 1.493, 1.414, 1.522, 1.497, 1.483, 1.446, 1.446], "P": [4.037, 4.279, 3.629, 3.666, 4.063, 3.957, 3.7, 3.714, 3.497, 3.732, 3.805, 4.053, 3.512, 4.268, 4.698, 3.244, 3.615, 3.185, 3.293, 3.481, 3.703, 3.513, 3.581, 3.717, 4.063, 4.51, 4.734, 4.043, 3.537, 3.5, 3.437, 4.13, 3.319, 3.702, 3.63, 3.716, 3.103, 3.772, 3.578, 3.382, 3.265, 3.335, 3.53, 3.952, 3.588, 3.372, 4.046, 3.473, 3.405, 3.286, 3.954, 3.301, 3.161, 3.669, 2.971, 3.789, 4.677, 4.074, 4.084, 4.667, 3.812, 3.714, 4.046, 3.496, 3.794, 3.606, 3.607, 3.802, 3.908, 3.599, 3.831, 4.177, 4.418, 3.841, 3.211, 4.364, 3.523, 3.147, 4.866, 3.807, 3.982, 3.818, 3.999, 3.941, 3.72, 3.548, 3.813, 3.837, 4.047, 3.119, 3.166, 3.677, 3.187, 4.042, 4.078, 3.504, 4.448, 4.293, 3.886, 3.773, 3.892, 4.4, 4.101, 3.513, 3.672, 4.326, 3.403, 3.338, 3.871, 3.67, 3.41, 3.339, 4.122, 3.767, 3.72, 4.142, 4.415, 4.452, 3.224, 3.814, 3.995, 3.324, 3.787, 3.424, 3.541, 3.743, 4.356, 4.277, 4.327, 4.093, 4.182, 4.151, 3.83, 4.108, 3.983, 3.006, 3.905, 4.147, 4.095, 3.695, 3.433, 3.974, 3.882, 3.816, 4.361, 4.44, 4.271, 3.746, 4.183, 3.349, 3.751, 4.028, 3.828, 3.849, 4.233, 3.904, 3.365, 3.525, 3.236, 3.677, 3.473, 3.057, 3.819, 3.891, 2.857, 3.834, 3.977, 4.012, 4.163, 3.152, 3.843, 4.088, 3.48, 3.468, 3.978, 3.436, 4.015, 3.44, 4.222, 3.67, 3.956, 3.933, 3.493, 3.82, 4.035, 3.664, 3.464, 3.974, 3.381, 3.636, 3.578, 3.313, 3.526, 3.877, 4.401, 3.636, 3.735, 3.86, 4.09, 4.113], "rho": [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8]}, "NVT": {"E": [-2.5069, -2.4722, -2.4842, -2.6044, -2.5653, -2.634, -2.6069, -2.6227, -2.694, -2.7928, -2.7322, -2.2698, -2.309, -2.3965, -2.3628, -2.3673, -2.1428, -2.1926, -2.3271, -2.3111, -2.3832, -2.6187, -2.6611, -2.7023, -2.7044, -2.4984, -2.4275, -2.2204, -2.3047, -2.394, -2.4307, -2.5372, -2.62, -2.6171, -2.4192, -2.2632, -2.1891, -2.2443, -2.3806, -2.3997, -2.3613, -2.3871, -2.3874, -2.5198, -2.3072, -2.3571, -2.4167, -2.6117, -2.5807, -2.3383, -2.2413, -2.0898, -2.3029, -2.3165, -2.3205, -2.379, -2.243, -2.4269, -2.4085, -2.4681, -2.4384, -2.4212, -2.3692, -2.5944, -2.4965, -2.3174, -2.2706, -2.4514, -2.4725, -2.5114, -2.2857, -2.0719, -2.235, -2.122, -2.2311, -2.1015, -2.2685, -2.3153, -2.5868, -2.3288, -2.34, -2.2095, -2.2546, -2.2698, -2.3127, -2.2746, -2.413, -2.2636, -2.2061, -2.1659, -2.1873, -2.2091, -2.3763, -2.4336, -2.4158, -2.4844, -2.4615, -2.6015, -2.538, -2.6448, -2.6454, -2.5633, -2.569, -2.5735, -2.5675, -2.6403, -2.5497, -2.5055, -2.5555, -2.5829, -2.5724, -2.5936, -2.6222, -2.5543, -2.7102, -2.4668, -2.3636, -2.5923, -2.5607, -2.6434, -2.4705, -2.5914, -2.6334, -2.7057, -2.821, -2.742, -2.6527, -2.6884, -2.7327, -2.7647, -2.692, -2.6723, -2.6237, -2.6456, -2.5532, -2.5097, -2.7319, -2.7553, -2.9186, -2.7532, -2.7557, -2.7955, -2.9735, -2.7874, -2.9132, -2.9187, -2.6605, -2.8158, -3.1413, -3.213, -2.8907, -2.6754, -2.6853, -2.5297, -2.7188, -2.4763, -2.632, -2.5317, -2.5164, -2.5283, -2.4004, -2.6184, -2.691, -2.726, -2.7249, -2.7612, -2.6205, -2.4688, -2.3172, -2.3594, -2.4861, -2.5515, -2.5959, -2.4113, -2.586, -2.6521, -2.7101, -2.6052, -2.508, -2.5314, -2.6023, -2.7987, -2.5118, -2.7877, -2.7477, -2.3382, -2.2599, -2.2238, -2.4455, -2.4647, -2.3859, -2.2952, -2.3999, -2.3949, -2.4034, -2.4741, -2.5437, -2.347, -2.1345, -2.2436], "T": [1.458, 1.432, 1.472, 1.415, 1.475, 1.449, 1.362, 1.529, 1.399, 1.272, 1.454, 1.672, 1.601, 1.609, 1.524, 1.618, 1.544, 1.701, 1.604, 1.635, 1.62, 1.402, 1.391, 1.39, 1.469, 1.49, 1.542, 1.668, 1.672, 1.617, 1.496, 1.433, 1.408, 1.447, 1.601, 1.674, 1.579, 1.559, 1.535, 1.562, 1.593, 1.489, 1.493, 1.392, 1.721, 1.523, 1.496, 1.371, 1.434, 1.747, 1.548, 1.778, 1.656, 1.487, 1.553, 1.514, 1.637, 1.57, 1.472, 1.446, 1.496, 1.63, 1.715, 1.369, 1.507, 1.472, 1.62, 1.511, 1.455, 1.558, 1.593, 1.805, 1.571, 1.57, 1.36, 1.657, 1.612, 1.661, 1.435, 1.391, 1.513, 1.727, 1.569, 1.532, 1.386, 1.584, 1.471, 1.364, 1.609, 1.609, 1.68, 1.615, 1.52, 1.431, 1.535, 1.496, 1.461, 1.455, 1.48, 1.417, 1.402, 1.429, 1.528, 1.452, 1.464, 1.438, 1.543, 1.39, 1.548, 1.447, 1.433, 1.601, 1.364, 1.471, 1.292, 1.609, 1.51, 1.475, 1.5, 1.429, 1.457, 1.476, 1.46, 1.436, 1.284, 1.414, 1.368, 1.38, 1.44, 1.289, 1.489, 1.364, 1.435, 1.393, 1.427, 1.466, 1.326, 1.509, 1.287, 1.39, 1.388, 1.429, 1.275, 1.354, 1.352, 1.285, 1.474, 1.425, 1.133, 1.167, 1.32, 1.469, 1.482, 1.497, 1.528, 1.525, 1.426, 1.522, 1.455, 1.548, 1.605, 1.296, 1.397, 1.321, 1.408, 1.242, 1.394, 1.639, 1.566, 1.63, 1.546, 1.445, 1.443, 1.696, 1.529, 1.376, 1.505, 1.5, 1.464, 1.467, 1.526, 1.442, 1.452, 1.308, 1.414, 1.525, 1.579, 1.65, 1.504, 1.417, 1.624, 1.504, 1.523, 1.478, 1.517, 1.436, 1.543, 1.5, 1.624, 1.535], "P": [4.035, 4.262, 4.01, 3.89, 3.772, 3.501, 4.012, 3.147, 3.495, 3.799, 2.979, 3.807, 4.091, 3.781, 4.672, 4.228, 5.27, 4.048, 3.832, 3.792, 3.521, 3.58, 3.492, 3.556, 3.216, 4.006, 3.887, 3.938, 3.567, 3.448, 3.95, 3.921, 3.626, 3.392, 3.51, 3.739, 4.622, 4.626, 4.225, 4.009, 3.9, 4.285, 4.228, 4.328, 3.239, 4.224, 4.159, 3.996, 3.698, 2.94, 4.416, 3.846, 3.784, 4.755, 4.372, 4.409, 4.233, 3.665, 4.101, 4.178, 4.082, 3.442, 3.201, 3.97, 3.688, 4.656, 4.076, 3.933, 4.086, 3.361, 4.11, 3.873, 4.401, 5.083, 5.989, 4.911, 4.299, 3.679, 3.978, 5.386, 4.63, 3.802, 4.596, 4.699, 5.207, 4.284, 4.403, 5.685, 4.478, 4.35, 3.993, 4.321, 4.169, 4.581, 4.165, 3.976, 4.249, 3.791, 3.956, 3.721, 3.644, 3.729, 3.311, 3.928, 3.902, 3.685, 3.472, 4.368, 3.335, 3.811, 3.785, 2.889, 4.149, 3.809, 4.091, 3.473, 4.446, 3.751, 3.733, 3.735, 4.202, 3.534, 3.353, 3.171, 3.532, 3.239, 3.959, 3.769, 3.218, 3.822, 3.02, 3.703, 3.432, 3.514, 3.742, 3.74, 3.463, 2.493, 3.012, 3.234, 3.149, 2.814, 2.846, 3.31, 2.842, 3.208, 3.238, 2.786, 3.073, 2.636, 3.009, 3.122, 3.061, 3.657, 2.53, 3.417, 3.381, 3.414, 3.865, 3.164, 3.32, 4.188, 3.499, 3.837, 3.314, 3.942, 3.604, 2.985, 4.005, 3.477, 3.444, 3.66, 3.597, 2.897, 3.1, 3.748, 2.673, 3.159, 3.926, 3.816, 3.11, 2.828, 4.083, 3.73, 3.13, 4.189, 4.302, 4.216, 3.995, 4.359, 3.53, 4.605, 4.165, 4.444, 4.033, 4.28, 3.424, 4.359, 4.438, 4.724], "rho": [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8]}, "NPT": {"E": [-2.4871, -2.528, -2.4545, -2.5313, -2.2764, -2.4005, -2.1522, -2.1546, -2.1495, -2.0062, -2.1433, -2.1195, -2.2703, -2.0783, -1.9816, -2.0127, -1.8567, -1.9588, -1.8645, -1.7842, -1.7291, -1.6041, -1.4806, -1.3847, -1.2258, -1.3026, -1.4504, -1.4252, -1.4287, -1.2739, -1.307, -1.1057, -1.2861, -1.1505, -0.9318, -0.9814, -0.8743, -0.8647, -0.8265, -0.8419, -0.9933, -1.0334, -0.9265, -1.1936, -1.2107, -1.1908, -1.3459, -1.2702, -1.3751, -1.3184, -1.3034, -1.3073, -1.4, -1.19, -1.3337, -1.2419, -1.3274, -1.4456, -1.4235, -1.5363, -1.4563, -1.4721, -1.6259, -1.7026, -1.5684, -1.322, -1.3341, -1.2623, -1.3896, -1.3787, -1.324, -1.4925, -1.691, -1.5551, -1.555, -1.5066, -1.5969, -1.352, -1.3354, -1.5088, -1.3046, -1.4617, -1.5338, -1.64, -1.6627, -1.4511, -1.4068, -1.5079, -1.4066, -1.5004, -1.6109, -1.6286, -1.6777, -1.4776, -1.6553, -1.812, -1.9112, -1.7169, -1.514, -1.5573, -1.539, -1.493, -1.5529, -1.6453, -1.5994, -1.1341, -1.2627, -1.2018, -1.3166, -1.3794, -1.3509, -1.3852, -1.2509, -1.3456, -1.2853, -1.2915, -1.1302, -0.8364, -1.0389, -1.142, -0.9578, -0.8884, -1.0357, -0.9015, -0.9973, -0.8943, -0.8314, -0.9107, -0.8436, -0.8794, -1.0303, -0.895, -0.9312, -0.9747, -1.0864, -1.0329, -1.0788, -1.0102, -1.12, -1.0447, -0.9522, -0.937, -0.9822, -0.9248, -1.01, -1.1005, -1.1654, -1.0745, -0.979, -1.01, -0.9018, -0.9104, -0.8332, -0.9158, -0.8948, -0.9793, -1.2541, -1.278, -1.099, -1.1272, -1.2446, -1.2961, -1.4799, -1.675, -1.6416, -1.55, -1.5661, -1.695, -1.5076, -1.5748, -1.6208, -1.5094, -1.6564, -1.6407, -1.5949, -1.5495, -1.4759, -1.4354, -1.4438, -1.4162, -1.3001, -1.4873, -1.1657, -1.2251, -1.1425, -1.3905, -1.4308, -1.5183, -1.548, -1.6297, -1.5181, -1.3207, -1.3835, -1.2091, -1.2292, -1.3101, -1.5121, -1.4747, -1.4266, -1.6801], "T": [1.472, 1.315, 1.293, 1.226, 1.424, 1.176, 1.379, 1.364, 1.36, 1.459, 1.381, 1.363, 1.25, 1.34, 1.396, 1.393, 1.486, 1.398, 1.28, 1.397, 1.343, 1.487, 1.554, 1.647, 1.674, 1.541, 1.37, 1.46, 1.411, 1.549, 1.432, 1.572, 1.42, 1.475, 1.692, 1.612, 1.636, 1.723, 1.74, 1.727, 1.547, 1.552, 1.621, 1.529, 1.545, 1.58, 1.433, 1.518, 1.472, 1.499, 1.443, 1.505, 1.365, 1.654, 1.518, 1.684, 1.462, 1.557, 1.586, 1.457, 1.515, 1.497, 1.415, 1.296, 1.342, 1.599, 1.594, 1.537, 1.519, 1.424, 1.542, 1.492, 1.463, 1.408, 1.427, 1.46, 1.299, 1.512, 1.532, 1.492, 1.642, 1.484, 1.472, 1.337, 1.336, 1.548, 1.549, 1.491, 1.482, 1.453, 1.341, 1.426, 1.419, 1.527, 1.432, 1.308, 1.218, 1.416, 1.57, 1.451, 1.43, 1.558, 1.425, 1.374, 1.44, 1.677, 1.534, 1.556, 1.529, 1.503, 1.547, 1.485, 1.557, 1.441, 1.476, 1.451, 1.605, 1.805, 1.432, 1.35, 1.536, 1.613, 1.5, 1.698, 1.685, 1.656, 1.583, 1.621, 1.66, 1.495, 1.55, 1.587, 1.612, 1.654, 1.467, 1.503, 1.498, 1.505, 1.486, 1.512, 1.64, 1.639, 1.556, 1.609, 1.499, 1.508, 1.492, 1.505, 1.619, 1.543, 1.548, 1.682, 1.706, 1.714, 1.674, 1.697, 1.53, 1.532, 1.584, 1.547, 1.425, 1.514, 1.383, 1.347, 1.401, 1.449, 1.588, 1.443, 1.54, 1.441, 1.43, 1.533, 1.431, 1.43, 1.515, 1.507, 1.433, 1.484, 1.443, 1.619, 1.659, 1.438, 1.58, 1.517, 1.607, 1.463, 1.425, 1.345, 1.388, 1.438, 1.46, 1.63, 1.626, 1.669, 1.516, 1.445, 1.512, 1.534, 1.611, 1.55], "P": [4.046, 1.29, 0.953, 0.963, 1.14, 1.097, 1.144, 0.97, 1.096, 1.074, 1.026, 0.967, 1.069, 1.079, 1.029, 1.095, 1.064, 1.035, 1.258, 0.968, 1.007, 0.938, 0.992, 1.058, 1.364, 1.062, 1.017, 1.12, 1.025, 0.967, 1.202, 0.981, 1.081, 0.956, 0.881, 1.073, 1.176, 0.737, 0.863, 1.19, 1.035, 1.009, 0.973, 0.826, 0.898, 1.055, 0.994, 0.969, 0.898, 1.02, 1.104, 1.065, 1.012, 0.897, 0.913, 0.898, 1.193, 0.848, 0.919, 1.111, 1.017, 0.955, 0.922, 1.111, 1.097, 0.993, 0.934, 1.303, 0.915, 1.141, 0.881, 0.706, 1.04, 1.249, 0.881, 1.081, 1.145, 0.74, 0.906, 0.754, 1.099, 0.949, 1.062, 0.976, 0.909, 0.98, 0.921, 1.115, 1.011, 1.042, 1.122, 0.801, 0.888, 1.053, 1.066, 1.073, 0.882, 0.867, 1.124, 1.077, 1.094, 0.957, 0.995, 0.972, 0.912, 1.268, 1.087, 1.001, 0.956, 0.988, 0.939, 1.08, 0.996, 1.035, 1.026, 0.997, 1.144, 1.171, 1.41, 0.974, 1.049, 0.845, 0.958, 0.951, 0.937, 1.08, 1.091, 0.897, 1.011, 1.345, 0.698, 1.265, 0.812, 0.755, 1.199, 1.072, 1.031, 1.184, 0.883, 0.988, 0.888, 0.912, 1.107, 0.978, 1.196, 0.643, 0.91, 1.018, 1.137, 1.067, 1.106, 0.833, 1.02, 0.877, 1.057, 0.924, 1.132, 0.904, 1.017, 1.063, 0.99, 0.85, 0.955, 0.88, 0.944, 0.977, 0.707, 1.19, 1.025, 1.0, 0.963, 1.019, 0.957, 1.072, 0.941, 1.064, 1.13, 1.093, 1.118, 0.877, 1.292, 1.128, 1.116, 1.135, 0.906, 0.838, 1.272, 1.013, 0.878, 0.832, 1.024, 0.963, 1.084, 1.177, 1.146, 0.841, 0.681, 1.05, 0.83, 0.873], "rho": [0.8, 0.7188, 0.6971, 0.6947, 0.6976, 0.6766, 0.6804, 0.6759, 0.6753, 0.6719, 0.6711, 0.6635, 0.6665, 0.6587, 0.6547, 0.6601, 0.6533, 0.645, 0.6248, 0.6234, 0.6122, 0.6177, 0.6156, 0.6197, 0.6141, 0.5944, 0.586, 0.595, 0.5843, 0.5861, 0.5803, 0.5711, 0.573, 0.5645, 0.5724, 0.572, 0.5645, 0.5603, 0.5632, 0.5722, 0.5578, 0.5607, 0.5595, 0.5743, 0.5808, 0.5885, 0.5807, 0.5827, 0.5852, 0.5868, 0.5842, 0.5927, 0.5835, 0.5951, 0.5932, 0.603, 0.5888, 0.6016, 0.6036, 0.6048, 0.6012, 0.6013, 0.6048, 0.6013, 0.5958, 0.6051, 0.6033, 0.6003, 0.596, 0.5889, 0.5938, 0.6023, 0.6271, 0.6081, 0.5984, 0.6038, 0.5941, 0.5863, 0.5952, 0.6047, 0.6157, 0.6068, 0.6151, 0.6055, 0.6089, 0.6168, 0.6091, 0.6158, 0.6012, 0.6079, 0.6068, 0.6109, 0.6173, 0.6158, 0.6193, 0.6158, 0.6096, 0.6197, 0.6295, 0.6159, 0.611, 0.616, 0.6048, 0.6076, 0.6097, 0.605, 0.594, 0.5857, 0.5855, 0.5872, 0.5905, 0.5906, 0.581, 0.5748, 0.5699, 0.5698, 0.5802, 0.5726, 0.5489, 0.5283, 0.536, 0.5347, 0.5437, 0.5548, 0.5584, 0.5485, 0.5376, 0.5459, 0.5511, 0.5394, 0.5395, 0.5502, 0.542, 0.5519, 0.5507, 0.5396, 0.5401, 0.5396, 0.5368, 0.539, 0.548, 0.5515, 0.5505, 0.5474, 0.5492, 0.5444, 0.5636, 0.5568, 0.5594, 0.5498, 0.5456, 0.5582, 0.5599, 0.5664, 0.5685, 0.5777, 0.5857, 0.5767, 0.57, 0.5688, 0.5608, 0.5727, 0.5762, 0.5873, 0.595, 0.6006, 0.6163, 0.6241, 0.6087, 0.6032, 0.6065, 0.6126, 0.6146, 0.6174, 0.6235, 0.6214, 0.6036, 0.6014, 0.5981, 0.6071, 0.6103, 0.5939, 0.5809, 0.5811, 0.5819, 0.5862, 0.5979, 0.5877, 0.594, 0.6111, 0.6117, 0.6132, 0.6188, 0.6028, 0.5804, 0.5743, 0.6073, 0.6212, 0.6231, 0.6419]}};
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

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) { box(); PTS.forEach((_, k) => { const m = mov(k, T, 9); dot(m.p[0], m.p[1], 13, heat(Math.hypot(...m.v) / 50)); }); }
  if (i === 1) {   // N V E tiles, then swaps
    const sw1 = ease((u - 2.2) / 0.6), sw2 = ease((u - 3.6) / 0.6);
    const tiles = [['N', 'atoms', C.cyan, null], ['V', 'volume', C.amber, sw2 > 0.5 ? ['P', 'pressure'] : null], ['E', 'energy', C.coral, sw1 > 0.5 ? ['T', 'temperature'] : null]];
    tiles.forEach(([L1, L2, c, alt], k) => {
      const kk = easeBack((u - 0.3 - k * 0.3) / 0.5); if (kk <= 0) return;
      const x = 120 + k * 290, y = 260, flip = k === 2 ? sw1 : k === 1 ? sw2 : 0, sx = Math.abs(Math.cos(flip * Math.PI));
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.translate(x + 120, y + 150); ctx.scale(sx, 1);
      ctx.fillStyle = 'rgba(13,24,48,0.92)'; rr(-120, -150, 240, 300, 28); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke();
      const t1 = alt ? alt[0] : L1, t2 = alt ? alt[1] : L2;
      tag(t1, 0, 30, c, 150); tag(t2, 0, 110, C.muted, 32); ctx.restore();
    });
  }
  if (i === 2 || i === 3) {   // NVE / NVT
    const d = i === 2 ? DATA.NVE : DATA.NVT, p = clamp((u - 0.4) / 3.6);
    // box: insulated walls or heat bath
    if (i === 2) { ctx.strokeStyle = C.muted; ctx.lineWidth = 10; ctx.strokeRect(80, 230, 300, 300); miniBox(230, 380, 270, 270, T, 8); label('insulated', 230, 580, C.muted, 32, 'center'); }
    else { for (let r = 0; r < 4; r++) { ctx.strokeStyle = `rgba(255,194,75,${0.45 - r * 0.1})`; ctx.lineWidth = 6; const o = 14 + r * 16 + 4 * Math.sin(T * 3 + r); ctx.strokeRect(80 - o, 230 - o, 300 + 2 * o, 300 + 2 * o); } miniBox(230, 380, 300, 300, T, 8); label('heat bath', 230, 618, C.amber, 32, 'center'); }
    panel('energy', d.E, C.cyan, 470, 960, 200, 400, -3.3, -1.9, p);
    panel('temperature', d.T, C.coral, 470, 960, 500, 700, 1.0, 2.0, p, i === 3 ? 1.5 : null);
    if (i === 2 && p > 0.7) label('flat', 960, 250, C.cyan, 34, 'right');
    if (i === 3 && p > 0.7) label('average = target', 960, 492 + 0, C.amber, 30, 'right');
  }
  if (i === 4) {   // NPT piston
    const d = DATA.NPT, p = clamp((u - 0.4) / 3.8), k = Math.max(0, Math.floor(p * (d.rho.length - 1))), rho = d.rho[k];
    const side = 300 * Math.sqrt(0.8 / rho);   // 2D picture: area ~ 1/density
    const yb = 600, x0 = 230 - 150, top = yb - side;
    ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, 160); ctx.lineTo(x0, yb); ctx.lineTo(x0 + 300, yb); ctx.lineTo(x0 + 300, 160); ctx.stroke();
    ctx.fillStyle = C.amber; rr(x0 + 6, top - 26, 288, 24, 8); ctx.fill(); ctx.fillRect(x0 + 140, 120, 20, top - 146);
    arrow2(230, 150, 0, 60, C.amber, 5);
    const R = rng(55); for (let q = 0; q < 25; q++) { const x = x0 + (q % 5 + 0.5 + (R() - 0.5) * 0.6) * 60, y = top + (Math.floor(q / 5) + 0.5 + (R() - 0.5) * 0.6) * side / 5, om = 1 + R() * 2, p0 = R() * 6.28; dot(x + 8 * Math.sin(om * T + p0), y + 8 * Math.cos(om * T + p0), 11, q % 3 ? C.cyan : C.coral); }
    label('fixed P', 230, 650, C.amber, 32, 'center');
    panel('density', d.rho, C.cyan, 470, 960, 250, 650, 0.5, 0.85, p);
    if (p > 0.15) label('starts 0.80', 960, 270, C.muted, 30, 'right');
    if (p > 0.8) label('settles ~0.6', 960, 450, C.cyan, 32, 'right');
  }
  if (i === 5) {   // lab conditions
    const k = easeOut((u - 0.3) / 0.6); ctx.globalAlpha = a * k;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(420, 230); ctx.lineTo(420, 380); ctx.lineTo(330, 620); ctx.quadraticCurveTo(320, 650, 360, 650); ctx.lineTo(720, 650); ctx.quadraticCurveTo(760, 650, 750, 620); ctx.lineTo(660, 380); ctx.lineTo(660, 230); ctx.stroke();
    ctx.fillStyle = 'rgba(56,225,255,0.35)'; ctx.beginPath(); ctx.moveTo(385, 480); ctx.lineTo(695, 480); ctx.lineTo(748, 625); ctx.quadraticCurveTo(752, 642, 720, 642); ctx.lineTo(360, 642); ctx.quadraticCurveTo(330, 642, 337, 625); ctx.closePath(); ctx.fill();
    for (let b = 0; b < 6; b++) { const yy = 620 - ((T * 60 + b * 40) % 140); dot(420 + b * 45, yy, 7, C.ink); }
    const k2 = easeOut((u - 1.2) / 0.5); ctx.globalAlpha = a * k2; tag('1 atm', 220, 330, C.amber, 56); tag('300 K', 870, 330, C.coral, 56);
  }
  if (i === 6) {   // which ensemble for what
    [['NVE', 'pure dynamics', 'checks energy drift', C.cyan], ['NVT', 'fixed density', 'structure, g(r)', C.coral], ['NPT', 'matches the lab', 'density, volume', C.amber]].forEach(([t1, t2, t3, c], k) =>
      card(60 + k * 330, 300, 300, 210, c, t1, t2, easeBack((u - 0.3 - k * 0.5) / 0.5), t3));
  }
  if (i === 7) {   // workflow
    [['minimise', C.muted], ['NVT', C.coral], ['NPT', C.amber], ['production', C.cyan]].forEach(([t1, c], k) => {
      const kk = easeBack((u - 0.3 - k * 0.55) / 0.5); if (kk <= 0) return; const x = 40 + k * 255, y = 380;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.92)'; rr(x, y, 215, 130, 24); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      tag(t1, x + 107, y + 80, c, t1.length > 6 ? 36 : 48); ctx.restore();
      if (k < 3 && kk > 0.8) arrow2(x + 218, y + 65, 32, 0, C.ink, 5);
    });
    const k2 = easeOut((u - 2.8) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; label('equilibrate T, then let the box find its density', 540, 610, C.muted, 32, 'center'); }
  }
  if (i === 8) {   // fluctuation formulas
    const k1 = easeOut((u - 0.4) / 0.6), k2 = easeOut((u - 1.8) / 0.6);
    formula([['⟨δE', C.cyan], ['2', C.cyan, 'sup'], ['⟩', C.cyan], [' = k', C.ink], ['B', C.ink, 'sub'], ['T', C.ink], ['2', C.ink, 'sup'], [' C', C.ink], ['V', C.ink, 'sub']], 540, 340, 70, k1);
    ctx.globalAlpha = a; if (k1 > 0) { ctx.globalAlpha = a * k1; label('NVT: heat capacity', 540, 410, C.muted, 34, 'center'); }
    ctx.globalAlpha = a;
    formula([['⟨δV', C.amber], ['2', C.amber, 'sup'], ['⟩', C.amber], [' = k', C.ink], ['B', C.ink, 'sub'], ['T V κ', C.ink], ['T', C.ink, 'sub']], 540, 560, 70, k2);
    ctx.globalAlpha = a; if (k2 > 0) { ctx.globalAlpha = a * k2; label('NPT: compressibility', 540, 630, C.muted, 34, 'center'); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['NVE', C.cyan], [', ', C.ink], ['NVT', C.coral], [' or ', C.ink], ['NPT', C.amber], ['?', C.ink]]], { y: 900, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 3.2', C.muted]]], { y: 1010, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock(['An ensemble: what', [['you hold ', C.ink], ['fixed', C.cyan]]], { y: HY, u }); break;
    case 2: textBlock([[['NVE', C.cyan], [': isolated,', C.ink]], [['energy', C.cyan], [' stays fixed', C.ink]]], { y: HY, u }); break;
    case 3: textBlock([[['NVT', C.coral], [': a ', C.ink], ['heat bath', C.amber]], [['holds ', C.ink], ['T', C.coral], [' on average', C.ink]]], { y: HY, u }); break;
    case 4: textBlock([[['NPT', C.amber], [': a piston', C.ink]], [['holds ', C.ink], ['pressure', C.amber]]], { y: HY, u }); break;
    case 5: textBlock(['Labs work at', [['fixed ', C.ink], ['P', C.amber], [' and ', C.ink], ['T', C.coral]]], { y: HY, u }); break;
    case 6: textBlock(['Choose by what', [['you ', C.ink], ['measure', C.cyan]]], { y: HY, u }); break;
    case 7: textBlock([[['Typical run: ', C.ink]], [['NVT', C.coral], [', then ', C.ink], ['NPT', C.amber]]], { y: HY, u }); break;
    case 8: textBlock([[['Fluctuations', C.cyan], [' are', C.ink]], [['physics too', C.ink]]], { y: HY, u }); break;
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

  // sfx (lesson 3.2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  [6.3, 6.6, 6.9].forEach((s, k) => tone('sine', 520 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, f2: 780 + k * 140, ft: 0.06, out: sfx }));
  [8.5, 9.9].forEach(s => noiseHit(t0 + s, { type: 'bandpass', f: 1800, q: 2, peak: 0.12, a: 0.01, r: 0.3, out: sfx }));
  noiseHit(t0 + 18.2, { type: 'lowpass', f: 700, q: 0.7, peak: 0.08, a: 0.8, hold: 3, r: 1.0, out: sfx });
  tone('sine', 140, t0 + 24.4, { a: 0.4, hold: 1.5, r: 1.0, peak: 0.1, f2: 90, ft: 2.5, out: sfx });
  for (let k = 0; k < 6; k++) tone('sine', 900 + 80 * k, t0 + 30.8 + k * 0.35, { a: 0.002, r: 0.2, peak: 0.08, out: sfx });
  [36.3, 36.8, 37.3].forEach((s, k) => tone('sine', 440 + k * 130, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, out: sfx }));
  [42.3, 42.85, 43.4, 43.95].forEach((s, k) => tone('sine', 520 + k * 110, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, f2: 700 + k * 110, ft: 0.06, out: sfx }));
  [48.4, 49.8].forEach((s, k) => tone('sawtooth', 260 + k * 130, t0 + s, { a: 0.6, hold: 0, r: 0.5, peak: 0.04, f2: 520 + k * 260, ft: 0.6, lp: 2000, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `ensembles.${ext}`;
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
