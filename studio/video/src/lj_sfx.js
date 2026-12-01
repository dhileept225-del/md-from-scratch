  // sfx (lesson 1.2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('triangle', 520, t0 + EV.pull, { a: 0.01, r: 0.5, peak: 0.12, f2: 390, ft: 0.4, out: sfx });
  [660, 990].forEach((f, i) => tone('sine', f, t0 + EV.balance + i * 0.08, { a: 0.005, r: 1.4, peak: 0.13, out: sfx }));
  tone('sine', 95, t0 + EV.push, { a: 0.003, r: 0.5, peak: 0.6, f2: 40, ft: 0.25, out: sfx });
  noiseHit(t0 + EV.push, { type: 'lowpass', f: 1200, peak: 0.25, a: 0.003, r: 0.25, out: sfx });
  tone('sine', 300, t0 + EV.draw, { a: 0.1, hold: 1.6, r: 0.3, peak: 0.06, f2: 900, ft: 1.9, out: sfx });
  EV.blips.forEach((s, i) => tone('sine', 700 + i * 200, t0 + s, { a: 0.003, r: 0.15, peak: 0.2, f2: 1100 + i * 200, ft: 0.06, out: sfx }));
  tone('square', 400, t0 + EV.formula, { a: 0.005, r: 0.15, peak: 0.05, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  for (let k = 0; k < 6; k++) tone('sine', 500 + k * 90, t0 + 48.2 + k * 0.09, { a: 0.003, r: 0.12, peak: 0.12, f2: 900 + k * 90, ft: 0.05, out: sfx });
  [[1, 0.16], [2.76, 0.06], [5.4, 0.03]].forEach(([h, p]) => tone('sine', 880 * h, t0 + EV.bell, { a: 0.003, hold: 0, r: 2.6, peak: p, out: sfx }));
}
