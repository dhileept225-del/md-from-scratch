// ===== Lesson 1.3 video: Newton's law in code =====
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mkAtom = (m, s) => { const a = new THREE.Mesh(SPH, m); a.scale.setScalar(s); return a; };
const hide = (mesh) => { dummy.scale.setScalar(0); dummy.updateMatrix(); return dummy.matrix; };

// shot 1: flying atom with trail (0-6)
element(0, 6, el => {
  const mA = mat(C.cyan, 0.3), mD = mat(C.cyan, 0.3, 0.6); el.mats.push(mA, mD);
  const atom = mkAtom(mA, 0.9), N = 40, dots = new THREE.InstancedMesh(SPH, mD, N);
  el.g.add(atom, dots);
  const P = s => V3(lerp(-11, 11, s), 4.2 * Math.sin(Math.PI * s) - 0.6, 0);
  el.update = t => {
    const s = clamp(t / 6.2); atom.position.copy(P(s));
    for (let i = 0; i < N; i++) { const si = i / N; dummy.position.copy(P(si)); dummy.scale.setScalar(si < s - 0.02 ? 0.16 : 0); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix); }
    dots.instanceMatrix.needsUpdate = true;
  };
});

// shot 2: a = F/m, atom accelerates (6-12)
element(6, 12, el => {
  const mA = mat(C.cyan, 0.3), mF = mat(C.amber, 0.4), mG = mat(C.cyan, 0.2, 0.3); el.mats.push(mA, mF, mG);
  const atom = mkAtom(mA, 1.1), fA = makeArrow(mF), N = 14, ghosts = new THREE.InstancedMesh(SPH, mG, N);
  el.g.add(atom, fA, ghosts);
  const X = u => -6.5 + 0.45 * Math.max(0, u - 0.9) ** 2;
  el.update = t => {
    const u = t - 6, x = X(u);
    atom.position.set(x, 0, 0); fA.setDir(V3(1, 0, 0)); fA.setLen(2.0 * easeOut((u - 0.4) / 0.4)); fA.position.set(x + 1.2, 0, 0);
    for (let i = 0; i < N; i++) { const ui = 0.9 + i * 0.4; dummy.position.set(X(ui), 0, 0); dummy.scale.setScalar(ui < u - 0.05 ? 0.7 : 0); dummy.updateMatrix(); ghosts.setMatrixAt(i, dummy.matrix); }
    ghosts.instanceMatrix.needsUpdate = true;
  };
});

// shot 3: same push, light vs heavy (12-18)
element(12, 18, el => {
  const mL = mat(C.cyan, 0.3), mH = mat(C.coral, 0.25), mF = mat(C.amber, 0.4); el.mats.push(mL, mH, mF);
  const L = mkAtom(mL, 0.75), H = mkAtom(mH, 1.5), fL = makeArrow(mF), fH = makeArrow(mF);
  el.g.add(L, H, fL, fH);
  el.update = t => {
    const u = t - 12, s = Math.max(0, u - 0.8) ** 2;
    const xl = -8 + 0.8 * s, xh = -8 + 0.2 * s;
    L.position.set(xl, 2.3, 0); H.position.set(xh, -2.0, 0);
    const k = easeOut((u - 0.4) / 0.4);
    [[fL, xl + 0.85, 2.3], [fH, xh + 1.6, -2.0]].forEach(([f, x, y]) => { f.setDir(V3(1, 0, 0)); f.setLen(1.8 * k); f.position.set(x, y, 0); });
    el.g.updateMatrixWorld(true);
    proj.L = project(V3(xl, 2.3 + 1.6, 0)); proj.H = project(V3(xh, -2.0 + 2.4, 0));
  };
});

