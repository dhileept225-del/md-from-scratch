// Headless copy of mdfs/src/sims/lab16.js (2D, 64 LJ atoms, rho 0.70, T 0.72) for the Lab 2.8 video.
// Writes traj.json (positions per frame) and prints every number the video shows.
import fs from 'fs';
const N = 64, RHO = 0.70, L = Math.sqrt(N / RHO), RC = 2.5, T0 = 0.72, DT = 0.005, EMTOL = 3.42, USH = 4 * (RC ** -12 - RC ** -6);
let seed = 7; const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 + 1e-12; };
const gauss = () => Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
const mi = a => a - L * Math.round(a / L);
function force(x) { const F = x.map(() => [0, 0]); let U = 0;
  for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) {
    const dx = mi(x[i][0] - x[j][0]), dy = mi(x[i][1] - x[j][1]), r2 = Math.max(dx * dx + dy * dy, 1e-6);
    if (r2 < RC * RC) { const s6 = 1 / (r2 * r2 * r2), f = 24 * (2 * s6 * s6 - s6) / r2; U += 4 * (s6 * s6 - s6) - USH; F[i][0] += f * dx; F[i][1] += f * dy; F[j][0] -= f * dx; F[j][1] -= f * dy; } }
  return { F, U }; }
const fmax = F => Math.max(...F.map(f => Math.hypot(f[0], f[1])));
const close = x => { let c = 0; for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) if (mi(x[i][0] - x[j][0]) ** 2 + mi(x[i][1] - x[j][1]) ** 2 < 0.64) c++; return c; };
function insert(d) { const x = []; let fails = 0, tries = 0;
  while (x.length < N && fails < 4000) { const c = [rand() * L, rand() * L]; tries++;
    if (x.some(p => mi(p[0] - c[0]) ** 2 + mi(p[1] - c[1]) ** 2 < d * d)) { fails++; continue; } x.push(c); fails = 0; }
  return x; }
function minimize(x) { let { F, U } = force(x), h = 0.01, iter = 0; const frames = [x], fm0 = fmax(F), U0s = U;
  while (true) { const fm = fmax(F); if (fm < EMTOL || iter > 3000) break;
    const xn = x.map((p, i) => [((p[0] + h * F[i][0] / fm) % L + L) % L, ((p[1] + h * F[i][1] / fm) % L + L) % L]); const r = force(xn);
    if (r.U < U) { x = xn; F = r.F; U = r.U; h *= 1.2; frames.push(x); } else h *= 0.2; iter++; }
  return { x, iter, fm0, fm1: fmax(F), U0: U0s / N, U1: U / N, frames }; }
const temp = v => v.reduce((a, p) => a + p[0] * p[0] + p[1] * p[1], 0) / (2 * N - 2);
function bussi(v) { const nf = 2 * N - 2, K = 0.5 * nf * temp(v), Kt = 0.5 * nf * T0, c = Math.exp(-DT / 0.5), R = gauss(); let S = 0; for (let k = 0; k < nf - 1; k++) S += gauss() ** 2;
  const a2 = c + Kt / (nf * K) * (1 - c) * (R * R + S) + 2 * R * Math.sqrt(c * Kt / (nf * K) * (1 - c)); const a = Math.sqrt(Math.max(a2, 0)); v.forEach(p => { p[0] *= a; p[1] *= a; }); }
