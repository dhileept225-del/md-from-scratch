import numpy as np, json
kB=8.617333262e-5; eps=119.8*kB*1000; sig=3.405
E=lambda r:4*eps*((sig/r)**12-(sig/r)**6)
rtr=np.round(np.arange(3.5,4.31,0.1),2); rte=np.array([3.55,3.75,3.95,4.25])
g=np.random.default_rng(2); ntr=np.round(g.normal(0,0.15,rtr.size),3); nte=np.round(g.normal(0,0.15,rte.size),3)
ytr=np.round(E(rtr)+ntr,3); yte=np.round(E(rte)+nte,3)
print('train', list(zip(rtr.tolist(), ytr.tolist())))
print('test ', list(zip(rte.tolist(), yte.tolist())))
res={}
for d in range(9):
    a=np.polyfit(rtr-3.9,ytr,d); ptr=np.polyval(a,rtr-3.9); pte=np.polyval(a,rte-3.9)
    res[d]=(np.sqrt(np.mean((ptr-ytr)**2)), np.sqrt(np.mean((pte-yte)**2)))
    if d in (2,4,8): print(d,'pred test',pte.round(3),'err',(pte-yte).round(3),'rmse test',round(res[d][1],3),'train',round(res[d][0],3))
print({d:(round(a,3),round(b,3)) for d,(a,b) in res.items()})
json.dump({'rtr':rtr.tolist(),'ytr':ytr.tolist(),'rte':rte.tolist(),'yte':yte.tolist()},open('data.json','w'))
