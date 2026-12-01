// ===== Lesson 2.2 video: starting positions =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
function boxEdges(el, m) {
  const e = new THREE.InstancedMesh(CYL_THIN, m, 12); el.g.add(e);
  e.set = (L, c = V3(0, 0, 0), s = 0.7) => {
    const h = L / 2, cs = []; for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) cs.push(V3(x, y, z).add(c));
    let k = 0; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (Math.abs(cs[i].distanceTo(cs[j]) - L) < 1e-6) setBond(e, k++, cs[i], cs[j], s);
    e.instanceMatrix.needsUpdate = true;
  };
  return e;
}
const BOX = 6.4;
const RAND = (() => { const R = rng(222), p = []; for (let i = 0; i < 64; i++) p.push(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(BOX * 0.92)); return p; })();
const OVER = RAND.map((p, i) => RAND.some((q, j) => j !== i && p.distanceTo(q) < 0.95));
const DIRS = RAND.map((p, i) => { const R = rng(500 + i); return V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); });

// title: a melted cloud of atoms in a box (0-6)
element(0, 6, el => {
  const mE = mat(C.cyan, 0.6, 0.7); el.mats.push(mE); const bx = boxEdges(el, mE); bx.set(BOX);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, 64); RAND.forEach((_, i) => at.setColorAt(i, col(i % 3 ? C.cyan : C.coral))); el.g.add(at);
  el.update = t => { RAND.forEach((p, i) => { dummy.position.copy(p).addScaledVector(DIRS[i], 0.3 * Math.sin(t * 2 + i)); dummy.scale.setScalar(0.42); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix); }); at.instanceMatrix.needsUpdate = true; el.g.rotation.y = t * 0.15; };
});

// shots 2-3: random placement, overlaps, explosion (6-18)
element(6, 18, el => {
  const mE = mat(C.cyan, 0.6, 0.7); el.mats.push(mE); const bx = boxEdges(el, mE); bx.set(BOX);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, 64); el.g.add(at);
  el.update = t => {
    const u = t - 6, boom = Math.max(0, t - 13.2);
    RAND.forEach((p, i) => {
      const shown = u > 0.3 + i * 0.05, hot = OVER[i] && u > 3.6;
      at.setColorAt(i, col(hot ? C.coral : i % 3 ? C.cyan : C.amber));
      dummy.position.copy(p).addScaledVector(DIRS[i], (OVER[i] ? 14 : 2.5) * boom * boom);
      dummy.scale.setScalar(shown ? (hot ? 0.5 + 0.06 * Math.sin(t * 20) : 0.42) : 0.001); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix);
    });
    at.instanceMatrix.needsUpdate = true; at.instanceColor.needsUpdate = true; el.g.rotation.y = 0.5 + t * 0.08;
  };
});

// shot 4: simple cubic lattice builds up (18-24)
element(18, 24, el => {
  const mE = mat(C.cyan, 0.6, 0.7), mA = mat(C.cyan, 0.25); el.mats.push(mE, mA); const bx = boxEdges(el, mE); bx.set(BOX);
  const n = 4, a = BOX / n, P = []; for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push(V3((i + 0.5) * a - BOX / 2, (k + 0.5) * a - BOX / 2, (j + 0.5) * a - BOX / 2));
  const at = new THREE.InstancedMesh(SPH, mA, P.length); el.g.add(at);
  el.update = t => {
    const u = t - 18;
    P.forEach((p, i) => { const k = easeOut((u - 0.4 - i * 0.045) / 0.35); dummy.position.copy(p).add(V3(0, 3 * (1 - k), 0)); dummy.scale.setScalar(Math.max(0.001, 0.42 * k)); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix); });
    at.instanceMatrix.needsUpdate = true; el.g.rotation.set(0.35, 0.6 + u * 0.12, 0);
  };
});

// shot 5: one fcc unit cell (24-30)
element(24, 30, el => {
  const mE = mat(C.ink, 0.3, 0.8), mC = mat(C.cyan, 0.3), mF = mat(C.amber, 0.4); el.mats.push(mE, mC, mF);
  const A = 4.2, bx = boxEdges(el, mE); bx.set(A, V3(0, 0, 0), 0.8);
  const corners = [], faces = [];
  for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) { const s = mkAtom(mC, 0.55); s.position.set((x - 0.5) * A, (y - 0.5) * A, (z - 0.5) * A); el.g.add(s); corners.push(s); }
  [[0.5, 0.5, 0], [0.5, 0.5, 1], [0.5, 0, 0.5], [0.5, 1, 0.5], [0, 0.5, 0.5], [1, 0.5, 0.5]].forEach(([x, y, z]) => { const s = mkAtom(mF, 0.6); s.position.set((x - 0.5) * A, (y - 0.5) * A, (z - 0.5) * A); el.g.add(s); faces.push(s); });
  el.update = t => {
    const u = t - 24; el.g.rotation.set(0.45, 0.5 + u * 0.35, 0); el.g.position.y = 0.6;
    corners.forEach((s, i) => s.scale.setScalar(Math.max(0.001, 0.55 * easeBack((u - 0.3 - i * 0.06) / 0.4))));
    faces.forEach((s, i) => s.scale.setScalar(Math.max(0.001, 0.6 * easeBack((u - 1.2 - i * 0.1) / 0.4))));
  };
});

