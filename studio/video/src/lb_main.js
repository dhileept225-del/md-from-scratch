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

// ===== Lesson 2.7 video: lab, building a system by hand (2D drawn) =====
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
// ---------- 2D world: Lesson 2.7 lab, 9 atoms, L = 3.6 (numbers: studio/ml-checks/video-lab-building/video_numbers.py) ----------
const L = 3.6, BX = 240, BY = 130, S = 600 / L, RA = 0.3 * S;
const X = x => BX + x * S, Yp = y => BY + (L - y) * S;
const LAT = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) LAT.push([(i + 0.5) * 1.2, (j + 0.5) * 1.2]);
const RND = [[3.40, 1.84], [3.51, 0.29], [2.19, 1.36], [2.89, 0.63], [3.14, 1.96], [3.25, 1.72], [1.55, 2.84], [3.54, 1.33], [3.49, 3.34]];
const VEL = [[-0.33, -0.88], [-0.66, -0.67], [0.38, -0.11], [1.48, -1.83], [-0.00, -0.89], [0.78, -2.12], [-0.34, 0.21], [-1.48, 0.99], [0.18, 1.01]];
const DRIFT = [VEL.reduce((s, v) => s + v[0], 0) / 9, VEL.reduce((s, v) => s + v[1], 0) / 9];
const LAMBDA = 0.8567, AS = 55, DIM = '#33456A';
const OVER = [0, 5, 4];
function ring(p, R, color, dash, w = 4) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash ? [12, 10] : []); ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }   // the overlapping atoms of the random start
function ball(px, py, color, r = RA, alpha = 1) {
  ctx.save(); ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.1, px, py, r);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.25, color); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function boxAt(x0, y0, w, color = 'rgba(56,225,255,0.6)', lw = 4) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.strokeRect(x0, y0, w, w); }
