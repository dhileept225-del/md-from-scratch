  // sfx (lesson 2.2)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let i = 0; i < 64; i += 2) tone('sine', 700 + (i % 7) * 60, t0 + 6.3 + i * 0.05, { a: 0.002, r: 0.06, peak: 0.06, out: sfx });
  tone('square', 220, t0 + 9.6, { a: 0.01, hold: 0.25, r: 0.2, peak: 0.05, lp: 1500, out: sfx });
  tone('square', 220, t0 + 10.0, { a: 0.01, hold: 0.25, r: 0.2, peak: 0.05, lp: 1500, out: sfx });
  tone('sine', 90, t0 + 13.2, { a: 0.003, r: 0.9, peak: 0.7, f2: 32, ft: 0.6, out: sfx }); noiseHit(t0 + 13.2, { type: 'lowpass', f: 1500, peak: 0.35, a: 0.003, r: 0.7, out: sfx });
  for (let i = 0; i < 64; i += 4) tone('triangle', 500 + (i % 16) * 25, t0 + 18.4 + i * 0.045 + 0.3, { a: 0.002, r: 0.08, peak: 0.08, out: sfx });
  for (let i = 0; i < 8; i++) tone('sine', 600, t0 + 24.3 + i * 0.06, { a: 0.002, r: 0.08, peak: 0.08, f2: 900, ft: 0.05, out: sfx });
  for (let i = 0; i < 6; i++) tone('sine', 800, t0 + 25.2 + i * 0.1, { a: 0.002, r: 0.1, peak: 0.1, f2: 1200, ft: 0.05, out: sfx });
  [[660, 26.3], [990, 26.4]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.1, out: sfx }));
  for (let c = 0; c < 27; c += 2) tone('triangle', 440 + (c % 9) * 40, t0 + 30.4 + c * 0.11, { a: 0.002, r: 0.08, peak: 0.08, out: sfx });
  tone('sine', 300, t0 + 36.8, { a: 1.4, hold: 0, r: 0.3, peak: 0.05, f2: 220, ft: 1.6, out: sfx }); tone('sine', 220, t0 + 39.6, { a: 1.4, hold: 0, r: 0.3, peak: 0.05, f2: 330, ft: 1.6, out: sfx });
  noiseHit(t0 + 42.6, { type: 'bandpass', f: 800, q: 0.7, peak: 0.08, a: 2.5, hold: 0.3, r: 0.8, out: sfx });
  for (let k = 0; k < 6; k++) tone('sine', 520 + k * 80, t0 + 49.4 + k * 0.2, { a: 0.003, r: 0.15, peak: 0.1, f2: 820 + k * 80, ft: 0.05, out: sfx });
}
