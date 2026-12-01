  // sfx (lesson 2.1)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sine', 200, t0 + 6.3, { a: 4.5, hold: 0, r: 0.3, peak: 0.05, f2: 900, ft: 4.8, out: sfx });
  tone('sine', 1200, t0 + 9.2, { a: 0.003, r: 0.3, peak: 0.15, out: sfx });
  [12.4, 12.75, 13.1].forEach((s, k) => tone('sine', 500 + k * 150, t0 + s, { a: 0.003, r: 0.18, peak: 0.22, f2: 800 + k * 150, ft: 0.07, out: sfx }));
  [18.4, 19.3].forEach((s, k) => tone('sine', 520 + k * 200, t0 + s, { a: 0.003, r: 0.18, peak: 0.2, f2: 820 + k * 200, ft: 0.07, out: sfx }));
  [24.4, 25.1, 25.8].forEach((s, k) => tone('triangle', 440 + k * 110, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, out: sfx }));
  tone('square', 600, t0 + BLOW - 0.5, { a: 0.005, r: 0.2, peak: 0.05, f2: 300, ft: 0.15, lp: 2500, out: sfx });
  tone('sine', 90, t0 + BLOW, { a: 0.003, r: 0.9, peak: 0.7, f2: 32, ft: 0.6, out: sfx });
  noiseHit(t0 + BLOW, { type: 'lowpass', f: 1500, peak: 0.35, a: 0.003, r: 0.7, out: sfx });
  [38.4, 38.9].forEach((s, k) => tone('sine', 900 + k * 300, t0 + s, { a: 0.003, r: 0.25, peak: 0.15, out: sfx }));
  tone('sine', 300, t0 + 43.4, { a: 0.4, hold: 1.2, r: 0.5, peak: 0.06, f2: 600, ft: 1.8, out: sfx });
  [[660, 45.5], [990, 45.6]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.1, out: sfx }));
  [48.4, 49.6].forEach((s, k) => tone('sine', 700 + k * 200, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 1000 + k * 200, ft: 0.06, out: sfx }));
}
