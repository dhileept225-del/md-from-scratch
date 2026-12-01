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

// ===== Lesson 3.5 video: Langevin (2D drawn) =====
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
const DATA = {"D": [[0, 0.116], [0.5, 0.091], [2, 0.083], [10, 0.04], [50, 0.011]], "path": [[-0.025, -0.041], [-0.042, -0.134], [-0.202, -0.494], [-1.014, -0.877], [-2.09, -1.584], [-2.544, -2.645], [-2.246, -3.39], [-1.949, -4.648], [-2.279, -5.82], [-2.871, -6.826], [-3.213, -7.544], [-3.362, -8.284], [-3.091, -8.409], [-2.573, -8.455], [-2.27, -8.776], [-2.433, -8.765], [-2.549, -8.173], [-2.839, -7.483], [-2.694, -6.931], [-1.931, -6.401], [-1.587, -6.17], [-1.482, -5.995], [-1.496, -5.617], [-1.579, -4.884], [-1.912, -4.23], [-2.577, -3.836], [-3.33, -3.335], [-4.275, -3.169], [-4.728, -3.339], [-4.941, -3.323], [-5.552, -3.802], [-6.303, -4.409], [-6.774, -5.039], [-6.694, -5.414], [-6.277, -5.747], [-5.628, -5.534], [-5.48, -5.034], [-5.264, -4.372], [-4.585, -3.977], [-3.83, -3.553], [-3.064, -2.985], [-2.32, -2.557], [-1.677, -2.047], [-1.179, -2.233], [-0.835, -3.188], [-0.627, -3.861], [-0.709, -4.339], [-0.89, -4.751], [-1.683, -5.065], [-2.962, -5.395], [-4.032, -5.388], [-4.614, -5.708], [-4.55, -5.844], [-3.875, -5.699], [-3.073, -5.11], [-2.178, -4.6], [-1.472, -4.352], [-1.216, -4.17], [-1.239, -4.763], [-0.927, -5.645], [-0.609, -6.387], [-0.034, -6.741], [0.539, -6.728], [0.988, -6.593], [1.612, -6.671], [2.022, -6.921], [1.93, -7.131], [1.841, -6.722], [1.972, -5.52], [2.73, -4.549], [3.119, -3.811], [3.227, -3.394], [2.765, -3.241], [1.921, -3.425], [1.179, -3.762], [0.882, -4.402], [0.959, -4.627], [0.672, -4.748], [0.126, -4.493], [0.327, -4.27], [0.677, -3.764], [1.16, -3.156], [1.355, -2.113], [1.199, -1.209], [0.833, -0.415], [0.589, 0.373], [0.921, 1.398], [1.419, 2.303], [1.371, 3.383], [1.459, 4.04], [1.98, 4.812], [2.309, 5.474], [2.534, 5.77], [2.526, 5.842], [2.564, 6.743], [2.721, 7.551], [2.904, 8.562], [3.077, 9.316], [3.264, 9.666], [3.682, 9.839], [4.337, 10.483], [5.021, 10.758], [5.697, 11.042], [6.078, 10.951], [6.625, 10.704], [6.968, 10.468], [7.497, 10.027], [8.301, 9.372], [8.79, 8.415], [9.295, 7.592], [9.558, 7.343], [10.562, 7.124], [11.551, 7.081], [12.374, 7.145], [13.311, 7.567], [14.025, 7.721], [14.457, 7.472], [14.243, 7.07], [13.925, 7.068], [13.64, 6.878], [13.731, 7.288], [13.775, 7.995], [13.66, 8.357], [13.721, 7.81], [13.889, 7.135], [13.663, 6.641], [13.428, 6.824], [12.993, 7.215], [12.319, 7.75], [11.729, 8.47], [11.151, 8.945], [10.1, 9.418], [9.6, 9.222], [9.703, 8.347], [9.41, 7.658], [9.083, 7.082], [8.861, 7.031], [8.541, 7.473], [8.598, 8.589], [8.558, 9.693], [8.835, 10.607], [9.4, 11.355], [10.086, 11.786], [10.824, 12.29], [11.301, 12.756], [11.17, 13.329], [10.808, 14.304], [10.63, 15.195], [10.843, 15.966], [11.1, 16.764], [11.216, 17.434], [11.014, 18.029], [10.561, 18.271], [10.28, 18.903], [10.325, 19.802], [10.427, 20.288], [10.495, 20.499], [11.11, 20.736], [11.629, 20.893], [11.54, 20.798], [11.256, 20.688], [10.796, 20.259], [10.324, 19.901], [9.847, 19.521], [9.731, 19.282], [9.908, 18.976], [10.242, 18.605], [10.869, 18.317], [11.729, 18.23], [12.343, 18.168], [12.795, 18.022], [13.146, 17.714], [13.906, 17.791], [15.423, 17.535], [16.909, 17.355], [17.218, 16.85], [16.589, 16.196], [15.665, 16.173], [14.503, 16.18], [13.272, 16.092], [12.632, 16.399], [12.507, 16.607], [12.634, 16.285], [12.995, 15.793], [13.94, 15.355], [15.417, 15.183], [16.166, 15.042], [16.821, 15.221], [16.736, 15.199], [16.575, 15.007], [16.714, 14.658], [16.825, 14.037], [17.054, 13.658], [17.356, 13.142], [17.63, 12.898], [18.122, 12.653], [18.752, 12.397], [18.291, 11.829], [17.482, 10.639], [16.398, 9.595], [15.959, 8.671], [15.97, 8.438], [16.144, 9.101], [16.895, 10.159], [17.511, 11.166], [18.235, 11.675], [19.203, 11.962], [19.439, 11.824], [19.337, 11.833], [19.125, 11.973], [18.799, 12.604], [19.34, 12.82], [19.604, 13.081], [19.405, 12.952], [18.668, 11.957], [18.404, 10.91], [17.965, 10.15], [17.302, 9.705], [16.25, 9.386], [16.102, 9.668], [16.076, 10.311], [16.163, 10.939], [15.923, 11.751], [16.705, 12.051], [17.238, 12.192], [17.414, 12.098], [17.015, 11.925], [16.6, 12.282], [15.848, 13.136], [15.891, 14.0], [16.322, 14.47], [16.435, 14.633], [16.797, 14.64], [17.205, 14.504], [17.305, 14.071], [17.748, 13.96], [18.521, 13.86], [19.68, 13.975], [20.939, 14.062], [22.028, 13.695], [22.088, 13.632], [22.264, 14.006], [22.545, 14.033], [23.268, 13.922], [24.17, 13.957], [24.729, 13.932], [24.798, 14.386], [24.401, 14.336], [24.487, 14.142], [25.001, 14.325], [25.493, 15.074], [25.858, 15.551], [25.782, 15.556], [25.607, 16.379], [26.09, 16.934], [26.692, 17.117], [27.274, 17.138], [27.934, 17.574], [28.179, 18.027], [27.919, 18.568], [27.587, 18.707], [27.396, 18.899], [27.105, 19.206], [27.296, 19.333], [27.676, 19.274], [27.872, 19.283], [27.876, 19.14], [27.69, 19.254], [27.232, 19.011], [26.983, 18.848], [26.765, 18.81], [26.335, 18.073], [26.198, 17.028], [26.026, 15.71], [26.238, 14.161], [26.429, 12.753], [26.759, 11.817], [27.147, 11.212], [27.835, 10.825], [29.102, 10.543], [29.902, 9.858], [30.473, 9.077], [30.305, 8.434], [30.443, 7.94], [30.345, 7.725], [30.643, 7.35], [31.93, 6.68], [33.38, 6.775], [34.436, 6.701], [35.176, 6.872], [36.119, 6.778], [36.866, 6.954], [37.499, 7.767], [38.228, 8.797], [39.26, 9.627], [40.098, 10.008], [40.546, 10.49], [40.876, 11.112], [41.397, 11.619], [41.916, 11.739], [42.377, 12.032], [42.923, 12.488], [43.253, 13.418], [43.593, 13.859], [43.913, 13.83], [44.527, 14.227], [45.319, 14.542], [46.036, 14.966], [46.544, 15.906], [46.845, 16.392], [47.244, 17.207], [47.2, 17.647], [46.687, 18.131], [46.207, 18.486], [46.002, 19.383], [46.245, 19.883], [46.986, 19.749], [47.645, 19.536], [47.528, 19.378], [47.824, 19.569], [48.436, 19.97], [48.622, 20.381], [47.99, 20.911], [47.297, 21.488], [46.796, 21.71], [46.657, 22.933], [46.369, 24.577], [46.31, 25.599], [46.252, 26.693], [46.001, 27.998], [45.754, 28.509], [45.819, 28.822], [45.67, 29.497], [45.734, 30.576], [45.921, 31.512], [45.929, 32.582], [46.184, 33.887], [46.563, 34.66], [46.777, 34.362], [46.674, 34.24], [46.596, 33.836], [46.636, 33.29], [46.639, 32.673], [46.153, 32.442], [45.841, 32.932], [46.191, 33.957], [46.574, 34.819], [46.122, 35.698], [45.376, 36.455], [44.436, 36.976], [43.513, 37.468], [42.725, 38.115], [42.415, 38.328], [41.853, 38.718], [41.595, 39.597], [41.937, 40.733], [42.273, 41.586], [42.484, 41.656], [42.581, 41.891], [42.862, 42.237], [42.902, 42.007], [43.09, 41.867], [42.944, 41.95], [43.075, 41.682], [43.289, 41.423], [43.618, 41.558], [44.067, 41.63], [44.311, 41.598], [44.792, 41.249], [44.626, 40.976], [44.424, 40.469], [43.696, 40.389], [43.377, 40.612], [42.764, 40.679], [42.683, 40.806], [42.636, 41.39], [43.05, 41.964], [43.591, 43.049], [43.9, 44.455], [44.421, 45.999], [44.621, 47.222], [44.491, 48.336], [43.773, 49.091], [43.379, 49.857], [43.399, 50.712], [43.105, 51.715], [42.974, 52.169], [42.636, 52.465], [42.357, 52.638], [42.456, 52.247], [42.462, 52.396], [43.314, 52.846], [43.603, 53.229], [43.244, 53.297], [43.128, 53.583], [43.268, 53.46], [43.203, 53.095], [43.248, 53.652], [43.305, 54.457], [42.981, 55.072], [42.68, 55.426], [42.41, 55.221], [42.096, 55.761], [42.037, 56.622], [42.055, 56.936], [41.919, 56.51], [41.864, 55.68], [41.901, 55.318], [42.573, 54.795], [42.819, 54.251], [42.474, 54.341], [42.326, 54.609], [42.153, 54.776], [41.708, 55.116], [41.796, 56.22], [41.838, 57.384], [41.718, 58.053], [41.74, 58.195], [41.901, 58.065], [42.172, 58.049], [42.374, 57.916], [42.693, 58.231], [42.501, 58.192], [42.182, 57.99], [41.529, 58.394], [41.133, 58.829], [40.953, 59.182], [41.009, 58.977], [41.119, 58.832], [41.52, 58.516], [41.653, 58.859], [41.326, 59.554], [41.104, 59.707], [40.68, 59.727], [40.192, 59.415], [39.116, 58.94], [38.498, 58.492], [37.69, 58.377], [37.371, 58.109], [36.75, 57.983], [36.388, 57.886], [36.057, 57.16], [35.963, 56.536], [36.176, 56.287], [36.942, 56.352], [37.754, 56.307], [38.423, 56.039], [38.904, 55.622], [38.947, 55.075], [38.257, 55.201], [37.644, 55.454], [37.101, 56.049], [36.552, 55.774], [36.063, 55.139], [35.625, 53.824], [35.141, 52.972], [34.664, 52.11], [34.783, 51.891], [35.209, 51.72], [35.862, 51.837], [37.291, 52.074], [38.788, 52.23], [40.234, 51.997], [41.049, 51.534], [40.946, 50.891], [40.388, 50.237], [40.041, 49.667], [40.026, 48.932], [40.644, 48.038], [41.1, 46.909], [41.373, 45.944], [41.645, 45.268], [41.863, 44.759], [42.189, 43.921], [42.596, 43.763], [43.412, 43.794], [43.818, 43.727], [43.467, 43.693], [42.928, 43.216], [42.576, 42.935], [42.732, 42.813], [42.837, 42.641], [42.914, 42.357], [43.274, 43.07], [43.976, 43.62], [44.061, 43.701], [43.847, 43.789], [43.119, 44.382], [42.3, 45.337], [41.668, 46.3], [41.165, 47.205], [40.214, 47.465], [39.593, 47.327], [38.946, 46.943], [38.748, 46.782], [38.401, 46.563], [37.585, 46.302], [37.462, 46.412], [37.308, 46.296], [37.179, 46.39]]};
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



