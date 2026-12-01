// ===== Lesson 1.4 video: the time step =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
// semi-implicit Euler on a unit oscillator (omega = 1), starting x = 0, v = 1
function integ(h, n) { let x = 0, v = 1; const o = [[0, 0]]; for (let i = 1; i <= n; i++) { v -= h * x; x += h * v; o.push([i * h, x]); } return o; }
const RUNS = { 2: integ(0.3, 60), 3: integ(1.5, 11), 4: integ(2.05, 8) };   // shot index -> points
const TAU_MAX = 5 * Math.PI;                                               // 2.5 periods across the plot
const tauNow = u => clamp((u - 0.6) / 4.6) * TAU_MAX;
function runValue(i, u) { const pts = RUNS[i], tn = tauNow(u); let v = 0; for (const [tau, x] of pts) if (tau <= tn + 1e-9) v = x; return v; }
const BOOM = 24 + 0.6 + (RUNS[4][3][0] / TAU_MAX) * 4.6;    // when the unstable run leaves the chart

// vibrating diatomic (6-36)
element(6, 36, el => {
  const mA = mat(C.coral, 0.25), mB = mat(C.ink, 0.15), mBd = mat(C.muted, 0.15, 0.7); el.mats.push(mA, mB, mBd);
  const A = mkAtom(mA, 1.25), B = mkAtom(mB, 0.75), bond = new THREE.Mesh(CYL, mBd);
  el.g.add(A, B, bond);
  el.update = t => {
    const i = Math.floor(t / 6), u = t - i * 6;
    let s;
    if (i <= 1) s = Math.sin(tauNow(u) * (i === 1 ? 1 : 1));
    else if (i <= 4) s = runValue(i, u);
    else s = Math.sin((u / 6) * 2 * Math.PI * 3);
    if (i === 1 && u < 0.6) s = Math.sin(u * 3);
    let d = Math.max(1.3, 3.2 + 0.7 * s);
    if (i === 4 && t > BOOM) d = 3.2 + 0.7 * 7.89 + 14 * (t - BOOM) ** 2;
    d = Math.min(60, d);
    A.position.set(-d * 0.3, 0, 0); B.position.set(d * 0.7, 0, 0);
    bond.position.set((A.position.x + B.position.x) / 2, 0, 0); bond.rotation.z = Math.PI / 2; bond.scale.set(0.8, Math.max(0.01, d - 1.6), 0.8);
    bond.visible = d < 8;
  };
});

// title: a cloud of vibrating molecules (0-6)
element(0, 6, el => {
  const R = rng(14), mols = [], mA = mat(C.coral, 0.25), mB = mat(C.ink, 0.15); el.mats.push(mA, mB);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), a = mkAtom(mA, 0.8), b = mkAtom(mB, 0.5); g.add(a, b); el.g.add(g);
    mols.push({ g, a, b, c: V3(-13 + R() * 26, -2 + R() * 9, -10 + R() * 8), r: [R() * 6, R() * 6], w: 8 + R() * 6, p: R() * 6 });
  }
  el.update = t => mols.forEach(m => {
    const d = 1.6 + 0.3 * Math.sin(m.w * t + m.p);
    m.a.position.set(-d * 0.35, 0, 0); m.b.position.set(d * 0.65, 0, 0);
    m.g.position.copy(m.c); m.g.rotation.set(m.r[0] + t * 0.4, m.r[1] + t * 0.3, 0);
  });
});

// methane-like molecule: fast H vibrations (36-42)
element(36, 42, el => {
  const mC = mat(C.cyan, 0.25), mH = mat(C.ink, 0.15), mBd = mat(C.muted, 0.15, 0.7); el.mats.push(mC, mH, mBd);
  const c = mkAtom(mC, 1.15), dirs = [V3(1, 1, 1), V3(1, -1, -1), V3(-1, 1, -1), V3(-1, -1, 1)].map(v => v.normalize());
  const hs = dirs.map(() => mkAtom(mH, 0.6)), bonds = new THREE.InstancedMesh(CYL_THIN, mBd, 4);
  const hold = new THREE.Group(); hold.add(c, ...hs, bonds); el.g.add(hold);
  el.update = t => {
    const u = t - 36; hold.rotation.set(0.4 + u * 0.15, u * 0.5, 0); hold.position.y = 0.4;
    hold.scale.setScalar(Math.max(0.001, easeBack((u - 0.2) / 0.5)) * 1.6);
    dirs.forEach((d, i) => { const L = 1.9 + 0.32 * Math.sin(u * 26 + i * 1.7); hs[i].position.copy(d).multiplyScalar(L); setBond(bonds, i, V3(0, 0, 0), hs[i].position, 0.7); });
    bonds.instanceMatrix.needsUpdate = true;
  };
});

// end of shots for 1.4 (bars and energy plot are drawn in 2D)
