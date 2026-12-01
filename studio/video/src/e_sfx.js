  // sfx (lesson 1.6)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  [[880, 16.6], [1320, 16.7]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.08, out: sfx }));
  tone('sawtooth', 110, t0 + 18.5, { a: 3.6, hold: 0, r: 0.3, peak: 0.045, f2: 520, ft: 3.8, lp: 1800, out: sfx });
  for (let k = 0; k <= 10; k++) tone('triangle', 420, t0 + 24.5 + k * 1.5 / (5 * Math.PI) * 4.0, { a: 0.002, r: 0.12, peak: 0.15, out: sfx });
  tone('square', 300, t0 + 33.0, { a: 0.005, r: 0.25, peak: 0.06, f2: 180, ft: 0.2, lp: 2000, out: sfx });
  const tj = 36 + 0.8 + 3.2 * 0.5;
  tone('sine', 90, t0 + tj, { a: 0.003, r: 0.5, peak: 0.55, f2: 40, ft: 0.3, out: sfx }); noiseHit(t0 + tj, { type: 'lowpass', f: 1500, peak: 0.25, a: 0.003, r: 0.3, out: sfx });
  tone('sine', 400, t0 + 42.8, { a: 0.3, hold: 0.5, r: 0.4, peak: 0.06, f2: 700, ft: 0.9, out: sfx });
  [48.6, 49.6, 50.6].forEach((s, k) => tone('sine', 660 + k * 165, t0 + s, { a: 0.003, r: 0.35, peak: 0.2, f2: 990 + k * 165, ft: 0.06, out: sfx }));
}
