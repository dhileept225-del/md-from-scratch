// ===== Lesson 1.6 video: energy conservation =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
const OSC = t => Math.cos(t * 2.4);        // bond oscillation used in shots 1-3

// title: vibrating molecules (0-6)
element(0, 6, el => {
  const R = rng(16), mols = [], mA = mat(C.coral, 0.25), mB = mat(C.cyan, 0.25); el.mats.push(mA, mB);
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), a = mkAtom(mA, 0.75), b = mkAtom(mB, 0.75); g.add(a, b); el.g.add(g);
    mols.push({ g, a, b, c: V3(-13 + R() * 26, -2 + R() * 9, -10 + R() * 8), r: [R() * 6, R() * 6], w: 6 + R() * 4, p: R() * 6 });
  }
  el.update = t => mols.forEach(m => {
    const d = 1.8 + 0.35 * Math.sin(m.w * t + m.p);
    m.a.position.set(-d / 2, 0, 0); m.b.position.set(d / 2, 0, 0);
    m.g.position.copy(m.c); m.g.rotation.set(m.r[0] + t * 0.4, m.r[1] + t * 0.3, 0);
  });
});

// vibrating diatomic with spring (6-18)
element(6, 18, el => {
  const mA = mat(C.coral, 0.25), mB = mat(C.cyan, 0.25), mS = mat(C.muted, 0.15, 0.8); el.mats.push(mA, mB, mS);
  const A = mkAtom(mA, 1.1), B = mkAtom(mB, 1.1), spring = new THREE.Mesh(new THREE.BufferGeometry(), mS);
  el.g.add(A, B, spring);
  class Helix extends THREE.Curve { constructor(x1, x2) { super(); this.x1 = x1; this.x2 = x2; } getPoint(s, tg = new THREE.Vector3()) { const a = s * 8 * Math.PI * 2; return tg.set(lerp(this.x1, this.x2, s), 0.4 * Math.cos(a), 0.4 * Math.sin(a)); } }
  el.update = t => {
    const d = 4.4 + 1.3 * OSC(t);
    A.position.set(-d / 2, 0, 0); B.position.set(d / 2, 0, 0);
    spring.geometry.dispose(); spring.geometry = new THREE.TubeGeometry(new Helix(-d / 2 + 1.0, d / 2 - 1.0), 200, 0.07, 8, false);
  };
});

// LJ cluster behind the checklist? no: shot 9 is 2D only
