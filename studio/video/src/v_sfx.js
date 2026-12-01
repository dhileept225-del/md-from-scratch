  // sfx (lesson 1.5)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  for (let k = 0; k < 5; k++) tone('triangle', 440 + k * 50, t0 + 6 + 0.6 + k * 0.9 + 0.5, { a: 0.002, r: 0.14, peak: 0.16, out: sfx });
  for (let k = 0; k < 60; k += 2) tone('sine', 1500 + k * 8, t0 + 12.4 + k / 60 * 4.8, { a: 0.001, hold: 0.006, r: 0.03, peak: 0.05, out: sfx });
  tone('sawtooth', 110, t0 + 18.6, { a: 3.6, hold: 0, r: 0.3, peak: 0.05, f2: 520, ft: 3.8, lp: 1800, out: sfx });
  [25.0, 26.2, 27.6].forEach((s, i) => tone('sine', [660, 880, 660][i], t0 + s, { a: 0.003, r: 0.25, peak: 0.2, f2: [990, 1320, 990][i], ft: 0.06, out: sfx }));
  for (let k = 0; k < 60; k += 3) tone('sine', 1500, t0 + 30.4 + k / 60 * 4.6, { a: 0.001, hold: 0.006, r: 0.03, peak: 0.05, out: sfx });
  [[880, 40.2], [1320, 40.3]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.08, out: sfx }));
  tone('sine', 1400, t0 + HH_R - 0.25, { a: 0.02, hold: 0.1, r: 0.2, peak: 0.12, f2: 300, ft: 0.35, out: sfx });
  noiseHit(t0 + HH_R - 0.25, { type: 'bandpass', f: 2500, q: 1, peak: 0.1, a: 0.05, r: 0.3, out: sfx });
  [[660, HH_END], [990, HH_END + 0.08]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.12, out: sfx }));
  for (let k = 0; k < 6; k++) tone('sine', 500 + k * 90, t0 + 48.2 + k * 0.09, { a: 0.003, r: 0.12, peak: 0.12, f2: 900 + k * 90, ft: 0.05, out: sfx });
}