// shots 6-8: fcc crystal fills the box, density, melting (30-48)
const NC = 3;
const FCC = (() => { const b = [[0, 0, 0], [0.5, 0.5, 0], [0.5, 0, 0.5], [0, 0.5, 0.5]], p = []; for (let i = 0; i < NC; i++) for (let j = 0; j < NC; j++) for (let k = 0; k < NC; k++) b.forEach(q => p.push({ f: V3(i + q[0] + 0.25, j + q[1] + 0.25, k + q[2] + 0.25), cell: i * 9 + j * 3 + k, face: q[0] + q[1] + q[2] > 0 })); return p; })();
const DRIFT = FCC.map((_, i) => { const R = rng(900 + i); return [V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), R() * 6, R() * 6, R() * 6, 1.5 + R()]; });
element(30, 48, el => {
  const mE = mat(C.cyan, 0.6, 0.7); el.mats.push(mE); const bx = boxEdges(el, mE);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, FCC.length); FCC.forEach((q, i) => at.setColorAt(i, col(q.face ? C.amber : C.cyan))); el.g.add(at);
  el.update = t => {
    const kL = ease((t - 36.8) / 1.6), kB = ease((t - 39.6) / 1.6);
    const a = 2.2 * (t < 39 ? lerp(1, 1.3, kL) : lerp(1.3, 1, kB)), L = a * NC;
    bx.set(L * Math.min(1, clamp((t - 30.4) / 3.6) * 1.0 + 0.0001) < 0.01 ? 0.01 : L * clamp((t - 30.3) / 0.4));
    const melt = clamp((t - 42.6) / 3.2);
    FCC.forEach((q, i) => {
      const k = easeBack((t - 30.4 - q.cell * 0.11) / 0.4), d = DRIFT[i];
      dummy.position.copy(q.f).multiplyScalar(a).subScalar(L / 2);
      dummy.position.add(V3(Math.sin(d[4] * t * 3 + d[1]), Math.sin(d[4] * t * 3.3 + d[2]), Math.sin(d[4] * t * 2.7 + d[3])).multiplyScalar(0.06 + 0.5 * melt)).addScaledVector(d[0], 2.4 * melt * melt);
      dummy.position.x = ((dummy.position.x + L / 2) % L + L) % L - L / 2; dummy.position.y = ((dummy.position.y + L / 2) % L + L) % L - L / 2; dummy.position.z = ((dummy.position.z + L / 2) % L + L) % L - L / 2;
      dummy.scale.setScalar(Math.max(0.001, 0.5 * k)); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix);
      if (melt > 0) at.setColorAt(i, col(i % 3 ? C.cyan : C.coral));
    });
    at.instanceMatrix.needsUpdate = true; at.instanceColor.needsUpdate = true;
    el.g.rotation.set(0.32, 0.5 + (t - 30) * 0.1, 0);
  };
});

// shot 9: water molecules on a grid, randomly rotated (48-54)
element(48, 54, el => {
  const mO = mat(C.coral, 0.2), mH = mat(C.ink, 0.15), mE = mat(C.cyan, 0.6, 0.6); el.mats.push(mO, mH, mE); const bx = boxEdges(el, mE); bx.set(8.4);
  const mols = [], R = rng(48);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
    const g = new THREE.Group(), o = mkAtom(mO, 0.62), h1 = mkAtom(mH, 0.36), h2 = mkAtom(mH, 0.36);
    h1.position.set(0.62, 0.48, 0); h2.position.set(-0.62, 0.48, 0); g.add(o, h1, h2); g.position.set((i - 1) * 2.8, (j - 1) * 2.8, (k - 1) * 2.8); el.g.add(g);
    mols.push({ g, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28)) });
  }
  const I = new THREE.Quaternion();
  el.update = t => { const u = t - 48, k = ease((u - 1.4) / 1.6); mols.forEach(m => m.g.quaternion.copy(I).slerp(m.q, k)); el.g.rotation.set(0.35, 0.4 + u * 0.15, 0); };
});
