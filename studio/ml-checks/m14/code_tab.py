# Train the 1-2-1 network of M1.3 by gradient descent: forward pass, backward pass, update.
import numpy as np

lj = lambda x: 4 * (x**-12 - x**-6)
x = np.linspace(1.0, 2.5, 31)                  # 31 training points, x = r/sigma
y = lj(x)                                      # targets, E/epsilon

w, b = np.array([-4.0, 1.0]), np.array([4.0, 0.0])   # poor starting weights
v, c = np.array([1.0, 1.0]), 0.0
eta = 0.2                                      # learning rate

for step in range(20001):
    # forward pass
    h = np.tanh(np.outer(x, w) + b)            # (31, 2) neuron outputs
    E = h @ v + c                              # (31,)  energies
    r = E - y
    loss = np.mean(r**2)
    if step in (0, 1, 10, 100, 1000, 5000, 20000):
        print(f'step {step:6d}   RMS error {np.sqrt(loss):.4f} epsilon')
    # backward pass: chain rule, from the loss back to every weight
    dE = 2 * r / len(x)                        # dL/dE for each point
    dv = h.T @ dE                              # dL/dv_j = sum dE * h_j
    dc = dE.sum()                              # dL/dc
    dz = np.outer(dE, v) * (1 - h**2)          # dL/dz_j, using tanh' = 1 - tanh^2
    dw = (dz * x[:, None]).sum(axis=0)         # dL/dw_j = sum dz_j * x
    db = dz.sum(axis=0)                        # dL/db_j = sum dz_j
    # update: step downhill
    w -= eta * dw; b -= eta * db; v -= eta * dv; c -= eta * dc

print('w', w.round(2), 'b', b.round(2), 'v', v.round(2), 'c', round(c, 2))
