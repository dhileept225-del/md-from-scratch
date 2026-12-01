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

// ===== Lesson 4.4 video: constraints (2D drawn) =====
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
const DATA = {"conv": [[1, 0.083], [2, 0.055], [3, 0.037], [5, 0.016], [10, 0.0018], [20, 2.2e-05], [30, 2.7e-07], [40, 3.2e-09], [48, 9.4e-11]], "dE": [[0.5, 0.026, 0.0007], [1, 0.1, 0.003], [2, 0.514, 0.0119], [3, 2.737, 0.0269]]};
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
function rod(x1, y1, x2, y2, c = C.ink, w = 10) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function rigidWater(ox, oy, s, ang, rods = true) {
  const th = 109.47 * Math.PI / 180, h1 = [ox + s * Math.cos(ang - th / 2), oy + s * Math.sin(ang - th / 2)], h2 = [ox + s * Math.cos(ang + th / 2), oy + s * Math.sin(ang + th / 2)];
  if (rods) { rod(ox, oy, h1[0], h1[1], C.muted, 9); rod(ox, oy, h2[0], h2[1], C.muted, 9); ctx.setLineDash([10, 8]); rod(h1[0], h1[1], h2[0], h2[1], C.amber, 4); ctx.setLineDash([]); }
  dot(h1[0], h1[1], s * 0.24, C.ink); dot(h2[0], h2[1], s * 0.24, C.ink); dot(ox, oy, s * 0.38, C.coral); return [h1, h2];
}
const TR = {"flex_1":[0.0,0.06,0.005,0.052,0.012,0.032,0.048,0.007,0.034,0.042,0.012,0.035,0.051,0.012,0.041,0.032,0.002,0.065,0.006,0.025,0.048,0.011,0.042,0.016,0.005,0.049,0.03,0.012,0.044,0.034,0.012,0.046,0.024,0.033,0.025,0.028,0.042,0.044,0.007,0.044,0.029,0.033,0.017,0.047,0.027,0.024,0.036,0.031,0.046,0.026,0.016,0.054,0.02,0.028,0.035,0.037,0.022,0.033,0.032,0.036,0.044,0.012,0.035,0.049,-0.002,0.054,0.018,0.031,0.032,0.014,0.057,0.001,0.012,0.026,0.048,0.008,0.037,0.032,0.019,0.047,-0.003,0.061,0.016,0.01,0.022,0.051,0.006,0.05,0.008,0.042,0.034,0.008,0.047,0.03,0.013,0.042,0.049,0.021,0.035,0.027,0.021,0.059,-0.002,0.047,0.039,0.016,0.039,0.031,0.033,0.038,0.022,0.034,0.041,0.029,0.016,0.056,0.02,0.025,0.039,0.036,0.04,0.027,0.023,0.042,0.03,0.02,0.031,0.049,0.004,0.042,0.039,0.01,0.039,0.02,0.023,0.051,0.006,0.033,0.041,0.016,0.026,0.041,0.011,0.046,0.04,0.003,0.053,0.022,0.009,0.058,0.004,0.038,0.026,0.019,0.052,-0.007,0.012,0.042,0.031,0.018,0.032,0.041,0.012,0.045,0.013,0.055,0.008,0.032,0.036,0.048,0.01,0.037,0.035,0.031,0.027,0.028,0.046,0.019,0.027,0.047,0.057,0.024,0.017,0.052,0.02,0.04,0.017,0.048,0.03,0.02,0.042,0.036,0.044,0.006,0.047,0.028,0.028,0.033,0.017,0.053,0.007,0.032,0.045,0.013,0.012,0.041,0.019,0.037,0.026,0.02,0.04,0.032,0.007,0.053,0.02,0.017,0.048,0.012,0.037,0.039,0.004,0.052,0.023,0.022,0.031,0.04,0.012,0.04,0.026,0.033,0.038,0.02,0.025,0.053,0.01,0.031,0.048,0.015,0.044,0.018],"flex_2":[0.0,-0.133,-0.003,-0.04,-0.113,-0.018,-0.055,-0.052,-0.089,-0.039,-0.004,-0.166,0.022,-0.139,-0.007,-0.033,-0.173,0.089,-0.201,0.057,-0.189,0.05,-0.103,-0.128,-0.103,-0.0,-0.114,0.012,-0.187,0.091,-0.184,0.001,-0.095,-0.021,-0.082,-0.097,-0.002,-0.05,-0.099,0.001,-0.164,0.13,-0.273,0.115,-0.179,0.063,-0.183,0.02,-0.037,-0.001,-0.117,-0.027,-0.066,0.019,-0.16,0.022,-0.062,-0.037,-0.117,0.036,0.06,-0.079,-0.053,-0.078,0.013,-0.063,-0.089,-0.002,-0.02,-0.099,-0.039,-0.002,0.089,-0.134,0.001,-0.133,0.1,-0.173,0.002,-0.041,-0.013,-0.106,-0.051,0.026,-0.013,-0.047,-0.098,-0.03,0.01,-0.153,0.025,-0.109,0.048,-0.203,0.078,-0.113,-0.071,-0.08,-0.031,-0.102,0.052,-0.214,0.082,-0.137,-0.01,-0.101,-0.031,-0.019,-0.189,0.023,-0.123,0.002,-0.078,-0.123,0.03,-0.128,-0.035,-0.076,-0.044,-0.04,-0.19,-0.01,-0.06,-0.071,-0.046,-0.112,0.029,-0.134,-0.048,-0.019,-0.097,-0.021,-0.181,-0.004,-0.027,-0.112,-0.012,-0.108,0.048,-0.171,0.001,-0.033,-0.103,-0.014,-0.058,-0.062,0.017,-0.126,-0.029,-0.022,-0.049,-0.1,-0.008,-0.027,-0.073,-0.079,-0.099,0.005,-0.022,-0.147,0.043,-0.098,0.029,-0.184,0.119,-0.145,0.002,-0.111,-0.003,-0.019,-0.053,-0.085,-0.029,0.011,-0.123,-0.034,-0.007,-0.078,-0.057,-0.082,-0.05,0.009,-0.119,-0.032,-0.07,0.022,-0.169,0.035,-0.097,-0.03,-0.096,-0.029,-0.031,-0.011,-0.166,0.053,-0.156,0.065,-0.219,0.09,-0.136,-0.05,-0.047,-0.076,0.049,-0.111,-0.097,0.022,-0.16,0.062,-0.239,0.149,-0.25,0.062,-0.136,-0.008,-0.016,-0.066,-0.139,0.081,-0.201,0.04,-0.141,0.039,-0.135,-0.051,0.017,-0.146,0.067,-0.198,0.043,-0.067,-0.077,-0.058,-0.03,-0.022,-0.125,-0.002,-0.034,-0.102],"flex_3":[0.0,-0.879,-0.396,-0.149,-0.695,-0.581,-0.774,-0.591,-0.291,-0.76,-0.039,0.081,-0.121,-0.808,-0.07,-0.442,-0.242,-0.137,-0.323,0.166,-0.133,-0.705,-0.944,-0.465,-0.894,-0.646,-0.635,-0.2,-0.276,-0.735,-1.291,-1.036,-0.811,-0.954,-0.487,-0.463,-0.222,-0.572,-0.756,-0.848,-0.257,-1.174,-0.743,-0.11,-0.129,-0.571,-0.846,-0.815,-0.616,-1.212,-0.95,-0.257,-0.106,-0.407,-0.214,-0.409,-0.462,-0.407,-0.623,-0.165,0.367,-0.119,-0.65,-0.062,-0.393,-0.522,-0.409,-0.427,-0.233,-0.149,-0.862,-1.108,-0.525,-0.977,-1.023,-0.634,-0.263,-0.344,-0.653,-1.105,-0.908,-0.856,-0.928,-0.683,-0.06,-0.591,-0.433,-0.67,-0.724,-0.933,-1.346,-0.78,-0.256,0.042,-0.722,-0.484,-0.671,-0.577,-0.9,-0.846,-0.149,0.101,-0.285,-0.05,-0.005,-0.434,-0.348,-0.654,-0.224,0.095,-0.023,-0.664,-0.08,-0.431,-0.975,-0.683,-0.726,-0.327,-0.51,-0.827,-1.285,-0.362,-0.952,-1.134,-0.73,-0.614,-0.324,-0.507,-0.687,-0.266,-0.807,-1.106,-0.563,-0.032,-0.906,-0.546,-0.546,-0.543,-0.821,-1.081,-1.024,-0.205,-0.009,-0.457,-0.144,-0.356,-0.567,-0.657,-0.49,-0.236,0.225,-0.191,0.105,0.083,-0.319,-0.711,-0.697,-0.51,-0.244,-0.219,-0.862,-0.038,-0.636,-1.026,-1.187,-0.667,-0.674,-0.528,-0.689,-0.067,-0.169,-0.97,-0.998,-0.653,-0.738,-0.63,-0.338,-0.463,-0.451,-0.707,-1.094,-0.684,-0.04,-0.947,-0.579,-0.215,-0.598,-0.431,-0.867,-0.741,-0.292,-0.017,-0.307,-0.002,0.031,-0.583,-0.195,-0.571,-0.25,-0.053,-0.113,-0.083,-0.049,-0.485,-0.92,-0.545,-0.858,-0.606,-0.589,-0.439,-0.191,-0.497,-1.191,-1.195,-0.668,-0.834,-0.502,-0.541,-0.205,-0.319,-0.577,-0.964,-0.495,-1.028,-0.797,-0.268,-0.182,-0.38,-0.715,-0.856,-0.819,-0.096,-0.953,-0.434,-0.193,-0.265,-0.022,-0.386,-0.581,-0.415]};
// ===== Lesson 4.4 part 2: SHAKE for 2 fs, HMR + SHAKE for 4 fs =====
// Every number below comes from /tmp/hmr/sim.py (64 methanol molecules, GAFF-like bonds and angles,
// NVE velocity Verlet + RATTLE, 300 K, 20 ps) and /tmp/hmr/modes.py (normal modes).
const RMS = { flex: [0.11, 0.589, 3.032, null, null, null], shake: [0.026, 0.112, 0.28, 0.588, null, null], hmr: [0.016, 0.067, 0.151, 0.297, 0.627, null] };   // dt = 1..6 fs, kJ/mol, null = blew up

