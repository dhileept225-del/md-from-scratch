// ===== Lesson 4.4 part 2: SHAKE for 2 fs, HMR + SHAKE for 4 fs =====
// Every number below comes from /tmp/hmr/sim.py (64 methanol molecules, GAFF-like bonds and angles,
// NVE velocity Verlet + RATTLE, 300 K, 20 ps) and /tmp/hmr/modes.py (normal modes).
const RMS = { flex: [0.11, 0.589, 3.032, null, null, null], shake: [0.026, 0.112, 0.28, 0.588, null, null], hmr: [0.016, 0.067, 0.151, 0.297, 0.627, null] };   // dt = 1..6 fs, kJ/mol, null = blew up

// methanol in 2D: C, O, HO, three H on C. rigid: 0 springs .. 1 rods (X-H only). slow: bend frequency factor. mass: 0 normal .. 1 HMR
function methanol(cx, cy, s, T, { rigid = 0, slow = 1, mass = 0, fast = 1, labels = false } = {}) {
  const C = [cx - 0.72 * s, cy], O = [cx + 0.72 * s, cy];
  const str = rigid >= 1 ? 0 : 0.13 * fast * (1 - rigid), bend = 0.16;
  const hs = [[Math.PI, 0.0], [Math.PI * 0.62, 1.7], [Math.PI * 1.38, 3.1]].map(([a, p], k) => {
    const L = 1.09 * s * (1 + str * Math.sin(T * 9.3 + p)), aa = a + bend * Math.sin(T * 3.1 * slow + p + k);
    return [C[0] + L * Math.cos(aa), C[1] + L * Math.sin(aa)];
  });
  const LO = 0.97 * s * (1 + str * Math.sin(T * 9.0 + 0.6)), aO = -Math.PI * 0.34 + bend * Math.sin(T * 2.8 * slow + 2.2);
  const HO = [O[0] + LO * Math.cos(aO), O[1] + LO * Math.sin(aO)];
  const co = 1 + 0.035 * Math.sin(T * 4.0);
  const C2 = [cx - 0.72 * s * co, cy], O2 = [cx + 0.72 * s * co, cy];
  spring(C2[0], C2[1], O2[0], O2[1], C.muted ?? '#8FA3C7', 7, 12, 5);
  const xh = (a, b) => {
    if (rigid < 1) { ctx.save(); ctx.globalAlpha *= 1 - rigid; spring(a[0], a[1], b[0], b[1], '#8FA3C7', 6, 11, 5); ctx.restore(); }
    if (rigid > 0) { ctx.save(); ctx.globalAlpha *= rigid; rod(a[0], a[1], b[0], b[1], '#FFC24B', 10); ctx.restore(); }
  };
  hs.forEach(h => xh(C2, h)); xh(O2, HO);
  const rH = s * (0.2 + 0.09 * mass), rC = s * (0.36 - 0.08 * mass), rO = s * (0.38 - 0.02 * mass);
  [...hs, HO].forEach(h => dot(h[0], h[1], rH, '#F2F5FA'));
  dot(C2[0], C2[1], rC, '#5C6B85'); dot(O2[0], O2[1], rO, '#FF6B6B');
  if (labels) {
    const f = v => v.toFixed(2), mC = lerp(12.011, 5.963, mass), mO = lerp(15.999, 13.983, mass), mHh = lerp(1.008, 3.024, mass);
    label(f(mC), C2[0], C2[1] + 12, '#F2F5FA', 30, 'center'); label(f(mO), O2[0], O2[1] + 12, '#06101F', 30, 'center');
    [...hs, HO].forEach(h => label(f(mHh), h[0], h[1] + 9, '#06101F', mass > 0.5 ? 24 : 18, 'center'));
  }
  return { C: C2, O: O2, hs, HO };
}

