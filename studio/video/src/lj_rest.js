// ---------- camera ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cams = [
  u => ({ pos: V3(2 * Math.sin(u * 0.2), 1, lerp(48, 27, easeOut(u / 5.5))), look: V3(0, -1.6, 0) }),
  u => ({ pos: V3(0, 0.6, 27), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0.6, lerp(27, 25, u / 6)), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0.6, 25), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0.6 * Math.sin(u * 9) * Math.exp(-2 * Math.max(0, u - 1.5)) * (u > 1.4 ? 1 : 0), 0.6, 24), look: V3(0, -0.4, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, -5.1, 0) }),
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

// ---------- energy curve (shots 6-8) ----------
const PX = r => 150 + (r - 0.85) / (3.0 - 0.85) * 800;
const PY = v => 640 - v * 110;
function curvePath(fn, r1, r2) {
  ctx.beginPath(); let first = true;
  for (let r = 0.85; r <= r2 + 1e-9; r += 0.004) { const y = PY(fn(r)); if (r < r1) continue; first ? ctx.moveTo(PX(r), y) : ctx.lineTo(PX(r), y); first = false; }
}
function drawCurve(t) {
  const a = winAlpha(30, 48, t); if (a <= 0.002) return;
  ctx.save(); ctx.globalAlpha = a;
  // axes
  ctx.strokeStyle = 'rgba(143,163,199,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(150, 430); ctx.lineTo(150, 790); ctx.moveTo(150, PY(0)); ctx.lineTo(965, PY(0)); ctx.stroke();
  ctx.fillStyle = C.muted; ctx.font = `500 40px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('r', 975, PY(0) + 13);
  ctx.beginPath(); ctx.rect(140, 425, 840, 375); ctx.clip();
  // components (shot 8)
  const kc = easeOut((t - 42.5) / 0.9) * clamp((48.4 - t) / 0.4);
  if (kc > 0) {
    ctx.globalAlpha = a * kc; ctx.lineWidth = 5; ctx.setLineDash([14, 12]);
    ctx.strokeStyle = C.coral; curvePath(r => 4 * Math.pow(r, -12), 0.85, 3); ctx.stroke();
    ctx.strokeStyle = C.cyan; curvePath(r => -4 * Math.pow(r, -6), 0.85, 3); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = a;
  }
  // main curve, drawn left to right
  const p = easeOut((t - 30.3) / 2.0);
  ctx.strokeStyle = C.amber; ctx.lineWidth = 7; ctx.shadowColor = 'rgba(255,194,75,0.55)'; ctx.shadowBlur = 18;
  curvePath(LJV, 0.85, lerp(0.85, 3.0, p)); ctx.stroke(); ctx.shadowBlur = 0;
  // annotations (shot 7)
  const ka = easeOut((t - 36.5) / 0.6) * clamp((42.3 - t) / 0.4);
  if (ka > 0) {
    ctx.globalAlpha = a * ka;
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(PX(1), PY(0) - 14); ctx.lineTo(PX(1), PY(0) + 14); ctx.stroke();
    ctx.fillStyle = C.cyan; ctx.font = `700 46px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('σ', PX(1), PY(0) + 60);
    const xe = PX(RMIN) + 70;
    ctx.strokeStyle = C.ink; ctx.setLineDash([8, 10]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(PX(RMIN), PY(-1)); ctx.lineTo(xe + 30, PY(-1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.amber; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(xe, PY(0) + 6); ctx.lineTo(xe, PY(-1) - 6); ctx.stroke();
    ctx.fillStyle = C.amber;
    [[PY(0) + 4, 1], [PY(-1) - 4, -1]].forEach(([yy, d]) => { ctx.beginPath(); ctx.moveTo(xe, yy); ctx.lineTo(xe - 10, yy + 18 * d); ctx.lineTo(xe + 10, yy + 18 * d); ctx.fill(); });
    ctx.font = `700 46px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('ε', xe + 18, PY(-0.5) + 16);
    ctx.globalAlpha = a;
  }
  // marker following the atoms
  const km = clamp((t - 32.2) / 0.4) * clamp((42.2 - t) / 0.4);
  if (km > 0) {
    const r = rAt(t);
    ctx.globalAlpha = a * km; ctx.fillStyle = C.ink; ctx.shadowColor = 'rgba(255,255,255,0.8)'; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.arc(PX(r), PY(LJV(r)), 13, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  }
  ctx.restore();
}
function drawRuler(t) {
  const a = clamp((t - 6.6) / 0.6) * clamp((41.6 - t) / 0.5);
  if (a <= 0 || !proj.A) return;
  ctx.save(); ctx.globalAlpha = a * 0.9; ctx.strokeStyle = C.muted; ctx.lineWidth = 3;
  const y = proj.A.y, x1 = proj.A.x, x2 = proj.B.x;
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.moveTo(x1, y - 12); ctx.lineTo(x1, y + 12); ctx.moveTo(x2, y - 12); ctx.lineTo(x2, y + 12); ctx.stroke();
  ctx.fillStyle = C.ink; ctx.font = `500 40px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('r', (x1 + x2) / 2, y + 46);
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  drawRuler(t); drawCurve(t);
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  switch (i) {
    case 0:
      textBlock(['How do atoms', [['feel each other?', C.cyan]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 1.2', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Far apart', C.cyan], [', they', C.ink]], 'barely notice'], { y: HY, u }); break;
    case 2: textBlock(['A bit closer:', [['a gentle ', C.ink], ['pull', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock(['At just the right', [['distance: ', C.ink], ['balance', C.amber]]], { y: HY, u }); break;
    case 4: textBlock(['Too close: a', [['huge ', C.ink], ['push', C.coral], [' back', C.ink]]], { y: HY, u, tin: 0.9 }); break;
    case 5: textBlock(['All of this is', [['one ', C.ink], ['curve', C.amber]]], { y: HY, u, tin: 0.6 }); break;
    case 6: textBlock([[['σ', C.cyan], [' sets size,', C.ink]], [['ε', C.amber], [' sets stickiness', C.ink]]], { y: HY, u }); break;
    case 7:
      textBlock([[['V = 4ε[(σ/r)', C.ink], ['12', C.coral, 'sup'], [' − (σ/r)', C.ink], ['6', C.cyan, 'sup'], [']', C.ink]]], { y: 250, size: 78, u, tin: 0.3 });
      textBlock([[['push', C.coral], [' + ', C.ink], ['pull', C.cyan], [' = one curve', C.ink]]], { y: HY + 40, u, tin: 0.9 });
      break;
    case 8: textBlock(['Same rule for', [['every pair', C.cyan], [' of atoms', C.ink]]], { y: HY, u, tin: 0.5 }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
