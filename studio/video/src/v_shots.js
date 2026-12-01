// ===== Lesson 1.5 video: Euler vs velocity Verlet =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
const R0 = 3.2, OC = V3(0, 1, 0);
function euler(dt, n) { let x = [R0, 0], v = [0, R0]; const o = [x.slice()]; for (let i = 0; i < n; i++) { const a = [-x[0], -x[1]]; x = [x[0] + v[0] * dt, x[1] + v[1] * dt]; v = [v[0] + a[0] * dt, v[1] + a[1] * dt]; o.push(x.slice()); } return o; }
function verlet(dt, n) { let x = [R0, 0], v = [0, R0], a = [-x[0], -x[1]]; const o = [x.slice()]; for (let i = 0; i < n; i++) { v = [v[0] + 0.5 * a[0] * dt, v[1] + 0.5 * a[1] * dt]; x = [x[0] + v[0] * dt, x[1] + v[1] * dt]; a = [-x[0], -x[1]]; v = [v[0] + 0.5 * a[0] * dt, v[1] + 0.5 * a[1] * dt]; o.push(x.slice()); } return o; }
const EU_BIG = euler(0.5, 5), EU = euler(0.15, 60), VV = verlet(0.15, 60);
const toW = p => V3(p[0], p[1], 0).add(OC);
// Hénon–Heiles path for the reversibility shot
const HH = (() => {
  const f = (x, y) => [-x - 2 * x * y, -y - x * x + y * y];
  let x = 0, y = 0.1, vx = 0.47, vy = 0.06, dt = 0.05, a = f(x, y); const o = [[x, y]];
  for (let i = 0; i < 360; i++) { vx += 0.5 * dt * a[0]; vy += 0.5 * dt * a[1]; x += dt * vx; y += dt * vy; a = f(x, y); vx += 0.5 * dt * a[0]; vy += 0.5 * dt * a[1]; o.push([x, y]); }
  return o;
})();
const hhW = p => V3(p[0] * 9, p[1] * 9 + 0.4, 0);