function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) { box(); PTS.forEach((_, k) => { const m = mov(k, T, 9); const R = rng(Math.floor(T * 8) * 97 + k); dot(m.p[0] + (R() - 0.5) * 6, m.p[1] + (R() - 0.5) * 6, 13, heat(Math.hypot(...m.v) / 50)); }); }
  if (i === 1) {   // one atom: drag + random kicks
    const cx0 = 540 + 120 * Math.sin(T * 0.9), cy0 = 430 + 60 * Math.sin(T * 1.7), vx = 108 * Math.cos(T * 0.9), vy = 102 * Math.cos(T * 1.7);
    dot(cx0, cy0, 60, C.cyan);
    const k1 = easeOut((u - 0.6) / 0.5); if (k1 > 0) { ctx.globalAlpha = a * k1; arrow2(cx0, cy0, vx * 1.2, vy * 1.2, C.ink, 6); arrow2(cx0 - vx * 0.55, cy0 - vy * 0.55, -vx * 0.8, -vy * 0.8, C.coral, 8); label('friction −γmv', 540, 680, C.coral, 38, 'center'); }
    const k2 = easeOut((u - 2.0) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; const R = rng(Math.floor(T * 5)); for (let q = 0; q < 3; q++) { const ang = R() * 6.28, L = 50 + R() * 70; arrow2(cx0 + Math.cos(ang) * (60 + L + 30), cy0 + Math.sin(ang) * (60 + L + 30), -Math.cos(ang) * L, -Math.sin(ang) * L, C.amber, 6); } label('random kicks R(t)', 540, 250, C.amber, 38, 'center'); }
  }
  if (i === 2) {   // equation
    const k1 = easeOut((u - 0.3) / 0.6);
    formula([['m dv/dt = ', C.ink], ['F', C.cyan], [' − ', C.ink], ['γ m v', C.coral], [' + ', C.ink], ['R(t)', C.amber]], 540, 420, 76, k1); ctx.globalAlpha = a;
    [['forces', C.cyan, 0.0, 1.2], ['friction', C.coral, 0.0, 1.9], ['noise', C.amber, 0.0, 2.6]].forEach(([t1, c, , tin], k) => {
      const kk = easeOut((u - tin) / 0.5); if (kk <= 0) return; ctx.globalAlpha = a * kk; label(t1, [520, 690, 875][k], 510, c, 38, 'center');
    });
  }
  if (i === 3) {   // fluctuation-dissipation balance
    const tilt = 0.25 * Math.exp(-u * 0.9) * Math.cos(u * 4), k = easeOut((u - 0.3) / 0.6); ctx.globalAlpha = a * k;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(540, 620); ctx.lineTo(540, 330); ctx.stroke();
    ctx.save(); ctx.translate(540, 330); ctx.rotate(tilt); ctx.beginPath(); ctx.moveTo(-300, 0); ctx.lineTo(300, 0); ctx.stroke();
    [[-300, 'friction', 'removes energy', C.coral], [300, 'noise', 'adds energy', C.amber]].forEach(([x, t1, t2, c]) => { ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 70, 110); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 110); ctx.stroke(); ctx.fillStyle = c; rr(x - 90, 110, 180, 16, 6); ctx.fill(); tag(t1, x, 175, c, 40); tag(t2, x, 215, C.muted, 28); });
    ctx.restore(); dot(540, 330, 12, C.ink);
    const k2 = easeOut((u - 2.2) / 0.6); if (k2 > 0) { ctx.globalAlpha = a * k2; formula([['⟨R(t) R(t′)⟩ = 2 ', C.ink], ['γ', C.coral], [' m ', C.ink], ['k', C.amber], ['B', C.amber, 'sub'], ['T', C.amber], [' δ(t − t′)', C.ink]], 540, 200, 50); }
  }
  if (i === 4) {   // T relaxation for two gammas
    const x0 = 170, x1 = 930, yt = 220, yb = 700, p = clamp((u - 0.3) / 3.0), Y = v => yb - v / 1.25 * (yb - yt);
    axes(x0, yt, x1 + 10, yb, 'time'); label('temperature', x0 + 14, yt - 10, C.ink, 34);
    ctx.setLineDash([12, 10]); ctx.strokeStyle = C.muted; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, Y(1)); ctx.lineTo(x1, Y(1)); ctx.stroke(); ctx.setLineDash([]);
    poly(s => Y(1 - Math.exp(-2 * 6 * s)), x0, x1, p, C.amber, 6); poly(s => Y(1 - Math.exp(-2 * 0.8 * s)), x0, x1, p, C.coral, 6);
    if (p > 0.4) { label('large γ: fast', x0 + 90, Y(1.1), C.amber, 36); label('small γ: slow', x0 + 420, Y(0.45), C.coral, 36); }
    label('bath T', x1, Y(1) - 14, C.muted, 30, 'right');
  }
  if (i === 5) {   // Brownian path
    const P = DATA.path, n = Math.floor(clamp((u - 0.3) / 4.4) * P.length);
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; P.forEach(q => { mnx = Math.min(mnx, q[0]); mxx = Math.max(mxx, q[0]); mny = Math.min(mny, q[1]); mxy = Math.max(mxy, q[1]); });
    const sc = Math.min(760 / (mxx - mnx), 520 / (mxy - mny)), X = q => 540 + (q[0] - (mnx + mxx) / 2) * sc, Yq = q => 440 + (q[1] - (mny + mxy) / 2) * sc;
    ctx.strokeStyle = 'rgba(56,225,255,0.8)'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath(); for (let j = 0; j < Math.max(1, n); j++) { j ? ctx.lineTo(X(P[j]), Yq(P[j])) : ctx.moveTo(X(P[j]), Yq(P[j])); } ctx.stroke();
    const q = P[Math.max(0, n - 1)]; dot(X(q), Yq(q), 18, C.amber); dot(X(P[0]), Yq(P[0]), 10, C.muted);
  }
  if (i === 6) {   // D vs gamma bars
    const d = DATA.D, x0 = 170, yb = 680, H = 420, mx = 0.12;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 20, yb); ctx.lineTo(940, yb); ctx.stroke();
    label('diffusion coefficient D', x0 - 20, 220, C.cyan, 36);
    d.forEach(([g, D], k) => {
      const kk = easeOut((u - 0.4 - k * 0.35) / 0.6); if (kk <= 0) return; const h = H * D / mx * kk, x = x0 + k * 150;
      ctx.fillStyle = k === 0 ? C.muted : C.cyan; rr(x, yb - h, 100, h, 10); ctx.fill();
      tag(k === 0 ? 'NVE' : 'γ=' + g, x + 50, yb + 46, k === 0 ? C.muted : C.ink, 32);
    });
    if (u > 2.8) label('strong friction = slow motion', 930, 290, C.coral, 34, 'right');
  }
  if (i === 7) {   // uses
    card(40, 320, 320, 220, C.cyan, 'sampling', 'robust NVT', easeBack((u - 0.3) / 0.5), 'always ergodic');
    card(380, 320, 320, 220, C.amber, 'implicit', 'solvent', easeBack((u - 0.8) / 0.5), 'bath = water');
    card(720, 320, 320, 220, C.coral, 'local', 'every atom', easeBack((u - 1.3) / 0.5), 'no global ringing');
  }
  if (i === 8) {   // BAOAB
    const L = [['B', 'kick', C.cyan], ['A', 'drift', C.ink], ['O', 'bath', C.amber], ['A', 'drift', C.ink], ['B', 'kick', C.cyan]];
    const lit = Math.floor(clamp((u - 1.0) / 3.0) * 5.999);
    L.forEach(([t1, t2, c], k) => {
      const kk = easeBack((u - 0.2 - k * 0.15) / 0.45); if (kk <= 0) return; const x = 90 + k * 185, y = 340;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = k === lit && u > 1 ? 'rgba(56,225,255,0.25)' : 'rgba(13,24,48,0.92)'; rr(x, y, 160, 180, 22); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      tag(t1, x + 80, y + 105, c, 92); tag(t2, x + 80, y + 230, C.muted, 32); ctx.restore();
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
      textBlock([[['Langevin', C.amber], [' dynamics', C.ink]]], { y: 900, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 3.5', C.muted]]], { y: 1010, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Friction', C.coral], [' plus ', C.ink], ['random kicks', C.amber]], 'on every atom'], { y: HY, u }); break;
    case 2: textBlock([[['Newton', C.cyan], [' plus friction', C.ink]], [['plus ', C.ink], ['noise', C.amber]]], { y: HY, u }); break;
    case 3: textBlock([[['Noise', C.amber], [' and ', C.ink], ['friction', C.coral]], 'must balance'], { y: HY, u }); break;
    case 4: textBlock([[['γ', C.amber], [' sets how fast', C.ink]], 'heat flows in'], { y: HY, u }); break;
    case 5: textBlock([[['Strong friction', C.ink], [':', C.ink]], [['Brownian', C.cyan], [' motion', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['But friction ', C.ink], ['slows', C.coral]], 'the real dynamics'], { y: HY, u }); break;
    case 7: textBlock(['Robust, local,', [['always ', C.ink], ['ergodic', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Integrate with ', C.ink], ['BAOAB', C.amber]]], { y: HY + 30, u }); break;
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

  // sfx (lesson 3.5)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 14; k++) noiseHit(t0 + 8.0 + k * 0.27, { type: 'bandpass', f: 1500 + 400 * (k % 3), q: 3, peak: 0.07, a: 0.003, r: 0.08, out: sfx });
  [13.2, 13.9, 14.6].forEach((s, k) => tone('sine', 520 + k * 140, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, f2: 780 + k * 140, ft: 0.06, out: sfx }));
  tone('sine', 400, t0 + 18.3, { a: 0.003, r: 1.5, peak: 0.1, f2: 380, ft: 1.5, out: sfx });
  tone('sine', 300, t0 + 24.3, { a: 1.5, hold: 0, r: 0.4, peak: 0.06, f2: 600, ft: 1.8, out: sfx });
  for (let k = 0; k < 20; k++) noiseHit(t0 + 30.4 + k * 0.22, { type: 'bandpass', f: 2200, q: 4, peak: 0.04, a: 0.002, r: 0.05, out: sfx });
  [36.4, 36.75, 37.1, 37.45, 37.8].forEach((s, k) => tone('sine', 700 - k * 80, t0 + s, { a: 0.003, r: 0.25, peak: 0.12, out: sfx }));
  [42.3, 42.8, 43.3].forEach((s, k) => tone('sine', 520 + k * 130, t0 + s, { a: 0.003, r: 0.3, peak: 0.15, out: sfx }));
  for (let k = 0; k < 5; k++) tone('sine', 500 + 90 * k, t0 + 49.0 + k * 0.6, { a: 0.003, r: 0.25, peak: 0.13, out: sfx });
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
    dl.href = URL.createObjectURL(blob); dl.download = `langevin.${ext}`;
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
