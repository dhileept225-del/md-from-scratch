// ML potentials from scratch · M1.2 Overfitting, training and test sets.
// Data: Lennard-Jones argon (ε/kB = 119.8 K, σ = 3.405 Å) plus 0.15 meV Gaussian scatter
// (numpy default_rng(2)), energies in meV rounded to 0.001. Same data as the code tab.
import { tex } from '../tex.js';

const KB = 8.617333262e-5, EPS = 119.8 * KB * 1000, SIG = 3.405;
const lj = r => 4 * EPS * ((SIG / r) ** 12 - (SIG / r) ** 6);
const RTR = [3.5, 3.6, 3.7, 3.8, 3.9, 4.0, 4.1, 4.2, 4.3], YTR = [-5.3, -8.476, -9.909, -10.677, -9.919, -9.562, -9.152, -8.28, -7.629];
const RTE = [3.55, 3.75, 3.95, 4.25], YTE = [-7.201, -10.026, -10.038, -8.082];
const ZTR = RTR.map((r, i) => (YTR[i] - lj(r)) / 0.15), ZTE = RTE.map((r, i) => (YTE[i] - lj(r)) / 0.15);   // the scatter, in units of 0.15 meV
const S = r => (r - 3.9) / 0.4;        // scaled variable in [-1, 1] keeps degree 8 well conditioned
const COL = { ink: '#F2F5FA', muted: '#8FA3C7', cyan: '#38E1FF', amber: '#FFC24B', coral: '#FF6B6B', green: '#7EE787' };

function fit(rs, ys, d) {   // least squares via the normal equations (M1.1), Gaussian elimination with pivoting
  const n = d + 1, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  rs.forEach((r, i) => { const x = S(r); for (let j = 0; j < n; j++) { for (let k = 0; k < n; k++) A[j][k] += x ** (j + k); A[j][n] += x ** j * ys[i]; } });
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const m = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= m * A[c][k]; }
  }
  return A.map((row, j) => row[n] / row[j]);
}
const poly = (a, r) => a.reduce((s, c, k) => s + c * S(r) ** k, 0);
const rmse = (a, rs, ys) => Math.sqrt(rs.reduce((s, r, i) => s + (poly(a, r) - ys[i]) ** 2, 0) / rs.length);

