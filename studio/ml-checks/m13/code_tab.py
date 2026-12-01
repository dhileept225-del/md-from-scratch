# Forward pass of a 1-2-1 network: one input (x = r/sigma), two tanh neurons, one output (E/epsilon).
import numpy as np

w = np.array([-10.5, 2.0])     # input -> hidden weights
b = np.array([10.0, -1.8])     # hidden biases
v = np.array([2.9, 2.0])       # hidden -> output weights
c = 0.9                        # output bias

def energy(x):
    z = np.outer(x, w) + b     # one row per x, one column per neuron
    h = np.tanh(z)             # the neurons' outputs
    return h @ v + c

lj = lambda x: 4 * (x**-12 - x**-6)

x = 1.2
z = w * x + b
h = np.tanh(z)
print('z =', z.round(5), ' h =', h.round(5))
print(f'E = {energy([x])[0]:.5f}   LJ = {lj(x):.5f}')

xs = np.linspace(1.0, 2.5, 301)
err = energy(xs) - lj(xs)
print(f'RMS error on 1.0 <= x <= 2.5: {np.sqrt(np.mean(err**2)):.4f} epsilon')
print(f'minimum at x = {xs[np.argmin(energy(xs))]:.3f}, E = {energy(xs).min():.4f}')
