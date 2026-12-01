import numpy as np, sys
sys.path.insert(0,'.'); from sim import *
def periods(m, stiff=False):
    import sim
    b0=sim.bonds
    if stiff: sim.bonds=[(i,j,k*(1e4 if (i,j) in [(1,2),(0,3),(0,4),(0,5)] else 1),r) for i,j,k,r in b0]
    x=geom()[None]; n=18; H=np.zeros((n,n)); h=1e-5
    for a in range(n):
        xp=x.copy().reshape(1,-1); xm=xp.copy(); xp[0,a]+=h; xm[0,a]-=h
        H[a]=-(sim.ef(xp.reshape(1,6,3))[1]-sim.ef(xm.reshape(1,6,3))[1]).reshape(-1)/(2*h)
    H=0.5*(H+H.T); mm=np.repeat(m,3); w2=np.linalg.eigvalsh(H*A/np.sqrt(np.outer(mm,mm)))
    sim.bonds=b0; w=np.sqrt(np.clip(w2,0,None)); w=w[w>1e-3]
    P=2*np.pi/w; cm=w/(2*np.pi)/2.99792458e-5
    return sorted(zip(P,cm))
for name,m,s in [('flex',m0,False),('shake',m0,True),('hmr',mH,True),('hmr-flex',mH,False)]:
    p=[x for x in periods(m,s) if x[0]>2] if s else periods(m,s)
    print(name, ' '.join('%.1f fs (%.0f)'%x for x in p[:5]))
