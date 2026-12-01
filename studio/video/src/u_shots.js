// ===== Lesson 2.1 video: units in MD =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };

// shots 1-2: an atom pair we zoom into (0-12)
element(0, 12, el => {
  const mA = mat(C.cyan, 0.25), mB = mat(C.coral, 0.25); el.mats.push(mA, mB);
  const A = mkAtom(mA, 1.6), B = mkAtom(mB, 1.6); el.g.add(A, B);
  const R = rng(5), cloud = [], mC = mat(C.muted, 0.15, 0.55); el.mats.push(mC);
  const inst = new THREE.InstancedMesh(SPH, mC, 120);
  for (let i = 0; i < 120; i++) { const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize().multiplyScalar(9 + R() * 22); cloud.push(v); }
  el.g.add(inst);
  el.update = t => {
    const d = 3.8 + 0.15 * Math.sin(t * 7);
    A.position.set(-d / 2, 0, 0); B.position.set(d / 2, 0, 0);
    cloud.forEach((v, i) => { dummy.position.copy(v); dummy.scale.setScalar(1.3); dummy.quaternion.identity(); dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix); });
    inst.instanceMatrix.needsUpdate = true; el.g.rotation.y = t * 0.08;
    el.g.updateMatrixWorld(true);
    proj.bar = [project(V3(-0.5, -2.6, 0)), project(V3(0.5, -2.6, 0))];
  };
});

// shot 6: a cluster that blows up when the forces are wrong (30-36)
const BLOW = 32.2;
element(30, 36, el => {
  const R = rng(66), P = [], col3 = [], dir = [];
  while (P.length < 56) {
    const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(5.5);
    if (v.length() > 5.5 || P.some(p => p.distanceTo(v) < 1.7)) continue;
    P.push(v); col3.push(R() < 0.6 ? C.cyan : R() < 0.5 ? C.coral : C.amber); dir.push(v.clone().normalize().multiplyScalar(0.6 + R()));
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, P.length); P.forEach((_, i) => atoms.setColorAt(i, col(col3[i]))); el.g.add(atoms);
  const ph = P.map(() => [R() * 6, R() * 6, R() * 6, 2 + R() * 2]);
  el.update = t => {
    el.g.rotation.set(0.3, (t - 30) * 0.3, 0); el.g.position.y = 1.2;
    const b = Math.max(0, t - BLOW), amp = 0.15 + 1.2 * clamp(b / 0.6);
    P.forEach((p, i) => {
      const f = ph[i][3] * (1 + 2 * clamp(b / 0.4));
      dummy.position.set(p.x + amp * Math.sin(f * t + ph[i][0]), p.y + amp * Math.sin(f * 1.1 * t + ph[i][1]), p.z + amp * Math.sin(f * 0.9 * t + ph[i][2])).addScaledVector(dir[i], 10 * b * b);
      dummy.scale.setScalar(0.6); dummy.quaternion.identity(); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
    });
    atoms.instanceMatrix.needsUpdate = true;
  };
});
