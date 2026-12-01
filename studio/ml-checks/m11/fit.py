# Fit a quadratic to 5 energies of the argon dimer (Lennard-Jones argon, meV).
import numpy as np

kB = 8.617333262e-5                       # eV/K
eps, sigma = 119.8 * kB * 1000, 3.405     # meV, Angstrom
E_lj = lambda r: 4 * eps * ((sigma / r)**12 - (sigma / r)**6)

r = np.array([3.6, 3.7, 3.8, 3.9, 4.0])
E = np.round(E_lj(r), 3)                  # the "data"
x = r - 3.8                               # centre the variable: better-conditioned fit

X = np.vander(x, 3, increasing=True)      # columns 1, x, x^2
a, *_ = np.linalg.lstsq(X, E, rcond=None) # same as solving X^T X a = X^T E
print('a0, a1, a2 =', a.round(4))
print('fitted minimum r =', round(3.8 - a[1] / (2 * a[2]), 4), 'A  (exact', round(2**(1/6) * sigma, 4), ')')
print('RMS error on the data =', round(np.sqrt(np.mean((X @ a - E)**2)), 4), 'meV')
for rr in (3.4, 5.0):
    print(f'r = {rr}: fit {np.polyval(a[::-1], rr - 3.8):8.3f}  true {E_lj(rr):8.3f} meV')
