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

// ===== Lesson 3.6 video: barostats (2D drawn) =====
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
const DATA = {"P": [1.534, 1.696, 1.56, 1.563, 1.635, 1.574, 1.218, 1.34, 1.688, 1.606, 1.252, 1.031, 1.245, 1.404, 1.352, 1.132, 0.772, 0.775, 1.212, 1.302, 1.212, 1.172, 0.685, 0.382, 0.69, 1.071, 1.09, 0.794, 0.671, 0.641, 0.498, 0.642, 1.006, 1.026, 1.078, 1.118, 1.291, 1.152, 1.216, 1.44, 1.315, 1.047, 0.958, 0.832, 0.652, 0.788, 0.967, 1.261, 1.283, 1.384, 1.112, 1.084, 1.079, 0.831, 0.592, 0.624, 0.626, 0.788, 0.777, 0.612, 0.565, 0.506, 0.56, 0.789, 1.072, 1.329, 1.346, 1.191, 0.975, 0.993, 1.259, 1.62, 1.071, 1.081, 1.278, 1.544, 1.424, 1.188, 1.12, 1.485, 2.027, 2.015, 1.613, 1.396, 1.474, 1.414, 1.418, 1.329, 0.98, 0.865, 1.17, 1.359, 1.219, 0.934, 0.646, 0.522, 0.728, 1.013, 0.844, 0.745, 0.814, 1.062, 1.218, 0.984, 0.767, 0.989, 1.366, 1.57, 1.7, 1.499, 1.557, 1.318, 1.344, 1.503, 1.053, 0.972, 0.771, 0.679, 0.814, 0.842, 1.133, 1.447, 1.163, 1.044, 1.062, 1.466, 1.536, 1.305, 1.25, 1.318, 1.684, 1.725, 1.451, 1.006, 0.919, 0.81, 0.852, 1.178, 1.262, 1.179, 1.051, 1.034, 0.924, 0.838, 1.108, 1.209, 1.36, 1.506, 1.671, 1.497, 1.233, 1.327, 1.436, 1.256, 0.988, 0.952, 0.924, 0.78, 0.944, 0.75, 0.946, 1.112, 1.228, 1.284, 1.306, 1.043, 0.845, 1.042, 1.19, 1.221, 1.42, 1.261, 1.071, 1.045, 1.201, 1.346, 1.076, 0.807, 0.807, 0.891, 1.101, 1.433, 1.719, 1.712, 1.57, 1.279, 1.171, 0.96, 1.133, 1.515, 1.479, 1.231, 1.298, 1.663, 2.118, 2.217, 1.808, 1.78, 1.739, 1.076], "vb": [184.55, 184.02, 185.55, 183.42, 183.8, 184.08, 180.83, 181.48, 183.38, 181.5, 180.11, 179.35, 181.96, 182.74, 181.77, 181.27, 182.01, 181.1, 179.79, 180.85, 180.46, 179.08, 174.66, 174.19, 174.31, 174.38, 179.12, 180.33, 178.32, 178.6, 179.05, 179.86, 182.5, 185.44, 186.57, 190.71, 194.37, 194.4, 193.07, 193.15, 193.73, 193.45, 191.77, 193.48, 197.86, 198.32, 198.34, 196.46, 194.42, 198.21, 198.04, 197.19, 196.23, 194.32, 194.25, 195.94, 196.02, 196.89, 197.93, 198.78, 197.46, 195.1, 194.97, 192.85, 190.16, 189.92, 188.02, 185.3, 184.42, 186.81, 185.14, 185.25, 186.67, 186.34, 186.74, 184.18, 184.69, 183.28, 181.49, 185.42, 188.88, 188.19, 189.99, 189.75, 193.7, 194.12, 193.61, 193.32, 192.52, 193.47, 198.44, 197.03, 192.24, 190.03, 188.46, 190.24, 189.62, 190.24, 193.99, 198.52, 199.33, 197.34, 193.25, 191.0, 188.52, 184.62, 181.13, 180.97, 182.03, 182.32, 178.47, 176.63, 179.11, 179.52, 180.84, 179.46, 177.73, 179.63, 179.01, 176.41, 177.59, 176.14, 177.0, 178.86, 177.21, 172.4, 171.51, 172.61, 175.13, 176.7, 177.22, 177.48, 182.57, 183.36, 184.48, 186.65, 187.03, 190.93, 192.85, 190.12, 188.69, 187.68, 190.83, 192.92, 191.06, 190.53, 193.98, 195.32, 194.22, 194.69, 197.76, 198.03, 197.45, 189.92, 189.42, 188.93, 186.31, 188.7, 189.45, 192.26, 195.2, 196.39, 198.11, 197.71, 196.93, 193.5, 195.93, 197.58, 199.96, 201.82, 204.15, 204.8, 201.99, 200.41, 198.63, 199.58, 200.01, 198.54, 193.83, 193.11, 192.4, 188.09, 187.76, 191.63, 193.06, 194.93, 195.26, 195.16, 195.18, 194.71, 195.2, 192.62, 188.69, 186.67, 184.84, 181.06, 178.58, 176.93, 177.57, 175.84], "vc": [168.45, 174.05, 176.47, 176.96, 183.57, 174.96, 177.99, 184.93, 180.51, 190.42, 184.34, 177.82, 185.38, 176.04, 176.59, 180.04, 174.61, 179.7, 182.45, 179.31, 183.55, 172.6, 179.02, 179.06, 187.1, 182.52, 170.39, 174.06, 178.36, 175.92, 176.09, 181.37, 176.94, 183.78, 190.4, 189.73, 190.75, 181.62, 174.25, 172.86, 172.23, 169.58, 172.35, 175.48, 181.0, 173.77, 173.51, 166.29, 172.67, 167.15, 170.38, 176.42, 177.89, 178.45, 177.57, 174.27, 176.98, 175.1, 173.77, 168.45, 162.69, 166.29, 170.64, 171.6, 169.88, 180.13, 184.72, 179.69, 185.04, 188.43, 179.08, 180.1, 179.4, 176.64, 180.3, 183.56, 177.06, 186.0, 189.89, 198.62, 202.18, 198.69, 200.45, 197.42, 187.95, 190.4, 182.69, 190.14, 187.55, 185.55, 195.46, 195.27, 201.63, 190.66, 192.03, 194.86, 198.15, 193.28, 191.65, 192.27, 197.52, 200.38, 194.57, 197.22, 192.2, 194.14, 201.08, 198.95, 200.38, 196.48, 193.59, 185.12, 190.98, 193.19, 197.75, 201.31, 205.38, 205.38, 211.15, 211.07, 206.83, 212.8, 206.74, 206.68, 208.97, 206.55, 196.51, 196.7, 201.52, 196.75, 193.54, 193.2, 187.63, 189.0, 188.68, 183.24, 182.19, 180.56, 180.28, 184.0, 183.22, 184.34, 180.96, 180.37, 183.48, 182.36, 192.04, 183.05, 190.93, 187.99, 181.28, 178.92, 180.81, 176.47, 183.32, 178.38, 177.9, 177.93, 175.99, 179.06, 175.42, 175.63, 171.72, 170.58, 172.55, 173.2, 182.27, 189.32, 183.94, 178.27, 180.7, 183.03, 180.04, 181.62, 174.67, 181.26, 177.66, 173.93, 177.8, 177.94, 177.18, 176.93, 182.5, 178.33, 178.97, 181.8, 177.11, 180.45, 176.6, 180.42, 180.72, 182.53, 183.32, 176.42, 180.38, 179.09, 181.81, 183.34, 180.14, 174.86], "vb02": [172.25, 177.26, 177.62, 179.29, 175.82, 180.69, 179.74, 176.87, 178.86, 176.12, 175.07, 177.82, 173.01, 172.31, 182.07, 186.12, 179.93, 184.31, 185.41, 182.54, 180.25, 182.85, 180.56, 190.28, 185.23, 176.61, 184.98, 187.09, 188.11, 190.36, 186.14, 181.82, 186.49, 182.56, 187.5, 195.59, 195.52, 190.88, 196.79, 203.09, 201.36, 202.36, 200.92, 203.27, 206.67, 206.8, 205.98, 200.94, 200.19, 196.74, 199.98, 197.23, 199.12, 198.92, 203.32, 198.98, 195.35, 201.38, 213.83, 209.46, 209.63, 198.28, 197.94, 200.48, 205.11, 203.8, 199.29, 193.8, 196.34, 196.52, 201.96, 201.3, 204.91, 203.59, 196.38, 195.8, 188.21, 189.35, 189.93, 193.3, 194.11, 192.54, 197.08, 200.55, 199.93, 192.93, 192.98, 191.71, 197.25, 197.65, 189.2, 183.24, 180.33, 186.62, 185.39, 185.23, 186.7, 189.03, 186.69, 185.1, 189.39, 187.29, 191.49, 193.6, 192.81, 191.11, 187.81, 185.33, 186.04, 185.05, 186.57, 186.07, 192.24, 193.61, 198.39, 192.85, 189.65, 186.1, 186.08, 181.47, 184.61, 186.21, 188.72, 181.22, 174.06, 170.81, 172.61, 176.96, 180.89, 179.81, 176.13, 179.27, 180.83, 184.12, 183.18, 186.18, 185.57, 182.56, 181.33, 184.0, 182.65, 187.42, 187.09, 182.98, 184.81, 188.57, 186.22, 177.37, 178.61, 181.98, 185.1, 187.6, 190.9, 185.03, 186.67, 185.16, 181.38, 182.43, 183.44, 187.48, 193.38, 196.95, 196.04, 194.51, 197.02, 194.6, 186.94, 187.48, 185.06, 182.82, 189.02, 189.96, 189.84, 192.98, 197.11, 198.66, 194.84, 196.1, 197.17, 198.86, 199.55, 196.09, 190.61, 189.17, 186.67, 184.58, 180.51, 179.93, 183.93, 184.4, 182.19, 185.33, 186.56, 186.97, 183.49, 187.73, 191.83, 198.09, 194.1, 194.97], "vb1": [187.19, 188.42, 187.35, 188.0, 187.42, 188.24, 189.42, 188.24, 187.77, 188.39, 187.09, 187.64, 184.57, 184.37, 183.91, 185.22, 187.2, 187.12, 189.15, 186.69, 188.29, 191.62, 195.17, 195.68, 193.41, 192.39, 193.47, 194.15, 195.86, 195.69, 191.92, 191.63, 191.32, 193.57, 195.56, 194.22, 195.95, 193.84, 192.32, 193.2, 194.93, 195.87, 195.82, 193.89, 193.83, 194.25, 192.32, 192.92, 191.91, 191.83, 191.36, 189.8, 190.12, 189.3, 190.69, 191.4, 191.95, 190.52, 191.12, 192.11, 192.78, 192.22, 190.7, 186.72, 185.46, 184.04, 182.93, 181.38, 180.47, 182.7, 184.88, 184.39, 187.24, 189.72, 186.97, 184.05, 183.25, 181.98, 183.7, 184.04, 186.25, 187.36, 188.36, 188.26, 185.59, 186.16, 187.99, 183.29, 178.46, 179.59, 180.11, 181.25, 182.8, 185.98, 186.14, 184.36, 181.84, 181.13, 183.21, 182.56, 183.82, 184.53, 181.67, 183.75, 182.95, 183.04, 184.22, 183.91, 182.97, 180.25, 180.4, 183.63, 186.48, 189.27, 187.28, 185.27, 185.64, 187.29, 187.48, 187.04, 185.39, 183.84, 186.5, 188.77, 188.93, 191.39, 190.36, 191.02, 191.83, 193.39, 190.58, 190.64, 192.57, 192.28, 190.68, 188.28, 189.04, 187.69, 187.22, 187.98, 187.14, 185.2, 180.3, 179.33, 178.72, 177.58, 176.56, 175.87, 176.63, 177.76, 180.81, 181.17, 183.16, 184.55, 181.33, 179.18, 177.99, 176.91, 178.45, 180.29, 179.87, 178.62, 181.7, 185.24, 189.08, 189.71, 189.46, 186.13, 187.31, 181.34, 177.83, 176.88, 174.99, 177.56, 179.46, 180.87, 184.76, 184.63, 183.86, 187.12, 190.82, 186.85, 187.32, 184.08, 184.66, 186.54, 184.83, 185.79, 187.27, 188.35, 185.29, 185.11, 183.54, 184.32, 185.08, 185.94, 187.52, 186.21, 187.51, 186.28], "vc02": [178.42, 183.77, 183.59, 183.48, 187.01, 180.82, 182.95, 173.47, 174.2, 179.69, 180.42, 181.37, 182.94, 178.22, 188.43, 184.96, 189.29, 195.1, 189.24, 188.39, 188.38, 190.94, 172.37, 177.06, 193.15, 183.68, 188.57, 201.07, 205.43, 197.77, 197.21, 197.86, 189.24, 181.2, 192.33, 204.49, 192.6, 195.4, 197.19, 190.04, 193.32, 196.24, 187.47, 184.4, 189.53, 190.98, 177.95, 199.12, 193.55, 187.29, 190.87, 182.73, 183.35, 181.55, 191.27, 178.3, 181.74, 175.03, 179.03, 181.66, 192.53, 199.42, 186.46, 192.86, 189.29, 188.88, 184.08, 188.39, 195.42, 196.31, 179.88, 191.65, 195.92, 194.64, 200.05, 188.78, 202.02, 202.21, 200.1, 200.95, 214.88, 209.45, 204.5, 205.57, 198.31, 206.92, 199.5, 206.36, 197.93, 202.39, 199.99, 192.48, 185.21, 187.37, 191.08, 184.36, 188.44, 187.94, 196.46, 205.85, 203.23, 201.16, 201.9, 197.5, 197.51, 195.98, 197.39, 193.48, 188.15, 200.5, 197.47, 193.01, 198.47, 207.51, 212.68, 192.11, 194.26, 205.56, 215.38, 199.24, 204.1, 204.17, 209.87, 208.98, 205.45, 200.41, 202.92, 213.35, 197.05, 193.4, 196.96, 194.14, 205.52, 209.37, 204.72, 203.95, 207.98, 212.51, 209.36, 202.44, 203.18, 205.13, 211.73, 213.63, 212.17, 206.33, 210.99, 195.82, 206.15, 203.24, 209.21, 202.74, 202.21, 193.97, 183.9, 193.82, 199.02, 192.13, 197.84, 198.85, 202.03, 209.65, 214.55, 221.49, 202.72, 200.65, 199.53, 204.83, 214.07, 202.59, 206.77, 206.47, 210.87, 221.75, 207.32, 210.94, 199.78, 202.22, 207.66, 198.04, 204.33, 204.96, 209.87, 199.92, 190.96, 193.28, 194.39, 205.62, 200.24, 204.83, 202.47, 184.89, 203.82, 206.7, 207.52, 197.88, 200.41, 195.13, 196.03, 196.01], "vc1": [178.76, 177.9, 177.7, 175.52, 170.6, 171.44, 186.33, 181.95, 185.55, 186.66, 182.18, 183.78, 177.91, 182.54, 176.52, 178.42, 171.86, 177.57, 179.65, 179.12, 178.95, 182.71, 183.56, 180.68, 180.34, 175.46, 178.28, 188.51, 184.82, 181.61, 180.15, 178.2, 174.53, 173.13, 175.56, 170.0, 167.27, 167.66, 170.12, 172.05, 171.64, 180.45, 174.34, 183.78, 181.1, 176.7, 179.8, 175.46, 172.87, 179.8, 172.5, 175.42, 180.46, 184.86, 186.81, 176.85, 176.42, 185.82, 177.09, 178.36, 177.2, 174.25, 170.7, 176.72, 177.05, 175.44, 177.36, 174.06, 185.66, 177.92, 179.18, 179.48, 179.67, 177.13, 172.15, 180.35, 174.21, 181.1, 175.5, 180.72, 184.37, 184.9, 174.11, 173.94, 182.51, 178.08, 179.94, 181.61, 180.09, 178.78, 178.19, 180.42, 185.46, 184.43, 187.19, 186.04, 180.88, 189.6, 190.65, 195.36, 184.74, 196.78, 196.83, 195.96, 193.34, 191.51, 178.99, 174.78, 173.09, 168.53, 178.38, 176.98, 177.72, 180.78, 176.9, 191.1, 182.16, 188.77, 193.08, 191.38, 191.22, 193.98, 202.3, 187.69, 183.3, 187.9, 186.04, 184.43, 175.78, 177.78, 176.35, 179.92, 180.07, 177.6, 178.22, 168.09, 171.75, 178.84, 179.46, 177.18, 175.51, 171.74, 173.59, 173.5, 167.54, 171.96, 172.94, 175.76, 171.3, 175.55, 170.16, 176.99, 173.2, 169.43, 173.9, 174.88, 171.85, 183.44, 183.14, 181.66, 182.88, 186.68, 184.44, 187.45, 193.57, 187.01, 193.93, 196.58, 201.84, 199.34, 193.8, 191.99, 184.84, 190.51, 188.21, 186.77, 187.9, 182.3, 190.85, 193.37, 204.56, 200.28, 203.13, 209.8, 196.84, 194.65, 191.56, 200.33, 199.49, 204.19, 193.97, 195.39, 189.1, 193.34, 192.78, 190.13, 187.83, 187.0, 189.14, 192.92]};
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




