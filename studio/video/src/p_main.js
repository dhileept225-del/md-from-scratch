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

// ===== Lesson 2.4 video: periodic boundary conditions =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// shot 2: a small droplet, surface atoms highlighted (6-12)
element(6, 12, el => {
  const R = rng(31), P = [];
  while (P.length < 220) { const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(4.6); if (v.length() > 4.6 || P.some(p => p.distanceTo(v) < 0.95)) continue; P.push(v); }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, P.length); el.g.add(at);
  el.update = t => {
    const u = t - 6, k = clamp((u - 1.6) / 0.8);
    P.forEach((p, i) => { const surf = p.length() > 3.5; at.setColorAt(i, col(surf && k > 0.5 ? C.coral : C.cyan)); dummy.position.copy(p).addScaledVector(p.clone().normalize(), 0.08 * Math.sin(t * 4 + i)); dummy.scale.setScalar(0.45); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix); });
    at.instanceMatrix.needsUpdate = true; at.instanceColor.needsUpdate = true; el.g.rotation.set(0.3, u * 0.3, 0); el.g.position.y = 1.2;
  };
});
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
const cams = Array.from({ length: 10 }, (_, i) => i === 1 ? (u => ({ pos: V3(0, 0, 24), look: V3(0, -1.2, 0) })) : i === 9 ? (u => ({ pos: V3(0, 0, lerp(27, 24, easeOut(u / 4))), look: V3(0, 0, 0) })) : (u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) })));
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
// ---------- 2D periodic world ----------
const PR = rng(41), NAT = 16;
const AT = Array.from({ length: NAT }, (_, i) => ({ p: [((i % 4) + 0.2 + 0.6 * PR()) / 4, (Math.floor(i / 4) + 0.2 + 0.6 * PR()) / 4], v: [(PR() - 0.5) * 0.05, (PR() - 0.5) * 0.05], c: i % 3 ? C.cyan : C.coral }));
const fract = x => x - Math.floor(x);
function atomPos(a, t) { return [fract(a.p[0] + a.v[0] * t), fract(a.p[1] + a.v[1] * t)]; }
function grid(cx0, cy0, S, n, t, alphaCopy, opts = {}) {
  const half = (n - 1) / 2;
  for (let gx = -half; gx <= half; gx++) for (let gy = -half; gy <= half; gy++) {
    const center = gx === 0 && gy === 0, ka = center ? 1 : alphaCopy(gx, gy); if (ka <= 0) continue;
    const ox = cx0 - S / 2 + gx * S, oy = cy0 - S / 2 + gy * S;
    ctx.save(); ctx.globalAlpha *= center ? 1 : 0.38 * ka;
    ctx.strokeStyle = center ? C.cyan : 'rgba(56,225,255,0.8)'; ctx.lineWidth = center ? 4 : 2; ctx.strokeRect(ox, oy, S, S);
    AT.forEach((a, i) => { if (opts.skip && opts.skip(i)) return; const q = atomPos(a, t); ctx.fillStyle = a.c; ctx.beginPath(); ctx.arc(ox + q[0] * S, oy + q[1] * S, S * 0.045, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }
}
function dot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
const WALK = (() => { const R = rng(12), o = [[0.5, 0.5]]; let x = 0.5, y = 0.5, vx = 0.05, vy = 0.0; for (let i = 0; i < 260; i++) { vx += (R() - 0.5) * 0.04; vy += (R() - 0.5) * 0.04; vx *= 0.94; vy *= 0.94; x += vx * 0.5; y += vy * 0.5; x += (0.5 - x) * 0.004; y += (0.5 - y) * 0.004; o.push([x, y]); } return o; })();

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) grid(540, 350, 128, 5, T, () => 1);
  if (i === 2) grid(540, 470, 230, 3, T, (gx, gy) => easeOut((u - 0.6 - (Math.abs(gx) + Math.abs(gy)) * 0.5 - (gx + gy + 2) * 0.15) / 0.5));
  if (i === 3) {   // exit right, enter left
    const S = 230, ox = 540 - S / 2, oy = 470 - S / 2, hx = fract(0.45 + 0.16 * u), hy = 0.52;
    grid(540, 470, S, 3, T, () => 1, { skip: () => false });
    ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(ox + 0.45 * S, oy + hy * S); ctx.lineTo(ox + (0.45 + 0.16 * u) * S, oy + hy * S); ctx.stroke(); ctx.setLineDash([]);
    [-1, 0, 1].forEach(g => dot(ox + (hx + g) * S, oy + hy * S, S * 0.07, g === 0 ? C.amber : 'rgba(255,194,75,0.55)'));
    if (u > 3.2 && u < 4.4) { ctx.globalAlpha = a * clamp((u - 3.2) / 0.2) * clamp((4.4 - u) / 0.3); arrow2(ox + S + 40, oy - 30, -S - 80, 0, C.amber, 6); }
  }
  if (i === 4) {   // wrapping on a number line
    const x0 = 160, x1 = 800, y = 600, Lp = x1 - x0, k = ease((u - 0.8) / 1.6), snap = u > 2.8, xv = snap ? 0.3 : lerp(0.6, 1.3, k);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1 + 220, y); ctx.stroke();
    ctx.fillStyle = 'rgba(56,225,255,0.12)'; ctx.fillRect(x0, y - 60, Lp, 120); ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; ctx.strokeRect(x0, y - 60, Lp, 120);
    tag('0', x0, y + 100, C.muted, 40); tag('L', x1, y + 100, C.muted, 40);
    dot(x0 + xv * Lp, y, 22, C.amber);
    if (snap) { const ks = easeOut((u - 2.8) / 0.4); ctx.globalAlpha = a * (1 - 0.7 * ks); dot(x0 + 1.3 * Lp, y, 22, 'rgba(255,194,75,0.5)'); ctx.globalAlpha = a; ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(x0 + 1.3 * Lp, y - 40); ctx.quadraticCurveTo(x0 + 0.8 * Lp, y - 260, x0 + 0.3 * Lp, y - 40); ctx.stroke(); ctx.setLineDash([]); tag('− L', x0 + 0.8 * Lp, y - 175, C.amber, 48); }
    tag(snap ? 'x = 0.3 L' : 'x = ' + xv.toFixed(1) + ' L', 540, 790, C.ink, 56);
  }
  if (i === 5) {   // minimum image
    const S = 250, ox = 540 - S / 2, oy = 445 - S / 2, A = [0.85, 0.42], B = [0.15, 0.58];
    ctx.save(); ctx.globalAlpha = a; [-1, 0, 1].forEach(gx => [-1, 0, 1].forEach(gy => { const px = ox + gx * S, py = oy + gy * S; ctx.globalAlpha = a * (gx || gy ? 0.38 : 1); ctx.strokeStyle = C.cyan; ctx.lineWidth = gx || gy ? 2 : 4; ctx.strokeRect(px, py, S, S); dot(px + A[0] * S, py + A[1] * S, 13, C.amber); dot(px + B[0] * S, py + B[1] * S, 13, C.coral); })); ctx.restore();
    const ax = ox + A[0] * S, ay = oy + A[1] * S, bx = ox + B[0] * S, by = oy + B[1] * S, bix = ox + (B[0] + 1) * S;
    const k1 = easeOut((u - 0.8) / 0.5), k2 = easeOut((u - 2.4) / 0.5);
    if (k1 > 0) { ctx.globalAlpha = a * k1 * (1 - 0.6 * k2); ctx.strokeStyle = C.coral; ctx.lineWidth = 4; ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]); tag('✗ far', (ax + bx) / 2, (ay + by) / 2 + 60, C.coral, 42); }
    if (k2 > 0) { ctx.globalAlpha = a * k2; ctx.strokeStyle = C.cyan; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bix, by); ctx.stroke(); ctx.globalAlpha = a * k2; dot(bix, by, 15, C.coral); tag('✓ near', (ax + bix) / 2 + 10, ay - 40, C.cyan, 42); }
  }
  if (i === 6) {   // cutoff vs half box
    const S = 230, ox = 540 - S / 2, oy = 470 - S / 2, rc = lerp(0.3, 0.68, ease((u - 0.6) / 3.0)), bad = rc > 0.5;
    [-1, 0, 1].forEach(gx => [-1, 0, 1].forEach(gy => { const px = ox + gx * S, py = oy + gy * S, cen = !gx && !gy; ctx.globalAlpha = a * (cen ? 1 : 0.38); ctx.strokeStyle = C.cyan; ctx.lineWidth = cen ? 4 : 2; ctx.strokeRect(px, py, S, S); dot(px + S / 2, py + S / 2, 12, C.amber);
      ctx.strokeStyle = bad ? C.coral : C.amber; ctx.lineWidth = cen ? 4 : 2; ctx.beginPath(); ctx.arc(px + S / 2, py + S / 2, rc * S, 0, Math.PI * 2); ctx.stroke(); }));
    ctx.globalAlpha = a; ctx.fillStyle = 'rgba(6,12,26,0.8)'; rr(300, 110, 480, bad ? 150 : 90, 20); ctx.fill(); tag('rc = ' + rc.toFixed(2) + ' L', 540, 172, bad ? C.coral : C.amber, 54);
    if (bad) tag('sees its own copy!', 540, 232, C.coral, 40);
  }
  if (i === 7) {   // wrapped vs unwrapped trajectory
    const n = Math.floor(clamp((u - 0.4) / 4.4) * (WALK.length - 1));
    [[300, 'wrapped', true], [780, 'unwrapped', false]].forEach(([cx0, lab, wr]) => {
      const S = 280, ox = cx0 - S / 2, oy = 470 - S / 2;
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; ctx.strokeRect(ox, oy, S, S);
      tag(lab, cx0, oy - 30, wr ? C.coral : C.cyan, 42);
      ctx.save(); if (!wr) { ctx.beginPath(); ctx.rect(cx0 - 240, 260, 480, 500); ctx.clip(); }
      ctx.strokeStyle = wr ? C.coral : C.amber; ctx.lineWidth = 3; ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        let [x, y] = WALK[k]; if (wr) { x = fract(x); y = fract(y); }
        const X = ox + x * S, Yv = oy + y * S;
        const jump = k > 0 && (Math.floor(WALK[k][0]) !== Math.floor(WALK[k - 1][0]) || Math.floor(WALK[k][1]) !== Math.floor(WALK[k - 1][1]));
        if (k === 0 || (wr && jump)) ctx.moveTo(X, Yv); else ctx.lineTo(X, Yv);
      }
      ctx.stroke(); ctx.restore();
    });
  }
  if (i === 8) {   // finite size check
    const vals = [['100', 0.72], ['1,000', 0.91], ['10,000', 0.97]], x0 = 200, yb = 720, H = 380, conv = 1.0;
    ctx.setLineDash([10, 10]); ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(150, yb - H * conv); ctx.lineTo(940, yb - H * conv); ctx.stroke(); ctx.setLineDash([]);
    tag('infinite system', 940, yb - H * conv - 18, C.amber, 34, 'right');
    vals.forEach(([lab, v], k) => { const kk = easeOut((u - 0.5 - k * 0.6) / 0.6); const x = x0 + k * 250; ctx.fillStyle = C.cyan; rr(x, yb - H * v * kk, 160, Math.max(1, H * v * kk), 14); ctx.fill(); tag('N = ' + lab, x + 80, yb + 50, C.ink, 38); });
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['How do we fake', [['an ', C.ink], ['infinite', C.cyan], [' liquid?', C.ink]]], { y: 770, size: 92, u, tin: -0.45 });
      textBlock([[['Lesson 2.4', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Small', C.ink], [' systems are', C.ink]], [['mostly ', C.ink], ['surface', C.coral]]], { y: HY, u, tin: 1.4 }); break;
    case 2: textBlock(['Surround the box', [['with ', C.ink], ['copies', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock([[['Exit right', C.amber], [', enter left', C.ink]]], { y: HY + 40, u }); break;
    case 4:
      textBlock([[['x → x − L·floor(x/L)', C.cyan]]], { y: 250, size: 76, u, tin: 0.3 });
      textBlock([[['Wrap', C.amber], [' back into the box', C.ink]]], { y: HY + 40, u, tin: 0.6 });
      break;
    case 5: textBlock(['Use the', [['nearest ', C.cyan], ['copy', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['Keep ', C.ink], ['rc', C.amber], [' below', C.ink]], [['half ', C.cyan], ['the box', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['For diffusion: keep', C.ink]], [['unwrapped', C.amber], [' positions', C.ink]]], { y: HY, u }); break;
    case 8: textBlock([[['Check with a', C.ink]], [['bigger ', C.cyan], ['box', C.ink]]], { y: HY, u }); break;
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

  // sfx (lesson 2.4)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('square', 260, t0 + 7.7, { a: 0.01, hold: 0.3, r: 0.2, peak: 0.04, lp: 1500, out: sfx });
  for (let k = 0; k < 8; k++) tone('sine', 600 + k * 50, t0 + 12.8 + k * 0.32, { a: 0.003, r: 0.15, peak: 0.12, f2: 900 + k * 50, ft: 0.05, out: sfx });
  tone('sine', 400, t0 + 18 + 3.4, { a: 0.004, r: 0.3, peak: 0.2, f2: 900, ft: 0.15, out: sfx });
  tone('sine', 1200, t0 + 24 + 2.8, { a: 0.004, r: 0.35, peak: 0.2, f2: 500, ft: 0.25, out: sfx });
  tone('square', 220, t0 + 30.8, { a: 0.01, hold: 0.2, r: 0.2, peak: 0.04, lp: 1500, out: sfx });
  [[660, 32.4], [990, 32.5]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 0.9, peak: 0.1, out: sfx }));
  tone('sine', 300, t0 + 36.6, { a: 1.6, hold: 0.4, r: 0.3, peak: 0.05, f2: 600, ft: 2.2, out: sfx });
  tone('square', 200, t0 + 38.8, { a: 0.01, hold: 0.3, r: 0.25, peak: 0.05, lp: 1200, out: sfx });
  [48.5, 49.1, 49.7].forEach((s, k) => tone('sine', 500 + k * 160, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 800 + k * 160, ft: 0.06, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `pbc.${ext}`;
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
