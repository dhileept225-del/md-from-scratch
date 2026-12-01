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

// ===== Lesson 2.5 video: cutoffs =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const LAT = (() => { const R = rng(25), p = [], n = 5, a = 1.62; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]].forEach(b => p.push(V3((i + b[0] - n / 2 + 0.25) * a + (R() - .5) * .15, (j + b[1] - n / 2 + 0.25) * a + (R() - .5) * .15, (k + b[2] - n / 2 + 0.25) * a + (R() - .5) * .15))); return p; })();
const CEN = (() => { let best = 0; LAT.forEach((p, i) => { if (p.length() < LAT[best].length()) best = i; }); return LAT[best].clone(); })();

// shots 1-2: all pairs (0-12)
const FEW = (() => { const R = rng(52), p = []; while (p.length < 30) { const v = V3(R() - .5, R() - .5, R() - .5).multiplyScalar(9); if (p.every(q => q.distanceTo(v) > 1.4)) p.push(v); } return p; })();
const PAIRS = []; for (let i = 0; i < FEW.length; i++) for (let j = i + 1; j < FEW.length; j++) PAIRS.push([i, j]);
element(0, 12, el => {
  const mA = mat(C.cyan, 0.3), mL = mat(C.amber, 0.4, 0.35); el.mats.push(mA, mL);
  const at = new THREE.InstancedMesh(SPH, mA, FEW.length), ln = new THREE.InstancedMesh(CYL_THIN, mL, PAIRS.length); el.g.add(at, ln);
  FEW.forEach((p, i) => { dummy.position.copy(p); dummy.scale.setScalar(0.42); dummy.quaternion.identity(); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix); });
  el.update = t => {
    const k = clamp((t - 6.6) / 3.2), n = Math.floor(k * PAIRS.length);
    PAIRS.forEach(([i, j], q) => { if (q < n) setBond(ln, q, FEW[i], FEW[j], 0.35); else { dummy.scale.setScalar(0); dummy.updateMatrix(); ln.setMatrixAt(q, dummy.matrix); } });
    ln.instanceMatrix.needsUpdate = true; el.g.rotation.set(0.3, t * 0.15, 0); el.g.position.y = 1.0;
    proj.npairs = n;
  };
});

