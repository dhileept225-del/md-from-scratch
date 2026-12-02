import numpy as np
exec(open(__file__.replace('checks_eta','checks_gd')).read().split("starts=")[0])
for eta in [0.25,0.3,0.35,0.4,0.45]:
    p=np.array([-4,4,1,0,1,1,0.]); out=[]
    for it in range(20001):
        L,g=grads(p,xs,ys)
        if not np.isfinite(L) or L>1e6: out.append(('blew up at',it)); break
        if it in (100,1000,5000,20000): out.append((it,round(np.sqrt(L),4)))
        p-=eta*g
    print(eta,out)
