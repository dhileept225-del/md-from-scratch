  // sfx (lesson 1.3)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  tone('square', 400, t0 + 6.3, { a: 0.005, r: 0.15, peak: 0.05, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  tone('sine', 200, t0 + 6.9, { a: 0.2, hold: 4.2, r: 0.4, peak: 0.05, f2: 800, ft: 4.5, out: sfx });
  [12.5, 12.6].forEach((s, i) => tone('sine', i ? 380 : 760, t0 + s, { a: 0.003, r: 0.18, peak: 0.25, f2: i ? 560 : 1100, ft: 0.07, out: sfx }));
  [18.4, 19.5, 20.6].forEach((s, i) => tone('sine', 660 + i * 160, t0 + s, { a: 0.003, r: 0.2, peak: 0.22, f2: 990 + i * 160, ft: 0.06, out: sfx }));
  tone('square', 400, t0 + 18.3, { a: 0.005, r: 0.15, peak: 0.04, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  tone('square', 400, t0 + 24.3, { a: 0.005, r: 0.15, peak: 0.04, f2: 1600, ft: 0.12, lp: 3000, out: sfx });
  [25.4, 27.4].forEach(s => noiseHit(t0 + s, { type: 'bandpass', f: 1200, q: 2, peak: 0.12, a: 0.25, r: 0.4, out: sfx }));
  for (let k = 1; k < 49; k++) tone('sine', 1650, t0 + 30.3 + k * 0.115, { a: 0.001, hold: 0.008, r: 0.04, peak: 0.07, out: sfx });
  for (let k = 0; k < 11; k++) tone('sine', 1300, t0 + 42.5 + k * 0.5, { a: 0.001, hold: 0.01, r: 0.06, peak: 0.12, out: sfx });
  for (let k = 0; k < 11; k++) tone('triangle', 520, t0 + 48.6 + k * 3.6 / 11, { a: 0.002, r: 0.12, peak: 0.12, out: sfx });
}
