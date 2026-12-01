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

// ===== Lesson 2.6 video: neighbour lists (2D drawn) =====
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
const BX0 = 150, BY0 = 150, BW = 780, BH = 600, RCP = 120, SKP = 42;
const NAT = 110;
const PTS = (() => { const R = rng(61), p = []; let guard = 0; while (p.length < NAT && guard++ < 50000) { const q = [BX0 + 15 + R() * (BW - 30), BY0 + 15 + R() * (BH - 30)]; if (p.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > 40)) p.push(q); } return p; })();
const PH = PTS.map((_, i) => { const R = rng(300 + i); return [R() * 6.28, R() * 6.28, 1.5 + R() * 2]; });
const SEL = (() => { let b = 0, bd = 1e9; PTS.forEach((p, i) => { const d = Math.hypot(p[0] - 540, p[1] - 450); if (d < bd) { bd = d; b = i; } }); return b; })();
const jig = (i, t, amp) => [PTS[i][0] + amp * Math.sin(PH[i][2] * t + PH[i][0]), PTS[i][1] + amp * Math.sin(PH[i][2] * 1.2 * t + PH[i][1])];
const DRIFTER = (() => { const s = PTS[SEL]; let b = -1, bd = 1e9; PTS.forEach((p, i) => { if (i === SEL) return; const d = Math.hypot(p[0] - s[0], p[1] - s[1]); if (d > RCP + 8 && d < RCP + SKP - 4 && d < bd) { bd = d; b = i; } }); return b >= 0 ? b : 0; })();
function atoms(posFn, colorFn, r = 11) { PTS.forEach((_, i) => { const p = posFn(i); ctx.fillStyle = colorFn(i); ctx.beginPath(); ctx.arc(p[0], p[1], i === SEL ? r + 4 : r, 0, Math.PI * 2); ctx.fill(); }); }
function box() { ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.lineWidth = 3; ctx.strokeRect(BX0, BY0, BW, BH); }
function ring(p, R, color, dash, w = 4) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash ? [12, 10] : []); ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const DIM = '#33456A';

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u, s = PTS[SEL];
  if (i === 0) { box(); atoms(k => jig(k, T, 4), k => (k === SEL ? C.amber : k % 3 ? C.cyan : C.coral)); }
  if (i === 1) {   // brute force: test every atom
    box(); const n = Math.floor(clamp((u - 0.5) / 4.0) * (NAT - 1));
    let k = 0; ctx.lineWidth = 2;
    PTS.forEach((p, j) => { if (j === SEL) return; if (k++ < n) { ctx.strokeStyle = 'rgba(255,107,107,0.35)'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); } });
    atoms(k2 => PTS[k2], k2 => (k2 === SEL ? C.amber : C.cyan));
    ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(330, 40, 420, 90, 24); ctx.fill();
    tag(Math.round(clamp((u - 0.5) / 4.0) * (NAT * (NAT - 1) / 2)).toLocaleString('en-US') + ' tests', 540, 102, C.coral, 56);
  }
  if (i >= 2 && i <= 4) {   // Verlet list with skin
    box();
    const ref = PTS.map((_, k) => PTS[k]);
    const listed = PTS.map((p, k) => k !== SEL && dist(p, s) < RCP + SKP);
    let pos = k => jig(k, T, i === 2 ? 3 : 7);
    let rebuilt = false, dsp = 0;
    if (i === 4) {   // one atom drifts outward until it has moved skin/2
      const d0 = PTS[DRIFTER], dir = [d0[0] - s[0], d0[1] - s[1]], L0 = Math.hypot(...dir), ux = dir[0] / L0, uy = dir[1] / L0;
      dsp = Math.min(SKP / 2 + 6, 26 * Math.max(0, u - 0.5));
      pos = k => (k === DRIFTER ? [d0[0] + ux * dsp, d0[1] + uy * dsp] : jig(k, T, 7));
      rebuilt = dsp >= SKP / 2;
      const p = pos(DRIFTER); arrow2(d0[0], d0[1], ux * dsp, uy * dsp, C.amber, 5);
      ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(300, 40, 480, 90, 24); ctx.fill();
      tag(rebuilt ? 'moved skin/2: rebuild!' : 'moved ' + (dsp / SKP).toFixed(2) + ' skin', 540, 102, rebuilt ? C.coral : C.amber, 50);
      void p;
    }
    if (i === 3) { ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(380, 40, 320, 90, 24); ctx.fill(); tag('step ' + Math.min(20, 1 + Math.floor(u * 3.6)), 540, 102, C.cyan, 56); }
    ring(s, RCP, C.amber, false); ring(s, RCP + SKP, C.cyan, true, 3);
    atoms(pos, k => (k === SEL ? C.amber : (rebuilt && dist(pos(k), s) < RCP + SKP) || (!rebuilt && listed[k]) ? C.cyan : DIM));
    if (i === 2) { const k = easeOut((u - 1.4) / 0.5); if (k > 0) { ctx.globalAlpha = a * k; tag('rc', s[0] + RCP * 0.7 + 10, s[1] - RCP * 0.7 - 6, C.amber, 40, 'left'); tag('skin', s[0] + (RCP + SKP) * 0.74 + 10, s[1] + (RCP + SKP) * 0.68 + 30, C.cyan, 40, 'left'); } }
    if (rebuilt) { ctx.globalAlpha = a * clamp(1 - (u - 2.1) / 0.6); ring(s, RCP + SKP, C.coral, false, 10); ctx.globalAlpha = a; }
  }
  if (i === 5 || i === 6) {   // cell list
    box(); const nx = Math.floor(BW / RCP), ny = Math.floor(BH / RCP), cw = BW / nx, ch = BH / ny;
    const kg = i === 5 ? easeOut((u - 0.5) / 0.8) : 1;
    ctx.globalAlpha = a * kg; ctx.strokeStyle = 'rgba(143,163,199,0.55)'; ctx.lineWidth = 2;
    for (let c = 1; c < nx; c++) { ctx.beginPath(); ctx.moveTo(BX0 + c * cw, BY0); ctx.lineTo(BX0 + c * cw, BY0 + BH); ctx.stroke(); }
    for (let r = 1; r < ny; r++) { ctx.beginPath(); ctx.moveTo(BX0, BY0 + r * ch); ctx.lineTo(BX0 + BW, BY0 + r * ch); ctx.stroke(); }
    ctx.globalAlpha = a;
    const cellOf = p => [Math.floor((p[0] - BX0) / cw), Math.floor((p[1] - BY0) / ch)], sc = cellOf(s);
    const near = p => { const c = cellOf(p); return Math.abs(c[0] - sc[0]) <= 1 && Math.abs(c[1] - sc[1]) <= 1; };
    if (i === 6) { const k = easeOut((u - 0.4) / 0.5); ctx.globalAlpha = a * k * 0.18; ctx.fillStyle = C.cyan; ctx.fillRect(BX0 + (sc[0] - 1) * cw, BY0 + (sc[1] - 1) * ch, 3 * cw, 3 * ch); ctx.globalAlpha = a * k; ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.strokeRect(BX0 + (sc[0] - 1) * cw, BY0 + (sc[1] - 1) * ch, 3 * cw, 3 * ch); ctx.globalAlpha = a;
      const kl = easeOut((u - 1.4) / 0.6); ctx.globalAlpha = a * kl; ctx.lineWidth = 2; PTS.forEach((p, j) => { if (j !== SEL && near(p)) { ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); } }); ctx.globalAlpha = a;
      const cnt = PTS.filter((p, j) => j !== SEL && near(p)).length;
      ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(300, 40, 480, 90, 24); ctx.fill(); tag(cnt + ' tests instead of ' + (NAT - 1), 540, 102, C.cyan, 46);
    }
    const palette = [C.cyan, C.coral, C.amber, '#7EE787'];
    atoms(k => PTS[k], k => (k === SEL ? C.amber : i === 6 ? (near(PTS[k]) ? C.cyan : DIM) : palette[(cellOf(PTS[k])[0] + 2 * cellOf(PTS[k])[1]) % 4]));
  }
  if (i === 7) {   // scaling
    const x0 = 150, x1 = 930, yb = 760, yt = 280; axes(x0, yt, x1 + 10, yb, 'number of atoms N');
    const p = clamp((u - 0.4) / 2.4);
    poly(s2 => yb - Math.min(1.05, s2 * s2 * 1.0) * (yb - yt), x0, x1, p, C.coral, 7);
    poly(s2 => yb - s2 * 0.18 * (yb - yt), x0, x1, clamp((u - 1.2) / 2.4), C.cyan, 7);
    if (p > 0.9) tag('all pairs: N²', x0 + 0.62 * (x1 - x0), yt + 40, C.coral, 44, 'right');
    if (u > 3.6) tag('neighbour lists: N', x1, yb - 0.18 * (yb - yt) - 26, C.cyan, 44, 'right');
  }
  if (i === 8) {   // combine both
    [['cell list', 'builds the list', C.cyan], ['Verlet list', 'reused ~20 steps', C.amber], ['forces', 'only listed pairs', C.coral]].forEach(([t1, t2, c], k) => {
      const kk = easeBack((u - 0.4 - k * 0.6) / 0.5); if (kk <= 0) return; const x = 70 + k * 330, y = 360;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.9)'; rr(x, y, 280, 200, 26); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      tag(t1, x + 140, y + 85, c, 46); tag(t2, x + 140, y + 140, C.muted, 27); ctx.restore();
      if (k < 2 && kk > 0.8) arrow2(x + 284, y + 100, 40, 0, C.ink, 5);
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
      textBlock(['How do codes find', [['neighbours', C.cyan], [' fast?', C.ink]]], { y: 860, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 2.6', C.muted]]], { y: 1020, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Checking ', C.ink], ['everyone', C.coral]], 'is slow'], { y: HY, u }); break;
    case 2: textBlock([[['Verlet list', C.cyan], [': cutoff', C.ink]], [['plus a ', C.ink], ['skin', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock(['Reuse it for', [['many ', C.ink], ['steps', C.cyan]]], { y: HY, u }); break;
    case 4: textBlock(['Rebuild after', [['moving ', C.ink], ['skin/2', C.coral]]], { y: HY, u }); break;
    case 5: textBlock([[['Cell list', C.cyan], [': sort', C.ink]], 'atoms into boxes'], { y: HY, u }); break;
    case 6: textBlock(['Check only the', [['9', C.cyan], [' nearby cells', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['From ', C.ink], ['N²', C.coral], [' work to ', C.ink], ['N', C.cyan]]], { y: HY + 40, u }); break;
    case 8: textBlock([[['Real codes ', C.ink], ['combine both', C.cyan]]], { y: HY + 40, u }); break;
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

  // sfx (lesson 2.6)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 40; k++) tone('sine', 1400, t0 + 6.5 + k * 0.1, { a: 0.001, hold: 0.006, r: 0.03, peak: 0.05, out: sfx });
  [13.4, 13.6].forEach((s, k) => tone('sine', 600 + k * 250, t0 + s, { a: 0.003, r: 0.25, peak: 0.16, f2: 900 + k * 250, ft: 0.06, out: sfx }));
  for (let k = 1; k < 20; k++) tone('sine', 900, t0 + 18 + k / 3.6, { a: 0.001, hold: 0.008, r: 0.04, peak: 0.07, out: sfx });
  tone('sine', 300, t0 + 24.5, { a: 1.4, hold: 0, r: 0.2, peak: 0.05, f2: 600, ft: 1.6, out: sfx });
  tone('square', 520, t0 + 24 + 0.5 + (42 / 2) / 26, { a: 0.005, r: 0.3, peak: 0.06, f2: 1040, ft: 0.15, lp: 3000, out: sfx });
  noiseHit(t0 + 30.6, { type: 'bandpass', f: 1500, q: 1, peak: 0.08, a: 0.5, r: 0.4, out: sfx });
  tone('sine', 700, t0 + 36.5, { a: 0.003, r: 0.3, peak: 0.16, f2: 1000, ft: 0.06, out: sfx });
  tone('sawtooth', 160, t0 + 42.4, { a: 2.0, hold: 0, r: 0.2, peak: 0.04, f2: 900, ft: 2.2, lp: 2000, out: sfx });
  [48.4, 49.0, 49.6].forEach((s, k) => tone('sine', 520 + k * 160, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 820 + k * 160, ft: 0.06, out: sfx }));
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
    dl.href = URL.createObjectURL(blob); dl.download = `neighbour-lists.${ext}`;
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
