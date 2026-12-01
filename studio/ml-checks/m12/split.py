# Train/test split: fit polynomials of increasing degree to 9 noisy argon energies,
# then score each on 4 energies the fit never saw.
import numpy as np

kB = 8.617333262e-5
eps, sigma = 119.8 * kB * 1000, 3.405                   # meV, Angstrom
E_lj = lambda r: 4 * eps * ((sigma / r)**12 - (sigma / r)**6)

rng = np.random.default_rng(2)
r_train = np.round(np.arange(3.5, 4.31, 0.1), 2)        # 9 training points
r_test = np.array([3.55, 3.75, 3.95, 4.25])             # 4 held-out points
E_train = np.round(E_lj(r_train) + np.round(rng.normal(0, 0.15, 9), 3), 3)   # 0.15 meV scatter
E_test = np.round(E_lj(r_test) + np.round(rng.normal(0, 0.15, 4), 3), 3)

rmse = lambda a, b: np.sqrt(np.mean((a - b)**2))
for d in range(9):
    a = np.polyfit(r_train - 3.9, E_train, d)            # least squares, as in M1.1
    tr = rmse(np.polyval(a, r_train - 3.9), E_train)
    te = rmse(np.polyval(a, r_test - 3.9), E_test)
    print(f'degree {d}: train {tr:.3f}  test {te:.3f} meV')