function drawShot(i, u) {
  const a = clamp((u + 0.4) / 0.4) * clamp((5.9 - u) / 0.3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const T = 6 * i + u;
  if (i === 0) methanol(540, 450, 170, T);
  if (i === 1) {   // fastest motion
    methanol(540, 470, 170, T, { fast: 1.3 });
    const k = easeOut((u - 0.8) / 0.6);
    if (k > 0) { ctx.globalAlpha = a * k; label('C–H and O–H stretch: 11 fs', 540, 210, C.coral, 44, 'center'); }
    const k2 = easeOut((u - 2.4) / 0.6);
    if (k2 > 0) { ctx.globalAlpha = a * k2; formula([['Δt ≈ period / 10 = ', C.ink], ['1 fs', C.cyan]], 540, 720, 54); }
  }
  if (i === 2) {   // flexible energy traces
    const x0 = 170, x1 = 930, yt = 230, yb = 690, lo = -1.4, hi = 0.45, Y = v => yb - (v - lo) / (hi - lo) * (yb - yt);
    axes(x0, yt, x1, yb, 'time, 2 ps'); label('energy error, kJ/mol', x0 + 14, yt - 14, C.muted, 30);
    ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(143,163,199,0.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, Y(0)); ctx.lineTo(x1, Y(0)); ctx.stroke(); ctx.setLineDash([]);
    [['flex_1', '1 fs', C.cyan], ['flex_2', '2 fs', C.amber], ['flex_3', '3 fs', C.coral]].forEach(([key, nm, c], k) => {
      const p = clamp((u - 0.3 - k * 0.9) / 1.3); if (p <= 0) return;
      trace(TR[key], x0 + 8, x1, yb, yt, lo, hi, p, c, k === 2 ? 3 : 4);
      label(`${nm}: ±${RMS.flex[k] < 1 ? RMS.flex[k].toFixed(2) : RMS.flex[k].toFixed(1)}`, x1 - 10, yt + 40 + k * 44, c, 34, 'right');
    });
    const kb = easeOut((u - 3.6) / 0.5); if (kb > 0) { ctx.globalAlpha = a * kb; label('4 fs: blows up in 12 fs', x1 - 10, yt + 172, C.coral, 34, 'right'); }
  }
  if (i === 3) {   // SHAKE freezes X-H
    const k = ease((u - 1.0) / 1.2);
    methanol(540, 470, 170, T, { rigid: k, fast: 1.3 });
    if (k > 0.6) { ctx.globalAlpha = a * clamp((k - 0.6) / 0.4); label('X–H lengths fixed', 540, 230, C.amber, 42, 'center'); }
    const k2 = easeOut((u - 2.9) / 0.6); if (k2 > 0) { ctx.globalAlpha = a * k2; label('fastest left: H–C–H bend, 22 fs', 540, 720, C.cyan, 40, 'center'); }
  }
  if (i === 4) {   // equal accuracy
    const bars = [['flexible', '1 fs', 0.11, C.coral], ['SHAKE', '2 fs', 0.112, C.cyan]], yb = 640, H = 330;
    label('energy error, kJ/mol', 540, 220, C.muted, 32, 'center');
    bars.forEach(([t1, t2, v, c], k) => { const kk = easeOut((u - 0.4 - k * 0.6) / 0.7); if (kk <= 0) return; const x = 300 + k * 300, h = H * kk;
      ctx.fillStyle = c; rr(x, yb - h, 180, h, 14); ctx.fill(); tag(v.toFixed(2), x + 90, yb - h - 18, C.ink, 46);
      tag(t1, x + 90, yb + 50, c, 38); tag(t2 + ' steps', x + 90, yb + 96, C.ink, 32); });
    const k2 = easeOut((u - 2.6) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; label('same accuracy, half the steps', 540, 290, C.amber, 40, 'center'); }
  }
  if (i === 5) {   // mass moves to H
    const k = ease((u - 1.0) / 2.0);
    methanol(540, 440, 175, T, { rigid: 1, mass: k, labels: true });
    label('mass (amu)', 540, 200, C.muted, 32, 'center');
    const k2 = easeOut((u - 3.2) / 0.6); if (k2 > 0) { ctx.globalAlpha = a * k2; label('total: 32.04 → 32.04', 540, 700, C.amber, 44, 'center'); }
  }
  if (i === 6) {   // heavier H, slower bend
    formula([['ω = √(k / ', C.ink], ['m', C.amber], [')', C.ink]], 540, 250, 62, easeOut((u - 0.2) / 0.5)); ctx.globalAlpha = a;
    [[330, 1, '1 amu', 22], [750, Math.sqrt(3), '3 amu', 35]].forEach(([x, f, t1, P], k) => {
      const kk = easeOut((u - 0.6 - k * 0.4) / 0.6); if (kk <= 0) return; ctx.globalAlpha = a * kk;
      const y = 470 + 90 * Math.sin(T * 5.2 / f);
      spring(x, 320, x, y - 36 - k * 14, '#8FA3C7', 8, 18, 5); rod(x - 70, 320, x + 70, 320, C.muted, 6);
      dot(x, y, 36 + k * 14, '#F2F5FA'); tag(t1, x, y + 12, '#06101F', 26); tag(`H bends: ${P} fs`, x, 690, k ? C.cyan : C.coral, 38);
    });
    ctx.globalAlpha = a;
  }
  if (i === 7) {   // bar chart
    const x0 = 150, x1 = 950, yb = 650, yt = 240, Y = v => yb - (Math.log10(v) + 2) / 3 * (yb - yt), gw = (x1 - x0) / 6;
    axes(x0, yt - 20, x1, yb, 'time step, fs'); label('energy error, kJ/mol (log)', x0 + 14, yt - 30, C.muted, 30);
    [0.01, 0.1, 1].forEach(v => label(String(v), x0 - 10, Y(v) + 10, C.muted, 24, 'right'));
    const S = [['flex', C.coral], ['shake', C.cyan], ['hmr', C.amber]];
    for (let d = 0; d < 6; d++) {
      const kk = easeOut((u - 0.3 - d * 0.25) / 0.5); if (kk <= 0) continue;
      tag(String(d + 1), x0 + gw * (d + 0.5), yb + 36, C.ink, 28);
      S.forEach(([key, c], s) => { const v = RMS[key][d], x = x0 + gw * d + 20 + s * 38;
        if (v == null) { ctx.globalAlpha = a * kk; tag('×', x + 15, yb - 14, c, 44); ctx.globalAlpha = a; return; }
        const h = (yb - Y(v)) * kk; ctx.fillStyle = c; rr(x, yb - h, 30, h, 6); ctx.fill(); });
    }
    [['flexible', C.coral], ['SHAKE', C.cyan], ['SHAKE + HMR', C.amber]].forEach(([t1, c], s) => label(t1, x0 + 30 + s * 230, 170, c, 32));
    const k2 = easeOut((u - 2.6) / 0.5); if (k2 > 0) { ctx.globalAlpha = a * k2; const x = x0 + gw * 3.5; ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); rr(x - gw / 2 + 6, yt + 10, gw - 12, yb - yt - 4, 12); ctx.stroke(); ctx.setLineDash([]); label('4 fs: 0.59 → 0.30', x, yt + 50, C.ink, 30, 'center'); }
  }
  if (i === 8) {   // what changes
    [['✓', 'total mass unchanged', C.cyan], ['✓', 'structure, free energies unchanged', C.cyan], ['~', 'dynamics change a little', C.amber], ['•', 'solute only: water keeps its masses', C.muted], ['!', 'check energy: CH₃ carbon is now 6 amu', C.coral]].forEach(([s, t1, c], k) => {
      const kk = easeOut((u - 0.3 - k * 0.45) / 0.5); if (kk <= 0) return; ctx.globalAlpha = a * kk;
      tag(s, 150, 250 + k * 92, c, 52); label(t1, 200, 250 + k * 92, C.ink, 40);
    });
    ctx.globalAlpha = a;
  }
  ctx.restore();
}