function atomsIn(x0, y0, w, h, T, n, seed, amp = 7) {
  const R = rng(seed), c = Math.ceil(Math.sqrt(n * w / h)), r = Math.ceil(n / c);
  for (let k = 0; k < n; k++) { const gx = (k % c + 0.5 + (R() - 0.5) * 0.5) / c, gy = (Math.floor(k / c) + 0.5 + (R() - 0.5) * 0.5) / r, om = 1 + R() * 2, p0 = R() * 6.28;
    dot(x0 + gx * w + amp * Math.sin(om * T + p0), y0 + gy * h + amp * Math.cos(om * 1.3 * T + p0), 10, k % 3 ? C.cyan : C.coral); }
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) { box(); PTS.forEach((_, k) => { const m = mov(k, T, 9); dot(m.p[0], m.p[1], 13, heat(Math.hypot(...m.v) / 50)); }); }
  if (i === 1) {   // atoms bouncing off a wall
    ctx.fillStyle = 'rgba(56,225,255,0.25)'; ctx.fillRect(820, 160, 24, 560); ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(820, 160); ctx.lineTo(820, 720); ctx.stroke();
    for (let k = 0; k < 5; k++) {
      const per = 2.2 + k * 0.37, ph = ((T * 1.0 + k * 0.53) % per) / per, y = 220 + k * 115, x = 200 + 600 * (1 - Math.abs(1 - 2 * ph));
      const vx = ph < 0.5 ? 1 : -1; dot(x, y, 22, C.coral); arrow2(x, y, vx * 90, 0, C.ink, 5);
      if (Math.abs(x - 800) < 30) { ctx.globalAlpha = a; arrow2(850, y, 70, 0, C.amber, 7); }
    }
    label('push on the wall', 990, 150, C.amber, 32, 'right');
  }
  if (i === 2) {   // virial formula
    const k1 = easeOut((u - 0.3) / 0.6);
    formula([['P = ', C.ink], ['N k', C.cyan], ['B', C.cyan, 'sub'], ['T / V', C.cyan], [' + ', C.ink], ['⟨Σ r·F⟩ / 3V', C.amber]], 540, 420, 72, k1); ctx.globalAlpha = a;
    const k2 = easeOut((u - 1.6) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; label('ideal gas', 420, 510, C.cyan, 38, 'center'); }
    const k3 = easeOut((u - 2.4) / 0.5); if (k3 > 0) { ctx.globalAlpha = a * k3; label('forces between atoms', 790, 510, C.amber, 38, 'center'); }
  }
  if (i === 3) {   // noisy P trace
    const x0 = 170, x1 = 930, yt = 220, yb = 700, lo = 0, hi = 2.5, p = clamp((u - 0.3) / 3.4), Y = v => yb - (v - lo) / (hi - lo) * (yb - yt);
    axes(x0, yt, x1 + 10, yb, 'time'); label('instantaneous pressure', x0 + 14, yt - 10, C.amber, 34);
    trace(DATA.P, x0 + 6, x1, yb, yt, lo, hi, p, C.amber, 4);
    const mP = mean(DATA.P), k = easeOut((u - 3.0) / 0.5); if (k > 0) { ctx.globalAlpha = a * k; ctx.setLineDash([14, 10]); ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, Y(mP)); ctx.lineTo(x1, Y(mP)); ctx.stroke(); ctx.setLineDash([]); label('average', x1, Y(mP) + 50, C.ink, 34, 'right'); }
  }
  if (i === 4) {   // box breathing
    const s = 1 + 0.18 * Math.sin(T * 1.4), w = 420 * s, x0 = 540 - w / 2, y0 = 440 - w / 2;
    ctx.strokeStyle = C.amber; ctx.lineWidth = 5; ctx.strokeRect(x0, y0, w, w);
    const R = rng(3); for (let k = 0; k < 36; k++) { const gx = (k % 6 + 0.5 + (R() - 0.5) * 0.5) / 6, gy = (Math.floor(k / 6) + 0.5 + (R() - 0.5) * 0.5) / 6; dot(x0 + gx * w, y0 + gy * w, 13, k % 3 ? C.cyan : C.coral); }
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => arrow2(540 + dx * (w / 2 + 30), 440 + dy * (w / 2 + 30), dx * 50 * Math.cos(T * 1.4), dy * 50 * Math.cos(T * 1.4), C.amber, 5));
    label('positions scaled with the box', 540, 760, C.muted, 32, 'center');
  }
  if (i === 5 || i === 6) {   // V traces: two coupling times each
    const x0 = 170, x1 = 930, lo = 150, hi = 225, p = clamp((u - 0.3) / 3.2), c = i === 5 ? C.coral : C.cyan, nm = i === 5 ? 'Berendsen' : 'C-rescale';
    const rows = i === 5 ? [[DATA.vb02, 'τ = 0.2', 200, 420], [DATA.vb1, 'τ = 1', 480, 700]] : [[DATA.vc02, 'τ = 0.2', 200, 420], [DATA.vc1, 'τ = 1', 480, 700]];
    label('volume, ' + nm, 540, 150, c, 38, 'center');
    rows.forEach(([d, tl, yt, yb]) => { axes(x0, yt, x1 + 10, yb); label(tl, x0 + 14, yt + 4, C.muted, 30); trace(d, x0 + 6, x1, yb, yt, lo, hi, p, c, 4);
      if (u > 3.0) { const sd = Math.sqrt(mean(d.map(v => v * v)) - mean(d) ** 2); label('spread ' + sd.toFixed(1), x1, yt + 4, C.ink, 30, 'right'); } });
  }
  if (i === 7) {   // piston with mass
    const yTop = 380 + 110 * Math.sin(T * 1.8) * Math.exp(-u * 0.15), x0 = 300, w = 480, yb = 700;
    ctx.strokeStyle = 'rgba(56,225,255,0.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, 160); ctx.lineTo(x0, yb); ctx.lineTo(x0 + w, yb); ctx.lineTo(x0 + w, 160); ctx.stroke();
    ctx.fillStyle = C.amber; rr(x0 + 6, yTop - 40, w - 12, 36, 8); ctx.fill(); ctx.fillRect(x0 + w / 2 - 50, yTop - 130, 100, 90);
    tag('W', x0 + w / 2, yTop - 70, C.bg || '#060C1A', 50);
    atomsIn(x0 + 10, yTop, w - 20, yb - yTop - 10, T, 30, 11, 6);
    label('box has a mass W', 990, 230, C.amber, 34, 'right'); label('and can oscillate', 990, 280, C.amber, 34, 'right');
  }
  if (i === 8) {   // isotropic / semi / aniso
    const s = Math.sin(T * 1.6), k = [0, 1, 2].map(j => easeBack((u - 0.3 - j * 0.5) / 0.5));
    [[0, 'isotropic', C.cyan], [1, 'semi-isotropic', C.amber], [2, 'fully flexible', C.coral]].forEach(([j, nm, c]) => {
      if (k[j] <= 0) return; ctx.save(); ctx.globalAlpha = a * clamp(k[j]);
      const cx0 = 190 + j * 350, cy0 = 450; let w = 200, h = 200, sh = 0;
      if (j === 0) { w = h = 200 * (1 + 0.15 * s); } else if (j === 1) { w = 200 * (1 + 0.18 * s); h = 200 * (1 - 0.25 * s); } else { w = 200 * (1 + 0.1 * s); h = 200 * (1 - 0.1 * s); sh = 50 * s; }
      ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx0 - w / 2 - sh / 2, cy0 + h / 2); ctx.lineTo(cx0 + w / 2 - sh / 2, cy0 + h / 2); ctx.lineTo(cx0 + w / 2 + sh / 2, cy0 - h / 2); ctx.lineTo(cx0 - w / 2 + sh / 2, cy0 - h / 2); ctx.closePath(); ctx.stroke();
      if (j === 1) { ctx.fillStyle = 'rgba(255,194,75,0.35)'; ctx.fillRect(cx0 - w / 2 + 4, cy0 - 18, w - 8, 36); }
      tag(nm, cx0, cy0 + 190, c, 34); tag(['liquids', 'membranes', 'crystals'][j], cx0, cy0 + 232, C.muted, 28); ctx.restore();
    });
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['Pressure', C.amber], [' and', C.ink]], 'barostats'], { y: 860, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 3.6', C.muted]]], { y: 1040, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Pressure', C.amber], [': atoms', C.ink]], 'pushing on walls'], { y: HY, u }); break;
    case 2: textBlock(['Measured with', [['the ', C.ink], ['virial', C.amber]]], { y: HY, u }); break;
    case 3: textBlock([[['Instantaneous ', C.ink], ['P', C.amber]], [['is very ', C.ink], ['noisy', C.coral]]], { y: HY, u }); break;
    case 4: textBlock([[['A barostat', C.amber], [' lets', C.ink]], 'the box breathe'], { y: HY, u }); break;
    case 5: textBlock([[['Berendsen', C.coral], [': spread depends', C.ink]], [['on ', C.ink], ['τ', C.coral], ['. Wrong.', C.coral]]], { y: HY, u }); break;
    case 6: textBlock([[['C-rescale', C.cyan], [' adds noise:', C.ink]], [['about the ', C.ink], ['same', C.cyan], [' spread', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['Parrinello–Rahman', C.amber], [':', C.ink]], 'a piston with mass'], { y: HY, u }); break;
    case 8: textBlock([[['Choose how', C.ink]], [['the box ', C.ink], ['deforms', C.cyan]]], { y: HY, u }); break;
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

  // sfx (lesson 3.6)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 9; k++) noiseHit(t0 + 6.8 + k * 0.55, { type: 'bandpass', f: 900, q: 3, peak: 0.08, a: 0.003, r: 0.1, out: sfx });
  [12.3, 13.6, 14.4].forEach((s, k) => tone('sine', 520 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, f2: 780 + k * 140, ft: 0.06, out: sfx }));
  noiseHit(t0 + 18.3, { type: 'bandpass', f: 1800, q: 1.2, peak: 0.05, a: 0.5, hold: 2.5, r: 0.6, out: sfx });
  tone('sine', 110, t0 + 24.3, { a: 1.0, hold: 3.5, r: 1.0, peak: 0.08, out: sfx });
  tone('sine', 420, t0 + 30.4, { a: 0.003, r: 0.5, peak: 0.14, f2: 320, ft: 0.3, out: sfx });
  [36.4, 36.9].forEach((s, k) => tone('sine', 520 + k * 220, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, out: sfx }));
  tone('sine', 90, t0 + 42.3, { a: 0.4, hold: 4, r: 1.0, peak: 0.1, f2: 70, ft: 4, out: sfx });
  [48.3, 48.8, 49.3].forEach((s, k) => tone('sine', 520 + k * 130, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, f2: 780 + k * 130, ft: 0.06, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `barostats.${ext}`;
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