// shots 4-5: cutoff sphere in a liquid (18-30)
const rcAt = t => t < 24 ? 2.5 : lerp(1.5, 3.6, ease((t - 24.6) / 4.2));
element(18, 30, el => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, LAT.length); el.g.add(at);
  const sm = new THREE.MeshStandardMaterial({ color: col(C.amber), transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.5, emissive: col(C.amber), emissiveIntensity: 0.3 }); sm.userData.base = 0.14; el.mats.push(sm);
  const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), sm); sph.position.copy(CEN); el.g.add(sph);
  el.update = t => {
    const u = t - 18, rc = rcAt(t) * Math.min(1, easeOut((u - 0.4) / 0.8) + (t >= 24 ? 1 : 0)); sph.scale.setScalar(Math.max(0.01, rc * 1.62 / 1.0 * 0.62));
    let cnt = 0;
    LAT.forEach((p, i) => {
      const d = p.distanceTo(CEN) / 1.62 * 1.0 / 0.62 * 0.62, isC = p.equals(CEN), inside = !isC && p.distanceTo(CEN) < rc * 1.62 * 0.62;
      if (inside) cnt++;
      at.setColorAt(i, col(isC ? C.amber : inside ? C.cyan : '#3B4A6B'));
      const front = p.z > CEN.z + 0.35;
      dummy.position.copy(p); dummy.scale.setScalar(front ? 0.001 : isC ? 0.5 : 0.38); dummy.quaternion.identity(); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix);
    });
    at.instanceMatrix.needsUpdate = true; at.instanceColor.needsUpdate = true; el.g.rotation.set(0.35, 0.35 + 0.08 * Math.sin(u * 0.5), 0); el.g.position.y = 0.2;
    proj.cnt = cnt; proj.rc = rcAt(t);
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
const cams = [
  u => ({ pos: V3(0, 2, lerp(40, 26, easeOut(u / 5.5))), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 2, 24), look: V3(0, -1.6, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 2, 20), look: V3(0, -1.4, 0) }),
  u => ({ pos: V3(0, 2, 21), look: V3(0, -1.6, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, lerp(27, 24, easeOut(u / 4))), look: V3(0, 0, 0) }),
];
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
const LJ = r => 4 * (Math.pow(r, -12) - Math.pow(r, -6));
const RX = (r, x0, x1, r0, r1) => x0 + (r - r0) / (r1 - r0) * (x1 - x0);
function ljPlot(x0, x1, yz, sy, r0, r1, f, color, w, p = 1, clipTop = 0, clipBot = 2000) {
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - 2, clipTop, x1 - x0 + 4, clipBot - clipTop); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); let first = true;
  for (let r = r0; r <= r0 + (r1 - r0) * p + 1e-9; r += (r1 - r0) / 600) { const X = RX(r, x0, x1, r0, r1), Yv = yz - f(r) * sy; first ? ctx.moveTo(X, Yv) : ctx.lineTo(X, Yv); first = false; }
  ctx.stroke(); ctx.restore();
}
function card(x, y, w, h, l1, l2, c, k) {
  if (k <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(k); ctx.fillStyle = 'rgba(13,24,48,0.85)'; rr(x, y, w, h, 26); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
  tag(l1, x + w / 2, y + 62, C.muted, 36); tag(l2, x + w / 2, y + 150, c, 70); ctx.restore();
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  if (i === 1 && proj.npairs !== undefined) { const k = easeOut((u - 0.4) / 0.4); ctx.globalAlpha = a * k; ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(320, 70, 440, 160, 30); ctx.fill(); tag(proj.npairs.toLocaleString('en-US') + ' pairs', 540, 150, C.amber, 70); tag('30 atoms', 540, 205, C.muted, 38); }
  if (i === 2) {   // LJ fades fast
    const x0 = 150, x1 = 940, yz = 470, r0 = 0.9, r1 = 3.6;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, 260); ctx.lineTo(x0, 760); ctx.moveTo(x0, yz); ctx.lineTo(x1 + 10, yz); ctx.stroke();
    tag('r / σ', x1 + 10, yz + 50, C.muted, 34, 'right');
    ljPlot(x0, x1, yz, 220, r0, r1, LJ, C.amber, 7, clamp((u - 0.4) / 1.8), 250, 780);
    const k = easeOut((u - 2.4) / 0.5); if (k > 0) {
      ctx.globalAlpha = a * k; const xr = RX(2.5, x0, x1, r0, r1);
      ctx.strokeStyle = C.cyan; ctx.setLineDash([10, 10]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xr, 280); ctx.lineTo(xr, 740); ctx.stroke(); ctx.setLineDash([]);
      tag('2.5σ', xr, 260, C.cyan, 44); tag('V = −0.016 ε', xr + 20, yz + 110, C.ink, 46, 'left'); tag('(1.6% of the well)', xr + 20, yz + 165, C.muted, 34, 'left');
    }
  }
  if (i === 3 && proj.cnt !== undefined) { const k = easeOut((u - 1.0) / 0.4); ctx.globalAlpha = a * k; ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(350, 80, 380, 100, 26); ctx.fill(); tag('rc = 2.5σ', 540, 150, C.amber, 60); }
  if (i === 4 && proj.cnt !== undefined) { ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(320, 70, 440, 160, 30); ctx.fill(); tag('rc = ' + proj.rc.toFixed(1) + 'σ', 540, 140, C.amber, 60); tag(proj.cnt + ' neighbours', 540, 205, C.cyan, 48); }
  if (i === 5) {   // truncate / shift / switch
    const rc = 1.8, schemes = [['truncate', r => (r < rc ? LJ(r) : 0), C.coral], ['shift', r => (r < rc ? LJ(r) - LJ(rc) : 0), C.amber], ['switch', r => { const ron = 1.4; if (r >= rc) return 0; if (r <= ron) return LJ(r); const s = ((rc * rc - r * r) ** 2 * (rc * rc + 2 * r * r - 3 * ron * ron)) / ((rc * rc - ron * ron) ** 3); return LJ(r) * s; }, C.cyan]];
    schemes.forEach(([name, f, c], k) => {
      const kk = easeOut((u - 0.4 - k * 0.6) / 0.5); if (kk <= 0) return; ctx.globalAlpha = a * kk;
      const x0 = 70 + k * 330, x1 = x0 + 280, yz = 380, R0 = 1.25, R1 = 2.15, SY = 1300;
      ctx.strokeStyle = 'rgba(143,163,199,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, yz); ctx.lineTo(x1, yz); ctx.moveTo(x0, 300); ctx.lineTo(x0, 680); ctx.stroke();
      ljPlot(x0, x1, yz, SY, R0, R1, LJ, 'rgba(242,245,250,0.3)', 3, 1, 290, 700);
      ljPlot(x0, x1, yz, SY, R0, R1, f, c, 6, 1, 290, 700);
      const xr = RX(rc, x0, x1, R0, R1); ctx.strokeStyle = 'rgba(143,163,199,.6)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(xr, 320); ctx.lineTo(xr, 660); ctx.stroke(); ctx.setLineDash([]);
      tag(name, (x0 + x1) / 2, 760, c, 46);
      if (k === 0) { ctx.fillStyle = C.coral; ctx.globalAlpha = a * kk * 0.35; ctx.beginPath(); ctx.arc(xr, yz - LJ(rc) * SY / 2, 34, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = a * kk; tag('jump', xr + 40, yz - LJ(rc) * SY / 2 + 14, C.coral, 34, 'left'); }
    });
  }
  if (i === 6) {   // tail correction
    const x0 = 150, x1 = 940, yz = 420, r0 = 1.0, r1 = 4.2, rc = 2.2, sy = 900;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, yz); ctx.lineTo(x1 + 10, yz); ctx.stroke();
    tag('r / σ', x1 + 10, yz - 20, C.muted, 34, 'right');
    const k = easeOut((u - 1.0) / 0.8);
    ctx.save(); ctx.globalAlpha = a * k * 0.55; ctx.fillStyle = C.coral; ctx.beginPath(); ctx.moveTo(RX(rc, x0, x1, r0, r1), yz);
    for (let r = rc; r <= r1; r += 0.01) ctx.lineTo(RX(r, x0, x1, r0, r1), yz - LJ(r) * sy * 4 * r * r / 4);
    ctx.lineTo(RX(r1, x0, x1, r0, r1), yz); ctx.closePath(); ctx.fill(); ctx.restore();
    ljPlot(x0, x1, yz, sy, r0, r1, r => LJ(r) * r * r, C.amber, 6, 1, 200, 800);
    const xr = RX(rc, x0, x1, r0, r1); ctx.strokeStyle = C.cyan; ctx.setLineDash([10, 10]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xr, 260); ctx.lineTo(xr, 760); ctx.stroke(); ctx.setLineDash([]);
    tag('rc', xr, 245, C.cyan, 44);
    if (k > 0.5) { tag('missing', RX(3.0, x0, x1, r0, r1), yz + 120, C.coral, 44); tag('energy', RX(3.0, x0, x1, r0, r1), yz + 170, C.coral, 44); }
    tag('pair energy × r²: what each shell adds', 960, 300, C.muted, 30, 'right');
  }
  if (i === 7) { card(110, 330, 400, 230, 'Lennard-Jones', 'rc = 2.5σ', C.amber, easeBack((u - 0.4) / 0.5)); card(570, 330, 400, 230, 'force fields', '1.0–1.2 nm', C.cyan, easeBack((u - 1.0) / 0.5)); }
  if (i === 8) {   // Coulomb vs LJ tail
    const x0 = 150, x1 = 940, yb = 700, r0 = 1, r1 = 5, sy = 360;
    axes(x0, 260, x1 + 10, yb, 'r / σ');
    const p = clamp((u - 0.4) / 1.8);
    ljPlot(x0, x1, yb, sy, r0, r1, r => Math.pow(r, -6), C.cyan, 6, p, 200, yb + 4);
    ljPlot(x0, x1, yb, sy, r0, r1, r => 1 / r, C.coral, 6, p, 200, yb + 4);
    if (p > 0.95) { tag('1/r⁶ (LJ)', RX(1.9, x0, x1, r0, r1), yb - 40, C.cyan, 42, 'left'); tag('1/r (charges)', RX(3.3, x0, x1, r0, r1), yb - sy / 3.3 - 30, C.coral, 42, 'center'); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['Do we need', [['every ', C.ink], ['pair?', C.amber]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 2.5', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Every pair: ', C.ink], ['N²', C.amber], [' work', C.ink]]], { y: HY + 40, u }); break;
    case 2: textBlock([[['LJ', C.amber], [' fades fast', C.ink]], 'with distance'], { y: HY, u }); break;
    case 3: textBlock(['Ignore pairs beyond', [['a ', C.ink], ['cutoff', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['Neighbours grow as ', C.ink], ['rc³', C.amber]]], { y: HY + 40, u }); break;
    case 5: textBlock([[['Truncate', C.coral], [', ', C.ink], ['shift', C.amber], [' or ', C.ink], ['switch', C.cyan]]], { y: HY + 40, u }); break;
    case 6: textBlock(['Add back the', [['missing ', C.coral], ['tail', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['Typical', C.ink], [' cutoffs', C.amber]]], { y: HY + 40, u }); break;
    case 8: textBlock([[['Charges', C.coral], ['? Never cut:', C.ink]], [['use ', C.ink], ['Ewald', C.cyan]]], { y: HY, u }); break;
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

  // sfx (lesson 2.5)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sawtooth', 120, t0 + 6.6, { a: 3.0, hold: 0, r: 0.3, peak: 0.04, f2: 800, ft: 3.2, lp: 2200, out: sfx });
  tone('sine', 700, t0 + 14.4, { a: 0.003, r: 0.3, peak: 0.18, f2: 1000, ft: 0.06, out: sfx });
  tone('sine', 300, t0 + 18.4, { a: 0.6, hold: 0.2, r: 0.4, peak: 0.06, f2: 500, ft: 0.8, out: sfx });
  tone('sine', 250, t0 + 24.6, { a: 3.8, hold: 0.2, r: 0.4, peak: 0.05, f2: 750, ft: 4.2, out: sfx });
  [30.4, 31.0, 31.6].forEach((s, k) => tone('sine', 520 + k * 160, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 820 + k * 160, ft: 0.06, out: sfx }));
  noiseHit(t0 + 37.0, { type: 'bandpass', f: 900, q: 0.8, peak: 0.07, a: 0.8, hold: 0.3, r: 0.5, out: sfx });
  [42.4, 43.0].forEach((s, k) => tone('sine', 600 + k * 200, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 900 + k * 200, ft: 0.06, out: sfx }));
  tone('square', 220, t0 + 50.3, { a: 0.01, hold: 0.25, r: 0.25, peak: 0.04, lp: 1300, out: sfx });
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
    dl.href = URL.createObjectURL(blob); dl.download = `cutoffs.${ext}`;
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
