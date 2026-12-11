import D from '../../ml-checks/video-lab-packing/video_data.json';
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

// ===== Lesson 2.8 video: lab, packing and equilibrating a liquid (2D drawn) =====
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
// ---------- 2D world: Lab 2.8, 64 LJ atoms, rho 0.70 (data: studio/ml-checks/video-lab-packing/sim.mjs) ----------
const L = D.L, DIM = '#33456A';
let BX = 240, BY = 130, BW = 600, S = BW / L;
const setBox = (x, y, w) => { BX = x; BY = y; BW = w; S = w / L; };
const X = x => BX + x * S, Yp = y => BY + (L - y) * S;
const mi = a => a - L * Math.round(a / L);
function ring(p, R, color, dash, w = 4) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash ? [12, 10] : []); ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
function ball(px, py, color, r, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.1, px, py, r);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.25, color); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
const R0 = () => 0.42 * S;
function box(color = 'rgba(56,225,255,0.6)') { ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.strokeRect(BX, BY, BW, BW); }
function atoms(P, colorOf, n = P.length) {
  ctx.save(); ctx.beginPath(); ctx.rect(BX, BY, BW, BW); ctx.clip();
  for (let k = 0; k < n; k++) { const [x, y] = P[k], c = colorOf ? colorOf(k) : C.cyan;
    for (const ox of [-L, 0, L]) for (const oy of [-L, 0, L]) { const px = X(x + ox), py = Yp(y + oy); if (px > BX - 30 && px < BX + BW + 30 && py > BY - 30 && py < BY + BW + 30) ball(px, py, c, R0()); } }
  ctx.restore();
}
const lerpFrame = (A, B, k) => A.map((p, i) => { const dx = mi(B[i][0] - p[0]), dy = mi(B[i][1] - p[1]); return [p[0] + dx * k, p[1] + dy * k]; });
const frameAt = (F, f) => { const i = clamp(Math.floor(f), 0, F.length - 1), j = Math.min(i + 1, F.length - 1); return lerpFrame(F[i], F[j], clamp(f - i)); };
function clashSet(P) { const s = new Set(); for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (mi(P[i][0] - P[j][0]) ** 2 + mi(P[i][1] - P[j][1]) ** 2 < 0.64) { s.add(i); s.add(j); } return s; }
const CLASH = clashSet(D.rand);
const smooth = (a, w = 10) => a.map((_, k) => { const lo = Math.max(0, k - w + 1); let t = 0; for (let j = lo; j <= k; j++) t += a[j]; return t / (k - lo + 1); });
const US = smooth(D.U), ULS = smooth(D.UL);
const MOVE = (() => { const a = D.min[0], b = D.min[D.min.length - 1]; return new Set(a.map((p, i) => [Math.hypot(mi(b[i][0] - p[0]), mi(b[i][1] - p[1])), i]).sort((p, q) => q[0] - p[0]).slice(0, 10).map(p => p[1])); })();
function topTag(txt, color, size = 50) {
  ctx.font = `700 ${size}px ${FONT}`; const w = Math.min(1040, ctx.measureText(txt).width + 70);
  ctx.fillStyle = 'rgba(6,12,26,0.88)'; rr(540 - w / 2, 22, w, 86, 24); ctx.fill(); tag(txt, 540, 82, color, size);
}
function plot(x0, y0, w, h, series, tMax, yMin, yMax, ref, upto, yLab) {
  ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + h); ctx.lineTo(x0 + w, y0 + h); ctx.stroke();
  const PX = t => x0 + t / tMax * w, PY = v => y0 + (yMax - v) / (yMax - yMin) * h;
  if (ref != null) { ctx.setLineDash([10, 10]); ctx.strokeStyle = C.muted; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, PY(ref)); ctx.lineTo(x0 + w, PY(ref)); ctx.stroke(); ctx.setLineDash([]); }
  series.forEach(([vals, dt, col]) => { ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); let first = true;
    vals.forEach((v, k) => { const t = k * dt; if (t > upto) return; const px = PX(t), py = PY(Math.max(yMin, Math.min(yMax, v))); first ? ctx.moveTo(px, py) : ctx.lineTo(px, py); first = false; }); ctx.stroke(); });
  tag(yLab, x0 - 14, y0 + 18, C.muted, 34, 'right'); tag('t', x0 + w, y0 + h + 44, C.muted, 34, 'right');
  return { PX, PY };
}

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; setBox(240, 130, 600);
  if (i === 0) { box(); atoms(frameAt(D.nvt, 60 + u * 10)); }
  if (i === 1) {   // box size from density
    const g = easeOut((u - 0.2) / 1.0); ctx.strokeStyle = 'rgba(56,225,255,0.8)'; ctx.lineWidth = 5; const w = 520 * g; ctx.strokeRect(540 - w / 2, 430 - w / 2, w, w);
    const lines = [[0.9, 'argon: 1.40 g/cm³', C.ink, 52], [1.9, '→ 47.4 Å³ per atom', C.muted, 46], [2.9, '256 atoms → 12,130 Å³', C.muted, 46], [3.9, 'L = 23.0 Å', C.cyan, 88]];
    lines.forEach(([t0, s, c, sz], k) => { const kk = easeOut((u - t0) / 0.4); if (kk <= 0) return; ctx.globalAlpha = a * kk; tag(s, 540, 300 + k * 90 + (k === 3 ? 30 : 0) + (1 - kk) * 20, c, sz); });
    ctx.globalAlpha = a;
  }
  if (i === 2) {   // random insertion, d = 0
    box(); const n = Math.floor(clamp((u - 0.2) / 2.4) * 64); atoms(D.rand, k => u > 2.9 && CLASH.has(k) ? C.coral : C.cyan, n);
    if (u > 3.0) topTag(u < 4.3 ? '60 pairs overlapping' : 'largest force: 6 × 10¹⁴', C.coral, 50);
  }
  if (i === 3) {   // straight into MD: blows up
    box(); const kb = clamp((u - 1.3) / 1.2);
    if (kb <= 0) atoms(D.rand, k => CLASH.has(k) ? C.coral : C.cyan);
    else { ctx.save(); ctx.beginPath(); ctx.rect(BX, BY, BW, BW); ctx.clip();
      D.rand.forEach((p, k) => { const c = [X(p[0]), Yp(p[1])]; if (!CLASH.has(k)) { ball(c[0], c[1], C.cyan, R0(), 1 - 0.5 * kb); return; }
        const ang = (k * 2.399) % (2 * Math.PI), d = easeOut(kb) * 700; const q = [c[0] + Math.cos(ang) * d, c[1] + Math.sin(ang) * d];
        ctx.strokeStyle = C.coral; ctx.globalAlpha = a * (1 - kb) * 0.7; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.globalAlpha = a; ball(q[0], q[1], C.coral, R0()); });
      ctx.restore();
      if (u < 1.6) { ctx.globalAlpha = a * (1 - (u - 1.3) / 0.3); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(BX, BY, BW, BW); ctx.globalAlpha = a; } }
    if (u > 2.2) topTag('1 step later: T = 8 × 10²²', C.coral, 50);
  }
  if (i === 4) {   // strict tolerance: jams
    box(); const n = Math.floor(clamp((u - 0.2) / 2.6) * D.jam.length); atoms(D.jam, null, n);
    if (u > 3.0) for (let k = 0; k < 5; k++) { const t0 = 3.0 + k * 0.45, kk = clamp((u - t0) / 0.4); if (kk <= 0 || kk >= 1) continue;
      const p = [L * ((k * 0.618 + 0.2) % 1), L * ((k * 0.381 + 0.55) % 1)]; ctx.globalAlpha = a * (1 - kk); ring([X(p[0]), Yp(p[1])], R0() + 10 * kk, C.coral, false, 5); ctx.globalAlpha = a; }
    if (u > 3.0) topTag('jammed: only 59 of 64 fit', C.coral, 50);
  }
  if (i === 5) {   // minimize
    box(); const f = clamp((u - 0.8) / 3.0) * (D.min.length - 1); atoms(frameAt(D.min, f), k => MOVE.has(k) ? C.amber : C.cyan);
    topTag(u < 3.8 ? 'largest force: 166' : '24 steps later: 2.3', u < 3.8 ? C.amber : C.cyan, 50);
  }
  if (i === 6) {   // heat: NVT, T dips and recovers
    setBox(70, 190, 470); box(); atoms(frameAt(D.nvt, clamp(u / 5.4) * 60));
    const tNow = clamp(u / 5.4) * 3; plot(660, 230, 350, 380, [[D.T, 0.05, C.coral]], 3, 0.3, 0.9, 0.72, tNow, 'T');
    tag('0.72', 1018, 230 + (0.9 - 0.72) / 0.6 * 380 - 12, C.muted, 30, 'right');
    if (u > 1.4) topTag(u < 3.6 ? 'T dips to 0.47' : 'thermostat: back to 0.72', u < 3.6 ? C.coral : C.cyan, 50);
  }
  if (i === 7) {   // right T is not equilibrated (lab, 3D)
    const x0 = 150, w = 780, PX = t => x0 + t / 12 * w;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, 640); ctx.lineTo(x0 + w, 640); ctx.stroke();
    [0, 2, 4, 6, 8, 10, 12].forEach(t => tag(String(t), PX(t), 690, C.muted, 34));
    tag('time t', x0 + w, 600, C.muted, 34, 'right');
    [['temperature right', 1, C.cyan, 300, 0.4], ['crystal gone', 10, C.amber, 460, 1.6]].forEach(([lab, tEnd, c, y, t0]) => {
      const kk = ease((u - t0) / 1.4); if (kk <= 0) return; ctx.globalAlpha = a * clamp(kk * 3); tag(lab, x0, y - 22, C.ink, 42, 'left');
      ctx.globalAlpha = a; ctx.fillStyle = c; rr(x0, y, Math.max(10, (PX(tEnd) - x0) * kk), 70, 16); ctx.fill();
      if (kk > 0.95) tag('t ≈ ' + tEnd, PX(tEnd) + 20, y + 50, c, 46, 'left'); });
    if (u > 3.4) topTag('lab: 256 atoms, lattice start', C.muted, 44);
  }
  if (i === 8) {   // two starts agree
    const upto = clamp((u - 0.3) / 3.4) * 40;
    const { PX, PY } = plot(170, 200, 820, 420, [[ULS, D.dtU, C.amber], [US, D.dtU, C.cyan]], 40, -2.2, -1.7, null, upto, 'U/N');
    [0, 10, 20, 30, 40].forEach(t => tag(String(t), PX(t), 668, C.muted, 32));
    tag('lattice start', 170, 760, C.amber, 38, 'left'); tag('random + minimized', 990, 760, C.cyan, 38, 'right');
    if (u > 4.0) topTag('−1.89 and −1.88: same liquid', C.cyan, 48);
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['Make a real liquid', [['before you measure', C.cyan]]], { y: 860, size: 80, u, tin: -0.45 });
      textBlock([[['Lesson 2.8 · Lab', C.muted]]], { y: 1020, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Box size', C.cyan], [' comes', C.ink]], 'from the density'], { y: HY, u }); break;
    case 2: textBlock([[['Random', C.coral], [': atoms', C.ink]], 'land on each other'], { y: HY, u }); break;
    case 3: textBlock(['Run it now:', [['it blows up', C.coral]]], { y: HY, u }); break;
    case 4: textBlock([[['Too strict', C.coral], [':', C.ink]], 'the box jams'], { y: HY, u }); break;
    case 5: textBlock([[['Minimize', C.cyan], [': roll', C.ink]], 'atoms downhill'], { y: HY, u }); break;
    case 6: textBlock([[['Heat it', C.coral], [': T dips,', C.ink]], 'then recovers'], { y: HY, u }); break;
    case 7: textBlock(['Right T is not', [['a liquid yet', C.amber]]], { y: HY, u }); break;
    case 8: textBlock(['Two starts agree?', [['Now measure', C.cyan]]], { y: HY, u }); break;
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

  // sfx (lesson 2.8 lab)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sine', 300, t0 + 6.2, { a: 0.9, hold: 0, r: 0.3, peak: 0.05, f2: 600, ft: 1.0, out: sfx });                                                 // box grows
  [6.9, 7.9, 8.9, 9.9].forEach((s, k) => tone('sine', 660 + k * 110, t0 + s, { a: 0.003, r: 0.3, peak: 0.12, f2: 880 + k * 110, ft: 0.06, out: sfx }));
  for (let k = 0; k < 16; k++) tone('sine', 1100, t0 + 12.2 + k * 0.15, { a: 0.002, r: 0.08, peak: 0.05, f2: 700, ft: 0.06, out: sfx });           // atoms drop in
  for (let k = 0; k < 6; k++) tone('square', k % 2 ? 330 : 466, t0 + 14.9 + k * 0.2, { a: 0.004, hold: 0.1, r: 0.06, peak: 0.05, lp: 2500, out: sfx }); // clash alarm
  tone('sine', 60, t0 + 19.3, { a: 0.003, hold: 0.1, r: 1.4, peak: 0.5, f2: 30, ft: 1.0, out: sfx });                                              // blow-up boom
  noiseHit(t0 + 19.3, { type: 'lowpass', f: 2500, peak: 0.3, a: 0.005, r: 1.2, out: sfx });
  for (let k = 0; k < 14; k++) tone('sine', 1000, t0 + 24.2 + k * 0.19, { a: 0.002, r: 0.08, peak: 0.05, f2: 650, ft: 0.06, out: sfx });
  for (let k = 0; k < 5; k++) tone('square', 196, t0 + 27.0 + k * 0.45, { a: 0.004, hold: 0.08, r: 0.06, peak: 0.05, lp: 1800, out: sfx });          // rejected tries
  tone('sine', 700, t0 + 30.8, { a: 2.8, hold: 0, r: 0.4, peak: 0.05, f2: 260, ft: 3.0, out: sfx });                                               // rolling downhill
  [33.8, 34.0].forEach((s, k) => tone('sine', 700 + k * 260, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, f2: 1000 + k * 260, ft: 0.06, out: sfx }));
  tone('sine', 600, t0 + 36.1, { a: 0.4, hold: 0, r: 0.3, peak: 0.05, f2: 380, ft: 0.5, out: sfx });                                               // T dips
  tone('sine', 380, t0 + 38.0, { a: 1.2, hold: 0, r: 0.3, peak: 0.05, f2: 720, ft: 1.6, out: sfx });                                               // recovers
  tone('sine', 520, t0 + 42.4, { a: 1.2, hold: 0, r: 0.2, peak: 0.05, f2: 700, ft: 1.4, out: sfx });
  tone('sine', 300, t0 + 43.6, { a: 1.4, hold: 0, r: 0.2, peak: 0.05, f2: 600, ft: 1.6, out: sfx });
  tone('sine', 400, t0 + 48.3, { a: 3.2, hold: 0, r: 0.3, peak: 0.04, f2: 650, ft: 3.4, out: sfx });                                               // traces
  [52.0, 52.25].forEach((s, k) => tone('sine', 700 + k * 260, t0 + s, { a: 0.003, r: 0.3, peak: 0.16, f2: 1000 + k * 260, ft: 0.06, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `lab-packing.${ext}`;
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