function ring(el, m, r = R0) { const g = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 10, 160), m); g.position.copy(OC); el.g.add(g); return g; }
function dotsMesh(el, m, n, s) { const d = new THREE.InstancedMesh(SPH, m, n); d.userData.s = s; el.g.add(d); return d; }
function showDots(mesh, pts, k, toWorld = toW) {
  for (let i = 0; i < pts.length; i++) { dummy.position.copy(toWorld(pts[i])); dummy.quaternion.identity(); dummy.scale.setScalar(i <= k ? mesh.userData.s : 0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }
  mesh.instanceMatrix.needsUpdate = true;
}
function showLinks(mesh, pts, k, s = 0.6) {
  for (let i = 0; i < pts.length - 1; i++) { if (i + 1 <= k) setBond(mesh, i, toW(pts[i]), toW(pts[i + 1]), s); else { dummy.scale.setScalar(0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); } }
  mesh.instanceMatrix.needsUpdate = true;
}

// title: two orbits (0-6)
element(0, 6, el => {
  const mR = mat(C.amber, 0.5, 0.6), mE = mat(C.coral, 0.4), mV = mat(C.cyan, 0.4); el.mats.push(mR, mE, mV);
  ring(el, mR); const de = dotsMesh(el, mE, EU.length, 0.17), dv = dotsMesh(el, mV, VV.length, 0.17);
  el.update = t => { const k = Math.floor(clamp(t / 5.5) * 60); showDots(de, EU, k); showDots(dv, VV, k); el.g.rotation.x = -0.15; };
});

// shot 2: first Euler steps, big and slow (6-12)
element(6, 12, el => {
  const mR = mat(C.amber, 0.5, 0.7), mE = mat(C.coral, 0.4), mL = mat(C.coral, 0.3, 0.6), mA = mat(C.ink, 0.25); el.mats.push(mR, mE, mL, mA);
  ring(el, mR); const d = dotsMesh(el, mE, EU_BIG.length, 0.3), links = new THREE.InstancedMesh(CYL_THIN, mL, EU_BIG.length - 1); el.g.add(links);
  const atom = mkAtom(mE, 0.55), vA = makeArrow(mA); el.g.add(atom, vA);
  el.update = t => {
    const u = t - 6, ph = (u - 0.6) / 0.9, k = Math.max(0, Math.min(5, Math.floor(ph))), f = clamp(ph - k);
    const cur = k < 5 && ph >= 0 ? toW(EU_BIG[k]).lerp(toW(EU_BIG[k + 1]), ease(clamp((f - 0.45) / 0.4))) : toW(EU_BIG[Math.min(5, k)]);
    atom.position.copy(cur);
    const base = toW(EU_BIG[Math.min(k, 4)]), tip = toW(EU_BIG[Math.min(k + 1, 5)]), dir = tip.clone().sub(base);
    vA.position.copy(base); vA.setDir(dir); vA.setLen(Math.max(0.01, (dir.length() - 0.7) * easeOut(f / 0.35))); vA.visible = ph >= 0 && k < 5 && f < 0.5;
    showDots(d, EU_BIG, Math.floor(ph < 0 ? 0 : k)); showLinks(links, EU_BIG, Math.floor(ph < 0 ? 0 : k));
  };
});

// shot 3: Euler spirals out (12-18)
element(12, 18, el => {
  const mR = mat(C.amber, 0.5, 0.7), mE = mat(C.coral, 0.4), mL = mat(C.coral, 0.3, 0.5); el.mats.push(mR, mE, mL);
  ring(el, mR); const d = dotsMesh(el, mE, EU.length, 0.16), links = new THREE.InstancedMesh(CYL_THIN, mL, EU.length - 1); el.g.add(links);
  el.update = t => { const k = Math.floor(clamp((t - 12.4) / 4.8) * 60); showDots(d, EU, k); showLinks(links, EU, k, 0.4); };
});

// shot 5: one Verlet step, slowly (24-30)
element(24, 30, el => {
  const mR = mat(C.amber, 0.5, 0.6), mP = mat(C.cyan, 0.35), mG = mat(C.cyan, 0.2, 0.3), mV = mat(C.ink, 0.25), mF = mat(C.amber, 0.45); el.mats.push(mR, mP, mG, mV, mF);
  ring(el, mR); const atom = mkAtom(mP, 0.6), ghost = mkAtom(mG, 0.6), vA = makeArrow(mV), fA = makeArrow(mF); el.g.add(atom, ghost, vA, fA);
  const dt = 0.9, x0 = [R0, 0], v0 = [0, R0], a0 = [-R0, 0];
  const vh = [v0[0] + 0.5 * a0[0] * dt, v0[1] + 0.5 * a0[1] * dt], x1 = [x0[0] + vh[0] * dt, x0[1] + vh[1] * dt], a1 = [-x1[0], -x1[1]], v1 = [vh[0] + 0.5 * a1[0] * dt, vh[1] + 0.5 * a1[1] * dt];
  const S = 0.75;   // arrow scale
  el.update = t => {
    const u = t - 24, k1 = ease((u - 1.0) / 0.6), k2 = ease((u - 2.2) / 0.7), k3 = ease((u - 3.6) / 0.6);
    const pos = toW(x0).lerp(toW(x1), k2); atom.position.copy(pos); ghost.position.copy(toW(x0)); mG.userData.base = k2 > 0.05 ? 0.3 : 0;
    const v = [lerp(v0[0], vh[0], k1), lerp(v0[1], vh[1], k1)];
    const vv = [lerp(v[0], v1[0], k3), lerp(v[1], v1[1], k3)];
    const a = k2 < 0.99 ? a0 : a1;
    vA.position.copy(pos); vA.setDir(V3(vv[0], vv[1], 0)); vA.setLen(Math.hypot(...vv) * S);
    fA.position.copy(pos); fA.setDir(V3(a[0], a[1], 0)); fA.setLen(Math.hypot(...a) * S * 0.55);
    fA.visible = u > 0.4;
  };
});

// shot 6: both orbits together (30-36)
element(30, 36, el => {
  const mR = mat(C.amber, 0.5, 0.5), mE = mat(C.coral, 0.4), mV = mat(C.cyan, 0.45), mL = mat(C.coral, 0.3, 0.45); el.mats.push(mR, mE, mV, mL);
  ring(el, mR); const de = dotsMesh(el, mE, EU.length, 0.16), dv = dotsMesh(el, mV, VV.length, 0.19), links = new THREE.InstancedMesh(CYL_THIN, mL, EU.length - 1); el.g.add(links);
  el.update = t => {
    const k = Math.floor(clamp((t - 30.4) / 4.6) * 60); showDots(de, EU, k); showDots(dv, VV, k); showLinks(links, EU, k, 0.4);
    el.g.updateMatrixWorld(true); proj.eu = project(toW(EU[Math.max(0, k)])); proj.vv = project(toW(VV[Math.max(0, k)]));
  };
});

// shot 8: reversibility (42-48)
const HH_F = 42.6, HH_R = 45.2, HH_END = 47.6;
element(42, 48, el => {
  const mA = mat(C.cyan, 0.4), mF = mat(C.cyan, 0.35, 0.8), mB = mat(C.amber, 0.5), mS = mat(C.amber, 0.6, 0.9); el.mats.push(mA, mF, mB, mS);
  const atom = mkAtom(mA, 0.55), fwd = dotsMesh(el, mF, HH.length, 0.1), back = dotsMesh(el, mB, HH.length, 0.14);
  const start = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 10, 48), mS); start.position.copy(hhW(HH[0])); el.g.add(atom, start);
  el.update = t => {
    const n = HH.length - 1;
    const kf = Math.floor(clamp((t - HH_F) / (HH_R - 0.3 - HH_F)) * n), kb = Math.floor(clamp((t - HH_R) / (HH_END - HH_R)) * n);
    const idx = t < HH_R ? kf : n - kb;
    atom.position.copy(hhW(HH[idx]));
    showDots(fwd, HH, kf, hhW);
    for (let i = 0; i < HH.length; i++) { dummy.position.copy(hhW(HH[i])); dummy.scale.setScalar(i >= n - kb && t >= HH_R ? 0.14 : 0); dummy.updateMatrix(); back.setMatrixAt(i, dummy.matrix); }
    back.instanceMatrix.needsUpdate = true;
    start.scale.setScalar(1 + 0.25 * Math.sin(t * 6) * (t > HH_END - 0.3 ? 1 : 0));
  };
});

// shot 9: many atoms (48-54)
element(48, 54, el => {
  const R = rng(93), P = [], col3 = [];
  while (P.length < 64) {
    const v = V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).multiplyScalar(6);
    if (v.length() > 6 || P.some(p => p.distanceTo(v) < 1.75)) continue;
    P.push(v); const k = R(); col3.push(k < 0.6 ? C.cyan : k < 0.85 ? C.coral : C.amber);
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const atoms = new THREE.InstancedMesh(SPH, m, P.length); P.forEach((_, i) => atoms.setColorAt(i, col(col3[i])));
  const ph = P.map(() => [R() * 6, R() * 6, R() * 6, 2 + R() * 2]); el.g.add(atoms);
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
