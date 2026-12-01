// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 0.5, lerp(42, 28, easeOut(u / 5.5))), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 24), look: V3(0, -1.0, 0) }),
  u => ({ pos: V3(0, 0, lerp(27, 30, u / 6)), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 30), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 22), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0, 30), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 30), look: V3(0, -1.5, 0) }),
  u => ({ pos: V3(0, 0, 25), look: V3(0, -1.6, 0) }),
  u => ({ pos: V3(0, 1.0, lerp(31, 28, u / 6)), look: V3(0, -0.6, 0) }),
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

// ---------- energy plots ----------
const E_EU = Array.from({ length: 61 }, (_, n) => Math.pow(1 + 0.15 * 0.15, n));
const E_VV = (() => { let x = [R0, 0], v = [0, R0], a = [-R0, 0], dt = 0.15; const E0 = R0 * R0; const o = [1]; for (let i = 0; i < 60; i++) { v = [v[0] + 0.5 * a[0] * dt, v[1] + 0.5 * a[1] * dt]; x = [x[0] + v[0] * dt, x[1] + v[1] * dt]; a = [-x[0], -x[1]]; v = [v[0] + 0.5 * a[0] * dt, v[1] + 0.5 * a[1] * dt]; o.push((v[0] ** 2 + v[1] ** 2 + x[0] ** 2 + x[1] ** 2) / E0); } return o; })();
function energyPlot(u, both) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  const X0 = 150, X1 = 930, Yb = 760, Yt = 330, emax = 4.2, Y = e => Yb - (e / emax) * (Yb - Yt);
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(X0, Yt - 20); ctx.lineTo(X0, Yb); ctx.lineTo(X1 + 10, Yb); ctx.stroke();
  ctx.setLineDash([10, 10]); ctx.strokeStyle = 'rgba(242,245,250,0.35)'; ctx.beginPath(); ctx.moveTo(X0, Y(1)); ctx.lineTo(X1, Y(1)); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = C.muted; ctx.font = `500 34px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('energy', X0 + 14, Yt - 4); ctx.textAlign = 'right'; ctx.fillText('time', X1 + 10, Yb + 44);
  const p = clamp((u - 0.5) / 3.6), n = Math.floor(p * 60);
  const line = (arr, c) => { ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.beginPath(); for (let i = 0; i <= n; i++) { const X = X0 + i / 60 * (X1 - X0), Yv = Y(arr[i]); i ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); } ctx.stroke(); };
  line(E_EU, C.coral);
  if (both) line(E_VV, C.cyan);
  if (p > 0.97) {
    ctx.font = `700 42px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillStyle = C.coral; ctx.fillText('Euler', X1, Y(E_EU[60]) - 24);
    if (both) { ctx.fillStyle = C.cyan; ctx.fillText('Verlet', X1, Y(1) + 60); }
  }
  ctx.restore();
}
function lbl(txt, p, color, dx, dy, a) { if (!p || a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.font = `700 44px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 14; ctx.fillText(txt, p.x + dx, p.y + dy); ctx.restore(); }

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['Which update rule', [['should ', C.ink], ['MD', C.cyan], [' use?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.5', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Euler', C.coral], [': follow the', C.ink]], 'current velocity'], { y: HY, u }); break;
    case 2: textBlock(['Each step drifts', [['a little ', C.ink], ['outward', C.coral]]], { y: HY, u }); break;
    case 3: energyPlot(u, false); textBlock([[['Energy keeps ', C.ink], ['growing', C.coral]]], { y: HY + 40, u, tin: 0.6 }); break;
    case 4: {
      const ph = u < 1.0 ? -1 : u < 2.2 ? 0 : u < 3.6 ? 1 : 2, c = k => ph === k ? (k === 1 ? C.cyan : C.amber) : 'rgba(143,163,199,0.55)';
      textBlock([[['½ kick', c(0)], ['  →  ', C.muted], ['move', c(1)], ['  →  ', C.muted], ['½ kick', c(2)]]], { y: 175, size: 72, u, tin: 0.2 });
      textBlock([[['Velocity ', C.cyan], ['Verlet', C.cyan]]], { y: HY + 40, u, tin: 0.6 });
      break;
    }
    case 5: {
      const la = easeOut((u - 4.2) / 0.5) * clamp((5.9 - u) / 0.3);
      lbl('Euler', proj.eu, C.coral, 0, -40, la); lbl('Verlet', proj.vv, C.cyan, 0, 70, la);
      textBlock([[['Verlet', C.cyan], [' stays on track', C.ink]]], { y: HY + 40, u, tin: 0.6 });
      break;
    }
    case 6: energyPlot(u, true); textBlock(['Energy wiggles but', [['never ', C.ink], ['drifts', C.cyan]]], { y: HY, u, tin: 0.6 }); break;
    case 7: textBlock([[['Reversible', C.amber], [': run it back,', C.ink]], 'return home'], { y: HY, u }); break;
    case 8: textBlock(['That is why MD', [['codes use ', C.ink], ['Verlet', C.cyan]]], { y: HY, u, tin: 0.5 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
