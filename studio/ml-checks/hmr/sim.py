# Methanol, GAFF-like bonds + angles, NVE velocity Verlet with RATTLE. Units: kcal/mol, A, amu, fs.
import numpy as np, json, sys
A = 4.184e-4                     # (kcal/mol/A)/amu -> A/fs^2
kB = 0.0019872                   # kcal/mol/K
# atoms: 0 C, 1 O, 2 H(O), 3-5 H(C)
bonds = [(0,1,314.1,1.426),(1,2,369.6,0.974),(0,3,335.9,1.093),(0,4,335.9,1.093),(0,5,335.9,1.093)]
angs  = [(3,0,4,39.18,109.55),(3,0,5,39.18,109.55),(4,0,5,39.18,109.55),(3,0,1,51.03,109.88),(4,0,1,51.03,109.88),(5,0,1,51.03,109.88),(0,1,2,47.09,107.26)]
m0 = np.array([12.011,15.999,1.008,1.008,1.008,1.008])
mH = np.array([12.011-3*2.016,15.999-2.016,3.024,3.024,3.024,3.024])
def geom():
    th=np.radians(109.88); x=[np.zeros(3), np.array([1.426,0,0])]
    x.append(x[1]+0.974*np.array([np.cos(np.pi-np.radians(107.26)), np.sin(np.pi-np.radians(107.26)),0]))
    for k in range(3):
        ph=np.radians(60+120*k); x.append(1.093*np.array([np.cos(th), np.sin(th)*np.cos(ph), np.sin(th)*np.sin(ph)]))
    return np.array(x)
def ef(r):                       # r: (M,6,3)
    F=np.zeros_like(r); E=np.zeros(r.shape[0])
    for i,j,k,b0 in bonds:
        d=r[:,j]-r[:,i]; L=np.linalg.norm(d,axis=1); E+=k*(L-b0)**2; f=(2*k*(L-b0)/L)[:,None]*d; F[:,i]+=f; F[:,j]-=f
    for i,j,l,k,t0 in angs:
        a=r[:,i]-r[:,j]; b=r[:,l]-r[:,j]; la=np.linalg.norm(a,axis=1); lb=np.linalg.norm(b,axis=1)
        c=np.clip((a*b).sum(1)/(la*lb),-1,1); th=np.arccos(c); dth=th-np.radians(t0); E+=k*dth**2
        s=np.sqrt(1-c*c)+1e-12; g=(2*k*dth/s)[:,None]   # dE/dc = -2k dth / s
        dca=(b/(la*lb)[:,None]-(c/la**2)[:,None]*a); dcb=(a/(la*lb)[:,None]-(c/lb**2)[:,None]*b)
        fi=g*dca; fl=g*dcb; F[:,i]+=fi; F[:,l]+=fl; F[:,j]-=fi+fl
    return E,F
CON=[(1,2,0.974),(0,3,1.093),(0,4,1.093),(0,5,1.093)]
def shake(rn,ro,vh,m,dt,tol=1e-10):
    for it in range(500):
        mx=0
        for i,j,d in CON:
            s=rn[:,j]-rn[:,i]; diff=(s*s).sum(1)-d*d; mx=max(mx,np.abs(diff).max()/d/d)
            o=ro[:,j]-ro[:,i]; g=diff/(2*(s*o).sum(1)*(1/m[i]+1/m[j]))
            rn[:,i]+=(g/m[i])[:,None]*o; rn[:,j]-=(g/m[j])[:,None]*o; vh[:,i]+=(g/m[i]/dt)[:,None]*o; vh[:,j]-=(g/m[j]/dt)[:,None]*o
        if mx<tol: return it+1
    return it+1
def rattle(r,v,m,tol=1e-12):
    for it in range(500):
        mx=0
        for i,j,d in CON:
            s=r[:,j]-r[:,i]; dv=v[:,j]-v[:,i]; p=(s*dv).sum(1); mx=max(mx,np.abs(p).max())
            k=p/((s*s).sum(1)*(1/m[i]+1/m[j])); v[:,i]+=(k/m[i])[:,None]*s; v[:,j]-=(k/m[j])[:,None]*s
        if mx<tol: return
def run(dt,mass,con,M=64,ps=20,T=300,seed=1):
    R=np.random.default_rng(seed); r=np.repeat(geom()[None],M,0); m=mass
    v=R.normal(size=r.shape)*np.sqrt(kB*T*A/m)[None,:,None]
    if con: rattle(r,v,m)
    v-= (v*m[None,:,None]).sum(1,keepdims=True)/m.sum()
    E,F=ef(r); n=int(ps*1000/dt); Es=[]; its=[]
    for s in range(n):
        vh=v+0.5*dt*A*F/m[None,:,None]; ro=r.copy(); r=r+dt*vh
        if con: its.append(shake(r,ro,vh,m,dt))
        U,F=ef(r); v=vh+0.5*dt*A*F/m[None,:,None]
        if con: rattle(r,v,m)
        if s%max(1,int(4/dt))==0:
            K=0.5*(m[None,:,None]*v*v).sum((1,2))/A; Et=U+K
            if not np.all(np.isfinite(Et)) or np.abs(Et).max()>1e4: return dict(blew=True, t=s*dt)
            Es.append(Et)
    Es=np.array(Es); rms=np.sqrt(((Es-Es.mean(0))**2).mean(0)).mean()
    return dict(blew=False, rms_kJ=rms*4.184, iters=float(np.mean(its)) if its else 0, trace=(Es[:,0]-Es[0,0]).tolist())
if __name__=='__main__':
    out={}
    for name,mass,con in [('flex',m0,False),('shake',m0,True),('hmr',mH,True)]:
        for dt in [0.5,1,2,3,4,5,6]:
            r=run(dt,mass,con); out[f'{name}_{dt}']=r
            print(name,dt,'BLEW at %.0f fs'%r['t'] if r['blew'] else 'rms %.4f kJ/mol  iters %.1f'%(r['rms_kJ'],r['iters']),flush=True)
    json.dump(out,open('/tmp/hmr/res.json','w'))
