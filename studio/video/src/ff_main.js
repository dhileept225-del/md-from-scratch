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

// ===== Lesson 4.3 video: force fields (2D drawn) =====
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
const DATA = {"dimer": [[0.24, 53.65, -56.67], [0.245, 40.55, -52.49], [0.25, 30.66, -48.71], [0.255, 23.16, -45.29], [0.26, 17.46, -42.19], [0.265, 13.11, -39.37], [0.27, 9.8, -36.79], [0.275, 7.26, -34.44], [0.28, 5.32, -32.29], [0.285, 3.83, -30.31], [0.29, 2.7, -28.49], [0.295, 1.83, -26.82], [0.3, 1.17, -25.28], [0.305, 0.66, -23.85], [0.31, 0.29, -22.53], [0.315, 0.0, -21.31], [0.32, -0.21, -20.17], [0.325, -0.36, -19.11], [0.33, -0.47, -18.13], [0.335, -0.54, -17.22], [0.34, -0.59, -16.36], [0.345, -0.62, -15.56], [0.35, -0.63, -14.82], [0.355, -0.64, -14.12], [0.36, -0.63, -13.46], [0.365, -0.62, -12.84], [0.37, -0.6, -12.27], [0.375, -0.58, -11.72], [0.38, -0.56, -11.21], [0.385, -0.53, -10.73], [0.39, -0.51, -10.27], [0.395, -0.49, -9.85], [0.4, -0.46, -9.44], [0.405, -0.44, -9.06], [0.41, -0.42, -8.69], [0.415, -0.39, -8.35], [0.42, -0.37, -8.03], [0.425, -0.35, -7.72], [0.43, -0.33, -7.43], [0.435, -0.31, -7.15], [0.44, -0.3, -6.88], [0.445, -0.28, -6.63], [0.45, -0.26, -6.39], [0.455, -0.25, -6.17], [0.46, -0.24, -5.95], [0.465, -0.22, -5.74], [0.47, -0.21, -5.54], [0.475, -0.2, -5.36], [0.48, -0.19, -5.18], [0.485, -0.18, -5.01], [0.49, -0.17, -4.84], [0.495, -0.16, -4.68], [0.5, -0.15, -4.53], [0.505, -0.14, -4.39], [0.51, -0.13, -4.25], [0.515, -0.13, -4.12], [0.52, -0.12, -3.99], [0.525, -0.11, -3.87], [0.53, -0.11, -3.76], [0.535, -0.1, -3.64], [0.54, -0.1, -3.54], [0.545, -0.09, -3.43], [0.55, -0.09, -3.33], [0.555, -0.08, -3.24], [0.56, -0.08, -3.15], [0.565, -0.07, -3.06], [0.57, -0.07, -2.97], [0.575, -0.07, -2.89], [0.58, -0.06, -2.81], [0.585, -0.06, -2.74], [0.59, -0.06, -2.66], [0.595, -0.05, -2.59], [0.6, -0.05, -2.53], [0.605, -0.05, -2.46], [0.61, -0.05, -2.4], [0.615, -0.05, -2.34]]};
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