// shot 4: velocity update as vector addition (18-24)
element(18, 24, el => {
  const mA = mat(C.cyan, 0.3), mV = mat(C.cyan, 0.4, 1), mAc = mat(C.amber, 0.45), mN = mat(C.ink, 0.25); el.mats.push(mA, mV, mAc, mN);
  const atom = mkAtom(mA, 0.9), vOld = makeArrow(mV), aDt = makeArrow(mAc), vNew = makeArrow(mN);
  el.g.add(atom, vOld, aDt, vNew);
  const O = V3(-5.5, -0.6, 0), v = V3(6.0, 2.2, 0), ad = V3(1.2, -3.0, 0), nv = v.clone().add(ad);
  el.update = t => {
    const u = t - 18;
    atom.position.copy(O);
    const k1 = easeOut((u - 0.4) / 0.5), k2 = easeOut((u - 1.5) / 0.5), k3 = easeOut((u - 2.6) / 0.6);
    vOld.position.copy(O); vOld.setDir(v); vOld.setLen(Math.max(0.01, (v.length() - 0.65) * k1)); vOld.visible = k1 > 0.01;
    aDt.position.copy(O).add(v); aDt.setDir(ad); aDt.setLen(Math.max(0.01, (ad.length() - 0.65) * k2)); aDt.visible = k2 > 0.01;
    vNew.position.copy(O); vNew.setDir(nv); vNew.setLen(Math.max(0.01, (nv.length() - 0.65) * k3)); vNew.visible = k3 > 0.01;
    mV.userData.base = 1 - 0.6 * easeOut((u - 3.6) / 0.6); mAc.userData.base = 1 - 0.6 * easeOut((u - 3.6) / 0.6);
  };
});

// shot 5: position update (24-30)
element(24, 30, el => {
  const mA = mat(C.cyan, 0.3), mG1 = mat(C.cyan, 0.2, 0.3), mG2 = mat(C.cyan, 0.2, 0.3), mN = mat(C.ink, 0.25), mD = mat(C.muted, 0.2, 0.7);
  el.mats.push(mA, mG1, mG2, mN, mD);
  const atom = mkAtom(mA, 0.9), g1 = mkAtom(mG1, 0.9), g2 = mkAtom(mG2, 0.9), vA = makeArrow(mN);
  const NDASH = 24, dash = new THREE.InstancedMesh(SPH, mD, NDASH);
  el.g.add(atom, g1, g2, vA, dash);
  const P0 = V3(-6.5, 1.0, 0), V1 = V3(5.6, -0.8, 0), V2 = V3(5.0, -2.2, 0), P1 = P0.clone().add(V1), P2 = P1.clone().add(V2);
  el.update = t => {
    const u = t - 24, k1 = ease((u - 1.4) / 0.8), k2 = ease((u - 3.4) / 0.8);
    const p = P0.clone().lerp(P1, k1).lerp(P2, k2);
    atom.position.copy(p);
    const v = V1.clone().lerp(V2, ease((u - 2.6) / 0.6));
    vA.position.copy(p); vA.setDir(v); vA.setLen(Math.max(0.2, (v.length() - 0.65) * easeOut((u - 0.3) / 0.5)));
    g1.position.copy(P0); mG1.userData.base = k1 > 0.05 ? 0.3 : 0;
    g2.position.copy(P1); mG2.userData.base = k2 > 0.05 ? 0.3 : 0;
    for (let i = 0; i < NDASH; i++) {
      const s = (i % 12) / 11, seg = i < 12 ? 0 : 1, kk = seg ? k2 : k1;
      const a = seg ? P1 : P0, b = seg ? P2 : P1;
      dummy.position.copy(a).lerp(b, s); dummy.scale.setScalar(s <= kk ? 0.09 : 0); dummy.updateMatrix(); dash.setMatrixAt(i, dummy.matrix);
    }
    dash.instanceMatrix.needsUpdate = true;
  };
});

