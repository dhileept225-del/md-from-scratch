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

// ===== Lesson 3.3 video: Berendsen (2D drawn) =====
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
const DATA = {"res": [1.0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], "res_h": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.374, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "b01": [1.0, 0.95, 1.064, 1.148, 1.187, 1.182, 1.207, 1.273, 1.344, 1.367, 1.367, 1.36, 1.295, 1.316, 1.48, 1.531, 1.473, 1.426, 1.385, 1.402, 1.386, 1.396, 1.419, 1.461, 1.505, 1.426, 1.367, 1.441, 1.523, 1.505, 1.508, 1.587, 1.603, 1.617, 1.599, 1.504, 1.408, 1.409, 1.532, 1.557, 1.507, 1.447, 1.393, 1.452, 1.525, 1.56, 1.608, 1.608, 1.496, 1.453, 1.472, 1.418, 1.428, 1.456, 1.488, 1.438, 1.453, 1.546, 1.525, 1.502, 1.531, 1.526, 1.451, 1.421, 1.546, 1.575, 1.549, 1.543, 1.535, 1.454, 1.427, 1.527, 1.547, 1.545, 1.566, 1.526, 1.472, 1.534, 1.523, 1.45, 1.442, 1.456, 1.42, 1.459, 1.55, 1.542, 1.434, 1.404, 1.41, 1.431, 1.508, 1.52, 1.502, 1.469, 1.421, 1.474, 1.532, 1.517, 1.527, 1.55, 1.528, 1.574, 1.578, 1.571, 1.444, 1.474, 1.529, 1.556, 1.524, 1.427, 1.412, 1.486, 1.519, 1.502, 1.511, 1.484, 1.505, 1.526, 1.567, 1.496, 1.407, 1.366, 1.411, 1.437, 1.455, 1.502, 1.456, 1.437, 1.481, 1.474, 1.497, 1.618, 1.563, 1.469, 1.548, 1.597, 1.533, 1.511, 1.528, 1.506, 1.531, 1.575, 1.572, 1.513, 1.443, 1.377, 1.311, 1.365, 1.485, 1.542, 1.544, 1.534, 1.561, 1.499, 1.53, 1.563, 1.48, 1.432, 1.465, 1.497, 1.529, 1.614, 1.617, 1.491, 1.451, 1.503, 1.495, 1.44, 1.397, 1.449, 1.495, 1.504, 1.543, 1.592, 1.548, 1.565, 1.61, 1.581, 1.508, 1.49, 1.497, 1.467, 1.566, 1.54, 1.5, 1.539, 1.582, 1.53, 1.463, 1.4, 1.459, 1.54, 1.489, 1.433, 1.485, 1.497, 1.496, 1.49, 1.466, 1.549, 1.561], "b01_h": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.008, 0.012, 0.02, 0.136, 0.363, 0.609, 0.786, 0.984, 1.0, 0.862, 0.644, 0.322, 0.106, 0.039, 0.002, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "b1": [1.0, 0.929, 0.958, 0.99, 1.0, 0.971, 0.969, 0.998, 1.049, 1.068, 1.059, 1.046, 1.005, 0.951, 1.024, 1.151, 1.16, 1.109, 1.076, 1.048, 1.062, 1.071, 1.051, 1.042, 1.074, 1.078, 1.093, 1.118, 1.109, 1.08, 1.069, 1.077, 1.142, 1.195, 1.212, 1.224, 1.208, 1.189, 1.224, 1.223, 1.165, 1.118, 1.14, 1.212, 1.272, 1.243, 1.149, 1.141, 1.165, 1.197, 1.297, 1.299, 1.225, 1.266, 1.287, 1.215, 1.144, 1.148, 1.236, 1.277, 1.277, 1.28, 1.277, 1.341, 1.343, 1.32, 1.269, 1.218, 1.225, 1.291, 1.289, 1.246, 1.194, 1.193, 1.252, 1.255, 1.252, 1.296, 1.358, 1.4, 1.383, 1.305, 1.264, 1.17, 1.166, 1.313, 1.394, 1.398, 1.437, 1.435, 1.344, 1.266, 1.319, 1.332, 1.302, 1.304, 1.317, 1.33, 1.373, 1.395, 1.393, 1.295, 1.272, 1.346, 1.343, 1.291, 1.306, 1.346, 1.404, 1.402, 1.381, 1.396, 1.358, 1.352, 1.451, 1.52, 1.494, 1.405, 1.326, 1.346, 1.336, 1.307, 1.395, 1.446, 1.381, 1.328, 1.349, 1.411, 1.378, 1.338, 1.322, 1.353, 1.373, 1.459, 1.518, 1.457, 1.453, 1.438, 1.339, 1.312, 1.39, 1.41, 1.366, 1.419, 1.479, 1.455, 1.429, 1.413, 1.458, 1.453, 1.411, 1.437, 1.492, 1.491, 1.468, 1.467, 1.396, 1.384, 1.445, 1.413, 1.336, 1.387, 1.429, 1.433, 1.464, 1.491, 1.468, 1.428, 1.431, 1.477, 1.43, 1.451, 1.49, 1.444, 1.427, 1.402, 1.366, 1.39, 1.462, 1.524, 1.508, 1.409, 1.404, 1.432, 1.491, 1.525, 1.51, 1.476, 1.479, 1.595, 1.618, 1.53, 1.427, 1.351, 1.351, 1.407, 1.448, 1.406, 1.41, 1.442, 1.478], "b1_h": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.006, 0.043, 0.115, 0.166, 0.194, 0.392, 0.616, 0.896, 1.0, 0.974, 0.783, 0.588, 0.362, 0.154, 0.064, 0.021, 0.021, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0], "bus": [1.0, 0.936, 0.947, 1.067, 1.127, 1.164, 1.239, 1.395, 1.351, 1.385, 1.321, 1.36, 1.297, 1.27, 1.537, 1.609, 1.532, 1.585, 1.509, 1.541, 1.519, 1.481, 1.513, 1.548, 1.443, 1.341, 1.232, 1.284, 1.384, 1.288, 1.312, 1.333, 1.197, 1.257, 1.252, 1.269, 1.339, 1.392, 1.348, 1.377, 1.443, 1.331, 1.434, 1.534, 1.492, 1.479, 1.663, 1.606, 1.466, 1.439, 1.439, 1.485, 1.536, 1.503, 1.622, 1.525, 1.626, 1.677, 1.568, 1.587, 1.714, 1.762, 1.616, 1.413, 1.489, 1.459, 1.633, 1.677, 1.632, 1.486, 1.437, 1.424, 1.39, 1.451, 1.394, 1.428, 1.416, 1.355, 1.489, 1.384, 1.476, 1.466, 1.536, 1.61, 1.503, 1.479, 1.588, 1.635, 1.487, 1.5, 1.52, 1.557, 1.461, 1.507, 1.671, 1.522, 1.493, 1.442, 1.61, 1.574, 1.336, 1.451, 1.457, 1.4, 1.478, 1.315, 1.369, 1.504, 1.532, 1.467, 1.495, 1.562, 1.416, 1.405, 1.377, 1.392, 1.579, 1.693, 1.876, 1.774, 1.679, 1.72, 1.487, 1.304, 1.311, 1.39, 1.363, 1.636, 1.698, 1.624, 1.484, 1.353, 1.343, 1.488, 1.432, 1.392, 1.476, 1.487, 1.675, 1.638, 1.443, 1.44, 1.508, 1.367, 1.312, 1.367, 1.411, 1.46, 1.533, 1.54, 1.691, 1.759, 1.763, 1.63, 1.437, 1.553, 1.6, 1.633, 1.617, 1.538, 1.593, 1.467, 1.437, 1.494, 1.465, 1.291, 1.431, 1.631, 1.509, 1.495, 1.597, 1.567, 1.512, 1.516, 1.348, 1.349, 1.412, 1.438, 1.419, 1.409, 1.382, 1.376, 1.413, 1.448, 1.428, 1.385, 1.445, 1.469, 1.456, 1.438, 1.332, 1.344, 1.401, 1.422, 1.466, 1.497, 1.598, 1.429, 1.303, 1.377, 1.346], "bus_h": [0.006, 0.019, 0.019, 0.039, 0.062, 0.058, 0.081, 0.205, 0.276, 0.373, 0.565, 0.607, 0.847, 1.0, 0.886, 0.766, 0.773, 0.714, 0.594, 0.516, 0.39, 0.273, 0.201, 0.169, 0.097, 0.097, 0.042, 0.013, 0.01, 0.013]};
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

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) { box(); PTS.forEach((_, k) => { const m = mov(k, T, 9); dot(m.p[0], m.p[1], 13, heat(Math.hypot(...m.v) / 50)); }); }
  if (i === 1) {   // rescale all velocities
    box(BX0, BY0 + 60, BW, BH - 60); const lam = 1 + 0.5 * ease((u - 1.4) / 1.4);
    PTS.forEach((_, k) => { const m = mov(k, 30, 8); if (m.p[1] < BY0 + 80) return; arrow2(m.p[0], m.p[1], m.v[0] * lam * 1.1, m.v[1] * lam * 1.1, heat((lam - 1) / 0.5), 3); dot(m.p[0], m.p[1], 11, heat((lam - 1) / 0.5)); });
    ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(300, 40, 480, 110, 24); ctx.fill();
    formula([['λ = √(T', C.ink], ['0', C.ink, 'sub'], [' / T)', C.ink]], 540, 116, 58);
  }
  if (i === 2) {   // exact rescaling: flat T
    const x0 = 170, x1 = 930, yt = 220, yb = 700, lo = 0.8, hi = 1.9, p = clamp((u - 0.4) / 2.6);
    axes(x0, yt, x1 + 10, yb, 'time'); label('temperature', x0 + 14, yt - 10, C.coral, 34);
    trace(DATA.res, x0 + 6, x1, yb, yt, lo, hi, p, C.coral, 6);
    const k = easeOut((u - 2.8) / 0.5); if (k > 0) { ctx.globalAlpha = a * k; label('perfectly flat: no fluctuations', x1, yb - (1.5 - lo) / (hi - lo) * (yb - yt) - 30, C.ink, 36, 'right'); }
  }
  if (i === 3) {   // Berendsen formula
    const k1 = easeOut((u - 0.3) / 0.6), k2 = easeOut((u - 1.8) / 0.6), k3 = easeOut((u - 3.0) / 0.6);
    formula([['λ', C.amber], ['2', C.amber, 'sup'], [' = 1 + ', C.ink], ['Δt', C.ink], [' / ', C.muted], ['τ', C.cyan], [' (T', C.ink], ['0', C.ink, 'sub'], [' / T − 1)', C.ink]], 540, 330, 66, k1);
    ctx.globalAlpha = a;
    formula([['dT / dt = (T', C.ink], ['0', C.ink, 'sub'], [' − T) / ', C.ink], ['τ', C.cyan]], 540, 500, 66, k2);
    ctx.globalAlpha = a;
    if (k3 > 0) { ctx.globalAlpha = a * k3; label('τ = coupling time: small = strong', 540, 620, C.muted, 36, 'center'); }
  }
  if (i === 4) {   // approach curves
    const x0 = 170, x1 = 930, yt = 200, yb = 700, lo = 0.8, hi = 1.8, p = clamp((u - 0.4) / 3.0);
    axes(x0, yt, x1 + 10, yb, 'time'); const Y = v => yb - (v - lo) / (hi - lo) * (yb - yt);
    ctx.setLineDash([12, 10]); ctx.strokeStyle = C.muted; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, Y(1.5)); ctx.lineTo(x1, Y(1.5)); ctx.stroke(); ctx.setLineDash([]);
    label('target', x0 + 12, Y(1.5) - 14, C.muted, 30);
    trace(DATA.b1, x0 + 6, x1, yb, yt, lo, hi, p, C.coral, 5); trace(DATA.b01, x0 + 6, x1, yb, yt, lo, hi, p, C.amber, 5);
    if (p > 0.5) { label('τ = 0.1', x0 + 120, Y(1.72), C.amber, 36); label('τ = 1', x0 + 330, Y(0.93), C.coral, 36); }
  }
  if (i === 5 || i === 7) {   // histograms
    const x0 = 170, x1 = 910, yb = 680, H = 400, k = easeOut((u - 0.4) / 0.9);
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, yb); ctx.lineTo(x1, yb); ctx.stroke();
    label('instant T', x1, yb + 46, C.muted, 32, 'right');
    if (i === 5) {
      gaussCurve(x0, x1, yb, H, C.cyan, k); hist(DATA.b01_h, x0, x1, yb, H, 'rgba(255,107,107,0.85)', easeOut((u - 1.4) / 0.9));
      if (u > 1.2) label('correct (canonical)', x0, yb - H - 10, C.cyan, 34);
      if (u > 2.4) label('Berendsen', x1 - 10, yb - H - 10, C.coral, 38, 'right');
    } else {
      hist(DATA.bus_h, x0, x1, yb, H, 'rgba(56,225,255,0.75)', k); gaussCurve(x0, x1, yb, H, C.amber, easeOut((u - 1.4) / 0.9));
      if (u > 1.8) label('Bussi matches', x0 + 10, yb - H - 10, C.cyan, 38);
      const k3 = easeOut((u - 2.6) / 0.5); if (k3 > 0) { ctx.globalAlpha = a * k3; formula([['GROMACS: ', C.muted], ['tcoupl = V-rescale', C.ink]], 540, 160, 40); }
    }
  }
  if (i === 6) {   // flying ice cube
    box(); const sx = BX0 + 120 + 520 * ease((u - 0.3) / 5.0), sy = BY0 + BH / 2, damp = Math.exp(-Math.max(0, u - 0.5) * 0.7);
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
      if (Math.abs(r) + Math.abs(c) > 3) continue; const ph = (r * 5 + c) * 1.7;
      const jx = 9 * damp * Math.sin(9 * T + ph), jy = 9 * damp * Math.cos(11 * T + ph);
      dot(sx + c * 34 + (r % 2) * 17 + jx, sy + r * 30 + jy, 14, heat(0.15 + 0.7 * damp));
    }
    arrow2(sx + 120, sy, 90, 0, C.amber, 7);
    if (u > 1.5) label('vibrations die out', 540, BY0 + 60, C.cyan, 36, 'center');
    if (u > 2.6) label('energy goes into drifting', 540, BY0 + BH - 30, C.amber, 36, 'center');
  }
  if (i === 8) {   // when to use
    card(90, 300, 420, 230, C.amber, 'Berendsen', 'equilibration: yes', easeBack((u - 0.3) / 0.5), 'fast, smooth, robust');
    card(570, 300, 420, 230, C.cyan, 'V-rescale', 'production: yes', easeBack((u - 1.0) / 0.5), 'or Nosé–Hoover');
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['The', [['Berendsen', C.amber], [' thermostat', C.ink]]], { y: 860, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 3.3', C.muted]]], { y: 1020, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Simplest fix:', C.ink]], [['rescale', C.cyan], [' all velocities', C.ink]]], { y: HY, u }); break;
    case 2: textBlock([[['Exact rescaling', C.ink]], [['kills', C.coral], [' all fluctuations', C.ink]]], { y: HY, u }); break;
    case 3: textBlock([[['Berendsen', C.amber], [': nudge', C.ink]], [['gently', C.cyan], [' towards target', C.ink]]], { y: HY, u }); break;
    case 4: textBlock([[['τ', C.cyan], [' sets how fast', C.ink]], [['T relaxes', C.ink]]], { y: HY, u }); break;
    case 5: textBlock(['But fluctuations', [['come out ', C.ink], ['too small', C.coral]]], { y: HY, u }); break;
    case 6: textBlock([[['Long runs: the', C.ink]], [['flying ice cube', C.cyan]]], { y: HY, u }); break;
    case 7: textBlock([[['Bussi', C.cyan], [': add the', C.ink]], [['right ', C.ink], ['random kick', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Equilibrate', C.amber], [' with it,', C.ink]], [['don\'t ', C.ink], ['sample', C.cyan], [' with it', C.ink]]], { y: HY, u }); break;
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

  // sfx (lesson 3.3)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sawtooth', 200, t0 + 7.4, { a: 1.4, hold: 0, r: 0.3, peak: 0.04, f2: 500, ft: 1.4, lp: 1800, out: sfx });
  tone('square', 330, t0 + 12.5, { a: 0.01, hold: 2.4, r: 0.3, peak: 0.03, lp: 900, out: sfx });
  [18.3, 19.8, 21.0].forEach((s, k) => tone('sine', 520 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, f2: 780 + k * 140, ft: 0.06, out: sfx }));
  tone('sine', 300, t0 + 24.4, { a: 1.6, hold: 0, r: 0.3, peak: 0.06, f2: 600, ft: 2.0, out: sfx });
  tone('sine', 420, t0 + 32.4, { a: 0.003, r: 0.5, peak: 0.15, f2: 300, ft: 0.3, out: sfx });
  tone('sine', 250, t0 + 36.4, { a: 2.5, hold: 0, r: 1.5, peak: 0.06, f2: 120, ft: 4, out: sfx });
  noiseHit(t0 + 43.0, { type: 'bandpass', f: 2500, q: 2, peak: 0.1, a: 0.01, r: 0.3, out: sfx });
  [43.8, 44.1].forEach((s, k) => tone('sine', 660 + k * 220, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, out: sfx }));
  [48.4, 49.1].forEach((s, k) => tone('sine', 520 + k * 200, t0 + s, { a: 0.003, r: 0.3, peak: 0.16, f2: 780 + k * 200, ft: 0.06, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `berendsen.${ext}`;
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