// methanol in 2D: C, O, HO, three H on C. rigid: 0 springs .. 1 rods (X-H only). slow: bend frequency factor. mass: 0 normal .. 1 HMR
function methanol(cx, cy, s, T, { rigid = 0, slow = 1, mass = 0, fast = 1, labels = false } = {}) {
    const str = rigid >= 1 ? 0 : 0.13 * fast * (1 - rigid), bend = 0.16;
  const Cb = [cx - 0.72 * s, cy];
  const hs = [[Math.PI, 0.0], [Math.PI * 0.62, 1.7], [Math.PI * 1.38, 3.1]].map(([a, p], k) => {
    const L = 1.09 * s * (1 + str * Math.sin(T * 9.3 + p)), aa = a + bend * Math.sin(T * 3.1 * slow + p + k);
    return [Cb[0] + L * Math.cos(aa), Cb[1] + L * Math.sin(aa)];
  });
  const LO = 0.97 * s * (1 + str * Math.sin(T * 9.0 + 0.6)), aO = -Math.PI * 0.34 + bend * Math.sin(T * 2.8 * slow + 2.2);
  const HO0 = [cx + 0.72 * s + LO * Math.cos(aO), cy + LO * Math.sin(aO)];
  const co = 1 + 0.035 * Math.sin(T * 4.0);
  const C2 = [cx - 0.72 * s * co, cy], O2 = [cx + 0.72 * s * co, cy];
  spring(C2[0], C2[1], O2[0], O2[1], '#8FA3C7', 7, 12, 5);
  const xh = (a, b) => {
    if (rigid < 1) { ctx.save(); ctx.globalAlpha *= 1 - rigid; spring(a[0], a[1], b[0], b[1], '#8FA3C7', 6, 11, 5); ctx.restore(); }
    if (rigid > 0) { ctx.save(); ctx.globalAlpha *= rigid; rod(a[0], a[1], b[0], b[1], '#FFC24B', 10); ctx.restore(); }
  };
  const HO = HO0; hs.forEach(h => xh(C2, h)); xh(O2, HO);
  const rH = s * (0.2 + 0.09 * mass), rC = s * (0.36 - 0.08 * mass), rO = s * (0.38 - 0.02 * mass);
  [...hs, HO].forEach(h => dot(h[0], h[1], rH, '#F2F5FA'));
  dot(C2[0], C2[1], rC, '#5C6B85'); dot(O2[0], O2[1], rO, '#FF6B6B');
  if (labels) {
    const f = v => v.toFixed(2), mC = lerp(12.011, 5.963, mass), mO = lerp(15.999, 13.983, mass), mHh = lerp(1.008, 3.024, mass);
    label(f(mC), C2[0], C2[1] + 12, '#F2F5FA', 30, 'center'); label(f(mO), O2[0], O2[1] + 12, '#06101F', 30, 'center');
    [...hs, HO].forEach(h => label(f(mHh), h[0], h[1] + 9, '#06101F', mass > 0.5 ? 24 : 18, 'center'));
  }
  return { C: C2, O: O2, hs, HO };
}

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) methanol(540, 450, 170, T);
  if (i === 1) {   // fastest motion
    methanol(540, 470, 170, T, { fast: 1.3 });
    const k = easeOut((u - 0.8) / 0.6);
    if (k > 0) { ctx.globalAlpha = a * k; label('C–H and O–H stretch: 11 fs', 540, 210, C.coral, 44, 'center'); }
    const k2 = easeOut((u - 2.4) / 0.6);
    if (k2 > 0) { ctx.globalAlpha = a * k2; formula([['Δt ≈ period / 10 = ', C.ink], ['1 fs', C.cyan]], 540, 720, 54); }
  }
  if (i === 2) {   // flexible energy traces
    const x0 = 170, x1 = 930, yt = 300, yb = 690, lo = -1.4, hi = 0.45, Y = v => yb - (v - lo) / (hi - lo) * (yb - yt);
    axes(x0, yt, x1, yb, 'time, 1 ps'); label('energy error, kJ/mol', x0 + 14, yt - 14, C.muted, 30);
    ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); ctx.stroke(); ctx.setLineDash([]);
    [['flex_1', '1 fs', C.cyan], ['flex_2', '2 fs', C.amber], ['flex_3', '3 fs', C.coral]].forEach(([key, nm, c], k) => {
      const p = clamp((u - 0.3 - k * 0.9) / 1.3); if (p <= 0) return;
      trace(TR[key].slice(0, 120), x0 + 8, x1, yb, yt, lo, hi, p, c, k === 2 ? 3 : 4);
      label(`${nm}: rms ${RMS.flex[k] < 1 ? RMS.flex[k].toFixed(2) : RMS.flex[k].toFixed(1)}`, x0 + 20 + k * 260, 200, c, 34);
    });
    const kb = easeOut((u - 3.6) / 0.5); if (kb > 0) { ctx.globalAlpha = a * kb; label('4 fs: blows up in 12 fs', x1, 250, C.coral, 32, 'right'); }
  }
  if (i === 3) {   // SHAKE freezes X-H
    const k = ease((u - 1.0) / 1.2);
    methanol(540, 470, 170, T, { rigid: k, fast: 1.3 });
    if (k > 0.6) { ctx.globalAlpha = a * clamp((k - 0.6) / 0.4); label('X–H lengths fixed', 540, 230, C.amber, 42, 'center'); }
    const k2 = easeOut((u - 2.9) / 0.6); if (k2 > 0) { ctx.globalAlpha = a * k2; label('fastest left: H–C–H bend, 22 fs', 540, 720, C.cyan, 40, 'center'); }
  }
  if (i === 4) {   // equal accuracy
    const bars = [['flexible', '1 fs', 0.11, C.coral], ['SHAKE', '2 fs', 0.112, C.cyan]], yb = 640, H = 260;
    label('rms energy error, kJ/mol', 540, 270, C.muted, 32, 'center');
    bars.forEach(([t1, t2, v, c], k) => { const kk = easeOut((u - 0.4 - k * 0.6) / 0.7); if (kk <= 0) return; const x = 300 + k * 300, h = H * kk;
      ctx.fillStyle = c; rr(x, yb - h, 180, h, 14); ctx.fill(); tag(v.toFixed(2), x + 90, yb - h - 18, C.ink, 46);
      tag(t1, x + 90, yb + 50, c, 38); tag(t2 + ' steps', x + 90, yb + 96, C.ink, 32); });
    const k2 = easeOut((u - 2.6) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; label('same accuracy, half the steps', 540, 200, C.amber, 42, 'center'); }
  }
  if (i === 5) {   // mass moves to H
    const k = ease((u - 1.0) / 2.0);
    methanol(540, 440, 175, T, { rigid: 1, mass: k, labels: true });
    label('mass (amu)', 540, 200, C.muted, 32, 'center');
    const k2 = easeOut((u - 3.2) / 0.6); if (k2 > 0) { ctx.globalAlpha = a * k2; label('total: 32.04 → 32.04', 540, 700, C.amber, 44, 'center'); }
  }
  if (i === 6) {   // heavier H, slower bend
    formula([['ω = √(k / ', C.ink], ['m', C.amber], [')', C.ink]], 540, 250, 62, easeOut((u - 0.2) / 0.5)); ctx.globalAlpha = a;
    [[330, 1, '1 amu', 22], [750, Math.sqrt(3), '3 amu', 35]].forEach(([x, f, t1, P], k) => {
      const kk = easeOut((u - 0.6 - k * 0.4) / 0.6); if (kk <= 0) return; ctx.globalAlpha = a * kk;
      const y = 470 + 90 * Math.sin(T * 5.2 / f);
      spring(x, 320, x, y - 36 - k * 14, '#8FA3C7', 8, 18, 5); rod(x - 70, 320, x + 70, 320, C.muted, 6);
      dot(x, y, 36 + k * 14, '#F2F5FA'); tag(t1, x, y + 12, '#06101F', 26); tag(`H bends: ${P} fs`, x, 690, k ? C.cyan : C.coral, 38);
    });
    ctx.globalAlpha = a;
  }
  if (i === 7) {   // bar chart
    const x0 = 150, x1 = 950, yb = 640, yt = 320, Y = v => yb - (Math.log10(v) + 2) / 3 * (yb - yt), gw = (x1 - x0) / 6;
    axes(x0, yt - 20, x1, yb); label('time step, fs', (x0 + x1) / 2, yb + 82, C.muted, 30, 'center'); label('rms energy error, kJ/mol (log)', x0 + 14, 228, C.muted, 30);
    [0.01, 0.1, 1].forEach(v => label(String(v), x0 - 10, Y(v) + 10, C.muted, 24, 'right'));
    const S = [['flex', C.coral], ['shake', C.cyan], ['hmr', C.amber]];
    for (let d = 0; d < 6; d++) {
      const kk = easeOut((u - 0.3 - d * 0.25) / 0.5); if (kk <= 0) continue;
      tag(String(d + 1), x0 + gw * (d + 0.5), yb + 36, C.ink, 28);
      S.forEach(([key, c], s) => { const v = RMS[key][d], x = x0 + gw * d + 20 + s * 38;
        if (v == null) { ctx.globalAlpha = a * kk; tag('×', x + 15, yb - 14, c, 44); ctx.globalAlpha = a; return; }
        const h = (yb - Y(v)) * kk; ctx.fillStyle = c; rr(x, yb - h, 30, h, 6); ctx.fill(); });
    }
    [['flexible', C.coral], ['SHAKE', C.cyan], ['SHAKE + HMR', C.amber]].forEach(([t1, c], s) => label(t1, x0 + 30 + s * 230, 175, c, 34));
    const k2 = easeOut((u - 2.6) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; const x = x0 + gw * 3.5; ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); rr(x - gw / 2 + 6, yt - 10, gw - 12, yb - yt + 16, 12); ctx.stroke(); ctx.setLineDash([]); label('4 fs: 0.59 → 0.30', x + 40, yt - 28, C.ink, 32, 'center'); }
  }
  if (i === 8) {   // what changes
    [['✓', 'total mass unchanged', C.cyan], ['✓', 'structure, free energies unchanged', C.cyan], ['~', 'dynamics change a little', C.amber], ['•', 'solute only: water keeps its masses', C.muted], ['!', 'check energy: CH₃ carbon is now 6 amu', C.coral]].forEach(([s, t1, c], k) => {
      const kk = easeOut((u - 0.3 - k * 0.45) / 0.5); if (kk <= 0) return; ctx.globalAlpha = a * kk;
      tag(s, 150, 250 + k * 92, c, 52); label(t1, 200, 250 + k * 92, C.ink, 40);
    });
    ctx.globalAlpha = a;
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['SHAKE', C.cyan], [' for 2 fs', C.ink]], [['HMR', C.amber], [' for 4 fs', C.ink]]], { y: 830, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 4.4 · part 2', C.muted]]], { y: 1040, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['The fastest motion', C.coral]], 'sets the time step'], { y: HY, u }); break;
    case 2: textBlock([[['Flexible bonds:', C.ink]], [['errors grow fast', C.coral]]], { y: HY, u }); break;
    case 3: textBlock([[['SHAKE', C.cyan], [' freezes', C.ink]], [['the X–H bonds', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['2 fs', C.cyan], [' with SHAKE', C.ink]], [['= 1 fs without', C.ink]]], { y: HY, u }); break;
    case 5: textBlock([[['HMR', C.amber], [': move mass', C.ink]], 'onto the hydrogens'], { y: HY, u }); break;
    case 6: textBlock([[['Heavier H', C.amber], [',', C.ink]], [['slower bends', C.cyan]]], { y: HY, u }); break;
    case 7: textBlock([[['HMR + SHAKE', C.amber], [':', C.ink]], [['4 fs', C.cyan], [' time steps', C.ink]]], { y: HY, u }); break;
    case 8: textBlock([[['Same averages,', C.ink]], [['check the dynamics', C.amber]]], { y: HY, u }); break;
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

  // sfx (lesson 4.4 part 2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sine', 640, t0 + 6.8, { a: 0.003, r: 0.3, peak: 0.13, out: sfx }); tone('sine', 520, t0 + 8.4, { a: 0.003, r: 0.3, peak: 0.12, out: sfx });
  [12.3, 13.2, 14.1].forEach((s, k) => tone('sine', 480 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.12, out: sfx }));
  tone('square', 160, t0 + 15.7, { a: 0.003, r: 0.35, peak: 0.05, lp: 900, out: sfx });
  tone('sine', 380, t0 + 19.2, { a: 0.01, r: 0.7, peak: 0.13, f2: 760, ft: 1.0, out: sfx }); tone('sine', 560, t0 + 21.0, { a: 0.003, r: 0.3, peak: 0.12, out: sfx });
  [24.4, 25.0].forEach((s, k) => tone('sine', 520 + k * 130, t0 + s, { a: 0.003, r: 0.3, peak: 0.13, out: sfx })); tone('sine', 880, t0 + 26.6, { a: 0.003, r: 0.5, peak: 0.1, out: sfx });
  tone('sine', 300, t0 + 31.0, { a: 0.05, r: 1.6, peak: 0.12, f2: 600, ft: 2.0, out: sfx }); tone('sine', 700, t0 + 33.3, { a: 0.003, r: 0.4, peak: 0.12, out: sfx });
  [36.7, 37.1].forEach((s, k) => tone('sine', 600 - k * 180, t0 + s, { a: 0.003, r: 0.3, peak: 0.12, out: sfx }));
  for (let k = 0; k < 6; k++) tone('sine', 420 + 70 * k, t0 + 42.3 + k * 0.25, { a: 0.003, r: 0.15, peak: 0.1, out: sfx });
  tone('sine', 900, t0 + 44.7, { a: 0.003, r: 0.5, peak: 0.11, out: sfx });
  for (let k = 0; k < 5; k++) tone('sine', 520 + 60 * k, t0 + 48.3 + k * 0.45, { a: 0.003, r: 0.25, peak: 0.11, out: sfx });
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
    dl.href = URL.createObjectURL(blob); dl.download = `shake-hmr.${ext}`;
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
