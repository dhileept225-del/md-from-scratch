// ML potentials from scratch · M1.1 Fitting is learning: least squares.
// Data: Lennard-Jones argon (ε/kB = 119.8 K, σ = 3.405 Å), energies in meV rounded to 0.001.
import { tex } from '../tex.js';

const KB = 8.617333262e-5, EPS = 119.8 * KB * 1000, SIG = 3.405;
const lj = r => 4 * EPS * ((SIG / r) ** 12 - (SIG / r) ** 6);
const R0 = [3.6, 3.7, 3.8, 3.9, 4.0], E0 = R0.map(r => Math.round(lj(r) * 1000) / 1000);
const XC = 3.8;   // centre: x = r - 3.8
const COL = { ink: '#F2F5FA', muted: '#8FA3C7', cyan: '#38E1FF', amber: '#FFC24B', coral: '#FF6B6B', green: '#7EE787' };

// least squares: solve (XᵀX) a = Xᵀy for a polynomial of degree d in x = r - XC
function fit(rs, ys, d) {
  const n = d + 1, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  rs.forEach((r, i) => { const x = r - XC; for (let j = 0; j < n; j++) { for (let k = 0; k < n; k++) A[j][k] += x ** (j + k); A[j][n] += x ** j * ys[i]; } });
  for (let c = 0; c < n; c++) {      // Gaussian elimination with partial pivoting
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const m = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= m * A[c][k]; }
  }
  return A.map((row, j) => row[n] / row[j]);
}
const poly = (a, r) => a.reduce((s, c, k) => s + c * (r - XC) ** k, 0);

