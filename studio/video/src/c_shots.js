// ===== Lesson 2.5 video: cutoffs =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const LAT = (() => { const R = rng(25), p = [], n = 5, a = 1.62; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) [[0, 0, 0], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]].forEach(b => p.push(V3((i + b[0] - n / 2 + 0.25) * a + (R() - .5) * .15, (j + b[1] - n / 2 + 0.25) * a + (R() - .5) * .15, (k + b[2] - n / 2 + 0.25) * a + (R() - .5) * .15))); return p; })();
const CEN = (() => { let best = 0; LAT.forEach((p, i) => { if (p.length() < LAT[best].length()) best = i; }); return LAT[best].clone(); })();

// shots 1-2: all pairs (0-12)
const FEW = (() => { const R = rng(52), p = []; while (p.length < 30) { const v = V3(R() - .5, R() - .5, R() - .5).multiplyScalar(9); if (p.every(q => q.distanceTo(v) > 1.4)) p.push(v); } return p; })();
const PAIRS = []; for (let i = 0; i < FEW.length; i++) for (let j = i + 1; j < FEW.length; j++) PAIRS.push([i, j]);
element(0, 12, el => {
  const mA = mat(C.cyan, 0.3), mL = mat(C.amber, 0.4, 0.35); el.mats.push(mA, mL);
  const at = new THREE.InstancedMesh(SPH, mA, FEW.length), ln = new THREE.InstancedMesh(CYL_THIN, mL, PAIRS.length); el.g.add(at, ln);
  FEW.forEach((p, i) => { dummy.position.copy(p); dummy.scale.setScalar(0.42); dummy.quaternion.identity(); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix); });
  el.update = t => {
    const k = clamp((t - 6.6) / 3.2), n = Math.floor(k * PAIRS.length);
    PAIRS.forEach(([i, j], q) => { if (q < n) setBond(ln, q, FEW[i], FEW[j], 0.35); else { dummy.scale.setScalar(0); dummy.updateMatrix(); ln.setMatrixAt(q, dummy.matrix); } });
    ln.instanceMatrix.needsUpdate = true; el.g.rotation.set(0.3, t * 0.15, 0); el.g.position.y = 1.0;
    proj.npairs = n;
  };
});

// shots 4-5: cutoff sphere in a liquid (18-30)
const rcAt = t => t < 24 ? 2.5 : lerp(1.5, 3.6, ease((t - 24.6) / 4.2));
element(18, 30, el => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, LAT.length); el.g.add(at);
  const sm = new THREE.MeshStandardMaterial({ color: col(C.amber), transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.5, emissive: col(C.amber), emissiveIntensity: 0.3 }); sm.userData.base = 0.14; el.mats.push(sm);
  const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), sm); sph.position.copy(CEN); el.g.add(sph);
  el.update = t => {
    const u = t - 18, rc = rcAt(t) * Math.min(1, easeOut((u - 0.4) / 0.8) + (t >= 24 ? 1 : 0)); sph.scale.setScalar(Math.max(0.01, rc * 1.62 / 1.0 * 0.62));
    let cnt = 0;
    LAT.forEach((p, i) => {
      const d = p.distanceTo(CEN) / 1.62 * 1.0 / 0.62 * 0.62, isC = p.equals(CEN), inside = !isC && p.distanceTo(CEN) < rc * 1.62 * 0.62;
      if (inside) cnt++;
      at.setColorAt(i, col(isC ? C.amber : inside ? C.cyan : '#3B4A6B'));
      dummy.position.copy(p); dummy.scale.setScalar(isC ? 0.5 : 0.38); dummy.quaternion.identity(); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix);
    });
    at.instanceMatrix.needsUpdate = true; at.instanceColor.needsUpdate = true; el.g.rotation.set(0.3, 0.4 + u * 0.12, 0); el.g.position.y = 0.6;
    proj.cnt = cnt; proj.rc = rcAt(t);
  };
});
