// ===== Lesson 1.2 video: the Lennard-Jones potential =====
const S = 3, AR = 1.5;                       // world units per sigma, atom radius (sigma/2)
const RMIN = Math.pow(2, 1 / 6);
const LJV = r => 4 * (Math.pow(r, -12) - Math.pow(r, -6));
const LJF = r => 24 * (2 * Math.pow(r, -13) - Math.pow(r, -7));   // + = push
function rAt(t) {
  if (t < 6) return 3.2 + 0.03 * Math.sin(t * 2);
  if (t < 12) return lerp(3.2, 3.0, ease((t - 6) / 1.5)) + 0.03 * Math.sin(t * 2);
  if (t < 18) return lerp(3.0, 1.6, ease((t - 12.4) / 5));
  if (t < 24) return lerp(1.6, RMIN, ease((t - 18.2) / 2.2));
  if (t < 30) { const u = t - 24; return u < 1.5 ? lerp(RMIN, 0.93, ease(u / 1.5)) : RMIN + (0.93 - RMIN) * Math.cos(4.2 * (u - 1.5)) * Math.exp(-0.5 * (u - 1.5)); }
  const u = t - 30; return RMIN + 0.02 * Math.cos(4.2 * 4.5) * 0 + ease(u / 1.5) * (0.09 + 0.2 * Math.sin(2.6 * u));
}

// two atoms + arrows + ruler (0-42)
element(0, 42, el => {
  const mA = mat(C.cyan, 0.22), mB = mat(C.coral, 0.22), mF = mat(C.amber, 0.4); el.mats.push(mA, mB, mF);
  const A = new THREE.Mesh(SPH, mA), B = new THREE.Mesh(SPH, mB); A.scale.setScalar(AR); B.scale.setScalar(AR);
  const fa = makeArrow(mF), fb = makeArrow(mF);
  el.g.add(A, B, fa, fb);
  el.update = t => {
    const r = rAt(t), x = r * S / 2;
    A.position.set(-x, 0, 0); B.position.set(x, 0, 0);
    const F = t < 6 || t > 30 ? 0 : LJF(r) * (t < 12 ? 0 : 1);
    const L = Math.min(3.4, 1.2 * Math.log1p(Math.abs(F) / 1.2)), s = Math.sign(F);
    fa.visible = fb.visible = L > 0.25;
    fa.setDir(new THREE.Vector3(-s, 0, 0)); fa.setLen(L); fa.position.set(-x, 2.4, 0);
    fb.setDir(new THREE.Vector3(s, 0, 0)); fb.setLen(L); fb.position.set(x, 2.4, 0);
    el.g.updateMatrixWorld(true);
    proj.A = project(new THREE.Vector3(-x, -2.3, 0)); proj.B = project(new THREE.Vector3(x, -2.3, 0));
  };
});

// many atoms (48-54)
element(48, 54, el => {
  const R = rng(91), P = [], col3 = [];
  while (P.length < 64) {
    const v = new THREE.Vector3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(6);
    if (v.length() > 6 || P.some(p => p.distanceTo(v) < 1.75)) continue;
    P.push(v); const k = R(); col3.push(k < 0.6 ? C.cyan : k < 0.85 ? C.coral : C.amber);
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, P.length); P.forEach((_, i) => atoms.setColorAt(i, col(col3[i])));
  const ph = P.map(() => [R() * 6, R() * 6, R() * 6, 2 + R() * 2]);
  el.g.add(atoms);
  el.update = t => {
    el.g.rotation.set(0.3, (t - 48) * 0.35, 0); el.g.position.y = 1.0;
    P.forEach((p, i) => {
      const f = ph[i][3], sc = 0.62 * easeBack((t - 48.15 - i * 0.012) / 0.45);
      dummy.position.set(p.x + 0.16 * Math.sin(f * t + ph[i][0]), p.y + 0.16 * Math.sin(f * 1.1 * t + ph[i][1]), p.z + 0.16 * Math.sin(f * 0.9 * t + ph[i][2]));
      dummy.scale.setScalar(Math.max(sc, 0.001)); dummy.quaternion.identity(); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
    });
    atoms.instanceMatrix.needsUpdate = true;
  };
});
