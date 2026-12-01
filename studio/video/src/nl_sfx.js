  // sfx (lesson 2.6)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 40; k++) tone('sine', 1400, t0 + 6.5 + k * 0.1, { a: 0.001, hold: 0.006, r: 0.03, peak: 0.05, out: sfx });
  [13.4, 13.6].forEach((s, k) => tone('sine', 600 + k * 250, t0 + s, { a: 0.003, r: 0.25, peak: 0.16, f2: 900 + k * 250, ft: 0.06, out: sfx }));
  for (let k = 1; k < 20; k++) tone('sine', 900, t0 + 18 + k / 3.6, { a: 0.001, hold: 0.008, r: 0.04, peak: 0.07, out: sfx });
  tone('sine', 300, t0 + 24.5, { a: 1.4, hold: 0, r: 0.2, peak: 0.05, f2: 600, ft: 1.6, out: sfx });
  tone('square', 520, t0 + 24 + 0.5 + (42 / 2) / 26, { a: 0.005, r: 0.3, peak: 0.06, f2: 1040, ft: 0.15, lp: 3000, out: sfx });
  noiseHit(t0 + 30.6, { type: 'bandpass', f: 1500, q: 1, peak: 0.08, a: 0.5, r: 0.4, out: sfx });
  tone('sine', 700, t0 + 36.5, { a: 0.003, r: 0.3, peak: 0.16, f2: 1000, ft: 0.06, out: sfx });
  tone('sawtooth', 160, t0 + 42.4, { a: 2.0, hold: 0, r: 0.2, peak: 0.04, f2: 900, ft: 2.2, lp: 2000, out: sfx });
  [48.4, 49.0, 49.6].forEach((s, k) => tone('sine', 520 + k * 160, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 820 + k * 160, ft: 0.06, out: sfx }));
}
