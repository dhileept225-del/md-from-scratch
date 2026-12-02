import numpy as np
lj=lambda x:4*(x**-12-x**-6)
xs=np.linspace(1,2.5,31); ys=lj(xs)
def grads(p,x,y):
    w1,b1,w2,b2,v1,v2,c=p
    h1=np.tanh(w1*x+b1); h2=np.tanh(w2*x+b2); E=v1*h1+v2*h2+c; r=E-y
    L=np.mean(r**2); d=2*r/len(x)
    g=np.array([np.sum(d*v1*(1-h1**2)*x),np.sum(d*v1*(1-h1**2)),np.sum(d*v2*(1-h2**2)*x),np.sum(d*v2*(1-h2**2)),np.sum(d*h1),np.sum(d*h2),np.sum(d)])
    return L,g
starts={'M1.3 start':[-4,4,1,0,1,1,0],'alt':[-5,5,2,-2,1,1,0]}
for name,p0 in starts.items():
  for eta in [0.05,0.1,0.2,0.5]:
    p=np.array(p0,float); hist=[]
    for it in range(20001):
        L,g=grads(p,xs,ys)
        if it in (0,1,10,100,1000,5000,20000): hist.append((it,round(np.sqrt(L),4)))
        if not np.isfinite(L): break
        p-=eta*g
    print(name,eta,hist,np.round(p,2))
