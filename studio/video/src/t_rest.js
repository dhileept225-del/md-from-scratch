// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 0.5, lerp(44, 28, easeOut(u / 5.5))), look: V3(0, -2.5, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => { const s = u > BOOM - 24 ? 0.5 * Math.sin(u * 40) * Math.exp(-3 * (u - (BOOM - 24))) : 0; return { pos: V3(s, s * 0.6, 26), look: V3(s, -5.1, 0) }; },
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 22), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.5, 0) }),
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

// ---------- 2D plots ----------
const PL = { x0: 120, x1: 960, yc: 600, amp: 100, top: 430, bot: 770 };
const TX = tau => PL.x0 + tau / TAU_MAX * (PL.x1 - PL.x0);
const TY = x => PL.yc - x * PL.amp;
function axes(a) {
  ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(PL.x0, PL.top); ctx.lineTo(PL.x0, PL.bot); ctx.moveTo(PL.x0, PL.yc); ctx.lineTo(PL.x1 + 10, PL.yc); ctx.stroke();
  ctx.fillStyle = C.muted; ctx.font = `500 34px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText('time', PL.x1 + 10, PL.yc + 44);
}
function clipPlot() { ctx.beginPath(); ctx.rect(PL.x0 - 10, PL.top - 10, PL.x1 - PL.x0 + 40, PL.bot - PL.top + 20); ctx.clip(); }
function trueCurve(tauEnd, alpha, width = 4) {
  ctx.save(); clipPlot(); ctx.globalAlpha *= alpha; ctx.strokeStyle = C.amber; ctx.lineWidth = width; ctx.beginPath();
  for (let tau = 0; tau <= tauEnd; tau += 0.03) { const x = TX(tau), y = TY(Math.sin(tau)); tau ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function runDots(pts, tn, color, r) {
  ctx.save(); clipPlot(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 4; ctx.beginPath();
  const vis = pts.filter(([tau]) => tau <= tn + 1e-9);
  vis.forEach(([tau, x], i) => { const X = TX(tau), Yv = TY(x); i ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }); ctx.stroke();
  vis.forEach(([tau, x]) => { ctx.beginPath(); ctx.arc(TX(tau), TY(x), r, 0, Math.PI * 2); ctx.fill(); });
  ctx.restore();
}
function drawPlots(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3);
  const aPlot = winAlpha(6, 36, t);
  ctx.save();
  if (i >= 1 && i <= 5 && aPlot > 0) {
    axes(aPlot); ctx.globalAlpha = aPlot;
    if (i === 1) {
      trueCurve(tauNow(u), 1, 6);
      const kb = easeOut((u - 3.0) / 0.5) * clamp((5.9 - u) / 0.3);
      if (kb > 0) {   // period bracket between two peaks
        ctx.globalAlpha = aPlot * kb; const x1 = TX(Math.PI / 2), x2 = TX(Math.PI / 2 + 2 * Math.PI), y = TY(1) - 30;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1, y + 12); ctx.lineTo(x1, y); ctx.lineTo(x2, y); ctx.lineTo(x2, y + 12); ctx.stroke();
        ctx.fillStyle = C.ink; ctx.font = `700 44px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('10 fs', (x1 + x2) / 2, y - 16);
      }
    } else if (i <= 4) {
      trueCurve(TAU_MAX, 0.45, 4);
      runDots(RUNS[i], tauNow(u), i === 2 ? C.cyan : C.coral, i === 2 ? 6 : 11);
    } else {   // shot 6: 15 steps across one vibration
      const per = 2 * Math.PI, sc = TAU_MAX / per;   // stretch one period across the plot
      ctx.save(); clipPlot(); ctx.strokeStyle = C.amber; ctx.lineWidth = 5; ctx.beginPath();
      for (let s = 0; s <= per; s += 0.02) { const X = TX(s * sc), Yv = TY(Math.sin(s)); s ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); } ctx.stroke(); ctx.restore();
      const n = Math.floor(clamp((u - 0.5) / 3.2) * 15.999);
      ctx.fillStyle = C.cyan; for (let k = 0; k <= Math.min(n, 15); k++) { const s = k / 15 * per; ctx.beginPath(); ctx.arc(TX(s * sc), TY(Math.sin(s)), 10, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  if (i === 7) {   // cost bars
    ctx.globalAlpha = a;
    [[C.cyan, '1 fs', 1, 380], [C.amber, '2 fs', 2, 560]].forEach(([c, lab, f, y]) => {
      const p = clamp((u - 0.6) * f / 4.4);
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(260, y, 560, 56, 28); ctx.fill();
      ctx.fillStyle = c; rr(260, y, Math.max(56, 560 * p), 56, 28); ctx.fill();
      ctx.font = `700 46px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = c; ctx.fillText(lab, 235, y + 44);
      ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = `700 42px ${FONT}`;
      ctx.fillText(Math.round(p * 1e6 / f).toLocaleString('en-US'), 540, y + 110);
    });
    ctx.font = `500 34px ${FONT}`; ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.fillText('steps for 1 ns', 540, 300);
  }
  if (i === 8) {   // energy check
    ctx.globalAlpha = a; const X0 = 140, X1 = 940, Yc = 560;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, 330); ctx.lineTo(X0, 760); ctx.lineTo(X1 + 10, 760); ctx.stroke();
    const p = clamp((u - 0.5) / 3.8);
    [[C.cyan, s => 0.6 * Math.sin(s * 90) * 0.6, 'small Δt'], [C.coral, s => -s * 260 + 8 * Math.sin(s * 70), 'big Δt']].forEach(([c, f, lab]) => {
      ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath();
      for (let s = 0; s <= p; s += 0.004) { const X = X0 + 10 + s * (X1 - X0 - 20), Yv = Yc + f(s); s ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); }
      ctx.stroke();
      if (p > 0.95) { ctx.fillStyle = c; ctx.font = `700 40px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText(lab, X1, Yc + f(1) + (c === C.cyan ? 60 : -24)); }
    });
  }
  ctx.restore();
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

const HY = 872;
function shotText(t) {
  drawPlots(t);
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['How big should', [['each ', C.ink], ['step', C.cyan], [' be?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.4', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock(['Atoms vibrate', [['very ', C.ink], ['fast', C.amber]]], { y: HY, u }); break;
    case 2: textBlock([[['Small', C.cyan], [' steps follow', C.ink]], 'every wiggle'], { y: HY, u }); break;
    case 3: textBlock([[['Big', C.coral], [' steps miss', C.ink]], 'the wiggles'], { y: HY, u }); break;
    case 4: textBlock([[['Too big: the', C.ink]], [['simulation ', C.ink], ['explodes', C.coral]]], { y: HY, u, tin: 0.6 }); break;
    case 5: textBlock([[['Use ', C.ink], ['10–20 steps', C.cyan]], 'per vibration'], { y: HY, u }); break;
    case 6: textBlock(['Hydrogen vibrations', [['set ', C.ink], ['Δt ≈ 1 fs', C.amber]]], { y: HY, u }); break;
    case 7: textBlock([[['Smaller', C.cyan], [' steps cost more', C.ink]]], { y: HY + 40, u }); break;
    case 8: textBlock([[['Check: ', C.ink], ['energy', C.cyan]], 'stays flat'], { y: HY, u }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
