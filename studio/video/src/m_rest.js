// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 3, lerp(40, 25, easeOut(u / 5.5))), look: V3(0, -2.6, 0) }),
  u => ({ pos: V3(0, 3, 24), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 2, 23), look: V3(0, -2.0, 0) }),
  u => ({ pos: V3(0, 2, 25), look: V3(0, -2.2, 0) }),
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
// samples for the histograms
const HR = rng(77), NS = 3000;
const SV = Array.from({ length: NS }, () => { const x = gauss(HR), y = gauss(HR), z = gauss(HR); return [x, Math.hypot(x, y, z)]; });
const MB = (v, s2 = 1) => 4 * Math.PI * Math.pow(1 / (2 * Math.PI * s2), 1.5) * v * v * Math.exp(-v * v / (2 * s2));
const GA = (v, s2 = 1) => Math.exp(-v * v / (2 * s2)) / Math.sqrt(2 * Math.PI * s2);
function histo(vals, lo, hi, nb) { const h = new Array(nb).fill(0), w = (hi - lo) / nb; vals.forEach(v => { const k = Math.floor((v - lo) / w); if (k >= 0 && k < nb) h[k]++; }); return h.map(c => c / (vals.length * w)); }
const H_SPEED = histo(SV.map(s => s[1]), 0, 4.5, 24), H_VX = histo(SV.map(s => s[0]), -4, 4, 28);
const RELAX_T = SV.map(() => HR());   // each sample relaxes at its own moment
function frame(x0, y0, x1, y1, xl) { axes(x0, y0, x1, y1, xl); }
function bars(x0, x1, yb, hist, lo, hi, sy, color, p) {
  const nb = hist.length, w = (x1 - x0) / nb; ctx.fillStyle = color;
  hist.forEach((h, k) => { const g = clamp(p * 1.4 - k / nb * 0.4); const bh = h * sy * g; rr(x0 + k * w + 2, yb - bh, w - 4, Math.max(0.01, bh), 4); ctx.fill(); });
}
function curve(f, x0, x1, lo, hi, yb, sy, color, p, w = 6) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath();
  for (let s = 0; s <= p + 1e-9; s += 0.005) { const v = lo + s * (hi - lo), X = x0 + s * (x1 - x0), Yv = yb - f(v) * sy; s ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }
  ctx.stroke();
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const X0 = 140, X1 = 940, YB = 760;
  if (i === 2) {
    frame(X0, 280, X1 + 10, YB, 'speed');
    ctx.globalAlpha = a * 0.85; bars(X0, X1, YB, H_SPEED, 0, 4.5, 700, C.cyan, clamp((u - 0.4) / 2.2)); ctx.globalAlpha = a;
    curve(v => MB(v), X0, X1, 0, 4.5, YB, 700, C.amber, clamp((u - 2.8) / 1.4));
  }
  if (i === 3) {
    frame(X0, 280, X1 + 10, YB, 'velocity in x');
    const xz = X0 + (X1 - X0) / 2; ctx.strokeStyle = 'rgba(143,163,199,.5)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(xz, 300); ctx.lineTo(xz, YB); ctx.stroke(); ctx.setLineDash([]);
    tag('0', xz, YB + 44, C.muted, 34);
    ctx.globalAlpha = a * 0.85; bars(X0, X1, YB, H_VX, -4, 4, 1050, C.cyan, clamp((u - 0.4) / 2.2)); ctx.globalAlpha = a;
    curve(v => GA(v), X0, X1, -4, 4, YB, 1050, C.amber, clamp((u - 2.8) / 1.4));
  }
  if (i === 4) {
    frame(X0, 280, X1 + 10, YB, 'speed');
    const p = clamp((u - 0.4) / 2.0);
    curve(v => MB(v, 1.0), X0, X1, 0, 4.5, YB, 700, C.cyan, p);
    curve(v => MB(v, 0.25), X0, X1, 0, 4.5, YB, 700 * 0.62, C.coral, clamp((u - 1.4) / 2.0));
    const k = easeOut((u - 3.0) / 0.5); if (k > 0) { ctx.globalAlpha = a * k; tag('light', X0 + 0.42 * (X1 - X0), YB - MB(1.414) * 700 - 24, C.cyan, 44, 'left'); tag('heavy', X0 + 0.16 * (X1 - X0), YB - MB(0.707, 0.25) * 434 - 24, C.coral, 44, 'center'); }
  }
  if (i === 7) {   // gauge: scale to exact T
    const cx0 = 540, cy0 = 640, R = 300, ang = T => Math.PI + (T - 0.6) / 0.8 * Math.PI;
    ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(cx0, cy0, R, Math.PI, 2 * Math.PI); ctx.stroke();
    ctx.strokeStyle = C.cyan; ctx.beginPath(); ctx.arc(cx0, cy0, R, ang(0.97), ang(1.03)); ctx.stroke();
    const T = lerp(1.12, 1.0, ease((u - 1.4) / 1.6)), th = ang(T);
    ctx.strokeStyle = C.amber; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx0 + Math.cos(th) * (R - 40), cy0 + Math.sin(th) * (R - 40)); ctx.stroke();
    ctx.fillStyle = C.amber; ctx.beginPath(); ctx.arc(cx0, cy0, 22, 0, Math.PI * 2); ctx.fill();
    tag('target', cx0, cy0 - R - 40, C.cyan, 38);
    tag('T = ' + T.toFixed(2), cx0, cy0 + 90, C.amber, 72);
    const kf = easeOut((u - 0.6) / 0.5); if (kf > 0) { ctx.globalAlpha = a * kf; tag('× √(T_target / T)', cx0, 230, C.ink, 56); }
  }
  if (i === 8) {   // relaxation from one speed to Maxwell-Boltzmann
    frame(X0, 280, X1 + 10, YB, 'speed');
    const k = clamp((u - 0.6) / 3.6), v0 = Math.sqrt(3);
    const vals = SV.map((s, j) => (RELAX_T[j] < ease(k) ? s[1] : v0));
    ctx.globalAlpha = a * 0.85; bars(X0, X1, YB, histo(vals, 0, 4.5, 24), 0, 4.5, 700 * 0.35, C.cyan, 1); ctx.globalAlpha = a;
    const kc = easeOut((u - 3.6) / 0.6); if (kc > 0) { ctx.globalAlpha = a * kc; curve(v => MB(v), X0, X1, 0, 4.5, YB, 700 * 0.35, C.amber, 1); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['How fast should', [['atoms ', C.cyan], ['move?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 2.3', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Temperature', C.amber], [' is', C.ink]], 'just motion'], { y: HY, u }); break;
    case 2: textBlock(['Speeds follow a', [['Maxwell–Boltzmann', C.amber], [' curve', C.ink]]], { y: HY, u }); break;
    case 3: textBlock([[['Each direction: a', C.ink]], [['Gaussian', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['Heavy', C.coral], [' atoms move', C.ink]], 'slower'], { y: HY, u }); break;
    case 5: textBlock([[['1. ', C.muted], ['Draw random', C.ink]], [['Gaussian', C.amber], [' velocities', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['2. ', C.muted], ['Remove the', C.ink]], [['overall ', C.ink], ['drift', C.amber]]], { y: HY, u }); break;
    case 7: textBlock([[['3. ', C.muted], ['Scale to the', C.ink]], [['exact ', C.ink], ['temperature', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Any', C.cyan], [' start relaxes', C.ink]], 'to this curve'], { y: HY, u, tin: 0.4 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
