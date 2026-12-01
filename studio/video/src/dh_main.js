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

// ===== Lesson 4.2 video: dihedrals (2D drawn) =====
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
const DATA = {"U": [-0.0, 0.1, 0.41, 0.91, 1.57, 2.38, 3.3, 4.3, 5.34, 6.38, 7.4, 8.36, 9.23, 10.01, 10.68, 11.23, 11.66, 11.98, 12.2, 12.32, 12.35, 12.32, 12.22, 12.06, 11.85, 11.58, 11.25, 10.86, 10.41, 9.88, 9.28, 8.61, 7.87, 7.09, 6.27, 5.46, 4.69, 4.0, 3.44, 3.06, 2.93, 3.08, 3.56, 4.42, 5.67, 7.33, 9.4, 11.84, 14.63, 17.71, 21.0, 24.42, 27.87, 31.25, 34.46, 37.38, 39.92, 42.0, 43.54, 44.48, 44.8, 44.48, 43.54, 42.0, 39.92, 37.38, 34.46, 31.25, 27.87, 24.42, 21.0, 17.71, 14.63, 11.84, 9.4, 7.33, 5.67, 4.42, 3.56, 3.08, 2.93, 3.06, 3.44, 4.0, 4.69, 5.46, 6.27, 7.09, 7.87, 8.61, 9.28, 9.88, 10.41, 10.86, 11.25, 11.58, 11.85, 12.06, 12.22, 12.32, 12.35, 12.32, 12.2, 11.98, 11.66, 11.23, 10.68, 10.01, 9.23, 8.36, 7.4, 6.38, 5.34, 4.3, 3.3, 2.38, 1.57, 0.91, 0.41, 0.1, -0.0], "tr": [180.0, -173.7, 178.5, 175.5, 164.1, -169.3, -174.2, -173.2, 172.5, 169.7, -176.6, 177.3, 178.9, 170.1, -167.4, -171.3, 179.9, -157.9, -170.6, -179.6, 167.8, -174.7, 172.3, -174.8, 161.1, -168.5, -170.4, -178.6, 177.9, 169.5, 177.7, 170.3, 176.3, 169.6, 176.0, -173.3, -178.8, 169.1, -176.4, 179.8, -170.7, -175.3, -176.9, 173.6, -174.9, 173.7, -155.7, -177.8, -173.9, -173.9, -170.6, -177.0, -178.4, 175.2, -160.6, -179.6, 170.4, -160.4, -178.5, 177.4, -171.0, 175.4, 137.1, 55.5, 67.4, 57.6, 58.6, 62.0, 60.1, 72.0, 66.0, 61.4, 69.6, 66.0, 67.4, 60.0, 67.0, 84.8, 76.6, 54.6, 79.8, 61.9, 56.1, 57.5, 84.7, 51.3, 69.7, 73.9, 57.6, 82.2, 60.0, 59.9, 70.2, 112.2, -145.5, -173.0, 159.1, 153.5, -177.0, -158.0, 52.6, 46.0, 89.8, 74.3, 53.9, 58.7, 71.6, 62.0, 65.2, 65.0, 61.6, 54.5, 59.8, 50.1, 58.1, 62.3, 48.0, 70.3, 61.5, 50.7, 89.1, 66.0, 54.7, 50.9, 51.2, 52.1, 64.8, 55.7, 122.0, 71.9, 63.8, 58.7, 59.2, 76.1, 60.1, 89.4, 52.6, 60.6, 71.2, 49.2, 83.1, 164.1, 177.8, 161.4, -166.9, -177.0, 163.7, 179.7, 179.7, 177.0, -169.6, 167.5, 178.2, 171.8, -166.6, 145.1, -64.2, -53.3, -72.4, -59.0, -51.7, -60.2, -86.8, -60.7, -49.6, -62.4, -45.6, -92.8, -66.1, -64.6, -95.2, -67.8, -62.2, -56.7, -56.4, -54.7, -53.8, -62.0, -52.7, -64.5, -47.8, -66.4, -54.2, -52.3, -48.1, -45.5, -54.1, -98.4, 177.7, 178.3, -175.5, -168.8, -176.2, 177.0, 174.6, -174.4, -178.0, -154.0, -171.1, 154.1]};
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
// butane skeleton in 3D (nm), dihedral phi (rad)
function chain(phi) {
  const b = 0.153, th = 112 * Math.PI / 180, p1 = [0, 0, 0], p2 = [b, 0, 0];
  const p0 = [b * Math.cos(Math.PI - th), b * Math.sin(Math.PI - th), 0];
  const d = [-Math.cos(Math.PI - th), Math.sin(Math.PI - th) * Math.cos(phi), -Math.sin(Math.PI - th) * Math.sin(phi)];
  return [p0, p1, p2, [p2[0] + b * d[0], p2[1] + b * d[1], p2[2] + b * d[2]]].map(p => [p[0] - b / 2, p[1], p[2]]);
}
function proj3(p, rot, tilt, S, cx0, cy0) {
  const x1 = p[0] * Math.cos(rot) + p[2] * Math.sin(rot), z1 = -p[0] * Math.sin(rot) + p[2] * Math.cos(rot);
  const y2 = p[1] * Math.cos(tilt) - z1 * Math.sin(tilt), z2 = p[1] * Math.sin(tilt) + z1 * Math.cos(tilt);
  return [cx0 + S * x1, cy0 - S * y2, z2];
}
function drawChain(phi, rot, tilt, S, cx0, cy0, cols = [C.amber, C.cyan, C.cyan, C.coral], r = 34) {
  const P = chain(phi).map(p => proj3(p, rot, tilt, S, cx0, cy0));
  ctx.strokeStyle = 'rgba(143,163,199,0.8)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(P[k][0], P[k][1]); ctx.lineTo(P[k + 1][0], P[k + 1][1]); ctx.stroke(); }
  [0, 1, 2, 3].sort((i, j) => P[i][2] - P[j][2]).forEach(k => dot(P[k][0], P[k][1], r * (1 + 0.6 * P[k][2] / 0.2 * 0), cols[k]));
  return P;
}
const RB = [9.28, 12.16, -13.12, -3.06, 26.24, -31.5];
const Urb = ph => { const c = Math.cos(ph - Math.PI); return RB.reduce((s, C_, n) => s + C_ * c ** n, 0); };

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) drawChain(Math.PI + 1.4 * Math.sin(T * 0.9), 0.5 + T * 0.25, 0.35, 1500, 540, 460);
  if (i === 1) {   // two planes hinged on the 2-3 bond (schematic)
    const p2 = [540, 330], p3 = [540, 610], p1 = [330, 250], tw = ease((u - 1.6) / 1.6), ang = 0.2 + 0.1 * Math.sin(T * 1.2);
    const p4 = [540 + 230 * Math.cos(ang * Math.PI), 690 - 130 * Math.sin(ang * Math.PI)];
    const k = easeOut((u - 0.6) / 0.6);
    if (k > 0) {
      ctx.globalAlpha = a * k;
      ctx.fillStyle = 'rgba(255,194,75,0.22)'; ctx.beginPath(); ctx.moveTo(p2[0], p2[1] - 60); ctx.lineTo(p1[0] - 60, p1[1] - 30); ctx.lineTo(p1[0] - 60, p3[1] + 20); ctx.lineTo(p3[0], p3[1] + 60); ctx.closePath(); ctx.fill();
      const dx = p4[0] - 540, dy = p4[1] - 690;
      ctx.fillStyle = 'rgba(255,107,107,0.22)'; ctx.beginPath(); ctx.moveTo(p2[0], p2[1] - 60); ctx.lineTo(p2[0] + dx * 1.15, p2[1] - 60 + dy); ctx.lineTo(p3[0] + dx * 1.15, p3[1] + 60 + dy); ctx.lineTo(p3[0], p3[1] + 60); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = a;
    }
    ctx.strokeStyle = 'rgba(143,163,199,0.85)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    [[p1, p2], [p2, p3], [p3, p4]].forEach(([q, r]) => { ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.stroke(); });
    [[p1, C.amber, '1'], [p2, C.cyan, '2'], [p3, C.cyan, '3'], [p4, C.coral, '4']].forEach(([q, c, t1]) => { dot(q[0], q[1], 34, c); tag(t1, q[0], q[1] + 12, '#060C1A', 32); });
    if (u > 2.2) label('φ = angle between the planes', 540, 160, C.ink, 36, 'center');
  }
  if (i === 2) {   // Newman projection
    const phi = Math.PI + 2.2 * Math.sin(T * 0.8), cx0 = 540, cy0 = 450, R = 220;
    ctx.strokeStyle = C.muted; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx0, cy0, 90, 0, 7); ctx.stroke();
    const fa = -Math.PI / 2, ba = -Math.PI / 2 + phi;
    ctx.strokeStyle = C.amber; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx0 + R * Math.cos(fa), cy0 + R * Math.sin(fa)); ctx.stroke(); dot(cx0 + R * Math.cos(fa), cy0 + R * Math.sin(fa), 34, C.amber);
    ctx.strokeStyle = C.coral; ctx.beginPath(); ctx.moveTo(cx0 + 90 * Math.cos(ba), cy0 + 90 * Math.sin(ba)); ctx.lineTo(cx0 + R * Math.cos(ba), cy0 + R * Math.sin(ba)); ctx.stroke(); dot(cx0 + R * Math.cos(ba), cy0 + R * Math.sin(ba), 34, C.coral);
    dot(cx0, cy0, 26, C.cyan);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx0, cy0, 140, fa, ba, phi < 0); ctx.stroke();
    let deg = (phi * 180 / Math.PI) % 360; if (deg > 180) deg -= 360;
    label('φ = ' + deg.toFixed(0) + '°', 900, 200, C.ink, 46, 'right');
    label('front carbon', 140, 760, C.muted, 30); label('back carbon behind', 940, 760, C.muted, 30, 'right');
  }
  if (i === 3 || i === 4) {   // torsion profile / Fourier pieces
    const x0 = 150, x1 = 930, yt = 200, yb = 690, lo = -10, hi = 48, X = d => x0 + (d + 180) / 360 * (x1 - x0), Y = U => yb - (U - lo) / (hi - lo) * (yb - yt);
    axes(x0, yt, x1 + 10, yb); label('φ', x1 + 30, yb + 8, C.muted, 34, 'center'); [-180, -60, 0, 60, 180].forEach(d => label(d + '°', X(d), yb + 42, C.muted, 26, 'center'));
    const p = i === 3 ? clamp((u - 0.3) / 1.6) : 1;
    if (i === 4) {
      // RB expressed as a cosine series in phi: compute three cosine components numerically by projection
      const comps = [1, 2, 3].map(n => { let A = 0, B = 0; for (let k = 0; k < 360; k++) { const ph = k * Math.PI / 180; A += Urb(ph) * Math.cos(n * ph); B += Urb(ph) * Math.sin(n * ph); } return [A / 180, B / 180]; });
      const cols = [C.cyan, C.amber, C.coral];
      comps.forEach(([A, B], n) => { const kk = easeOut((u - 0.4 - n * 0.6) / 0.6); if (kk <= 0) return; ctx.globalAlpha = a * kk;
        poly(s => { const ph = (-180 + 360 * s) * Math.PI / 180; return Y(A * Math.cos((n + 1) * ph) + B * Math.sin((n + 1) * ph)); }, x0, x1, 1, cols[n], 4);
        label('n = ' + (n + 1), x0 + 20, yt + 30 + n * 38, cols[n], 30); });
      ctx.globalAlpha = a;
      const kt = easeOut((u - 2.6) / 0.8); if (kt > 0) { ctx.globalAlpha = a * kt; poly(s => Y(Urb((-180 + 360 * s) * Math.PI / 180)), x0, x1, 1, C.ink, 6); label('sum (plus a constant)', X(0) + 60, Y(40), C.ink, 30); }
      ctx.globalAlpha = a; formula([['U(φ) = Σ k', C.ink], ['n', C.ink, 'sub'], [' [1 + cos(nφ − δ', C.ink], ['n', C.ink, 'sub'], [')]', C.ink]], 540, 150, 44);
    } else {
      poly(s => Y(Urb((-180 + 360 * s) * Math.PI / 180)), x0, x1, p, C.cyan, 6);
      if (u > 1.9) {
        const ph = Math.PI + 2.8 * Math.sin((u - 1.9) * 1.3); let d = ph * 180 / Math.PI; d = ((d + 180) % 360 + 360) % 360 - 180; dot(X(d), Y(Urb(ph)), 18, C.coral);
        label('trans', X(180) - 10, Y(0) + 46, C.amber, 32, 'right'); label('gauche', X(60), Y(2.9) + 46, C.amber, 32, 'center'); label('gauche', X(-60), Y(2.9) + 46, C.amber, 32, 'center'); label('cis', X(0) + 40, Y(44.8) + 10, C.coral, 32);
        label('barrier ≈ 12 kJ/mol', X(120) + 10, Y(12.3) - 20, C.muted, 28);
      }
    }
  }
  if (i === 5) {   // populations
    const k1 = easeOut((u - 0.4) / 0.8), k2 = easeOut((u - 1.0) / 0.8), yb = 660, H = 420;
    ctx.fillStyle = C.cyan; rr(260, yb - H * 0.65 * k1, 200, H * 0.65 * k1, 14); ctx.fill(); ctx.fillStyle = C.amber; rr(620, yb - H * 0.35 * k2, 200, H * 0.35 * k2, 14); ctx.fill();
    tag('trans', 360, yb + 50, C.cyan, 40); tag('gauche ±', 720, yb + 50, C.amber, 40);
    if (k1 > 0.9) tag('65 %', 360, yb - H * 0.65 - 24, C.ink, 46); if (k2 > 0.9) tag('35 %', 720, yb - H * 0.35 - 24, C.ink, 46);
    label('Boltzmann, 300 K: p ∝ exp(−U/kT)', 540, 170, C.muted, 32, 'center');
  }
  if (i === 6) {   // hopping trace
    const d = DATA.tr, x0 = 150, x1 = 930, yt = 200, yb = 690, p = clamp((u - 0.3) / 3.8), Y = v => yb - (v + 180) / 360 * (yb - yt);
    ctx.fillStyle = 'rgba(56,225,255,0.08)'; ctx.fillRect(x0, Y(180), x1 - x0, Y(120) - Y(180)); ctx.fillRect(x0, Y(-120), x1 - x0, Y(-180) - Y(-120));
    axes(x0, yt, x1 + 10, yb, 'time (60 ps)'); [-180, -60, 60, 180].forEach(v => label(v + '°', x0 - 12, Y(v) + 10, C.muted, 24, 'right'));
    ctx.fillStyle = C.coral; const n = Math.floor(p * d.length); for (let k = 0; k < n; k++) dot(x0 + 6 + (x1 - x0 - 6) * k / (d.length - 1), Y(d[k]), 5, C.coral);
    label('trans', x1, Y(170) + 30, C.cyan, 28, 'right'); label('gauche', x1, Y(60) - 10, C.amber, 28, 'right');
  }
  if (i === 7) {   // improper
    const pop = 0.6 * Math.sin(T * 2.4), cx0 = 540, cy0 = 470;
    const outer = [[cx0 - 230, cy0 + 120], [cx0 + 230, cy0 + 120], [cx0, cy0 - 250]];
    outer.forEach(q => { ctx.strokeStyle = 'rgba(143,163,199,0.8)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(cx0, cy0 + pop * 70); ctx.lineTo(q[0], q[1]); ctx.stroke(); dot(q[0], q[1], 34, C.ink); });
    ctx.strokeStyle = 'rgba(255,194,75,0.5)'; ctx.setLineDash([12, 10]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(outer[0][0], outer[0][1]); ctx.lineTo(outer[1][0], outer[1][1]); ctx.lineTo(outer[2][0], outer[2][1]); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    dot(cx0, cy0 + pop * 70, 46, C.cyan); arrow2(cx0 + 90, cy0 + pop * 70, 0, -pop * 120, C.amber, 6);
    label('restoring force', cx0 + 120, cy0 - 10, C.amber, 30);
    formula([['U = ½ k (ξ − ξ', C.ink], ['0', C.ink, 'sub'], [')', C.ink], ['2', C.ink, 'sup']], 540, 150, 46);
  }
  if (i === 8) {   // 1-4 scaling
    const P = [[300, 560], [420, 330], [660, 330], [780, 560]];
    ctx.strokeStyle = 'rgba(143,163,199,0.85)'; ctx.lineWidth = 10; ctx.lineCap = 'round'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(P[k][0], P[k][1]); ctx.lineTo(P[k + 1][0], P[k + 1][1]); ctx.stroke(); }
    [C.amber, C.cyan, C.cyan, C.coral].forEach((c, k) => dot(P[k][0], P[k][1], 34, c));
    ctx.strokeStyle = C.amber; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[3][0], P[3][1]); ctx.stroke(); ctx.setLineDash([]);
    tag('1', P[0][0], P[0][1] + 12, '#060C1A', 32); tag('4', P[3][0], P[3][1] + 12, '#060C1A', 32);
    const k = easeOut((u - 1.2) / 0.5); if (k > 0) { ctx.globalAlpha = a * k; label('LJ and Coulomb × 0.5 (OPLS)', 540, 700, C.amber, 36, 'center'); label('AMBER: LJ × 0.5, Coulomb × 0.83', 540, 750, C.muted, 30, 'center'); label('1–2 and 1–3 pairs: excluded', 540, 180, C.muted, 30, 'center'); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['Dihedrals', C.amber]]], { y: 900, size: 92, u, tin: -0.45 });
      textBlock([[['Lesson 4.2', C.muted]]], { y: 1010, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Four atoms', C.cyan], [', two planes', C.ink]]], { y: HY + 30, u }); break;
    case 2: textBlock(['Look down the', [['middle bond', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock([[['Energy', C.cyan], [' depends on', C.ink]], [['the twist ', C.ink], ['φ', C.amber]]], { y: HY, u }); break;
    case 4: textBlock(['Built from a few', [['cosines', C.amber]]], { y: HY, u }); break;
    case 5: textBlock([[['Trans', C.cyan], [' wins, but', C.ink]], [['gauche', C.amber], [' matters', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['Barriers', C.coral], [' make rotations', C.ink]], 'rare events'], { y: HY, u }); break;
    case 7: textBlock([[['Impropers', C.cyan], [' keep', C.ink]], 'groups flat'], { y: HY, u }); break;
    case 8: textBlock([[['1–4 pairs', C.amber], [': scaled', C.ink]], 'non-bonded forces'], { y: HY, u }); break;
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

  // sfx (lesson 4.2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sine', 520, t0 + 7.0, { a: 0.003, r: 0.4, peak: 0.13, out: sfx });
  tone('sine', 300, t0 + 12.5, { a: 1.2, hold: 2.0, r: 1.0, peak: 0.05, f2: 360, ft: 3, out: sfx });
  tone('sine', 640, t0 + 20.0, { a: 0.003, r: 0.3, peak: 0.13, out: sfx });
  [24.4, 25.0, 25.6].forEach((s, k) => tone('sine', 440 + k * 110, t0 + s, { a: 0.003, r: 0.3, peak: 0.14, out: sfx }));
  tone('sine', 880, t0 + 27.0, { a: 0.01, r: 0.6, peak: 0.12, out: sfx });
  [30.4, 31.0].forEach((s, k) => tone('sine', 520 + k * 160, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, out: sfx }));
  for (let k = 0; k < 8; k++) tone('sine', 700, t0 + 36.6 + k * 0.5, { a: 0.003, r: 0.12, peak: 0.08, out: sfx });
  tone('sine', 400, t0 + 42.4, { a: 0.6, hold: 3, r: 0.8, peak: 0.05, f2: 440, ft: 3, out: sfx });
  [49.2, 49.6].forEach((s, k) => tone('sine', 520 + k * 200, t0 + s, { a: 0.003, r: 0.3, peak: 0.14, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `dihedrals.${ext}`;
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
