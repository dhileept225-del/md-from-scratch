  // sfx (lesson 2.4)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('square', 260, t0 + 7.7, { a: 0.01, hold: 0.3, r: 0.2, peak: 0.04, lp: 1500, out: sfx });
  for (let k = 0; k < 8; k++) tone('sine', 600 + k * 50, t0 + 12.8 + k * 0.32, { a: 0.003, r: 0.15, peak: 0.12, f2: 900 + k * 50, ft: 0.05, out: sfx });
  tone('sine', 400, t0 + 18 + 3.4, { a: 0.004, r: 0.3, peak: 0.2, f2: 900, ft: 0.15, out: sfx });
  tone('sine', 1200, t0 + 24 + 2.8, { a: 0.004, r: 0.35, peak: 0.2, f2: 500, ft: 0.25, out: sfx });
  tone('square', 220, t0 + 30.8, { a: 0.01, hold: 0.2, r: 0.2, peak: 0.04, lp: 1500, out: sfx });
  [[660, 32.4], [990, 32.5]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 0.9, peak: 0.1, out: sfx }));
  tone('sine', 300, t0 + 36.6, { a: 1.6, hold: 0.4, r: 0.3, peak: 0.05, f2: 600, ft: 2.2, out: sfx });
  tone('square', 200, t0 + 38.8, { a: 0.01, hold: 0.3, r: 0.25, peak: 0.05, lp: 1200, out: sfx });
  [48.5, 49.1, 49.7].forEach((s, k) => tone('sine', 500 + k * 160, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 800 + k * 160, ft: 0.06, out: sfx }));
}
