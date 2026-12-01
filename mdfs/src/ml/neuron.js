// ML potentials from scratch · M1.3 A neuron and a tiny network.
// Reduced Lennard-Jones units: x = r/σ, E/ε. Weights from studio/ml-checks/m13/neuron.py
// (w, b on a grid of 0.5 and 0.1; v, c by least squares on 1.0 ≤ x ≤ 2.5, rounded to 0.1).
import { tex } from '../tex.js';

const lj = x => 4 * (x ** -12 - x ** -6);
const GOOD = { w1: -10.5, b1: 10, w2: 2, b2: -1.8, v1: 2.9, v2: 2, c: 0.9 };
const START = { w1: -4, b1: 4, w2: 1, b2: 0, v1: 1, v2: 1, c: 0 };
const KEYS = ['w1', 'b1', 'w2', 'b2', 'v1', 'v2', 'c'];
const COL = { ink: '#F2F5FA', muted: '#8FA3C7', cyan: '#38E1FF', amber: '#FFC24B', coral: '#FF6B6B', green: '#7EE787' };
const XS = Array.from({ length: 301 }, (_, i) => 1 + i * 0.005);   // the 301 points the error is measured on
const EPS_MEV = 119.8 * 8.617333262e-5 * 1000;                     // argon ε in meV

const hidden = (p, x) => [Math.tanh(p.w1 * x + p.b1), Math.tanh(p.w2 * x + p.b2)];
const net = (p, x) => { const [h1, h2] = hidden(p, x); return p.v1 * h1 + p.v2 * h2 + p.c; };
const rmse = p => Math.sqrt(XS.reduce((s, x) => s + (net(p, x) - lj(x)) ** 2, 0) / XS.length);

const diagram = `
<svg viewBox="0 0 640 300" role="img" aria-label="A 1-2-1 network: the input x feeds two tanh neurons through weights w1, w2 and biases b1, b2; their outputs h1, h2 are multiplied by v1, v2 and added with c to give E" style="width:100%;height:auto;display:block;background:#0A1428;border:1px solid rgba(143,163,199,.25);border-radius:12px;font-family:system-ui,sans-serif">
  <g stroke="#8FA3C7" stroke-width="2" fill="none" opacity=".7">
    <line x1="112" y1="150" x2="282" y2="82"/><line x1="112" y1="150" x2="282" y2="218"/>
    <line x1="358" y1="82" x2="522" y2="150"/><line x1="358" y1="218" x2="522" y2="150"/>
  </g>
  <circle cx="80" cy="150" r="34" fill="#0F2140" stroke="#F2F5FA" stroke-width="2"/>
  <text x="80" y="157" fill="#F2F5FA" font-size="28" text-anchor="middle" font-style="italic">x</text>
  <text x="80" y="212" fill="#8FA3C7" font-size="19" text-anchor="middle">input r/σ</text>
  <circle cx="320" cy="82" r="38" fill="#0F2140" stroke="#FFC24B" stroke-width="3"/>
  <text x="320" y="88" fill="#FFC24B" font-size="20" text-anchor="middle">tanh</text>
  <circle cx="320" cy="218" r="38" fill="#0F2140" stroke="#FF6B6B" stroke-width="3"/>
  <text x="320" y="224" fill="#FF6B6B" font-size="20" text-anchor="middle">tanh</text>
  <text x="320" y="28" fill="#FFC24B" font-size="19" text-anchor="middle">neuron 1: h₁</text>
  <text x="320" y="286" fill="#FF6B6B" font-size="19" text-anchor="middle">neuron 2: h₂</text>
  <text x="170" y="96" fill="#F2F5FA" font-size="21" text-anchor="middle">w₁, b₁</text>
  <text x="170" y="222" fill="#F2F5FA" font-size="21" text-anchor="middle">w₂, b₂</text>
  <text x="458" y="96" fill="#F2F5FA" font-size="21" text-anchor="middle">v₁</text>
  <text x="458" y="222" fill="#F2F5FA" font-size="21" text-anchor="middle">v₂</text>
  <circle cx="560" cy="150" r="38" fill="#0F2140" stroke="#38E1FF" stroke-width="3"/>
  <text x="560" y="147" fill="#38E1FF" font-size="22" text-anchor="middle">Σ + c</text>
  <text x="560" y="174" fill="#38E1FF" font-size="19" text-anchor="middle">E/ε</text>
</svg>`;

