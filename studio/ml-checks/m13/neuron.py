# M1.3 checks: forward pass of the 1-2-1 tanh network at x = r/sigma = 1.2, and how
# the page's weights were found (w, b on a grid; v, c by least squares, rounded to 0.1).
import numpy as np, itertools
lj = lambda x: 4 * (x**-12 - x**-6)
w, b, v, c = np.array([-10.5, 2.0]), np.array([10.0, -1.8]), np.array([2.9, 2.0]), 0.9
net = lambda x: np.tanh(np.outer(x, w) + b) @ v + c
x = 1.2
z = w * x + b; h = np.tanh(z)
print('z', z, 'h', h, 'v*h', v * h, 'E', h @ v + c, 'LJ', lj(x), 'diff', h @ v + c - lj(x))
print('exp(2z)', np.exp(2 * z))
eps_meV = 119.8 * 8.617333262e-5 * 1000; print('eps meV', eps_meV, 'sigma*1.2', 3.405 * 1.2)
xs = np.linspace(1, 2.5, 301); E = net(xs)
print('rmse', np.sqrt(np.mean((E - lj(xs))**2)), 'meV', eps_meV * np.sqrt(np.mean((E - lj(xs))**2)))
xf = np.linspace(1, 2.5, 150001); Ef = net(xf); print('min', xf[Ef.argmin()], Ef.min(), 'E(inf)', c + v @ np.sign(w))
for xx in [1.0, 1.12, 1.2, 1.5, 2.0, 2.5]: print(xx, np.round(np.tanh(w * xx + b), 5), round(float(net([xx])[0]), 5), round(lj(xx), 5))
# grid search that produced the weights
best = []
for w1, b1, w2, b2 in itertools.product(np.arange(-11, -7.4, 0.5), np.arange(7, 10.1, 0.5), np.arange(1.5, 2.6, 0.5), np.arange(-1.8, -0.69, 0.1)):
    H = np.c_[np.tanh(w1 * xs + b1), np.tanh(w2 * xs + b2), np.ones_like(xs)]
    a = np.round(np.linalg.lstsq(H, lj(xs), rcond=None)[0], 1)
    best.append((np.sqrt(np.mean((H @ a - lj(xs))**2)), w1, b1, w2, b2, *a))
best.sort(); print('grid best', np.round(best[1], 3))