export default {
  id: 'least-squares',
  minutes: 12,
  summary: 'Training an ML potential means choosing numbers so that a formula matches reference energies as closely as possible. The simplest case has a closed-form answer: fit a polynomial to five energies of the argon dimer by least squares. Every idea that comes later (the loss, the parameters, the danger of trusting a fit outside its data) is already here.',
  learn: [
    'What "learning" means: pick parameters that minimise a loss',
    'The least-squares loss and why it is a sum of squares',
    'The normal equations, solved by hand for a quadratic',
    'Why a good fit inside the data can be useless outside it',
  ],
  simHint: 'Drag the white points up or down and watch the fit follow. Change the degree: degree 4 passes through all five points exactly. Then look outside the shaded data range: compare the fit with the true curve (dashed).',

  idea: `
  <p>A potential is a formula with adjustable numbers. A Lennard-Jones potential has two (ε and σ); MACE has about a million. <b>Learning</b> is choosing those numbers so that the formula reproduces reference data, here energies of an argon dimer at five separations.</p>
  <p>To choose, we need a single number that says how wrong the formula is: the <b>loss</b>. The usual choice adds up the squared differences between prediction and data:</p>
  ${tex('L(a) = \\sum_{i=1}^{N} \\big(E_i - f(r_i; a)\\big)^2', true)}
  <p>Squaring makes every error positive, punishes large errors more than small ones, and gives a smooth bowl-shaped loss with one lowest point. The figure shows it literally: each square's side is one error, and least squares makes the total yellow area as small as possible.</p>
  <figure class="ml-fig"><img src="/img/ml/least-squares.gif" alt="A parabola moves until the squares on the residuals between it and five argon dimer energies are as small as possible; the sum of squares falls from 1.718 to 0.043 meV²" width="720" height="405" loading="lazy"><figcaption>Fitting a quadratic to five Lennard-Jones argon energies. The sum of squared errors falls to 0.043 meV² at the best fit.</figcaption></figure>
  <p>When the formula is a <b>polynomial</b>, the loss is a quadratic function of the coefficients, and its minimum can be written down directly: the <b>normal equations</b> (see Maths). No iteration, no learning rate, one exact answer. Neural networks lose this convenience, which is why part M1.4 needs gradient descent.</p>
  <p>The fit is only trustworthy where there is data. A quadratic that matches 3.6–4.0 Å to 0.09 meV predicts +31 meV at 5.0 Å, where the true energy is −3.7 meV. ML potentials fail the same way when MD wanders into structures unlike their training set (part M5).</p>
  <div class="callout"><b>Key idea.</b> Learning = minimising a loss over parameters. Least squares is the simplest case, and the warning comes with it: a fit is an interpolation, not a law of physics.</div>`,

  hand: `
  <p>Five energies of the argon dimer (Lennard-Jones argon, ε/k<sub>B</sub> = 119.8 K, σ = 3.405 Å, in meV). Use ${tex('x = r - 3.8')} Å so the points are symmetric about zero:</p>
  <div class="tbl"><table><tr><th>r (Å)</th><td>3.6</td><td>3.7</td><td>3.8</td><td>3.9</td><td>4.0</td></tr>
  <tr><th>x (Å)</th><td>−0.2</td><td>−0.1</td><td>0</td><td>0.1</td><td>0.2</td></tr>
  <tr><th>E (meV)</th><td>−8.398</td><td>−9.847</td><td>−10.311</td><td>−10.189</td><td>−9.734</td></tr></table></div>
  <p>Fit ${tex('E \\approx a_0 + a_1 x + a_2 x^2')}. The five sums the normal equations need:</p>
  <div class="calc">Σx² = 0.04 + 0.01 + 0 + 0.01 + 0.04 = 0.1          Σx⁴ = 0.0016 + 0.0001 + 0 + 0.0001 + 0.0016 = 0.0034
Σx = Σx³ = 0   (the points are symmetric)
ΣE   = −8.398 − 9.847 − 10.311 − 10.189 − 9.734 = −48.479
ΣxE  = (−0.2)(−8.398) + (−0.1)(−9.847) + (0.1)(−10.189) + (0.2)(−9.734)
     = 1.6796 + 0.9847 − 1.0189 − 1.9468 = −0.3014
Σx²E = 0.04(−8.398) + 0.01(−9.847) + 0.01(−10.189) + 0.04(−9.734)
     = −0.33592 − 0.09847 − 0.10189 − 0.38936 = −0.92564</div>
  <p>Because Σx = Σx³ = 0, the equation for ${tex('a_1')} separates from the others:</p>
  <div class="calc">a₁ = ΣxE / Σx² = −0.3014 / 0.1 = −3.014 meV/Å
D  = 5·Σx⁴ − (Σx²)² = 0.017 − 0.01 = 0.007
a₂ = (5·Σx²E − Σx²·ΣE) / D = (−4.6282 + 4.8479) / 0.007 = 0.2197 / 0.007 = 31.386 meV/Å²
a₀ = (Σx⁴·ΣE − Σx²·Σx²E) / D = (−0.164829 + 0.092564) / 0.007 = −10.3235 meV</div>
  <p>Read physics off the fit. The minimum is where the slope ${tex('a_1 + 2a_2x')} is zero:</p>
  <div class="calc">x* = −a₁ / (2a₂) = 3.014 / 62.771 = 0.0480 Å   →  r* = 3.848 Å   (exact: 2^(1/6)σ = 3.822 Å)
curvature 2a₂ = 62.8 meV/Å²   (exact at the minimum: 50.9 meV/Å²)</div>
  <p>Close, but biased: the real well is steeper on the inside than the outside, and a parabola cannot be lopsided. Press the button to let the page solve the same system.</p>
  <p><button class="btn sm" data-k="hand">Solve the normal equations</button></p>
  <div class="ml-hand-out"></div>`,

  algorithm: `
  <ol>
    <li>Choose the model: ${tex('f(x;a) = \\sum_{k=0}^{d} a_k x^k')}, with ${tex('x')} centred on the data.</li>
    <li>Build the design matrix ${tex('X')}: one row per data point, columns ${tex('1, x_i, x_i^2, \\dots, x_i^d')}.</li>
    <li>Form ${tex('X^{\\mathsf T}X')} (size ${tex('(d{+}1)\\times(d{+}1)')}) and ${tex('X^{\\mathsf T}y')}.</li>
    <li>Solve ${tex('X^{\\mathsf T}X\\,a = X^{\\mathsf T}y')} (Gaussian elimination; in practice a QR or SVD solver such as <code>numpy.linalg.lstsq</code>, which is more stable).</li>
    <li>Report the error on the data, and never use the fit far outside the range of the data.</li>
  </ol>
  <p>Centring matters: with raw ${tex('r \\approx 4')} Å the columns ${tex('1, r, r^2')} are nearly parallel, and ${tex('X^{\\mathsf T}X')} becomes hard to invert accurately.</p>`,

  maths() {
    return `
  <p>Write the predictions for all points at once: ${tex('\\hat y = X a')}. The loss is</p>
  ${tex('L(a) = \\lVert y - Xa \\rVert^2 = (y - Xa)^{\\mathsf T}(y - Xa).', true)}
  <p>At the minimum the gradient with respect to every ${tex('a_k')} is zero:</p>
  ${tex('\\nabla_a L = -2X^{\\mathsf T}(y - Xa) = 0 \\;\\Rightarrow\\; X^{\\mathsf T}X\\,a = X^{\\mathsf T}y .', true)}
  <p>These are the <b>normal equations</b>: the residual ${tex('y - Xa')} is perpendicular ("normal") to every column of ${tex('X')}. Since ${tex('L')} is quadratic in ${tex('a')} and ${tex('X^{\\mathsf T}X')} is positive definite when the columns are independent, this stationary point is the unique minimum.</p>
  <p>For the quadratic with symmetric points (${tex('\\sum x = \\sum x^3 = 0')}):</p>
  ${tex('\\begin{pmatrix} N & 0 & \\sum x^2 \\\\ 0 & \\sum x^2 & 0 \\\\ \\sum x^2 & 0 & \\sum x^4 \\end{pmatrix}\\begin{pmatrix} a_0 \\\\ a_1 \\\\ a_2 \\end{pmatrix} = \\begin{pmatrix} \\sum E \\\\ \\sum xE \\\\ \\sum x^2E \\end{pmatrix}', true)}
  <p>The middle row gives ${tex('a_1')} alone; the outer two rows are a 2×2 system for ${tex('a_0, a_2')}, solved by Cramer's rule in the hand calculation.</p>
  <p>With ${tex('N')} points and degree ${tex('d = N - 1')}, ${tex('X')} is square and the fit passes through every point (zero loss). Zero training error is not the goal; part M1.2 shows why.</p>`;
  },

  code: {
    note: 'The same fit with NumPy. Output when run (Nov 2026): a = −10.3235, −3.014, 31.3857; minimum 3.848 Å (exact 3.822); RMS error 0.0925 meV; at r = 5.0 Å the fit gives +31.255 meV against the true −3.708.',
    src: `# Fit a quadratic to 5 energies of the argon dimer (Lennard-Jones argon, meV).
import numpy as np

kB = 8.617333262e-5                       # eV/K
eps, sigma = 119.8 * kB * 1000, 3.405     # meV, Angstrom
E_lj = lambda r: 4 * eps * ((sigma / r)**12 - (sigma / r)**6)

r = np.array([3.6, 3.7, 3.8, 3.9, 4.0])
E = np.round(E_lj(r), 3)                  # the "data"
x = r - 3.8                               # centre the variable: better-conditioned fit

X = np.vander(x, 3, increasing=True)      # columns 1, x, x^2
a, *_ = np.linalg.lstsq(X, E, rcond=None) # same as solving X^T X a = X^T E
print('a0, a1, a2 =', a.round(4))
print('fitted minimum r =', round(3.8 - a[1] / (2 * a[2]), 4), 'A  (exact', round(2**(1/6) * sigma, 4), ')')
print('RMS error on the data =', round(np.sqrt(np.mean((X @ a - E)**2)), 4), 'meV')
for rr in (3.4, 5.0):
    print(f'r = {rr}: fit {np.polyval(a[::-1], rr - 3.8):8.3f}  true {E_lj(rr):8.3f} meV')`,
  },

  quiz: [
    { q: 'In machine learning, what does "training" a model mean?', options: ['Running MD with it', 'Choosing its parameters to minimise a loss on reference data', 'Collecting DFT data', 'Making it obey symmetries'], answer: 1, why: 'A polynomial, a Lennard-Jones potential and MACE are all trained this way; only the formula and the way of finding the minimum differ.' },
    { q: 'Why can a polynomial be fitted in one step while a neural network cannot?', options: ['Polynomials have fewer parameters', 'The polynomial\'s loss is quadratic in its coefficients, so setting the gradient to zero gives linear equations', 'Neural networks need forces', 'Polynomials are always exact'], answer: 1, why: 'The model is linear in its coefficients even though it is curved in r. A network is not linear in its weights, so the minimum must be found by iteration (gradient descent).' },
    { q: 'The quadratic fit puts the argon minimum at 3.848 Å; the exact value is 3.822 Å. Why the difference?', options: ['Rounding errors', 'Too few points', 'The real well is lopsided (steeper inside than outside) and a parabola is symmetric', 'The normal equations are approximate'], answer: 2, why: 'A parabola is symmetric about its minimum, so it shifts its minimum toward the softer side to fit the points. More flexibility (higher degree, or a better functional form) removes the bias.' },
    { q: 'The fit matches the data to 0.09 meV between 3.6 and 4.0 Å. What does it predict at 5.0 Å?', options: ['About −3.7 meV, close to the truth', 'About +31 meV, completely wrong', 'Exactly zero', 'It cannot be evaluated there'], answer: 1, why: 'Outside its data a fit is unconstrained. ML potentials fail the same way on structures unlike their training set.' },
  ],

  mount(root) {
    const el = root.querySelector('#sim');
    el.classList.add('sim');
    el.innerHTML = `
    <div class="sim-view"><canvas style="touch-action:none"></canvas></div>
    <div class="sim-ctrl">
      <div style="margin-bottom:6px" class="muted small">Polynomial degree</div>
      <div class="seg mini" style="margin-bottom:12px">${[1, 2, 3, 4].map(d => `<button data-d="${d}"${d === 2 ? ' class="on"' : ''}>${d}</button>`).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn sm ghost" data-b="noise">Add noise</button><button class="btn sm ghost" data-b="reset">Reset data</button></div>
      <div class="readouts">
        <div><span>Sum of squares</span><b data-o="ss"></b></div>
        <div><span>RMS error</span><b data-o="rms"></b></div>
        <div><span>Fitted minimum</span><b data-o="rmin"></b></div>
        <div><span>Fit at 5.0 Å</span><b data-o="at5"></b></div>
      </div>
      <p class="muted small" data-o="coef" style="font-family:ui-monospace,monospace"></p>
      <p class="muted small">meV and Å. Dashed: true Lennard-Jones curve (exact minimum 3.822 Å, −10.324 meV; at 5.0 Å −3.708 meV).</p>
    </div>`;
    const cv = el.querySelector('canvas'), cx = cv.getContext('2d'), view = el.querySelector('.sim-view'), o = {};
    el.querySelectorAll('[data-o]').forEach(e => o[e.dataset.o] = e);
    const st = { d: 2, ys: E0.slice(), drag: -1 };
    let W = 600, H = 420;
    const rL = 3.3, rR = 5.2, eB = -11, eT = -5, pad = { l: 46, r: 12, t: 14, b: 34 };
    const X = r => pad.l + (r - rL) / (rR - rL) * (W - pad.l - pad.r), Y = e => pad.t + (eT - e) / (eT - eB) * (H - pad.t - pad.b);
    const invY = py => eT - (py - pad.t) / (H - pad.t - pad.b) * (eT - eB);
    const f2 = v => (Math.abs(v) < 1000 ? v.toFixed(3) : v.toExponential(2));
    function draw() {
      const a = fit(R0, st.ys, st.d), res = R0.map((r, i) => st.ys[i] - poly(a, r)), ss = res.reduce((s, v) => s + v * v, 0);
      o.ss.textContent = `${ss.toFixed(4)} meV²`; o.rms.textContent = `${Math.sqrt(ss / 5).toFixed(4)} meV`;
      let best = null; for (let r = 3.4; r <= 4.4; r += 0.0005) { const e = poly(a, r); if (best === null || e < best[1]) best = [r, e]; }
      o.rmin.textContent = best[0] > 3.401 && best[0] < 4.399 ? `${best[0].toFixed(3)} Å` : 'none in 3.4–4.4 Å';
      o.at5.textContent = `${poly(a, 5).toFixed(2)} meV`; o.at5.style.color = Math.abs(poly(a, 5) - lj(5)) > 1 ? COL.coral : COL.green;
      o.coef.textContent = 'a = ' + a.map(v => f2(v)).join(', ') + '  (x = r − 3.8 Å)';
      cx.clearRect(0, 0, W, H);
      // data range shading
      cx.fillStyle = 'rgba(56,225,255,0.06)'; cx.fillRect(X(3.6), pad.t, X(4.0) - X(3.6), H - pad.t - pad.b);
      // axes and ticks
      cx.strokeStyle = 'rgba(143,163,199,.4)'; cx.lineWidth = 1; cx.fillStyle = COL.muted; cx.font = '12px system-ui';
      cx.beginPath(); cx.moveTo(pad.l, pad.t); cx.lineTo(pad.l, H - pad.b); cx.lineTo(W - pad.r, H - pad.b); cx.stroke();
      for (let r = 3.4; r <= 5.21; r += 0.2) { cx.fillText(r.toFixed(1), X(r) - 9, H - pad.b + 16); }
      for (let e = -11; e <= -5; e += 1) { cx.fillText(String(e), 8, Y(e) + 4); cx.beginPath(); cx.moveTo(pad.l - 4, Y(e)); cx.lineTo(pad.l, Y(e)); cx.stroke(); }
      cx.fillText('r (Å)', W - pad.r - 34, H - pad.b - 6); cx.fillText('E (meV)', pad.l + 6, pad.t + 12);
      const line = (fn, c, w, dash) => { cx.save(); cx.beginPath(); cx.rect(pad.l, pad.t, W - pad.l - pad.r, H - pad.t - pad.b); cx.clip();
        cx.strokeStyle = c; cx.lineWidth = w; cx.setLineDash(dash || []); cx.beginPath();
        for (let px = pad.l; px <= W - pad.r; px += 2) { const r = rL + (px - pad.l) / (W - pad.l - pad.r) * (rR - rL), y = Y(Math.max(-60, Math.min(60, fn(r)))); px === pad.l ? cx.moveTo(px, y) : cx.lineTo(px, y); }
        cx.stroke(); cx.restore(); };
      line(lj, COL.muted, 2, [6, 6]); line(r => poly(a, r), COL.cyan, 3);
      // residuals and points
      R0.forEach((r, i) => { cx.strokeStyle = COL.amber; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(X(r), Y(st.ys[i])); cx.lineTo(X(r), Y(poly(a, r))); cx.stroke();
        cx.fillStyle = COL.ink; cx.beginPath(); cx.arc(X(r), Y(st.ys[i]), st.drag === i ? 9 : 7, 0, 7); cx.fill(); });
      cx.fillStyle = COL.muted; cx.fillText('data range', X(3.6) + 4, pad.t + 28);
    }
    const resize = () => { const d = Math.min(devicePixelRatio || 1, 2); W = view.clientWidth; H = view.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); draw(); };
    const ro = new ResizeObserver(resize); ro.observe(view);
    const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.onpointerdown = e => { const [px, py] = pt(e); let k = -1, dm = 28; R0.forEach((r, i) => { const dd = Math.hypot(px - X(r), py - Y(st.ys[i])); if (dd < dm) { dm = dd; k = i; } });
      if (k >= 0) { st.drag = k; cv.setPointerCapture(e.pointerId); draw(); } };
    cv.onpointermove = e => { if (st.drag < 0) return; const [, py] = pt(e); st.ys[st.drag] = Math.max(-11, Math.min(-5, invY(py))); draw(); };
    cv.onpointerup = cv.onpointercancel = () => { st.drag = -1; draw(); };
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { st.d = +b.dataset.d; el.querySelectorAll('[data-d]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    el.querySelector('[data-b=reset]').onclick = () => { st.ys = E0.slice(); draw(); };
    el.querySelector('[data-b=noise]').onclick = () => { st.ys = st.ys.map(y => y + (Math.random() - 0.5) * 0.4); draw(); };

    const hb = root.querySelector('[data-k=hand]'), out = root.querySelector('.ml-hand-out');
    if (hb) hb.onclick = () => {
      const x = R0.map(r => r - XC), S = (f) => x.reduce((s, v, i) => s + f(v, E0[i]), 0);
      const a = fit(R0, E0, 2), xs = -a[1] / (2 * a[2]);
      out.innerHTML = `<div class="calc">Σx² = ${S(v => v * v).toFixed(4)}   Σx⁴ = ${S(v => v ** 4).toFixed(4)}   ΣE = ${S((v, e) => e).toFixed(3)}
ΣxE = ${S((v, e) => v * e).toFixed(4)}   Σx²E = ${S((v, e) => v * v * e).toFixed(5)}
a₀ = ${a[0].toFixed(4)} meV   a₁ = ${a[1].toFixed(3)} meV/Å   a₂ = ${a[2].toFixed(3)} meV/Å²
minimum at r = ${(XC + xs).toFixed(3)} Å, curvature 2a₂ = ${(2 * a[2]).toFixed(1)} meV/Å²</div><p>Same as by hand.</p>`;
    };
    return () => ro.disconnect();
  },
};
