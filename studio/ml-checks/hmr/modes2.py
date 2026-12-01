import numpy as np, sys; sys.path.insert(0,'.'); import sim
from sim import geom,A,m0,mH
def modes(m):
    b0=sim.bonds; sim.bonds=[(i,j,k*(1e4 if (i,j) in [(1,2),(0,3),(0,4),(0,5)] else 1),r) for i,j,k,r in b0]
    x=geom().reshape(1,-1); n=18; H=np.zeros((n,n)); h=1e-5
    for a in range(n):
        xp=x.copy(); xm=x.copy(); xp[0,a]+=h; xm[0,a]-=h
        H[a]=-(sim.ef(xp.reshape(1,6,3))[1]-sim.ef(xm.reshape(1,6,3))[1]).reshape(-1)/(2*h)
    sim.bonds=b0; H=0.5*(H+H.T); mm=np.repeat(m,3); w2,V=np.linalg.eigh(H*A/np.sqrt(np.outer(mm,mm)))
    for w2i,v in zip(w2,V.T):
        if w2i<=1e-6: continue
        P=2*np.pi/np.sqrt(w2i)
        if 2<P<40:
            d=(v/np.sqrt(mm)).reshape(6,3); amp=np.linalg.norm(d,axis=1); amp/=amp.max()
            print('%.1f fs'%P, ' '.join('%s:%.2f'%(n,a) for n,a in zip(['C','O','HO','H1','H2','H3'],amp)))
for nm,m in [('SHAKE',m0),('HMR',mH)]: print(nm); modes(m)
