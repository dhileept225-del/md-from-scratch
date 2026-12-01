// ===== Lesson 2.3 video: Maxwell–Boltzmann velocities =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function gauss(R) { return Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(2 * Math.PI * R()); }
function boxEdges(el, m) {
  const e = new THREE.InstancedMesh(CYL_THIN, m, 12); el.g.add(e);
  e.set = (L, c = V3(0, 0, 0), s = 0.7) => { const h = L / 2, cs = []; for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) cs.push(V3(x, y, z).add(c)); let k = 0; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (Math.abs(cs[i].distanceTo(cs[j]) - L) < 1e-6) setBond(e, k++, cs[i], cs[j], s); e.instanceMatrix.needsUpdate = true; };
  return e;
}
function arrows(el, m, n) { const s = new THREE.InstancedMesh(CYL_THIN, m, n), h = new THREE.InstancedMesh(CONE, m, n); el.g.add(s, h); return { s, h }; }
function setArrow(A, i, base, vec, sc = 1) {
  const L = vec.length() * sc;
  if (L < 0.05) { dummy.scale.setScalar(0); dummy.updateMatrix(); A.s.setMatrixAt(i, dummy.matrix); A.h.setMatrixAt(i, dummy.matrix); return; }
  const d = vec.clone().normalize(), tip = base.clone().addScaledVector(d, L);
  setBond(A.s, i, base, tip, 0.65);
  dummy.position.copy(tip).addScaledVector(d, 0.25); dummy.quaternion.setFromUnitVectors(Y, d); dummy.scale.setScalar(0.6); dummy.updateMatrix(); A.h.setMatrixAt(i, dummy.matrix);
}
const RV = rng(23), NA = 40, BOXL = 8;
const P0 = Array.from({ length: NA }, () => V3(RV() - 0.5, RV() - 0.5, RV() - 0.5).multiplyScalar(BOXL));
const VEL = Array.from({ length: NA }, () => V3(gauss(RV), gauss(RV), gauss(RV)));
const wrap = x => ((x + BOXL / 2) % BOXL + BOXL) % BOXL - BOXL / 2;
const speedCol = v => { const s = v.length() / 2.6; return s < 0.5 ? C.cyan : s < 1 ? C.amber : C.coral; };

// shots 1-2: a gas in motion with velocity arrows (0-12)
element(0, 12, el => {
  const mE = mat(C.cyan, 0.6, 0.6), mA = mat(C.ink, 0.3, 0.85); el.mats.push(mE, mA); boxEdges(el, mE).set(BOXL);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, NA); VEL.forEach((v, i) => at.setColorAt(i, col(speedCol(v)))); el.g.add(at);
  const A = arrows(el, mA, NA);
  el.update = t => {
    P0.forEach((p, i) => {
      const q = V3(wrap(p.x + VEL[i].x * t * 0.5), wrap(p.y + VEL[i].y * t * 0.5), wrap(p.z + VEL[i].z * t * 0.5));
      dummy.position.copy(q); dummy.scale.setScalar(0.42); dummy.quaternion.identity(); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix);
      setArrow(A, i, q.clone().addScaledVector(VEL[i].clone().normalize(), 0.45), VEL[i], 0.55 * clamp((t - 6.6) / 0.6));
    });
    at.instanceMatrix.needsUpdate = A.s.instanceMatrix.needsUpdate = A.h.instanceMatrix.needsUpdate = true;
    el.g.rotation.set(0.3, 0.5 + t * 0.06, 0);
  };
});

// shots 6-7: draw velocities, then remove the drift (30-42)
const GRID = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) GRID.push(V3((i - 1) * 2.4, (j - 1) * 2.4, (k - 1) * 2.4));
const GV = GRID.map(() => V3(gauss(RV), gauss(RV), gauss(RV)).multiplyScalar(0.9));
const DRIFT = V3(1.6, 0, 0), FIX = 39.2;
element(30, 42, el => {
  const mE = mat(C.cyan, 0.6, 0.6), mA = mat(C.ink, 0.3, 0.9), mD = mat(C.amber, 0.5); el.mats.push(mE, mA, mD);
  const hold = new THREE.Group(); el.g.add(hold);
  const bx = new THREE.InstancedMesh(CYL_THIN, mE, 12); hold.add(bx);
  { const h = 3.6, cs = []; for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) cs.push(V3(x, y, z)); let k = 0; for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (Math.abs(cs[i].distanceTo(cs[j]) - 7.2) < 1e-6) setBond(bx, k++, cs[i], cs[j], 0.7); }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, GRID.length); GRID.forEach((_, i) => at.setColorAt(i, col(i % 3 ? C.cyan : C.coral))); hold.add(at);
  const A = { s: new THREE.InstancedMesh(CYL_THIN, mA, GRID.length), h: new THREE.InstancedMesh(CONE, mA, GRID.length) }; hold.add(A.s, A.h);
  const big = new THREE.Group(); const bs = new THREE.Mesh(CYL, mD), bh = new THREE.Mesh(CONE, mD); bs.scale.set(2, 3.2, 2); bs.rotation.z = -Math.PI / 2; bs.position.set(1.6, 0, 0); bh.scale.setScalar(2); bh.rotation.z = -Math.PI / 2; bh.position.set(3.6, 0, 0); big.add(bs, bh); big.position.set(-1.6, 5.2, 0); hold.add(big);
  el.update = t => {
    const grow = t < 36 ? easeOut((t - 30.6) / 0.6) : 1, kfix = ease((t - FIX) / 0.8), drift = t >= 36 ? 1 - kfix : 0;
    const shift = t < 36 ? 0 : (Math.min(t, FIX) - 36) * 1.2 + (t > FIX ? 0.9 * (1 - Math.exp(-(t - FIX) * 3)) * 0.4 : 0);
    hold.position.set(shift - (t >= 36 ? 2.2 : 0), 0.4, 0);
    GRID.forEach((p, i) => {
      dummy.position.copy(p); dummy.scale.setScalar(Math.max(0.001, 0.45)); dummy.quaternion.identity(); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix);
      const v = GV[i].clone().addScaledVector(DRIFT, drift);
      setArrow(A, i, p.clone().addScaledVector(v.clone().normalize(), 0.5), v, 0.8 * grow * (GRID.length > i ? clamp((t - 30.6 - i * 0.05) / 0.4) : 1));
    });
    at.instanceMatrix.needsUpdate = A.s.instanceMatrix.needsUpdate = A.h.instanceMatrix.needsUpdate = true;
    big.visible = t >= 36.3; big.scale.setScalar(Math.max(0.001, easeBack((t - 36.3) / 0.4) * (1 - kfix)));
    el.g.rotation.set(0.28, 0.45, 0);
  };
});
