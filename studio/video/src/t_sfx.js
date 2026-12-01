  // sfx (lesson 1.4)
  tone('sine', 70, t0 + 0.02, { a: 0.005, hold: 0.1, r: 1.6, peak: 0.45, f2: 38, ft: 1.0, out: sfx });
  noiseHit(t0 + 0.02, { type: 'lowpass', f: 900, peak: 0.12, a: 0.01, r: 0.9, out: sfx });
  for (const B of EV.boundaries) {
    const st = t0 + B - 0.5;
    const fl = noiseHit(st, { type: 'bandpass', f: 400, q: 1.4, peak: 0.28, a: 0.42, hold: 0, r: 0.35, out: sfx });
    fl.frequency.setValueAtTime(350, st); fl.frequency.exponentialRampToValueAtTime(4200, st + 0.55);
  }
  const stepTime = (shot, tau) => t0 + shot * 6 + 0.6 + tau / TAU_MAX * 4.6;
  RUNS[2].forEach(([tau]) => tone('sine', 1650, stepTime(2, tau), { a: 0.001, hold: 0.006, r: 0.03, peak: 0.05, out: sfx }));
  RUNS[3].forEach(([tau]) => tone('triangle', 420, stepTime(3, tau), { a: 0.002, r: 0.12, peak: 0.16, out: sfx }));
  RUNS[4].slice(0, 4).forEach(([tau], k) => tone('triangle', 420 + k * 120, stepTime(4, tau), { a: 0.002, r: 0.12, peak: 0.16, out: sfx }));
  tone('sine', 90, t0 + BOOM, { a: 0.003, r: 0.9, peak: 0.7, f2: 32, ft: 0.6, out: sfx });
  noiseHit(t0 + BOOM, { type: 'lowpass', f: 1500, peak: 0.35, a: 0.003, r: 0.7, out: sfx });
  for (let k = 0; k < 16; k++) tone('sine', 900 + k * 40, t0 + 30.5 + k * 3.2 / 15, { a: 0.002, hold: 0.01, r: 0.08, peak: 0.12, out: sfx });
  tone('sawtooth', 120, t0 + 42.6, { a: 2.0, hold: 0, r: 0.2, peak: 0.04, f2: 700, ft: 2.2, lp: 2500, out: sfx });
  tone('sawtooth', 120, t0 + 42.6, { a: 4.2, hold: 0, r: 0.25, peak: 0.035, f2: 700, ft: 4.4, lp: 2500, out: sfx });
  [[880, 49.0], [1320, 49.1]].forEach(([f, s]) => tone('sine', f, t0 + s, { a: 0.004, r: 1.0, peak: 0.08, out: sfx }));
}
