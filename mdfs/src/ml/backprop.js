// ML potentials from scratch · M1.4 Gradient descent and backpropagation.
// The 1-2-1 tanh network of M1.3, reduced LJ units. Numbers from studio/ml-checks/m14/
// (hand_step.py: one step at x = 1.2, η = 0.1; code_tab.py and checks_*.py: 31-point training).
import { tex } from '../tex.js';

const lj = x => 4 * (x ** -12 - x ** -6);
const START = [-4, 4, 1, 0, 1, 1, 0];          // w1, b1, w2, b2, v1, v2, c (M1.3 sim start)
const XS = Array.from({ length: 31 }, (_, i) => 1 + i * 0.05);
const YS = XS.map(lj);
const COL = { ink: '#F2F5FA', muted: '#8FA3C7', cyan: '#38E1FF', amber: '#FFC24B', coral: '#FF6B6B', green: '#7EE787' };
const EPS_MEV = 119.8 * 8.617333262e-5 * 1000;
const MAX_STEPS = 200000;
const mm = (v, d) => v.toFixed(d).replace('-', '−');

const net = (p, x) => p[4] * Math.tanh(p[0] * x + p[1]) + p[5] * Math.tanh(p[2] * x + p[3]) + p[6];
// one full-batch gradient-descent step on the 31 points; returns the loss before the step
function gdStep(p, eta) {
  const g = [0, 0, 0, 0, 0, 0, 0]; let L = 0; const n = XS.length;
  for (let i = 0; i < n; i++) {
    const x = XS[i], h1 = Math.tanh(p[0] * x + p[1]), h2 = Math.tanh(p[2] * x + p[3]);
    const r = p[4] * h1 + p[5] * h2 + p[6] - YS[i], d = 2 * r / n;
    L += r * r / n;
    const d1 = d * p[4] * (1 - h1 * h1), d2 = d * p[5] * (1 - h2 * h2);
    g[0] += d1 * x; g[1] += d1; g[2] += d2 * x; g[3] += d2; g[4] += d * h1; g[5] += d * h2; g[6] += d;
  }
  for (let k = 0; k < 7; k++) p[k] -= eta * g[k];
  return L;
}
const loss = p => XS.reduce((s, x, i) => s + (net(p, x) - YS[i]) ** 2, 0) / XS.length;