function topTag(txt, color, size = 50) {
  ctx.font = `700 ${size}px ${FONT}`; const w = Math.min(1000, ctx.measureText(txt).width + 70);
  ctx.fillStyle = 'rgba(6,12,26,0.88)'; rr(540 - w / 2, 22, w, 86, 24); ctx.fill(); tag(txt, 540, 82, color, size);
}
function lineLabel(x1, y1, x2, y2, color, txt, dy = -24, dash) {
  ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.setLineDash(dash || []);
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.setLineDash([]);
  if (txt) tag(txt, (x1 + x2) / 2, (y1 + y2) / 2 + dy, color, 52);
}

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  if (i === 0) {   // hook: atoms pop onto the grid
    boxAt(BX, BY, 600);
    LAT.forEach((p, k) => { const s = easeBack((u - 0.3 - k * 0.18) / 0.45); if (s > 0) ball(X(p[0]), Yp(p[1]), k === 4 ? C.amber : C.cyan, RA * s); });
  }
  if (i === 1) {   // random start: overlap
    boxAt(BX, BY, 600);
    RND.forEach((p, k) => { const s = easeOut((u - 0.2 - k * 0.12) / 0.5); if (s <= 0) return;
      const bad = OVER.includes(k) && u > 2.0; ball(X(p[0]), Yp(p[1]) - (1 - s) * 120, bad ? C.coral : C.cyan, RA, s * 0.92); });
    if (u > 2.0) { const pl = 0.5 + 0.5 * Math.sin((u - 2) * 10); ctx.globalAlpha = a * (0.4 + 0.6 * pl); ring([X(3.32), Yp(1.78)], 95, C.coral, false, 6); ctx.globalAlpha = a; }
    if (u > 2.2) topTag(u < 3.6 ? 'two atoms 0.19σ apart' : 'pair energy: 1.6 billion ε', C.coral, 48);
  }
  if (i === 2) {   // slide onto the grid
    boxAt(BX, BY, 600); const k = ease((u - 0.4) / 1.8);
    RND.forEach((p, j) => ball(X(lerp(p[0], LAT[j][0], k)), Yp(lerp(p[1], LAT[j][1], k)), k < 0.3 && OVER.includes(j) ? C.coral : C.cyan));
    if (u > 2.6) topTag('no overlaps: −2.10 ε per atom', C.cyan, 46);
  }
  if (i === 3) {   // random velocities: the box drifts
    boxAt(BX, BY, 600); const ka = easeOut((u - 0.3) / 0.7), slide = Math.max(0, u - 1.6) * 0.06;
    LAT.forEach((p, j) => { const x = p[0] + DRIFT[0] * slide, y = p[1] + DRIFT[1] * slide;
      ball(X(x), Yp(y), C.cyan); if (ka > 0) arrow2(X(x), Yp(y), VEL[j][0] * AS * ka, -VEL[j][1] * AS * ka, C.ink, 6); });
    if (u > 1.6) { const kd = easeOut((u - 1.6) / 0.6); arrow2(990, 300, 0, 0.4767 * 260 * kd, C.amber, 12); ctx.globalAlpha = a * kd; tag('drift', 990, 270, C.amber, 40); ctx.globalAlpha = a; }
    if (u > 2.4) topTag('drift = 11% of the kinetic energy', C.amber, 44);
  }
  if (i === 4) {   // remove drift, then scale
    boxAt(BX, BY, 600); const k1 = ease((u - 0.5) / 1.3), k2 = ease((u - 2.9) / 1.0), sc = 1 - k2 * (1 - LAMBDA);
    LAT.forEach((p, j) => { ball(X(p[0]), Yp(p[1]), C.cyan);
      const vx = (VEL[j][0] - k1 * DRIFT[0]) * sc, vy = (VEL[j][1] - k1 * DRIFT[1]) * sc; arrow2(X(p[0]), Yp(p[1]), vx * AS, -vy * AS, k2 > 0.5 ? C.cyan : C.ink, 6); });
    topTag(u < 1.9 ? '1. subtract the drift' : u < 2.9 ? 'T = 0.98' : '2. scale: T = 0.72', u < 2.9 ? C.amber : C.cyan, 50);
  }
  if (i === 5) {   // periodic copies, one atom wraps
    const tw = 220, x0 = 540 - 1.5 * tw, y0 = 440 - 1.5 * tw, s = tw / L, kz = ease((u - 0.1) / 0.9);
    const d = 3.0 * ease((u - 0.8) / 3.6), xw = (3.0 + 0.4 * d) % L, yw = 1.8 + 0.2 * d;   // ends at (0.6, 2.4), in the gap between two rows
    for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 3; tx++) {
      const c = tx === 1 && ty === 1, ox = x0 + tx * tw, oy = y0 + ty * tw;
      ctx.globalAlpha = a * (c ? 1 : 0.45 * kz); boxAt(ox, oy, tw, c ? 'rgba(56,225,255,0.9)' : 'rgba(143,163,199,0.6)', c ? 5 : 2);
      LAT.forEach((p, j) => { const m = j === 5; ball(ox + (m ? xw : p[0]) * s, oy + (L - (m ? yw : p[1])) * s, m ? C.amber : C.cyan, 0.26 * s); });
    }
    ctx.globalAlpha = a; if (u > 2.2 && u < 4.4) topTag('out on the right, in on the left', C.amber, 46);
  }
  if (i === 6) {   // minimum image
    const ks = easeOut((u - 2.1) / 0.6);
    ctx.globalAlpha = a * 0.35 * ks; boxAt(BX - 600, BY, 600, 'rgba(143,163,199,0.7)', 2); ctx.globalAlpha = a;
    boxAt(BX, BY, 600);
    LAT.forEach((p, j) => ball(X(p[0]), Yp(p[1]), j === 0 ? C.cyan : j === 2 ? C.amber : DIM));
    const kl = easeOut((u - 0.4) / 0.8);
    if (kl > 0) { ctx.globalAlpha = a * kl * (1 - 0.6 * ks); lineLabel(X(0.6) + RA, Yp(0.6), X(0.6) + RA + (X(3.0) - X(0.6) - 2 * RA) * kl, Yp(0.6), C.coral, kl > 0.9 ? '2.4' : '', -70); ctx.globalAlpha = a; }
    if (ks > 0) { ball(X(-0.6), Yp(0.6), C.amber, RA, 0.6 * ks); ctx.globalAlpha = a * ks; ring([X(-0.6), Yp(0.6)], RA + 6, C.amber, true, 3);
      lineLabel(X(0.6) - RA, Yp(0.6), X(-0.6) + RA, Yp(0.6), C.cyan, '1.2', -70); tag('copy', X(-0.6), Yp(0.6) + RA + 48, C.amber, 36); ctx.globalAlpha = a; }
    topTag(u < 2.1 ? 'looks far: 2.4' : 'nearest copy: only 1.2', u < 2.1 ? C.coral : C.cyan, 50);
  }
  if (i === 7) {   // energy lost without minimum image
    const x0 = 150, wmax = 760, rows = [['nearest copy', -18.925, C.cyan, 300], ['inside the box only', -11.975, C.coral, 520]];
    rows.forEach(([lab, e, c, y], k) => { const kk = ease((u - 0.4 - k * 0.9) / 1.1); if (kk <= 0) return;
      ctx.globalAlpha = a * clamp(kk * 3); tag(lab, x0, y - 22, C.muted, 40, 'left');
      ctx.globalAlpha = a; ctx.fillStyle = c; rr(x0, y, Math.max(8, wmax * (-e / 18.925) * kk), 96, 18); ctx.fill();
      tag((e * kk).toFixed(1).replace('-', '−') + ' ε', x0 + 24, y + 66, '#06101F', 46, 'left'); });
    if (u > 2.9) { const kk = easeBack((u - 2.9) / 0.5); ctx.save(); ctx.translate(x0 + wmax * 11.975 / 18.925 + 140, 568); ctx.scale(kk, kk); tag('−37%', 0, 0, C.coral, 84); ctx.restore(); }
  }
  if (i === 8) {   // cutoff at most L/2
    boxAt(BX, BY, 600);
    LAT.forEach((p, j) => ball(X(p[0]), Yp(p[1]), j === 4 ? C.amber : C.cyan, RA, j === 4 ? 1 : 0.55));
    const c = [X(1.8), Yp(1.8)], k1 = easeOut((u - 0.4) / 0.9);
    if (k1 > 0) { ring(c, 1.8 * S * k1, C.amber, false, 6); }
    if (u > 2.4) { const k2 = easeOut((u - 2.4) / 0.9); ring(c, 2.5 * S * k2, C.coral, true, 6); }
    topTag(u < 2.4 ? 'cutoff 1.8 = half the box' : u < 4.0 ? 'cutoff 2.5: too big here' : '2.5 needs ≥ 105 atoms in 3D', u < 2.4 ? C.amber : C.coral, 46);
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['Build a simulation', [['by hand', C.cyan]]], { y: 860, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 2.7 · Lab', C.muted]]], { y: 1020, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Random start', C.coral], [':', C.ink]], 'atoms overlap'], { y: HY, u }); break;
    case 2: textBlock([[['Start on a ', C.ink], ['grid', C.cyan]], 'instead'], { y: HY, u }); break;
    case 3: textBlock([[['Random velocities', C.ink], [':', C.ink]], [['the box ', C.ink], ['drifts', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['Remove ', C.ink], ['drift', C.amber], [',', C.ink]], [['then set ', C.ink], ['T', C.cyan]]], { y: HY, u }); break;
    case 5: textBlock([[['No walls', C.cyan], [':', C.ink]], 'copies all around'], { y: HY, u }); break;
    case 6: textBlock(['Measure to the', [['nearest copy', C.cyan]]], { y: HY, u }); break;
    case 7: textBlock(['Skip it: lose', [['37%', C.coral], [' of the energy', C.ink]]], { y: HY, u }); break;
    case 8: textBlock([[['Cutoff', C.amber], [': at most', C.ink]], 'half the box'], { y: HY, u }); break;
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

  // sfx (lesson 2.7 lab)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 9; k++) tone('sine', 660 + k * 40, t0 + 0.55 + k * 0.18, { a: 0.003, r: 0.18, peak: 0.1, f2: 900 + k * 40, ft: 0.05, out: sfx });   // atoms pop in
  for (let k = 0; k < 9; k++) tone('sine', 900, t0 + 6.5 + k * 0.12, { a: 0.002, r: 0.12, peak: 0.07, f2: 500, ft: 0.1, out: sfx });                     // atoms drop
  for (let k = 0; k < 6; k++) tone('square', k % 2 ? 330 : 466, t0 + 8.0 + k * 0.2, { a: 0.004, hold: 0.1, r: 0.06, peak: 0.05, lp: 2500, out: sfx });    // overlap alarm
  tone('sine', 300, t0 + 12.4, { a: 1.6, hold: 0, r: 0.3, peak: 0.06, f2: 700, ft: 1.8, out: sfx });                                                   // slide to grid
  tone('sine', 880, t0 + 14.6, { a: 0.003, r: 0.5, peak: 0.12, out: sfx });
  noiseHit(t0 + 18.3, { type: 'bandpass', f: 2500, q: 1, peak: 0.08, a: 0.3, r: 0.3, out: sfx });                                                       // arrows appear
  tone('sawtooth', 500, t0 + 19.6, { a: 1.0, hold: 0.4, r: 0.4, peak: 0.035, f2: 160, ft: 1.6, lp: 1500, out: sfx });                                  // drift
  tone('sine', 700, t0 + 24.6, { a: 0.003, r: 0.3, peak: 0.14, f2: 1000, ft: 0.06, out: sfx });
  tone('sine', 600, t0 + 27.0, { a: 0.6, hold: 0, r: 0.3, peak: 0.05, f2: 420, ft: 0.9, out: sfx });                                                   // scale down
  [28.9, 29.1].forEach((s, k) => tone('sine', 700 + k * 260, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, f2: 1000 + k * 260, ft: 0.06, out: sfx }));
  tone('triangle', 520, t0 + 32.6, { a: 0.004, r: 0.25, peak: 0.12, f2: 1040, ft: 0.1, out: sfx });                                   // wrap
  tone('sine', 480, t0 + 36.6, { a: 0.003, r: 0.3, peak: 0.12, f2: 360, ft: 0.08, out: sfx });
  [38.2, 38.45].forEach((s, k) => tone('sine', 700 + k * 260, t0 + s, { a: 0.003, r: 0.3, peak: 0.16, f2: 1000 + k * 260, ft: 0.06, out: sfx }));
  tone('sine', 250, t0 + 42.4, { a: 1.0, hold: 0, r: 0.2, peak: 0.05, f2: 600, ft: 1.1, out: sfx });
  tone('sine', 250, t0 + 43.3, { a: 1.0, hold: 0, r: 0.2, peak: 0.05, f2: 480, ft: 1.1, out: sfx });
  tone('square', 220, t0 + 44.9, { a: 0.005, hold: 0.25, r: 0.4, peak: 0.06, f2: 140, ft: 0.4, lp: 1800, out: sfx });                                  // −37%
  tone('sine', 400, t0 + 48.4, { a: 0.9, hold: 0, r: 0.3, peak: 0.05, f2: 800, ft: 1.0, out: sfx });
  for (let k = 0; k < 4; k++) tone('square', 196, t0 + 50.5 + k * 0.22, { a: 0.004, hold: 0.1, r: 0.06, peak: 0.045, lp: 1800, out: sfx });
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
    dl.href = URL.createObjectURL(blob); dl.download = `lab-building.${ext}`;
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
