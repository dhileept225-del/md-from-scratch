// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 3, lerp(40, 24, easeOut(u / 5.5))), look: V3(0, -2.6, 0) }),
  u => ({ pos: V3(0, 3, 22), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 3, lerp(22, 30, ease((u - 1) / 3))), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 3, 22), look: V3(0, -1.8, 0) }),
  u => ({ pos: V3(0, 2, 20), look: V3(0, -1.2, 0) }),
  u => ({ pos: V3(0, 3, 24), look: V3(0, -2.0, 0) }),
  u => ({ pos: V3(0, 3, 26), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 3, 24), look: V3(0, -2.0, 0) }),
  u => ({ pos: V3(0, 3, 24), look: V3(0, -2.4, 0) }),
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
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['Where do the', [['atoms ', C.cyan], ['start?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 2.2', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Random', C.amber], [' spots:', C.ink]], [['atoms ', C.ink], ['overlap', C.coral]]], { y: HY, u, tin: 2.6 }); break;
    case 2: textBlock([[['Overlap', C.coral], [' = huge', C.ink]], [['forces, ', C.ink], ['boom', C.coral]]], { y: HY, u }); break;
    case 3: textBlock(['Fix: start on', [['a ', C.ink], ['lattice', C.cyan]]], { y: HY, u }); break;
    case 4:
      textBlock([[['8 × ⅛', C.cyan], [' + ', C.ink], ['6 × ½', C.amber], [' = 4', C.ink]]], { y: 170, size: 84, u, tin: 2.2 });
      textBlock([[['FCC', C.amber], [': 4 atoms', C.ink]], 'per cell'], { y: HY, u, tin: 0.6 });
      break;
    case 5: textBlock(['Repeat the cell', [['to ', C.ink], ['fill the box', C.cyan]]], { y: HY, u }); break;
    case 6:
      textBlock([[['L = (N / ρ)', C.ink], ['1/3', C.cyan, 'sup']]], { y: 170, size: 96, u, tin: 0.3 });
      textBlock([[['Density', C.cyan], [' sets the', C.ink]], 'box size'], { y: HY, u, tin: 0.6 });
      break;
    case 7: textBlock([[['Then let it ', C.ink], ['melt', C.coral]]], { y: HY + 40, u, tin: 0.4 }); break;
    case 8: textBlock([[['Molecules', C.coral], [': grid +', C.ink]], [['random ', C.cyan], ['rotations', C.ink]]], { y: HY, u, tin: 0.5 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
