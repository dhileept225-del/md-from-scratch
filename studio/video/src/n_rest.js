// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 0.5, lerp(44, 28, easeOut(u / 5.5))), look: V3(0, -2.5, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -1.2, 0) }),
  u => ({ pos: V3(0, 0, 25), look: V3(0, -1.4, 0) }),
  u => ({ pos: V3(0, 0, 25), look: V3(0, -1.4, 0) }),
  u => ({ pos: V3(0, 0, 24), look: V3(0, -2.2, 0) }),
  u => { const f = 0.62 + 0.09 * u; return { pos: V3(20 * Math.sin(f), 8, 20 * Math.cos(f)), look: V3(0.6, -1.6, 0.6) }; },
  u => ({ pos: V3(0, 8, lerp(23, 21, u / 6)), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 0, 24), look: V3(0, -2.2, 0) }),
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

const HY = 872;
function label(txt, p, color, size = 44, dy = 0) {
  if (!p) return; ctx.save(); ctx.font = `700 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14; ctx.fillText(txt, p.x, p.y + dy); ctx.restore();
}
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  const la = easeOut((u - 0.8) / 0.4) * clamp((5.9 - u) / 0.3);
  switch (i) {
    case 0:
      textBlock(['How does force', [['become ', C.ink], ['motion?', C.cyan]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.3', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1:
      textBlock([[['a', C.cyan], [' = ', C.ink], ['F', C.amber], [' / m', C.ink]]], { y: 225, size: 150, u, tin: 0.3 });
      textBlock([[['Force', C.amber], [' changes', C.ink]], [['velocity', C.cyan]]], { y: HY, u, tin: 0.8 });
      break;
    case 2:
      ctx.globalAlpha = la; label('m', proj.L, C.cyan); label('4m', proj.H, C.coral); ctx.globalAlpha = 1;
      textBlock([[['Same push: ', C.ink], ['light', C.cyan]], 'atoms speed up more'], { y: HY, u });
      break;
    case 3:
      textBlock([[['new v', C.ink], [' = ', C.ink], ['v', C.cyan], [' + ', C.ink], ['a·Δt', C.amber]]], { y: 225, size: 100, u, tin: 0.3 });
      textBlock(['Update the velocity'], { y: HY + 40, u, tin: 0.8 });
      break;
    case 4:
      textBlock([[['new x', C.ink], [' = x + ', C.ink], ['v·Δt', C.cyan]]], { y: 225, size: 100, u, tin: 0.3 });
      textBlock([[['Then ', C.ink], ['move', C.cyan], [' it', C.ink]]], { y: HY + 40, u, tin: 0.8 });
      break;
    case 5: textBlock(['Repeat: steps make', [['a ', C.ink], ['trajectory', C.cyan]]], { y: HY, u, tin: 0.6 }); break;
    case 6:
      if (proj.ax) { ctx.globalAlpha = la; label('x', proj.ax[0], C.coral, 52, 16); label('y', proj.ax[1], C.cyan, 52, 16); label('z', proj.ax[2], C.amber, 52, 16); ctx.globalAlpha = 1; }
      textBlock(['Every atom stores', [['x', C.coral], [', ', C.ink], ['y', C.cyan], [', ', C.ink], ['z', C.amber]]], { y: HY, u });
      break;
    case 7: textBlock(['Update all atoms', [['at once', C.cyan]]], { y: HY, u }); break;
    case 8: textBlock([[['Small', C.cyan], [' steps stay on', C.ink]], [['the ', C.ink], ['true path', C.amber]]], { y: HY, u, tin: 0.6 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