const HY = 872;
function shotText(t) {
  const i = clamp(Math.floor(t / SHOT), 0, 9), u = t - i * SHOT;
  drawShot(i, u);
  switch (i) {
    case 0:
      textBlock([[['SHAKE', C.cyan], [' for 2 fs', C.ink]], [['HMR', C.amber], [' for 4 fs', C.ink]]], { y: 830, size: 84, u, tin: -0.45 });
      textBlock([[['Lesson 4.4 · part 2', C.muted]]], { y: 1040, size: 40, weight: 500, u, tin: 0.7 });
      break;
    case 1: textBlock([[['The fastest motion', C.coral]], 'sets the time step'], { y: HY, u }); break;
    case 2: textBlock([[['Flexible bonds:', C.ink]], [['errors grow fast', C.coral]]], { y: HY, u }); break;
    case 3: textBlock([[['SHAKE', C.cyan], [' freezes', C.ink]], [['the X–H bonds', C.amber]]], { y: HY, u }); break;
    case 4: textBlock([[['2 fs', C.cyan], [' with SHAKE', C.ink]], [['= 1 fs without', C.ink]]], { y: HY, u }); break;
    case 5: textBlock([[['HMR', C.amber], [': move mass', C.ink]], 'onto the hydrogens'], { y: HY, u }); break;
    case 6: textBlock([[['Heavier H', C.amber], [',', C.ink]], [['slower bends', C.cyan]]], { y: HY, u }); break;
    case 7: textBlock([[['HMR + SHAKE', C.amber], [':', C.ink]], [['4 fs', C.cyan], [' time steps', C.ink]]], { y: HY, u }); break;
    case 8: textBlock([[['Same averages,', C.ink]], [['check the dynamics', C.amber]]], { y: HY, u }); break;
    case 9:
      textBlock(['Follow for more'], { y: 790, size: 92, u, tin: 0.9, tout: null });
      textBlock([[['Thummuru Dhileep', C.cyan]]], { y: 880, size: 54, u, tin: 1.3, tout: null });
      textBlock([[['Okayama University', C.muted]]], { y: 948, size: 40, weight: 500, u, tin: 1.5, tout: null });
      break;
  }
}
