// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 0.5, lerp(44, 28, easeOut(u / 5.5))), look: V3(0, -2.5, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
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
// LJ curve frame for shots 6-8
const RMIN = Math.pow(2, 1 / 6), RC = 2.0;
const LJV = r => 4 * (Math.pow(r, -12) - Math.pow(r, -6));
const PX = r => 150 + (r - 0.9) / (2.7 - 0.9) * 800, PY = v => 470 - v * 190;

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;   // global time, for the oscillation
  if (i === 1) {   // energy bar: KE + PE = constant
    const ke = Math.pow(Math.sin(T * 2.4), 2), x0 = 170, x1 = 910, y = 520, h = 90, xs = x0 + ke * (x1 - x0);
    ctx.fillStyle = C.cyan; rr(x0, y, Math.max(1, xs - x0), h, 16); ctx.fill();
    ctx.fillStyle = C.coral; rr(xs, y, Math.max(1, x1 - xs), h, 16); ctx.fill();
    ctx.strokeStyle = C.amber; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0, y - 30); ctx.lineTo(x0, y - 44); ctx.lineTo(x1, y - 44); ctx.lineTo(x1, y - 30); ctx.stroke();
    tag('total', 540, y - 62, C.amber, 40); tag('kinetic', x0, y + h + 56, C.cyan, 38, 'left'); tag('potential', x1, y + h + 56, C.coral, 38, 'right');
  }
  if (i === 2) {   // KE, PE and total over time
    const x0 = 150, x1 = 930, yb = 760, yt = 440, Y = e => yb - e * (yb - yt) * 0.9, p = clamp((u - 0.4) / 4.4), tt = s => 6 * 2 + 0.4 + s * 4.4 * 1.0;
    axes(x0, yt - 20, x1 + 10, yb, 'time');
    poly(s => Y(Math.pow(Math.sin(tt(s) * 2.4), 2)), x0, x1, p, C.cyan, 5);
    poly(s => Y(Math.pow(Math.cos(tt(s) * 2.4), 2)), x0, x1, p, C.coral, 5);
    poly(s => Y(1), x0, x1, p, C.amber, 8);
    if (p > 0.95) { tag('total', x1, Y(1) - 20, C.amber, 38, 'right'); }
  }
  if (i === 3) {   // flat vs drifting total energy
    const x0 = 150, x1 = 930, yb = 760, yt = 280, p = clamp((u - 0.4) / 4.0);
    axes(x0, yt, x1 + 10, yb, 'time');
    poly(s => 600 + 4 * Math.sin(s * 120), x0, x1, p, C.cyan, 7);
    poly(s => 600 - s * 280 + 10 * Math.sin(s * 80), x0, x1, p, C.coral, 7);
    if (p > 0.95) { tag('good', x1, 660, C.cyan, 42, 'right'); tag('bad', x1, 300, C.coral, 42, 'right'); }
  }
  if (i === 4) {   // cause 1: big steps overshoot
    const x0 = 150, x1 = 930, yc = 520, A = 170, p = clamp((u - 0.5) / 4.0);
    axes(x0, 300, x1 + 10, 740, 'time');
    poly(s => yc - A * Math.sin(s * 5 * Math.PI), x0, x1, 1, 'rgba(255,194,75,0.55)', 4);
    let x = 0, v = 1; const h = 1.5, pts = [[0, 0]]; for (let k = 1; k <= 10; k++) { v -= h * x; x += h * v; pts.push([k * h / (5 * Math.PI), x]); }
    const vis = pts.filter(q => q[0] <= p);
    ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, 300, x1 - x0 + 30, 460); ctx.clip();
    ctx.strokeStyle = C.coral; ctx.fillStyle = C.coral; ctx.lineWidth = 5; ctx.beginPath(); vis.forEach(([s, xx], k) => { const X = x0 + s * (x1 - x0), Yv = yc - A * xx; k ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }); ctx.stroke();
    vis.forEach(([s, xx]) => { ctx.beginPath(); ctx.arc(x0 + s * (x1 - x0), yc - A * xx, 11, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }
  if (i >= 5 && i <= 7) {   // LJ curve shots
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(150, 250); ctx.lineTo(150, 720); ctx.moveTo(150, PY(0)); ctx.lineTo(960, PY(0)); ctx.stroke();
    tag('r', 975, PY(0) + 13, C.muted, 40, 'left');
    ctx.save(); ctx.beginPath(); ctx.rect(140, 250, 840, 480); ctx.clip();
    if (i === 5) {   // force must equal minus the slope
      poly(s => PY(LJV(0.9 + s * 1.8)), 150, 950, 1, C.amber, 6);
      const r = 1.08 + 0.55 * (0.5 - 0.5 * Math.cos(u * 0.9)), h = 1e-4, slope = (LJV(r + h) - LJV(r - h)) / (2 * h);
      const x = PX(r), y = PY(LJV(r)), dxdr = 800 / 1.8, dydv = -190;
      const tx = 110, ty = slope * (tx / dxdr) * dydv;
      ctx.strokeStyle = 'rgba(242,245,250,0.8)'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(x - tx, y - ty); ctx.lineTo(x + tx, y + ty); ctx.stroke(); ctx.setLineDash([]);
      const F = -slope, fl = Math.max(-260, Math.min(260, F * 70));
      arrow2(x, y - 60, fl, 0, C.cyan);
      const kb = easeOut((u - 3.0) / 0.5);
      if (kb > 0) { ctx.globalAlpha = a * kb; arrow2(x, y - 120, -fl * 0.6 + 60, 0, C.coral); tag('bug', x - fl * 0.3 + 30, y - 148, C.coral, 36); ctx.globalAlpha = a; }
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    } else {
      const shift = i === 7 ? easeOut((u - 0.8) / 1.0) * LJV(RC) : 0;
      poly(s => { const r = 0.9 + s * 1.8; return PY(r < RC ? LJV(r) - shift : 0); }, 150, 950, 1, C.amber, 6);
      const xc = PX(RC);
      ctx.strokeStyle = C.muted; ctx.setLineDash([8, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xc, 260); ctx.lineTo(xc, 720); ctx.stroke(); ctx.setLineDash([]);
      tag('rc', xc + 12, 300, C.muted, 36, 'left');
      if (i === 6) {
        const jump = Math.abs(PY(LJV(RC)) - PY(0)); ctx.strokeStyle = C.coral; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(xc, PY(LJV(RC))); ctx.lineTo(xc, PY(0)); ctx.stroke();
        const r = 1.5 + 1.0 * clamp((u - 0.8) / 3.2), x = PX(r), y = PY(r < RC ? LJV(r) : 0);
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
        const fl = clamp((u - (0.8 + 3.2 * (RC - 1.5))) / 0.15) * clamp(1 - (u - (0.8 + 3.2 * (RC - 1.5)) - 0.15) / 0.8);
        if (fl > 0) { ctx.globalAlpha = a * fl; ctx.fillStyle = C.coral; ctx.beginPath(); ctx.arc(xc, PY(0) - jump / 2, 46, 0, Math.PI * 2); ctx.fill(); tag('jump!', xc, PY(0) - jump / 2 - 64, C.coral, 44); ctx.globalAlpha = a; }
      }
    }
    ctx.restore();
  }
  if (i === 8) {   // checklist
    [['NVE run', 0.6], ['Flat energy', 1.6], ['Force check', 2.6]].forEach(([txt, t0], k) => {
      const kk = easeBack((u - t0) / 0.5), y = 330 + k * 150; if (kk <= 0) return;
      ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(270, y, 44 * Math.min(kk, 1.2), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#04101F'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(250, y + 2); ctx.lineTo(264, y + 16); ctx.lineTo(292, y - 14); ctx.stroke();
      tag(txt, 350, y + 22, C.ink, 64, 'left');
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
      textBlock(['How do you know', [['it is ', C.ink], ['right?', C.cyan]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.6', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Kinetic', C.cyan], [' and ', C.ink], ['potential', C.coral]], 'trade places'], { y: HY, u }); break;
    case 2: textBlock([[['Their ', C.ink], ['sum', C.amber], [' stays constant', C.ink]]], { y: HY + 40, u }); break;
    case 3: textBlock([[['Drift', C.coral], [' means something', C.ink]], 'is wrong'], { y: HY, u }); break;
    case 4: textBlock([[['Cause 1: ', C.muted]], [['time step ', C.ink], ['too big', C.coral]]], { y: HY, u }); break;
    case 5: textBlock([[['Cause 2: ', C.muted]], [['force ', C.cyan], ['≠ −slope', C.ink]]], { y: HY, u }); break;
    case 6: textBlock([[['Cause 3: ', C.muted]], [['a ', C.ink], ['jump', C.coral], [' at the cutoff', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['Fix: ', C.cyan], ['shift so', C.ink]], [['V(rc) = 0', C.amber]]], { y: HY, u }); break;
    case 8: textBlock([[['Always ', C.ink], ['check first', C.cyan]]], { y: HY + 40, u, tin: 0.3 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
