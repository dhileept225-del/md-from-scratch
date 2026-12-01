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
  if (i === 1 && proj.npairs !== undefined) { const k = easeOut((u - 0.4) / 0.4); ctx.globalAlpha = a * k; tag(proj.npairs.toLocaleString('en-US') + ' pairs', 540, 140, C.amber, 70); tag('30 atoms', 540, 200, C.muted, 40); }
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
  if (i === 3 && proj.cnt !== undefined) { const k = easeOut((u - 1.0) / 0.4); ctx.globalAlpha = a * k; tag('rc = 2.5σ', 540, 140, C.amber, 60); }
  if (i === 4 && proj.cnt !== undefined) { tag('rc = ' + proj.rc.toFixed(1) + 'σ', 540, 130, C.amber, 60); tag(proj.cnt + ' neighbours', 540, 200, C.cyan, 52); }
  if (i === 5) {   // truncate / shift / switch
    const rc = 1.8, schemes = [['truncate', r => (r < rc ? LJ(r) : 0), C.coral], ['shift', r => (r < rc ? LJ(r) - LJ(rc) : 0), C.amber], ['switch', r => { const ron = 1.4; if (r >= rc) return 0; if (r <= ron) return LJ(r); const s = ((rc * rc - r * r) ** 2 * (rc * rc + 2 * r * r - 3 * ron * ron)) / ((rc * rc - ron * ron) ** 3); return LJ(r) * s; }, C.cyan]];
    schemes.forEach(([name, f, c], k) => {
      const kk = easeOut((u - 0.4 - k * 0.6) / 0.5); if (kk <= 0) return; ctx.globalAlpha = a * kk;
      const x0 = 70 + k * 330, x1 = x0 + 280, yz = 480;
      ctx.strokeStyle = 'rgba(143,163,199,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, yz); ctx.lineTo(x1, yz); ctx.moveTo(x0, 300); ctx.lineTo(x0, 680); ctx.stroke();
      ljPlot(x0, x1, yz, 400, 1.05, 2.2, LJ, 'rgba(242,245,250,0.25)', 3, 1, 290, 700);
      ljPlot(x0, x1, yz, 400, 1.05, 2.2, f, c, 6, 1, 290, 700);
      const xr = RX(rc, x0, x1, 1.05, 2.2); ctx.strokeStyle = 'rgba(143,163,199,.6)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(xr, 320); ctx.lineTo(xr, 660); ctx.stroke(); ctx.setLineDash([]);
      tag(name, (x0 + x1) / 2, 760, c, 46);
      if (k === 0) { ctx.fillStyle = C.coral; ctx.beginPath(); ctx.arc(xr, yz - LJ(rc) * 400 / 2, 22, 0, Math.PI * 2); ctx.globalAlpha = a * kk * 0.35; ctx.fill(); }
    });
  }
  if (i === 6) {   // tail correction
    const x0 = 150, x1 = 940, yz = 420, r0 = 0.95, r1 = 4.2, rc = 2.2, sy = 900;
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
    tag('pair energy × r² (how much each shell adds)', 540, 830 - 40, C.muted, 30);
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