function spring(x1, y1, x2, y2, c, coils = 9, amp = 16, w = 5) {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1);
  const n = coils * 2; for (let k = 1; k < n; k++) { const s = k / n, o = (k % 2 ? 1 : -1) * amp; ctx.lineTo(x1 + dx * s + nx * o, y1 + dy * s + ny * o); }
  ctx.lineTo(x2, y2); ctx.stroke();
}
function mol(cx0, cy0, S, T, wob = 1) {   // a small 4-site chain with springs
  const P = [[-150, 60], [-50, -40], [60, 30], [150, -60]].map(([x, y], k) => [cx0 + S * (x + wob * 6 * Math.sin(T * 4 + k)), cy0 + S * (y + wob * 6 * Math.cos(T * 3.3 + k * 2))]);
  for (let k = 0; k < 3; k++) spring(P[k][0], P[k][1], P[k + 1][0], P[k + 1][1], C.muted, 6, 9 * S, 4 * S);
  [C.amber, C.cyan, C.cyan, C.coral].forEach((c, k) => dot(P[k][0], P[k][1], 30 * S, c)); return P;
}
function waterAt(ox, oy, s, ang, showQ) {
  const th = 104.5 * Math.PI / 180, h1 = [ox + s * Math.cos(ang - th / 2), oy + s * Math.sin(ang - th / 2)], h2 = [ox + s * Math.cos(ang + th / 2), oy + s * Math.sin(ang + th / 2)];
  ctx.strokeStyle = C.muted; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(h1[0], h1[1]); ctx.lineTo(ox, oy); ctx.lineTo(h2[0], h2[1]); ctx.stroke();
  dot(h1[0], h1[1], s * 0.28, C.ink); dot(h2[0], h2[1], s * 0.28, C.ink); dot(ox, oy, s * 0.45, C.coral);
  if (showQ) { tag('−0.834', ox, oy + s * 0.75 + 10, C.coral, 34); tag('+0.417', h1[0] - 10, h1[1] - s * 0.4, C.cyan, 30); tag('+0.417', h2[0] + 10, h2[1] - s * 0.4, C.cyan, 30); }
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) { mol(540, 450, 1.8, T); }
  if (i === 1) {   // energy = sum of terms
    const terms = [['bonds', C.cyan], ['angles', C.cyan], ['dihedrals', C.cyan], ['LJ', C.amber], ['Coulomb', C.coral]];
    tag('U =', 540, 250, C.ink, 70);
    terms.forEach(([t1, c], k) => { const kk = easeBack((u - 0.4 - k * 0.45) / 0.45); if (kk <= 0) return; const x = k < 3 ? 200 + k * 340 : 370 + (k - 3) * 340, y = 400 + Math.floor(k / 3) * 190;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.92)'; rr(x - 140, y - 60, 280, 120, 22); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); tag(t1, x, y + 16, c, 44); if (k !== 2 && k < 4) tag('+', x + 170, y + 16, C.muted, 50); ctx.restore(); });
  }
  if (i === 2) {   // bonded terms
    const k1 = easeBack((u - 0.3) / 0.5), k2 = easeBack((u - 0.9) / 0.5), k3 = easeBack((u - 1.5) / 0.5);
    if (k1 > 0) { ctx.globalAlpha = a * clamp(k1); const r = 90 + 15 * Math.sin(T * 5); spring(130, 450, 130 + r * 1.6, 450, C.muted, 6, 12, 5); dot(130, 450, 30, C.coral); dot(130 + r * 1.6, 450, 24, C.ink); tag('bond', 200, 560, C.cyan, 38); }
    if (k2 > 0) { ctx.globalAlpha = a * clamp(k2); const th = 1.9 + 0.25 * Math.sin(T * 3), cx0 = 540, cy0 = 500; ctx.strokeStyle = C.muted; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(cx0 - 110 * Math.sin(th / 2), cy0 - 110 * Math.cos(th / 2)); ctx.lineTo(cx0, cy0); ctx.lineTo(cx0 + 110 * Math.sin(th / 2), cy0 - 110 * Math.cos(th / 2)); ctx.stroke(); dot(cx0, cy0, 28, C.coral); dot(cx0 - 110 * Math.sin(th / 2), cy0 - 110 * Math.cos(th / 2), 22, C.ink); dot(cx0 + 110 * Math.sin(th / 2), cy0 - 110 * Math.cos(th / 2), 22, C.ink); ctx.strokeStyle = C.amber; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx0, cy0, 50, -Math.PI / 2 - th / 2, -Math.PI / 2 + th / 2); ctx.stroke(); tag('angle', 540, 560 + 0, C.cyan, 38); }
    if (k3 > 0) { ctx.globalAlpha = a * clamp(k3); const ph = T * 1.5, cx0 = 880, cy0 = 440; ctx.strokeStyle = C.muted; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx0, cy0, 40, 0, 7); ctx.stroke(); ctx.strokeStyle = C.amber; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx0, cy0 - 100); ctx.stroke(); ctx.strokeStyle = C.coral; ctx.beginPath(); ctx.moveTo(cx0 + 40 * Math.sin(ph), cy0 - 40 * Math.cos(ph)); ctx.lineTo(cx0 + 100 * Math.sin(ph), cy0 - 100 * Math.cos(ph)); ctx.stroke(); dot(cx0, cy0, 14, C.cyan); tag('dihedral', 880, 560, C.cyan, 38); }
  }
  if (i === 3) {   // non-bonded
    const x0 = 120, x1 = 520, yb = 600, yt = 260, Y = U => 430 - U * 130, X = r => x0 + (r - 0.9) / 1.8 * (x1 - x0), k1 = easeOut((u - 0.3) / 1.0);
    axes(x0, yt, x1, yb); ctx.save(); ctx.beginPath(); ctx.rect(x0, yt, x1 - x0, yb - yt); ctx.clip(); poly(s => { const r = 0.9 + 1.8 * s; return Y(4 * (r ** -12 - r ** -6)); }, x0, x1, k1, C.amber, 5); ctx.restore(); tag('Lennard-Jones', 320, 650, C.amber, 36);
    const k2 = easeOut((u - 1.2) / 0.6); if (k2 > 0) { ctx.globalAlpha = a * k2; const d = 110 + 30 * Math.sin(T * 2); dot(760 - d, 430, 46, C.coral); dot(760 + d, 430, 46, C.cyan); tag('−', 760 - d, 446, '#060C1A', 60); tag('+', 760 + d, 446, '#060C1A', 60); arrow2(760 - d + 60, 430, 40, 0, C.ink, 5); arrow2(760 + d - 60, 430, -40, 0, C.ink, 5); tag('Coulomb', 760, 650, C.coral, 36); }
    if (u > 2.4) label('between all pairs not bonded to each other', 540, 200, C.muted, 30, 'center');
  }
  if (i === 4) {   // atom types
    [['CT', 'sp³ carbon', C.cyan], ['C', 'carbonyl carbon', C.amber], ['CA', 'aromatic carbon', C.coral]].forEach(([t1, t2, c], k) => {
      const kk = easeBack((u - 0.3 - k * 0.45) / 0.45); if (kk <= 0) return; const x = 200 + k * 340, y = 430;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); dot(x, y, 70, c); tag('C', x, y + 22, '#060C1A', 64); tag(t1, x, y + 140, c, 46); tag(t2, x, y + 190, C.muted, 28); ctx.restore(); });
    if (u > 1.8) label('same element, different parameters', 540, 220, C.ink, 34, 'center');
  }
  if (i === 5) waterAt(540, 470, 220, -Math.PI / 2, u > 1.0);
  if (i === 6) {   // water dimer energy curve
    const d = DATA.dimer, x0 = 160, x1 = 930, yt = 200, yb = 700, lo = -70, hi = 60, X = r => x0 + (r - 0.24) / 0.37 * (x1 - x0), Y = U => yb - (U - lo) / (hi - lo) * (yb - yt);
    axes(x0, yt, x1 + 10, yb, 'O–O distance'); ctx.strokeStyle = 'rgba(143,163,199,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); ctx.stroke();
    const p = clamp((u - 0.3) / 2.4), n = Math.max(2, Math.floor(p * d.length));
    ctx.save(); ctx.beginPath(); ctx.rect(x0, yt, x1 - x0, yb - yt); ctx.clip();
    [[1, C.amber], [2, C.coral]].forEach(([k, c]) => { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); d.slice(0, n).forEach((q, j) => { j ? ctx.lineTo(X(q[0]), Y(q[k])) : ctx.moveTo(X(q[0]), Y(q[k])); }); ctx.stroke(); });
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 6; ctx.beginPath(); d.slice(0, n).forEach((q, j) => { j ? ctx.lineTo(X(q[0]), Y(q[1] + q[2])) : ctx.moveTo(X(q[0]), Y(q[1] + q[2])); }); ctx.stroke(); ctx.restore();
    label('LJ', X(0.26) + 30, Y(30), C.amber, 32); label('Coulomb', X(0.255) + 18, Y(-55), C.coral, 32); label('total', X(0.45), Y(-12), C.cyan, 32);
    if (u > 2.8) { dot(X(0.275), Y(-27.2), 12, C.ink); label('−27 kJ/mol at 0.275 nm', X(0.30), Y(-27.2) + 10, C.ink, 32); }
    waterAt(760, 290, 50, 0, false); waterAt(660, 290, 50, Math.PI + 0.3, false);
  }
  if (i === 7) {   // parameterisation cycle
    const items = [['quantum chemistry', C.cyan, -Math.PI / 2], ['fit parameters', C.amber, Math.PI / 6], ['test vs experiment', C.coral, Math.PI * 5 / 6]];
    items.forEach(([t1, c, ang], k) => { const kk = easeBack((u - 0.3 - k * 0.5) / 0.5); if (kk <= 0) return; const x = 540 + 300 * Math.cos(ang), y = 460 + 230 * Math.sin(ang);
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.92)'; rr(x - 170, y - 50, 340, 100, 22); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); tag(t1, x, y + 12, c, 34); ctx.restore(); });
    if (u > 1.8) { ctx.strokeStyle = C.muted; ctx.lineWidth = 4; const r0 = (u - 1.8) * 1.5; ctx.beginPath(); ctx.arc(540, 460, 110, r0, r0 + 4.5); ctx.stroke(); arrow2(540 + 110 * Math.cos(r0 + 4.5), 460 + 110 * Math.sin(r0 + 4.5), -30 * Math.sin(r0 + 4.5), 30 * Math.cos(r0 + 4.5), C.muted, 4); }
  }
  if (i === 8) {   // families
    [['AMBER', 'GAFF', C.cyan], ['CHARMM', 'CGenFF', C.amber], ['OPLS-AA', '', C.coral], ['GROMOS', '', C.ink]].forEach(([t1, t2, c], k) => {
      const kk = easeBack((u - 0.3 - k * 0.3) / 0.45); if (kk <= 0) return; const x = 150 + k * 260, y = 380;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.92)'; rr(x - 115, y - 70, 230, 140, 22); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke(); tag(t1, x, y + (t2 ? 0 : 14), c, 38); if (t2) tag(t2, x, y + 44, C.muted, 28); ctx.restore(); });
    if (u > 2.0) { label('beyond fixed charges:', 540, 590, C.muted, 32, 'center'); label('polarizable (Drude, AMOEBA) · machine-learned (MACE, NequIP)', 540, 640, C.ink, 30, 'center'); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['What is a', C.ink]], [['force field', C.amber], ['?', C.ink]]], { y: 860, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 4.3', C.muted]]], { y: 1040, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Energy', C.ink], [' = a sum of', C.ink]], [['simple terms', C.amber]]], { y: HY, u }); break;
    case 2: textBlock([[['Bonded', C.cyan], [': bonds, angles,', C.ink]], 'dihedrals'], { y: HY, u }); break;
    case 3: textBlock([[['Non-bonded', C.amber], [': Lennard-', C.ink]], [['Jones and ', C.ink], ['charges', C.coral]]], { y: HY, u }); break;
    case 4: textBlock([[['Atom types', C.cyan], [': chemistry', C.ink]], 'sets the parameters'], { y: HY, u }); break;
    case 5: textBlock([[['Partial charges', C.coral], [' from', C.ink]], 'quantum chemistry'], { y: HY, u }); break;
    case 6: textBlock([[['Water dimer: ', C.ink], ['LJ', C.amber]], [['plus ', C.ink], ['Coulomb', C.coral]]], { y: HY, u }); break;
    case 7: textBlock([[['Fitted', C.amber], [' to quantum data', C.ink]], 'and experiments'], { y: HY, u }); break;
    case 8: textBlock([[['Never ', C.ink], ['mix', C.coral], [' force field', C.ink]], 'families'], { y: HY, u }); break;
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

  // sfx (lesson 4.3)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  [6.4, 6.85, 7.3, 7.75, 8.2].forEach((s, k) => tone('sine', 440 + k * 90, t0 + s, { a: 0.003, r: 0.25, peak: 0.13, out: sfx }));
  [12.3, 12.9, 13.5].forEach((s, k) => tone('sine', 520 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.14, out: sfx }));
  tone('sine', 360, t0 + 19.2, { a: 0.003, r: 0.4, peak: 0.13, out: sfx });
  [24.3, 24.75, 25.2].forEach((s, k) => tone('sine', 600 + k * 100, t0 + s, { a: 0.003, r: 0.25, peak: 0.13, out: sfx }));
  tone('sine', 700, t0 + 31.0, { a: 0.003, r: 0.4, peak: 0.13, out: sfx });
  tone('sine', 300, t0 + 38.8, { a: 0.003, r: 0.6, peak: 0.13, f2: 220, ft: 0.4, out: sfx });
  [42.3, 42.8, 43.3].forEach((s, k) => tone('sine', 520 + k * 130, t0 + s, { a: 0.003, r: 0.3, peak: 0.14, out: sfx }));
  [48.3, 48.6, 48.9, 49.2].forEach((s, k) => tone('sine', 500 + k * 120, t0 + s, { a: 0.003, r: 0.25, peak: 0.13, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `force-fields.${ext}`;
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
