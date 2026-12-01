  // sfx (lesson 2.5)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('sawtooth', 120, t0 + 6.6, { a: 3.0, hold: 0, r: 0.3, peak: 0.04, f2: 800, ft: 3.2, lp: 2200, out: sfx });
  tone('sine', 700, t0 + 14.4, { a: 0.003, r: 0.3, peak: 0.18, f2: 1000, ft: 0.06, out: sfx });
  tone('sine', 300, t0 + 18.4, { a: 0.6, hold: 0.2, r: 0.4, peak: 0.06, f2: 500, ft: 0.8, out: sfx });
  tone('sine', 250, t0 + 24.6, { a: 3.8, hold: 0.2, r: 0.4, peak: 0.05, f2: 750, ft: 4.2, out: sfx });
  [30.4, 31.0, 31.6].forEach((s, k) => tone('sine', 520 + k * 160, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 820 + k * 160, ft: 0.06, out: sfx }));
  noiseHit(t0 + 37.0, { type: 'bandpass', f: 900, q: 0.8, peak: 0.07, a: 0.8, hold: 0.3, r: 0.5, out: sfx });
  [42.4, 43.0].forEach((s, k) => tone('sine', 600 + k * 200, t0 + s, { a: 0.003, r: 0.25, peak: 0.18, f2: 900 + k * 200, ft: 0.06, out: sfx }));
  tone('square', 220, t0 + 50.3, { a: 0.01, hold: 0.25, r: 0.25, peak: 0.04, lp: 1300, out: sfx });
}