function nvt(x, tEnd, every = 10, Tstart = T0) {
  const v = x.map(() => [gauss(), gauss()]); const m0 = v.reduce((a, p) => [a[0] + p[0] / N, a[1] + p[1] / N], [0, 0]); v.forEach(p => { p[0] -= m0[0]; p[1] -= m0[1]; });
  const s = Math.sqrt(Tstart / temp(v)); v.forEach(p => { p[0] *= s; p[1] *= s; });
  let { F, U } = force(x); const out = { frames: [x], T: [temp(v)], U: [U / N], t: [0], blew: null }; let step = 0;
  while (step * DT < tEnd - 1e-9) {
    v.forEach((p, i) => { p[0] += 0.5 * DT * F[i][0]; p[1] += 0.5 * DT * F[i][1]; });
    x = x.map((p, i) => [((p[0] + DT * v[i][0]) % L + L) % L, ((p[1] + DT * v[i][1]) % L + L) % L]); ({ F, U } = force(x));
    v.forEach((p, i) => { p[0] += 0.5 * DT * F[i][0]; p[1] += 0.5 * DT * F[i][1]; }); step++;
    const T = temp(v); if (!(T < 1e4)) { out.blew = { step, T }; out.frames.push(x); break; }
    bussi(v);
    if (step % every === 0) { out.frames.push(x); out.T.push(temp(v)); out.U.push(U / N); out.t.push(step * DT); } }
  return out; }
const r2 = a => a.map(p => [+p[0].toFixed(3), +p[1].toFixed(3)]);
// 1) fully random (d = 0)
const xr = insert(0); const fr = force(xr);
console.log('d=0: atoms', xr.length, 'close pairs (<0.8)', close(xr), 'max force', fmax(fr.F).toExponential(2), 'U/N', (fr.U / N).toExponential(2));
// 2) NVT straight from d = 0: blows up
const bl = nvt(xr.map(p => [...p]), 5, 1);
console.log('NVT from d=0: blew', bl.blew);
// 3) strict tolerance d = 1.0: jams
const xj = insert(1.0); console.log('d=1.0: fit', xj.length, 'of', N);
// 4) default d = 0.9, then minimize
const x9 = insert(0.9); const f9 = force(x9); console.log('d=0.9: fit', x9.length, 'close', close(x9), 'fmax', fmax(f9.F).toFixed(1));
const m = minimize(x9.map(p => [...p])); console.log('minimize: iter', m.iter, 'fmax', m.fm0.toFixed(1), '->', m.fm1.toFixed(2), 'U/N', m.U0.toFixed(3), '->', m.U1.toFixed(3), 'frames', m.frames.length);
// 5) NVT from the minimized start, and from a lattice start
const run = nvt(m.x.map(p => [...p]), +process.env.TE, 10);
const lat = []; { const nx = 8, a = L / nx; for (let j = 0; j < 8; j++) for (let i = 0; i < nx; i++) lat.push([(i + 0.5 * (j % 2) + 0.25) * a, (j + 0.5) * (L / 8)]); }
const runL = nvt(lat.map(p => [...p]), +process.env.TE, 10);
const avg = (a, t, t0) => { const s = a.filter((_, k) => t[k] >= t0); return s.reduce((p, q) => p + q, 0) / s.length; };
console.log('NVT min start: T at t=0,0.5,1,2:', [0, 50, 100, 200].map(k => run.T[k / 10 | 0]?.toFixed(3)), ' mean T t>=2', avg(run.T, run.t, 2).toFixed(3), ' U/N t>=5', avg(run.U, run.t, 5).toFixed(3));
console.log('NVT lattice:   U/N t=0', runL.U[0].toFixed(3), ' U/N t>=5', avg(runL.U, runL.t, 5).toFixed(3), 'mean T t>=2', avg(runL.T, runL.t, 2).toFixed(3));
const crossT = run.T.findIndex(T => T > 0.65); console.log('min-start T first > 0.65 at t =', run.t[crossT]);
fs.writeFileSync('traj_long.json', JSON.stringify({ L, rand: r2(xr), jam: r2(xj), ins9: r2(x9), min: m.frames.filter((_, k) => k % 2 === 0 || k === m.frames.length - 1).map(r2), minIter: m.iter,
  blow: bl.frames.slice(0, 200).map(r2), blowInfo: bl.blew, nvt: run.frames.map(r2), nvtT: run.T.map(v => +v.toFixed(3)), nvtU: run.U.map(v => +v.toFixed(3)), nvtUL: runL.U.map(v => +v.toFixed(3)), tt: run.t }));
console.log('min frames saved', Math.ceil(m.frames.length / 2), 'nvt frames', run.frames.length, 'bytes', fs.statSync('traj_long.json').size);