export default {
  id: 'overfitting',
  minutes: 12,
  summary: 'A model can fit its training data perfectly and still be useless. Fit nine noisy argon energies with polynomials of rising degree: the error on the training points always falls, but the error on four points the fit never saw falls and then rises again. Keeping data aside to test on is the only honest way to measure a potential, from a polynomial to MACE.',
  learn: [
    'Training error and test error, and why only the second one matters',
    'Underfitting and overfitting, seen on one curve',
    'Why zero training error is a warning sign, not a goal',
    'How to split data so the test is fair',
  ],
  simHint: 'Move the degree slider from 0 to 8 and watch both errors in the chart below the plot. Degree 8 goes through every white point exactly. Then turn the noise to zero: the overfitting almost disappears. Press "New noise" a few times to see how much the best degree depends on the luck of the data.',

  idea: `
  <p>In M1.1 we measured the fit on the same points we fitted. That number, the <b>training error</b>, can always be pushed down by adding parameters: a polynomial of degree 8 passes exactly through 9 points. It tells you how well the model <i>memorised</i>, not how well it will predict.</p>
  <p>Real reference energies carry small errors: DFT convergence, k-points, SCF tolerance. Here we add a scatter of 0.15 meV to Lennard-Jones argon. A flexible enough model fits that scatter too, and wiggles between the points to do it.</p>
  <p>To see the problem, hold some data back. Fit on the <b>training set</b>; measure the error on the <b>test set</b> the fit never saw:</p>
  <figure class="ml-fig"><img src="/img/ml/overfitting.gif" alt="Polynomials of degree 1 to 8 fitted to nine argon energies; the training error falls to zero while the error on four held-out points falls to 0.16 meV at degree 4 and rises to 0.62 meV at degree 8" width="720" height="405" loading="lazy"><figcaption>Training error (white) falls with every extra parameter. Test error (coral) is lowest at degree 4 and grows after.</figcaption></figure>
  <ul>
    <li><b>Underfitting</b> (degree 0–2): too stiff to follow the curve. Both errors are large.</li>
    <li><b>Good fit</b> (degree 3–5): the test error reaches about 0.16 meV, close to the 0.15 meV scatter. You cannot do better than the noise in your reference data.</li>
    <li><b>Overfitting</b> (degree 6–8): training error keeps falling to zero, test error climbs to 0.62 meV.</li>
  </ul>
  <p>ML potentials have thousands to millions of parameters, so they can overfit badly. Every paper reports errors on a test set for this reason, and part M5 adds a third set, the <b>validation set</b>, for choosing settings such as the degree here, so that the test set stays untouched until the end.</p>
  <div class="callout"><b>Key idea.</b> Judge a model only on data it was not trained on. Training error measures memory; test error measures prediction.</div>`,

  hand: `
  <p>Four held-out energies, and what three fits (trained on the nine other points) predict for them, in meV:</p>
  <div class="tbl"><table><tr><th>r (Å)</th><th>data</th><th>degree 2</th><th>degree 4</th><th>degree 8</th></tr>
  <tr><td>3.55</td><td>−7.201</td><td>−7.108</td><td>−7.155</td><td>−8.210</td></tr>
  <tr><td>3.75</td><td>−10.026</td><td>−9.645</td><td>−10.301</td><td>−10.567</td></tr>
  <tr><td>3.95</td><td>−10.038</td><td>−10.315</td><td>−9.898</td><td>−9.648</td></tr>
  <tr><td>4.25</td><td>−8.082</td><td>−7.820</td><td>−8.009</td><td>−8.332</td></tr></table></div>
  <p>Test error = root of the mean squared difference, prediction minus data:</p>
  <div class="calc">degree 2: errors 0.093, 0.381, −0.277, 0.262
          squares 0.008649 + 0.145161 + 0.076729 + 0.068644 = 0.299183
          RMS = √(0.299183 / 4) = √0.074796 = 0.273 meV
degree 4: errors 0.046, −0.275, 0.140, 0.073
          squares 0.002116 + 0.075625 + 0.019600 + 0.005329 = 0.102670
          RMS = √(0.102670 / 4) = √0.025668 = 0.160 meV
degree 8: errors −1.009, −0.541, 0.390, −0.250
          squares 1.018081 + 0.292681 + 0.152100 + 0.062500 = 1.525362
          RMS = √(1.525362 / 4) = √0.381341 = 0.618 meV</div>
  <p>On the training points the same three fits score 0.606, 0.140 and 0.000 meV. Ranked by training error, degree 8 wins; ranked by test error, it is the worst of the three. (The page's own fit gives 0.617 for degree 8: the table rounds the predictions to 0.001.)</p>
  <p><button class="btn sm" data-k="hand">Fit and score degrees 0 to 8</button></p>
  <div class="ml-hand-out"></div>`,

  algorithm: `
  <ol>
    <li><b>Shuffle</b> the data, then split it once, before any fitting: typically 80% training, 10% validation, 10% test.</li>
    <li><b>Fit</b> each candidate model (each degree here) on the training set only.</li>
    <li><b>Choose</b> the candidate with the lowest error on the validation set.</li>
    <li><b>Report</b> the error of that one model on the test set, once. If you go back and change the model after looking at it, the test set has become a validation set.</li>
  </ol>
  <p>For atomistic data, a random split can be too kind: frames 100 fs apart in one MD run are nearly identical, so the "test" frame was effectively in the training set. Split by trajectory, by temperature or by composition when you want to know how the potential will do on something new.</p>`,

  maths() {
    return `
  <p>Let the data be ${tex('y = f(r) + \\varepsilon')} with noise of variance ${tex('\\sigma^2')}. For a model ${tex('\\hat f')} fitted on a random training set, the expected squared error at a new point splits into three parts:</p>
  ${tex('\\mathbb{E}\\big[(y - \\hat f(r))^2\\big] = \\underbrace{\\big(f(r) - \\mathbb{E}\\hat f(r)\\big)^2}_{\\text{bias}^2} + \\underbrace{\\mathrm{Var}\\,\\hat f(r)}_{\\text{variance}} + \\underbrace{\\sigma^2}_{\\text{noise}}', true)}
  <p>A stiff model (low degree) has high <b>bias</b>: even with perfect data it cannot match the curve. A flexible model has high <b>variance</b>: change the noise in the training data and the fit changes a lot. Adding parameters trades bias for variance, so the test error has a minimum in between. The noise term sets a floor no model can beat: here ${tex('\\sigma = 0.15')} meV.</p>
  <p>With ${tex('N')} training points and ${tex('p')} parameters fitted by least squares to a correct model, the expected training error is ${tex('\\sigma^2 (1 - p/N)')}: it shrinks to zero as ${tex('p \\to N')} even though the model is not getting better. That is why training error cannot be used to choose ${tex('p')}.</p>`;
  },

  code: {
    note: 'The full train/test scan with NumPy. Output when run (Nov 2026), RMS error in meV: degree 2 train 0.606 test 0.273; degree 4 train 0.140 test 0.160; degree 8 train 0.000 test 0.617.',
    src: `# Train/test split: fit polynomials of increasing degree to 9 noisy argon energies,
# then score each on 4 energies the fit never saw.
import numpy as np

kB = 8.617333262e-5
eps, sigma = 119.8 * kB * 1000, 3.405                   # meV, Angstrom
E_lj = lambda r: 4 * eps * ((sigma / r)**12 - (sigma / r)**6)

rng = np.random.default_rng(2)
r_train = np.round(np.arange(3.5, 4.31, 0.1), 2)        # 9 training points
r_test = np.array([3.55, 3.75, 3.95, 4.25])             # 4 held-out points
E_train = np.round(E_lj(r_train) + np.round(rng.normal(0, 0.15, 9), 3), 3)   # 0.15 meV scatter
E_test = np.round(E_lj(r_test) + np.round(rng.normal(0, 0.15, 4), 3), 3)

rmse = lambda a, b: np.sqrt(np.mean((a - b)**2))
for d in range(9):
    a = np.polyfit(r_train - 3.9, E_train, d)            # least squares, as in M1.1
    tr = rmse(np.polyval(a, r_train - 3.9), E_train)
    te = rmse(np.polyval(a, r_test - 3.9), E_test)
    print(f'degree {d}: train {tr:.3f}  test {te:.3f} meV')`,
  },

  quiz: [
    { q: 'A degree-8 polynomial has zero error on its 9 training points. What does that tell you about its predictions?', options: ['They are perfect', 'Nothing by itself: it may have memorised the noise', 'They are wrong everywhere', 'The data must be noise-free'], answer: 1, why: 'With as many parameters as points, zero training error is guaranteed. Here its test error is 0.62 meV, the worst of the three fits.' },
    { q: 'The noise in the reference data is 0.15 meV. The best test error is 0.16 meV. Should you try a more flexible model to get lower?', options: ['Yes, aim for zero', 'No: you are at the noise floor; better reference data is the only way down', 'Yes, degree 8 will do it', 'Only if you add forces'], answer: 1, why: 'The test data carry the same 0.15 meV scatter, so no model can predict them more closely on average.' },
    { q: 'You try ten degrees and keep the one with the lowest test error. What is wrong?', options: ['Nothing', 'You used the test set to choose, so its error is now optimistic; use a separate validation set to choose', 'Ten is too many', 'Test sets should be larger than training sets'], answer: 1, why: 'Choose on validation, report on test once. Otherwise the reported error is biased low.' },
    { q: 'You split 10,000 frames of one MD run at random into training and test. Why might the test error look too good?', options: ['Random splits are always biased', 'Neighbouring frames are nearly identical, so test frames have near-copies in the training set', 'MD frames have no noise', 'The test set is too small'], answer: 1, why: 'Split by trajectory, temperature or composition to measure how the potential does on genuinely new structures.' },
  ],

  mount(root) {
    const el = root.querySelector('#sim');
    el.classList.add('sim');
    el.innerHTML = `
    <div class="sim-view"><canvas data-c="fit"></canvas></div>
    <div class="sim-ctrl">
      <label>Polynomial degree <output data-o="d"></output><input type="range" data-k="d" min="0" max="8" step="1" value="2"></label>
      <label>Noise in the data <output data-o="n"></output><input type="range" data-k="n" min="0" max="0.4" step="0.01" value="0.15"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 12px"><button class="btn sm ghost" data-b="new">New noise</button><button class="btn sm ghost" data-b="reset">Reset</button></div>
      <div class="readouts">
        <div><span>Training error</span><b data-o="tr"></b></div>
        <div><span>Test error</span><b data-o="te"></b></div>
      </div>
      <div style="height:170px;margin-top:12px"><canvas data-c="err" style="width:100%;height:100%;display:block"></canvas></div>
      <p class="muted small">RMS error in meV for every degree, at the current noise. White: training. Coral: test. Green ring: lowest test error.</p>
    </div>`;
    const cv = el.querySelector('[data-c=fit]'), cx = cv.getContext('2d'), view = el.querySelector('.sim-view');
    const ce = el.querySelector('[data-c=err]'), ex = ce.getContext('2d'), o = {};
    el.querySelectorAll('[data-o]').forEach(e => o[e.dataset.o] = e);
    const st = { d: 2, n: 0.15, ztr: ZTR.slice(), zte: ZTE.slice() };
    const round3 = v => Math.round(v * 1000) / 1000;
    const data = () => ({ ytr: RTR.map((r, i) => round3(lj(r) + st.n * st.ztr[i])), yte: RTE.map((r, i) => round3(lj(r) + st.n * st.zte[i])) });
    const gauss = () => { const u = 1 - Math.random(), v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    let W = 600, H = 420, EW = 300, EH = 170;
    function draw() {
      const { ytr, yte } = data(), a = fit(RTR, ytr, st.d);
      const all = [...Array(9).keys()].map(d => { const b = fit(RTR, ytr, d); return [rmse(b, RTR, ytr), rmse(b, RTE, yte)]; });
      const tr = all[st.d][0], te = all[st.d][1], best = all.reduce((k, v, i) => v[1] < all[k][1] ? i : k, 0);
      o.d.textContent = st.d; o.n.textContent = `${st.n.toFixed(2)} meV`;
      o.tr.textContent = `${tr.toFixed(3)} meV`; o.te.textContent = `${te.toFixed(3)} meV`;
      o.te.style.color = st.d === best ? COL.green : te > 1.5 * all[best][1] ? COL.coral : COL.ink;
      // fit plot
      const rL = 3.42, rR = 4.38, eB = -11.5, eT = -4.5, p = { l: 40, r: 10, t: 12, b: 30 };
      const X = r => p.l + (r - rL) / (rR - rL) * (W - p.l - p.r), Y = e => p.t + (eT - e) / (eT - eB) * (H - p.t - p.b);
      cx.clearRect(0, 0, W, H);
      cx.strokeStyle = 'rgba(143,163,199,.4)'; cx.lineWidth = 1; cx.fillStyle = COL.muted; cx.font = '12px system-ui';
      cx.beginPath(); cx.moveTo(p.l, p.t); cx.lineTo(p.l, H - p.b); cx.lineTo(W - p.r, H - p.b); cx.stroke();
      for (let r = 3.5; r <= 4.31; r += 0.2) cx.fillText(r.toFixed(1), X(r) - 9, H - p.b + 16);
      for (let e = -11; e <= -5; e += 2) cx.fillText(String(e), 6, Y(e) + 4);
      cx.fillText('r (Å)', W - p.r - 34, H - p.b - 6); cx.fillText('E (meV)', p.l + 6, p.t + 12);
      const line = (fn, c, w, dash) => { cx.save(); cx.beginPath(); cx.rect(p.l, p.t, W - p.l - p.r, H - p.t - p.b); cx.clip();
        cx.strokeStyle = c; cx.lineWidth = w; cx.setLineDash(dash || []); cx.beginPath();
        for (let px = p.l; px <= W - p.r; px += 2) { const r = rL + (px - p.l) / (W - p.l - p.r) * (rR - rL), y = Y(Math.max(-40, Math.min(40, fn(r)))); px === p.l ? cx.moveTo(px, y) : cx.lineTo(px, y); }
        cx.stroke(); cx.restore(); };
      line(lj, COL.muted, 1.5, [5, 6]); line(r => poly(a, r), COL.cyan, 3);
      RTR.forEach((r, i) => { cx.fillStyle = COL.ink; cx.beginPath(); cx.arc(X(r), Y(ytr[i]), 6, 0, 7); cx.fill(); });
      RTE.forEach((r, i) => { cx.strokeStyle = COL.coral; cx.lineWidth = 3; cx.beginPath(); cx.arc(X(r), Y(yte[i]), 7, 0, 7); cx.stroke(); });
      cx.fillStyle = COL.cyan; cx.font = '600 14px system-ui'; cx.fillText(`degree ${st.d}`, W - p.r - 80, p.t + 16);
      // error chart
      const q = { l: 30, r: 8, t: 8, b: 20 }, ymax = Math.max(0.8, ...all.map(v => Math.min(Math.max(v[0], v[1]), 3))) * 1.05;
      const EX = d => q.l + d / 8 * (EW - q.l - q.r), EY = v => q.t + (1 - Math.min(v, ymax) / ymax) * (EH - q.t - q.b);
      ex.clearRect(0, 0, EW, EH); ex.strokeStyle = 'rgba(143,163,199,.4)'; ex.lineWidth = 1; ex.fillStyle = COL.muted; ex.font = '11px system-ui';
      ex.beginPath(); ex.moveTo(q.l, q.t); ex.lineTo(q.l, EH - q.b); ex.lineTo(EW - q.r, EH - q.b); ex.stroke();
      for (let d = 0; d <= 8; d++) ex.fillText(String(d), EX(d) - 3, EH - 6);
      ex.fillText(ymax.toFixed(1), 2, q.t + 8); ex.fillText('0', 18, EH - q.b);
      ex.fillStyle = 'rgba(56,225,255,.12)'; ex.fillRect(EX(st.d) - 8, q.t, 16, EH - q.t - q.b);
      [[0, COL.ink], [1, COL.coral]].forEach(([k, c]) => { ex.strokeStyle = c; ex.lineWidth = 2; ex.beginPath(); all.forEach((v, d) => d ? ex.lineTo(EX(d), EY(v[k])) : ex.moveTo(EX(d), EY(v[k]))); ex.stroke();
        all.forEach((v, d) => { ex.fillStyle = c; ex.beginPath(); ex.arc(EX(d), EY(v[k]), 3, 0, 7); ex.fill(); }); });
      ex.strokeStyle = COL.green; ex.lineWidth = 2; ex.beginPath(); ex.arc(EX(best), EY(all[best][1]), 7, 0, 7); ex.stroke();
    }
    const resize = () => { const dp = Math.min(devicePixelRatio || 1, 2); W = view.clientWidth; H = view.clientHeight; cv.width = W * dp; cv.height = H * dp; cx.setTransform(dp, 0, 0, dp, 0, 0);
      EW = ce.clientWidth; EH = ce.clientHeight; ce.width = EW * dp; ce.height = EH * dp; ex.setTransform(dp, 0, 0, dp, 0, 0); draw(); };
    const ro = new ResizeObserver(resize); ro.observe(view); ro.observe(ce);
    el.querySelector('[data-k=d]').oninput = e => { st.d = +e.target.value; draw(); };
    el.querySelector('[data-k=n]').oninput = e => { st.n = +e.target.value; draw(); };
    el.querySelector('[data-b=new]').onclick = () => { st.ztr = RTR.map(gauss); st.zte = RTE.map(gauss); draw(); };
    el.querySelector('[data-b=reset]').onclick = () => { st.ztr = ZTR.slice(); st.zte = ZTE.slice(); st.n = 0.15; st.d = 2; el.querySelector('[data-k=n]').value = 0.15; el.querySelector('[data-k=d]').value = 2; draw(); };

    const hb = root.querySelector('[data-k=hand]'), out = root.querySelector('.ml-hand-out');
    if (hb) hb.onclick = () => {
      const rows = [...Array(9).keys()].map(d => { const a = fit(RTR, YTR, d); return `<tr><td>${d}</td><td>${rmse(a, RTR, YTR).toFixed(3)}</td><td>${rmse(a, RTE, YTE).toFixed(3)}</td></tr>`; }).join('');
      out.innerHTML = `<div class="tbl"><table><tr><th>degree</th><th>train (meV)</th><th>test (meV)</th></tr>${rows}</table></div><p>Same as by hand for degrees 2, 4 and 8, and the same as the NumPy code.</p>`;
    };
    return () => ro.disconnect();
  },
};
