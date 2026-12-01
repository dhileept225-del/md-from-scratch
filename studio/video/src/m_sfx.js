  // sfx (lesson 2.3)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 24; k += 2) tone('triangle', 400 + k * 25, t0 + 12.4 + k / 24 * 2.2, { a: 0.002, r: 0.06, peak: 0.07, out: sfx });
  tone('sine', 300, t0 + 14.8, { a: 0.3, hold: 0.8, r: 0.4, peak: 0.05, f2: 600, ft: 1.2, out: sfx });
  for (let k = 0; k < 28; k += 2) tone('triangle', 400 + k * 20, t0 + 18.4 + k / 28 * 2.2, { a: 0.002, r: 0.06, peak: 0.07, out: sfx });
  tone('sine', 520, t0 + 27.0, { a: 0.003, r: 0.2, peak: 0.15, f2: 800, ft: 0.06, out: sfx }); tone('sine', 300, t0 + 27.2, { a: 0.003, r: 0.25, peak: 0.15, f2: 420, ft: 0.06, out: sfx });
  for (let k = 0; k < 27; k += 3) tone('sine', 700 + k * 15, t0 + 30.6 + k * 0.05, { a: 0.002, r: 0.08, peak: 0.08, f2: 1000 + k * 15, ft: 0.04, out: sfx });
  tone('sawtooth', 160, t0 + 36.3, { a: 0.3, hold: 2.4, r: 0.3, peak: 0.035, lp: 900, out: sfx });
  tone('sine', 900, t0 + FIX, { a: 0.003, r: 0.4, peak: 0.15, f2: 500, ft: 0.3, out: sfx });
  tone('sine', 520, t0 + 43.4, { a: 0.2, hold: 1.2, r: 0.3, peak: 0.05, f2: 440, ft: 1.6, out: sfx });
  [[660, 45.1], [990, 45.2]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.1, out: sfx }));
  noiseHit(t0 + 48.6, { type: 'bandpass', f: 1200, q: 0.8, peak: 0.06, a: 2.0, hold: 1.2, r: 0.6, out: sfx });
}
