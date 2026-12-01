// ===== Lesson 2.4 video: periodic boundary conditions =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// shot 2: a small droplet, surface atoms highlighted (6-12)
element(6, 12, el => {
  const R = rng(31), P = [];
  while (P.length < 220) { const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(4.6); if (v.length() > 4.6 || P.some(p => p.distanceTo(v) < 0.95)) continue; P.push(v); }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const at = new THREE.InstancedMesh(SPH, m, P.length); el.g.add(at);
  el.update = t => {
    const u = t - 6, k = clamp((u - 1.6) / 0.8);
    P.forEach((p, i) => { const surf = p.length() > 3.5; at.setColorAt(i, col(surf && k > 0.5 ? C.coral : C.cyan)); dummy.position.copy(p).addScaledVector(p.clone().normalize(), 0.08 * Math.sin(t * 4 + i)); dummy.scale.setScalar(0.45); dummy.updateMatrix(); at.setMatrixAt(i, dummy.matrix); });
    at.instanceMatrix.needsUpdate = true; at.instanceColor.needsUpdate = true; el.g.rotation.set(0.3, u * 0.3, 0); el.g.position.y = 1.2;
  };
});
