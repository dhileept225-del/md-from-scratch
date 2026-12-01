# Invariance check: does a potential give the same energy, and rotated forces,
# after a rotation, a translation and a swap of the two hydrogens?
import numpy as np
from ase import Atoms
from mace.calculators import mace_mp

def random_rotation(rng):
    q, r = np.linalg.qr(rng.normal(size=(3, 3)))
    q *= np.sign(np.diag(r))            # unique QR
    if np.linalg.det(q) < 0: q[:, 0] *= -1   # proper rotation, det = +1
    return q

def check(atoms, calc, rng):
    atoms.calc = calc
    E0, F0 = atoms.get_potential_energy(), atoms.get_forces()
    R, t = random_rotation(rng), rng.normal(size=3) * 5.0
    perm = [0, 2, 1]                     # swap H1 and H2
    b = atoms.copy(); b.positions = (atoms.positions @ R.T + t)[perm]; b.calc = calc
    E1, F1 = b.get_potential_energy(), b.get_forces()
    print(f'E before {E0:.6f} eV, after {E1:.6f} eV, |dE| = {abs(E1 - E0):.1e} eV')
    print(f'max |F_after - R F_before| = {np.abs(F1 - (F0 @ R.T)[perm]).max():.1e} eV/A')
    print(f'|sum of forces| = {np.linalg.norm(F0.sum(0)):.1e} eV/A')

# water with one O-H bond stretched to 1.100 A, H-O-H = 113.24 degrees
th = np.radians(113.24)
water = Atoms('OH2', positions=[[0, 0, 0], [1.100, 0, 0], [1.012 * np.cos(th), 1.012 * np.sin(th), 0]])
calc = mace_mp(model='small', default_dtype='float64', device='cpu')
check(water, calc, np.random.default_rng(0))
