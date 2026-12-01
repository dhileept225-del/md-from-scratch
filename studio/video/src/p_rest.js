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
const AT = Array.from({ length: NAT }, (_, i) => ({ p: [PR(), PR()], v: [(PR() - 0.5) * 0.16, (PR() - 0.5) * 0.16], c: i % 3 ? C.cyan : C.coral }));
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
const WALK = (() => { const R = rng(9), o = [[0.5, 0.5]]; let x = 0.5, y = 0.5, vx = 0.06, vy = 0.03; for (let i = 0; i < 260; i++) { vx += (R() - 0.5) * 0.03; vy += (R() - 0.5) * 0.03; vx *= 0.98; vy *= 0.98; x += vx * 0.6; y += vy * 0.6; o.push([x, y]); } return o; })();

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) grid(540, 380, 150, 5, T, () => 1);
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
    if (snap) { const ks = easeOut((u - 2.8) / 0.4); ctx.globalAlpha = a * (1 - 0.7 * ks); dot(x0 + 1.3 * Lp, y, 22, 'rgba(255,194,75,0.5)'); ctx.globalAlpha = a; ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(x0 + 1.3 * Lp, y - 40); ctx.quadraticCurveTo(x0 + 0.8 * Lp, y - 260, x0 + 0.3 * Lp, y - 40); ctx.stroke(); ctx.setLineDash([]); tag('− L', x0 + 0.8 * Lp, y - 170, C.amber, 48); }
    tag(snap ? 'x = 0.3 L' : 'x = ' + xv.toFixed(1) + ' L', 540, 430, C.ink, 56);
  }
  if (i === 5) {   // minimum image
    const S = 230, ox = 540 - S / 2, oy = 470 - S / 2, A = [0.88, 0.45], B = [0.12, 0.55];
    ctx.save(); ctx.globalAlpha = a; [-1, 0, 1].forEach(gx => [-1, 0, 1].forEach(gy => { const px = ox + gx * S, py = oy + gy * S; ctx.globalAlpha = a * (gx || gy ? 0.38 : 1); ctx.strokeStyle = C.cyan; ctx.lineWidth = gx || gy ? 2 : 4; ctx.strokeRect(px, py, S, S); dot(px + A[0] * S, py + A[1] * S, 13, C.amber); dot(px + B[0] * S, py + B[1] * S, 13, C.coral); })); ctx.restore();
    const ax = ox + A[0] * S, ay = oy + A[1] * S, bx = ox + B[0] * S, by = oy + B[1] * S, bix = ox + (B[0] + 1) * S;
    const k1 = easeOut((u - 0.8) / 0.5), k2 = easeOut((u - 2.4) / 0.5);
    if (k1 > 0) { ctx.globalAlpha = a * k1 * (1 - 0.6 * k2); ctx.strokeStyle = C.coral; ctx.lineWidth = 4; ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]); tag('✗ far', (ax + bx) / 2, ay - 26, C.coral, 40); }
    if (k2 > 0) { ctx.globalAlpha = a * k2; ctx.strokeStyle = C.cyan; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bix, by); ctx.stroke(); tag('✓ near', (ax + bix) / 2, ay - 30, C.cyan, 40); }
  }
  if (i === 6) {   // cutoff vs half box
    const S = 230, ox = 540 - S / 2, oy = 470 - S / 2, rc = lerp(0.3, 0.68, ease((u - 0.6) / 3.0)), bad = rc > 0.5;
    [-1, 0, 1].forEach(gx => [-1, 0, 1].forEach(gy => { const px = ox + gx * S, py = oy + gy * S, cen = !gx && !gy; ctx.globalAlpha = a * (cen ? 1 : 0.38); ctx.strokeStyle = C.cyan; ctx.lineWidth = cen ? 4 : 2; ctx.strokeRect(px, py, S, S); dot(px + S / 2, py + S / 2, 12, C.amber);
      ctx.strokeStyle = bad ? C.coral : C.amber; ctx.lineWidth = cen ? 4 : 2; ctx.beginPath(); ctx.arc(px + S / 2, py + S / 2, rc * S, 0, Math.PI * 2); ctx.stroke(); }));
    ctx.globalAlpha = a; tag('rc = ' + rc.toFixed(2) + ' L', 540, 240, bad ? C.coral : C.amber, 54);
    if (bad) tag('sees its own copy!', 540, 820, C.coral, 44);
  }
  if (i === 7) {   // wrapped vs unwrapped trajectory
    const n = Math.floor(clamp((u - 0.4) / 4.4) * (WALK.length - 1));
    [[300, 'wrapped', true], [780, 'unwrapped', false]].forEach(([cx0, lab, wr]) => {
      const S = 280, ox = cx0 - S / 2, oy = 470 - S / 2;
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; ctx.strokeRect(ox, oy, S, S);
      tag(lab, cx0, oy - 30, wr ? C.coral : C.cyan, 42);
      ctx.save(); if (!wr) { ctx.beginPath(); ctx.rect(cx0 - 250, 220, 500, 560); ctx.clip(); }
      ctx.strokeStyle = wr ? C.coral : C.amber; ctx.lineWidth = 3; ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        let [x, y] = WALK[k]; if (wr) { x = fract(x); y = fract(y); }
        const X = ox + x * S, Yv = oy + y * S;
        if (k === 0) ctx.moveTo(X, Yv); else if (wr) { const [px, py] = WALK[k - 1]; if (Math.floor(px) !== Math.floor(x + Math.floor(WALK[k][0])) || Math.floor(WALK[k][0]) !== Math.floor(px) || Math.floor(WALK[k][1]) !== Math.floor(py)) ctx.moveTo(X, Yv); else ctx.lineTo(X, Yv); } else ctx.lineTo(X, Yv);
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
