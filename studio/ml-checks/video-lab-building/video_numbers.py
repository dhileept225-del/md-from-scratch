# Numbers shown in the Lesson 2.7 (lab-building) 60-s video. Same data as the lab (mdfs/src/sims/lab2.js, lab3.js).
import numpy as np
L, N = 3.6, 9
U = lambda r: 4 * (r**-12 - r**-6)
RND = np.array([[3.40,1.84],[3.51,0.29],[2.19,1.36],[2.89,0.63],[3.14,1.96],[3.25,1.72],[1.55,2.84],[3.54,1.33],[3.49,3.34]])
r = np.hypot(*(RND[0]-RND[5])); print('random pair r', r, 'U', U(r), 'U(rounded 0.192)', U(0.192))
a = 1.2; LAT = np.array([[(i+.5)*a, (j+.5)*a] for j in range(3) for i in range(3)])
def energy(P, mi=True, rc=1.8):
    E = 0; per = np.zeros(N)
    for i in range(N):
        for j in range(i+1, N):
            d = P[i]-P[j]
            if mi: d -= L*np.round(d/L)
            rr = np.hypot(*d)
            if rr <= rc + 1e-9: e = U(rr); E += e; per[i] += e/2; per[j] += e/2
    return E, per
E, per = energy(LAT); E0, per0 = energy(LAT, mi=False)
print('lattice total', E, 'per atom', E/N, ' no-MI total', E0, 'loss', 1-E0/E)
V = np.array([[-0.33,-0.88],[-0.66,-0.67],[0.38,-0.11],[1.48,-1.83],[-0.00,-0.89],[0.78,-2.12],[-0.34,0.21],[-1.48,0.99],[0.18,1.01]])
drift = V.mean(0); KE = 0.5*(V**2).sum(); KEd = 0.5*N*(drift**2).sum()
print('drift', drift, 'KE', KE, 'drift KE', KEd, 'frac', KEd/KE)
Vc = V - drift; T = (Vc**2).sum()/(2*N-2); lam = np.sqrt(0.72/T); print('T after drift', T, 'lambda', lam, 'T scaled', ((Vc*lam)**2).sum()/(2*N-2))
print('3D: L >= 2*2.5 = 5 -> N >= 0.84*125 =', 0.84*125)
print('min image: 3.0-0.6 =', 3.0-0.6, '->', (3.0-0.6) - L*np.round((3.0-0.6)/L))