// shot 6: steps build an orbit (30-36)
const ORBIT = (() => { let x = V3(4.6, 0, 0), v = V3(0, 2.7, 0); const out = [x.clone()]; for (let i = 0; i < 48; i++) { v.addScaledVector(x, -0.25); x.addScaledVector(v, 0.25); out.push(x.clone()); } return out; })();
const ORBIT_T = i => 30.3 + i * 0.115;
element(30, 36, el => {
  const mA = mat(C.cyan, 0.3), mC = mat(C.amber, 0.5), mS = mat(C.muted, 0.15, 0.6), mD = mat(C.cyan, 0.4, 0.8); el.mats.push(mA, mC, mS, mD);
  const atom = mkAtom(mA, 0.7), anchor = mkAtom(mC, 0.38), spring = new THREE.Mesh(CYL_THIN, mS);
  const dots = new THREE.InstancedMesh(SPH, mD, ORBIT.length);
  const hold = new THREE.Group(); hold.position.y = -0.4; hold.add(atom, anchor, spring, dots); el.g.add(hold);
  el.update = t => {
    let n = 0; while (n < ORBIT.length - 1 && ORBIT_T(n + 1) <= t) n++;
    const k = n < ORBIT.length - 1 ? easeOut((t - ORBIT_T(n)) / 0.08) * (t >= ORBIT_T(0) ? 1 : 0) : 0;
    const p = ORBIT[n].clone(); if (n < ORBIT.length - 1 && t > ORBIT_T(n)) p.lerp(ORBIT[n + 1], 0);
    atom.position.copy(ORBIT[n]);
    const d = atom.position.clone(), L = d.length();
    spring.position.copy(d).multiplyScalar(0.5); spring.quaternion.setFromUnitVectors(Y, d.clone().normalize()); spring.scale.set(0.6, L, 0.6);
    for (let i = 0; i < ORBIT.length; i++) { dummy.position.copy(ORBIT[i]); dummy.scale.setScalar(i <= n ? 0.15 : 0); dummy.quaternion.identity(); dummy.updateMatrix(); dots.setMatrixAt(i, dummy.matrix); }
    dots.instanceMatrix.needsUpdate = true; void k;
  };
});

// shot 7: 3D position vector (36-42)
element(36, 42, el => {
  const mX = mat(C.coral, 0.35), mY = mat(C.cyan, 0.35), mZ = mat(C.amber, 0.4), mA = mat(C.ink, 0.25), mP = mat(C.muted, 0.2, 0.55), mR = mat(C.ink, 0.2, 0.9);
  el.mats.push(mX, mY, mZ, mA, mP, mR);
  const ax = [[V3(1, 0, 0), mX], [V3(0, 1, 0), mY], [V3(0, 0, 1), mZ]].map(([d, m]) => { const a = makeArrow(m); a.setDir(d); a.setLen(5.6); el.g.add(a); return a; });
  const P = V3(3.6, 2.8, 2.6), atom = mkAtom(mA, 0.75); atom.position.copy(P);
  const rv = makeArrow(mR); rv.setDir(P); rv.setLen(P.length() - 1.4);
  const proj3 = new THREE.InstancedMesh(CYL_THIN, mP, 3);
  const foot = V3(P.x, 0, P.z);
  setBond(proj3, 0, P, foot, 0.5); setBond(proj3, 1, foot, V3(P.x, 0, 0), 0.5); setBond(proj3, 2, foot, V3(0, 0, P.z), 0.5);
  el.g.add(atom, rv, proj3);
  el.update = t => {
    const u = t - 36, k = easeBack((u - 0.4) / 0.5);
    el.g.scale.setScalar(Math.max(0.001, k)); el.g.position.set(-0.6, -1.4, 0);
    el.g.updateMatrixWorld(true);
    proj.ax = [V3(6.6, 0, 0), V3(0, 6.6, 0), V3(0, 0, 6.6)].map(v => project(v.clone().applyMatrix4(el.g.matrixWorld)));
  };
});

