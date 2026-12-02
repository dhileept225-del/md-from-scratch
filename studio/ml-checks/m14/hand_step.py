# M1.4 hand step: one gradient-descent step at x = 1.2 from M1.3's starting weights, eta = 0.1.
import numpy as np
lj = lambda x: 4 * (x**-12 - x**-6)
x, y, eta = 1.2, lj(1.2), 0.1
p = dict(w1=-4., b1=4., w2=1., b2=0., v1=1., v2=1., c=0.)
def fwd(p):
    z1, z2 = p['w1']*x + p['b1'], p['w2']*x + p['b2']; h1, h2 = np.tanh(z1), np.tanh(z2)
    return z1, z2, h1, h2, p['v1']*h1 + p['v2']*h2 + p['c']
z1, z2, h1, h2, E = fwd(p); r = E - y
print('z', z1, z2, 'h', h1, h2, 'h^2', h1**2, h2**2, '1-h^2', 1-h1**2, 1-h2**2, 'E', E, 'y', y, 'r', r, 'L', r*r, '2r', 2*r)
dz1, dz2 = 2*r*p['v1']*(1-h1**2), 2*r*p['v2']*(1-h2**2)
g = dict(w1=dz1*x, b1=dz1, w2=dz2*x, b2=dz2, v1=2*r*h1, v2=2*r*h2, c=2*r)
print('grads', {k: round(v, 5) for k, v in g.items()})
q = {k: p[k] - eta*g[k] for k in p}; print('new', {k: round(v, 5) for k, v in q.items()})
z1, z2, h1, h2, E = fwd(q); print('new z', z1, z2, 'h', h1, h2, 'E', E, 'L', (E-y)**2)
# finite-difference check of every gradient
for k in p:
    d = 1e-6; pp = dict(p); pp[k] += d; pm = dict(p); pm[k] -= d
    print(k, ((fwd(pp)[4]-y)**2 - (fwd(pm)[4]-y)**2)/(2*d))
