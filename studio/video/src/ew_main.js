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

// ===== Lesson 5.2 video: Ewald summation (2D drawn) =====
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
const DATA = {"split": [[1.0, -2.48502, 0.00828, -4.51352], [1.5, -0.72607, 0.50608, -6.77028], [2.0, -0.11013, 2.14691, -9.02703], [3.0, -0.00053, 6.55082, -13.54055]], "kconv": [[2, -19.8678], [4, -14.7221], [6, -14.3597], [8, -14.3509], [10, -14.3508]]};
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











function ion(x, y, r, pos) { dot(x, y, r, pos ? C.coral : C.cyan); tag(pos ? '+' : '−', x, y + r * 0.38, '#060C1A', r * 1.1); }
const ERFC = z => { const t = 1 / (1 + 0.3275911 * z); return t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z); };
function gaussBump(cx0, yb, w, h, c, sign = 1) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx0 - 3 * w, yb); for (let s = -3; s <= 3.001; s += 0.1) ctx.lineTo(cx0 + s * w, yb - sign * h * Math.exp(-s * s / 2)); ctx.lineTo(cx0 + 3 * w, yb); ctx.closePath(); ctx.fill(); }
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) { for (let k = 0; k < 12; k++) { const R = rng(k + 3), x = 200 + R() * 680, y = 180 + R() * 520, pos = k % 2 === 0; const g = ctx.createRadialGradient(x, y, 0, x, y, 70); g.addColorStop(0, pos ? 'rgba(56,225,255,0.35)' : 'rgba(255,107,107,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 70, 0, 7); ctx.fill(); ion(x + 4 * Math.sin(T * 2 + k), y + 4 * Math.cos(T * 2.3 + k), 20, pos); } }
  if (i === 1) {   // 1/r = erfc + erf
    const x0 = 160, x1 = 930, yt = 210, yb = 690, X = r => x0 + r / 4 * (x1 - x0), Y = U => yb - U / 2.4 * (yb - yt), p = clamp((u - 0.3) / 1.6), al = 1.0;
    axes(x0, yt, x1 + 10, yb, 'r'); ctx.save(); ctx.beginPath(); ctx.rect(x0, yt, x1 - x0, yb - yt); ctx.clip();
    const r0 = 0.25, sx = x0 + (x1 - x0) * r0 / 4;
    poly(s => Y(1 / (r0 + 3.75 * s)), sx, x1, p, C.ink, 4);
    const k2 = clamp((u - 1.4) / 1.4); if (k2 > 0) { poly(s => { const r = r0 + 3.75 * s; return Y(ERFC(al * r) / r); }, sx, x1, k2, C.cyan, 6); poly(s => { const r = r0 + 3.75 * s; return Y((1 - ERFC(al * r)) / r); }, sx, x1, k2, C.amber, 6); }
    ctx.restore();
    label('1/r', X(0.55), Y(1.9), C.ink, 36); if (u > 2.4) { label('erfc(αr)/r: short range', X(1.1), Y(0.35), C.cyan, 32); label('erf(αr)/r: smooth, long range', X(1.5), Y(0.75), C.amber, 32); }
  }
  if (i === 2) {   // screening picture
    const yb = 520, k1 = easeOut((u - 0.6) / 0.6), k2 = easeOut((u - 2.2) / 0.6);
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(100, yb); ctx.lineTo(980, yb); ctx.stroke();
    [[260, true], [540, false], [820, true]].forEach(([x, pos]) => {
      ctx.strokeStyle = pos ? C.coral : C.cyan; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x, yb); ctx.lineTo(x, yb - (pos ? 220 : -220)); ctx.stroke();
      if (k1 > 0) { ctx.globalAlpha = a * k1; gaussBump(x, yb, 32, 120, pos ? 'rgba(56,225,255,0.55)' : 'rgba(255,107,107,0.55)', pos ? -1 : 1); ctx.globalAlpha = a; }
      if (k2 > 0) { ctx.globalAlpha = a * k2 * 0.8; gaussBump(x, yb - 300, 32, 90, pos ? 'rgba(255,194,75,0.7)' : 'rgba(255,194,75,0.7)', pos ? 1 : -1); ctx.globalAlpha = a; }
    });
    if (k1 > 0) { ctx.globalAlpha = a * k1; label('point charge + opposite Gaussian = screened', 540, 790, C.cyan, 32, 'center'); }
    if (k2 > 0) { ctx.globalAlpha = a * k2; label('add the Gaussians back: smooth charge', 540, 140, C.amber, 32, 'center'); }
  }
  if (i === 3) {   // real space
    const R = rng(21); const P = Array.from({ length: 34 }, (_, k) => [180 + R() * 720, 170 + R() * 560, k % 2]);
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.arc(540, 450, 190, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    P.forEach(([x, y, s]) => { const inside = Math.hypot(x - 540, y - 450) < 190; ctx.globalAlpha = a * (inside ? 1 : 0.25); if (inside && u > 1.0) { ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(540, 450); ctx.lineTo(x, y); ctx.stroke(); } ion(x, y, 16, s === 0); });
    ctx.globalAlpha = a; ion(540, 450, 24, true); label('cutoff ~ 1 nm, with neighbour lists', 540, 790, C.cyan, 32, 'center');
  }
  if (i === 4) {   // Fourier waves
    const x0 = 120, x1 = 960, yc = 450, n = clamp(Math.floor((u - 0.2) / 0.8) + 1, 1, 5);
    const tgt = s => 0.9 * Math.exp(-((s - 0.3) ** 2) / 0.012) - 0.9 * Math.exp(-((s - 0.62) ** 2) / 0.012) + 0.6 * Math.exp(-((s - 0.82) ** 2) / 0.012);
    const coef = []; for (let m = 1; m <= 8; m++) { let A = 0, B = 0; for (let k = 0; k < 400; k++) { const s = k / 400; A += tgt(s) * Math.cos(2 * Math.PI * m * s); B += tgt(s) * Math.sin(2 * Math.PI * m * s); } coef.push([2 * A / 400, 2 * B / 400]); }
    ctx.setLineDash([10, 8]); poly(s => yc - 220 * tgt(s), x0, x1, 1, C.muted, 3); ctx.setLineDash([]);
    poly(s => { let v = 0; for (let m = 0; m < n * 1.6; m++) v += coef[m][0] * Math.cos(2 * Math.PI * (m + 1) * s) + coef[m][1] * Math.sin(2 * Math.PI * (m + 1) * s); return yc - 220 * v; }, x0, x1, 1, C.amber, 6);
    label(`${Math.round(n * 1.6)} waves`, 940, 210, C.amber, 38, 'right'); label('smooth Gaussian charge', 140, 210, C.muted, 30);
  }
  if (i === 5) {   // self energy
    ion(540, 470, 40, true); const g = ctx.createRadialGradient(540, 470, 0, 540, 470, 180); g.addColorStop(0, 'rgba(255,194,75,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(540, 470, 180, 0, 7); ctx.fill(); ion(540, 470, 40, true);
    const k = easeOut((u - 1.0) / 0.6); if (k > 0) { ctx.globalAlpha = a * k; ctx.strokeStyle = C.coral; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(380, 310); ctx.lineTo(700, 630); ctx.stroke(); formula([['E', C.ink], ['self', C.ink, 'sub'], [' = −(α/√π) Σ q', C.ink], ['i', C.ink, 'sub'], ['2', C.ink, 'sup']], 540, 180, 50); }
    label('a charge must not feel its own Gaussian', 540, 760, C.muted, 32, 'center');
  }
  if (i === 6) {   // alpha independence
    const d = DATA.split, x0 = 150, y0 = 420, sc = 16;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 20, y0); ctx.lineTo(950, y0); ctx.stroke();
    d.forEach(([al, er, ek, es], k) => { const kk = easeOut((u - 0.4 - k * 0.4) / 0.6); if (kk <= 0) return; const x = x0 + k * 205;
      ctx.globalAlpha = a * kk; ctx.fillStyle = C.cyan; ctx.fillRect(x, y0, 50, -er * sc); ctx.fillStyle = C.amber; ctx.fillRect(x + 55, y0, 50, -ek * sc); ctx.fillStyle = C.coral; ctx.fillRect(x + 110, y0, 50, -es * sc);
      tag('α = ' + al, x + 80, y0 + 290, C.ink, 30); tag('M = 1.747565', x + 80, y0 + 326, C.cyan, 24); });
    ctx.globalAlpha = a; label('real', 150, 180, C.cyan, 30); label('reciprocal', 250, 180, C.amber, 30); label('self', 420, 180, C.coral, 30);
  }
  if (i === 7) {   // k convergence
    const d = DATA.kconv, x0 = 170, x1 = 930, yt = 210, yb = 690, X = k => x0 + k / 11 * (x1 - x0), Y = E => yb - (E + 20.5) / 7 * (yb - yt), p = clamp((u - 0.3) / 2.6), n = Math.max(1, Math.ceil(p * d.length));
    axes(x0, yt, x1 + 10, yb, 'k_max'); ctx.setLineDash([12, 10]); ctx.strokeStyle = C.muted; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, Y(-14.3508)); ctx.lineTo(x1, Y(-14.3508)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.amber; ctx.lineWidth = 5; ctx.beginPath(); d.slice(0, n).forEach((q, j) => { j ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])); }); ctx.stroke(); d.slice(0, n).forEach(q => dot(X(q[0]), Y(q[1]), 10, C.amber));
    label('total energy, 40 ions', x0 + 14, yt - 10, C.amber, 32); if (u > 3.0) label('converged by k_max ≈ 8', X(8), Y(-14.35) - 26, C.ink, 32, 'center');
  }
  if (i === 8) {   // cost scaling
    const x0 = 170, x1 = 930, yt = 210, yb = 690, X = n => x0 + n * (x1 - x0), Y = c => yb - c * (yb - yt), p = clamp((u - 0.3) / 2.4);
    axes(x0, yt, x1 + 10, yb, 'number of atoms N'); label('cost', x0 + 14, yt - 10, C.muted, 32);
    poly(s => Y(s * s), x0, x1, p, C.coral, 5); poly(s => Y(0.35 * s ** 1.5), x0, x1, p, C.amber, 5); poly(s => Y(0.16 * s * (1 + Math.log(1 + 9 * s)) / (1 + Math.log(10))), x0, x1, p, C.cyan, 5);
    if (p > 0.9) { label('all pairs: N²', X(0.72), Y(0.55), C.coral, 32, 'right'); label('Ewald: N^1.5', X(0.98), Y(0.35) - 24, C.amber, 32, 'right'); label('PME: N log N', X(0.98), Y(0.16) + 44, C.cyan, 32, 'right'); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['Ewald', C.amber], [' summation', C.ink]]], { y: 900, size: 88, u, tin: -0.45 });
      textBlock([[['Lesson 5.2', C.muted]]], { y: 1010, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Split ', C.ink], ['1/r', C.ink], [' into', C.ink]], [['short', C.cyan], [' + ', C.ink], ['smooth', C.amber]]], { y: HY, u }); break;
    case 2: textBlock([[['Screen', C.cyan], [' every charge', C.ink]], 'with a Gaussian'], { y: HY, u }); break;
    case 3: textBlock([[['Screened part', C.cyan], [':', C.ink]], 'direct sum, short range'], { y: HY, u }); break;
    case 4: textBlock([[['Smooth part', C.amber], [': a few', C.ink]], 'Fourier waves'], { y: HY, u }); break;
    case 5: textBlock([[['Subtract each', C.ink]], [['self-energy', C.coral]]], { y: HY, u }); break;
    case 6: textBlock([[['Total is the same', C.ink]], [['for any ', C.ink], ['α', C.amber]]], { y: HY, u }); break;
    case 7: textBlock(['A handful of', [['k vectors', C.amber], [' suffices', C.ink]]], { y: HY, u }); break;
    case 8: textBlock([[['Cost ', C.ink], ['N^1.5', C.amber], [';', C.ink]], [['PME', C.cyan], [' gets N log N', C.ink]]], { y: HY, u }); break;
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

  // sfx (lesson 5.2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  [7.7, 8.0].forEach((s, k) => tone('sine', 520 + k * 200, t0 + s, { a: 0.003, r: 0.4, peak: 0.12, out: sfx }));
  tone('sine', 420, t0 + 12.6, { a: 0.003, r: 0.5, peak: 0.12, out: sfx }); tone('sine', 620, t0 + 14.2, { a: 0.003, r: 0.5, peak: 0.12, out: sfx });
  tone('sine', 560, t0 + 19.0, { a: 0.003, r: 0.3, peak: 0.12, out: sfx });
  for (let k = 0; k < 5; k++) tone('sine', 300 + 100 * k, t0 + 24.2 + k * 0.8, { a: 0.003, r: 0.3, peak: 0.1, out: sfx });
  tone('sine', 400, t0 + 31.0, { a: 0.003, r: 0.6, peak: 0.13, f2: 300, ft: 0.5, out: sfx });
  [36.4, 36.8, 37.2, 37.6].forEach((s, k) => tone('sine', 500, t0 + s, { a: 0.003, r: 0.25, peak: 0.12, out: sfx }));
  for (let k = 0; k < 5; k++) tone('sine', 420 + 70 * k, t0 + 42.3 + k * 0.5, { a: 0.003, r: 0.2, peak: 0.11, out: sfx });
  [48.3, 48.8, 49.3].forEach((s, k) => tone('sine', 520 + k * 140, t0 + s, { a: 0.003, r: 0.3, peak: 0.14, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `ewald.${ext}`;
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
