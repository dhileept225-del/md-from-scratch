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
const BX0 = 150, BY0 = 150, BW = 780, BH = 600, RCP = 120, SKP = 42;
const NAT = 110;
const PTS = (() => { const R = rng(61), p = []; let guard = 0; while (p.length < NAT && guard++ < 50000) { const q = [BX0 + 15 + R() * (BW - 30), BY0 + 15 + R() * (BH - 30)]; if (p.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) > 40)) p.push(q); } return p; })();
const PH = PTS.map((_, i) => { const R = rng(300 + i); return [R() * 6.28, R() * 6.28, 1.5 + R() * 2]; });
const SEL = (() => { let b = 0, bd = 1e9; PTS.forEach((p, i) => { const d = Math.hypot(p[0] - 540, p[1] - 450); if (d < bd) { bd = d; b = i; } }); return b; })();
const jig = (i, t, amp) => [PTS[i][0] + amp * Math.sin(PH[i][2] * t + PH[i][0]), PTS[i][1] + amp * Math.sin(PH[i][2] * 1.2 * t + PH[i][1])];
const DRIFTER = (() => { const s = PTS[SEL]; let b = -1, bd = 1e9; PTS.forEach((p, i) => { if (i === SEL) return; const d = Math.hypot(p[0] - s[0], p[1] - s[1]); if (d > RCP + 8 && d < RCP + SKP - 4 && d < bd) { bd = d; b = i; } }); return b >= 0 ? b : 0; })();
function atoms(posFn, colorFn, r = 11) { PTS.forEach((_, i) => { const p = posFn(i); ctx.fillStyle = colorFn(i); ctx.beginPath(); ctx.arc(p[0], p[1], i === SEL ? r + 4 : r, 0, Math.PI * 2); ctx.fill(); }); }
function box() { ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.lineWidth = 3; ctx.strokeRect(BX0, BY0, BW, BH); }
function ring(p, R, color, dash, w = 4) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash ? [12, 10] : []); ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const DIM = '#33456A';

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u, s = PTS[SEL];
  if (i === 0) { box(); atoms(k => jig(k, T, 4), k => (k === SEL ? C.amber : k % 3 ? C.cyan : C.coral)); }
  if (i === 1) {   // brute force: test every atom
    box(); const n = Math.floor(clamp((u - 0.5) / 4.0) * (NAT - 1));
    let k = 0; ctx.lineWidth = 2;
    PTS.forEach((p, j) => { if (j === SEL) return; if (k++ < n) { ctx.strokeStyle = 'rgba(255,107,107,0.35)'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); } });
    atoms(k2 => PTS[k2], k2 => (k2 === SEL ? C.amber : C.cyan));
    ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(330, 40, 420, 90, 24); ctx.fill();
    tag(Math.round(clamp((u - 0.5) / 4.0) * (NAT * (NAT - 1) / 2)).toLocaleString('en-US') + ' tests', 540, 102, C.coral, 56);
  }
  if (i >= 2 && i <= 4) {   // Verlet list with skin
    box();
    const ref = PTS.map((_, k) => PTS[k]);
    const listed = PTS.map((p, k) => k !== SEL && dist(p, s) < RCP + SKP);
    let pos = k => jig(k, T, i === 2 ? 3 : 7);
    let rebuilt = false, dsp = 0;
    if (i === 4) {   // one atom drifts outward until it has moved skin/2
      const d0 = PTS[DRIFTER], dir = [d0[0] - s[0], d0[1] - s[1]], L0 = Math.hypot(...dir), ux = dir[0] / L0, uy = dir[1] / L0;
      dsp = Math.min(SKP / 2 + 6, 26 * Math.max(0, u - 0.5));
      pos = k => (k === DRIFTER ? [d0[0] + ux * dsp, d0[1] + uy * dsp] : jig(k, T, 7));
      rebuilt = dsp >= SKP / 2;
      const p = pos(DRIFTER); arrow2(d0[0], d0[1], ux * dsp, uy * dsp, C.amber, 5);
      ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(300, 40, 480, 90, 24); ctx.fill();
      tag(rebuilt ? 'moved skin/2: rebuild!' : 'moved ' + (dsp / SKP).toFixed(2) + ' skin', 540, 102, rebuilt ? C.coral : C.amber, 50);
      void p;
    }
    if (i === 3) { ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(380, 40, 320, 90, 24); ctx.fill(); tag('step ' + Math.min(20, 1 + Math.floor(u * 3.6)), 540, 102, C.cyan, 56); }
    ring(s, RCP, C.amber, false); ring(s, RCP + SKP, C.cyan, true, 3);
    atoms(pos, k => (k === SEL ? C.amber : (rebuilt && dist(pos(k), s) < RCP + SKP) || (!rebuilt && listed[k]) ? C.cyan : DIM));
    if (i === 2) { const k = easeOut((u - 1.4) / 0.5); if (k > 0) { ctx.globalAlpha = a * k; tag('rc', s[0] + RCP * 0.7 + 10, s[1] - RCP * 0.7 - 6, C.amber, 40, 'left'); tag('skin', s[0] + (RCP + SKP) * 0.74 + 10, s[1] + (RCP + SKP) * 0.68 + 30, C.cyan, 40, 'left'); } }
    if (rebuilt) { ctx.globalAlpha = a * clamp(1 - (u - 2.1) / 0.6); ring(s, RCP + SKP, C.coral, false, 10); ctx.globalAlpha = a; }
  }
  if (i === 5 || i === 6) {   // cell list
    box(); const nx = Math.floor(BW / RCP), ny = Math.floor(BH / RCP), cw = BW / nx, ch = BH / ny;
    const kg = i === 5 ? easeOut((u - 0.5) / 0.8) : 1;
    ctx.globalAlpha = a * kg; ctx.strokeStyle = 'rgba(143,163,199,0.55)'; ctx.lineWidth = 2;
    for (let c = 1; c < nx; c++) { ctx.beginPath(); ctx.moveTo(BX0 + c * cw, BY0); ctx.lineTo(BX0 + c * cw, BY0 + BH); ctx.stroke(); }
    for (let r = 1; r < ny; r++) { ctx.beginPath(); ctx.moveTo(BX0, BY0 + r * ch); ctx.lineTo(BX0 + BW, BY0 + r * ch); ctx.stroke(); }
    ctx.globalAlpha = a;
    const cellOf = p => [Math.floor((p[0] - BX0) / cw), Math.floor((p[1] - BY0) / ch)], sc = cellOf(s);
    const near = p => { const c = cellOf(p); return Math.abs(c[0] - sc[0]) <= 1 && Math.abs(c[1] - sc[1]) <= 1; };
    if (i === 6) { const k = easeOut((u - 0.4) / 0.5); ctx.globalAlpha = a * k * 0.18; ctx.fillStyle = C.cyan; ctx.fillRect(BX0 + (sc[0] - 1) * cw, BY0 + (sc[1] - 1) * ch, 3 * cw, 3 * ch); ctx.globalAlpha = a * k; ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.strokeRect(BX0 + (sc[0] - 1) * cw, BY0 + (sc[1] - 1) * ch, 3 * cw, 3 * ch); ctx.globalAlpha = a;
      const kl = easeOut((u - 1.4) / 0.6); ctx.globalAlpha = a * kl; ctx.lineWidth = 2; PTS.forEach((p, j) => { if (j !== SEL && near(p)) { ctx.strokeStyle = 'rgba(56,225,255,0.5)'; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); } }); ctx.globalAlpha = a;
      const cnt = PTS.filter((p, j) => j !== SEL && near(p)).length;
      ctx.fillStyle = 'rgba(6,12,26,0.85)'; rr(300, 40, 480, 90, 24); ctx.fill(); tag(cnt + ' tests instead of ' + (NAT - 1), 540, 102, C.cyan, 46);
    }
    const palette = [C.cyan, C.coral, C.amber, '#7EE787'];
    atoms(k => PTS[k], k => (k === SEL ? C.amber : i === 6 ? (near(PTS[k]) ? C.cyan : DIM) : palette[(cellOf(PTS[k])[0] + 2 * cellOf(PTS[k])[1]) % 4]));
  }
  if (i === 7) {   // scaling
    const x0 = 150, x1 = 930, yb = 760, yt = 280; axes(x0, yt, x1 + 10, yb, 'number of atoms N');
    const p = clamp((u - 0.4) / 2.4);
    poly(s2 => yb - Math.min(1.05, s2 * s2 * 1.0) * (yb - yt), x0, x1, p, C.coral, 7);
    poly(s2 => yb - s2 * 0.18 * (yb - yt), x0, x1, clamp((u - 1.2) / 2.4), C.cyan, 7);
    if (p > 0.9) tag('all pairs: N²', x0 + 0.62 * (x1 - x0), yt + 40, C.coral, 44, 'right');
    if (u > 3.6) tag('neighbour lists: N', x1, yb - 0.18 * (yb - yt) - 26, C.cyan, 44, 'right');
  }
  if (i === 8) {   // combine both
    [['cell list', 'builds the list', C.cyan], ['Verlet list', 'reused ~20 steps', C.amber], ['forces', 'only listed pairs', C.coral]].forEach(([t1, t2, c], k) => {
      const kk = easeBack((u - 0.4 - k * 0.6) / 0.5); if (kk <= 0) return; const x = 70 + k * 330, y = 360;
      ctx.save(); ctx.globalAlpha = a * clamp(kk); ctx.fillStyle = 'rgba(13,24,48,0.9)'; rr(x, y, 280, 200, 26); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.stroke();
      tag(t1, x + 140, y + 85, c, 46); tag(t2, x + 140, y + 140, C.muted, 32); ctx.restore();
      if (k < 2 && kk > 0.8) arrow2(x + 284, y + 100, 40, 0, C.ink, 5);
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
      textBlock(['How do codes find', [['neighbours', C.cyan], [' fast?', C.ink]]], { y: 860, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 2.6', C.muted]]], { y: 1020, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['Checking ', C.ink], ['everyone', C.coral]], 'is slow'], { y: HY, u }); break;
    case 2: textBlock([[['Verlet list', C.cyan], [': cutoff', C.ink]], [['plus a ', C.ink], ['skin', C.cyan]]], { y: HY, u }); break;
    case 3: textBlock(['Reuse it for', [['many ', C.ink], ['steps', C.cyan]]], { y: HY, u }); break;
    case 4: textBlock(['Rebuild after', [['moving ', C.ink], ['skin/2', C.coral]]], { y: HY, u }); break;
    case 5: textBlock([[['Cell list', C.cyan], [': sort', C.ink]], 'atoms into boxes'], { y: HY, u }); break;
    case 6: textBlock(['Check only the', [['9', C.cyan], [' nearby cells', C.ink]]], { y: HY, u }); break;
    case 7: textBlock([[['From ', C.ink], ['N²', C.coral], [' work to ', C.ink], ['N', C.cyan]]], { y: HY + 40, u }); break;
    case 8: textBlock([[['Real codes ', C.ink], ['combine both', C.cyan]]], { y: HY + 40, u }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