export default {
  id: 'backprop',
  minutes: 14,
  summary: 'In M1.3 you set the weights by hand. Here the network learns them itself: measure the error, work out how the error changes with each weight by the chain rule (backpropagation), and step every weight a little downhill. Do one step by hand, then watch it repeat 200,000 times.',
  learn: [
    'The loss: one number that says how wrong the network is',
    'Backpropagation: every derivative from the chain rule, done by hand',
    'Gradient descent: step each weight against its slope',
    'Why the learning rate matters, and why training is slow',
  ],
  simHint: 'Press Play and watch the RMS error fall, fast at first and then slowly (the step axis is logarithmic). Reset and try η = 0.35: the error bounces. Try η = 0.5: it blows up within a few dozen steps. η = 0.2 is a good choice.',

  idea: `
  <p>Training needs three things.</p>
  <ul>
    <li><b>A loss.</b> One number for how wrong the network is. Here, the mean squared error over the training points: <i>L</i> = average of (<i>E</i><sub>net</sub> − <i>E</i><sub>LJ</sub>)². Training means making <i>L</i> small.</li>
    <li><b>The gradient.</b> For each of the seven weights, how fast <i>L</i> changes when that weight changes: ∂<i>L</i>/∂<i>w</i>₁, ∂<i>L</i>/∂<i>b</i>₁, and so on. Positive means "increasing this weight makes things worse".</li>
    <li><b>A step.</b> Move every weight a little against its gradient: <i>w</i> ← <i>w</i> − η·∂<i>L</i>/∂<i>w</i>. The <b>learning rate</b> η sets the step size.</li>
  </ul>
  <p>Repeat, and the loss rolls downhill like a ball in a valley, except the valley has seven dimensions.</p>
  <p><b>Backpropagation</b> is how the gradient is computed. The forward pass goes input → neurons → energy → loss. The backward pass goes the other way: start from ∂<i>L</i>/∂<i>E</i>, then use the chain rule to pass it back through each step. Every value it needs (the <i>h</i>'s, the <i>z</i>'s) was already computed in the forward pass. So one backward pass costs about as much as one forward pass, whether the network has 7 weights or 7 million. That is why neural networks can be trained at all.</p>
  <p>Starting from the poor weights of M1.3 and using the 31 training points, η = 0.2:</p>
  <div class="calc">step       0    RMS error 0.540 ε
step     100    RMS error 0.165 ε
step   1,000    RMS error 0.123 ε
step  20,000    RMS error 0.025 ε
step  50,000    RMS error 0.012 ε   (about where it beats the M1.3 hand-tuned weights, 0.011 ε)
step 200,000    RMS error 0.0027 ε</div>
  <p>Fast at first, then slow. Part of the reason is neuron 1: to draw the steep wall it must become steep, and a steep tanh is flat (saturated) almost everywhere, so its gradient is tiny and it learns slowly. Real training uses smarter steppers (Adam is the usual one) for this reason, but the gradient they use is the same.</p>
  <div class="callout"><b>Key idea.</b> Backpropagation is the chain rule, applied from the loss back to every weight. Gradient descent then moves each weight a small step downhill. Nothing more is going on inside "learning".</div>`,

  hand: `
  <p>One step by hand, on a single training point, <i>x</i> = 1.2, from the poor M1.3 starting weights:<br>
  w₁ = −4, b₁ = 4, w₂ = 1, b₂ = 0, v₁ = 1, v₂ = 1, c = 0. Learning rate η = 0.1. Target <i>y</i> = E<sub>LJ</sub>(1.2) = −0.89097.</p>
  <p><b>1. Forward pass</b> (keep every number, the backward pass reuses them):</p>
  <div class="calc">z₁ = w₁x + b₁ = −4 × 1.2 + 4 = −0.8
h₁ = tanh(−0.8) = −0.66404
z₂ = w₂x + b₂ = 1 × 1.2 + 0 = 1.2
h₂ = tanh(1.2) = 0.83365
E  = v₁h₁ + v₂h₂ + c
   = −0.66404 + 0.83365 + 0 = 0.16962
r  = E − y = 0.16962 − (−0.89097) = 1.06058
L  = r² = 1.12484</div>
  <p><b>2. Backward pass.</b> Start at the loss and walk back. Each line is one use of the chain rule:</p>
  <div class="calc">∂L/∂E  = 2r                     = 2 × 1.06058            =  2.12117

Output layer (E = v₁h₁ + v₂h₂ + c):
∂L/∂c  = ∂L/∂E × 1              =  2.12117
∂L/∂v₁ = ∂L/∂E × h₁             = 2.12117 × (−0.66404)   = −1.40853
∂L/∂v₂ = ∂L/∂E × h₂             = 2.12117 × 0.83365      =  1.76832

Through the bend (dh/dz = 1 − h²):
1 − h₁² = 1 − 0.44094 = 0.55906
1 − h₂² = 1 − 0.69498 = 0.30502
∂L/∂z₁ = ∂L/∂E × v₁ × (1 − h₁²) = 2.12117 × 1 × 0.55906  =  1.18585
∂L/∂z₂ = ∂L/∂E × v₂ × (1 − h₂²) = 2.12117 × 1 × 0.30502  =  0.64700

Hidden layer (z = wx + b):
∂L/∂w₁ = ∂L/∂z₁ × x = 1.18585 × 1.2 = 1.42302
∂L/∂b₁ = ∂L/∂z₁ = 1.18585
∂L/∂w₂ = ∂L/∂z₂ × x = 0.64700 × 1.2 = 0.77640
∂L/∂b₂ = ∂L/∂z₂ = 0.64700</div>
  <p><b>3. Step</b> each weight against its gradient, <i>w</i> ← <i>w</i> − 0.1 × ∂<i>L</i>/∂<i>w</i>:</p>
  <div class="calc">w₁ = −4 − 0.142302 = −4.14230
b₁ = 4 − 0.118585 = 3.88142
w₂ = 1 − 0.077640 = 0.92236
b₂ = 0 − 0.064700 = −0.06470
v₁ = 1 + 0.140853 = 1.14085
v₂ = 1 − 0.176832 = 0.82317
c  =  0 − 0.212117 = −0.21212</div>
  <p><b>4. Check:</b> forward pass again with the new weights.</p>
  <div class="calc">z₁ = −1.08935   h₁ = −0.79664
z₂ = 1.04213    h₂ = 0.77873
E  = 1.14085 × (−0.79664)
     + 0.82317 × 0.77873 − 0.21212
   = −0.47994
L  = (−0.47994 + 0.89097)² = 0.16894
     (was 1.12484)</div>
  <p>One step cut the loss by a factor of 6.7. Every one of the seven gradients agrees with a finite-difference check, [L(w + 10⁻⁶) − L(w − 10⁻⁶)] / (2 × 10⁻⁶), to five figures. Notice that c got the largest push: the network was too high everywhere, and c is the cheapest way down.</p>`,

  algorithm: `
  <p>The training loop, for <i>N</i> training points (here 31 values of <i>x</i> between 1.0 and 2.5):</p>
  <pre class="pseudo">initialise the weights
repeat:
    forward:   for every point, z = w·x + b,  h = tanh(z),  E = v·h + c
               L = mean of (E − y)²
    backward:  dE = 2(E − y)/N                  for every point
               dv = sum of dE·h,    dc = sum of dE
               dz = dE·v·(1 − h²)
               dw = sum of dz·x,    db = sum of dz
    update:    every weight -= η × its gradient
until L stops falling</pre>
  <p>Using all points at once, as here, is <b>full-batch gradient descent</b>. Real training sets have millions of atomic environments, so each step uses a random <b>mini-batch</b> (stochastic gradient descent), and one pass through all the data is an <b>epoch</b>.</p>
  <p><b>Choosing η.</b> On this problem (31 points, these starting weights):</p>
  <ul>
    <li>η = 0.2–0.25: RMS error 0.025 ε after 20,000 steps.</li>
    <li>η = 0.3–0.4: the weights overshoot and the error bounces; 0.13 ε after 20,000 steps at η = 0.4.</li>
    <li>η = 0.45 or more: each step overshoots more than the last and the weights blow up within 24 steps.</li>
  </ul>
  <p>Too small is slow, too large diverges. Optimisers such as <b>Adam</b> adapt the step size for each weight separately and are the default for MACE, NequIP and most other ML potentials.</p>
  <p>In practice nobody writes the backward pass by hand. PyTorch and JAX record the forward pass and apply the chain rule automatically (<b>autograd</b>, M1.5). The arithmetic is exactly what you did above.</p>`,

  maths() {
    return `
  <p>Loss over ${tex('N')} points, with ${tex('E_i = \\sum_j v_j h_{ij} + c')} and ${tex('h_{ij} = \\tanh(w_j x_i + b_j)')}:</p>
  ${tex('L = \\frac{1}{N}\\sum_{i=1}^{N} (E_i - y_i)^2', true)}
  <p>The chain rule gives every gradient. Write ${tex('\\delta_i = \\partial L/\\partial E_i = 2(E_i - y_i)/N')}. Then</p>
  ${tex('\\frac{\\partial L}{\\partial c} = \\sum_i \\delta_i, \\qquad \\frac{\\partial L}{\\partial v_j} = \\sum_i \\delta_i\\, h_{ij}', true)}
  ${tex('\\frac{\\partial L}{\\partial z_{ij}} = \\delta_i\\, v_j\\,(1 - h_{ij}^2), \\qquad \\frac{\\partial L}{\\partial w_j} = \\sum_i \\frac{\\partial L}{\\partial z_{ij}}\\, x_i, \\qquad \\frac{\\partial L}{\\partial b_j} = \\sum_i \\frac{\\partial L}{\\partial z_{ij}}', true)}
  <p>Gradient descent with learning rate ${tex('\\eta')}, for every parameter ${tex('\\theta')}:</p>
  ${tex('\\theta \\leftarrow \\theta - \\eta\\, \\frac{\\partial L}{\\partial \\theta}', true)}
  <p><b>Why it goes downhill.</b> To first order, a step changes the loss by ${tex('\\Delta L \\approx -\\eta \\sum_\\theta (\\partial L/\\partial \\theta)^2')}, which is never positive. The approximation fails when ${tex('\\eta')} is too large: then the step jumps past the bottom of the valley, and if it lands higher than it started, the next step is larger still. That is the blow-up at η ≥ 0.45.</p>
  <p><b>Why backprop is cheap.</b> In matrix form, for a layer ${tex('\\mathbf h = \\tanh(\\mathbf W \\mathbf h_{\\text{in}} + \\mathbf b)')}, the backward pass is ${tex('\\boldsymbol\\delta_{\\text{in}} = \\mathbf W^{\\mathsf T}[\\boldsymbol\\delta \\odot (1 - \\mathbf h^2)]')}: one matrix–vector product per layer, the same cost as the forward pass. All gradients come out of one backward sweep, instead of one extra forward pass per weight as with finite differences.</p>`;
  },

  code: {
    note: 'Full-batch gradient descent in NumPy, backward pass written out. Output when run (Dec 2026): RMS error 0.5401 ε at step 0, 0.4039 at 1, 0.2708 at 10, 0.1648 at 100, 0.1232 at 1,000, 0.0555 at 5,000, 0.0248 at 20,000; final w = [−7.17, 2.5], b = [6.62, −2.25], v = [4.28, 2.89], c = 1.36.',
    src: `# Train the 1-2-1 network of M1.3 by gradient descent: forward pass, backward pass, update.
import numpy as np

lj = lambda x: 4 * (x**-12 - x**-6)
x = np.linspace(1.0, 2.5, 31)                  # 31 training points, x = r/sigma
y = lj(x)                                      # targets, E/epsilon

w, b = np.array([-4.0, 1.0]), np.array([4.0, 0.0])   # poor starting weights
v, c = np.array([1.0, 1.0]), 0.0
eta = 0.2                                      # learning rate

for step in range(20001):
    # forward pass
    h = np.tanh(np.outer(x, w) + b)            # (31, 2) neuron outputs
    E = h @ v + c                              # (31,)  energies
    r = E - y
    loss = np.mean(r**2)
    if step in (0, 1, 10, 100, 1000, 5000, 20000):
        print(f'step {step:6d}   RMS error {np.sqrt(loss):.4f} epsilon')
    # backward pass: chain rule, from the loss back to every weight
    dE = 2 * r / len(x)                        # dL/dE for each point
    dv = h.T @ dE                              # dL/dv_j = sum dE * h_j
    dc = dE.sum()                              # dL/dc
    dz = np.outer(dE, v) * (1 - h**2)          # dL/dz_j, using tanh' = 1 - tanh^2
    dw = (dz * x[:, None]).sum(axis=0)         # dL/dw_j = sum dz_j * x
    db = dz.sum(axis=0)                        # dL/db_j = sum dz_j
    # update: step downhill
    w -= eta * dw; b -= eta * db; v -= eta * dv; c -= eta * dc

print('w', w.round(2), 'b', b.round(2), 'v', v.round(2), 'c', round(c, 2))`,
  },

  quiz: [
    { q: 'In the hand step, ∂L/∂v₁ = −1.41. Which way does gradient descent move v₁?', options: ['Down', 'Up: the gradient is negative, so −η × gradient is positive', 'It stays the same', 'It depends on x'], answer: 1, why: 'v₁ ← v₁ − η·(−1.41) = 1 + 0.141. A negative gradient means increasing v₁ lowers the loss.' },
    { q: 'Why does the backward pass need the h values from the forward pass?', options: ['It does not', 'Because the derivatives contain them: ∂L/∂v = δ·h and tanh′ = 1 − h²', 'To check the answer', 'To pick the learning rate'], answer: 1, why: 'Every local derivative is built from values already computed going forward. That is why one backward pass costs about one forward pass.' },
    { q: 'With η = 0.5 the error grows to huge values within a few dozen steps. Why?', options: ['A bug in the code', 'Each step jumps past the bottom of the valley and lands higher, so the next gradient and step are larger still', 'The network is too small', 'There are too few training points'], answer: 1, why: 'Gradient descent only goes downhill for small enough steps. Past a threshold (about 0.45 here) the overshoot feeds itself and the weights diverge.' },
    { q: 'Plain gradient descent needs about 50,000 steps to match the hand-tuned weights of M1.3. What is one reason it is so slow here?', options: ['tanh is expensive', 'The steep neuron that draws the wall is saturated almost everywhere, so 1 − h² and its gradients are tiny', 'The loss is wrong', 'There are only seven weights'], answer: 1, why: 'A steep tanh is flat except near its centre, so the chain rule multiplies by a small 1 − h² and that neuron learns slowly. Adaptive optimisers such as Adam help with this.' },
  ],

  mount(root) {
    const el = root.querySelector('#sim');
    el.classList.add('sim');
    el.innerHTML = `
    <div class="sim-view"><canvas data-c="fit"></canvas></div>
    <div class="sim-ctrl">
      <label>Learning rate η <output data-o="eta"></output><input type="range" data-k="eta" min="0.01" max="0.6" step="0.01" value="0.2"></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 12px"><button class="btn sm" data-b="play">Play</button><button class="btn sm ghost" data-b="one">One step</button><button class="btn sm ghost" data-b="reset">Reset</button></div>
      <div class="readouts">
        <div><span>Step</span><b data-o="step"></b></div>
        <div><span>RMS error</span><b data-o="err"></b></div>
      </div>
      <div style="height:170px;margin-top:12px"><canvas data-c="loss" style="width:100%;height:100%;display:block"></canvas></div>
      <p class="muted small">RMS error against step, both on log scales. Dashed line: the M1.3 hand-tuned weights (0.011 ε).</p>
      <p class="muted small" data-o="w" style="font-family:ui-monospace,monospace"></p>
    </div>`;
    const cv = el.querySelector('[data-c=fit]'), cx = cv.getContext('2d'), view = el.querySelector('.sim-view');
    const cl = el.querySelector('[data-c=loss]'), lx = cl.getContext('2d'), o = {};
    el.querySelectorAll('[data-o]').forEach(e => o[e.dataset.o] = e);
    const sl = el.querySelector('[data-k=eta]'), playB = el.querySelector('[data-b=play]');
    let p = START.slice(), step = 0, eta = 0.2, hist = [], running = false, raf = 0, blown = false;
    let W = 600, H = 420, LW = 300, LH = 170;
    const record = () => { const L = loss(p); hist.push([step, Math.sqrt(L)]); return L; };
    function reset() { p = START.slice(); step = 0; hist = []; blown = false; record(); stop(); draw(); }
    function advance(n) {
      for (let i = 0; i < n && step < MAX_STEPS; i++) {
        gdStep(p, eta); step++;
        if (!p.every(Number.isFinite) || Math.abs(p[6]) > 1e6) { blown = true; break; }
        if (step < 100 || step % Math.max(1, Math.floor(step / 100)) === 0) record();
      }
      if (!blown) record();
      if (blown || step >= MAX_STEPS) stop();
    }
    function stop() { running = false; cancelAnimationFrame(raf); playB.textContent = step >= MAX_STEPS || blown ? 'Done' : 'Play'; playB.disabled = step >= MAX_STEPS || blown; }
    function loop() { if (!running) return; advance(Math.min(500, Math.max(1, Math.floor(step / 40)))); draw(); if (running) raf = requestAnimationFrame(loop); }
    function draw() {
      o.eta.textContent = eta.toFixed(2);
      o.step.textContent = step.toLocaleString('en');
      const e = blown ? Infinity : Math.sqrt(loss(p));
      o.err.textContent = blown || e > 1e3 ? 'blew up' : `${e.toFixed(4)} ε = ${(e * EPS_MEV).toFixed(2)} meV`;
      o.err.style.color = blown ? COL.coral : e < 0.011 ? COL.green : COL.ink;
      o.w.textContent = blown ? 'Weights diverged. Lower η and press Reset.' : `w = (${mm(p[0], 2)}, ${mm(p[2], 2)})  b = (${mm(p[1], 2)}, ${mm(p[3], 2)})  v = (${mm(p[4], 2)}, ${mm(p[5], 2)})  c = ${mm(p[6], 2)}`;
      // energy plot
      const xL = 0.9, xR = 2.6, eB = -1.4, eT = 1.0, m = { l: 38, r: 10, t: 12, b: 30 };
      const X = x => m.l + (x - xL) / (xR - xL) * (W - m.l - m.r), Y = v => m.t + (eT - v) / (eT - eB) * (H - m.t - m.b);
      cx.clearRect(0, 0, W, H);
      cx.strokeStyle = 'rgba(143,163,199,.4)'; cx.lineWidth = 1; cx.fillStyle = COL.muted; cx.font = '12px system-ui';
      cx.beginPath(); cx.moveTo(m.l, m.t); cx.lineTo(m.l, H - m.b); cx.lineTo(W - m.r, H - m.b); cx.stroke();
      cx.setLineDash([2, 4]); cx.beginPath(); cx.moveTo(m.l, Y(0)); cx.lineTo(W - m.r, Y(0)); cx.stroke(); cx.setLineDash([]);
      for (let x = 1; x <= 2.51; x += 0.5) cx.fillText(x.toFixed(1), X(x) - 9, H - m.b + 16);
      for (let v = -1; v <= 1; v += 1) cx.fillText(String(v).replace('-', '−'), 14, Y(v) + 4);
      cx.fillText('x = r/σ', W - m.r - 46, H - m.b - 6); cx.fillText('E/ε', m.l + 22, m.t + 12);
      const line = (fn, c, w, dash) => { cx.save(); cx.beginPath(); cx.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); cx.clip();
        cx.strokeStyle = c; cx.lineWidth = w; cx.setLineDash(dash || []); cx.beginPath();
        for (let px = m.l; px <= W - m.r; px += 2) { const x = xL + (px - m.l) / (W - m.l - m.r) * (xR - xL), y = Y(Math.max(-20, Math.min(20, fn(x)))); px === m.l ? cx.moveTo(px, y) : cx.lineTo(px, y); }
        cx.stroke(); cx.restore(); };
      line(lj, COL.muted, 2, [6, 6]);
      if (!blown) line(x => net(p, x), COL.cyan, 3);
      cx.fillStyle = COL.amber; XS.forEach((x, i) => { if (YS[i] < eT) { cx.beginPath(); cx.arc(X(x), Y(YS[i]), 3, 0, 7); cx.fill(); } });
      cx.font = '600 13px system-ui'; cx.fillStyle = COL.cyan; cx.fillText('network', W - m.r - 130, m.t + 16); cx.fillStyle = COL.muted; cx.fillText('Lennard-Jones', W - m.r - 130, m.t + 34); cx.fillStyle = COL.amber; cx.fillText('training points', W - m.r - 130, m.t + 52);
      // loss plot: log10(step + 1) from 0 to log10(MAX_STEPS + 1); log10(RMS) from −3 to +1
      const q = { l: 34, r: 8, t: 8, b: 20 }, sMax = Math.log10(MAX_STEPS + 1);
      const LX = s => q.l + Math.log10(s + 1) / sMax * (LW - q.l - q.r), LY = e => q.t + (1 - Math.max(-3, Math.min(1, Math.log10(e)))) / 4 * (LH - q.t - q.b);
      lx.clearRect(0, 0, LW, LH); lx.strokeStyle = 'rgba(143,163,199,.4)'; lx.lineWidth = 1; lx.fillStyle = COL.muted; lx.font = '11px system-ui';
      lx.beginPath(); lx.moveTo(q.l, q.t); lx.lineTo(q.l, LH - q.b); lx.lineTo(LW - q.r, LH - q.b); lx.stroke();
      [[1, '1'], [0.1, '0.1'], [0.01, '0.01'], [0.001, '0.001']].forEach(([e, t]) => lx.fillText(t, 2, LY(e) + 4));
      [[0, '0'], [100, '100'], [10000, '10⁴'], [MAX_STEPS, '2×10⁵']].forEach(([s, t]) => lx.fillText(t, Math.min(LX(s) - 4, LW - q.r - 30), LH - 5));
      lx.setLineDash([4, 4]); lx.strokeStyle = COL.green; lx.beginPath(); lx.moveTo(q.l, LY(0.0109)); lx.lineTo(LW - q.r, LY(0.0109)); lx.stroke(); lx.setLineDash([]);
      lx.strokeStyle = COL.coral; lx.lineWidth = 2.5; lx.beginPath();
      hist.forEach(([s, e], i) => { const yy = LY(Number.isFinite(e) ? e : 10); i ? lx.lineTo(LX(s), yy) : lx.moveTo(LX(s), yy); }); lx.stroke();
    }
    const resize = () => { const dp = Math.min(devicePixelRatio || 1, 2); W = view.clientWidth; H = view.clientHeight; cv.width = W * dp; cv.height = H * dp; cx.setTransform(dp, 0, 0, dp, 0, 0);
      LW = cl.clientWidth; LH = cl.clientHeight; cl.width = LW * dp; cl.height = LH * dp; lx.setTransform(dp, 0, 0, dp, 0, 0); draw(); };
    const ro = new ResizeObserver(resize); ro.observe(view); ro.observe(cl);
    sl.oninput = () => { eta = +sl.value; draw(); };
    playB.onclick = () => { if (running) { stop(); return; } running = true; playB.textContent = 'Pause'; loop(); };
    el.querySelector('[data-b=one]').onclick = () => { if (!blown && step < MAX_STEPS) { advance(1); draw(); } };
    el.querySelector('[data-b=reset]').onclick = reset;
    reset();
    return () => { running = false; cancelAnimationFrame(raf); ro.disconnect(); };
  },
};