// shot 8: lattice, all atoms updated together (42-48)
element(42, 48, el => {
  const R = rng(81), nx = 6, nz = 4, n = nx * nz, sp = 2.4;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }); el.mats.push(m);
  const mV = mat(C.ink, 0.3, 0.9); el.mats.push(mV);
  const atoms = new THREE.InstancedMesh(SPH, m, n), shafts = new THREE.InstancedMesh(CYL_THIN, mV, n), heads = new THREE.InstancedMesh(CONE, mV, n);
  const P0 = [], ph = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { P0.push(V3((i - (nx - 1) / 2) * sp, 0, (k - (nz - 1) / 2) * sp)); ph.push([R() * 6, R() * 6, R() * 6, 1.5 + R()]); atoms.setColorAt(P0.length - 1, col([C.cyan, C.coral, C.amber][(i + k) % 3])); }
  el.g.add(atoms, shafts, heads);
  el.update = t => {
    const u = t - 42, step = Math.floor(Math.max(0, u - 0.5) / 0.5), pulse = 1 + 0.25 * Math.exp(-12 * ((Math.max(0, u - 0.5)) % 0.5));
    el.g.rotation.set(0.42, 0.25 * Math.sin(u * 0.3), 0); el.g.position.y = 0.4;
    for (let i = 0; i < n; i++) {
      const f = ph[i][3], q = ph[i], ts = 0.5 + step * 0.5;   // positions/velocities change only at step times
      const p = V3(0.45 * Math.sin(f * ts + q[0]), 0.45 * Math.sin(f * ts + q[1]), 0.45 * Math.sin(f * ts + q[2])).add(P0[i]);
      const v = V3(Math.cos(f * ts + q[0]), Math.cos(f * ts + q[1]), Math.cos(f * ts + q[2])).normalize();
      dummy.position.copy(p); dummy.quaternion.identity(); dummy.scale.setScalar(0.6); dummy.updateMatrix(); atoms.setMatrixAt(i, dummy.matrix);
      const L = 1.0 * pulse, base = p.clone().addScaledVector(v, 0.6);
      setBond(shafts, i, base, base.clone().addScaledVector(v, L), 0.7);
      dummy.position.copy(base).addScaledVector(v, L + 0.3); dummy.quaternion.setFromUnitVectors(Y, v); dummy.scale.setScalar(0.7); dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
    }
    atoms.instanceMatrix.needsUpdate = shafts.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  };
});

// shot 9: small steps vs big steps on a circular orbit (48-54)
const stepsOrbit = (dt, n) => { let x = V3(4, 0, 0), v = V3(0, 4, 0); const o = [x.clone()]; for (let i = 0; i < n; i++) { v.addScaledVector(x, -dt); x.addScaledVector(v, dt); o.push(x.clone()); } return o; };
const BIG = stepsOrbit(1.15, 11), FINE = stepsOrbit(0.1, 126);
element(48, 54, el => {
  const mT = mat(C.amber, 0.6, 0.9), mB = mat(C.coral, 0.35), mBl = mat(C.coral, 0.3, 0.8), mF = mat(C.cyan, 0.45);
  el.mats.push(mT, mB, mBl, mF);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4, 0.07, 12, 160), mT);
  const bd = new THREE.InstancedMesh(SPH, mB, BIG.length), bl = new THREE.InstancedMesh(CYL_THIN, mBl, BIG.length - 1), fd = new THREE.InstancedMesh(SPH, mF, FINE.length);
  const hold = new THREE.Group(); hold.add(ring, bd, bl, fd); hold.position.y = -0.3; el.g.add(hold);
  el.update = t => {
    const u = t - 48, pb = clamp((u - 0.6) / 3.6), pf = clamp((u - 0.6) / 3.6);
    const nb = pb * (BIG.length - 1), nf = pf * (FINE.length - 1);
    BIG.forEach((p, i) => { dummy.position.copy(p); dummy.quaternion.identity(); dummy.scale.setScalar(i <= nb ? 0.3 : 0); dummy.updateMatrix(); bd.setMatrixAt(i, dummy.matrix); });
    for (let i = 0; i < BIG.length - 1; i++) { if (i + 1 <= nb) setBond(bl, i, BIG[i], BIG[i + 1], 0.6); else { dummy.scale.setScalar(0); dummy.updateMatrix(); bl.setMatrixAt(i, dummy.matrix); } }
    FINE.forEach((p, i) => { dummy.position.copy(p); dummy.quaternion.identity(); dummy.scale.setScalar(i <= nf ? 0.13 : 0); dummy.updateMatrix(); fd.setMatrixAt(i, dummy.matrix); });
    bd.instanceMatrix.needsUpdate = bl.instanceMatrix.needsUpdate = fd.instanceMatrix.needsUpdate = true;
  };
});
