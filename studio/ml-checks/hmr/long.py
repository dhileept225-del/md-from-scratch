import sys; sys.path.insert(0,'.'); from sim import *
for name,mass,dt in [('shake',m0,4),('hmr',mH,4),('hmr',mH,5),('shake',m0,2)]:
    for seed in (2,3):
        r=run(dt,mass,True,M=64,ps=100,seed=seed); print(name,dt,seed,'BLEW %.0f'%r['t'] if r['blew'] else '%.4f'%r['rms_kJ'],flush=True)