export default {
  id: 'neuron',
  minutes: 12,
  summary: 'A neural network is a chain of simple steps: multiply, add, bend. Build the smallest useful one, with one input, two neurons and one output, and push r = 1.2σ through it by hand. Then turn its seven numbers yourself until it draws the Lennard-Jones curve. Every ML potential, MACE included, is built from this same step.',
  learn: [
    'What one neuron computes: weight, bias and a bend (tanh)',
    'The forward pass of a 1-2-1 network, done by hand',
    'How two bent steps add up to a potential well',
    'What each of the seven parameters does to the curve',
  ],
  simHint: 'Start from the poor weights and try to bring the RMS error below 0.05 ε. Hints: w and b of neuron 1 make the steep wall, neuron 2 the slow rise towards zero, c moves the whole curve up and down. The lower chart shows what each neuron puts out. Press "Hand-tuned weights" to see the page\'s answer (0.011 ε).',

  idea: `
  <p>In M1.1 the model was a polynomial and the fitting was one linear solve. A neural network is another kind of model, built from one repeated piece, the <b>neuron</b>:</p>
  <div class="calc">z = w·x + b        (weight times input, plus a bias)
h = tanh(z)        (bend it)</div>
  <p>The bend is the whole point. <b>tanh</b> runs from −1 to +1: it is a smooth step. The weight <i>w</i> sets how steep the step is (and which way it goes), and the bias moves it along the axis: the step is centred where <i>z</i> = 0, at <i>x</i> = −<i>b</i>/<i>w</i>. Without the bend, any chain of neurons would collapse into one straight line.</p>
  <p>Put two neurons side by side and add their outputs, each with its own weight <i>v</i>, plus one more bias <i>c</i>. That is a <b>1-2-1 network</b>: one input, two hidden neurons, one output, seven numbers in all.</p>
  <figure class="ml-fig">${diagram}<figcaption>The 1-2-1 network. Input: the distance in units of σ. Output: the energy in units of ε. Seven parameters: w₁, b₁, w₂, b₂, v₁, v₂, c.</figcaption></figure>
  <p>For argon we work in Lennard-Jones units: <i>x</i> = <i>r</i>/σ and energies in ε (σ = 3.405 Å, ε = 10.32 meV), so <i>x</i> = 1.2 is <i>r</i> = 4.09 Å. With the weights on this page:</p>
  <ul>
    <li><b>Neuron 1</b> (w₁ = −10.5, b₁ = 10) is a steep step centred at <i>x</i> = 0.95. Its right-hand side makes the repulsive wall.</li>
    <li><b>Neuron 2</b> (w₂ = 2, b₂ = −1.8) is a slow step centred at <i>x</i> = 0.9. Its long rise is the attraction fading towards zero.</li>
    <li><b>c</b> = 0.9 shifts the sum so that far away, where h₁ = −1 and h₂ = +1, the energy is 0.9 − 2.9 + 2 = 0, exactly as for two separated atoms.</li>
  </ul>
  <p>Together they give a well with its minimum at <i>x</i> ≈ 1.12, depth −1.006 ε. The true values are 1.122 and −1. An RMS error of 0.011 ε (0.11 meV) over 1.0 ≤ <i>x</i> ≤ 2.5 from seven numbers set partly by hand.</p>
  <p>A real ML potential is this, made bigger: the input is a list of numbers describing an atom's surroundings (part M2) instead of one distance, there are tens to hundreds of neurons in each of two or more layers, and the output is that atom's energy. Every layer does the same thing: multiply, add, bend.</p>
  <div class="callout"><b>Key idea.</b> A neuron is a smooth step whose steepness and position you choose. A network adds such steps, and enough of them can draw any smooth curve.</div>`,

  hand: `
  <p>Push <i>x</i> = 1.2 (r = 4.09 Å) through the network. Use tanh(z) = (e<sup>2z</sup> − 1)/(e<sup>2z</sup> + 1) if your calculator has no tanh key.</p>
  <div class="calc">Neuron 1:  z₁ = w₁·x + b₁ = −10.5 × 1.2 + 10 = −2.6
           e^(2z₁) = e^(−5.2) = 0.0055166
           h₁ = (0.0055166 − 1)/(0.0055166 + 1) = −0.98903

Neuron 2:  z₂ = w₂·x + b₂ = 2 × 1.2 − 1.8 = 0.6
           e^(2z₂) = e^(1.2) = 3.3201169
           h₂ = (3.3201169 − 1)/(3.3201169 + 1) = 0.53705

Output:    E = v₁·h₁ + v₂·h₂ + c
             = 2.9 × (−0.98903) + 2 × 0.53705 + 0.9
             = −2.86818 + 1.07410 + 0.9
             = −0.89408 ε</div>
  <p>Now the true Lennard-Jones energy at the same distance:</p>
  <div class="calc">(1/1.2)^6  = 0.334898
(1/1.2)^12 = 0.112157
E_LJ = 4 × (0.112157 − 0.334898) = −0.89096 ε

Network − LJ = −0.89408 − (−0.89096) = −0.0031 ε = −0.032 meV</div>
  <p>Notice how little neuron 1 contributes to the <i>shape</i> here: at <i>x</i> = 1.2 it is already almost fully switched (h₁ ≈ −1), so it adds a nearly constant −2.9. Near 1.2 the curve comes from neuron 2. Closer in, at <i>x</i> = 1.0, h₁ = −0.462 and neuron 1 is doing the work of the wall.</p>
  <p><button class="btn sm" data-k="hand">Run the forward pass at six distances</button></p>
  <div class="ml-hand-out"></div>`,

  algorithm: `
  <p>The <b>forward pass</b>: input in, energy out. For the 1-2-1 network:</p>
  <ol>
    <li>For each hidden neuron <i>j</i> = 1, 2: <i>z<sub>j</sub></i> = <i>w<sub>j</sub> x</i> + <i>b<sub>j</sub></i>, then <i>h<sub>j</sub></i> = tanh(<i>z<sub>j</sub></i>).</li>
    <li>Output: <i>E</i> = <i>v</i>₁<i>h</i>₁ + <i>v</i>₂<i>h</i>₂ + <i>c</i>. No bend on the output, because energies are not limited to −1…1.</li>
  </ol>
  <p>A larger network repeats step 1, layer after layer, with vectors and matrices in place of single numbers:</p>
  <div class="calc">h⁰ = input vector (descriptors of one atom's surroundings)
for each hidden layer k = 1 … L:
    hᵏ = act(Wᵏ hᵏ⁻¹ + bᵏ)
E_atom = v · hᴸ + c
E_total = sum of E_atom over all atoms   (part M3)</div>
  <p>Each layer is one matrix–vector product, which is why GPUs run these networks so fast. <b>act</b> is tanh in the original Behler–Parrinello networks; newer models such as NequIP and MACE mostly use SiLU, <i>z</i>/(1 + e<sup>−z</sup>), in their small networks; it is also smooth.</p>
  <p>Finding the weights is the subject of M1.4. On this page they came from a shortcut: w and b were tried on a grid, and for each try v and c were fitted by least squares (they enter linearly, exactly like the coefficients in M1.1), then rounded to one decimal.</p>`,

  maths() {
    return `
  <p>The 1-2-1 network as one formula:</p>
  ${tex('E(x) = \\sum_{j=1}^{2} v_j \\tanh(w_j x + b_j) + c', true)}
  <p>and for a network with one hidden layer of ${tex('n')} neurons and a vector input, in matrix form:</p>
  ${tex('\\mathbf h = \\tanh(\\mathbf W \\mathbf x + \\mathbf b), \\qquad E = \\mathbf v^{\\mathsf T} \\mathbf h + c', true)}
  <p><b>What each number does.</b> One term ${tex('v \\tanh(w x + b)')} is a step of height ${tex('2|v|')}, centred at ${tex('x_0 = -b/w')}, with width about ${tex('1/|w|')}. Far from the centre it is flat at ${tex('\\pm v')}. So for large ${tex('x')}:</p>
  ${tex('E(\\infty) = c + v_1\\,\\mathrm{sign}(w_1) + v_2\\,\\mathrm{sign}(w_2) = 0.9 - 2.9 + 2 = 0', true)}
  <p><b>Why the bend matters.</b> Without tanh, ${tex('E = (v_1 w_1 + v_2 w_2)\\,x + (v_1 b_1 + v_2 b_2 + c)')}: a straight line, however many neurons you add.</p>
  <p><b>How far it can go.</b> The universal approximation theorem (Cybenko 1989, Hornik 1991) says one hidden layer of such steps can approximate any continuous function on a closed interval as closely as you like, given enough neurons. It says nothing about how many, or how to find the weights.</p>
  <p><b>The slope comes for free.</b> Since ${tex('\\frac{d}{dz}\\tanh z = 1 - \\tanh^2 z')},</p>
  ${tex('\\frac{dE}{dx} = \\sum_j v_j w_j \\,(1 - h_j^2)', true)}
  <p>which uses only the ${tex('h_j')} already computed in the forward pass. This is the force (M1.5) and the start of backpropagation (M1.4).</p>`;
  },

  code: {
    note: 'The forward pass in NumPy. Output when run (Dec 2026): z = [-2.6 0.6], h = [-0.98903 0.53705]; E = -0.89408, LJ = -0.89097; RMS error on 1.0 ≤ x ≤ 2.5: 0.0109 ε; minimum at x = 1.120, E = -1.0060.',
    src: `# Forward pass of a 1-2-1 network: one input (x = r/sigma), two tanh neurons, one output (E/epsilon).
import numpy as np

w = np.array([-10.5, 2.0])     # input -> hidden weights
b = np.array([10.0, -1.8])     # hidden biases
v = np.array([2.9, 2.0])       # hidden -> output weights
c = 0.9                        # output bias

def energy(x):
    z = np.outer(x, w) + b     # one row per x, one column per neuron
    h = np.tanh(z)             # the neurons' outputs
    return h @ v + c

lj = lambda x: 4 * (x**-12 - x**-6)

x = 1.2
z = w * x + b
h = np.tanh(z)
print('z =', z.round(5), ' h =', h.round(5))
print(f'E = {energy([x])[0]:.5f}   LJ = {lj(x):.5f}')

xs = np.linspace(1.0, 2.5, 301)
err = energy(xs) - lj(xs)
print(f'RMS error on 1.0 <= x <= 2.5: {np.sqrt(np.mean(err**2)):.4f} epsilon')
print(f'minimum at x = {xs[np.argmin(energy(xs))]:.3f}, E = {energy(xs).min():.4f}')`,
  },

  quiz: [
    { q: 'A neuron has w = −10.5 and b = 10. Where is its step centred?', options: ['x = 10', 'x = −10.5', 'x = 10/10.5 ≈ 0.95', 'x = 0'], answer: 2, why: 'The step is centred where z = wx + b = 0, at x = −b/w = 0.952.' },
    { q: 'You delete tanh and keep everything else. What can the network now draw?', options: ['The same curves', 'Only straight lines', 'Only parabolas', 'Only steps'], answer: 1, why: 'Without the bend, sums of wx + b are still of the form ax + d, a straight line, however many neurons you add.' },
    { q: 'At x = 1.2, h₁ = −0.989. If you nudge w₁ a little, how much does E change, compared with nudging v₂?', options: ['Much more', 'Much less: neuron 1 is almost saturated there, so its output barely moves', 'The same', 'E does not depend on w₁'], answer: 1, why: 'dh₁/dz₁ = 1 − h₁² = 0.022 at x = 1.2, so changes in w₁ hardly reach E. Changing v₂ moves E by h₂ = 0.54 per unit. Saturated neurons learn slowly, a point M1.4 returns to.' },
    { q: 'Why does the network give E → 0 at large distance with these weights?', options: ['tanh(0) = 0', 'Far away h₁ = −1 and h₂ = +1, and c − v₁ + v₂ = 0.9 − 2.9 + 2 = 0', 'The input is zero there', 'By chance, not by design'], answer: 1, why: 'Both neurons are flat at large x, so E settles at c − v₁ + v₂, which these weights make zero. A real potential would get this from a cutoff function (M2.1).' },
  ],

  mount(root) {
    const el = root.querySelector('#sim');
    el.classList.add('sim');
    const RANGE = { w1: [-15, 15, 0.1], b1: [-15, 15, 0.1], w2: [-15, 15, 0.1], b2: [-15, 15, 0.1], v1: [-5, 5, 0.1], v2: [-5, 5, 0.1], c: [-3, 3, 0.1] };
    const LABEL = { w1: 'w₁ (neuron 1 weight)', b1: 'b₁ (neuron 1 bias)', w2: 'w₂ (neuron 2 weight)', b2: 'b₂ (neuron 2 bias)', v1: 'v₁ (output weight 1)', v2: 'v₂ (output weight 2)', c: 'c (output bias)' };
    el.innerHTML = `
    <div class="sim-view"><canvas data-c="fit"></canvas></div>
    <div class="sim-ctrl">
      ${KEYS.map(k => `<label>${LABEL[k]} <output data-o="${k}"></output><input type="range" data-k="${k}" min="${RANGE[k][0]}" max="${RANGE[k][1]}" step="${RANGE[k][2]}"></label>`).join('')}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:4px 0 12px"><button class="btn sm ghost" data-b="good">Hand-tuned weights</button><button class="btn sm ghost" data-b="reset">Reset</button></div>
      <div class="readouts">
        <div><span>E at x = 1.2</span><b data-o="e12"></b></div>
        <div><span>RMS error</span><b data-o="err"></b></div>
        <div><span>Minimum</span><b data-o="min"></b></div>
      </div>
      <div style="height:150px;margin-top:12px"><canvas data-c="hid" style="width:100%;height:100%;display:block"></canvas></div>
      <p class="muted small">What each neuron puts out, h₁ (amber) and h₂ (coral), between −1 and +1, over the same x range as the plot. The energy is v₁·h₁ + v₂·h₂ + c.</p>
    </div>`;
    const cv = el.querySelector('[data-c=fit]'), cx = cv.getContext('2d'), view = el.querySelector('.sim-view');
    const ch = el.querySelector('[data-c=hid]'), hx = ch.getContext('2d'), o = {};
    el.querySelectorAll('[data-o]').forEach(e => o[e.dataset.o] = e);
    const p = { ...START };
    const xL = 0.9, xR = 2.6;
    let W = 600, H = 420, HW = 300, HH = 150;
    const sync = () => KEYS.forEach(k => { el.querySelector(`[data-k=${k}]`).value = p[k]; });
    function draw() {
      KEYS.forEach(k => { o[k].textContent = p[k].toFixed(1).replace('-', '−'); });
      const e = rmse(p);
      let xm = XS[0], em = Infinity; XS.forEach(x => { const v = net(p, x); if (v < em) { em = v; xm = x; } });
      const m3 = v => v.toFixed(3).replace('-', '−');
      o.e12.textContent = `${m3(net(p, 1.2))} ε (LJ −0.891)`;
      o.err.textContent = `${e.toFixed(3)} ε = ${(e * EPS_MEV).toFixed(2)} meV`;
      o.err.style.color = e < 0.02 ? COL.green : e < 0.05 ? COL.amber : COL.ink;
      o.min.textContent = `x = ${xm.toFixed(3)}, ${m3(em)} ε`;
      // energy plot
      const eB = -1.4, eT = 1.0, m = { l: 38, r: 10, t: 12, b: 30 };
      const X = x => m.l + (x - xL) / (xR - xL) * (W - m.l - m.r), Y = v => m.t + (eT - v) / (eT - eB) * (H - m.t - m.b);
      cx.clearRect(0, 0, W, H);
      cx.strokeStyle = 'rgba(143,163,199,.4)'; cx.lineWidth = 1; cx.fillStyle = COL.muted; cx.font = '12px system-ui';
      cx.beginPath(); cx.moveTo(m.l, m.t); cx.lineTo(m.l, H - m.b); cx.lineTo(W - m.r, H - m.b); cx.stroke();
      cx.setLineDash([2, 4]); cx.beginPath(); cx.moveTo(m.l, Y(0)); cx.lineTo(W - m.r, Y(0)); cx.stroke(); cx.setLineDash([]);
      for (let x = 1; x <= 2.51; x += 0.5) cx.fillText(x.toFixed(1), X(x) - 9, H - m.b + 16);
      for (let v = -1; v <= 1; v += 1) cx.fillText(String(v), 14, Y(v) + 4);
      cx.fillText('x = r/σ', W - m.r - 46, H - m.b - 6); cx.fillText('E/ε', m.l + 6, m.t + 12);
      cx.fillStyle = 'rgba(56,225,255,.06)'; cx.fillRect(X(1), m.t, X(2.5) - X(1), H - m.t - m.b);   // fitted range
      const line = (fn, c, w, dash) => { cx.save(); cx.beginPath(); cx.rect(m.l, m.t, W - m.l - m.r, H - m.t - m.b); cx.clip();
        cx.strokeStyle = c; cx.lineWidth = w; cx.setLineDash(dash || []); cx.beginPath();
        for (let px = m.l; px <= W - m.r; px += 2) { const x = xL + (px - m.l) / (W - m.l - m.r) * (xR - xL), y = Y(Math.max(-20, Math.min(20, fn(x)))); px === m.l ? cx.moveTo(px, y) : cx.lineTo(px, y); }
        cx.stroke(); cx.restore(); };
      line(lj, COL.muted, 2, [6, 6]); line(x => net(p, x), COL.cyan, 3);
      const y12 = net(p, 1.2); if (y12 > eB && y12 < eT) { cx.fillStyle = COL.cyan; cx.beginPath(); cx.arc(X(1.2), Y(y12), 5, 0, 7); cx.fill(); }
      cx.font = '600 13px system-ui'; cx.fillStyle = COL.cyan; cx.fillText('network', W - m.r - 120, m.t + 16); cx.fillStyle = COL.muted; cx.fillText('Lennard-Jones', W - m.r - 120, m.t + 34);
      // hidden outputs
      const q = { l: 26, r: 8, t: 8, b: 20 };
      const HX = x => q.l + (x - xL) / (xR - xL) * (HW - q.l - q.r), HY = v => q.t + (1 - v) / 2 * (HH - q.t - q.b);
      hx.clearRect(0, 0, HW, HH); hx.strokeStyle = 'rgba(143,163,199,.4)'; hx.lineWidth = 1; hx.fillStyle = COL.muted; hx.font = '11px system-ui';
      hx.beginPath(); hx.moveTo(q.l, q.t); hx.lineTo(q.l, HH - q.b); hx.lineTo(HW - q.r, HH - q.b); hx.stroke();
      hx.setLineDash([2, 4]); hx.beginPath(); hx.moveTo(q.l, HY(0)); hx.lineTo(HW - q.r, HY(0)); hx.stroke(); hx.setLineDash([]);
      hx.fillText('+1', 4, HY(1) + 8); hx.fillText('−1', 4, HY(-1)); for (let x = 1; x <= 2.51; x += 0.5) hx.fillText(x.toFixed(1), HX(x) - 8, HH - 5);
      [[0, COL.amber], [1, COL.coral]].forEach(([j, c]) => { hx.strokeStyle = c; hx.lineWidth = 2.5; hx.beginPath();
        for (let px = q.l; px <= HW - q.r; px += 2) { const x = xL + (px - q.l) / (HW - q.l - q.r) * (xR - xL), y = HY(hidden(p, x)[j]); px === q.l ? hx.moveTo(px, y) : hx.lineTo(px, y); }
        hx.stroke(); });
    }
    const resize = () => { const dp = Math.min(devicePixelRatio || 1, 2); W = view.clientWidth; H = view.clientHeight; cv.width = W * dp; cv.height = H * dp; cx.setTransform(dp, 0, 0, dp, 0, 0);
      HW = ch.clientWidth; HH = ch.clientHeight; ch.width = HW * dp; ch.height = HH * dp; hx.setTransform(dp, 0, 0, dp, 0, 0); draw(); };
    const ro = new ResizeObserver(resize); ro.observe(view); ro.observe(ch);
    KEYS.forEach(k => { el.querySelector(`[data-k=${k}]`).oninput = e => { p[k] = +e.target.value; draw(); }; });
    el.querySelector('[data-b=good]').onclick = () => { Object.assign(p, GOOD); sync(); draw(); };
    el.querySelector('[data-b=reset]').onclick = () => { Object.assign(p, START); sync(); draw(); };
    sync();

    const hb = root.querySelector('[data-k=hand]'), out = root.querySelector('.ml-hand-out');
    if (hb) hb.onclick = () => {
      const rows = [1.0, 1.12, 1.2, 1.5, 2.0, 2.5].map(x => { const [h1, h2] = hidden(GOOD, x); return `<tr><td>${x.toFixed(2)}</td><td>${h1.toFixed(5)}</td><td>${h2.toFixed(5)}</td><td>${net(GOOD, x).toFixed(5)}</td><td>${lj(x).toFixed(5)}</td></tr>`; }).join('');
      out.innerHTML = `<div class="tbl"><table><tr><th>x = r/σ</th><th>h₁</th><th>h₂</th><th>network E/ε</th><th>LJ E/ε</th></tr>${rows}</table></div><p>The row x = 1.20 matches the hand calculation and the NumPy code. RMS error over 1.0 ≤ x ≤ 2.5: ${rmse(GOOD).toFixed(4)} ε.</p>`;
    };
    return () => ro.disconnect();
  },
};
