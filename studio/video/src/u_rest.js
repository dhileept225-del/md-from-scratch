// ---------- camera ----------
const cams = [
  u => ({ pos: V3(0, 0.5, lerp(60, 30, easeOut(u / 5.5))), look: V3(0, -2.2, 0) }),
  u => ({ pos: V3(0, 0, lerp(30, 15, ease(u / 5))), look: V3(0, lerp(-2.2, -0.6, ease(u / 5)), 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => ({ pos: V3(0, 0, 26), look: V3(0, 0, 0) }),
  u => { const s = u > BLOW - 30 ? 0.5 * Math.sin(u * 40) * Math.exp(-3 * (u - (BLOW - 30))) : 0; return { pos: V3(s, 0.6 + s, 24), look: V3(s, -1.2, 0) }; },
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
const GAS = [['Ne', 2.75, 36, C.cyan], ['Ar', 3.405, 119.8, C.amber], ['Xe', 4.10, 221, C.coral]];
const LJ = (r, s, e) => 4 * e * (Math.pow(s / r, 12) - Math.pow(s / r, 6));
function card(x, y, w, h, big, small, c, k) {
  if (k <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(k); const sc = 0.85 + 0.15 * Math.min(k, 1.1);
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = 'rgba(13,24,48,0.85)'; rr(0, 0, w, h, 26); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.stroke();
  if (small) tag(small, w / 2, 52, C.muted, 32);
  const fs = big.length > 4 ? 56 : 92; tag(big, w / 2, small ? h / 2 + fs * 0.45 + 14 : h / 2 + fs * 0.36, c, fs);
  ctx.restore();
}
function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  if (i === 1 && proj.bar) {   // scale bar 1 Å
    const k = easeOut((u - 3.2) / 0.5); if (k > 0) {
      ctx.globalAlpha = a * k; const [p1, p2] = proj.bar; ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.moveTo(p1.x, p1.y - 14); ctx.lineTo(p1.x, p1.y + 14); ctx.moveTo(p2.x, p2.y - 14); ctx.lineTo(p2.x, p2.y + 14); ctx.stroke();
      tag('1 Å', (p1.x + p2.x) / 2, p1.y + 64, C.ink, 52);
    }
  }
  if (i === 2) {
    [['Å', 'length', C.cyan], ['fs', 'time', C.amber], ['kcal/mol', 'energy', C.coral]].forEach(([b, s, c], k) => card(90 + k * 310, 300, 280, 300, b, s, c, easeBack((u - 0.4 - k * 0.35) / 0.5)));
  }
  if (i === 3) {
    [['LAMMPS', ['Å', 'fs', 'kcal/mol'], 300], ['GROMACS', ['nm', 'ps', 'kJ/mol'], 520]].forEach(([name, us, y], r) => {
      const kr = easeOut((u - 0.4 - r * 0.9) / 0.5); if (kr <= 0) return; ctx.globalAlpha = a * kr;
      tag(name, 90, y + 70, r ? C.amber : C.cyan, 48, 'left');
      us.forEach((t, k) => card(420 + k * 200, y, 180, 120, t, null, r ? C.amber : C.cyan, easeBack((u - 0.6 - r * 0.9 - k * 0.15) / 0.4)));
      ctx.globalAlpha = a;
    });
  }
  if (i === 4) {
    [['kcal', 'kJ', '× 4.184', C.coral], ['Å', 'nm', '÷ 10', C.cyan], ['fs', 'ps', '÷ 1000', C.amber]].forEach(([f, t, op, c], k) => {
      const kk = easeOut((u - 0.4 - k * 0.7) / 0.5); if (kk <= 0) return; const y = 330 + k * 150;
      ctx.globalAlpha = a * kk;
      tag(f, 230, y, C.ink, 64, 'right'); arrow2(270, y - 22, 170 * kk, 0, c, 7); tag(t, 470, y, C.ink, 64, 'left'); tag(op, 960, y, c, 64, 'right');
      ctx.globalAlpha = a;
    });
  }
  if (i === 5) {
    const k = clamp((u - (BLOW - 30) + 0.5) / 0.3) * clamp((BLOW - 30 + 1.6 - u) / 0.4);
    if (k > 0) { ctx.globalAlpha = a * k; tag('× 4.184', 540, 200, C.coral, 110); }
  }
  if (i === 6 || i === 7) {   // LJ curves
    const X0 = 150, X1 = 950, rx = r => X0 + (r - 2.3) / (8.5 - 2.3) * (X1 - X0), vy = v => 560 - v * 1.25;
    ctx.strokeStyle = 'rgba(143,163,199,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X0, 260); ctx.lineTo(X0, 860 - 60); ctx.moveTo(X0, vy(0)); ctx.lineTo(X1 + 10, vy(0)); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.rect(X0 - 4, 250, X1 - X0 + 30, 560); ctx.clip();
    if (i === 6) {
      const s = 3.405, e = 119.8; ctx.strokeStyle = C.amber; ctx.lineWidth = 7; ctx.beginPath();
      for (let r = 2.9; r <= 8.5; r += 0.01) { const X = rx(r), Yv = vy(LJ(r, s, e)); r > 2.9 ? ctx.lineTo(X, Yv) : ctx.moveTo(X, Yv); } ctx.stroke();
      const kl = easeOut((u - 0.8) / 0.5), ke = easeOut((u - 2.4) / 0.5);
      if (kl > 0) { ctx.globalAlpha = a * kl; ctx.strokeStyle = C.cyan; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(rx(s), vy(0) - 16); ctx.lineTo(rx(s), vy(0) + 16); ctx.stroke(); tag(ke > 0.5 ? 'σ = 1' : 'σ', rx(s) - 16, vy(0) - 30, C.cyan, 52, 'right'); }
      if (kl > 0) { const xm = rx(s * Math.pow(2, 1 / 6)); ctx.strokeStyle = C.coral; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(xm + 50, vy(0) + 6); ctx.lineTo(xm + 50, vy(-e) - 4); ctx.stroke(); tag(ke > 0.5 ? 'ε = 1' : 'ε', xm + 70, vy(-e / 2) + 18, C.coral, 52, 'left'); }
      if (ke > 0) { ctx.globalAlpha = a * ke; tag('m = 1', X1 - 10, 330, C.ink, 56, 'right'); }
      ctx.globalAlpha = a;
    } else {
      const k = ease((u - 1.4) / 2.0);
      GAS.forEach(([name, s, e, c]) => {
        ctx.strokeStyle = c; ctx.lineWidth = 6; ctx.beginPath(); let first = true;
        for (let r = 0.88 * s; r <= 8.5; r += 0.01) {
          const xr = lerp(r, r / s * 3.405, k), yv = lerp(LJ(r, s, e), LJ(r, s, e) / e * 119.8, k);
          if (xr > 8.5) break; first ? ctx.moveTo(rx(xr), vy(yv)) : ctx.lineTo(rx(xr), vy(yv)); first = false;
        }
        ctx.stroke();
        const kl = 1 - easeOut((u - 1.0) / 0.4); if (kl > 0) { ctx.globalAlpha = a * kl; tag(name, rx(s * 1.12) + 10, vy(-e) + 50, c, 44, 'left'); ctx.globalAlpha = a; }
      });
    }
    ctx.restore();
  }
  if (i === 8) {
    const k1 = easeOut((u - 0.4) / 0.5), k2 = easeOut((u - 1.6) / 0.5);
    if (k1 > 0) { ctx.globalAlpha = a * k1; tag('τ = σ√(m/ε)', 540, 420, C.cyan, 110); }
    if (k2 > 0) { ctx.globalAlpha = a * k2; ctx.fillStyle = 'rgba(13,24,48,0.85)'; rr(190, 520, 700, 130, 30); ctx.fill(); ctx.strokeStyle = C.amber; ctx.lineWidth = 3; ctx.stroke(); tag('Argon: τ ≈ 2.16 ps', 540, 605, C.amber, 64); }
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock(['What units does', [['MD', C.cyan], [' use?', C.ink]]], { y: 770, size: 96, u, tin: -0.45 });
      textBlock([[['Lesson 2.1', C.muted]]], { y: 975, size: 44, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock(['Atoms live at', [['tiny', C.cyan], [' scales', C.ink]]], { y: HY, u }); break;
    case 2: textBlock([[['Length', C.cyan], [', ', C.ink], ['time', C.amber], [', ', C.ink], ['energy', C.coral]]], { y: HY + 40, u }); break;
    case 3: textBlock([[['Every code', C.ink], [' is different', C.ink]]], { y: HY + 40, u, tin: 0.6 }); break;
    case 4: textBlock([[['Easy to ', C.ink], ['mix up', C.coral]]], { y: HY + 40, u, tin: 0.6 }); break;
    case 5: textBlock(['One slip: forces', [['off by ', C.ink], ['4×', C.coral]]], { y: HY, u }); break;
    case 6: textBlock([[['Trick: ', C.cyan], ['reduced units', C.ink]]], { y: HY + 40, u }); break;
    case 7: textBlock([[['One curve', C.amber], [' for every', C.ink]], 'noble gas'], { y: HY, u }); break;
    case 8: textBlock([[['Convert back', C.cyan], [' at the end', C.ink]]], { y: HY + 40, u }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
